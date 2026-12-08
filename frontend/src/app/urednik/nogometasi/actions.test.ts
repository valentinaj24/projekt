import { beforeEach, describe, expect, it, vi } from "vitest";
import { shraniStatusNogometasa } from "backend/nogometasi-baza";
import { spremeniStatusNogometasa } from "./actions";

const { getSession, revalidatePath } = vi.hoisted(() => ({
  getSession: vi.fn(), revalidatePath: vi.fn(),
}));
vi.mock("backend/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("backend/nogometasi-baza", () => ({ shraniStatusNogometasa: vi.fn() }));

function obrazec() {
  const vnos = new FormData();
  vnos.set("nogometasId", "n1");
  vnos.set("status", "kaznovan");
  vnos.set("opombaStatusa", "En krog");
  return vnos;
}

beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ user: { vloga: "urednik", jeBlokiran: false } });
});

describe("strežniška sprememba statusa", () => {
  it("uredniku po uspešnem zapisu osveži vse tri poti", async () => {
    const shranjeno = { ok: true, id: "n1", status: "kaznovan", opombaStatusa: "En krog" } as const;
    vi.mocked(shraniStatusNogometasa).mockResolvedValue(shranjeno);
    await expect(spremeniStatusNogometasa(obrazec())).resolves.toEqual(shranjeno);
    expect(shraniStatusNogometasa).toHaveBeenCalledExactlyOnceWith("n1", "kaznovan", "En krog");
    expect(revalidatePath.mock.calls).toEqual([["/urednik/nogometasi"], ["/nogometasi"], ["/postava"]]);
  });

  it.each(["menedzer", "admin"])("vlogi %s zavrne neposreden klic brez zapisa", async (vloga) => {
    getSession.mockResolvedValue({ user: { vloga, jeBlokiran: false } });
    await expect(spremeniStatusNogometasa(obrazec())).resolves.toEqual({ ok: false, napaka: "Ni dostopa." });
    expect(shraniStatusNogometasa).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([null, { user: { vloga: "urednik", jeBlokiran: true } }])(
    "pri seji %j preusmeri na prijavo brez zapisa",
    async (seja) => {
      getSession.mockResolvedValue(seja);
      await expect(spremeniStatusNogometasa(obrazec())).rejects.toMatchObject({ digest: expect.stringContaining("/prijava") });
      expect(shraniStatusNogometasa).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("zavrne vhod, ki ni FormData", async () => {
    await expect(spremeniStatusNogometasa({ status: "kaznovan" })).resolves.toMatchObject({ ok: false });
    expect(shraniStatusNogometasa).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each(["nogometasId", "status", "opombaStatusa"])("zavrne datoteko v polju %s", async (polje) => {
    const vnos = obrazec();
    vnos.set(polje, new Blob(["vnos"]), "vnos.txt");
    await expect(spremeniStatusNogometasa(vnos)).resolves.toMatchObject({ ok: false, polje });
    expect(shraniStatusNogometasa).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("zavrne prazen identifikator", async () => {
    const vnos = obrazec();
    vnos.set("nogometasId", " ");
    await expect(spremeniStatusNogometasa(vnos)).resolves.toMatchObject({ ok: false, polje: "nogometasId" });
    expect(shraniStatusNogometasa).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    { ok: false, koda: "NOGOMETAS_NE_OBSTAJA", napaka: "Nogometaš ne obstaja." },
    { ok: false, koda: "NEVELJAVEN_VNOS", polje: "status", napaka: "Izberi veljaven status nogometaša." },
  ] as const)("vrne zavrnitev iz podatkovnega modula brez osveževanja", async (zavrnitev) => {
    vi.mocked(shraniStatusNogometasa).mockResolvedValue(zavrnitev);
    const vnos = obrazec();
    if ("polje" in zavrnitev) vnos.set("status", "neveljaven");
    await expect(spremeniStatusNogometasa(vnos)).resolves.toEqual(zavrnitev);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
