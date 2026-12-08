import { describe, expect, it } from "vitest";
import { jeOpozorilniStatus, preveriStatusNogometasa } from "./status-nogometasa";

describe("status nogometaša", () => {
  it.each(["poskodovan", "kaznovan"] as const)("sprejme opozorilni status %s in obreže opombo", (status) => {
    expect(preveriStatusNogometasa(status, "  Izpusti tekmo  ")).toEqual({
      ok: true, status, opombaStatusa: "Izpusti tekmo",
    });
    expect(jeOpozorilniStatus(status)).toBe(true);
  });

  it("počisti opombo in umakne opozorilo pri statusu na voljo", () => {
    expect(preveriStatusNogometasa("na_voljo", "Izpusti tekmo")).toEqual({
      ok: true, status: "na_voljo", opombaStatusa: null,
    });
    expect(jeOpozorilniStatus("na_voljo")).toBe(false);
  });

  it("zavrne neveljaven status", () => {
    expect(preveriStatusNogometasa("KAZNOVAN")).toMatchObject({ ok: false, polje: "status" });
  });

  it.each([undefined, null, "", " \t "])("pretvori prazno ali manjkajočo opombo %j v null", (opomba) => {
    expect(preveriStatusNogometasa("poskodovan", opomba)).toEqual({
      ok: true, status: "poskodovan", opombaStatusa: null,
    });
  });

  it.each(["a", "š", "⚽", "😀"])("sprejme 100 in zavrne 101 ponovitev znaka %s", (znak) => {
    const opomba = znak.repeat(100);
    expect(preveriStatusNogometasa("kaznovan", opomba)).toEqual({
      ok: true, status: "kaznovan", opombaStatusa: opomba,
    });
    expect(preveriStatusNogometasa("kaznovan", opomba + znak)).toMatchObject({
      ok: false, polje: "opombaStatusa",
    });
  });

  it("preveri dolžino pred obrezovanjem in čiščenjem opombe", () => {
    for (const status of ["kaznovan", "na_voljo"]) {
      expect(preveriStatusNogometasa(status, " " + "a".repeat(100))).toMatchObject({
        ok: false, polje: "opombaStatusa",
      });
    }
  });

  it.each([123, "Opomba\0"])("zavrne neveljaven vnos opombe %j", (opomba) => {
    expect(preveriStatusNogometasa("poskodovan", opomba)).toMatchObject({
      ok: false, polje: "opombaStatusa",
    });
  });
});
