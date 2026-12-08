import { createElement, useActionState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UrejanjeStatusaNogometasa from "./UrejanjeStatusaNogometasa";

vi.mock("./actions", () => ({ spremeniStatusNogometasa: vi.fn() }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useActionState: vi.fn(),
}));

const igralec = {
  id: "n1", ime: "Jan", priimek: "Novak", klub: { naziv: "Celje" },
  status: "kaznovan", opombaStatusa: "En krog",
} as const;

function izrisi(nogometas: Parameters<typeof UrejanjeStatusaNogometasa>[0]["nogometasi"][number] = igralec) {
  return renderToStaticMarkup(createElement(UrejanjeStatusaNogometasa, { nogometasi: [nogometas] }));
}

beforeEach(() => {
  vi.mocked(useActionState).mockReturnValue([null, vi.fn(), false]);
});

describe("uredniški obrazec za status", () => {
  it("pri statusu na voljo onemogoči opombo in pojasni čiščenje", () => {
    const html = izrisi({ ...igralec, status: "na_voljo", opombaStatusa: null });
    expect(html).toMatch(/<textarea[^>]*\bdisabled=""/);
    expect(html).toContain("Ob shranjevanju statusa Na voljo se opomba počisti.");
  });

  it.each([100, 101])("šteje %s večbajtnih znakov in omeji oddajo", (stevilo) => {
    const html = izrisi({ ...igralec, opombaStatusa: "😀".repeat(stevilo) });
    expect(html).toContain(`${stevilo}/100 znakov`);
    expect(/<button[^>]*\bdisabled=""/.test(html)).toBe(stevilo > 100);
  });

  it("med shranjevanjem onemogoči polja in oddajo", () => {
    vi.mocked(useActionState).mockReturnValue([null, vi.fn(), true]);
    const html = izrisi();
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<fieldset[^>]*\bdisabled=""/);
    expect(html).toMatch(/<button[^>]*\bdisabled=""[^>]*>Shranjevanje …/);
  });

  it("napako poveže z opombo in ohrani vnos", () => {
    vi.mocked(useActionState).mockReturnValue([
      { ok: false, polje: "opombaStatusa", napaka: "Opomba vsebuje nedovoljen znak." }, vi.fn(), false,
    ]);
    const html = izrisi();
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-describedby="opomba-namig napaka-statusa"');
    expect(html).toContain("En krog</textarea>");
  });

  it("uspeh sporoči prek živega območja", () => {
    vi.mocked(useActionState).mockReturnValue([{ ok: true }, vi.fn(), false]);
    expect(izrisi()).toMatch(/role="status"[^>]*>Status nogometaša je shranjen/);
  });
});
