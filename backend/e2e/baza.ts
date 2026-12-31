import type { Prisma } from "../src/generated/prisma/client";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const pregledane: Record<string, string> = {
  "20261108194706_init": "d03ae308aa78919a8866792b3ce98fed55f367176968709065ac5eda80de3672",
  "20261111204138_klubi_nogometasi_mostva": "1e26e71e7cebd6013dee11251bef9f68ce1350a75e2a26ba107354cf24a78c08",
  "20261113212308_krogi_tekme_postave": "58c477e2554a6e552392cb3b8094b5feb494769cdd43022c840cc14bed083bad",
  "20261114152408_prestopi": "0f29ce92fb97dddc49cd93adab4b98b07fef3f94ba70c8e74b3a7856381d4bdc",
  "20261115130249_nastopi": "ceb615053f18167ace822bf33eec89724d07cf115434660065ee593bf1692731",
  "20261206181000_opomba_statusa_nogometasa": "8b48b760f3da241c7e808b512cec5931aac31222e482ee5802824db337ed85e2"
};

export function zahtevaj(pogoj: unknown, koda: string): asserts pogoj {
  if (!pogoj) throw new Error(koda);
}

export function preveriMigracije(pot: string) {
  const imena = readdirSync(pot).filter(x => x !== "migration_lock.toml").sort();
  zahtevaj(imena.join() === Object.keys(pregledane).join(), "NABOR_MIGRACIJ");
  for (const ime of imena) {
    const mapa = join(pot, ime);
    zahtevaj(readdirSync(mapa).join() === "migration.sql", "VSEBINA_MAPE");
    const sql = readFileSync(join(mapa, "migration.sql"), "utf8").replaceAll("\r\n", "\n");
    zahtevaj(createHash("sha256").update(sql).digest("hex") === pregledane[ime], "VSEBINA_SQL");
  }
  return imena;
}

export function preveriOkolje(okolje: NodeJS.ProcessEnv) {
  const url = okolje.E2E_DATABASE_URL;
  zahtevaj(okolje.E2E_MODE === "true" && /^[a-f0-9]{64}$/.test(okolje.E2E_RUN_ID ?? ""), "NACIN");
  const vrata = okolje.E2E_STORITEV === okolje.E2E_RUN_ID ? "5432" : "55432";
  zahtevaj(!okolje.E2E_STORITEV || vrata === "5432", "VSEBNIK");
  zahtevaj(url && /^postgresql:\/\/prvihxi_e2e:[a-f0-9]{64}@127\.0\.0\.1:\d+\/prvihxi_e2e$/.test(url) && url.endsWith(":" + vrata + "/prvihxi_e2e")
    && !okolje.DATABASE_URL, "POVEZAVA");
  return url;
}

export type Cilj = {
  baza: string; shema: string; vloga: string; naslov: string;
  vrata: number; verzija: number; sistem: string; prazna: boolean;
};

export function preveriCilj(cilj: Cilj, sistem: string, naslov: string) {
  zahtevaj(/^\d+$/.test(sistem) && cilj.sistem === sistem && naslov && cilj.naslov === naslov, "IDENTITETA");
  zahtevaj(cilj.baza === "prvihxi_e2e" && cilj.shema === "public" &&
    cilj.vloga === "prvihxi_e2e" && cilj.vrata === 5432 && cilj.verzija === 17, "CILJ");
}

export async function potrjeneMigracije(
  okolje: NodeJS.ProcessEnv, potrjenId: string, pot: string,
  preberi: () => Promise<{ cilj: Cilj; sistem: string; naslov: string }>,
  zapisi: () => void,
) {
  preveriOkolje(okolje);
  zahtevaj(potrjenId === okolje.E2E_RUN_ID, "POTRDITEV");
  preveriMigracije(pot);
  const { cilj, sistem, naslov } = await preberi();
  preveriCilj(cilj, sistem, naslov);
  zahtevaj(cilj.prazna === true, "STANJE");
  zapisi();
}


export async function preberiCilj(db: Prisma.TransactionClient, identiteta: { sistem: string; naslov: string }) {
  const [cilj] = await db.$queryRaw<Cilj[]>`
    SELECT current_database()::text AS baza, current_schema()::text AS shema,
      current_user::text AS vloga, host(inet_server_addr()) AS naslov,
      inet_server_port() AS vrata, current_setting('server_version_num')::int / 10000 AS verzija,
      system_identifier::text AS sistem,
      NOT EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
        WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema')
      AND NOT EXISTS (SELECT FROM pg_type WHERE typnamespace='public'::regnamespace)
      AND NOT EXISTS (SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace)
      AS prazna FROM pg_control_system()`;
  preveriCilj(cilj, identiteta.sistem, identiteta.naslov);
  return cilj;
}

export async function preveriPrazneTabele(db: Prisma.TransactionClient) {
  const tabele = await db.$queryRaw<{ ime: string }[]>`
    SELECT tablename::text AS ime FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  zahtevaj(tabele.length === 13, "TABELE");
  for (const { ime } of tabele) {
    zahtevaj(/^[a-z_]+$/.test(ime), "TABELA");
    const vrstice = await db.$queryRawUnsafe<unknown[]>('SELECT 1 FROM "' + ime + '" LIMIT 1');
    zahtevaj(vrstice.length === 0, "PODATKI");
  }
}
