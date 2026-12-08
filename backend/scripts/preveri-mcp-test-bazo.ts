import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

function preveriUrl(): string {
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
    || url.hash) {
    throw new Error("NEVELJAVEN_CILJ");
  }

  return url.href;
}

async function main() {
  const connectionString = preveriUrl();
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const [cilj] = await prisma.$queryRaw<{ baza: string; shema: string }[]>`
      SELECT current_database() AS baza, current_schema() AS shema
    `;

    if (cilj?.baza !== "prvihxi_test" || cilj.shema !== "public")
      throw new Error("NAPACNA_BAZA");

    console.log("MCP testna baza potrjena: prvihxi_test/public");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((napaka: unknown) => {
  const koda = napaka instanceof Error && napaka.message === "NAPACNA_BAZA"
    ? "NAPACNA_BAZA"
    : napaka instanceof Error && napaka.message === "NEVELJAVEN_CILJ"
      ? "NEVELJAVEN_CILJ"
      : "NAPAKA_POVEZAVE";

  console.error(`Preverjanje baze ni uspelo: ${koda}`);
  process.exitCode = 1;
});
