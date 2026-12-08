import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { izracunajRok, jeRokPotekel } from "./krog";
import { preveriPostavo, privzetaPostava } from "./postava";
import { PRAVILA, sestejCene } from "./pravila";
import { izberiTestnoMostvo, pripraviZacasneNogometase, preveriNaborZaPovrnitev } from "./us09-11-izbira-mostva";
import { Prisma, type Vloga } from "./generated/prisma/client";
import type { StatusNogometasa } from "./status-nogometasa";

type Posnetek = {
  baza: "prvihxi_test";
  oznaka: string;
  krogId: string;
  rok: string;
  noviRok: string;
  tekme: { id: string; zacetek: string; noviZacetek: string }[];
  igralci: { id: string; status: StatusNogometasa; opombaStatusa: string | null }[];
  zacasniIds: string[];
};

const VLOGE = ["urednik", "menedzer", "admin"] as const satisfies readonly Vloga[];
const IME_MOSTVA = "US09-11 Testno moštvo";
const URA = 60 * 60 * 1000;
const eposta = (vloga: Vloga, oznaka: string) => `us09-11-${vloga}-${oznaka}@example.invalid`;

function zahtevaj(pogoj: unknown, koda: string): asserts pogoj {
  if (!pogoj) throw new Error(koda);
}

function preveriUrl(): string {
  let url: URL;
  try {
    url = new URL(process.env.US09_TEST_DATABASE_URL ?? "");
  } catch {
    throw new Error("NEVELJAVEN_CILJ");
  }
  zahtevaj(url.protocol === "postgresql:" && url.host === "127.0.0.1:5433"
    && url.pathname === "/prvihxi_test" && !url.search && !url.hash, "NEVELJAVEN_CILJ");
  return url.href;
}

async function preveriBazo(tx: Prisma.TransactionClient) {
  const [cilj] = await tx.$queryRaw<{ baza: string; shema: string }[]>`
    SELECT current_database() AS baza, current_schema() AS shema
  `;
  zahtevaj(cilj?.baza === "prvihxi_test" && cilj.shema === "public", "NAPACNA_BAZA");
  const [migracija] = await tx.$queryRaw<{ uporabljena: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM public._prisma_migrations
      WHERE migration_name = '20261206181000_opomba_statusa_nogometasa'
        AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    ) AS uporabljena
  `;
  zahtevaj(migracija?.uporabljena, "MANJKA_MIGRACIJA");
  zahtevaj(await tx.klub.count() === 10
    && await tx.nastop.count() === 3792, "NEPRICAKOVANI_PODATKI_US08");
}

async function main() {
  const [nacin, pot] = process.argv.slice(2);
  zahtevaj((nacin === "pripravi" || nacin === "povrni") && pot && isAbsolute(pot), "NEVELJAVNI_ARGUMENTI");
  process.env.DATABASE_URL = preveriUrl();
  const { prisma } = await import("./db");

  try {
    faza = "bralni predpregled";
    await preveriBazo(prisma);

    if (nacin === "povrni") {
      faza = "povrnitev namenskih zapisov in posnetka";
      const posnetek = JSON.parse(await readFile(pot, "utf8")) as Posnetek;
      zahtevaj(posnetek.baza === "prvihxi_test" && /^[a-f0-9]{32}$/.test(posnetek.oznaka)
        && posnetek.igralci.length === 5 && posnetek.tekme.length > 0
        && Array.isArray(posnetek.zacasniIds) && posnetek.zacasniIds.length === 10
        && posnetek.zacasniIds.every((id, indeks) => id === `us09-11-${posnetek.oznaka}-${indeks + 1}`),
      "NEVELJAVEN_POSNETEK");
      await prisma.$transaction(async (tx) => {
        await preveriBazo(tx);
        const zacasni = await tx.nogometas.findMany({
          where: { id: { startsWith: `us09-11-${posnetek.oznaka}-` } }, select: { id: true },
        });
        zahtevaj(preveriNaborZaPovrnitev(await tx.nogometas.count(), zacasni.map(({ id }) => id), posnetek.zacasniIds),
          "NEPRICAKOVAN_NABOR_ZA_POVRNITEV");
        const krog = await tx.krog.findUniqueOrThrow({ where: { stevilka: 36 }, include: { tekme: true } });
        const zePovrnjen = krog.rok.toISOString() === posnetek.rok;
        zahtevaj(krog.id === posnetek.krogId && (zePovrnjen || krog.rok.toISOString() === posnetek.noviRok)
          && (zePovrnjen ? zacasni.length === 0 : zacasni.length === 10)
          && krog.tekme.length === posnetek.tekme.length, "NEPRICAKOVAN_ROK");
        for (const tekma of posnetek.tekme) {
          const trenutna = krog.tekme.find(({ id }) => id === tekma.id);
          zahtevaj(trenutna?.zacetek.toISOString() === (zePovrnjen ? tekma.zacetek : tekma.noviZacetek),
            "NEPRICAKOVANA_TEKMA");
        }
        const racuni = await tx.user.findMany({
          where: { email: { in: VLOGE.map((vloga) => eposta(vloga, posnetek.oznaka)) } },
          include: { mostvo: true },
        });
        zahtevaj(await tx.user.count() === racuni.length, "NEPRICAKOVANI_RACUNI");
        zahtevaj(racuni.every(({ mostvo }) => mostvo === null || mostvo.ime === IME_MOSTVA), "NEPRICAKOVANO_MOSTVO");
        if (!zePovrnjen) {
          for (const { id, status, opombaStatusa } of posnetek.igralci)
            await tx.nogometas.update({ where: { id }, data: { status, opombaStatusa } });
          for (const { id, zacetek } of posnetek.tekme)
            await tx.tekma.update({ where: { id }, data: { zacetek } });
          await tx.krog.update({ where: { id: krog.id }, data: { rok: posnetek.rok } });
        }
        await tx.user.deleteMany({ where: { id: { in: racuni.map(({ id }) => id) } } });
        await tx.nogometas.deleteMany({ where: { id: { in: posnetek.zacasniIds } } });
        zahtevaj(await tx.nogometas.count() === 112, "NEPOPOLNA_POVRNITEV");
      });
      console.log("US09-11: namenski podatki povrnjeni.");
      return;
    }

    faza = "preverjanje začetnega stanja";
    zahtevaj(await prisma.user.count() === 0 && await prisma.mostvo.count() === 0
      && await prisma.postava.count() === 0, "NEPRAZNI_UPORABNISKI_PODATKI");
    const krogi = await prisma.krog.findMany({ orderBy: { stevilka: "asc" }, include: { tekme: true } });
    const zadnji = krogi.at(-1);
    const zaklenjeni = krogi.at(-2);
    zahtevaj(krogi.length === 36 && krogi.every((krog, indeks) => krog.stevilka === indeks + 1 && jeRokPotekel(krog.rok))
      && zadnji && zaklenjeni && zadnji.tekme.length > 0, "NEPRICAKOVANI_KROGI");
    const geslo = process.env.US09_TEST_PASSWORD;
    zahtevaj(geslo && geslo.length >= 12, "MANJKA_TESTNO_GESLO");
    zahtevaj(process.env.BETTER_AUTH_URL === "http://127.0.0.1:3109"
      && (process.env.BETTER_AUTH_SECRET?.length ?? 0) >= 32, "MANJKA_LOKALNA_AVTENTIKACIJA");

    faza = "sestavljanje testnega moštva";
    const igralci = await prisma.nogometas.findMany({ include: { klub: true } });
    zahtevaj(igralci.length === 112 && igralci.every(({ pozicija, cena }) => pozicija === "OB" && Number(cena) === 7.1),
      "NEPRICAKOVANI_NOGOMETASI_US08");
    const oznaka = randomUUID().replaceAll("-", "");
    const zacasni = pripraviZacasneNogometase(await prisma.klub.findMany(), oznaka);
    const kandidati = igralci.map(({ id, pozicija, cena, klub }) => ({
      id, pozicija, cena: Number(cena), klub: klub.naziv,
    }));
    const { mostvo: izbor, diagnostika } = izberiTestnoMostvo([...kandidati, ...zacasni]);
    if (!izbor) console.error(`US09-11 | pregled nabora | ${JSON.stringify(diagnostika)}`);
    zahtevaj(izbor, "NI_VELJAVNE_SESTAVE");
    zahtevaj(sestejCene(izbor) === 95.5 && zacasni.every(({ id }) => izbor.some((n) => n.id === id)),
      "NEPRICAKOVANA_SESTAVA");
    const postava = privzetaPostava(izbor);
    zahtevaj(preveriPostavo(postava).length === 0, "POSTAVA_NI_VALIDNA");
    const prviZacetek = Math.min(...zadnji.tekme.map(({ zacetek }) => zacetek.getTime()));
    const premik = Date.now() + 49 * URA - prviZacetek;
    const tekme = zadnji.tekme.map(({ id, zacetek }) => ({
      id, zacetek: zacetek.toISOString(), noviZacetek: new Date(zacetek.getTime() + premik).toISOString(),
    }));
    const posnetek: Posnetek = {
      baza: "prvihxi_test", oznaka, krogId: zadnji.id,
      rok: zadnji.rok.toISOString(), noviRok: izracunajRok(tekme.map(({ noviZacetek }) => new Date(noviZacetek))).toISOString(),
      tekme, igralci: igralci.filter(({ id }) => izbor.some((n) => n.id === id))
        .map(({ id, status, opombaStatusa }) => ({ id, status, opombaStatusa })),
      zacasniIds: zacasni.map(({ id }) => id),
    };

    faza = "shranjevanje posnetka pred zapisi";
    await writeFile(pot, JSON.stringify(posnetek, null, 2), { flag: "wx" });
    faza = "registracija namenskih računov";
    const { auth } = await import("./auth");
    for (const vloga of VLOGE) {
      await auth.api.signUpEmail({
        body: { name: `US09-11 ${vloga}`, email: eposta(vloga, posnetek.oznaka), password: geslo },
      });
    }

    faza = "vloge, moštvo, roki in shranjena postava";
    await prisma.$transaction(async (tx) => {
      await preveriBazo(tx);
      zahtevaj(await tx.nogometas.count() === 112, "NEPRICAKOVANI_NOGOMETASI_US08");
      await tx.nogometas.createMany({
        data: zacasni.map(({ id, klubId, ime, priimek, pozicija, cena }) => ({ id, klubId, ime, priimek, pozicija, cena })),
      });
      for (const vloga of VLOGE)
        await tx.user.update({ where: { email: eposta(vloga, posnetek.oznaka) }, data: { vloga } });
      const menedzer = await tx.user.findUniqueOrThrow({ where: { email: eposta("menedzer", posnetek.oznaka) } });
      const mostvo = await tx.mostvo.create({
        data: { uporabnikId: menedzer.id, ime: IME_MOSTVA,
          proracun: Math.round((PRAVILA.proracun - sestejCene(izbor)) * 10) / 10 },
      });
      await tx.mostvoNogometas.createMany({ data: izbor.map(({ id }) => ({ mostvoId: mostvo.id, nogometasId: id })) });
      await tx.postava.createMany({ data: postava.map(({ id, mesto, kapetan }) => ({
        mostvoId: mostvo.id, nogometasId: id, krogId: zaklenjeni.id, mesto, kapetan,
      })) });
      for (const tekma of posnetek.tekme)
        await tx.tekma.update({ where: { id: tekma.id, zacetek: tekma.zacetek }, data: { zacetek: tekma.noviZacetek } });
      await tx.krog.update({ where: { id: zadnji.id, rok: posnetek.rok }, data: { rok: posnetek.noviRok } });
    });

    for (const vloga of VLOGE) console.log(`${vloga}: ${eposta(vloga, posnetek.oznaka)}`);
    console.log(`Odprt krog 36 (rok ${posnetek.noviRok}), shranjena zaklenjena postava v krogu 35.`);
    for (const { id, mesto, kapetan } of postava) {
      const igralec = igralci.find((n) => n.id === id) ?? zacasni.find((n) => n.id === id)!;
      console.log(`${mesto}. ${igralec.ime} ${igralec.priimek}, ${igralec.pozicija}${kapetan ? " (kapetan)" : ""}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

let faza = "preverjanje zagona";
main().catch((napaka: unknown) => {
  const vrsta = napaka instanceof Error ? napaka.constructor.name : "Neznana";
  const koda = napaka instanceof Prisma.PrismaClientKnownRequestError ? napaka.code
    : napaka instanceof Error && /^[A-Z0-9_]+$/.test(napaka.message) ? napaka.message : "brez";
  console.error(`US09-11 | faza=${faza} | vrsta=${vrsta} | koda=${koda}`);
  process.exitCode = 1;
});
