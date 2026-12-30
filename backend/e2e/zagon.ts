import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { setTimeout as pocakaj } from "node:timers/promises";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { potrjeneMigracije, preberiCilj, preveriMigracije, preveriOkolje, preveriPrazneTabele, zahtevaj } from "./baza";

const ci = process.argv[2] === "ci";
const testi = ["testi", "obratno", "ci"].includes(process.argv[2]);
const vrata = ci ? 5432 : 55432;
const aplikacija = testi || process.argv[2] === "aplikacija";
const pot = resolve(__dirname, "../prisma/migrations");
const ime = "prvihxi_e2e";
let geslo = randomBytes(32).toString("hex");
const imeVsebnika = "prvihxi-e2e-" + randomUUID();
const docker = (...args: string[]) => execFileSync("docker", ["--context", "default", ...args], {
  encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60_000,
  env: { ...process.env, POSTGRES_PASSWORD: geslo },
}).trim();

let faza = "pregled SQL";
let id = "";
async function izvedi() {
  const migracije = preveriMigracije(pot);
  faza = "zagon PostgreSQL 17";
  const slikaId = docker("image", "inspect", "postgres:17", "--format", "{{.Id}}");
  function preveriVsebnik() {
    const opis = docker("inspect", "--format",
      "{{.Id}} {{.Image}} {{.Config.Image}} {{.State.Running}} {{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", id);
    const [oznaka, dejanskaSlika, slika, deluje, naslov] = opis.split(" ");
    zahtevaj(oznaka === id && dejanskaSlika === slikaId && slika === "postgres:17" && deluje === "true" &&
      docker("port", id, "5432/tcp") === "127.0.0.1:" + vrata, "VSEBNIK");
    return naslov;
  }
  if (ci) {
    id = process.env.E2E_STORITEV ?? "";
    zahtevaj(/^[a-f0-9]{64}$/.test(id) && process.env.E2E_KORAKI, "STORITEV");
    preveriVsebnik();
    geslo = docker("exec", id, "printenv", "POSTGRES_PASSWORD");
    zahtevaj(/^[a-f0-9]{64}$/.test(geslo), "GESLO");
  } else {
    id = docker("create", "--rm", "--pull=never", "--name", imeVsebnika,
      "-p", "127.0.0.1:55432:5432", "-e", "POSTGRES_DB=" + ime, "-e", "POSTGRES_USER=" + ime,
      "-e", "POSTGRES_PASSWORD", "postgres:17");
    zahtevaj(/^[a-f0-9]{64}$/.test(id), "ID");
    docker("start", id);
  }
  const okolje = { ...process.env, E2E_MODE: "true", E2E_RUN_ID: id,
    E2E_DATABASE_URL: "postgresql://" + ime + ":" + geslo + "@127.0.0.1:" + vrata + "/" + ime };
  const connectionString = preveriOkolje(okolje);
  faza = "pripravljenost";
  for (let i = 0; i < 60; i++) {
    try {
      docker("exec", id, "pg_isready", "-h", "127.0.0.1", "-U", ime, "-d", ime);
      break;
    } catch {
      zahtevaj(i < 59, "CAS");
      await pocakaj(1000);
    }
  }

  async function preberi(poMigraciji = false) {
    const naslov = preveriVsebnik();
    const sistem = docker("exec", id, "psql", "-XAt", "-U", ime, "-d", ime,
      "-c", "SELECT system_identifier FROM pg_control_system()");
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 }) });
    try {
      const cilj = await preberiCilj(db, { sistem, naslov });
      if (poMigraciji) {
        const zgodovina = await db.$queryRaw<{ ime: string; uspeh: boolean }[]>`
          SELECT migration_name AS ime, finished_at IS NOT NULL AND rolled_back_at IS NULL AS uspeh
          FROM "_prisma_migrations" ORDER BY migration_name`;
        zahtevaj(zgodovina.every(x => x.uspeh) && zgodovina.map(x => x.ime).join() === migracije.join(), "ZGODOVINA");
        await db.$queryRaw`SELECT "opombaStatusa" FROM nogometas LIMIT 0`;
        await preveriPrazneTabele(db);
      }
      return { cilj, sistem, naslov };
    } finally {
      await db.$disconnect();
    }
  }

  faza = "preverjanje cilja";
  const { cilj } = await preberi();
  zahtevaj(cilj.prazna, "STANJE");
  console.log({ id, cilj, migracije });
  if (!testi && !["migracije", "podatki", "aplikacija"].includes(process.argv[2])) return;
  zahtevaj(ci || process.stdin.isTTY, "TERMINAL");
  const vnos = ci ? null : createInterface({ input: process.stdin, output: process.stdout });
  try {
    const potrditev = vnos ? await vnos.question("Po pregledu za migracije vnesi celoten ID tega vsebnika, sicer Enter: ") : id;
    if (!potrditev) { zahtevaj(!testi, "PREKINITEV"); return; }
    await potrjeneMigracije(okolje, potrditev, pot, preberi, () => {
      faza = "migrate deploy";
      execFileSync(process.execPath, [resolve(process.cwd(), "node_modules/prisma/build/index.js"),
        "migrate", "deploy", "--config", resolve(__dirname, "prisma.config.ts")],
      { env: { ...okolje, E2E_POTRDITEV: potrditev }, stdio: "pipe", timeout: 120_000 });
    });
    faza = "preverjanje migracij";
    const poMigracijah = await preberi(true);
    console.log("Potrjenih šest migracij, opomba statusa in 13 praznih tabel.");
    if (!aplikacija && process.argv[2] !== "podatki") return;
    faza = "potrditev priprave podatkov";
    const namen = testi ? "pripravo, pet testov v Chromiumu in povrnitev podatkov" : "pripravo in povrnitev podatkov";
    const soglasje = vnos ? await vnos.question("Za " + namen + " vnesi PODATKI " + id + ", sicer Enter: ") : "PODATKI " + id;
    if (!soglasje) { zahtevaj(!testi, "PREKINITEV"); return; }
    zahtevaj(soglasje === "PODATKI " + id, "POTRDITEV_PODATKOV");
    const preverjeno = await preberi(true);
    zahtevaj(preverjeno.sistem === poMigracijah.sistem && preverjeno.naslov === poMigracijah.naslov, "IDENTITETA");
    faza = "priprava podatkov";
    process.env.DATABASE_URL = preveriOkolje(okolje);
    process.env.BETTER_AUTH_URL = "http://127.0.0.1:3100";
    process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
    process.env.BETTER_AUTH_TELEMETRY = "0";
    const modul = aplikacija ? await import("./aplikacija") : undefined;
    const racuni = modul && new modul.TestniRacuni();
    const { povrniPodatke, naslovRegistracije } = await import("./povrnitev");
    const { prisma } = await import("../src/db");
    let pripravljeno = false;
    try {
      const { auth } = await import("../src/auth");
      const { pripraviPodatke } = await import("./priprava");
      const povzetek = await pripraviPodatke(prisma, preverjeno, id, soglasje, async (name, email, namen) => {
        const odgovor = await auth.api.signUpEmail({
          body: { name, email, password: racuni?.dodaj(namen, email) ?? randomBytes(24).toString("hex") },
        });
        return odgovor.user.id;
      });
      pripravljeno = true;
      console.log("Preverjeni testni podatki", povzetek);
      if (modul && racuni) {
        faza = "preverjanje izolirane aplikacije";
        const { katalog } = await import("./podatki");
        const podatki = katalog(id, new Date());
        const klub = podatki.klubi[0].id;
        const preveriBazo = async () => {
          const { sistem, naslov } = await preberi();
          zahtevaj(sistem === preverjeno.sistem && naslov === preverjeno.naslov, "IDENTITETA");
          await preberiCilj(prisma, preverjeno);
          zahtevaj(await prisma.klub.count({ where: { id: klub, naziv: "E2E Jantar" } }) === 1, "KLUB");
          return { sistem, naslov, klub };
        };
        const skrivnost = process.env.BETTER_AUTH_SECRET;
        if (!testi) {
          await modul.preveriAplikacijo(okolje, skrivnost, racuni, preveriBazo);
        } else {
          racuni.dodaj("registracija", naslovRegistracije(id));
          const { zazeniTest } = await import("./brskalnik");
          const preberiMesto = async () => {
            await preberiCilj(prisma, preverjeno);
            const mesto = await prisma.postava.findFirst({ where: {
              mostvoId: podatki.mostvi[0].id, krogId: podatki.krog.id,
              nogometasId: podatki.igralci.find(i => i.priimek === "Sokol")!.id,
              krog: { obracunan: false, rok: { gt: new Date() } },
            }, select: { mesto: true } });
            return mesto?.mesto ?? null;
          };
          // Omejitev prijav Better Auth je skupna vsem računom istega lokalnega naslova.
          let uspesni = 0;
          const vrstniRed = ["01", "02", "03", "04", "05"] as const;
          const korak = (ime: string) => resolve(process.env.E2E_KORAKI!, ime);
          if (ci) {
            const brezar = podatki.igralci.find(i => i.priimek === "Brezar")!;
            await modul.preveriAplikacijo(okolje, skrivnost, racuni, preveriBazo, undefined, brezar.id);
            writeFileSync(korak("pripravljeno"), "");
          }
          for (const oznaka of process.argv[2] === "obratno" ? [...vrstniRed].reverse() : vrstniRed) {
            if (ci) {
              const meja = Date.now() + 120000;
              while (!existsSync(korak(oznaka + ".zahteva"))) {
                zahtevaj(!existsSync(korak("konec")) && Date.now() < meja, "PREKINITEV");
                await pocakaj(200);
              }
            }
            let uspeh = false;
            faza = "Playwright E2E-" + oznaka;
            await modul.preveriAplikacijo(okolje, skrivnost, racuni, preveriBazo, async () => {
              uspeh = await zazeniTest(process.argv[3], oznaka, racuni, preberiMesto);
            });
            if (uspeh) uspesni++;
            if (ci) writeFileSync(korak(oznaka + (uspeh ? ".uspeh" : ".napaka")), "");
          }
          console.log("Uspešni scenariji E2E: " + uspesni + "/5.");
          faza = "Playwright";
          // V CI vsako napako vrne njen korak, skupni povzetek pa zahteva vseh pet uspehov.
          if (!ci) zahtevaj(uspesni === 5, "PLAYWRIGHT");
        }
      }
    } finally {
      racuni?.zapri();
      const prejsnja = faza;
      faza = "povrnitev podatkov";
      try {
        const zdaj = await preberi();
        zahtevaj(zdaj.sistem === preverjeno.sistem && zdaj.naslov === preverjeno.naslov, "IDENTITETA");
        await povrniPodatke(prisma, preverjeno, id, pripravljeno);
        const po = await preberi(true);
        zahtevaj(po.sistem === preverjeno.sistem && po.naslov === preverjeno.naslov, "IDENTITETA");
        if (pripravljeno) console.log("Potrjeno začetno stanje Žana Brezarja brez opombe.");
        console.log("Povrnitev potrjena, vseh 13 tabel je praznih.");
        faza = prejsnja;
      } finally {
        await prisma.$disconnect();
      }
    }
  } finally {
    vnos?.close();
  }
}

izvedi().catch(napaka => {
  const koda = napaka instanceof Error && /^[A-Z_]+$/.test(napaka.message) ? napaka.message : "IZVEDBA";
  if (ci && process.env.E2E_KORAKI) {
    writeFileSync(resolve(process.env.E2E_KORAKI, "vzrok"), faza + " – " + koda + "\n");
  }
  const opis: Record<string, string> = {
    STREZNIK_USTAVLJEN: "Strežnik se je ustavil pred potrditvijo pripravljenosti.",
    HTTP_PRIJAVA: "Prijavna stran ni vrnila pričakovanega odgovora HTTP 200.",
    NI_DOKAZA: "Manjka obrazec ali potrditev povezave aplikacije s testno bazo.",
    CAS_PRIJAVE: "Prijavna stran ni bila pripravljena v 60 sekundah.",
  };
  console.error(faza, koda, opis[koda] ?? "Preverjanje ni uspelo.");
  process.exitCode = 1;
}).finally(() => {
  if (!ci && /^[a-f0-9]{64}$/.test(id)) {
    try { docker("rm", "-f", id); }
    catch {
      console.error("Sprostitev vsebnika ni potrjena. Preveri ID", id);
      process.exitCode = 1;
    }
  }
});
