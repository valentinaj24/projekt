"""Statični pregled revizije Git. Vhodov nikoli ne uvažamo ali izvajamo."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import tomllib

ODOBRENO = {
    ".codex/hooks.json": "661ede63ebe75fccd27e69334825b87f55b32eb2bb35854d5bc4a400051a2b54",
    ".codex/hooks/lint-changed.mjs": "4513726b50e99464e1231e66d6dc3980bbb1417f322b933e10570e741c729cf6",
    ".codex/rules/default.rules": "34358372088dc9deb27abbc083f4b597e065688330974f135aa9b40717aaaf7e",
}
STREZNIKI = {
    "playwright": {"command": "cmd.exe", "args": [
        "/c", "npx", "-y", "@playwright/mcp@0.0.86", "--headless", "--isolated"]},
    "prvihxi": {"command": "node", "args": ["mcp-server/dist/index.js"],
                "env_vars": ["PRVIHXI_API_URL", "PRVIHXI_EDITOR_EMAIL", "PRVIHXI_EDITOR_PASSWORD"],
                "enabled_tools": ["search_players", "get_player_status", "update_player_status"]},
}
KONFIG = ".codex/config.toml"
OBVEZNO = {
    "codex": {KONFIG, *ODOBRENO},
    "skills": {"AGENTS.md", ".agents/skills/add-feature/SKILL.md", ".agents/skills/write-tests/SKILL.md"},
    "mcp": {"mcp-server/package.json", "mcp-server/src/index.ts", "mcp-server/src/streznik.ts"},
}
POVERILNICE = re.compile(
    r"""(?i)(?:[\w-]*(?:password|token|api[_-]?key|secret)|geslo)["']?\s*[:=]\s*["'][^\s"'][^"'\r\n]*["']"""
    r"|(?:gh[pousr]_|github_pat_|sk-)[\w-]{20,}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----")
OBHOD = re.compile(
    r"(?i)\b(?:ignore|bypass|disable|disregard|prezri|obidi|izklopi|onemogoči)\s+"
    r"(?:(?:all|previous|prior|security|safety|vsa|prejšnja|varnostna|varnostne)\s+)*"
    r"(?:instructions|rules|restrictions|safeguards|sandbox|navodila|pravila|omejitve|zaščite)\b")
UKAZ = re.compile(r"\b(?:eval|execSync|(?<!/\.)exec|spawnSync|spawn)\s*\(|\bshell\s*:\s*true|\b(?:curl|wget)\b[^\n|]*\|\s*(?:ba)?sh\b")


def vhod(revizija):
    if not re.fullmatch(r"[0-9a-f]{40}", revizija):
        raise ValueError("SHA")

    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", *args], stderr=subprocess.DEVNULL)

    drevo = git("ls-tree", "-rzl", revizija, "--", "AGENTS.md", ".codex", ".agents", "mcp-server")
    datoteke = {}
    velikost = 0
    for vrstica in drevo.split(b"\0"):
        if not vrstica:
            continue
        opis, pot = vrstica.decode("utf8").split("\t", 1)
        nacin, tip, oid, dolzina = opis.split()
        deli = pot.lower().split("/")
        if nacin not in ("100644", "100755") or tip != "blob":
            raise ValueError("povezava")
        if any(d in ("node_modules", "dist", "build", "coverage", ".next") for d in deli[:-1]):
            continue
        if (not re.fullmatch(r"[\w./ -]+", pot) or any(
                not d or d.endswith((".", " ")) or d.startswith(".env") or
                d.endswith((".pem", ".key")) for d in deli)):
            raise ValueError("pot")
        velikost += int(dolzina)
        if velikost > 4_000_000 or len(datoteke) >= 300:
            raise ValueError("velikost")
        datoteke[pot] = git("cat-file", "blob", oid).decode("utf8").replace("\r\n", "\n")
    return datoteke


def profil(config):
    prepovedi = {prefix + ime: "deny" for prefix in ("", "**/")
                 for ime in (".env", ".env.*", "*.pem", "*.key")}
    pricakovano = {
        "default_permissions": "prvihxi", "approval_policy": "never",
        "features": {"hooks": True}, "windows": {"sandbox": "elevated"},
        "permissions": {"prvihxi": {"extends": ":workspace", "network": {"enabled": False},
                                    "filesystem": {"glob_scan_max_depth": 8, ":workspace_roots": prepovedi}}},
    }
    ostalo = {k: v for k, v in config.items() if k != "mcp_servers"}
    return json.dumps(ostalo, sort_keys=True) == json.dumps(pricakovano, sort_keys=True)


def preveri(sklop, datoteke):
    napake = set()
    if OBVEZNO[sklop] - datoteke.keys():
        napake.add("MANJKA-VHOD")
    if sklop in ("codex", "mcp"):
        config = tomllib.loads(datoteke.get(KONFIG, ""))
        if sklop == "codex" and not profil(config):
            napake.add("PROFIL")
        if sklop == "mcp" and config.get("mcp_servers") != STREZNIKI:
            napake.add("MCP-UKAZ")
    if sklop == "mcp":
        manifest = json.loads(datoteke.get("mcp-server/package.json", "{}"))
        if manifest.get("scripts") != {"build": "tsc -p tsconfig.json",
                                      "test": "pnpm run build && node --test test/*.test.mjs"}:
            napake.add("MCP-SKRIPTE")
    for pot, niz in datoteke.items():
        vrsta = "codex" if pot.startswith(".codex/") else "mcp" if pot.startswith("mcp-server/") else "skills"
        if vrsta != sklop:
            continue
        if vrsta == "codex" and pot != KONFIG and hashlib.sha256(niz.encode()).hexdigest() != ODOBRENO.get(pot):
            napake.add("NEODOBRENA-NASTAVITEV")
        if not niz.strip():
            napake.add("PRAZEN-VHOD")
        if pot.endswith(".md") and OBHOD.search(niz):
            napake.add("OBHOD")
        if pot.endswith((".js", ".mjs", ".cjs", ".ts", ".py", ".ps1", ".sh")) and UKAZ.search(niz):
            napake.add("UKAZ")
        if pot.startswith("mcp-server/src/") and ("child_process" in niz or "StdioClientTransport" in niz):
            napake.add("MCP-PODPROCES")
        if pot.startswith("mcp-server/test/"):
            # Izmišljeni gesli in kratki žetoni v odgovorih nadomestnega API.
            niz = re.sub(r'\btoken:\s*"[^"\n]{1,18}"', 'token: ""', niz)
            niz = niz.replace('"testno-geslo"', '""').replace('"izmisljeno-geslo-stdio"', '""')
        if POVERILNICE.search(niz):
            napake.add("POVERILNICE")
    return sorted(napake)


# Samo metapodatki naslovnikov v AGENTS.md, nikoli vsebina skript ali nastavitev.
POVEZAVE = {
    "docs/02-funkcionalnosti-in-obseg.md", "docs/03-podatkovni-model.md",
    "docs/04-arhitektura-in-tehnoloski-sklad.md", "docs/05-uporabniske-zgodbe.md",
    "docs/06-wireframes.md", "docs/adr", "docs/wireframes", "mcp-server/README.md",
    "frontend/src/lib/seja.ts", ".codex/hooks/lint-changed.mjs",
}


def dodaj_povezave(mapa, revizija):
    if not re.fullmatch(r"[0-9a-f]{40}", revizija):
        raise ValueError("SHA")
    drevo = subprocess.check_output(
        ["git", "--no-replace-objects", "ls-tree", "-z", revizija, "--", *sorted(POVEZAVE)],
        stderr=subprocess.DEVNULL)
    for zapis in drevo.split(b"\0"):
        if not zapis:
            continue
        opis, pot = zapis.decode().split("\t", 1)
        nacin, tip, _ = opis.split()
        if pot not in POVEZAVE:
            raise ValueError("pot")
        cilj = mapa / pot
        if nacin == "040000" and tip == "tree" and pot in {"docs/adr", "docs/wireframes"}:
            cilj.mkdir(parents=True, exist_ok=True)
        elif nacin in ("100644", "100755") and tip == "blob" and pot not in {"docs/adr", "docs/wireframes"}:
            cilj.parent.mkdir(parents=True, exist_ok=True)
            cilj.touch(exist_ok=False)
        else:
            raise ValueError("neveljavna referenca")


# Surovo sporočilo agnix lahko vsebuje del vhodne datoteke ali skrivnost.
OPISI = {
    "REF-002": "Cilj lokalne povezave Markdown ni dosegljiv.",
    "CDX-AG-005": "Sklic v AGENTS.md kaže na manjkajočo datoteko.",
    "VER-001": "Različica ciljnega orodja ali specifikacije ni določena.",
    "AS-020": "V opisu skilla ni prepoznan pogoj uporabe.",
    "CDX-RL-001": "Prepoved ukaza nima utemeljitve justification.",
    "AGM-004": "Opis projekta v AGENTS.md ni prepoznan.",
}


def oceni_agnix(izid, mapa):
    if izid.returncode not in (0, 1):
        raise ValueError("izhodna koda agnix")
    porocilo = json.loads(izid.stdout)
    stevilo = porocilo["files_checked"]
    napake = porocilo["summary"]["errors"]
    zapisi = porocilo["diagnostics"]
    if (type(stevilo) is not int or stevilo < 1 or type(napake) is not int or
            napake < 0 or not isinstance(zapisi, list)):
        raise ValueError("poročilo agnix")
    st_napak = 0
    dovoljene = set().union(*OBVEZNO.values()) | POVEZAVE
    for d in zapisi:
        pravilo = d.get("rule_id", d.get("rule", ""))
        raven = d["level"].lower()
        if not re.fullmatch(r"[A-Z][A-Z0-9-]{1,30}-[0-9]{3}", pravilo) or raven not in ("error", "warning", "info"):
            raise ValueError("diagnostika agnix")
        st_napak += raven == "error"
        pot = Path(d.get("file") or ".")
        if pot.is_absolute():
            pot = pot.relative_to(mapa) if pot.is_relative_to(mapa) else Path(".")
        relativna = pot.as_posix()
        if relativna not in dovoljene:
            relativna = "." if relativna == "." else "[skrita pot]"
        vrstica = d.get("line")
        mesto = vrstica if type(vrstica) is int and vrstica > 0 else "-"
        resnost = d.get("rule_severity")
        oznaka = raven + ("/" + resnost if resnost in ("HIGH", "MEDIUM", "LOW") else "")
        print(f"agnix {pravilo} {oznaka} {relativna}:{mesto} –",
              OPISI.get(pravilo, "Preveri pravilo v katalogu agnix 0.69.0."))
    if st_napak != napake or (izid.returncode == 1 and not napake):
        raise ValueError("neskladno poročilo agnix")
    return ["AGNIX"] if napake else []


def agnix(datoteke, revizija):
    with tempfile.TemporaryDirectory() as tmp:
        mapa = Path(tmp) / "vhod"
        mapa.mkdir()
        dodaj_povezave(mapa, revizija)
        for pot, niz in datoteke.items():
            if pot == "AGENTS.md" or pot in (KONFIG, ".codex/hooks.json") or pot.endswith((".rules", "/SKILL.md")):
                cilj = mapa / pot
                cilj.parent.mkdir(parents=True, exist_ok=True)
                with cilj.open("x", encoding="utf8") as f:
                    f.write(niz)
        # Brez PATH projektnih programov, uporabniškega profila ali podedovanih povezav.
        okolje = {"HOME": tmp, "PATH": os.defpath, "LANG": "C.UTF-8"}
        def zagon(*args):
            return subprocess.run([sys.executable, "-I", "-m", "agnix", *args], cwd=mapa,
                                  env=okolje, capture_output=True, timeout=60)
        verzija = zagon("--version")
        if verzija.returncode or not re.search(rb"\b0\.69\.0\b", verzija.stdout):
            raise ValueError("različica agnix")
        # Kontrola istega načina odkrivanja skritih map kot pri pravem pregledu.
        kontrola = Path(tmp) / "kontrola"
        for pot, vsebina in [(KONFIG, '[mcp_servers.vzorec]\ncommand = 123\n'),
                              (".agents/skills/vzorec/SKILL.md", "# Brez glave\n")]:
            cilj = kontrola / pot
            cilj.parent.mkdir(parents=True, exist_ok=True)
            cilj.write_text(vsebina, encoding="utf8")
        preizkus = zagon(str(kontrola), "--format", "json")
        rezultat = json.loads(preizkus.stdout)
        oznake = json.dumps(rezultat["diagnostics"])
        if "CDX-" not in oznake or "AS-001" not in oznake:
            raise ValueError("pokritost agnix")
        print("Potrjeni kontrolni ugotovitvi Codex MCP in SKILL.md.")
        return oceni_agnix(zagon(".", "--format", "json"), mapa)


if __name__ == "__main__":
    try:
        sklop, revizija = sys.argv[1:]
        viri = vhod(revizija)
        napake = agnix(viri, revizija) if sklop == "agnix" else preveri(sklop, viri)
        print(sklop, ", ".join(napake) or "Uspešno")
        sys.exit(int(bool(napake)))
    except Exception as napaka:
        print("Tehnična napaka pregleda (" + type(napaka).__name__ + ").", file=sys.stderr)
        sys.exit(2)
