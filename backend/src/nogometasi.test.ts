import { describe, expect, it } from "vitest";
import {
  izracunajTockeNogometasev,
  normalizirajParametreNogometasev,
  pripraviStranNogometasev,
  type ParametriUrlja,
  type VrsticaNogometasa,
} from "./nogometasi";

const KLUBI = [{ id: "a" }, { id: "b" }];

function igralec(id: string, podatki: Partial<VrsticaNogometasa> = {}): VrsticaNogometasa {
  return {
    id, ime: "Jan", priimek: "Možič", klubId: "a", klub: "Klub A", pozicija: "OB",
    cena: 7.1, status: "na_voljo", opombaStatusa: null, skupneTocke: 0, forma: 0, ...podatki,
  };
}

function poisci(igralci: VrsticaNogometasa[], parametri: ParametriUrlja = {}) {
  return pripraviStranNogometasev(igralci, normalizirajParametreNogometasev(parametri, KLUBI));
}

describe("filtri in iskanje", () => {
  const igralci = [
    igralec("a"),
    igralec("b", { klubId: "b" }),
    igralec("c", { pozicija: "VE", cena: 7.2 }),
    igralec("d", { ime: "Možič", priimek: "Novak", cena: 7 }),
  ];

  it.each([
    [{ pozicija: "VE" }, ["c"]],
    [{ klub: "b" }, ["b"]],
    [{ najvisjaCena: "7.1" }, ["a", "b", "d"]],
    [{ pozicija: "OB", klub: "a", najvisjaCena: "7,1", q: " OŽ " }, ["a"]],
  ] as const)("uporabi zahtevane pogoje %j", (parametri, pricakovani) => {
    expect(poisci(igralci, parametri).vrstice.map(({ id }) => id)).toEqual(pricakovani);
  });

  it.each([
    ["ž", ["a", "b", "c", "d"]],
    ["OZ\u030C", ["a", "b", "c"]],
    ["oz", []],
    ["ja", []],
  ] as const)("išče samo po priimku in ohrani šumnike pri vnosu %s", (q, pricakovani) => {
    expect(poisci(igralci, { q }).vrstice.map(({ id }) => id)).toEqual(pricakovani);
  });

  const neveljavneCene: (string | string[])[] = ["", "-1", "7.11", "1000", "7x", "1e1", ["7", "8"]];
  it.each(neveljavneCene.map((cena) => [cena]))(
    "prezre neveljavno ali ponovljeno ceno %j",
    (cena) => {
      expect(normalizirajParametreNogometasev({ najvisjaCena: cena }, KLUBI).najvisjaCena).toBeUndefined();
    },
  );

  it("sprejme obe skrajni ceni in prezre ostale neveljavne parametre", () => {
    expect(normalizirajParametreNogometasev({ najvisjaCena: "999,9" }, KLUBI).najvisjaCena).toBe(999.9);
    expect(normalizirajParametreNogometasev({ najvisjaCena: "0" }, KLUBI).najvisjaCena).toBe(0);
    expect(normalizirajParametreNogometasev({
      pozicija: "toString", klub: "neznan", q: ["mo", "zi"], stran: "1e1", razvrsti: "ime", smer: "gor",
      drugo: "prezri",
    }, KLUBI)).toEqual({ q: "", razvrsti: "skupneTocke", smer: "desc", stran: 1 });
  });
});

describe("skupne točke in forma", () => {
  const igralci = [igralec("a"), igralec("b"), igralec("c")];
  const nastopi = [
    { nogometasId: "a", krogId: "1", tocke: 4 },
    { nogometasId: "a", krogId: "1", tocke: 2 },
    { nogometasId: "a", krogId: "2", tocke: -1 },
    { nogometasId: "a", krogId: "3", tocke: null },
    { nogometasId: "a", krogId: "4", tocke: 3 },
    { nogometasId: "b", krogId: "2", tocke: 0 },
  ];

  it("sešteje več nastopov in v imenovalcu ohrani krog brez točk", () => {
    const vrstice = izracunajTockeNogometasev(igralci, nastopi, ["1", "2", "3"]);
    expect(vrstice.map(({ skupneTocke, forma }) => [skupneTocke, forma])).toEqual([
      [8, 5 / 3], [0, 0], [0, 0],
    ]);
  });

  it("pri oknu petih krogov šteje točke zunaj okna samo v skupne točke", () => {
    const krogi = ["1", "2", "3", "4", "5", "6"];
    const vrstice = izracunajTockeNogometasev(
      igralci,
      krogi.map((krogId) => ({ nogometasId: "a", krogId, tocke: Number(krogId) })),
      krogi.slice(-5),
    );
    expect(vrstice[0]).toMatchObject({ skupneTocke: 21, forma: 4 });
  });

  it("brez zaključenih krogov ohrani skupne točke in prikaže formo nič", () => {
    expect(izracunajTockeNogometasev(igralci, nastopi, [])[0]).toMatchObject({ skupneTocke: 8, forma: 0 });
  });

  it("brez izračunanih točk vrne obe vrednosti nič", () => {
    expect(izracunajTockeNogometasev(igralci, nastopi.filter((n) => n.tocke === null), ["3"]))
      .toEqual(igralci);
  });
});

describe("razvrščanje in ostranjevanje", () => {
  const igralci = [
    igralec("a", { cena: 8, skupneTocke: -1, forma: 1.01 }),
    igralec("b", { cena: 7, skupneTocke: 2, forma: 1.04 }),
    igralec("c", { cena: 9, skupneTocke: 1, forma: 1.02 }),
  ];

  it.each([
    ["cena", "asc", ["b", "a", "c"]],
    ["cena", "desc", ["c", "a", "b"]],
    ["skupneTocke", "asc", ["a", "c", "b"]],
    ["skupneTocke", "desc", ["b", "c", "a"]],
    ["forma", "asc", ["a", "c", "b"]],
    ["forma", "desc", ["b", "c", "a"]],
  ] as const)("razvrsti po %s v smeri %s", (razvrsti, smer, pricakovani) => {
    expect(poisci(igralci, { razvrsti, smer }).vrstice.map(({ id }) => id)).toEqual(pricakovani);
  });

  it("privzeto razvrsti padajoče po skupnih točkah", () => {
    expect(poisci(igralci).vrstice.map(({ id }) => id)).toEqual(["b", "c", "a"]);
    expect(poisci(igralci, { razvrsti: "cena" }).vrstice[0].id).toBe("b");
  });

  it("pri izenačenju uporabi slovenski vrstni red priimka, imena in nato ID", () => {
    const vrstice = [
      igralec("c", { priimek: "Cestar" }),
      igralec("b", { priimek: "Černe" }),
      igralec("d", { priimek: "Černe", ime: "Ana" }),
      igralec("a", { priimek: "Černe", ime: "Ana" }),
    ];
    expect(poisci(vrstice).vrstice.map(({ id }) => id)).toEqual(["c", "a", "d", "b"]);
  });

  it.each([
    [0, "4", 0, 1, 0],
    [25, "", 1, 1, 25],
    [26, "9", 2, 2, 1],
    [51, "2", 3, 2, 25],
    [51, "0", 3, 1, 25],
    [51, "9007199254740992", 3, 1, 25],
  ])("pri %i zadetkih pravilno razreši stran %s", (stevilo, stran, strani, trenutna, dolzina) => {
    const vrstice = Array.from({ length: stevilo }, (_, i) => igralec(String(i), { skupneTocke: i }));
    const rezultat = poisci(vrstice, { stran });
    expect(rezultat).toMatchObject({ steviloZadetkov: stevilo, steviloStrani: strani, stran: trenutna });
    expect(rezultat.vrstice).toHaveLength(dolzina);
  });

  it("pred rezanjem strani filtrira in razvrsti ves nabor", () => {
    const vrstice = Array.from({ length: 52 }, (_, i) =>
      igralec(String(i), { skupneTocke: i, klubId: i === 51 ? "b" : "a" }),
    );
    const prva = poisci(vrstice, { klub: "a" });
    const druga = poisci(vrstice, { klub: "a", stran: "2" });
    const tretja = poisci(vrstice, { klub: "a", stran: "3" });
    expect([...prva.vrstice, ...druga.vrstice, ...tretja.vrstice].map(({ skupneTocke }) => skupneTocke))
      .toEqual(Array.from({ length: 51 }, (_, i) => 50 - i));
  });
});
