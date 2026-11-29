import { prisma } from "./db";
import {
  izracunajTockeNogometasev,
  NAJVEC_KROGOV_FORME,
  normalizirajParametreNogometasev,
  pripraviStranNogometasev,
  type ParametriUrlja,
} from "./nogometasi";

export async function naloziNogometase(parametriUrlja: ParametriUrlja) {
  const [nogometasi, klubi, krogi, nastopi] = await prisma.$transaction([
    prisma.nogometas.findMany({
      select: { id: true, ime: true, priimek: true, klubId: true, pozicija: true, cena: true },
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
