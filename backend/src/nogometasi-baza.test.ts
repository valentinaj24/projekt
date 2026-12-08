import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "./generated/prisma/client";
import { naloziNogometase, poisciNogometaseZaUrednika, shraniStatusNogometasa } from "./nogometasi-baza";

const prisma = vi.hoisted(() => ({
  nogometas: { findMany: vi.fn(), update: vi.fn() },
  klub: { findMany: vi.fn() },
  krog: { findMany: vi.fn() },
  nastop: { findMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("./db", () => ({ prisma }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("podatki o statusu nogometaša", () => {
  it("išče po delu imena ali priimka in vrne trenutni status, opombo in klub", async () => {
    const igralec = { id: "n1", ime: "Jan", priimek: "Novak", klub: { naziv: "Celje" },
      status: "kaznovan", opombaStatusa: "En krog" };
    prisma.nogometas.findMany.mockResolvedValue([igralec]);
    await expect(poisciNogometaseZaUrednika(" No%_ ")).resolves.toEqual([igralec]);
    expect(prisma.nogometas.findMany).toHaveBeenCalledExactlyOnceWith({
      where: { OR: [
        { ime: { contains: "No\\%\\_", mode: "insensitive" } },
        { priimek: { contains: "No\\%\\_", mode: "insensitive" } },
      ] },
      orderBy: [{ priimek: "asc" }, { ime: "asc" }, { id: "asc" }],
      select: { id: true, ime: true, priimek: true, klub: { select: { naziv: true } },
        status: true, opombaStatusa: true },
    });
  });

  it("pri praznem iskanju naloži seznam brez filtra", async () => {
    prisma.nogometas.findMany.mockResolvedValue([]);
    await expect(poisciNogometaseZaUrednika(" ")).resolves.toEqual([]);
    expect(prisma.nogometas.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: undefined }));
  });

  it.each([
    ["poskodovan", " Izpusti tekmo ", "Izpusti tekmo"],
    ["na_voljo", "Izpusti tekmo", null],
  ])("shrani status %s in opombo v eni posodobitvi", async (status, vnos, opombaStatusa) => {
    prisma.nogometas.update.mockResolvedValue({ id: "n1", status, opombaStatusa });
    await expect(shraniStatusNogometasa("n1", status, vnos)).resolves.toEqual({
      ok: true, id: "n1", status, opombaStatusa,
    });
    expect(prisma.nogometas.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: "n1" },
      data: { status, opombaStatusa },
      select: { id: true, status: true, opombaStatusa: true },
    });
  });

  it.each([["neveljaven", ""], ["kaznovan", "x".repeat(101)]])(
    "zavrne neveljaven vnos (%s) pred zapisom",
    async (status, opomba) => {
      await expect(shraniStatusNogometasa("n1", status, opomba)).resolves.toMatchObject({ ok: false });
      expect(prisma.nogometas.update).not.toHaveBeenCalled();
    },
  );

  it("vrne namensko napako, če zapis ob posodobitvi ne obstaja", async () => {
    prisma.nogometas.update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("Manjka zapis", {
      code: "P2025", clientVersion: "test",
    }));
    await expect(shraniStatusNogometasa("manjka", "kaznovan")).resolves.toEqual({
      ok: false, napaka: "Nogometaš ne obstaja.",
    });
  });

  it("pri nepričakovani napaki vrne splošno sporočilo", async () => {
    prisma.nogometas.update.mockRejectedValue(new Error("Podrobnost povezave"));
    await expect(shraniStatusNogometasa("n1", "kaznovan")).resolves.toEqual({
      ok: false, napaka: "Statusa nogometaša ni bilo mogoče shraniti.",
    });
  });

  it("v katalogu ohrani status in opombo ob uporabi filtrov in računanju točk", async () => {
    const igralec = { id: "n1", ime: "Jan", priimek: "Novak", klubId: "k1", pozicija: "OB",
      cena: "7.1", status: "kaznovan", opombaStatusa: "En krog" };
    prisma.nogometas.findMany.mockResolvedValue([igralec, { ...igralec, id: "n2", priimek: "Kralj" }]);
    prisma.klub.findMany.mockResolvedValue([{ id: "k1", naziv: "Celje" }]);
    prisma.krog.findMany.mockResolvedValue([{ id: "krog1" }]);
    prisma.nastop.findMany.mockResolvedValue([{ nogometasId: "n1", tocke: 6, tekma: { krogId: "krog1" } }]);
    prisma.$transaction.mockImplementation((poizvedbe: Promise<unknown>[]) => Promise.all(poizvedbe));
    const rezultat = await naloziNogometase({ q: "nov", klub: "k1" });
    expect(prisma.nogometas.findMany).toHaveBeenCalledWith({
      select: expect.objectContaining({ status: true, opombaStatusa: true }),
    });
    expect(rezultat.vrstice).toEqual([{ ...igralec, cena: 7.1, klub: "Celje", skupneTocke: 6, forma: 6 }]);
  });
});
