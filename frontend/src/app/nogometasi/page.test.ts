import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { naloziNogometase } from "backend/nogometasi-baza";
import NogometasiStran from "./page";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("backend/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("backend/nogometasi-baza", () => ({ naloziNogometase: vi.fn() }));
vi.mock("../../components/OdjavaGumb", () => ({ default: () => null }));

const podatki: Awaited<ReturnType<typeof naloziNogometase>> = {
  klubi: [{ id: "klub-1", naziv: "Celje" }],
  vrstice: [{
    id: "igralec-1", ime: "Jan", priimek: "Možič", klubId: "klub-1", klub: "Celje",
    pozicija: "OB", cena: 7.1, status: "na_voljo", opombaStatusa: null, skupneTocke: 0, forma: 0,
  }],
  parametri: { pozicija: "OB", klub: "klub-1", najvisjaCena: 7.1, q: "ož", razvrsti: "cena", smer: "asc", stran: 2 },
  stran: 2,
  steviloStrani: 3,
  steviloZadetkov: 51,
};

function prijavi(vloga: string, jeBlokiran = false) {
  getSession.mockResolvedValue({ user: { name: "Testni uporabnik", vloga, jeBlokiran } });
}

function parametriPovezave(html: string, besedilo: string) {
  const povezava = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)]
    .find(([, , vsebina]) => vsebina.startsWith(besedilo));
  expect(povezava).toBeDefined();
  return Object.fromEntries(new URL(povezava![1].replaceAll("&amp;", "&"), "http://localhost").searchParams);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(naloziNogometase).mockResolvedValue(podatki);
});

describe("dostop do seznama nogometašev", () => {
  it.each(["urednik", "admin"])("vlogi %s zavrne dostop brez branja kataloga", async (vloga) => {
    prijavi(vloga);
    const html = renderToStaticMarkup(await NogometasiStran({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Ni dostopa");
    expect(html).not.toContain('href="/nogometasi"');
    expect(naloziNogometase).not.toHaveBeenCalled();
  });

  it.each([false, true])("preusmeri neprijavljenega ali blokiranega uporabnika (%s)", async (blokiran) => {
    if (blokiran) prijavi("menedzer", true);
    else getSession.mockResolvedValue(null);

    await expect(NogometasiStran({ searchParams: Promise.resolve({}) }))
      .rejects.toMatchObject({ digest: expect.stringContaining("/prijava") });
    expect(naloziNogometase).not.toHaveBeenCalled();
  });

  it("menedžerju brez moštva prikaže aktivno povezavo in podatke igralca", async () => {
    prijavi("menedzer");
    const parametri = { q: "ož", klub: "klub-1", pozicija: "OB", najvisjaCena: "7,1", stran: "2" };
    const html = renderToStaticMarkup(await NogometasiStran({ searchParams: Promise.resolve(parametri) }));

    expect(naloziNogometase).toHaveBeenCalledExactlyOnceWith(parametri);
    expect(html).toMatch(/<a(?=[^>]*aria-current="page")(?=[^>]*href="\/nogometasi")[^>]*>Nogometaši<\/a>/);
    expect(html).toContain("Jan Možič");
    expect(html).toMatch(/>Celje<.*>OB<.*>7,1 mio<.*>0<.*>0,0</);
  });
});

describe("kontrole seznama nogometašev", () => {
  it("ob statusu in opombi ohrani točke, formo in parametre naslednje strani", async () => {
    prijavi("menedzer");
    vi.mocked(naloziNogometase).mockResolvedValue({
      ...podatki,
      vrstice: [{ ...podatki.vrstice[0], status: "kaznovan", opombaStatusa: "En krog",
        skupneTocke: 19, forma: 4.5 }],
    });
    const html = renderToStaticMarkup(await NogometasiStran({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('aria-label="Kaznovan, opomba"');
    expect(html).toContain(">En krog</span>");
    expect(html).toMatch(/>19<.*>4,5</);
    expect(parametriPovezave(html, "Naslednja stran")).toEqual({
      ...podatki.parametri, najvisjaCena: "7.1", stran: "3",
    });
  });

  it("obrazec GET združi filtre in ohrani vrstni red brez številke strani", async () => {
    prijavi("menedzer");
    const html = renderToStaticMarkup(await NogometasiStran({ searchParams: Promise.resolve({}) }));

    expect(html).toMatch(/<form\b(?=[^>]*action="\/nogometasi")(?=[^>]*method="get")[^>]*>/);
    for (const ime of ["q", "pozicija", "klub", "najvisjaCena", "razvrsti", "smer"]) {
      expect(html).toContain(`name="${ime}"`);
    }
    expect(html).not.toContain('name="stran"');
    expect(html).toContain("Uporabi filtre");
  });

  it.each(["asc", "desc"] as const)("preklopi smer %s ter ohrani filtre in iskanje", async (smer) => {
    prijavi("menedzer");
    vi.mocked(naloziNogometase).mockResolvedValue({ ...podatki, parametri: { ...podatki.parametri, smer } });
    const html = renderToStaticMarkup(await NogometasiStran({ searchParams: Promise.resolve({}) }));
    const filtri = { pozicija: "OB", klub: "klub-1", najvisjaCena: "7.1", q: "ož" };

    expect(html).toContain(`aria-sort="${smer === "asc" ? "ascending" : "descending"}"`);
    expect(parametriPovezave(html, "Cena")).toEqual({ ...filtri, razvrsti: "cena", smer: smer === "asc" ? "desc" : "asc" });
    expect(parametriPovezave(html, "Skupne točke")).toEqual({ ...filtri, razvrsti: "skupneTocke" });
    expect(parametriPovezave(html, "Forma")).toEqual({ ...filtri, razvrsti: "forma" });
    expect(parametriPovezave(html, "Prejšnja stran")).toEqual({ ...filtri, razvrsti: "cena", smer, stran: "1" });
    expect(parametriPovezave(html, "Naslednja stran")).toEqual({ ...filtri, razvrsti: "cena", smer, stran: "3" });
    expect(parametriPovezave(html, "Počisti filtre")).toEqual({ razvrsti: "cena", smer });
  });

  it("pri praznem rezultatu ponudi čiščenje in skrije ostranjevanje", async () => {
    prijavi("menedzer");
    vi.mocked(naloziNogometase).mockResolvedValue({ ...podatki, vrstice: [], steviloZadetkov: 0, steviloStrani: 0, stran: 1 });
    const html = renderToStaticMarkup(await NogometasiStran({ searchParams: Promise.resolve({}) }));

    expect(html).toContain("Ni zadetkov");
    expect(parametriPovezave(html, "Počisti filtre")).toEqual({ razvrsti: "cena", smer: "asc" });
    expect(html).not.toContain("Strani seznama");
  });
});
