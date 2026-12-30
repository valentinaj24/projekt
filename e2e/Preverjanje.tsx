import { headers } from "next/headers";
import type { ReactNode } from "react";
import { auth } from "backend/auth";
import { prisma } from "backend/db";

// Samo v izolirani kopiji. Ni nove HTTP poti ali prikaza podatkov baze.
export default async function Preverjanje({ children }: { children: ReactNode }) {
  const glave = await headers();
  if (glave.get("x-prvihxi-preverjanje") !== "1") return children;
  const izvor = "http://127.0.0.1:3100";
  const kontekst = await auth.$context;
  if (glave.get("host") !== "127.0.0.1:3100" || new URL(kontekst.baseURL).origin !== izvor ||
      !kontekst.trustedOrigins.includes(izvor) || !process.env.E2E_DOKAZ ||
      !process.env.E2E_SISTEM || !process.env.E2E_NASLOV || !process.env.E2E_KLUB)
    throw new Error("Neveljaven izvor ali nastavitve E2E.");
  const [stanje] = await prisma.$queryRaw<{ ustreza: boolean }[]>`
    SELECT current_database() = 'prvihxi_e2e' AND current_schema() = 'public'
      AND current_user = 'prvihxi_e2e' AND current_setting('server_version_num')::int / 10000 = 17
      AND inet_server_port() = 5432 AND host(inet_server_addr()) = ${process.env.E2E_NASLOV}
      AND system_identifier::text = ${process.env.E2E_SISTEM}
      AND EXISTS (SELECT FROM klub WHERE id = ${process.env.E2E_KLUB} AND naziv = 'E2E Jantar')
      AS ustreza FROM pg_control_system()`;
  if (!stanje?.ustreza) throw new Error("Cilj E2E se ne ujema.");
  return <><span hidden data-e2e={process.env.E2E_DOKAZ} />{children}</>;
}
