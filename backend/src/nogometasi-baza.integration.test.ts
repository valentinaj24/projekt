import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, it, vi } from "vitest";
import { Prisma, PrismaClient } from "./generated/prisma/client";
import { naloziNogometase, poisciNogometaseZaUrednika, shraniStatusNogometasa } from "./nogometasi-baza";
import { naloziPostavo } from "./postava-baza";
import type { StatusNogometasa } from "./status-nogometasa";

const povezava = vi.hoisted(() => ({ transakcija: null as Prisma.TransactionClient | null }));
vi.mock("./db", () => ({
  prisma: {
    get nogometas() { return povezava.transakcija!.nogometas; },
    get klub() { return povezava.transakcija!.klub; },
    get krog() { return povezava.transakcija!.krog; },
    get nastop() { return povezava.transakcija!.nastop; },
    get mostvo() { return povezava.transakcija!.mostvo; },
    get postava() { return povezava.transakcija!.postava; },
    // Kataloške poizvedbe že tečejo v isti transakciji RepeatableRead.
    $transaction: (poizvedbe: PromiseLike<unknown>[]) => Promise.all(poizvedbe),
  },
}));

function testniUrl(): string {
  const url = new URL(process.env.US09_TEST_DATABASE_URL ?? "");
  if (
    url.protocol !== "postgresql:" || url.host !== "127.0.0.1:5433" ||
    url.pathname !== "/prvihxi_test" || url.search || url.hash
  ) throw new Error("NapacenCilj");
  return url.href;
}

class PovrniTestneZapise extends Error {}

function varnaNapaka(faza: string, napaka: unknown): Error {
  const vrsta = napaka instanceof Error ? napaka.constructor.name : "Neznana";
  const koda = napaka instanceof Prisma.PrismaClientKnownRequestError ? napaka.code
    : napaka instanceof Prisma.PrismaClientInitializationError ? napaka.errorCode : undefined;
  return new Error(`US09-10 | faza=${faza} | vrsta=${vrsta} | koda=${koda ?? "brez"}`);
}

it.runIf(process.env.US09_INTEGRATION === "1")(
  "shrani, poišče in prebere statuse v PostgreSQL ter povrne testne zapise",
  async () => {
    let faza = "preverjanje povezovalnega naslova";
    let klient: PrismaClient | undefined;
    let napakaObZapiranju: Error | undefined;
    const id = randomUUID();
    try {
      klient = new PrismaClient({ adapter: new PrismaPg({ connectionString: testniUrl() }) });
      await klient.$transaction(async (tx) => {
        faza = "strežniško preverjanje cilja";
        const [cilj] = await tx.$queryRaw<{ baza: string; shema: string }[]>`
          SELECT current_database() AS baza, current_schema() AS shema
        `;
        expect(cilj).toEqual({ baza: "prvihxi_test", shema: "public" });

        faza = "preverjanje migracije in podatkov US-08";
        const [migracija] = await tx.$queryRaw<{ uporabljena: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM public._prisma_migrations
            WHERE migration_name = '20261206181000_opomba_statusa_nogometasa'
              AND finished_at IS NOT NULL AND rolled_back_at IS NULL
          ) AS uporabljena
        `;
        expect(migracija?.uporabljena).toBe(true);
        expect(await tx.nogometas.count()).toBe(112);
        expect(await tx.klub.count()).toBe(10);
        expect(await tx.nastop.count()).toBe(3792);
        const klub = await tx.klub.findFirstOrThrow({ orderBy: { id: "asc" } });
        const krog = await tx.krog.findFirstOrThrow({ orderBy: { stevilka: "asc" } });
        const drugi = await tx.nogometas.findFirstOrThrow({ orderBy: { id: "asc" } });

        faza = "priprava izoliranih zapisov";
        povezava.transakcija = tx;
        const priimek = `Status${id}`;
        const igralec = await tx.nogometas.create({
          data: { id, ime: `Preizkus${id}`, priimek, klubId: klub.id, pozicija: "VR", cena: 5 },
        });
        const uporabnik = await tx.user.create({
          data: { id, name: "Preizkus US-09", email: `${id}@example.invalid` },
        });
        const mostvo = await tx.mostvo.create({ data: { ime: "Preizkus US-09", uporabnikId: uporabnik.id } });
        await tx.mostvoNogometas.create({ data: { mostvoId: mostvo.id, nogometasId: id } });
        await tx.postava.create({
          data: { mostvoId: mostvo.id, nogometasId: id, krogId: krog.id, mesto: 1, kapetan: true },
        });

        faza = "iskanje po delu imena in priimka";
        for (const iskanje of [igralec.ime.slice(2).toUpperCase(), priimek.slice(2).toUpperCase()]) {
          expect(await poisciNogometaseZaUrednika(` ${iskanje} `)).toEqual([
            expect.objectContaining({ id, klub: { naziv: klub.naziv }, status: "na_voljo", opombaStatusa: null }),
          ]);
        }
        expect(await poisciNogometaseZaUrednika(`%${id}`)).toEqual([]);

        async function preveriBranje(status: StatusNogometasa, opombaStatusa: string | null) {
          const pricakovano = { id, status, opombaStatusa };
          expect(await poisciNogometaseZaUrednika(priimek)).toEqual([expect.objectContaining(pricakovano)]);
          expect((await naloziNogometase({ q: priimek })).vrstice).toEqual([expect.objectContaining(pricakovano)]);
          expect((await naloziPostavo(uporabnik.id, krog.stevilka))?.igralci).toEqual([
            expect.objectContaining({ ...pricakovano, mesto: 1, kapetan: true }),
          ]);
        }

        faza = "zapis in branje poškodbe";
        const opomba = "š".repeat(100);
        expect(await shraniStatusNogometasa(id, "poskodovan", opomba))
          .toEqual({ ok: true, id, status: "poskodovan", opombaStatusa: opomba });
        await preveriBranje("poskodovan", opomba);

        faza = "zavrnitev neveljavnega zapisa";
        expect(await shraniStatusNogometasa(id, "kaznovan", opomba + "š"))
          .toMatchObject({ ok: false, polje: "opombaStatusa" });
        expect(await shraniStatusNogometasa(id, "neveljaven", ""))
          .toMatchObject({ ok: false, polje: "status" });
        expect(await shraniStatusNogometasa(randomUUID(), "kaznovan"))
          .toEqual({ ok: false, koda: "NOGOMETAS_NE_OBSTAJA", napaka: "Nogometaš ne obstaja." });
        await preveriBranje("poskodovan", opomba);
        expect(await tx.nogometas.findUniqueOrThrow({ where: { id: drugi.id } })).toEqual(drugi);

        faza = "zapis in branje kazni";
        for (let ponovitev = 0; ponovitev < 2; ponovitev++) {
          expect(await shraniStatusNogometasa(id, "kaznovan", " En krog "))
            .toEqual({ ok: true, id, status: "kaznovan", opombaStatusa: "En krog" });
        }
        await preveriBranje("kaznovan", "En krog");

        faza = "zapis razpoložljivosti in čiščenje opombe";
        expect(await shraniStatusNogometasa(id, "na_voljo", "Stara opomba"))
          .toEqual({ ok: true, id, status: "na_voljo", opombaStatusa: null });
        await preveriBranje("na_voljo", null);

        faza = "povrnitev testnih zapisov";
        throw new PovrniTestneZapise();
      }, { isolationLevel: "RepeatableRead", timeout: 30_000 }).catch((napaka: unknown) => {
        if (!(napaka instanceof PovrniTestneZapise)) throw napaka;
      });

      faza = "preverjanje povrnitve";
      expect(await klient.nogometas.count()).toBe(112);
      expect(await klient.nogometas.findUnique({ where: { id } })).toBeNull();
      expect(await klient.user.findUnique({ where: { id } })).toBeNull();
      expect(await klient.mostvo.findUnique({ where: { uporabnikId: id } })).toBeNull();
    } catch (napaka) {
      throw varnaNapaka(faza, napaka);
    } finally {
      povezava.transakcija = null;
      try {
        await klient?.$disconnect();
      } catch (napaka) {
        napakaObZapiranju = varnaNapaka("zapiranje povezave", napaka);
      }
    }
    if (napakaObZapiranju) throw napakaObZapiranju;
  },
  40_000,
);
