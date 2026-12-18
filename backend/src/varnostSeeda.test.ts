import { describe, expect, it, vi } from "vitest";
import { preveriBazo, preveriOkolje, pripraviRacun, varnoSporocilo } from "./varnostSeeda";

const naslov = "postgresql://localhost:5433/prvihxi";
const geslo = "primer88";

describe("zaščita lokalnega seeda", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])("dovoli obe lokalni vrati za %s", (gostitelj) => {
    for (const vrata of [5432, 5433]) {
      const url = "postgresql://" + gostitelj + ":" + vrata + "/prvihxi";
      expect(preveriOkolje(url, undefined, geslo)).toBe(geslo);
      expect(preveriOkolje(url + "?schema=public", "development", geslo)).toBe(geslo);
    }
  });

  it.each([
    undefined, "neveljavno", "https://localhost:5433/prvihxi",
    "postgres://db.example.invalid:5432/prvihxi", "postgres://localhost/prvihxi",
    "postgres://localhost:9999/prvihxi", naslov + "_test", naslov + "#del",
    naslov + "?host=db.example.invalid", naslov + "?schema=public&host=drug",
    naslov + "?schema=druga", naslov + "?port=9999",
  ])("zavrne neustrezen cilj %s", (url) => {
    expect(() => preveriOkolje(url, undefined, geslo)).toThrow(/naslov/);
  });

  it.each(["production", "test", "staging", ""])("zavrne okolje %s", (okolje) => {
    expect(() => preveriOkolje(naslov, okolje, geslo)).toThrow(/razvojnem/);
  });

  it.each([undefined, "", "1234567", "        "])("zavrne neustrezno geslo %s", (vnos) => {
    expect(() => preveriOkolje(naslov, undefined, vnos)).toThrow(/SEED_PASSWORD/);
  });

  it("zahteva potrditev baze in sheme", () => {
    preveriBazo({ baza: "prvihxi", shema: "public" });
    expect(() => preveriBazo()).toThrow();
    expect(() => preveriBazo({ baza: "druga", shema: "public" })).toThrow();
    expect(() => preveriBazo({ baza: "prvihxi", shema: null })).toThrow();
    expect(() => preveriBazo({ baza: "prvihxi", shema: "druga" })).toThrow();
  });

  it("ne razkrije vhodnega naslova ali podrobnosti izjeme", () => {
    expect(() => preveriOkolje("izmisljeno", undefined, geslo)).toThrow(/^Preveri lokalni naslov razvojne baze prvihxi\.$/);
    try {
      preveriOkolje("izmisljeno", undefined, geslo);
    } catch (napaka) {
      expect(varnoSporocilo("cilj", napaka)).toBe("cilj | Preveri lokalni naslov razvojne baze prvihxi.");
    }
    const napaka = Object.assign(new Error(naslov), { code: "P1001" });
    expect(varnoSporocilo("baza", napaka)).toBe("baza | vrsta=Error | koda=P1001");
    expect(varnoSporocilo("baza", new Error(naslov))).not.toContain(naslov);
    expect(varnoSporocilo("baza", naslov)).not.toContain(naslov);
  });

  it("obstoječega računa ne registrira ponovno in mu ne spremeni vloge", async () => {
    const registriraj = vi.fn(async () => "nov");
    const dodeli = vi.fn();
    const racun = { vloga: "menedzer" };
    await pripraviRacun(racun, "menedzer", registriraj, dodeli);
    await expect(pripraviRacun(racun, "admin", registriraj, dodeli)).rejects.toThrow(/drugačno/);
    expect(registriraj).not.toHaveBeenCalled();
    expect(dodeli).not.toHaveBeenCalled();
  });

  it("dodeli vlogo samo ID-ju uspešno registriranega računa", async () => {
    const dodeli = vi.fn();
    await expect(pripraviRacun(null, "admin", async () => { throw new Error(); }, dodeli)).rejects.toThrow();
    expect(dodeli).not.toHaveBeenCalled();
    await pripraviRacun(null, "admin", async () => "nov", dodeli);
    expect(dodeli).toHaveBeenCalledExactlyOnceWith("nov");
  });
});
