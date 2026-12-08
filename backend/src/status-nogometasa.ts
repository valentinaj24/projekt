export const STATUSI_NOGOMETASA = ["na_voljo", "poskodovan", "kaznovan"] as const;
export const NAJVEC_ZNAKOV_OPOMBE_STATUSA = 100;

export type StatusNogometasa = (typeof STATUSI_NOGOMETASA)[number];

type RezultatStatusa =
  | { ok: true; status: StatusNogometasa; opombaStatusa: string | null }
  | { ok: false; polje: "status" | "opombaStatusa"; napaka: string };

export function jeOpozorilniStatus(status: StatusNogometasa): boolean {
  return status !== "na_voljo";
}

export function preveriStatusNogometasa(status: unknown, opombaStatusa?: unknown): RezultatStatusa {
  const veljavniStatus = STATUSI_NOGOMETASA.find((vrednost) => vrednost === status);
  if (veljavniStatus === undefined)
    return { ok: false, polje: "status", napaka: "Izberi veljaven status nogometaša." };

  if (opombaStatusa != null && typeof opombaStatusa !== "string")
    return { ok: false, polje: "opombaStatusa", napaka: "Opomba mora biti besedilo." };

  const opomba = opombaStatusa ?? "";
  if (opomba.includes("\0"))
    return { ok: false, polje: "opombaStatusa", napaka: "Opomba vsebuje nedovoljen znak." };

  if ([...opomba].length > NAJVEC_ZNAKOV_OPOMBE_STATUSA)
    return {
      ok: false,
      polje: "opombaStatusa",
      napaka: `Opomba lahko vsebuje največ ${NAJVEC_ZNAKOV_OPOMBE_STATUSA} znakov.`,
    };

  return {
    ok: true,
    status: veljavniStatus,
    opombaStatusa: jeOpozorilniStatus(veljavniStatus) ? opomba.trim() || null : null,
  };
}
