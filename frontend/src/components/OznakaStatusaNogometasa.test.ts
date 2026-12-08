import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import OznakaStatusaNogometasa from "./OznakaStatusaNogometasa";

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return { ...react, useState: vi.fn(react.useState) };
});

function izrisi(props: Parameters<typeof OznakaStatusaNogometasa>[0]) {
  return renderToStaticMarkup(createElement(OznakaStatusaNogometasa, props));
}

describe("oznaka statusa nogometaša", () => {
  it("za nogometaša na voljo ne prikaže oznake niti opombe", () => {
    expect(izrisi({ status: "na_voljo", opombaStatusa: "Stara opomba" })).toBe("");
  });

  it.each([["poskodovan", "Poškodovan"], ["kaznovan", "Kaznovan"]] as const)(
    "pri statusu %s brez opombe prikaže razumljivo besedilo brez gumba",
    (status, naziv) => {
      const html = izrisi({ status, opombaStatusa: null });
      expect(html).toContain(`>${naziv}</span>`);
      expect(html).not.toContain("<button");
    },
  );

  it("poveže gumb s skrito opombo in označi zaprto stanje", () => {
    const html = izrisi({ status: "poskodovan", opombaStatusa: "Poškodba <kolena>" });
    const id = html.match(/aria-controls="([^"]+)"/)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain('aria-label="Poškodovan, opomba"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(`id="${id}" hidden=""`);
    expect(html).toContain("Poškodba &lt;kolena&gt;");
  });

  it("v odprtem kompaktnem prikazu ohrani polno dostopno ime in razkrije opombo", () => {
    vi.mocked(useState).mockReturnValueOnce(["predogled", vi.fn()]);
    const html = izrisi({ status: "kaznovan", opombaStatusa: "En krog", kompaktna: true });
    expect(html).toContain('aria-label="Kaznovan, opomba"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('<span aria-hidden="true">K</span>');
    expect(html).toContain(">En krog</span>");
    expect(html).not.toContain('hidden=""');
  });
});
