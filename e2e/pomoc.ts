import { expect, type Page } from "@playwright/test";
import { createConnection } from "node:net";
import type { Namen } from "../backend/e2e/podatki";

type Racun = { email: string; geslo: string };

function zahtevaj(namen: Namen | "registracija"): Promise<Racun>;
function zahtevaj(namen: "mesto"): Promise<number | null>;
function zahtevaj(namen: string) {
  const { E2E_KANAL, E2E_KLJUC } = process.env;
  if (!E2E_KANAL || !E2E_KLJUC) throw new Error("Uporabi pnpm e2e testi.");
  return new Promise<Racun | number | null>((uspeh, napaka) => {
    const tok = createConnection(E2E_KANAL);
    const zavrni = () => {
      tok.destroy();
      napaka(new Error("Neuspešen prenos iz izoliranega zagona."));
    };
    let odgovor = "";
    tok.setTimeout(10000, zavrni);
    tok.on("error", zavrni);
    tok.once("connect", () => tok.write(E2E_KLJUC + ":" + namen + "\n"));
    tok.on("data", del => { odgovor += del; });
    tok.once("end", () => {
      try { uspeh(JSON.parse(odgovor)); } catch { zavrni(); }
    });
  });
}
export { zahtevaj };

export function gumb(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

export async function vnesi(page: Page, racun: Racun) {
  await page.getByLabel("E-pošta", { exact: true }).fill(racun.email);
  const geslo = page.getByLabel("Geslo", { exact: true });
  await expect(geslo).toHaveAttribute("type", "password");
  await geslo.clear();
  await geslo.focus();
  await page.keyboard.insertText(racun.geslo);
}

export async function prijava(page: Page, namen: Namen | "registracija") {
  const racun = await zahtevaj(namen);
  await page.goto("/prijava");
  await vnesi(page, racun);
  await gumb(page, "Prijava").click();
  if (namen === "urednik") {
    // Objavljen razpored urednika preusmeri na prvo tekmo izbranega kroga.
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:3100\/urednik\/tekme\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
    await expect(page.getByRole("heading", { level: 1, name: "E2E Jantar", exact: true })).toBeVisible();
  } else {
    await expect(page).toHaveURL("/mostvo");
  }
}

export async function odjava(page: Page) {
  await gumb(page, "Odjava").click();
  await expect(page).toHaveURL("/prijava");
}

export function mostvo(page: Page) {
  return page.getByRole("table", { name: "Igralci moštva po pozicijah" });
}

export function zacetna(page: Page, pozicija: "VE" | "OB") {
  return page.getByRole("list", { name: "Začetna postava: " + pozicija });
}
