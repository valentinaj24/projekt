import { IMENA_POZICIJ, type Pozicija } from "./pravila";
import type { StatusNogometasa } from "./status-nogometasa";

export const NAJVEC_KROGOV_FORME = 5;
const VELIKOST_STRANI = 25;
const SLOVENSKI_VRSTNI_RED = new Intl.Collator("sl-SI");

export type NogometasKataloga = {
  id: string;
  ime: string;
  priimek: string;
  klubId: string;
  klub: string;
  pozicija: Pozicija;
  cena: number;
  status: StatusNogometasa;
  opombaStatusa: string | null;
};

export type VrsticaNogometasa = NogometasKataloga & {
  skupneTocke: number;
  forma: number;
};

type TockeNastopa = {
  nogometasId: string;
  krogId: string;
  tocke: number | null;
};

export type ParametriUrlja = Record<string, string | string[] | undefined>;

export type ParametriNogometasev = {
  pozicija?: Pozicija;
  klub?: string;
  najvisjaCena?: number;
  q: string;
  razvrsti: "cena" | "skupneTocke" | "forma";
  smer: "asc" | "desc";
  stran: number;
};

function enojnaVrednost(vrednost: string | string[] | undefined) {
  return typeof vrednost === "string" ? vrednost.trim() : "";
}

export function normalizirajParametreNogometasev(
  parametri: ParametriUrlja,
  klubi: readonly { id: string }[],
): ParametriNogometasev {
  const pozicija = enojnaVrednost(parametri.pozicija);
  const klub = enojnaVrednost(parametri.klub);
  const cena = enojnaVrednost(parametri.najvisjaCena);
  const najvisjaCena = /^\d+(?:[.,]\d)?$/.test(cena) ? Number(cena.replace(",", ".")) : NaN;
  const merilo = enojnaVrednost(parametri.razvrsti);
  const razvrsti = merilo === "cena" || merilo === "forma" ? merilo : "skupneTocke";
  const smer = enojnaVrednost(parametri.smer);
  const stevilkaStrani = enojnaVrednost(parametri.stran);
  const stran = /^\d+$/.test(stevilkaStrani) ? Number(stevilkaStrani) : NaN;

  return {
    pozicija: Object.hasOwn(IMENA_POZICIJ, pozicija) ? pozicija as Pozicija : undefined,
    klub: klubi.some((k) => k.id === klub) ? klub : undefined,
    najvisjaCena: najvisjaCena <= 999.9 ? najvisjaCena : undefined,
    q: enojnaVrednost(parametri.q).normalize("NFC"),
    razvrsti,
    smer: smer === "asc" || smer === "desc" ? smer : razvrsti === "cena" ? "asc" : "desc",
    stran: Number.isSafeInteger(stran) && stran > 0 ? stran : 1,
  };
}

export function izracunajTockeNogometasev(
  nogometasi: readonly NogometasKataloga[],
  potrjeniNastopi: readonly TockeNastopa[],
  krogiForme: readonly string[],
): VrsticaNogometasa[] {
  const krogi = new Set(krogiForme);
  const poNogometasih = new Map<string, { skupaj: number; vKrogihForme: number }>();

  for (const nastop of potrjeniNastopi) {
    if (nastop.tocke === null)
      continue;

    const vsote = poNogometasih.get(nastop.nogometasId) ?? { skupaj: 0, vKrogihForme: 0 };
    vsote.skupaj += nastop.tocke;
    if (krogi.has(nastop.krogId))
      vsote.vKrogihForme += nastop.tocke;
    poNogometasih.set(nastop.nogometasId, vsote);
  }

  return nogometasi.map((nogometas) => {
    const vsote = poNogometasih.get(nogometas.id);
    return {
      ...nogometas,
      skupneTocke: vsote?.skupaj ?? 0,
      forma: krogi.size > 0 ? (vsote?.vKrogihForme ?? 0) / krogi.size : 0,
    };
  });
}

export function pripraviStranNogometasev(
  nogometasi: readonly VrsticaNogometasa[],
  parametri: ParametriNogometasev,
) {
  const { pozicija, klub, najvisjaCena, q, razvrsti, smer } = parametri;
  const iskaniPriimek = [...q].length >= 2 ? q.toLocaleLowerCase("sl-SI") : "";
  const mejaCene = najvisjaCena === undefined ? Infinity : Math.round(najvisjaCena * 10);
  const zadetki = nogometasi.filter((nogometas) =>
    (!pozicija || nogometas.pozicija === pozicija) &&
    (!klub || nogometas.klubId === klub) &&
    Math.round(nogometas.cena * 10) <= mejaCene &&
    (!iskaniPriimek || nogometas.priimek.normalize("NFC").toLocaleLowerCase("sl-SI").includes(iskaniPriimek)),
  );

  const predznak = smer === "asc" ? 1 : -1;
  zadetki.sort((a, b) =>
    predznak * (a[razvrsti] - b[razvrsti]) ||
    SLOVENSKI_VRSTNI_RED.compare(a.priimek, b.priimek) ||
    SLOVENSKI_VRSTNI_RED.compare(a.ime, b.ime) ||
    (a.id < b.id ? -1 : Number(a.id > b.id)),
  );

  const steviloZadetkov = zadetki.length;
  const steviloStrani = Math.ceil(steviloZadetkov / VELIKOST_STRANI);
  const stran = Math.min(parametri.stran, Math.max(1, steviloStrani));
  const zacetek = (stran - 1) * VELIKOST_STRANI;

  return { vrstice: zadetki.slice(zacetek, zacetek + VELIKOST_STRANI), steviloZadetkov, steviloStrani, stran };
}
