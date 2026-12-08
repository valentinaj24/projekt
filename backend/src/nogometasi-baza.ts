import { prisma } from "./db";
import { Prisma } from "./generated/prisma/client";
import { preveriStatusNogometasa } from "./status-nogometasa";
import {
  izracunajTockeNogometasev,
  NAJVEC_KROGOV_FORME,
  normalizirajParametreNogometasev,
  pripraviStranNogometasev,
  type ParametriUrlja,
} from "./nogometasi";

const UREDNISKI_NOGOMETAS = {
  id: true,
  ime: true,
  priimek: true,
  klub: { select: { naziv: true } },
  status: true,
  opombaStatusa: true,
} satisfies Prisma.NogometasSelect;

const STATUS_NOGOMETASA = { id: true, status: true, opombaStatusa: true } satisfies Prisma.NogometasSelect;

type UredniskiNogometas = Prisma.NogometasGetPayload<{ select: typeof UREDNISKI_NOGOMETAS }>;
type Ostranjevanje = { limit: number; offset: number };

export function poisciNogometaseZaUrednika(
  iskanje: string,
  stran: Ostranjevanje,
): Promise<{ items: UredniskiNogometas[]; nextOffset: number | null }>;
export function poisciNogometaseZaUrednika(iskanje?: string): Promise<UredniskiNogometas[]>;
export async function poisciNogometaseZaUrednika(iskanje = "", stran?: Ostranjevanje) {
  const niz = iskanje.trim().replace(/[\\%_]/g, "\\$&");
  const nogometasi = await prisma.nogometas.findMany({
    where: niz ? {
      OR: [
        { ime: { contains: niz, mode: "insensitive" } },
        { priimek: { contains: niz, mode: "insensitive" } },
      ],
    } : undefined,
    orderBy: [{ priimek: "asc" }, { ime: "asc" }, { id: "asc" }],
    select: UREDNISKI_NOGOMETAS,
    ...(stran && { skip: stran.offset, take: stran.limit + 1 }),
  });
  if (!stran)
    return nogometasi;

  return {
    items: nogometasi.slice(0, stran.limit),
    nextOffset: nogometasi.length > stran.limit ? stran.offset + stran.limit : null,
  };
}

export async function preberiStatusNogometasa(nogometasId: string) {
  return prisma.nogometas.findUnique({
    where: { id: nogometasId },
    select: STATUS_NOGOMETASA,
  });
}

export async function shraniStatusNogometasa(nogometasId: string, status: unknown, opombaStatusa?: unknown) {
  const preverjeno = preveriStatusNogometasa(status, opombaStatusa);
  if (!preverjeno.ok)
    return { ...preverjeno, koda: "NEVELJAVEN_VNOS" as const };

  try {
    const shranjeno = await prisma.nogometas.update({
      where: { id: nogometasId },
      data: { status: preverjeno.status, opombaStatusa: preverjeno.opombaStatusa },
      select: STATUS_NOGOMETASA,
    });
    return { ok: true as const, ...shranjeno };
  } catch (napaka) {
    if (napaka instanceof Prisma.PrismaClientKnownRequestError && napaka.code === "P2025")
      return { ok: false as const, koda: "NOGOMETAS_NE_OBSTAJA" as const, napaka: "Nogometaš ne obstaja." };
    return { ok: false as const, koda: "NAPAKA_SHRANJEVANJA" as const, napaka: "Statusa nogometaša ni bilo mogoče shraniti." };
  }
}

export async function naloziNogometase(parametriUrlja: ParametriUrlja) {
  const [nogometasi, klubi, krogi, nastopi] = await prisma.$transaction([
    prisma.nogometas.findMany({
      select: { id: true, ime: true, priimek: true, klubId: true, pozicija: true, cena: true, status: true, opombaStatusa: true },
    }),
    prisma.klub.findMany({
      select: { id: true, naziv: true },
      orderBy: { naziv: "asc" },
    }),
    prisma.krog.findMany({
      where: { tekme: { some: {}, every: { status: "potrjena" } } },
      orderBy: { stevilka: "desc" },
      take: NAJVEC_KROGOV_FORME,
      select: { id: true },
    }),
    prisma.nastop.findMany({
      where: { tocke: { not: null }, tekma: { status: "potrjena" } },
      select: { nogometasId: true, tocke: true, tekma: { select: { krogId: true } } },
    }),
  ], { isolationLevel: "RepeatableRead" });

  const naziviKlubov = new Map(klubi.map((klub) => [klub.id, klub.naziv]));
  const vrstice = izracunajTockeNogometasev(
    nogometasi.map((nogometas) => ({
      ...nogometas,
      klub: naziviKlubov.get(nogometas.klubId) ?? "",
      cena: Number(nogometas.cena),
    })),
    nastopi.map(({ nogometasId, tocke, tekma }) => ({ nogometasId, tocke, krogId: tekma.krogId })),
    krogi.map(({ id }) => id),
  );
  const parametri = normalizirajParametreNogometasev(parametriUrlja, klubi);
  const rezultat = pripraviStranNogometasev(vrstice, parametri);

  return { ...rezultat, klubi, parametri: { ...parametri, stran: rezultat.stran } };
}
