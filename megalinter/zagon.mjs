import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pripravi } from "./vhod.mjs";

const koren = fileURLToPath(new URL("../", import.meta.url));
const slika = "ghcr.io/oxsecurity/megalinter:v9.5.0";
const porocila = {
  TYPESCRIPT_ES: "eslint.json",
  COPYPASTE_JSCPD: "jscpd-report.json",
  REPOSITORY_SEMGREP: "semgrep.json",
  REPOSITORY_TRIVY: "trivy.json"
};

export function digest() {
  const seznam = JSON.parse(execFileSync("docker", ["image", "inspect", slika,
    "--format", "{{json .RepoDigests}}"], {encoding:"utf8"}));
  const id = seznam?.find(s => /^ghcr\.io\/oxsecurity\/megalinter@sha256:[0-9a-f]{64}$/.test(s));
  if (!id) throw Error("Manjka digest slike GHCR.");
  return id;
}

export function zacasno(fn, odstrani = rmSync) {
  const mapa = mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), "prvihxi-analiza-"));
  try { return fn(mapa); }
  finally {
    try {
      odstrani(mapa, {recursive:true, force:true});
    } catch (napaka) {
      console.warn("Opozorilo: čiščenje začasne mape ni uspelo.", napaka.code, mapa);
    }
  }
}

// MegaLinter kot root ustvari podimenike, ki jih izvajalnik ne more čistiti.
// Pomožni vsebnik vidi le ta izhod. -h prepreči sledenje simbolnim povezavam.
export function vrniLastnistvo(id, izhod, sistem = process, izvedi = spawnSync) {
  if (sistem.platform !== "linux" || sistem.getuid() === 0) return;
  const rezultat = izvedi("docker", [
    "run", "--rm", "--pull=never", "--network=none", "--read-only",
    "--cap-drop=ALL", "--cap-add=CHOWN", "--cap-add=DAC_OVERRIDE",
    "--user=0:0", "-v", izhod + ":/tmp/porocila", "--entrypoint", "chown",
    id, "-hR", sistem.getuid() + ":" + sistem.getgid(), "/tmp/porocila"
  ]);
  if (rezultat.status !== 0) {
    console.warn("Opozorilo: prenos lastništva izhoda ni uspel.", rezultat.error?.code ?? rezultat.status);
  }
}

function pokritost(poti, pregledano) {
  const izbor = new Set(pregledano.map(p => p.replace(/^(\/tmp\/lint\/|\.\/)/, "")));
  if (!poti.length || poti.some(p => !izbor.has(p))) throw Error("Nepopoln pregled datotek.");
}

export function oceni(ime, podatki, poti) {
  switch (ime) {
    case "TYPESCRIPT_ES":
      pokritost(poti, podatki.map(d => d.filePath));
      return podatki.every(d => d.errorCount === 0 && d.warningCount === 0);
    case "COPYPASTE_JSCPD": {
      const {percentage, sources} = podatki.statistics.total;
      console.log("JSCPD", sources, "datotek,", percentage, "%");
      if (!Number.isFinite(percentage) || percentage < 0 || sources !== poti.length || !sources) {
        throw Error("Neveljavno merjenje podvajanja.");
      }
      return percentage < 5;
    }
    case "REPOSITORY_SEMGREP":
      pokritost(poti, podatki.paths.scanned);
      return podatki.errors.length === 0 && podatki.results.length === 0;
    case "REPOSITORY_TRIVY": {
      const pnpm = podatki.Results.find(r => r.Type === "pnpm" && r.Target === "pnpm-lock.yaml");
      const paketi = new Set(pnpm?.Packages?.map(p => p.Name));
      // Neposredna paketa obeh uvoznikov, razvojna odvisnost in prehodna odvisnost.
      if (!["next", "@prisma/adapter-pg", "vitest", "playwright-core"].every(p => paketi.has(p))) {
        throw Error("Trivy ni dokazal pokritja pnpm.");
      }
      return !podatki.Results.some(r => r.Vulnerabilities?.some(v => ["HIGH","CRITICAL"].includes(v.Severity)));
    }
    default: throw Error("Neznan pregledovalnik.");
  }
}

export function preveriPravila(niz) {
  const imena = [...niz.matchAll(/^  - id: prvihxi-([a-z-]+)\r?$/gm)].map(m => m[1]);
  const obvezna = ["ts-eval", "react-html", "next-preusmeritev", "node-ukaz"];
  if (imena.length !== obvezna.length || obvezna.some(ime => !imena.includes(ime))) {
    throw Error("Nepopoln seznam pravil Semgrep.");
  }
}

export function shraniDnevnike(vir, cilj) {
  for (const vnos of readdirSync(vir, {withFileTypes:true})) {
    const pot = join(vir, vnos.name);
    const kopija = join(cilj, vnos.name);
    if (vnos.isDirectory()) shraniDnevnike(pot, kopija);
    if (vnos.isFile() && vnos.name.endsWith(".log")) {
      mkdirSync(cilj, {recursive:true});
      copyFileSync(pot, kopija);
    }
  }
}

export function preglej(id, ime, vir, poti, brezOmrezja = false, dnevniki) {
  if (!Object.hasOwn(porocila, ime)) throw Error("Neznan pregledovalnik.");
  return zacasno(mapa => {
    const vhod = join(mapa, "vhod");
    const izhod = join(mapa, "izhod");
    mkdirSync(izhod);
    cpSync(vir, vhod, {recursive:true});
    function dodaj(pot) {
      mkdirSync(dirname(join(vhod, pot)), {recursive:true});
      cpSync(join(koren, pot), join(vhod, pot));
    }
    dodaj(".mega-linter.yml");
    const argumenti = ["run", "--rm", "--pull=never", "-e", "ENABLE_LINTERS=" + ime,
      "-v", vhod + ":/tmp/lint", "-v", izhod + ":/tmp/porocila"];
    if (ime !== "REPOSITORY_TRIVY" || brezOmrezja) argumenti.push("--network=none");
    if (ime === "TYPESCRIPT_ES") {
      dodaj("eslint.config.mjs");
      dodaj("eslint.megalinter.config.mjs");
      argumenti.push("-v", join(koren, "node_modules") + ":/tmp/node_modules:ro");
    }
    if (ime === "REPOSITORY_SEMGREP") {
      const pravila = ".github/linters/prvihxi-semgrep.yml";
      dodaj(pravila);
      preveriPravila(readFileSync(join(vhod, pravila), "utf8"));
      writeFileSync(join(vhod, ".semgrepignore"), "# Vključi tudi teste.\n");
    }
    const arhiv = dnevniki && mkdtempSync(join(dnevniki, ime + "-"));
    const pot = arhiv && join(arhiv, "docker.log");
    const fd = pot && openSync(pot, "wx", 0o600);
    let rezultat;
    try {
      rezultat = spawnSync("docker", [...argumenti, id], {
        stdio: arhiv ? ["ignore", fd, fd] : "inherit"
      });
    } finally {
      try {
        vrniLastnistvo(id, izhod);
      } catch (napaka) {
        console.warn("Opozorilo: prenosa lastništva ni bilo mogoče zagnati.", napaka.code);
      }
      if (arhiv) {
        closeSync(fd);
        shraniDnevnike(izhod, join(arhiv, "porocila"));
        process.stdout.write(readFileSync(pot));
      }
    }
    if (rezultat.error || ![0, 1].includes(rezultat.status)) throw Error("Napaka izvajanja " + ime);
    const datoteke = readdirSync(izhod, {recursive:true});
    const najdeno = datoteke.filter(p =>
      Object.values(porocila).includes(basename(p)));
    if (najdeno.length !== 1 || basename(najdeno[0]) !== porocila[ime]) {
      const drugje = readdirSync(vhod, {recursive:true}).filter(p => basename(p) === porocila[ime]);
      throw Error("Manjka enolično poročilo " + ime + " (" + porocila[ime] +
        "). Izhodna koda " + rezultat.status + ", vsebina /tmp/porocila " +
        JSON.stringify(datoteke.slice(0, 30)) + ", zadetki pod /tmp/lint " + JSON.stringify(drugje));
    }
    const podatki = JSON.parse(readFileSync(join(izhod, najdeno[0]), "utf8"));
    const veljavno = oceni(ime, podatki, poti);
    return { uspeh: rezultat.status === 0 && veljavno, status: rezultat.status, veljavno, podatki };
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  zacasno(mapa => {
    const poti = pripravi(process.argv[2], process.argv[3], mapa);
    const id = digest();
    console.log(id, "Spremenjenih virov:", poti.length);
    for (const ime of Object.keys(porocila)) {
      const graf = ime === "REPOSITORY_TRIVY";
      if (!graf && !poti.length) continue;
      try {
        if (!preglej(id, ime, join(mapa, graf ? "odvisnosti" : "koda"), poti).uspeh) {
          process.exitCode = 1;
          console.error(ime, "neuspešno");
        }
      } catch (napaka) {
        console.error(ime, napaka.message);
        process.exitCode = 1;
      }
    }
  });
}
