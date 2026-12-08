import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { poisciNogometaseZaUrednika } from "backend/nogometasi-baza";
import NogometasiUrednikStran from "./page";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("backend/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("backend/nogometasi-baza", () => ({ poisciNogometaseZaUrednika: vi.fn() }));
vi.mock("./actions", () => ({ spremeniStatusNogometasa: vi.fn() }));
vi.mock("../../../components/OdjavaGumb", () => ({ default: () => null }));

function odpri(q?: string | string[]) {
  return NogometasiUrednikStran({ searchParams: Promise.resolve({ q }) });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("dostop do urejanja statusov nogometašev", () => {
  it("uredniku naloži in prikaže seznam nogometašev", async () => {
    getSession.mockResolvedValue({ user: { vloga: "urednik", name: "Urednik", jeBlokiran: false } });
    vi.mocked(poisciNogometaseZaUrednika).mockResolvedValue([{
      id: "n1", ime: "Jan", priimek: "Novak", klub: { naziv: "Celje" },
      status: "kaznovan", opombaStatusa: "En krog",
    }]);
    const html = renderToStaticMarkup(await odpri(" NoV "));
    expect(html).toContain("Statusi nogometašev");
    expect(html).toContain("Jan Novak (Celje)");
    expect(html).toMatch(/<a(?=[^>]*href="\/urednik\/nogometasi")(?=[^>]*aria-current="page")[^>]*>/);
    expect(html).toContain('value="kaznovan" selected=""');
    expect(html).toContain("En krog</textarea>");
    expect(html).toContain("7/100 znakov");
    expect(poisciNogometaseZaUrednika).toHaveBeenCalledExactlyOnceWith("NoV");
  });

  it("prikaže prazen rezultat iskanja brez obrazca za urejanje", async () => {
    getSession.mockResolvedValue({ user: { vloga: "urednik", name: "Urednik" } });
    vi.mocked(poisciNogometaseZaUrednika).mockResolvedValue([]);
    const html = renderToStaticMarkup(await odpri("Iskanje"));
    expect(html).toContain("Ni zadetkov.");
    expect(html).not.toContain("Shrani status");
  });

  it.each(["menedzer", "admin"])("vlogi %s zavrne dostop pred branjem", async (vloga) => {
    getSession.mockResolvedValue({ user: { vloga, name: "Uporabnik", jeBlokiran: false } });
    const html = renderToStaticMarkup(await odpri());
    expect(html).toContain("Ni dostopa");
    expect(html).not.toContain('href="/urednik/nogometasi"');
    expect(poisciNogometaseZaUrednika).not.toHaveBeenCalled();
  });

  it.each([null, { user: { vloga: "urednik", jeBlokiran: true } }])(
    "pri seji %j preusmeri na prijavo pred branjem",
    async (seja) => {
      getSession.mockResolvedValue(seja);
      await expect(odpri()).rejects.toMatchObject({ digest: expect.stringContaining("/prijava") });
      expect(poisciNogometaseZaUrednika).not.toHaveBeenCalled();
    },
  );
});
