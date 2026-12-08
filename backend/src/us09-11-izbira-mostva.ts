import { PRAVILA, SESTAVA, preveriMostvo, type IzbraniIgralec, type Pozicija } from "./pravila";

const POZICIJE = Object.keys(SESTAVA) as Pozicija[];
const V_DESETINKAH = (igralec: IzbraniIgralec) => Math.round(igralec.cena * 10);
const PRORACUN = PRAVILA.proracun * 10;

const ZACASNE_POZICIJE = ["VR", "VR", "VE", "VE", "VE", "VE", "VE", "NA", "NA", "NA"] as const;

export function pripraviZacasneNogometase(klubi: readonly { id: string; naziv: string }[], oznaka: string) {
  if (klubi.length !== ZACASNE_POZICIJE.length || new Set(klubi.map(({ id }) => id)).size !== klubi.length)
    throw new Error("NEPRICAKOVANI_KLUBI_US08");

  return [...klubi].sort((a, b) => a.id.localeCompare(b.id)).map((klub, indeks) => ({
    id: `us09-11-${oznaka}-${indeks + 1}`,
    klubId: klub.id,
    klub: klub.naziv,
    ime: "Preizkus",
    priimek: `US09 ${indeks + 1}`,
    pozicija: ZACASNE_POZICIJE[indeks],
    cena: 6,
  }));
}

export function preveriNaborZaPovrnitev(steviloIgralcev: number, najdeniIds: readonly string[], pricakovaniIds: readonly string[]) {
  return steviloIgralcev === 112 + najdeniIds.length && (
    najdeniIds.length === 0 ||
    (najdeniIds.length === pricakovaniIds.length && najdeniIds.every((id) => pricakovaniIds.includes(id)))
  );
}

export function izberiTestnoMostvo(igralci: readonly IzbraniIgralec[]) {
  const kandidati = [...new Map(igralci.map((igralec) => [igralec.id, igralec])).values()]
    .sort((a, b) => a.cena - b.cena || a.id.localeCompare(b.id));
  const poPoziciji = POZICIJE.map((pozicija) => kandidati.filter((igralec) => igralec.pozicija === pozicija));
  const pozicije = POZICIJE.map((pozicija, indeks) => ({
    pozicija, naVoljo: poPoziciji[indeks].length, potrebno: SESTAVA[pozicija],
  }));
  const poKlubih = new Map<string, number>();
  for (const { klub } of kandidati)
    poKlubih.set(klub, (poKlubih.get(klub) ?? 0) + 1);
  const kapacitetaKlubov = [...poKlubih.values()]
    .reduce((vsota, stevilo) => vsota + Math.min(stevilo, PRAVILA.najvecIzKluba), 0);
  const najnizjaCena = kandidati.length >= PRAVILA.steviloIgralcev
    ? kandidati.slice(0, PRAVILA.steviloIgralcev).reduce((vsota, igralec) => vsota + V_DESETINKAH(igralec), 0) / 10
    : null;
  const diagnostika = { pozicije, kapacitetaKlubov, najnizjaCena, proracun: PRAVILA.proracun };
  if (pozicije.some(({ naVoljo, potrebno }) => naVoljo < potrebno)
    || kapacitetaKlubov < PRAVILA.steviloIgralcev
    || (najnizjaCena !== null && najnizjaCena > PRAVILA.proracun))
    return { mostvo: null, diagnostika };

  const izbrani: IzbraniIgralec[] = [];
  const izbraniPoKlubih = new Map<string, number>();

  function dopolni(pozicija: number, od: number, manjka: number, cenaDesetine: number): boolean {
    if (pozicija === POZICIJE.length) return true;
    if (manjka === 0)
      return dopolni(pozicija + 1, 0, SESTAVA[POZICIJE[pozicija + 1]] ?? 0, cenaDesetine);

    const naPoziciji = poPoziciji[pozicija];
    for (let indeks = od; indeks <= naPoziciji.length - manjka; indeks++) {
      const igralec = naPoziciji[indeks];
      // Spodnja meja cene preostalih mest, tudi če začasno prezremo omejitev klubov.
      const najcenejsiOstali = naPoziciji.slice(indeks, indeks + manjka)
        .concat(...poPoziciji.slice(pozicija + 1)
          .map((naslednji, i) => naslednji.slice(0, SESTAVA[POZICIJE[pozicija + i + 1]])));
      const spodnjaMeja = najcenejsiOstali.reduce((vsota, kandidat) => vsota + V_DESETINKAH(kandidat), cenaDesetine);
      if (spodnjaMeja > PRORACUN) break;
      const izKluba = izbraniPoKlubih.get(igralec.klub) ?? 0;
      if (izKluba === PRAVILA.najvecIzKluba) continue;

      izbrani.push(igralec);
      izbraniPoKlubih.set(igralec.klub, izKluba + 1);
      if (dopolni(pozicija, indeks + 1, manjka - 1, cenaDesetine + V_DESETINKAH(igralec))) return true;
      izbrani.pop();
      izbraniPoKlubih.set(igralec.klub, izKluba);
    }
    return false;
  }

  const najdeno = dopolni(0, 0, SESTAVA[POZICIJE[0]], 0);
  return { mostvo: najdeno && preveriMostvo(izbrani).length === 0 ? izbrani : null, diagnostika };
}
