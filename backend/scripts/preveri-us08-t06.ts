import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const imeBaze = "prvihxi_test";
let faza = "preverjanje naslova povezave";

const znaneVrsteNapak = new Set([
  "AssertionError", "TypeError", "RangeError", "SyntaxError", "Error", "DatabaseError", "DriverAdapterError",
  "PrismaClientInitializationError", "PrismaClientKnownRequestError", "PrismaClientUnknownRequestError",
  "PrismaClientValidationError", "PrismaClientRustPanicError",
]);
const omrezneKode = new Set([
  "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND", "EAI_AGAIN",
]);

function zapis(vrednost: unknown): Record<string, unknown> {
  return typeof vrednost === "object" && vrednost !== null ? vrednost as Record<string, unknown> : {};
}

function opisiNapako(vrednost: unknown) {
  const napaka = zapis(vrednost);
  const meta = zapis(napaka.meta);
  const vzrok = zapis(napaka.cause);
  const vzrokAdapterja = zapis(zapis(meta.driverAdapterError).cause);
  const jePrisma = typeof napaka.name === "string" && napaka.name.startsWith("PrismaClient");
  const prismaKoda = (jePrisma ? [napaka.code, napaka.errorCode] : [])
    .find((koda) => typeof koda === "string" && /^P\d{4}$/.test(koda));
  const postgresKoda = [
    meta.code, vzrokAdapterja.originalCode, vzrok.originalCode,
    vzrok.name === "DatabaseError" ? vzrok.code : undefined,
    napaka.name === "DatabaseError" ? napaka.code : undefined,
  ].find((koda) => typeof koda === "string" && /^[0-9A-Z]{5}$/.test(koda));
  const omreznaKoda = [napaka.code, vzrok.code, vzrokAdapterja.originalCode]
    .find((koda) => typeof koda === "string" && omrezneKode.has(koda));

  return {
    faza,
    vrsta: typeof napaka.name === "string" && znaneVrsteNapak.has(napaka.name) ? napaka.name : "Neznana napaka",
    prismaKoda,
    postgresKoda,
    omreznaKoda,
  };
}

async function preveri() {
  const povezava = new URL(process.env.DATABASE_URL ?? "");
  assert(
    ["postgresql:", "postgres:"].includes(povezava.protocol) &&
    povezava.hostname === "127.0.0.1" &&
    povezava.port === "5433" &&
    povezava.pathname === `/${imeBaze}` &&
    povezava.search === "" &&
    povezava.hash === "",
    "Uporabi neposredno povezavo na 127.0.0.1:5433/prvihxi_test brez dodatnih parametrov.",
  );

  faza = "nalaganje odjemalca Prisma";
  const { prisma } = await import("../src/db");
  let preverjanjeUspelo = false;
  try {
    faza = "povezava in preverjanje imena baze";
    const [{ baza }] = await prisma.$queryRaw<{ baza: string }[]>`SELECT current_database() AS baza`;
    assert.equal(baza, imeBaze);
    faza = "nalaganje strežniškega izvoza";
    const { naloziNogometase } = await import("../src/nogometasi-baza");
    faza = "branje praznega kataloga";
    const prazno = await naloziNogometase({});
    assert.equal(prazno.steviloZadetkov, 0);

    faza = "odpiranje transakcije za testne podatke";
    await prisma.$transaction(async (tx) => {
      faza = "preverjanje imena baze v transakciji";
      const [{ baza }] = await tx.$queryRaw<{ baza: string }[]>`SELECT current_database() AS baza`;
      assert.equal(baza, imeBaze);
      faza = "zaklep ciljnih tabel";
      await tx.$executeRaw`LOCK TABLE public.klub, public.nogometas, public.krog,
        public.tekma, public.nastop IN SHARE ROW EXCLUSIVE MODE NOWAIT`;
      faza = "preverjanje praznosti ciljnih tabel";
      const [{ prazne }] = await tx.$queryRaw<{ prazne: boolean }[]>`
        SELECT NOT EXISTS (
          SELECT 1 FROM public.klub UNION ALL SELECT 1 FROM public.nogometas
          UNION ALL SELECT 1 FROM public.krog UNION ALL SELECT 1 FROM public.tekma
          UNION ALL SELECT 1 FROM public.nastop
        ) AS prazne
      `;
      assert(prazne, "Ciljne tabele niso prazne. Priprava podatkov je prekinjena.");

      // En sam paketni zapis po preverjanju baze in praznosti zaklenjenih tabel.
      faza = "paketni zapis testnih podatkov";
      await tx.$executeRaw`
        WITH klubi AS (
          INSERT INTO public.klub (id, naziv, kratica)
          SELECT 't06-klub-' || n, 'T06 Klub ' || n, 'T' || n
          FROM generate_series(1, 10) AS n
          RETURNING id
        ), igralci AS (
          INSERT INTO public.nogometas (id, klub_id, ime, priimek, pozicija, cena)
          SELECT id || '-igralec-' || n, id, 'Test', 'Sezona', 'OB'::public."Pozicija", 7.1
          FROM klubi CROSS JOIN generate_series(1, 11) AS n
          UNION ALL
          SELECT 't06-igralec-' || n, id, 'Test', 'Preverjanje', 'OB'::public."Pozicija", 7.1
          FROM klubi CROSS JOIN generate_series(1, 2) AS n WHERE id = 't06-klub-1'
          RETURNING id
        ), krogi AS (
          INSERT INTO public.krog (id, stevilka, rok, obracunan)
          SELECT 't06-krog-' || n, n, TIMESTAMP '2026-01-01' + n * INTERVAL '7 days', false
          FROM generate_series(1, 36) AS n
          RETURNING id, stevilka, rok
        ), tekme AS (
          INSERT INTO public.tekma (id, krog_id, domaci_id, gostje_id, zacetek, status)
          SELECT krogi.id || '-' || par, krogi.id,
            domaci.id, gostje.id, rok + INTERVAL '1 hour',
            CASE WHEN (stevilka = 8 AND par = 2) OR (stevilka >= 9 AND par = 5)
              THEN 'v_vnosu'::public."StatusTekme" ELSE 'potrjena'::public."StatusTekme" END
          FROM krogi
          CROSS JOIN generate_series(1, 5) AS par
          JOIN klubi AS domaci ON domaci.id = 't06-klub-' || (2 * par - 1)
          JOIN klubi AS gostje ON gostje.id = 't06-klub-' || (2 * par)
          WHERE stevilka <> 7 AND (stevilka <> 8 OR par <= 2)
          RETURNING id, domaci_id, gostje_id
        ), posebni (tekma_id, tocke) AS (
          VALUES ('t06-krog-1-1', 20), ('t06-krog-2-1', 4), ('t06-krog-2-2', 2),
            ('t06-krog-3-1', -1), ('t06-krog-4-1', NULL), ('t06-krog-6-1', 5),
            ('t06-krog-8-1', 3), ('t06-krog-8-2', 100)
        )
        INSERT INTO public.nastop (id, tekma_id, nogometas_id, minute, tocke)
        SELECT tekme.id || ':' || igralci.id, tekme.id, igralci.id, 90, 1
        FROM tekme JOIN igralci
          ON igralci.id LIKE tekme.domaci_id || '-igralec-%'
          OR igralci.id LIKE tekme.gostje_id || '-igralec-%'
        UNION ALL
        SELECT tekme.id || ':' || igralci.id, tekme.id, igralci.id, 90, posebni.tocke
        FROM posebni JOIN tekme ON tekme.id = posebni.tekma_id
        JOIN igralci ON igralci.id = 't06-igralec-1'
      `;
      faza = "potrditev transakcije s testnimi podatki";
    }, { timeout: 20_000 });

    faza = "branje kontrolnih igralcev";
    const kontrolni = await naloziNogometase({ q: "Preverjanje" });
    faza = "preverjanje skupnih točk in forme";
    assert.equal(kontrolni.steviloZadetkov, 2);
    assert.deepEqual(kontrolni.vrstice.map(({ id, skupneTocke, forma }) => ({ id, skupneTocke, forma })), [
      { id: "t06-igralec-1", skupneTocke: 33, forma: 2 },
      { id: "t06-igralec-2", skupneTocke: 0, forma: 0 },
    ]);
    console.log("Kontrolna igralca: 33 točk in forma 2,0; 0 točk in forma 0,0.");

    faza = "meritev branja sezonskega kataloga";
    const zacetek = performance.now();
    const sezona = await naloziNogometase({});
    const casMs = performance.now() - zacetek;
    faza = "preverjanje velikosti kataloga in prve strani";
    assert.equal(sezona.steviloZadetkov, 112);
    assert.equal(sezona.vrstice.length, 25);

    // Enake projekcije kot v izvozu. Velikost JSON je ocena obsega podatkov, ki jih vrne Prisma.
    faza = "meritev obsega projekcij Prisma";
    const podatki = await prisma.$transaction([
      prisma.nogometas.findMany({
        select: { id: true, ime: true, priimek: true, klubId: true, pozicija: true, cena: true },
      }),
      prisma.klub.findMany({ select: { id: true, naziv: true } }),
      prisma.krog.findMany({
        where: { tekme: { some: {}, every: { status: "potrjena" } } },
        orderBy: { stevilka: "desc" },
        take: 5,
        select: { id: true },
      }),
      prisma.nastop.findMany({
        where: { tocke: { not: null }, tekma: { status: "potrjena" } },
        select: { nogometasId: true, tocke: true, tekma: { select: { krogId: true } } },
      }),
    ], { isolationLevel: "RepeatableRead" });
    faza = "štetje sezonskih nastopov";
    const steviloNastopov = await prisma.nastop.count();
    faza = "preverjanje števila sezonskih nastopov";
    assert.equal(steviloNastopov, 3792);
    assert.equal(podatki[3].length, 3152);
    console.log(JSON.stringify({
      casKlicaMs: Number(casMs.toFixed(1)),
      steviloNastopov,
      prebraniNastopi: podatki[3].length,
      velikostPrebranihPodatkovJsonB: Buffer.byteLength(JSON.stringify(podatki)),
    }));
    preverjanjeUspelo = true;
  } finally {
    if (preverjanjeUspelo) {
      faza = "zapiranje povezave Prisma";
      await prisma.$disconnect();
    } else {
      // Ohrani prvotno napako in njeno fazo, tudi če zapiranje povezave odpove.
      await prisma.$disconnect().catch(() => undefined);
    }
  }
  console.log("T06 preverjanje uspešno.");
}

preveri().catch((napaka: unknown) => {
  console.error("T06 ni uspel.", JSON.stringify(opisiNapako(napaka)));
  process.exitCode = 1;
});
