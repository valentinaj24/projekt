import type { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { preberiCilj, zahtevaj } from "./baza";
import { katalog, type Namen } from "./podatki";

type Povezava = Prisma.TransactionClient;
type Identiteta = { sistem: string; naslov: string };
type Registracija = (name: string, email: string, namen: Namen) => Promise<string>;
type Racun = { id: string; email: string; vloga: "menedzer" | "urednik" };

export async function pripraviPodatke(
  db: PrismaClient, identiteta: Identiteta, zagon: string, potrditev: string,
  registriraj: Registracija,
) {
  zahtevaj(potrditev === "PODATKI " + zagon, "POTRDITEV_PODATKOV");
  const { racuni, klubi, igralci, krog, tekme, mostvi } = katalog(zagon, new Date());
  const ustvarjeni = new Map<Namen, Racun>();
  const pricakovano = { klubi: 0, igralci: 0, krogi: 0, tekme: 0, mostva: 0, clani: 0, postave: 0,
    prestopi: 0, nastopi: 0, potrditve: 0 };

  // Pred vsako registracijo in vsakim domenskim zapisom preverimo isti odjemalec
  // oziroma trenutno transakcijo. Sprejmemo samo že opravljene korake tega zagona.
  async function preveri(povezava: Povezava) {
    const cilj = await preberiCilj(povezava, identiteta);
    zahtevaj(cilj.prazna === false, "MANJKA_SHEMA");
    const [stanje] = await povezava.$queryRaw<(typeof pricakovano)[]>`
      SELECT (SELECT count(*)::int FROM klub) AS klubi,
        (SELECT count(*)::int FROM nogometas) AS igralci,
        (SELECT count(*)::int FROM krog) AS krogi,
        (SELECT count(*)::int FROM tekma) AS tekme,
        (SELECT count(*)::int FROM mostvo) AS mostva,
        (SELECT count(*)::int FROM mostvo_nogometas) AS clani,
        (SELECT count(*)::int FROM postava) AS postave,
        (SELECT count(*)::int FROM prestop) AS prestopi,
        (SELECT count(*)::int FROM nastop) AS nastopi,
        (SELECT count(*)::int FROM verification) AS potrditve`;
    for (const [kljuc, stevilo] of Object.entries(pricakovano))
      zahtevaj(stanje[kljuc as keyof typeof stanje] === stevilo, "STANJE_PODATKOV");
    const uporabniki = await povezava.user.findMany({
      select: { id: true, email: true, vloga: true, jeBlokiran: true,
        accounts: { select: { providerId: true } }, _count: { select: { sessions: true } } },
    });
    zahtevaj(uporabniki.length === ustvarjeni.size, "STEVILO_RACUNOV");
    for (const racun of ustvarjeni.values()) {
      const u = uporabniki.find(x => x.id === racun.id);
      zahtevaj(u && u.email === racun.email && u.vloga === racun.vloga && !u.jeBlokiran &&
        u.accounts.length === 1 && u.accounts[0].providerId === "credential" &&
        u._count.sessions === 1, "STANJE_RACUNA");
    }
  }

  for (const { namen, name, email } of racuni) {
    await preveri(db);
    const id = await registriraj(name, email, namen);
    zahtevaj(id && ![...ustvarjeni.values()].some(u => u.id === id), "ID_RACUNA");
    ustvarjeni.set(namen, { id, email, vloga: "menedzer" });
  }

  await db.$transaction(async tx => {
    const urednik = ustvarjeni.get("urednik");
    zahtevaj(urednik, "MANJKA_UREDNIK");
    await preveri(tx);
    await tx.user.update({
      where: { id: urednik.id, email: urednik.email, vloga: "menedzer", jeBlokiran: false },
      data: { vloga: "urednik" },
    });
    urednik.vloga = "urednik";

    await preveri(tx);
    await tx.klub.createMany({ data: klubi });
    pricakovano.klubi = 6;
    await preveri(tx);
    await tx.nogometas.createMany({ data: igralci });
    pricakovano.igralci = 36;
    await preveri(tx);
    await tx.krog.create({ data: { ...krog, tekme: { createMany: {
      data: tekme.map(({ id, domaciId, gostjeId, zacetek, status }) =>
        ({ id, domaciId, gostjeId, zacetek, status })),
    } } } });
    pricakovano.krogi = 1;
    pricakovano.tekme = 3;
    for (const { id, ime, namen, proracun, postava } of mostvi) {
      const lastnik = ustvarjeni.get(namen);
      zahtevaj(lastnik?.vloga === "menedzer", "LASTNIK");
      await preveri(tx);
      await tx.mostvo.create({ data: {
        id, ime, proracun, uporabnikId: lastnik.id,
        nogometasi: { createMany: { data: postava.map(({ nogometasId }) => ({ nogometasId })) } },
        postave: { createMany: { data: postava.map(p => ({ ...p, krogId: krog.id })) } },
      } });
      pricakovano.mostva++;
      pricakovano.clani += 15;
      pricakovano.postave += 15;
    }
    await preveri(tx);
    zahtevaj(krog.rok.getTime() > Date.now(), "ROK");
  }, { isolationLevel: "Serializable", timeout: 30000 });
  await preveri(db);
  return { ...pricakovano, menedzerji: 4, uredniki: 1, rok: krog.rok.toISOString() };
}
