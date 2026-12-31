import { expect, test } from "@playwright/test";
import { gumb, odjava, prijava, vnesi, zahtevaj } from "../pomoc";

test("E2E-01 Registracija, odjava in ponovna prijava menedžerja", async ({ page }) => {
  const racun = await zahtevaj("registracija");
  await page.goto("/registracija");
  await page.getByLabel("Ime", { exact: true }).fill("Ema Primer");
  await expect(page.getByLabel(/vloga/i)).toHaveCount(0);
  await expect(page.locator('[name="vloga"], [name="role"]')).toHaveCount(0);
  await vnesi(page, racun);
  await gumb(page, "Ustvari račun").click();
  await expect(page).toHaveURL("/mostvo");
  const naslov = page.getByRole("heading", { name: "Sestavi moštvo" });
  await expect(naslov).toBeVisible();
  const seja = await page.request.get("/api/auth/get-session");
  expect(seja.status()).toBe(200);
  expect((await seja.json()).user?.vloga).toBe("menedzer");
  await odjava(page);
  await page.goto("/mostvo");
  await expect(page).toHaveURL("/prijava");
  await vnesi(page, { ...racun, geslo: racun.geslo + "x" });
  await gumb(page, "Prijava").click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Napačna e-pošta ali geslo.");
  await prijava(page, "registracija");
  await page.reload();
  await expect(page).toHaveURL("/mostvo");
  await expect(naslov).toBeVisible();
});
