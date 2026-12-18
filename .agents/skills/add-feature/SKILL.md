---
name: add-feature
description: "Uporabi ta skill, ko uporabnik zahteva implementacijo nove funkcionalnosti ali uporabniške zgodbe v projektu PrvihXI, od pregleda kriterijev sprejemljivosti do preverjanja in poročanja."
---

# Dodajanje funkcionalnosti v PrvihXI

Najprej preberi korenski `AGENTS.md`. Spodnje poti in ukazi so relativni na koren repozitorija.

## Postopek

1. **Določi obseg in kriterije sprejemljivosti.** Poišči ustrezno zgodbo v `docs/05-uporabniske-zgodbe.md` ter preberi `docs/02-funkcionalnosti-in-obseg.md`, `docs/04-arhitektura-in-tehnoloski-sklad.md` in relevantne odločitve v `docs/adr/`. Za spremembe vmesnika preveri `docs/06-wireframes.md`, za spremembe podatkov pa `docs/03-podatkovni-model.md`. Vsak kriterij poveži s konkretnim načinom preverjanja.

2. **Poišči podoben obstoječi potek.** Za spremembe podatkov sledi na primer poti od `frontend/src/app/postava/page.tsx` in `UrejanjePostave.tsx` prek `actions.ts` v isti mapi do `backend/src/postava-baza.ts` in pravil v `backend/src/postava.ts`. Preglej tudi pripadajoči `backend/src/postava.test.ts`. Prevzemi ustrezne obstoječe komponente, tipe in pomožne funkcije.

3. **Načrtuj spremembe po slojih.** Določi, katere poti, komponente, poslovna pravila in zapise funkcionalnost potrebuje. Predvidi strežniška preverjanja in testne primere. Če načrt posega v področje, ki zahteva potrditev po razdelku 7 v `AGENTS.md`, pridobi izrecno potrditev pred tem posegom. To vključuje spremembe Prisma sheme, migracij, avtentikacije, avtorizacije, CI/CD ter okoljske in Docker konfiguracije. Pred dodajanjem odvisnosti prav tako pridobi potrditev. Izogni se dostopu do skrivnosti in ohrani lokalne spremembe v `docker-compose.yml`.

4. **Implementiraj poslovno logiko v `backend/src/`.** Pravila in izračune oblikuj tako, da jih je mogoče preizkusiti brez baze. Podatkovne operacije dodaj v strežniške module po vzoru `postava-baza.ts`. Izvoz iz `backend/src/index.ts` ohrani primeren za brskalnik in za dostop do baze uporabi strežniški izvoz paketa.

5. **Implementiraj vmesnik in potrebne Server Actions.** Pot in povezane komponente umesti v `frontend/src/app/`, skupne komponente pa v `frontend/src/components/`. Za strežniške zapise uporabi `actions.ts` ob pripadajoči poti in po uspehu po potrebi pokliči `revalidatePath`. Upoštevaj strogi TypeScript, slovenska domenska imena brez šumnikov v kodi, PascalCase za komponente ter slovenska uporabniška sporočila s šumniki.

6. **Preveri dostop in vhodne podatke.** V zaščitenih strežniških poteh in akcijah uporabi obstoječe funkcije za sejo iz `frontend/src/lib/seja.ts`. Na strežniku preveri zahtevano vlogo, po potrebi tudi lastništvo zapisa, ter obliko prejetih podatkov. Poslovne omejitve uveljavi v backendu, tudi če jih vmesnik preveri že prej.

7. **Dodaj teste ob modulih.** Uporabi Vitest in datoteke `*.test.ts` ob pripadajoči kodi. Sledi vzorcu `describe`, `it` in `expect` s slovenskimi opisi. Pokrij uspešen primer, pomembne meje in zavrnitve, ki izhajajo iz kriterijev.

8. **Samostojno izvedi preverjanja.** Iz korena zaženi `pnpm lint` in `pnpm test`. Pri spremembah aplikacijske kode zaženi še `pnpm build`. Odpravi napake, ki jih povzročijo tvoje spremembe, in ponovi preverjanja. Upoštevaj pravila kakovosti iz `AGENTS.md`, tudi kadar izvedbo ovira lokalno okolje.

9. **Potrdi kriterije in poročaj.** Za vsak kriterij navedi rezultat in kako si ga preveril. Povzemi spremembe ter izide linta, testov in gradnje. Za neizvedeno preverjanje ali neizpolnjen kriterij navedi konkretno oviro.

## Zaključni kontrolni seznam

- [ ] Uporabniška zgodba, kriteriji in relevantni ADR-ji so pregledani.
- [ ] Funkcionalnost sledi obstoječim vzorcem in poslovna pravila so v backendu.
- [ ] Strežniški dostop in vhodni podatki so preverjeni glede na obseg spremembe.
- [ ] Ustrezni testi so ob modulih, varnostne omejitve iz `AGENTS.md` pa so upoštevane.
- [ ] Enotski testi ne zaganjajo seeda. Integracijske zapise omeji na namensko testno bazo. Za seed upoštevaj razdelek 7 v `AGENTS.md`.
- [ ] Izidi linta, testov in gradnje ter stanje kriterijev so navedeni v poročilu.
