import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const izloceno = new Set([
  "node_modules", "generated", ".next", "dist", "build", "out", "coverage",
  "test-results", "e2e-results", "playwright-report", "blob-report",
  "megalinter-reports", ".playwright-mcp", "next-env.d.ts", ".git"
]);
export const manifesti = [
  "pnpm-lock.yaml", "pnpm-workspace.yaml", "package.json",
  ...["frontend", "backend", "mcp-server"].map(ime => ime + "/package.json")
];

export function izberi(poti, drevo) {
  return poti.filter(pot => {
    if (!/^(frontend|backend|e2e)(\/|$)|^playwright\.config\.ts$/.test(pot)) return false;
    const deli = pot.toLowerCase().split("/");
    if (deli.some(del => izloceno.has(del) || del.startsWith(".env") || /\.(key|pem)$/.test(del))) return false;
    if (/[\\:\x00-\x1f<>?"*|]/.test(pot) ||
        deli.some(del => !del || /[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/.test(del))) {
      throw Error("Nevarna pot v razliki.");
    }
    preveriVnos(drevo.get(pot));
    return /\.tsx?$/.test(pot);
  });
}

function preveriVnos(vnos) {
  if (!/^100(644|755) blob [a-f0-9]{40}$/.test(vnos)) {
    throw Error("Manjkajoč ali neregularen vnos Git.");
  }
}

function git(...args) {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"]
  });
}

function seznam(...args) {
  const niz = new TextDecoder("utf-8", { fatal: true }).decode(git(...args));
  return niz ? niz.slice(0, -1).split("\0") : [];
}

export function pripravi(osnova, glava, mapa) {
  for (const sha of [osnova, glava]) {
    if (!/^[a-f0-9]{40}$/.test(sha) || git("cat-file", "-t", sha).toString().trim() !== "commit") {
      throw Error("Neveljavna revizija.");
    }
  }
  const prednik = git("merge-base", "--all", osnova, glava).toString().trim();
  if (!/^[a-f0-9]{40}$/.test(prednik)) throw Error("Neenoličen skupni prednik.");
  const drevo = new Map(seznam("ls-tree", "-rz", "--full-tree", glava).map(vrstica => {
    const i = vrstica.indexOf("\t");
    return [vrstica.slice(i + 1), vrstica.slice(0, i)];
  }));
  // Preimenovanje obravnavamo kot izbris in dodajanje brez branja stare vsebine.
  const poti = izberi(seznam("diff", "--no-ext-diff", "--no-textconv", "--name-only",
    "--no-renames", "-z", "--diff-filter=ACMT", prednik, glava, "--"), drevo);
  for (const [ime, izbor] of [["koda", poti], ["odvisnosti", manifesti]]) {
    for (const pot of izbor) {
      const vnos = drevo.get(pot);
      preveriVnos(vnos);
      const podatki = git("cat-file", "blob", vnos.split(" ")[2]);
      if (pot.endsWith("package.json")) JSON.parse(podatki.toString());
      if (pot === "pnpm-lock.yaml") preveriZaklep(podatki.toString());
      const cilj = join(mapa, ime, pot);
      mkdirSync(dirname(cilj), { recursive: true });
      writeFileSync(cilj, podatki, { flag: "wx" });
    }
  }
  return poti;
}

export function preveriZaklep(niz) {
  const uvozniki = niz.split(/^importers:\s*$/m)[1]?.split(/^\S/m)[0] ?? "";
  if (!/^lockfileVersion: '9\.0'\r?$/m.test(niz) ||
      !/^  backend:\r?$/m.test(uvozniki) || !/^  frontend:\r?$/m.test(uvozniki)) {
    throw Error("Manjka zaklep v9 ali uvoznik.");
  }
}
