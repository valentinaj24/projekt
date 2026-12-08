import { beforeEach, describe, expect, it, vi } from "vitest";
import { naloziPostavo } from "./postava-baza";

const prisma = vi.hoisted(() => ({
  mostvo: { findUnique: vi.fn() },
  krog: { findMany: vi.fn() },
  postava: { findMany: vi.fn(), findFirst: vi.fn() },
}));
vi.mock("./db", () => ({ prisma }));

const DODATNI_IGRALCI = ["VR", "OB", "OB", "OB", "OB", "VE", "VE", "VE", "VE", "VE", "NA", "NA", "NA"]
  .map((pozicija, indeks) => ({
    nogometas: { id: `dodaten-${indeks}`, pozicija, ime: "Test", priimek: "Igralec", cena: 5,
      klub: { kratica: "CEL" }, status: "na_voljo", opombaStatusa: null },
  }));

beforeEach(() => {
  vi.resetAllMocks();
  prisma.krog.findMany.mockResolvedValue([{ id: "k2", stevilka: 2, rok: new Date("2026-11-20") }]);
  prisma.mostvo.findUnique.mockResolvedValue({ id: "m1", nogometasi: [
    { nogometas: { id: "n1", pozicija: "VR", ime: "Jan", priimek: "Novak", cena: 5,
      klub: { kratica: "CEL" }, status: "kaznovan", opombaStatusa: "En krog" } },
    { nogometas: { id: "n2", pozicija: "OB", ime: "Tim", priimek: "Kralj", cena: 5,
      klub: { kratica: "CEL" }, status: "na_voljo", opombaStatusa: null } },
    ...DODATNI_IGRALCI,
  ] });
});

describe("trenutni statusi v postavi", () => {
  it.each(["shranjena", "prevzeta", "privzeta"])("vrne dejanski status tudi, ko je postava %s", async (vir) => {
    const mesta = [{ nogometasId: "n1", mesto: 1, kapetan: true },
      { nogometasId: "n2", mesto: 2, kapetan: false },
      ...DODATNI_IGRALCI.map(({ nogometas }, indeks) => ({
        nogometasId: nogometas.id, mesto: indeks + 3, kapetan: false,
      }))];
    prisma.postava.findMany.mockResolvedValueOnce(vir === "shranjena" ? mesta : []);
    prisma.postava.findFirst.mockResolvedValue(vir === "prevzeta" ? { krogId: "k1" } : null);
    prisma.postava.findMany.mockResolvedValueOnce(mesta);

    const rezultat = await naloziPostavo("u1", 2);
    expect(rezultat?.shranjena).toBe(vir === "shranjena");
    expect(rezultat?.igralci).toHaveLength(15);
    expect(rezultat?.igralci).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "n1", status: "kaznovan", opombaStatusa: "En krog" }),
      expect.objectContaining({ id: "n2", status: "na_voljo", opombaStatusa: null }),
    ]));
    if (vir !== "privzeta")
      expect(rezultat?.igralci[0]).toMatchObject({ mesto: 1, kapetan: true });
  });
});
