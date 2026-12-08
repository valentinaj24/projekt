import { PrismaPg } from "@prisma/adapter-pg";
import type { Prisma } from "../src/generated/prisma/client";
import { PrismaClient } from "../src/generated/prisma/client";
import { ID, ODGOVOR_ISKANJA } from "../../mcp-server/src/sheme.js";

const URL_API = "http://127.0.0.1:3109";

function preveriOkolje(): string {
  let url: URL;

  try {
    url = new URL(process.env.DATABASE_URL ?? "");
  } catch {
    throw new Error("NEVELJAVEN_CILJ");
  }

  if (url.protocol !== "postgresql:"
    || url.hostname !== "127.0.0.1"
    || url.port !== "5433"
    || url.pathname !== "/prvihxi_test"
    || url.search
    || url.hash
    || process.env.BETTER_AUTH_URL !== URL_API
    || process.env.PRVIHXI_API_URL !== URL_API) {
    throw new Error("NEVELJAVEN_CILJ");
  }

  const email = process.env.PRVIHXI_MCP_TEST_EMAIL?.trim();
  const password = process.env.PRVIHXI_MCP_TEST_PASSWORD;
  if (!email || !password || password.length < 8)
    throw new Error("MANJKAJO_NASTAVITVE");

  return email;
}

async function preveriCilj(prisma: PrismaClient | Prisma.TransactionClient) {
  const [cilj] = await prisma.$queryRaw<{ baza: string; shema: string }[]>`
    SELECT current_database() AS baza, current_schema() AS shema
  `;

  if (cilj?.baza !== "prvihxi_test" || cilj.shema !== "public")
    throw new Error("NAPACNA_BAZA");
}

function tipiPolj(vrednost: unknown): string[] {
  if (typeof vrednost !== "object" || vrednost === null || Array.isArray(vrednost))
    return [];

  return Object.entries(vrednost).map(([ime, polje]) => {
    const tip = polje === null ? "null" : Array.isArray(polje) ? "array" : typeof polje;
    return `${ime}:${tip}`;
  });
}

async function preveriOdziveIskanja(cookies: string[]) {
  for (const query of ["an", "er"]) {
    const odgovor = await fetch(`${URL_API}/api/v1/urednik/nogometasi?q=${query}&limit=25`, {
      headers: { Accept: "application/json", Cookie: cookies.join("; "), Origin: URL_API },
      redirect: "error",
    });

    console.log(`q=${query} HTTP=${odgovor.status}`);
    if (!odgovor.ok) {
      console.log(`response-fields=${tipiPolj(await odgovor.json()).join(",") || "none"}`);
      continue;
    }

    const payload: unknown = await odgovor.json();
    console.log(`response-fields=${tipiPolj(payload).join(",") || "none"}`);
    if (typeof payload === "object" && payload !== null && "items" in payload && Array.isArray(payload.items)) {
      console.log(`item-count=${payload.items.length}`);
      if (payload.items.length > 0) {
        const prvi = payload.items[0] as unknown;
        console.log(`item-fields=${tipiPolj(prvi).join(",") || "none"}`);
        if (typeof prvi === "object" && prvi !== null && "id" in prvi)
          console.log(`id-uuid-valid=${ID.safeParse(prvi.id).success}`);
      }
    }

    const rezultat = ODGOVOR_ISKANJA.safeParse(payload);
    if (!rezultat.success)
      console.log(`zod-issues=${JSON.stringify(rezultat.error.issues.map(({ path, code }) => ({ path, code })))}`);
    else
      console.log("zod-issues=[]");
  }
}

async function main() {
  const email = preveriOkolje();
  const preveriObstoj = process.argv.includes("--preveri-obstoj");
  const preveriPrijavo = process.argv.includes("--preveri-prijavo");
  const diagnostikaIskanja = process.argv.includes("--diagnostic-search");
  const connectionString = process.env.DATABASE_URL!;
  const password = process.env.PRVIHXI_MCP_TEST_PASSWORD!;
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  try {
    await preveriCilj(prisma);
    const obstojeci = await prisma.user.findUnique({ where: { email }, select: { id: true, vloga: true } });
    if (preveriObstoj) {
      console.log(obstojeci
        ? `Račun obstaja; vloga: ${obstojeci.vloga}.`
        : "Račun še ne obstaja.");
      return;
    }
    if (preveriPrijavo) {
      await preveriCilj(prisma);
      const uporabnik = await prisma.user.findUnique({ where: { email }, select: { vloga: true, jeBlokiran: true } });
      if (uporabnik?.vloga !== "urednik" || uporabnik.jeBlokiran)
        throw new Error("UPORABNIK_NI_UREDNIK");

      const prijava = await fetch(`${URL_API}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: URL_API },
        body: JSON.stringify({ email, password }),
        redirect: "error",
      });
      if (!prijava.ok)
        throw new Error(`PRIJAVA_HTTP_${prijava.status}`);

      const cookies = prijava.headers.getSetCookie()
        .map((piškotek) => piškotek.split(";", 1)[0])
        .filter((piškotek) => piškotek.includes("="));
      if (cookies.length === 0)
        throw new Error("SEJNI_PISKOTEK_MANJKA");

      if (diagnostikaIskanja) {
        await preveriOdziveIskanja(cookies);
        return;
      }

      const preverjanje = await fetch(`${URL_API}/api/v1/urednik/nogometasi?q=Nov&limit=1`, {
        headers: { Accept: "application/json", Cookie: cookies.join("; "), Origin: URL_API },
        redirect: "error",
      });
      if (!preverjanje.ok)
        throw new Error(`UREDNISKI_API_HTTP_${preverjanje.status}`);

      console.log("Better Auth prijava in dostop urednika sta uspešna.");
      return;
    }
    if (obstojeci)
      throw new Error("E_POSTA_ZE_OBSTAJA");

    await preveriCilj(prisma);
    const odgovor = await fetch(`${URL_API}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: URL_API },
      body: JSON.stringify({ name: "MCP testni urednik", email, password }),
      redirect: "error",
    });
    if (!odgovor.ok) {
      let kodaNapake = "NEZNANA";
      try {
        const odgovorNapake: unknown = await odgovor.json();
        if (typeof odgovorNapake === "object" && odgovorNapake !== null && "code" in odgovorNapake) {
          const vrednost = odgovorNapake.code;
          if (typeof vrednost === "string" && /^[A-Z0-9_]{1,60}$/.test(vrednost))
            kodaNapake = vrednost;
        }
      } catch {
        // Ne izpisuj telesa odgovora, ker lahko vsebuje osebne podatke.
      }
      throw new Error(`REGISTRACIJA_HTTP_${odgovor.status}_${kodaNapake}`);
    }

    await prisma.$transaction(async (tx) => {
      await preveriCilj(tx);
      const uporabnik = await tx.user.findUnique({ where: { email }, select: { id: true, vloga: true } });
      if (!uporabnik || uporabnik.vloga !== "menedzer")
        throw new Error("NEPRIČAKOVAN_UPORABNIK");
      await tx.user.update({ where: { id: uporabnik.id }, data: { vloga: "urednik" } });
    });

    await preveriCilj(prisma);
    const preverjen = await prisma.user.findUnique({ where: { email }, select: { vloga: true } });
    if (preverjen?.vloga !== "urednik")
      throw new Error("VLOGA_NI_POTRJENA");

    console.log("MCP uporabnik ustvarjen in preverjen z vlogo urednik v prvihxi_test.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((napaka: unknown) => {
  const dovoljeneKode = new Set([
    "NEVELJAVEN_CILJ", "MANJKAJO_NASTAVITVE", "NAPACNA_BAZA",
    "E_POSTA_ZE_OBSTAJA", "NEPRIČAKOVAN_UPORABNIK", "UPORABNIK_NI_UREDNIK",
    "SEJNI_PISKOTEK_MANJKA",
    "VLOGA_NI_POTRJENA",
  ]);
  const sporocilo = napaka instanceof Error ? napaka.message : "";
  const koda = dovoljeneKode.has(sporocilo)
    || /^REGISTRACIJA_HTTP_\d{3}_[A-Z0-9_]{1,60}$/.test(sporocilo)
    || /^(PRIJAVA|UREDNISKI_API)_HTTP_\d{3}$/.test(sporocilo)
    ? sporocilo : "NAPAKA_POSTOPKA";
  console.error(`Ustvarjanje MCP uporabnika ni uspelo: ${koda}`);
  process.exitCode = 1;
});
