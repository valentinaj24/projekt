import { describe, expect, it } from "vitest";
import { preveriMostvo, sestejCene, type IzbraniIgralec } from "./pravila";
import { izberiTestnoMostvo, pripraviZacasneNogometase, preveriNaborZaPovrnitev } from "./us09-11-izbira-mostva";

const POZICIJE = ["VR", "VR", "OB", "OB", "OB", "OB", "OB", "VE", "VE", "VE", "VE", "VE", "NA", "NA", "NA"] as const;

function kandidati(): IzbraniIgralec[] {
  return POZICIJE.map((pozicija, indeks) => ({
    id: String(indeks + 1), klub: String(Math.floor(indeks / 3)), pozicija, cena: indeks < 10 ? 6.7 : 6.6,
  }));
}

describe("izbira moštva za brskalniški preizkus", () => {
  it("dopolni nabor US-08 s po enim igralcem na klub in sestavi moštvo za 95,5 mio", () => {
    const klubi = Array.from({ length: 10 }, (_, indeks) => ({ id: String(indeks), naziv: `Klub ${indeks}` }));
    const obstojeci = Array.from({ length: 112 }, (_, indeks): IzbraniIgralec => ({
      id: String(indeks), pozicija: "OB", cena: 7.1, klub: klubi[indeks % 10].naziv,
    }));
    const pred = structuredClone(obstojeci);
    const zacasni = pripraviZacasneNogometase(klubi, "test");
    const { mostvo } = izberiTestnoMostvo([...obstojeci, ...zacasni]);

    expect(zacasni.map(({ pozicija }) => pozicija)).toEqual(["VR", "VR", "VE", "VE", "VE", "VE", "VE", "NA", "NA", "NA"]);
    expect(zacasni.every(({ cena }) => cena === 6)).toBe(true);
    expect(new Set(zacasni.map(({ klubId }) => klubId)).size).toBe(10);
    expect(mostvo).toHaveLength(15);
    expect(zacasni.every(({ id }) => mostvo?.some((igralec) => igralec.id === id))).toBe(true);
    expect(preveriMostvo(mostvo!)).toEqual([]);
    expect(sestejCene(mostvo!)).toBe(95.5);
    expect(obstojeci).toEqual(pred);
  });

  it("za vse branilce iz US-08 pokaže manjkajoče pozicije in strošek 106,5 mio", () => {
    const igralci = Array.from({ length: 112 }, (_, indeks): IzbraniIgralec => ({
      id: String(indeks), pozicija: "OB", cena: 7.1, klub: String(indeks % 10),
    }));
    expect(izberiTestnoMostvo(igralci)).toEqual({
      mostvo: null,
      diagnostika: {
        pozicije: [
          { pozicija: "VR", naVoljo: 0, potrebno: 2 },
          { pozicija: "OB", naVoljo: 112, potrebno: 5 },
          { pozicija: "VE", naVoljo: 0, potrebno: 5 },
          { pozicija: "NA", naVoljo: 0, potrebno: 3 },
        ],
        kapacitetaKlubov: 30, najnizjaCena: 106.5, proracun: 100,
      },
    });
  });

  it("iz neurejenega nabora sestavi veljavno moštvo na meji 100 mio", () => {
    const { mostvo } = izberiTestnoMostvo(kandidati().reverse());
    expect(mostvo).toHaveLength(15);
    expect(preveriMostvo(mostvo!)).toEqual([]);
    expect(sestejCene(mostvo!)).toBe(100);
  });

  it("zavrne sicer popolno sestavo, ki presega proračun za desetinko", () => {
    const igralci = kandidati();
    igralci[14].cena = 6.7;
    expect(izberiTestnoMostvo(igralci)).toMatchObject({
      mostvo: null, diagnostika: { najnizjaCena: 100.1 },
    });
  });

  it("preskoči cenejšega vratarja, če njegov klub potrebuje mesta za edine napadalce", () => {
    const igralci = kandidati();
    igralci.push({ id: "dodaten-vr", pozicija: "VR", klub: "4", cena: 4 });
    const { mostvo } = izberiTestnoMostvo(igralci);
    expect(mostvo).toHaveLength(15);
    expect(preveriMostvo(mostvo!)).toEqual([]);
    expect(mostvo?.some(({ id }) => id === "dodaten-vr")).toBe(false);
  });

  it("zavrne nabor, ko klubi skupaj dovoljujejo samo 12 igralcev", () => {
    const igralci = kandidati().map((igralec, indeks) => ({ ...igralec, klub: String(indeks % 4) }));
    expect(izberiTestnoMostvo(igralci)).toMatchObject({
      mostvo: null, diagnostika: { kapacitetaKlubov: 12 },
    });
  });
});

describe("varovalo nabora pri povrnitvi", () => {
  const ids = Array.from({ length: 10 }, (_, indeks) => `us09-11-test-${indeks + 1}`);

  it("sprejme povrnitev po sami registraciji računov ali po končani pripravi", () => {
    expect(preveriNaborZaPovrnitev(112, [], ids)).toBe(true);
    expect(preveriNaborZaPovrnitev(122, [...ids].reverse(), ids)).toBe(true);
  });

  it("zavrne delni, tuj ali številčno neskladen nabor igralcev", () => {
    expect(preveriNaborZaPovrnitev(113, ids.slice(0, 1), ids)).toBe(false);
    expect(preveriNaborZaPovrnitev(122, [...ids.slice(0, -1), "tuj"], ids)).toBe(false);
    expect(preveriNaborZaPovrnitev(122, [], ids)).toBe(false);
    expect(preveriNaborZaPovrnitev(123, ids, ids)).toBe(false);
  });
});
