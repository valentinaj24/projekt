import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { IgralecNaPostavi } from "backend/postava-baza";
import UrejanjePostave from "./UrejanjePostave";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./actions", () => ({ shraniPostavo: vi.fn() }));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return { ...react, useState: vi.fn(react.useState) };
});

const POZICIJE = ["VR", "OB", "OB", "OB", "OB", "VE", "VE", "VE", "VE", "NA", "NA", "VR", "OB", "VE", "NA"] as const;
const IGRALCI: IgralecNaPostavi[] = POZICIJE.map((pozicija, indeks) => ({
  id: String(indeks + 1), ime: "Jan", priimek: `Igralec ${indeks + 1}`, kratica: "CEL", cena: 5,
  pozicija, mesto: indeks + 1, kapetan: indeks === 0, status: "na_voljo", opombaStatusa: null,
}));

function izrisi(zacetniIgralci: IgralecNaPostavi[], samoZaBranje = false) {
  return renderToStaticMarkup(createElement(UrejanjePostave, {
    krogId: "k1", rok: "2026-12-01T12:00:00Z", zacetniIgralci, shranjena: true, samoZaBranje,
  }));
}

function sStatusi(): IgralecNaPostavi[] {
  return IGRALCI.map((igralec) => {
    if (igralec.id === "1") return { ...igralec, status: "poskodovan", opombaStatusa: "Poškodba kolena" };
    if (igralec.id === "2" || igralec.id === "13") return { ...igralec, status: "kaznovan", opombaStatusa: "En krog" };
    return igralec;
  });
}

describe("statusi v postavi", () => {
  it.each([false, true])("prikaže obe oznaki in vsa začetna imena tudi pri zaklepu %s", (zaklenjena) => {
    const html = izrisi(sStatusi(), zaklenjena);
    expect(html).toContain("enajsterici: Jan Igralec 1, Jan Igralec 2.");
    expect(html).toContain('aria-label="Poškodovan, opomba"');
    expect(html).toContain('aria-label="Kaznovan, opomba"');
    expect(html).toContain("Poškodba kolena");
    expect(html).toContain('title="Kapetan"');
    expect(html).not.toMatch(/<button\b(?:(?!<\/button>)[\s\S])*<button\b/);
    expect(html.includes("Shrani postavo")).toBe(!zaklenjena);
    expect(html.includes('aria-pressed=')).toBe(!zaklenjena);
  });

  it("po vrnitvi začetnih igralcev na voljo odstrani opozorilo, na klopi pa ohrani oznako", () => {
    const html = izrisi(sStatusi().map((igralec) => igralec.mesto <= 11
      ? { ...igralec, status: "na_voljo", opombaStatusa: null } : igralec));
    expect(html).not.toContain("Poškodovani ali kaznovani v začetni enajsterici");
    expect(html).not.toContain("Poškodba kolena");
    expect(html.match(/aria-label="Kaznovan, opomba"/g)).toHaveLength(1);
  });

  it("ob svežih statusih ohrani lokalno menjavo in izbranega kapetana", () => {
    const lokalna = IGRALCI.map((igralec) => ({
      ...igralec,
      mesto: igralec.id === "2" ? 13 : igralec.id === "13" ? 2 : igralec.mesto,
      kapetan: igralec.id === "3",
    }));
    vi.mocked(useState).mockReturnValueOnce([lokalna, vi.fn()]);
    const html = izrisi(sStatusi());
    expect(html).toContain("enajsterici: Jan Igralec 1, Jan Igralec 13.");
    expect(html).toContain('aria-label="Jan Igralec 3, OB, kapetan"');
    expect(html).toMatch(/<button(?![^>]*\sdisabled="")[^>]*>Shrani postavo<\/button>/);
  });
});
