import { describe, expect, it, vi } from "vitest";
import { resolve } from "node:path";
import { potrjeneMigracije, preveriMigracije, type Cilj } from "./baza";

const pot = resolve(__dirname, "../prisma/migrations");
const id = "a".repeat(64);
const url = "postgresql://prvihxi_e2e:" + "b".repeat(64) + "@127.0.0.1:55432/prvihxi_e2e";
const okolje = { E2E_MODE: "true", E2E_RUN_ID: id, E2E_DATABASE_URL: url };
const cilj: Cilj = {
  baza: "prvihxi_e2e", vloga: "prvihxi_e2e", shema: "public", verzija: 17,
  sistem: "123456", naslov: "172.17.0.2", vrata: 5432, prazna: true,
};

function poskus(spremembe: NodeJS.ProcessEnv = {}, odgovor: Partial<Cilj> = {}, potrditev = id) {
  const zapisi = vi.fn();
  const preberi = vi.fn(async () => ({
    cilj: { ...cilj, ...odgovor }, sistem: cilj.sistem, naslov: cilj.naslov,
  }));
  const rezultat = potrjeneMigracije({ ...okolje, ...spremembe }, potrditev, pot, preberi, zapisi);
  return { rezultat, preberi, zapisi };
}

describe("varovanje migracij E2E brez povezave z bazo", () => {
  it("preveri vseh šest pregledanih datotek in dovoli samo en simuliran zapis", async () => {
    expect(preveriMigracije(pot)).toHaveLength(6);
    const { rezultat, zapisi, preberi } = poskus();
    await rezultat;
    expect(preberi).toHaveBeenCalledOnce();
    expect(zapisi).toHaveBeenCalledOnce();
  });

  it("vrata CI zahteva samo za ustrezni ID storitve", async () => {
    const ci = { E2E_STORITEV: id, E2E_DATABASE_URL: url.replace("55432", "5432") };
    await expect(poskus(ci).rezultat).resolves.toBeUndefined();
    await expect(poskus({ ...ci, E2E_STORITEV: "f".repeat(64) }).rezultat).rejects.toThrow("VSEBNIK");
    await expect(poskus({ E2E_STORITEV: id }).rezultat).rejects.toThrow("POVEZAVA");
  });

  it.each([
    { E2E_MODE: undefined }, { E2E_RUN_ID: "" }, { DATABASE_URL: "razvoj" },
    { E2E_DATABASE_URL: undefined },
    ...[
      url.replace("127.0.0.1", "oddaljen.invalid"), url.replace("55432", "5432"),
      url.replace("/prvihxi_e2e", "/prvihxi"), url.replace("prvihxi_e2e:", "drug:"),
      url.replace("postgresql:", "http:"), url + "?schema=public", url + "#drugo",
    ].map(E2E_DATABASE_URL => ({ E2E_DATABASE_URL })),
  ])("neveljavno okolje ustavi pred odpiranjem povezave, primer %#", async sprememba => {
    const { rezultat, preberi, zapisi } = poskus(sprememba);
    await expect(rezultat).rejects.toThrow(/NACIN|POVEZAVA/);
    expect(preberi).not.toHaveBeenCalled();
    expect(zapisi).not.toHaveBeenCalled();
  });

  it.each([
    { baza: "prvihxi_test" }, { shema: "druga" }, { vloga: "drug" },
    { sistem: "999" }, { naslov: "172.17.0.5" }, { vrata: 55432 },
    { verzija: 16 }, { prazna: false },
  ])("odstopanje strežnika ali stanja zavrne zapis, primer %#", async odgovor => {
    const { rezultat, zapisi, preberi } = poskus({}, odgovor);
    await expect(rezultat).rejects.toThrow(/CILJ|IDENTITETA|STANJE/);
    expect(preberi).toHaveBeenCalledOnce();
    expect(zapisi).not.toHaveBeenCalled();
  });

  it("zavrne potrditev drugega vsebnika", async () => {
    const { rezultat, zapisi } = poskus({}, {}, "c".repeat(64));
    await expect(rezultat).rejects.toThrow("POTRDITEV");
    expect(zapisi).not.toHaveBeenCalled();
  });
});
