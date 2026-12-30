import { describe, expect, it } from "vitest";
import { preveriMostvo, sestejCene } from "../src/pravila";
import { preveriPostavo, opisFormacije, opozorilaZacetnePostave } from "../src/postava";
import { preveriPrestop, proracunPoPrestopu } from "../src/prestop";
import { normalizirajParametreNogometasev, pripraviStranNogometasev } from "../src/nogometasi";
import { katalog } from "./podatki";

const zdaj = new Date("2030-01-01T12:00:00Z");
const zagon = "a".repeat(64);
const podatki = katalog(zagon, zdaj);
const { klubi, igralci, mostvi, racuni, krog, tekme } = podatki;
const seznam = igralci.map(i => ({
  ...i, klub: klubi.find(k => k.id === i.klubId)!.naziv, skupneTocke: 0, forma: 0,
}));
function igralec(priimek: string) {
  return seznam.find(i => i.priimek === priimek)!;
}
function postava(indeks: number) {
  return mostvi[indeks].postava.map(p => ({ ...p, ...seznam.find(i => i.id === p.nogometasId)! }));
}

describe("skupni katalog za pet uporabniških poti", () => {
  it("za enak čas in zagon vrne enak nabor brez registracijskega računa", () => {
    expect(katalog(zagon, zdaj)).toEqual(podatki);
    expect(racuni.map(r => r.namen)).toEqual(["mostvo", "iskanje", "prestop", "status", "urednik"]);
    expect(new Set(racuni.map(r => r.email)).size).toBe(5);
    expect(racuni.every(r => r.email.endsWith("@example.test"))).toBe(true);
    expect(katalog("b".repeat(64), zdaj).racuni[0].email).not.toBe(racuni[0].email);
    expect(mostvi.map(m => m.namen)).toEqual(["prestop", "status"]);
  });

  it("vse klube razporedi na tri prihodnje tekme z rokom uro pred prvo", () => {
    expect(klubi).toHaveLength(6);
    expect(tekme).toHaveLength(3);
    expect(tekme.flatMap(t => [t.domaciId, t.gostjeId])).toEqual(klubi.map(k => k.id));
    expect(tekme.map(t => (t.zacetek.getTime() - zdaj.getTime()) / 3600000)).toEqual([168, 170, 172]);
    expect(tekme.every(t => t.krogId === krog.id && t.status === "napovedana")).toBe(true);
    expect(krog.obracunan).toBe(false);
    expect(krog.rok.toISOString()).toBe("2030-01-08T11:00:00.000Z");
  });

  it.each([0, 1])("moštvo %i ima 15 različnih igralcev, veljavno postavo in 10 mio", indeks => {
    const ekipa = postava(indeks);
    expect(preveriMostvo(ekipa)).toEqual([]);
    expect(preveriPostavo(ekipa)).toEqual([]);
    expect(opisFormacije(ekipa)).toBe("4-4-2");
    expect(ekipa[11].pozicija).toBe("VR");
    expect(sestejCene(ekipa)).toBe(90);
    expect(mostvi[indeks].proracun).toBe(10);
  });

  it("omogoča nepopolno sestavo, četrtega igralca kluba in presežek 1 mio", () => {
    const osnova = postava(0).slice(0, 14);
    expect(preveriMostvo(osnova).length).toBeGreaterThan(0);
    const predrago = [...osnova, igralec("Dragi")];
    expect(sestejCene(predrago)).toBe(101);
    expect(preveriMostvo(predrago)).toHaveLength(1);
    expect(osnova.filter(i => i.klubId === igralec("Zorič").klubId)).toHaveLength(3);
  });

  it("preveri ostranjevanje, vse štiri filtre in obe smeri razvrščanja po ceni", () => {
    expect(new Set(seznam.map(i => i.id)).size).toBe(36);
    expect(new Set(seznam.map(i => i.priimek)).size).toBe(36);
    const stran = (p: Record<string, string>) =>
      pripraviStranNogometasev(seznam, normalizirajParametreNogometasev(p, klubi)).vrstice;
    expect(stran({})).toHaveLength(25);
    expect(stran({ stran: "2" })).toHaveLength(11);
    const filtri = { q: "Zor", klub: klubi[0].id, pozicija: "VE", najvisjaCena: "6,0", razvrsti: "cena" };
    expect(stran(filtri).map(i => i.priimek)).toEqual(["Zoran", "Zorec"]);
    expect(stran({ ...filtri, smer: "desc" }).map(i => i.priimek)).toEqual(["Zorec", "Zoran"]);
    for (const [polje, priimek] of Object.entries({ q: "Kovač", klub: "Zore", pozicija: "Zorič", najvisjaCena: "Zorman" }))
      expect(stran({ ...filtri, [polje]: "" }).map(i => i.priimek)).toContain(priimek);
    expect(stran({ q: "Neobstoječi" })).toHaveLength(0);
  });

  it("omogoča zamenjavo tretjega mesta za Vida Sokola in naslednji prestop", () => {
    const ekipa = postava(0);
    const ven = ekipa[2];
    const noter = igralec("Sokol");
    expect(ven.priimek).toBe("Jantar");
    expect(preveriPrestop(ekipa, 10, ven, noter)).toEqual([]);
    expect(proracunPoPrestopu(10, ven, noter)).toBe(8.5);
    const nova = ekipa.map(i => i.id === ven.id ? noter : i);
    expect(preveriPrestop(nova, 8.5, noter, ven)).toEqual([]);
  });

  it("Žan Brezar je samo v drugi začetni enajsterici in začne brez opombe", () => {
    const zan = igralec("Brezar");
    expect(zan).toMatchObject({ ime: "Žan", status: "na_voljo", opombaStatusa: null });
    expect(postava(0).some(i => i.id === zan.id)).toBe(false);
    const ekipa = postava(1);
    expect(opozorilaZacetnePostave(ekipa)).toEqual([]);
    const po = ekipa.map(i => i.id === zan.id ? { ...i, status: "poskodovan" as const } : i);
    expect(opozorilaZacetnePostave(po).map(i => i.id)).toEqual([zan.id]);
  });
});
