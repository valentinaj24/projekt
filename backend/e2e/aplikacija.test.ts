import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { IZVOR, pocakajNaPrijavo, strezniskoOkolje, TestniRacuni } from "./aplikacija";
import { kopirajAplikacijo, zacasno } from "./izolacija.mjs";

const cilj = { sistem: "123456", naslov: "172.18.0.2", klub: "testni", dokaz: "d".repeat(32) };
const povezava = "postgresql://prvihxi_e2e:" + "b".repeat(64) + "@127.0.0.1:55432/prvihxi_e2e";
const okolje = { E2E_MODE: "true", E2E_RUN_ID: "a".repeat(64), E2E_DATABASE_URL: povezava };
const skrivnost = "c".repeat(64);
const obrazec = '<form><input name="email"><input name="geslo"></form>';
const dokaz = '<span hidden data-e2e="' + cilj.dokaz + '"></span>';
function stran(html: string, status = 200) {
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

describe("izolirana aplikacija Next.js", () => {
  it("kopira predvidene poti in ločeno konfiguracijo brez razvojnih datotek", async () => {
    await zacasno(process.cwd(), (pot: string) => {
      kopirajAplikacijo(join(__dirname, "../.."), pot);
      expect(readdirSync(join(pot, "frontend")).sort()).toEqual([
        "next.config.mjs", "package.json", "postcss.config.mjs", "src", "tsconfig.json",
      ]);
      expect(existsSync(join(pot, "frontend/src/app/(prijava)/template.tsx"))).toBe(true);
      expect(existsSync(join(pot, "frontend/src/app/(prijava)/prijava/page.tsx"))).toBe(true);
      expect(readdirSync(join(pot, "backend")).sort()).toEqual(["e2e", "package.json", "src"]);
    });
  });

  it("omeji strežniško okolje na preverjeno bazo in točen izvor", () => {
    const env = strezniskoOkolje({ ...okolje, PGHOST: "tuj", NODE_OPTIONS: "tuj",
      BETTER_AUTH_URL: "https://primer.invalid", NEXT_PUBLIC_DATABASE_URL: "tuj",
      BETTER_AUTH_SECRET: "tuj", PORT: "3000" }, cilj, skrivnost);
    expect(env).toMatchObject({ DATABASE_URL: povezava, HOSTNAME: "127.0.0.1", PORT: "3100",
      BETTER_AUTH_URL: "http://127.0.0.1:3100", BETTER_AUTH_SECRET: skrivnost });
    expect(JSON.stringify(env)).not.toContain("tuj");
    expect(env).not.toHaveProperty("E2E_DATABASE_URL");
    expect(() => strezniskoOkolje({ ...okolje, DATABASE_URL: povezava }, cilj, skrivnost)).toThrow("POVEZAVA");
  });

  it("posreduje samo zahtevani račun po IPC in ga ob zaključku pozabi", () => {
    const racuni = new TestniRacuni();
    const email = "mostvo@example.test";
    const geslo = racuni.dodaj("mostvo", email);
    racuni.dodaj("urednik", "urednik@example.test");
    const delavec = { connected: true, send: vi.fn(() => true) };
    expect(JSON.stringify(racuni)).toBe("{}");
    expect(() => racuni.posreduj("mostvo", { ...delavec, connected: false })).toThrow("IPC");
    racuni.posreduj("mostvo", delavec);
    expect(delavec.send).toHaveBeenCalledTimes(1);
    const sporocilo = delavec.send.mock.calls.flat()[0] as unknown as { geslo: string; email: string };
    expect(sporocilo.email === email && sporocilo.geslo === geslo).toBe(true);
    racuni.zapri();
    expect(() => racuni.posreduj("mostvo", delavec)).toThrow("IPC");
  });
});

describe("preverjanje pripravljenosti prek HTTP", () => {
  it("po napaki povezave ponovi zahtevo in potrdi obrazec ter dokaz istega zagona", async () => {
    const zahteva = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error("povezava"))
      .mockResolvedValueOnce(stran(obrazec + dokaz));
    await pocakajNaPrijavo(cilj.dokaz, () => true, 2000, zahteva);
    expect(zahteva).toHaveBeenCalledTimes(2);
    expect(zahteva).toHaveBeenCalledWith(IZVOR + "/prijava", expect.objectContaining({ redirect: "manual" }));
  });

  it.each([[obrazec, 200], [dokaz, 200], [obrazec + dokaz, 302], [obrazec + dokaz, 500]] as const)(
    "zavrne neustrezen odziv, primer %#", async (html, status) => {
      await expect(pocakajNaPrijavo(cilj.dokaz, () => true, 1000,
        async () => stran(html, status))).rejects.toThrow(/NI_DOKAZA|HTTP_PRIJAVA/);
    });

  it("zavrne tuj dokaz in ustavljen proces", async () => {
    await expect(pocakajNaPrijavo("drug", () => true, 1000,
      async () => stran(obrazec + dokaz))).rejects.toThrow("NI_DOKAZA");
    const zahteva = vi.fn<typeof fetch>();
    await expect(pocakajNaPrijavo(cilj.dokaz, () => false, 1000, zahteva)).rejects.toThrow("STREZNIK_USTAVLJEN");
    expect(zahteva).not.toHaveBeenCalled();
  });

  it("ob nedosegljivem strežniku časovno omeji čakanje in skrije podrobnosti", async () => {
    await expect(pocakajNaPrijavo(cilj.dokaz, () => true, 20, async () => {
      throw new Error("zasebna diagnostika");
    })).rejects.toThrow(/^CAS_PRIJAVE$/);
  });
});

function simulacija(napaka = "") {
  const racuni = new TestniRacuni();
  const gesli = ["mostvo", "urednik"] as const;
  const podatki = gesli.map(namen => {
    const email = namen + "@example.test";
    return { email, geslo: racuni.dodaj(namen, email) };
  });
  let indeks = -1;
  let par = "";
  let odjavljen = false;
  let odjav = 0;
  let preverjanj = 0;
  const predZapisom = async () => {
    preverjanj++;
    if (napaka === "cilj") throw new Error("Simulirana zavrnitev");
  };
  const zahteva: typeof fetch = async (url, init) => {
    const glave = new Headers(init?.headers);
    if (init?.redirect !== "manual" || glave.get("origin") !== IZVOR) throw new Error("Izvor");
    if (url === IZVOR + "/api/auth/sign-in/email") {
      indeks++;
      const telo = JSON.parse(String(init.body));
      if (init.method !== "POST" || glave.has("cookie") || telo.email !== podatki[indeks].email ||
        telo.password !== podatki[indeks].geslo) throw new Error("Prijava");
      if (napaka === "napaka odjemalca") throw new Error(telo.password);
      if (napaka === "preusmeritev") return new Response(null, { status: 302 });
      if (napaka === "brez piškotka") return Response.json({});
      odjavljen = false;
      par = "better-auth.session_token=" + crypto.randomUUID();
      return Response.json({}, { headers: { "Set-Cookie": par + "; Path=/; HttpOnly" } });
    }
    if (!par || glave.get("cookie") !== par) throw new Error("Seja");
    if (url === IZVOR + "/api/auth/sign-out" && init.method === "POST") {
      odjavljen = true;
      odjav++;
      return Response.json({ success: napaka !== "odjava" });
    }
    if (init.method !== "GET") throw new Error("Metoda");
    if (url === IZVOR + "/api/auth/get-session") {
      if (odjavljen && napaka !== "veljavna po odjavi") return Response.json(null);
      return Response.json({
        user: { id: "oseba", email: podatki[indeks].email, jeBlokiran: false,
          vloga: napaka === "vloga" || indeks === 1 ? "urednik" : "menedzer" },
        session: { userId: napaka === "lastnik" ? "drug" : "oseba",
          expiresAt: new Date(napaka === "potekla" ? 0 : Date.now() + 60000) },
      });
    }
    if (url === IZVOR + "/mostvo") return stran("<h1>Sestavi moštvo</h1>");
    if (url === IZVOR + "/urednik/nogometasi")
      return stran(indeks === 0 && napaka !== "stran" ? "<h1>Ni dostopa</h1>" : "<h1>Statusi nogometašev</h1>");
    if (url !== IZVOR + "/api/v1/urednik/nogometasi?q=Brezar") throw new Error("Pot");
    if (odjavljen) return Response.json({ koda: "NEVELJAVNA_SEJA" }, { status: napaka === "preklic" ? 403 : 401 });
    if (indeks === 0 && napaka !== "pravice")
      return Response.json({ koda: "NI_DOSTOPA" }, { status: 403 });
    return Response.json({ items: napaka === "urednik" ? [] : [{ priimek: "Brezar", id: "igralec" }] });
  };
  return { izvedi: (id?: string) => racuni.preveriPrijavi(predZapisom, zahteva, id),
    stanje: () => ({ prijav: indeks + 1, odjav, preverjanj }) };
}

describe("prijava in odjava prek simuliranega HTTP brez baze", () => {
  it("v CI preveri identiteto igralca prek API-ja standalone strežnika", async () => {
    await expect(simulacija().izvedi("igralec")).resolves.toBeUndefined();
    await expect(simulacija().izvedi("drug")).rejects.toThrow("UREDNIK_DOSTOP");
  });

  it("uporabi dva ločena računa in po odjavi znova preveri prvotni piškotek", async () => {
    const { izvedi, stanje } = simulacija();
    await izvedi();
    expect(stanje()).toEqual({ prijav: 2, odjav: 2, preverjanj: 4 });
  });
  it.each([
    ["cilj", "MENEDZER_PRIJAVA"], ["preusmeritev", "MENEDZER_PRIJAVA"],
    ["brez piškotka", "MENEDZER_PRIJAVA"], ["napaka odjemalca", "MENEDZER_PRIJAVA"],
    ["vloga", "MENEDZER_SEJA"], ["lastnik", "MENEDZER_SEJA"], ["potekla", "MENEDZER_SEJA"],
    ["stran", "MENEDZER_DOSTOP"], ["pravice", "MENEDZER_DOSTOP"], ["urednik", "UREDNIK_DOSTOP"],
    ["odjava", "MENEDZER_ODJAVA"], ["veljavna po odjavi", "MENEDZER_PREKLIC"], ["preklic", "MENEDZER_PREKLIC"],
  ])("zavrne odstopanje in vrne samo varno kodo (%s)", async (napaka, koda) => {
    const { izvedi, stanje } = simulacija(napaka);
    await expect(izvedi()).rejects.toThrow(new RegExp("^" + koda + "$"));
    if (napaka === "cilj") expect(stanje().prijav).toBe(0);
    if (koda !== "MENEDZER_PRIJAVA") expect(stanje().odjav).toBe(stanje().prijav);
  });
});
