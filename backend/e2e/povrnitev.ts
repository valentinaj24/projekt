import type { PrismaClient } from "../src/generated/prisma/client";
import { preberiCilj, preveriPrazneTabele, zahtevaj } from "./baza";
import { katalog } from "./podatki";

export function naslovRegistracije(id: string) {
  return "registracija-" + id.slice(0, 12) + "@example.test";
}

export async function povrniPodatke(prisma: PrismaClient, cilj: { sistem: string; naslov: string }, id: string, pripravljeno = false) {
  const { racuni, klubi, igralci, krog, tekme } = katalog(id, new Date());
  const naslovi = [...racuni.map(r => r.email), naslovRegistracije(id)];
  const brezar = igralci.find(i => i.priimek === "Brezar")!;
  await prisma.$transaction(async db => {
    await preberiCilj(db, cilj);
    const where = { id: brezar.id };
    const select = { status: true, opombaStatusa: true };
    const prej = await db.nogometas.findUnique({ where, select });
    zahtevaj(prej || !pripravljeno, "MANJKA_IGRALEC");
    if (prej) {
      if (prej.status !== brezar.status || prej.opombaStatusa !== null) {
        await db.nogometas.update({ where, data: { status: brezar.status, opombaStatusa: null } });
      }
      const po = await db.nogometas.findUnique({ where, select });
      zahtevaj(po?.status === brezar.status && po.opombaStatusa === null, "POVRNITEV_STATUSA");
    }
    // Kaskada uporabnika zajame njegove seje, prijavne račune, moštvo, člane, postave in prestope.
    await db.user.deleteMany({ where: { email: { in: naslovi } } });
    await db.tekma.deleteMany({ where: { id: { in: tekme.map(t => t.id) } } });
    await db.krog.deleteMany({ where: { id: krog.id } });
    await db.nogometas.deleteMany({ where: { id: { in: igralci.map(i => i.id) } } });
    await db.klub.deleteMany({ where: { id: { in: klubi.map(k => k.id) } } });
    await preveriPrazneTabele(db);
  }, { isolationLevel: "Serializable", timeout: 30000 });
}
