import {
  constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep, isAbsolute } from "node:path";
import process from "node:process";

export function cistoOkolje(vir) {
  const okolje = { TZ: "UTC", CHECKPOINT_DISABLE: "1", PRISMA_GENERATE_SKIP_AUTOINSTALL: "true" };
  for (const ime of ["PATH", "SystemRoot", "TEMP", "TMP", "HOME", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "PATHEXT"]) {
    if (vir[ime]) okolje[ime] = vir[ime];
  }
  return okolje;
}

export function preveriVrata(port = 55432) {
  return new Promise((uspeh, napaka) => {
    const streznik = createServer(odjemalec => odjemalec.destroy());
    streznik.once("error", napaka);
    streznik.listen({ host: "127.0.0.1", port, exclusive: true }, () =>
      streznik.close(napakaZapiranja => napakaZapiranja ? napaka(napakaZapiranja) : uspeh()));
  });
}

function deli(koren, pot) {
  const razlika = relative(koren, pot);
  if (!razlika || isAbsolute(razlika) || razlika.split(sep)[0] === "..")
    throw new Error("ZUNAJ_KORENA");
  return razlika.split(sep);
}

// Preverimo vsak člen pred branjem. lstat zazna tudi Windows junction.
function preveriPot(koren, pot) {
  let trenutna = koren;
  for (const del of deli(koren, pot)) {
    trenutna = join(trenutna, del);
    if (lstatSync(trenutna).isSymbolicLink()) throw new Error("POVEZAVA");
  }
  if (relative(pot, realpathSync.native(pot))) throw new Error("PREUSMERITEV");
}

function kopiraj(vir, cilj) {
  const stanje = lstatSync(vir);
  if (!stanje.isFile() || stanje.isSymbolicLink()) throw new Error("DATOTEKA");
  mkdirSync(dirname(cilj), { recursive: true });
  copyFileSync(vir, cilj, constants.COPYFILE_EXCL);
}

export function kopirajProjekt(koren, cilj, podatki = false) {
  const pot = join(koren, "backend/prisma/migrations");
  preveriPot(koren, pot);
  const mape = readdirSync(pot).filter(ime => ime !== "migration_lock.toml");
  if (mape.length !== 6 || mape.some(ime => !/^\d{14}_[a-z_]+$/.test(ime)))
    throw new Error("NABOR_MIGRACIJ");
  const datoteke = [
    "e2e/zagon.ts", "e2e/baza.ts", "e2e/prisma.config.ts",
    "prisma/schema.prisma", "prisma/migrations/migration_lock.toml",
  ];
  if (podatki) datoteke.push("e2e/priprava.ts", "e2e/povrnitev.ts", "e2e/podatki.ts", "src/auth.ts", "src/db.ts", "src/krog.ts");
  for (const ime of mape) {
    const mapa = join(pot, ime);
    preveriPot(koren, mapa);
    if (readdirSync(mapa).join() !== "migration.sql") throw new Error("VSEBINA_MAPE");
    datoteke.push("prisma/migrations/" + ime + "/migration.sql");
  }
  for (const ime of datoteke) {
    const vir = join(koren, "backend", ime);
    preveriPot(koren, vir);
    if (lstatSync(vir).nlink !== 1) throw new Error("TRDA_POVEZAVA");
    kopiraj(vir, join(cilj, ime));
  }
}

// Kopiramo le izvršilne datoteke in podatke nameščenih paketov.
// Povezav iz pnpm ne prenašamo. Nove kažejo samo na kopije v začasnem imeniku.
// Javna koda knjižnic z imeni, ki bi jih sicer izločil filter varnostnih kopij in poverilnic.
const DOVOLJENI_MODULI = new Set([
  "caniuse-lite/data/features/credential-management.js",
  "@better-auth/core/dist/oauth2/basic-credentials.mjs",
  "@better-auth/core/dist/oauth2/client-credentials-token.mjs",
  "better-auth/dist/plugins/two-factor/backup-codes",
]);

function kopirajPaket(vir, cilj, modul) {
  for (const ime of readdirSync(vir)) {
    const datoteka = modul + "/" + ime;
    if (ime.startsWith(".") || /^(node_modules|tests?|docs?|examples?|backups?)$/i.test(ime)
      || !DOVOLJENI_MODULI.has(datoteka) && /(?:^|[._-])(?:backup|bak|old|orig|credentials?)(?:[._-]|$)/i.test(ime)) continue;
    if (/^(secret|private)\.json$/i.test(ime)) continue;
    const pot = join(vir, ime);
    const stanje = lstatSync(pot);
    if (stanje.isSymbolicLink()) throw new Error("POVEZAVA_PAKETA");
    if (stanje.isDirectory()) kopirajPaket(pot, join(cilj, ime), datoteka);
    else if (/\.(?:[cm]?js|json|node|wasm|exe|dll|so|dylib|css|woff2?|d\.ts|d\.mts|svg|png|html)$/.test(ime)
      || datoteka === "typescript/bin/tsc" || datoteka === "next/dist/lib/server-external-packages.jsonc"
      || datoteka === "next/dist/bin/next" || /^(esbuild|schema-engine-[\w.-]+)$/.test(ime)) kopiraj(pot, join(cilj, ime));
  }
}

const APLIKACIJA = [
  "backend/package.json", "frontend/package.json", "frontend/postcss.config.mjs", "frontend/tsconfig.json",
  "backend/src/index.ts",
  "backend/src/mostvo.ts",
  "backend/src/nastop.ts",
  "backend/src/nogometasi-baza.ts",
  "backend/src/nogometasi.ts",
  "backend/src/postava-baza.ts",
  "backend/src/postava.ts",
  "backend/src/pravila.ts",
  "backend/src/prestop-baza.ts",
  "backend/src/prestop.ts",
  "backend/src/status-nogometasa.ts",
  "backend/src/tekma-baza.ts",
  "frontend/src/app/(prijava)/layout.tsx",
  "frontend/src/app/(prijava)/prijava/PrijavaObrazec.tsx",
  "frontend/src/app/(prijava)/prijava/page.tsx",
  "frontend/src/app/(prijava)/registracija/RegistracijaObrazec.tsx",
  "frontend/src/app/(prijava)/registracija/page.tsx",
  "frontend/src/app/api/auth/[...all]/route.ts",
  "frontend/src/app/api/v1/urednik/nogometasi/[id]/status/route.ts",
  "frontend/src/app/api/v1/urednik/nogometasi/odzivi.ts",
  "frontend/src/app/api/v1/urednik/nogometasi/route.ts",
  "frontend/src/app/favicon.ico",
  "frontend/src/app/globals.css",
  "frontend/src/app/layout.tsx",
  "frontend/src/app/mostvo/IzbiraMostva.tsx",
  "frontend/src/app/mostvo/actions.ts",
  "frontend/src/app/mostvo/page.tsx",
  "frontend/src/app/nogometasi/SeznamNogometasev.tsx",
  "frontend/src/app/nogometasi/page.tsx",
  "frontend/src/app/page.tsx",
  "frontend/src/app/postava/UrejanjePostave.tsx",
  "frontend/src/app/postava/actions.ts",
  "frontend/src/app/postava/page.tsx",
  "frontend/src/app/prestopi/IzbiraPrestopa.tsx",
  "frontend/src/app/prestopi/actions.ts",
  "frontend/src/app/prestopi/page.tsx",
  "frontend/src/app/urednik/nogometasi/UrejanjeStatusaNogometasa.tsx",
  "frontend/src/app/urednik/nogometasi/actions.ts",
  "frontend/src/app/urednik/nogometasi/page.tsx",
  "frontend/src/app/urednik/tekme/[id]/VnosStatistike.tsx",
  "frontend/src/app/urednik/tekme/[id]/page.tsx",
  "frontend/src/app/urednik/tekme/actions.ts",
  "frontend/src/app/urednik/tekme/page.tsx",
  "frontend/src/components/Glava.tsx",
  "frontend/src/components/Gumb.tsx",
  "frontend/src/components/Igrisce.tsx",
  "frontend/src/components/IgrisceMostva.tsx",
  "frontend/src/components/IgriscePostave.tsx",
  "frontend/src/components/Napaka.tsx",
  "frontend/src/components/NiDostopa.tsx",
  "frontend/src/components/OdjavaGumb.tsx",
  "frontend/src/components/Odstevanje.tsx",
  "frontend/src/components/OznakaStatusaNogometasa.tsx",
  "frontend/src/components/Polje.tsx",
  "frontend/src/lib/auth-client.ts",
  "frontend/src/lib/napake.ts",
  "frontend/src/lib/seja.ts",
];

export function kopirajAplikacijo(koren, cilj) {
  for (const ime of APLIKACIJA) {
    const vir = join(koren, ime);
    preveriPot(koren, vir);
    if (lstatSync(vir).nlink !== 1) throw new Error("TRDA_POVEZAVA");
    kopiraj(vir, join(cilj, ime));
  }
  for (const [vir, pot] of [
    ["e2e/next-e2e.mjs", "frontend/next.config.mjs"],
    ["e2e/Preverjanje.tsx", "frontend/src/app/(prijava)/template.tsx"],
    ["backend/e2e/brskalnik.ts", "backend/e2e/brskalnik.ts"],
    ["backend/e2e/aplikacija.ts", "backend/e2e/aplikacija.ts"],
    ["backend/e2e/izolacija.mjs", "backend/e2e/izolacija.mjs"],
  ]) {
    preveriPot(koren, join(koren, vir));
    if (lstatSync(join(koren, vir)).nlink !== 1) throw new Error("TRDA_POVEZAVA");
    kopiraj(join(koren, vir), join(cilj, pot));
  }
}

export function kopirajOdvisnosti(koren, cilj, podatki = false, aplikacija = false) {
  const shramba = join(koren, "node_modules/.pnpm");
  const moduli = join(koren, "backend/node_modules");
  preveriPot(koren, shramba);
  preveriPot(koren, moduli);
  const kopije = new Map();
  function dodaj(iz, v, ime, obvezen) {
    if (!/^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(ime)) throw new Error("IME_PAKETA");
    if (!obvezen && ime === "@tailwindcss/oxide-wasm32-wasi" && process.arch !== "wasm32") return;
    const povezava = join(iz, ime);
    if (ime.startsWith("@")) {
      if (!obvezen && !lstatSync(dirname(povezava), { throwIfNoEntry: false })) return;
      preveriPot(koren, dirname(povezava));
    }
    const podatek = lstatSync(povezava, { throwIfNoEntry: false });
    if (!podatek && !obvezen) return;
    if (!podatek?.isSymbolicLink()) throw new Error("MANJKA_PAKET");
    const vir = resolve(dirname(povezava), readlinkSync(povezava));
    const [mapa, ...ostalo] = deli(shramba, vir);
    if (!mapa.startsWith((ime.replace("/", "+") + "@").slice(0, 27)) || ostalo.join("/") !== "node_modules/" + ime)
      throw new Error("CILJ_PAKETA");
    preveriPot(shramba, vir);
    if (!obvezen) {
      const opis = join(vir, "package.json");
      preveriPot(vir, opis);
      const { os, cpu } = JSON.parse(readFileSync(opis, "utf8"));
      if ((os && !os.includes(process.platform)) || (cpu && !cpu.includes(process.arch))) return;
    }
    let kopija = kopije.get(vir);
    if (!kopija) {
      const prostor = join(cilj, "paketi", String(kopije.size), "node_modules");
      kopija = join(prostor, ime);
      kopije.set(vir, kopija);
      kopirajPaket(vir, kopija, ime);
      const paket = JSON.parse(readFileSync(join(kopija, "package.json"), "utf8"));
      if (paket.name !== ime) throw new Error("IME_PAKETA");
      const odvisnosti = { ...paket.dependencies, ...paket.optionalDependencies, ...paket.peerDependencies };
      for (const imeOdvisnosti of Object.keys(odvisnosti)) {
        if ((ime === "better-auth" || ime === "next") && paket.peerDependenciesMeta?.[imeOdvisnosti]?.optional && !paket.dependencies?.[imeOdvisnosti]
          && !paket.optionalDependencies?.[imeOdvisnosti] && imeOdvisnosti !== "@prisma/client") continue;
        if (imeOdvisnosti !== ime && (ime.startsWith("@types/") || !imeOdvisnosti.startsWith("@types/")))
          dodaj(join(shramba, mapa, "node_modules"), prostor, imeOdvisnosti,
            Boolean(paket.dependencies?.[imeOdvisnosti] && !paket.optionalDependencies?.[imeOdvisnosti]));
      }
    }
    const lokalna = join(v, ime);
    mkdirSync(dirname(lokalna), { recursive: true });
    symlinkSync(kopija, lokalna, process.platform === "win32" ? "junction" : "dir");
  }
  const paketi = ["prisma", "tsx", "@prisma/client", "@prisma/adapter-pg"];
  if (podatki) paketi.push("better-auth");
  for (const ime of paketi)
    dodaj(moduli, join(cilj, "node_modules"), ime, true);
  if (aplikacija) {
    const frontend = join(koren, "frontend/node_modules");
    preveriPot(koren, frontend);
    for (const ime of ["next", "react", "react-dom", "typescript", "@types/node", "@types/react",
      "@types/react-dom", "@fontsource/barlow", "@fontsource/barlow-condensed", "@tailwindcss/postcss", "tailwindcss"])
      dodaj(frontend, join(cilj, "node_modules"), ime, true);
    symlinkSync(join(cilj, "backend"), join(cilj, "node_modules/backend"), process.platform === "win32" ? "junction" : "dir");
  }
}

export async function zacasno(koren, izvedi) {
  const osnova = realpathSync.native(tmpdir());
  const razlika = relative(koren, osnova);
  if (!isAbsolute(razlika) && razlika !== ".." && !razlika.startsWith(".." + sep)) throw new Error("TEMP_V_PROJEKTU");
  const cilj = mkdtempSync(join(osnova, "prvihxi-e2e-"));
  try {
    return await izvedi(cilj);
  } finally {
    preveriPot(osnova, cilj);
    rmSync(cilj, { recursive: true, maxRetries: 10, retryDelay: 150 });
  }
}
