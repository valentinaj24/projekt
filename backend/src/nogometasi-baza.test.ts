import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "./generated/prisma/client";
import {
  naloziNogometase, poisciNogometaseZaUrednika, preberiStatusNogometasa, shraniStatusNogometasa,
} from "./nogometasi-baza";

const prisma = vi.hoisted(() => ({
  nogometas: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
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
    const poizvedba = prisma.nogometas.findMany.mock.calls[0]?.[0];
    expect(poizvedba).toHaveProperty("where", undefined);
    expect(poizvedba).not.toHaveProperty("skip");
    expect(poizvedba).not.toHaveProperty("take");
  });

  it("strani razvrsti po priimku, imenu in ID-ju ter skrije dodatni zadetek", async () => {
    const prvi = { id: "n1", ime: "Jan", priimek: "Novak" };
    const drugi = { ...prvi, id: "n2" };
    const tretji = { ...prvi, id: "n3" };
    prisma.nogometas.findMany.mockResolvedValueOnce([prvi, drugi, tretji]).mockResolvedValueOnce([tretji]);

    await expect(poisciNogometaseZaUrednika("Nov", { offset: 0, limit: 2 }))
      .resolves.toEqual({ items: [prvi, drugi], nextOffset: 2 });
    await expect(poisciNogometaseZaUrednika("Nov", { offset: 2, limit: 2 }))
      .resolves.toEqual({ items: [tretji], nextOffset: null });
    expect(prisma.nogometas.findMany).toHaveBeenNthCalledWith(1, expect.objectContaining({
      skip: 0, take: 3, orderBy: [{ priimek: "asc" }, { ime: "asc" }, { id: "asc" }],
    }));
    expect(prisma.nogometas.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ skip: 2, take: 3 }));
  });

  it.each([{ igralci: [] }, { igralci: [{ id: "n1" }] }])(
    "pri zadnji strani brez dodatnega zadetka ne ponudi nadaljevanja ($igralci)",
    async ({ igralci }) => {
      prisma.nogometas.findMany.mockResolvedValue(igralci);
      await expect(poisciNogometaseZaUrednika("Nov", { offset: 5, limit: 1 }))
        .resolves.toEqual({ items: igralci, nextOffset: null });
    },
  );

  it.each([null, { status: "kaznovan", opombaStatusa: "En krog" }])(
    "po UUID-ju prebere samo status in opombo ali vrne null (%j)",
    async (status) => {
      const id = "550e8400-e29b-41d4-a716-446655440000";
      const shranjeno = status && { id, ...status };
      prisma.nogometas.findUnique.mockResolvedValue(shranjeno);
      await expect(preberiStatusNogometasa(id)).resolves.toEqual(shranjeno);
      expect(prisma.nogometas.findUnique).toHaveBeenCalledExactlyOnceWith({
        where: { id }, select: { id: true, status: true, opombaStatusa: true },
      });
    },
  );

  it.each([
    ["poskodovan", " Izpusti tekmo ", "Izpusti tekmo"],
    ["kaznovan", "😀".repeat(100), "😀".repeat(100)],
    ["kaznovan", undefined, null],
    ["kaznovan", null, null],
    ["kaznovan", " ", null],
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

  it.each([["neveljaven", ""], ["kaznovan", "😀".repeat(101)], ["na_voljo", "Opomba\0"]])(
    "zavrne neveljaven vnos (%s) pred zapisom",
    async (status, opomba) => {
      await expect(shraniStatusNogometasa("n1", status, opomba)).resolves.toMatchObject({
        ok: false, koda: "NEVELJAVEN_VNOS",
      });
      expect(prisma.nogometas.update).not.toHaveBeenCalled();
    },
  );

  it("vrne namensko napako, če zapis ob posodobitvi ne obstaja", async () => {
    prisma.nogometas.update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("Manjka zapis", {
      code: "P2025", clientVersion: "test",
    }));
    await expect(shraniStatusNogometasa("manjka", "kaznovan")).resolves.toEqual({
      ok: false, koda: "NOGOMETAS_NE_OBSTAJA", napaka: "Nogometaš ne obstaja.",
    });
  });

  it("pri nepričakovani napaki vrne splošno sporočilo", async () => {
    prisma.nogometas.update.mockRejectedValue(new Error("Podrobnost povezave"));
    await expect(shraniStatusNogometasa("n1", "kaznovan")).resolves.toEqual({
      ok: false, koda: "NAPAKA_SHRANJEVANJA", napaka: "Statusa nogometaša ni bilo mogoče shraniti.",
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
