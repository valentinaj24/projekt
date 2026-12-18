---
name: write-tests
description: "Uporabi ta skill, ko uporabnik zahteva dodajanje, dopolnitev, zagon ali odpravljanje napak enotskih testov v projektu PrvihXI ali ko moraš z enotskimi testi preveriti spremenjeno vedenje."
---

# Pisanje in izvajanje testov v PrvihXI

Zaščito seeda preveri z izmišljenimi vhodi brez zagona seeda. Integracijske zapise omeji na namensko testno bazo.

Preberi korenski `AGENTS.md`. Ukaze izvajaj iz korena repozitorija.

## Postopek

1. **Preglej zahteve in obstoječe teste.** Za uporabniško zgodbo odpri `docs/05-uporabniske-zgodbe.md` ter poveži relevantne kriterije sprejemljivosti s pričakovanim vedenjem. Preberi testirani modul in bližnje teste. Pri regresiji določi vhod, ki napako ponovi.
2. **Izberi mesto testa.** Dopolni obstoječi `*.test.ts` ali ga dodaj ob modulu pod `frontend/src/` ali `backend/src/`. Za frontend pomožne funkcije sledi zgledu `frontend/src/lib/napake.test.ts`, za poslovna pravila pa na primer `backend/src/krog.test.ts`, `backend/src/prestop.test.ts` ali `backend/src/pravila.test.ts`.
3. **Napiši enotski test z Vitestom.** Uvozi testirano funkcijo neposredno iz sosednjega modula. Pripravi majhne tipsko pravilne testne podatke in preveri opazni rezultat funkcije. Za več podobnih primerov po potrebi uporabi lokalno pomožno funkcijo, kot pri sestavi moštva v `pravila.test.ts`.
4. **Uporabi `describe`, `it` in `expect`.** Uvozi jih iz `vitest`. V `describe` poimenuj pravilo, v `it` pa v slovenščini opiši konkretno pričakovano vedenje. Z `expect` preveri vrednost, napako ali izjemo, ki jo za izbrani vhod določa pogodba funkcije.
5. **Pokrij uspeh, meje in neveljavne podatke.** Izberi primere iz kriterijev in domenskih pravil. Pri zaklepu kroga preveri čas pred rokom, točno ob roku in po njem. Pri validaciji izberi tudi neveljaven vhod, ki ga modul dejansko obravnava, na primer negativno število golov.
6. **Preizkusi poslovna pravila brez baze.** Uporabi čiste funkcije iz `backend/src/` in podatke v pomnilniku. Pri časovnih pravilih uporabi fiksne datume, kot v `krog.test.ts`. Enotski testi naj ne odpirajo povezav s PostgreSQL, uporabljajo produkcijskih podatkov ali zahtevajo skrivnosti. Upoštevaj razdelek 7 v `AGENTS.md`, vključno z omejitvami glede `.env`, odvisnosti, migracij in konfiguracije.
7. **Samostojno zaženi ožji in celotni nabor.** Najprej zaženi ciljno datoteko. Pri regresiji, kjer je izvedljivo, potrdi, da primer pred popravkom pade iz pričakovanega razloga. Na koncu izvedi `pnpm test` za oba paketa.
8. **Izvedi lint in preveri pokritost kot v CI.** Zaženi `pnpm lint` in spodnja ukaza s `--coverage` za oba paketa. Preglej nepokrite veje v testiranem vedenju. Pri spremembah aplikacijske kode izvedi tudi `pnpm build` po `AGENTS.md`.
9. **Odpravi napake in poročaj.** Pri neuspehu preveri kriterij, testne podatke in implementacijo. Odpravi napake v obsegu naloge in ponovi preverjanja. Obstoječih testov ne spreminjaj ali izključuj zgolj zato, da preverjanja uspejo. Poročaj, katere primere si pokril, kako so se končali testni zagoni, lint, pokritost in po potrebi gradnja. Za neizveden ukaz navedi razlog.

## Ukazi

| Opravilo | Ukaz |
| --- | --- |
| Posamezna frontend datoteka | `pnpm --filter frontend exec vitest run src/lib/napake.test.ts` |
| Posamezna backend datoteka | `pnpm --filter backend exec vitest run src/krog.test.ts` |
| Celoten frontend | `pnpm --filter frontend test` |
| Celoten backend | `pnpm --filter backend test` |
| Oba paketa | `pnpm test` |
| Lint obeh paketov | `pnpm lint` |
| Pokritost frontenda v CI | `pnpm --filter frontend exec vitest run --coverage` |
| Pokritost backenda v CI | `pnpm --filter backend exec vitest run --coverage` |

Pri ciljnem zagonu zamenjaj pot s tisto znotraj izbranega paketa. Za posamezen primer po potrebi dodaj `-t "del opisa testa"`. Ukaza za pokritost sta iz `.github/workflows/ci-cd.yml`, ki uporablja pokritost V8 za vsak paket posebej.

## Primer

Primer v slogu `backend/src/krog.test.ts` preveri točen trenutek zaklepa s fiksnim časom.

```ts
import { describe, expect, it } from "vitest";
import { jeRokPotekel } from "./krog";

describe("zaklep kroga po roku", () => {
  it("ob roku je sprememba zavrnjena", () => {
    const rok = new Date("2026-11-14T14:00:00Z");
    expect(jeRokPotekel(rok, new Date("2026-11-14T14:00:00Z"))).toBe(true);
  });
});
```

## Zaključni kontrolni seznam

- [ ] Testi so ob pripadajočih modulih, opisi so v slovenščini in trditve izhajajo iz pričakovanega vedenja.
- [ ] Pokriti so uspešni, robni in neveljavni primeri, ki veljajo za spremembo.
- [ ] Poslovna pravila so preverjena brez podatkovne baze in skrivnosti.
- [ ] Izvedena so ciljna in celotna preverjanja, lint, pokritost ter gradnja, kjer je zahtevana.
- [ ] Napake v obsegu naloge so odpravljene in poročilo navaja izide ter morebitne ovire.
