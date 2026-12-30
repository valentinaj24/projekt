import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../src/generated/prisma/client";
import { pripraviPodatke } from "./priprava";

const id = "a".repeat(64);
const identiteta = { sistem: "123456", naslov: "172.17.0.2" };

function okolje(sprememba: { korak?: number; tujCilj?: boolean; tujiPodatki?: boolean;
  napacnaVloga?: boolean; napacnaPostava?: boolean; potrditev?: string } = {}) {
  const uporabniki: { id: string; email: string; vloga: string }[] = [];
  const stanje = { klubi: 0, igralci: 0, krogi: 0, tekme: 0, mostva: 0, clani: 0,
    postave: 0, prestopi: 0, nastopi: 0, potrditve: 0 };
  const zapisi: string[] = [];
  const cilj = { ...identiteta, baza: "prvihxi_e2e", shema: "public", vloga: "prvihxi_e2e",
    vrata: 5432, verzija: 17, prazna: false };
  const registriraj = vi.fn(async (name: string, email: string) => {
    zapisi.push(name);
    uporabniki.push({ id: name, email, vloga: "menedzer" });
    return name;
  });
  const db = {
    $queryRaw: ([sql]: TemplateStringsArray) => {
      const poseg = zapisi.length === sprememba.korak;
      if (sql.includes("current_database"))
        return [poseg && sprememba.tujCilj ? { ...cilj, sistem: "999" } : cilj];
      return [poseg && sprememba.tujiPodatki ? { ...stanje, prestopi: 1 } : stanje];
    },
    user: {
      findMany: () => uporabniki.map(u => ({ ...u, jeBlokiran: false, accounts: [{ providerId: "credential" }],
        _count: { sessions: 1 }, vloga: sprememba.napacnaVloga && u.id === "E2E urednik" ? "admin" : u.vloga })),
      update: ({ where }: { where: { id: string; email: string } }) => {
        zapisi.push("vloga");
        const u = uporabniki.find(x => x.id === where.id && x.email === where.email)!;
        u.vloga = "urednik";
      },
    },
    klub: { createMany: ({ data }: { data: unknown[] }) => { zapisi.push("klubi"); stanje.klubi = data.length; } },
    nogometas: { createMany: ({ data }: { data: unknown[] }) => { zapisi.push("igralci"); stanje.igralci = data.length; } },
    krog: { create: () => { zapisi.push("krog"); stanje.krogi++; stanje.tekme += 3; } },
    mostvo: { create: vi.fn(() => {
      zapisi.push("moštvo");
      stanje.mostva++;
      stanje.clani += 15;
      stanje.postave += sprememba.napacnaPostava ? 14 : 15;
    }) },
    $transaction: vi.fn(async (delo: (tx: unknown) => Promise<void>) => delo(db)),
  };
  const izvedi = () => pripraviPodatke(db as unknown as PrismaClient, identiteta, id,
    sprememba.potrditev ?? "PODATKI " + id, registriraj);
  return { izvedi, zapisi, uporabniki, db, registriraj };
}

describe("priprava E2E s simuliranimi odgovori brez baze", () => {
  it("registrira samo pet računov in združi domenske zapise v eno transakcijo", async () => {
    const { izvedi, db, uporabniki, registriraj } = okolje();
    expect(await izvedi()).toMatchObject({ klubi: 6, igralci: 36, menedzerji: 4, uredniki: 1,
      postave: 30, mostva: 2, tekme: 3, prestopi: 0 });
    expect(registriraj).toHaveBeenCalledTimes(5);
    expect(uporabniki.filter(u => u.vloga === "urednik").map(u => u.id)).toEqual(["E2E urednik"]);
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.mostvo.create).toHaveBeenCalledTimes(2);
  });

  it("sama potrditev migracij ne dovoli priprave", async () => {
    const { izvedi, zapisi } = okolje({ potrditev: id });
    await expect(izvedi()).rejects.toThrow("POTRDITEV_PODATKOV");
    expect(zapisi).toEqual([]);
  });

  it.each(Array.from({ length: 11 }, (_, i) => i))("pred zapisom %i ponovno preveri identiteto in stanje", async korak => {
    for (const napaka of [{ tujCilj: true }, { tujiPodatki: true }]) {
      const { izvedi, zapisi } = okolje({ korak, ...napaka });
      await expect(izvedi()).rejects.toThrow(napaka.tujCilj ? "IDENTITETA" : "STANJE_PODATKOV");
      expect(zapisi).toHaveLength(korak);
    }
  });

  it("ob nepričakovani vlogi zavrne spremembo uporabnika", async () => {
    const { izvedi, zapisi } = okolje({ napacnaVloga: true });
    await expect(izvedi()).rejects.toThrow("STANJE_RACUNA");
    expect(zapisi).toHaveLength(5);
  });

  it("ob nepopolni postavi ne nadaljuje z drugim moštvom", async () => {
    const { izvedi, db } = okolje({ napacnaPostava: true });
    await expect(izvedi()).rejects.toThrow("STANJE_PODATKOV");
    expect(db.mostvo.create).toHaveBeenCalledOnce();
  });
});
