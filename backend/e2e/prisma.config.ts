import { defineConfig } from "prisma/config";
import { preveriOkolje, zahtevaj } from "./baza";

function virPodatkov() {
  // Generiranje odjemalca v čistem okolju ne potrebuje povezave.
  if (process.env.E2E_GENERATE === "1") return undefined;
  const url = preveriOkolje(process.env);
  zahtevaj(process.env.E2E_POTRDITEV === process.env.E2E_RUN_ID, "POTRDITEV");
  return { url };
}

export default defineConfig({
  schema: "../prisma/schema.prisma",
  migrations: { path: "../prisma/migrations" },
  datasource: virPodatkov(),
});
