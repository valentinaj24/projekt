import { expect, test } from "@playwright/test";
import { gumb, prijava } from "../pomoc";

test("E2E-03 Strani, kombinirani filtri in razvrščanje nogometašev po ceni", async ({ page }) => {
  await prijava(page, "iskanje");
  await page.goto("/nogometasi");
  const seznam = page.getByRole("region", { name: "Seznam nogometašev" });
  const vrstice = seznam.locator("tbody tr");
  await expect(vrstice).toHaveCount(25);
  await page.getByRole("link", { name: "Naslednja stran" }).click();
  await expect(vrstice).toHaveCount(11);
  const priimek = page.getByRole("searchbox", { name: "Priimek" });
  const pozicija = page.getByRole("combobox", { name: "Pozicija" });
  const klub = page.getByRole("combobox", { name: "Klub" });
  const meja = page.getByLabel("Najvišja cena (mio)");
  await priimek.fill("Zor");
  await pozicija.selectOption("VE");
  await klub.selectOption({ label: "E2E Jantar" });
  await meja.fill("6,0");
  await gumb(page, "Uporabi filtre").click();
  await expect(vrstice).toHaveCount(2);
  for (const ime of ["Luka Zoran", "Miha Zorec"]) await expect(seznam.getByText(ime, { exact: true })).toBeVisible();
  const cena = seznam.getByRole("columnheader", { name: "Cena", exact: true });
  for (const smer of ["ascending", "descending"]) {
    await cena.getByRole("link").click();
    await expect(cena).toHaveAttribute("aria-sort", smer);
    const narasca = smer === "ascending";
    await expect(vrstice.locator("th")).toHaveText(narasca ? ["Luka Zoran", "Miha Zorec"] : ["Miha Zorec", "Luka Zoran"]);
    await expect(vrstice.locator("td:nth-child(4)")).toHaveText(narasca ? ["5,5 mio", "6,0 mio"] : ["6,0 mio", "5,5 mio"]);
  }
  await priimek.fill("Neobstojec");
  await gumb(page, "Uporabi filtre").click();
  await expect(page.getByText("Ni zadetkov", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Počisti filtre" }).click();
  await expect(vrstice).toHaveCount(25);
  for (const polje of [priimek, pozicija, klub, meja]) await expect(polje).toHaveValue("");
  await expect(cena).toHaveAttribute("aria-sort", "descending");
  await expect(vrstice, "T19 – začasni namerni neuspeh za preverjanje videa").toHaveCount(26, { timeout: 1000 });
});
