import { izracunajRok } from "../src/krog";
import type { Pozicija } from "../src/pravila";
import { zahtevaj } from "./baza";

const KLUBI = ["Jantar", "Bor", "Kamen", "Val", "Gaj", "Sokol"] as const;
type Klub = typeof KLUBI[number];
const IGRALCI: [string, Klub, Pozicija, number?][] = [
  // Prvih 15 je razvrščenih po mestih v postavi 4-4-2.
  ["Tine Vrata", "Jantar", "VR"],
  ["Jure Vrh", "Bor", "OB"],
  ["Aleš Jantar", "Jantar", "OB"],
  ["Nik Dol", "Kamen", "OB"],
  ["Lan Rob", "Val", "OB"],
  ["Pavel Trava", "Jantar", "VE"],
  ["Leon Plan", "Kamen", "VE"],
  ["Peter List", "Val", "VE"],
  ["Matic Breg", "Gaj", "VE"],
  ["Nejc Gol", "Bor", "NA"],
  ["Maks Skala", "Kamen", "NA"],
  ["Luka Steber", "Bor", "VR"],
  ["Marko Polje", "Gaj", "OB"],
  ["Blaž Most", "Val", "VE"],
  ["Rok Vihar", "Gaj", "NA"],
  ["Žan Brezar", "Gaj", "VE"],
  ["Vid Sokol", "Sokol", "OB", 7.5],
  ["Urban Dragi", "Sokol", "NA", 17],
  ["Luka Zoran", "Jantar", "VE", 5.5],
  ["Miha Zorec", "Jantar", "VE"],
  ["Jan Zorman", "Jantar", "VE", 7.5],
  ["Rok Zorič", "Jantar", "OB", 5],
  ["Tim Zore", "Bor", "VE", 5.5],
  ["Nejc Kovač", "Jantar", "VE", 5.5],
  ["Tim Les", "Bor", "OB"],
  ["Jakob Veter", "Kamen", "VR"],
  ["Anže Potočnik", "Kamen", "OB"],
  ["Dan Gora", "Kamen", "VE"],
  ["Lev Trg", "Val", "NA"],
  ["Oskar Grad", "Val", "VR"],
  ["Filip Park", "Gaj", "VR"],
  ["David Pot", "Gaj", "NA"],
  ["Gal Reka", "Sokol", "VR"],
  ["Tomaž Klas", "Sokol", "VE"],
  ["Miran Zid", "Sokol", "OB"],
  ["Simon Sonce", "Sokol", "NA"],
];

export const osnovnaSestava = IGRALCI.slice(0, 15).map(([ime]) => ime);

export const NAMENI = ["mostvo", "iskanje", "prestop", "status", "urednik"] as const;
export type Namen = typeof NAMENI[number];

export function katalog(zagon: string, zdaj: Date) {
  zahtevaj(/^[a-f0-9]{64}$/.test(zagon), "ID_ZAGONA");
  const oznaka = zagon.slice(0, 12);
  const id = (n: number) => n.toString(16).padStart(8, "0") + "-0000-4000-8000-" + oznaka;
  const racuni = NAMENI.map(namen => ({
    namen, name: "E2E " + namen, email: namen + "-" + oznaka + "@example.test",
  }));
  const klubi = KLUBI.map((ime, i) => ({
    id: id(i + 1), naziv: "E2E " + ime, kratica: ime.slice(0, 3).toUpperCase(),
  }));
  const igralci = IGRALCI.map(([polnoIme, klub, pozicija, cena = 6], i) => {
    const [ime, priimek] = polnoIme.split(" ");
    return { id: id(100 + i), ime, priimek, klubId: klubi[KLUBI.indexOf(klub)].id,
      pozicija, cena, status: "na_voljo" as const, opombaStatusa: null };
  });
  const tekme = [0, 1, 2].map(i => ({
    id: id(200 + i), krogId: id(300), domaciId: klubi[i * 2].id, gostjeId: klubi[i * 2 + 1].id,
    zacetek: new Date(zdaj.getTime() + (7 * 24 + i * 2) * 3600000), status: "napovedana" as const,
  }));
  const krog = { id: id(300), stevilka: 1, rok: izracunajRok(tekme.map(t => t.zacetek)), obracunan: false };
  const mostvi = (["prestop", "status"] as const).map((namen, i) => ({
    id: id(400 + i), namen, ime: "E2E " + namen, proracun: 10,
    postava: igralci.slice(0, 15).map((igralec, j) => ({
      nogometasId: namen === "status" && igralec.priimek === "Breg" ? igralci[15].id : igralec.id,
      mesto: j + 1, kapetan: j === 5,
    })),
  }));
  return { racuni, klubi, igralci, tekme, krog, mostvi };
}
