import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../src/generated/prisma/client";
import { katalog } from "./podatki";
import { naslovRegistracije, povrniPodatke } from "./povrnitev";

const id = "a".repeat(64);
const cilj = { sistem: "1234", naslov: "192.0.2.1" };
const podatki = katalog(id, new Date());
const zacetno = { status: "na_voljo", opombaStatusa: null };
const spremenjeno = { status: "poskodovan", opombaStatusa: "Poškodba" };

function simulacija(delno = false) {
  const racuni = new Set(delno ? [podatki.racuni[0].email] :
    [...podatki.racuni.map(r => r.email), naslovRegistracije(id)]);
  const brisanje = () => ({ deleteMany: vi.fn() });
  const tx = {
    $queryRaw: vi.fn().mockResolvedValueOnce([{ ...cilj, baza: "prvihxi_e2e", shema: "public",
      vloga: "prvihxi_e2e", verzija: 17, vrata: 5432 }])
      .mockResolvedValueOnce(Array.from({ length: 13 }, () => ({ ime: "tabela" }))),
    $queryRawUnsafe: vi.fn(async () => [...racuni]),
    user: { deleteMany: vi.fn(({ where }: { where: { email: { in: string[] } } }) => {
      for (const email of where.email.in) racuni.delete(email);
    }) },
    nogometas: { ...brisanje(), findUnique: vi.fn().mockResolvedValueOnce(delno ? null : spremenjeno)
      .mockResolvedValue(zacetno), update: vi.fn() },
    tekma: brisanje(), krog: brisanje(), klub: brisanje(),
  };
  const prisma = { $transaction: (izvedi: (db: typeof tx) => Promise<void>) => izvedi(tx) } as unknown as PrismaClient;
  return { tx, prisma, racuni };
}

describe("Povrnitev podatkov namenskega zagona", () => {
  it("povrne in prebere status ter odstrani označene podatke in račun registracije", async () => {
    const { prisma, tx, racuni } = simulacija();
    await povrniPodatke(prisma, cilj, id);
    expect(tx.nogometas.update).toHaveBeenCalledWith({ where: { id: podatki.igralci[15].id }, data: zacetno });
    expect(tx.nogometas.findUnique).toHaveBeenCalledTimes(2);
    expect(tx.klub.deleteMany).toHaveBeenCalledWith({ where: { id: { in: podatki.klubi.map(k => k.id) } } });
    expect(racuni.size).toBe(0);
    expect(tx.$queryRawUnsafe).toHaveBeenCalledTimes(13);
  });

  it("po prekinitvi prve registracije odstrani račun tudi brez vrnjenega ID-ja", async () => {
    const { prisma, tx, racuni } = simulacija(true);
    await povrniPodatke(prisma, cilj, id);
    expect(racuni.size).toBe(0);
    expect(tx.nogometas.update).not.toHaveBeenCalled();
    expect(tx.$queryRawUnsafe).toHaveBeenCalledTimes(13);
  });

  it("po popolni pripravi zahteva dokaz o igralcu pred brisanjem", async () => {
    const { prisma, tx } = simulacija(true);
    await expect(povrniPodatke(prisma, cilj, id, true)).rejects.toThrow("MANJKA_IGRALEC");
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });

  it("prvotnega statusa ne prepiše brez spremembe", async () => {
    const { prisma, tx } = simulacija(true);
    tx.nogometas.findUnique.mockReset().mockResolvedValue(zacetno);
    await povrniPodatke(prisma, cilj, id);
    expect(tx.nogometas.update).not.toHaveBeenCalled();
  });

  it("ob drugem strežniku ne zapisuje", async () => {
    const { prisma, tx } = simulacija();
    await expect(povrniPodatke(prisma, { ...cilj, sistem: "4321" }, id)).rejects.toThrow("IDENTITETA");
    expect(tx.nogometas.update).not.toHaveBeenCalled();
    for (const model of [tx.user, tx.tekma, tx.krog, tx.nogometas, tx.klub])
      expect(model.deleteMany).not.toHaveBeenCalled();
  });

  it("zavrne potrditev transakcije, če ostane neznan račun", async () => {
    const { prisma, racuni } = simulacija();
    racuni.add("drug@example.test");
    await expect(povrniPodatke(prisma, cilj, id)).rejects.toThrow("PODATKI");
    expect(racuni.has("drug@example.test")).toBe(true);
  });

  it("prekine pred brisanjem, če igralec še vedno ni na voljo", async () => {
    const { prisma, tx } = simulacija();
    tx.nogometas.findUnique.mockResolvedValue(spremenjeno);
    await expect(povrniPodatke(prisma, cilj, id)).rejects.toThrow("POVRNITEV_STATUSA");
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });
});
