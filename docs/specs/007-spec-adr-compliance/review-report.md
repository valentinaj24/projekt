# PR #13 · US-09 – Status nogometaša

**Sklep lokalnega pregleda.** V pregledani implementaciji nisem našel potrjenih odstopanj od treh kriterijev US-09 ali relevantnih sprejetih ADR-jev. Urednik lahko shrani status in opombo. Oznaki v katalogu in na igrišču uporabljata isto komponento, povzetek postave pa izloči klop. Celotnega delovanja v brskalniku iz razpoložljivih dokazov ni mogoče potrditi.

## Obseg in izvor zahtev

- [Združitev PR #13](https://github.com/valentinaj24/projekt/pull/13) iz `feature/us09-player-status` je v zgodovini lokalnega `main`. Prvi starš je `081a6df86cf28780fea320b0bff42d0ddcb0610e`, združitev pa `d3d534ed7585fd47a42567168842baf1eed96b88`.
- Lokalni skill `spec-adr-compliance` je vodil statični pregled. Razlika med tema revizijama obsega 37 datotek (22 novih in 15 spremenjenih, brez izbrisov in preimenovanj). Vrstice kode spodaj veljajo za združitev. Pregled se osredotoča na tok US-09, migracijo, teste in arhitekturne odločitve.
- Na osnovi sta že veljala `docs/05-uporabniske-zgodbe.md:155–165` in `docs/02-funkcionalnosti-in-obseg.md:61`. Specifikacija 001 je že urejala iskanje v katalogu. PR je sam dodal [specifikacijo 002](../002-status-nogometasa/spec.md). Njena merila KS-01 do KS-10 so dodatna podlaga za pregled.

## Dokazi za kriterije

| Zahteva | Dokaz ob združitvi |
| --- | --- |
| US-09, vrstica 163 · izbira in opomba, KS-01–03 in KS-09 | `backend/src/nogometasi-baza.ts:12–49` išče, preveri vnos, shrani oba podatka in obravnava manjkajočega igralca. `backend/src/status-nogometasa.ts:1–37` omeji izbiro na tri statuse, zavrne več kot 100 znakov in ob vrnitvi na `na_voljo` počisti opombo. `backend/src/status-nogometasa.test.ts:29–37` preveri mejo 100/101 tudi za znake zunaj osnovne ravnine Unicode. `frontend/src/app/urednik/nogometasi/UrejanjeStatusaNogometasa.tsx:94` prikaže potrditev. |
| FZ-01, KS-04 · dostop | `frontend/src/app/urednik/nogometasi/page.tsx:14` omeji branje za urejanje. `frontend/src/app/urednik/nogometasi/actions.ts:7–32` pred zapisom zahteva sejo, vlogo urednika in pravilen vhod, po uspehu pa osveži tri poti. |
| US-09, vrstica 164 · katalog in igrišče, KS-05, KS-06, KS-09 | `frontend/src/app/nogometasi/SeznamNogometasev.tsx:107–112` in `frontend/src/components/IgriscePostave.tsx:111–129` vključita skupno oznako. `frontend/src/components/OznakaStatusaNogometasa.tsx:6–9,31–62` razlikuje poškodbo in kazen, skrije oznako ob razpoložljivosti in predvidi prikaz opombe z miško, fokusom ali klikom. |
| US-09, vrstica 165 · opozorilo, KS-07–09 | `backend/src/postava.ts:25–30` izbere opozorilne statuse začetnih igralcev. `frontend/src/app/postava/UrejanjePostave.tsx:31–36,98–105` upošteva sveže statuse tudi pri zaklepu in izpiše vsa imena. `frontend/src/app/postava/UrejanjePostave.test.ts:47–55` pokriva odstranitev opozorila in ohranitev oznake na klopi. |
| FZ-02 in specifikacija 001 · obstoječi katalog | `backend/src/nogometasi.ts:16–17` razširi tip, `backend/src/nogometasi-baza.ts:55` pa izbor podatkov. V popravku ni spremembe pravil iskanja, filtrov, razvrščanja ali ostranjevanja. |

## Arhitekturne odločitve

Na osnovnem SHA sem upošteval `docs/04-arhitektura-in-tehnoloski-sklad.md:14,29,37,42` in odločitve v `docs/adr/`.

- **ADR 0001, 0002 in 0003.** Next.js Server Action v `frontend/src/app/urednik/nogometasi/actions.ts:1–26` preveri uporabnika in vhod ter kliče backend. Pravila statusa in začetne postave ostanejo v zgoraj navedenih modulih backenda.
- **ADR 0005 in 0006.** `backend/prisma/schema.prisma:117` in `backend/prisma/migrations/20261206181000_opomba_statusa_nogometasa/migration.sql:1` dodata neobvezni stolpec VARCHAR(100). Zapis uporablja Prisma update v `backend/src/nogometasi-baza.ts:36–42`.
- **ADR 0007.** Akcija uporabi obstoječi `frontend/src/lib/seja.ts:7–8`, ki prebere sejo Better Auth. PR ne spreminja shranjevanja sej. ADR 0004 in 0008 urejata časovna opravila in lokalne storitve, v katere ta funkcija ne posega.

## Meje dokazov

**Ni mogoče presoditi** celotnega vedenja opomb z miško, tipkovnico in dotikom, prikaza na ozkem zaslonu ter ponovitve zaklenjenega toka v brskalniku. [Zapis US-09, vrstice 163–165](../002-status-nogometasa/tasks.md#L163-L165) dokumentira omejitve. Za potrditev ponovi scenarije B05 in B09 ter prikaz po zaklepu iz [brskalniškega načrta](../002-status-nogometasa/us09-11-preverjanje-v-brskalniku.md).

Za KS-10 [zgodovinski zapis](../002-status-nogometasa/tasks.md#L168-L174) navaja uspešen lint, 188 običajnih testov in uporabničino potrditev gradnje. Pri tem statičnem pregledu teh preverjanj na SHA združitve nisem ponovil. Vrzel v dokazih ni potrjena napaka, zato ne predlagam popravka kode.
