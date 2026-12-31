import { expect, test } from "@playwright/test";
import { osnovnaSestava } from "../../backend/e2e/podatki";
import { gumb, mostvo, prijava } from "../pomoc";

test("E2E-02 Sestava moštva v okviru proračuna in omejitev kluba", async ({ page }) => {
  await prijava(page, "mostvo");
  const ime = page.getByLabel("Ime moštva");
  await ime.fill("E2E Zeleni");
  const poraba = page.getByRole("meter", { name: "Porabljen proračun" });
  await expect(poraba).toHaveAttribute("aria-valuetext", "0,0 od 100,0 mio");
  const seznam = page.getByRole("table", { name: "Nogometaši, razvrščeni po ceni" });
  const izbira = (name: string) => seznam.getByRole("button", { name, exact: true });
  const shrani = gumb(page, "Shrani moštvo");
  for (const igralec of osnovnaSestava.slice(0, 6)) await izbira("Dodaj " + igralec).click();
  const cetrti = izbira("Dodaj Rok Zorič");
  await expect(cetrti).toBeDisabled();
  await expect(cetrti).toHaveAttribute("title", "Največ 3 igralci iz istega kluba");
  for (const igralec of osnovnaSestava.slice(6, 14)) await izbira("Dodaj " + igralec).click();
  await expect(seznam.getByRole("button", { name: /^Odstrani / })).toHaveCount(14);
  await expect(shrani).toBeDisabled();
  await izbira("Dodaj Urban Dragi").click();
  await expect(poraba).toHaveAttribute("aria-valuetext", "101,0 od 100,0 mio");
  await expect(shrani).toBeDisabled();
  await izbira("Odstrani Urban Dragi").click();
  await izbira("Dodaj Rok Vihar").click();
  await shrani.click();
  const naslov = page.getByRole("heading", { name: "E2E Zeleni" });
  await expect(naslov).toBeVisible();
  await page.reload();
  await expect(naslov).toBeVisible();
  await expect(ime).toHaveCount(0);
  await expect(mostvo(page).locator("tbody tr:has(td)")).toHaveCount(15);
  for (const [pozicija, stevilo] of Object.entries({ Vratarji: 2, Branilci: 5, Vezisti: 5, Napadalci: 3 })) {
    await expect(mostvo(page).locator("tbody").filter({ hasText: pozicija }).locator("tr:has(td)")).toHaveCount(stevilo);
  }
  for (const name of osnovnaSestava) await expect(mostvo(page).getByRole("cell", { name, exact: true })).toBeVisible();
  for (const cena of ["90,0 mio", "10,0 mio"]) await expect(page.locator("dl").getByText(cena, { exact: true })).toBeVisible();
});
