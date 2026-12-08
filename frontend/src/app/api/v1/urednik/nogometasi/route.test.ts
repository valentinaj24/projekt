import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as isci } from "./route";
import { GET as preberi, PUT as zapisi } from "./[id]/status/route";

const podatki = vi.hoisted(() => ({
  poisciNogometaseZaUrednika: vi.fn(),
  preberiStatusNogometasa: vi.fn(),
  shraniStatusNogometasa: vi.fn(),
}));
const { getSession, revalidatePath } = vi.hoisted(() => ({
  getSession: vi.fn(), revalidatePath: vi.fn(),
}));
vi.mock("backend/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("backend/nogometasi-baza", () => podatki);
vi.mock("next/cache", () => ({ revalidatePath }));

const IZVOR = "https://prvihxi.example";
const URL_API = `${IZVOR}/api/v1/urednik/nogometasi`;
const ID = "550e8400-e29b-41d4-a716-446655440000";
const ID_US09 = `us09-11-${"a".repeat(32)}-1`;
const STATUS = { id: ID, status: "kaznovan", opombaStatusa: "En krog" };
const kontekst = (id = ID) => ({ params: Promise.resolve({ id }) });

function zahtevaZaZapis(telo = '{"status":"kaznovan","opombaStatusa":" En krog "}', glave?: HeadersInit) {
  return new Request(`${URL_API}/${ID}/status`, {
    method: "PUT", headers: glave ?? { Origin: IZVOR, "Content-Type": "application/json; charset=utf-8" },
    body: telo,
  });
}

function brezPodatkovnihKlicev() {
  expect(podatki.poisciNogometaseZaUrednika).not.toHaveBeenCalled();
  expect(podatki.preberiStatusNogometasa).not.toHaveBeenCalled();
  expect(podatki.shraniStatusNogometasa).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BETTER_AUTH_URL", IZVOR);
  getSession.mockResolvedValue({ user: { vloga: "urednik", jeBlokiran: false } });
});
afterEach(() => vi.unstubAllEnvs());

describe.each([
  { ime: "iskanje", klic: () => isci(new Request(`${URL_API}?q=Nov`)) },
  { ime: "branje statusa", klic: () => preberi(new Request(`${URL_API}/${ID}/status`), kontekst()) },
  { ime: "zapis statusa", klic: () => zapisi(zahtevaZaZapis(), kontekst()) },
])("avtorizacija za $ime", ({ klic }) => {
  it.each([
    { primer: "brez veljavne seje", seja: null, status: 401, koda: "NEVELJAVNA_SEJA" },
    { primer: "blokiran urednik", seja: { user: { vloga: "urednik", jeBlokiran: true } }, status: 403, koda: "NI_DOSTOPA" },
    { primer: "menedžer", seja: { user: { vloga: "menedzer", jeBlokiran: false } }, status: 403, koda: "NI_DOSTOPA" },
    { primer: "administrator", seja: { user: { vloga: "admin", jeBlokiran: false } }, status: 403, koda: "NI_DOSTOPA" },
  ])("zavrne zahtevo ($primer) brez podatkovnih klicev", async ({ seja, status, koda }) => {
    getSession.mockResolvedValue(seja);
    const odziv = await klic();
    expect(odziv.status).toBe(status);
    expect(odziv.headers.get("cache-control")).toBe("no-store");
    expect(await odziv.json()).toMatchObject({ koda });
    expect(getSession).toHaveBeenCalledExactlyOnceWith({ headers: expect.any(Headers) });
    brezPodatkovnihKlicev();
  });

  it("ob napaki preverjanja seje vrne splošen odgovor 500", async () => {
    getSession.mockRejectedValue(new Error("Interna podrobnost"));
    const odziv = await klic();
    expect(odziv.status).toBe(500);
    expect(await odziv.json()).toEqual({ koda: "NOTRANJA_NAPAKA", napaka: "Zahteve ni bilo mogoče obdelati." });
    brezPodatkovnihKlicev();
  });
});

describe("iskanje nogometašev", () => {
  it("za urednika vrne ozek seznam in naslednji odmik", async () => {
    const zahteva = new Request(`${URL_API}?q=%20Nov%20&limit=1&offset=2`, { headers: { Cookie: "test=1" } });
    podatki.poisciNogometaseZaUrednika.mockResolvedValue({
      items: [{ ...STATUS, ime: "Jan", priimek: "Novak", klub: { naziv: "Celje" } }], nextOffset: 3,
    });
    const odziv = await isci(zahteva);
    expect(odziv.status).toBe(200);
    expect(odziv.headers.get("cache-control")).toBe("no-store");
    expect(await odziv.json()).toEqual({ items: [{ id: ID, ime: "Jan", priimek: "Novak", klub: "Celje" }], nextOffset: 3 });
    expect(getSession).toHaveBeenCalledExactlyOnceWith({ headers: zahteva.headers });
    expect(podatki.poisciNogometaseZaUrednika).toHaveBeenCalledExactlyOnceWith("Nov", { limit: 1, offset: 2 });
  });

  it("uporabi privzeto stran in vrne prazen seznam", async () => {
    podatki.poisciNogometaseZaUrednika.mockResolvedValue({ items: [], nextOffset: null });
    const odziv = await isci(new Request(`${URL_API}?q=Nov`));
    expect(odziv.status).toBe(200);
    expect(await odziv.json()).toEqual({ items: [], nextOffset: null });
    expect(podatki.poisciNogometaseZaUrednika).toHaveBeenCalledExactlyOnceWith("Nov", { limit: 25, offset: 0 });
  });

  it.each([
    "", "?q=N", "?q=No%00v", `?q=${"😀".repeat(101)}`, "?q=Nov&q=Kralj", "?q=Nov&extra=1",
    "?q=Nov&limit=0", "?q=Nov&limit=51", "?q=Nov&limit=1.5", "?q=Nov&offset=-1", "?q=Nov&offset=9007199254740992",
  ])("zavrne neveljavne parametre %s pred poizvedbo", async (parametri) => {
    const odziv = await isci(new Request(URL_API + parametri));
    expect(odziv.status).toBe(400);
    expect(await odziv.json()).toMatchObject({ koda: "NEVELJAVEN_VNOS" });
    brezPodatkovnihKlicev();
  });

  it("ob napaki poizvedbe vrne splošen odgovor 500", async () => {
    podatki.poisciNogometaseZaUrednika.mockRejectedValue(new Error("Interna podrobnost"));
    const odziv = await isci(new Request(`${URL_API}?q=Nov`));
    expect(odziv.status).toBe(500);
    expect(await odziv.json()).toMatchObject({ koda: "NOTRANJA_NAPAKA" });
  });
});

describe("branje statusa", () => {
  it("za urednika vrne status in opombo brez predpomnjenja", async () => {
    podatki.preberiStatusNogometasa.mockResolvedValue(STATUS);
    const odziv = await preberi(new Request(`${URL_API}/${ID}/status`), kontekst());
    expect(odziv.status).toBe(200);
    expect(odziv.headers.get("cache-control")).toBe("no-store");
    expect(await odziv.json()).toEqual(STATUS);
    expect(podatki.preberiStatusNogometasa).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it("sprejme obstoječi ID začasnega igralca iz US-09", async () => {
    podatki.preberiStatusNogometasa.mockResolvedValue({ ...STATUS, id: ID_US09 });
    const odziv = await preberi(new Request(`${URL_API}/${ID_US09}/status`), kontekst(ID_US09));
    expect(odziv.status).toBe(200);
    expect(await odziv.json()).toMatchObject({ id: ID_US09 });
    expect(podatki.preberiStatusNogometasa).toHaveBeenCalledExactlyOnceWith(ID_US09);
  });

  it("za ID z nedovoljenimi znaki vrne 400 brez poizvedbe", async () => {
    const odziv = await preberi(new Request(`${URL_API}/bad%2Fid/status`), kontekst("bad/id"));
    expect(odziv.status).toBe(400);
    brezPodatkovnihKlicev();
  });

  it("za manjkajočega nogometaša vrne 404", async () => {
    podatki.preberiStatusNogometasa.mockResolvedValue(null);
    const odziv = await preberi(new Request(`${URL_API}/${ID}/status`), kontekst());
    expect(odziv.status).toBe(404);
    expect(await odziv.json()).toMatchObject({ koda: "NOGOMETAS_NE_OBSTAJA" });
  });
});

describe("zapis statusa", () => {
  it.each([undefined, "null", "https://drug.example", IZVOR + ":444"])(
    "zavrne manjkajoč ali napačen izvor %s pred podatkovnim klicem",
    async (origin) => {
      const glave = new Headers({ "Content-Type": "application/json" });
      if (origin) glave.set("Origin", origin);
      const odziv = await zapisi(zahtevaZaZapis(undefined, glave), kontekst());
      expect(odziv.status).toBe(403);
      expect(await odziv.json()).toMatchObject({ koda: "NI_DOSTOPA" });
      brezPodatkovnihKlicev();
    },
  );

  it("zavrne zapis brez konfiguriranega kanoničnega izvora", async () => {
    vi.stubEnv("BETTER_AUTH_URL", undefined);
    const odziv = await zapisi(zahtevaZaZapis(), kontekst());
    expect(odziv.status).toBe(403);
    brezPodatkovnihKlicev();
  });

  it("sprejme obstoječi ID začasnega igralca iz US-09 pri zapisu", async () => {
    podatki.shraniStatusNogometasa.mockResolvedValue({ ok: true, id: ID_US09, status: "kaznovan", opombaStatusa: null });
    const odziv = await zapisi(zahtevaZaZapis(), kontekst(ID_US09));
    expect(odziv.status).toBe(200);
    expect(await odziv.json()).toMatchObject({ id: ID_US09 });
    expect(podatki.shraniStatusNogometasa).toHaveBeenCalledExactlyOnceWith(ID_US09, "kaznovan", "En krog");
  });

  it("zavrne ID z nedovoljenimi znaki ali napačen tip vsebine", async () => {
    expect((await zapisi(zahtevaZaZapis(), kontekst("bad/id"))).status).toBe(400);
    const zahteva = zahtevaZaZapis(undefined, { Origin: IZVOR, "Content-Type": "text/plain" });
    expect((await zapisi(zahteva, kontekst())).status).toBe(400);
    brezPodatkovnihKlicev();
  });

  it.each([
    "{", "[]", "null", "{}", '{"status":"kaznovan","dodatno":1}', '{"status":4}', '{"status":"napačen"}',
    '{"status":"kaznovan","opombaStatusa":true}', JSON.stringify({ status: "kaznovan", opombaStatusa: "😀".repeat(101) }),
    JSON.stringify({ status: "na_voljo", opombaStatusa: "opomba\0" }),
  ])("zavrne neveljavno telo %s pred podatkovnim klicem", async (telo) => {
    const odziv = await zapisi(zahtevaZaZapis(telo), kontekst());
    expect(odziv.status).toBe(400);
    expect(await odziv.json()).toMatchObject({ koda: "NEVELJAVEN_VNOS" });
    brezPodatkovnihKlicev();
  });

  it.each([
    { telo: { status: "kaznovan", opombaStatusa: " En krog " }, opomba: "En krog" },
    { telo: { status: "poskodovan", opombaStatusa: "😀".repeat(100) }, opomba: "😀".repeat(100) },
    { telo: { status: "na_voljo", opombaStatusa: "Stara opomba" }, opomba: null },
    { telo: { status: "kaznovan" }, opomba: null },
  ])("shrani preverjene vrednosti in osveži tri poti ($telo.status)", async ({ telo, opomba }) => {
    const shranjeno = { id: ID, status: telo.status, opombaStatusa: opomba };
    podatki.shraniStatusNogometasa.mockResolvedValue({ ok: true, ...shranjeno });
    const odziv = await zapisi(zahtevaZaZapis(JSON.stringify(telo)), kontekst());
    expect(odziv.status).toBe(200);
    expect(await odziv.json()).toEqual(shranjeno);
    expect(podatki.shraniStatusNogometasa).toHaveBeenCalledExactlyOnceWith(ID, telo.status, opomba);
    expect(revalidatePath.mock.calls).toEqual([["/urednik/nogometasi"], ["/nogometasi"], ["/postava"]]);
  });

  it.each([
    { status: 400, koda: "NEVELJAVEN_VNOS", napaka: "Neveljavna opomba.", polje: "opombaStatusa" },
    { status: 404, koda: "NOGOMETAS_NE_OBSTAJA", napaka: "Nogometaš ne obstaja." },
    { status: 500, koda: "NAPAKA_SHRANJEVANJA", napaka: "Statusa nogometaša ni bilo mogoče shraniti." },
  ])("preslika kodo $koda v $status brez osveževanja", async ({ status, ...napaka }) => {
    podatki.shraniStatusNogometasa.mockResolvedValue({ ok: false, ...napaka });
    const odziv = await zapisi(zahtevaZaZapis(), kontekst());
    expect(odziv.status).toBe(status);
    expect(await odziv.json()).toEqual(napaka);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
