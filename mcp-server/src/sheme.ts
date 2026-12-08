import { z } from "zod";

export const ID = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);
export const STATUS = z.enum(["na_voljo", "poskodovan", "kaznovan"]);

export const ODGOVOR_STATUSA = z.object({
  id: ID,
  status: STATUS,
  opombaStatusa: z.string().nullable(),
});

export const ODGOVOR_ISKANJA = z.object({
  items: z.array(z.object({ id: ID, ime: z.string(), priimek: z.string(), klub: z.string() })),
  nextOffset: z.number().int().nonnegative().nullable(),
});

const playerId = ID.describe("Nizovni identifikator nogometaša iz rezultata search_players.");

export const ISKANJE = z.strictObject({
  query: z.string().trim()
    .refine((niz) => {
      const dolzina = Array.from(niz).length;
      return dolzina >= 2 && dolzina <= 100 && !niz.includes("\0");
    }, "Iskalni niz mora po obrezovanju vsebovati od 2 do 100 znakov in ne sme vsebovati NUL.")
    .describe("Del imena ali priimka, od 2 do 100 Unicode kodnih točk po obrezovanju, brez NUL."),
  limit: z.number().int().min(1).max(50).default(25)
    .describe("Največje število zadetkov na strani, celo število od 1 do 50. Privzeto 25."),
  offset: z.number().int().nonnegative().default(0)
    .describe("Začetni odmik, nenegativno varno celo število. Privzeto 0. Za naslednjo stran uporabi nextOffset."),
});

export const BRANJE_STATUSA = z.strictObject({ playerId });

export const SPREMEMBA_STATUSA = z.strictObject({
  playerId,
  status: STATUS.describe("Novi status: na_voljo, poskodovan ali kaznovan."),
  note: z.string()
    .refine((opomba) => Array.from(opomba).length <= 100 && !opomba.includes("\0"),
      "Opomba lahko vsebuje največ 100 znakov in ne sme vsebovati NUL.")
    .nullable().optional()
    .describe("Opomba do 100 Unicode kodnih točk pred obrezovanjem, brez NUL. Izpuščena, prazna ali null opomba se počisti."),
});
