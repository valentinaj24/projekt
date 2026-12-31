# 004 – Tehnični načrt E2E in CI/CD

[Specifikacija](spec.md) · [Naloge](tasks.md) · [Arhitektura](../../04-arhitektura-in-tehnoloski-sklad.md) · [Podatkovni model](../../03-podatkovni-model.md)

## Minimalna struktura in izvajanje

- V korenu dodamo `@playwright/test` kot razvojno odvisnost, zaklenemo različico, uvedemo `playwright.config.ts`, skripti `pnpm e2e` in `pnpm e2e:typecheck` ter izločimo izhode iz Gita. Uporabimo Node.js 22, pnpm 12.21.0 in obstoječe TypeScript, tsx, Prisma in Better Auth iz ustreznih paketov. Morebitne dodatne neposredne odvisnosti prej potrdi uporabnik.
- `e2e/tests/` vsebuje po en slovensko poimenovan `*.spec.ts` za vsak E2E-01 do E2E-05. `e2e/pomoc.ts` združuje prijavo, odjavo in ponovljene korake. `e2e/podatki.ts` hrani en skupen katalog imen, cen in sestav brez poverilnic. Pričakovane vsote so neodvisne od računskih funkcij aplikacije.
- `backend/e2e/baza.ts` vsebuje skupno preverjanje cilja, pripravo, branje dokazov in povrnitev. `backend/e2e/prisma.config.ts` kaže na obstoječo shemo in migracije brez dotenv in seeda. `e2e/zagon.mjs` upravlja življenjski cikel in uporablja iste korake lokalno in v CI. Dodamo ločen tsconfig in kratka slovenska navodila.
- Chromium teče brez grafičnega vmesnika, en worker, brez samodejnih ponovitev, v CI prepoved `only`, jezik sl-SI, časovni pas Europe/Ljubljana. Omejitev testa 60 s, trditve 10 s, opravilo 20 min. Vsak test dobi svež kontekst. Čakamo na končni URL, vidnost in stanje elementov brez časovnih premorov.
- Uporabimo `video: "retain-on-failure"`, lokalne slike samo ob napaki, izklopljene sledi in ločene izhode po scenariju. Lokalno izpišemo seznam in omogočimo HTML/JSON-poročilo. CI objavi samo predvidene videe. Za dokaz uspeha uporabimo vmesnik, dodatno omejeno branje baze le za skrite podatke.

## Izoliran zagon

1. Lokalno za vsak zagon ustvarimo lasten začasni Docker vsebnik `postgres:17` brez trajnega nosilca, brez Compose, z vezavo na `127.0.0.1:55432`. V CI uporabimo nov service container PostgreSQL 17 na lokalnih vratih 5432. Preverimo pripravljenost, ID vsebnika, sliko in preslikavo vrat. Zasedena vrata ali obstoječ strežnik pomenijo prekinitev. Za identiteto strežnika primerjamo `system_identifier` iz `pg_control_system()` prek neposrednega `docker exec` v točno tem vsebniku in prek načrtovane povezave s preverjevalno vlogo. Preverimo tudi različico 17, notranji naslov in vrata. Brez potrditve identitete ne nadaljujemo.
2. V čistem začasnem imeniku uporabimo le dovoljene projektne datoteke iz izvora brez datotek `.env*`, ključev in razvojnih nastavitev. Tudi nadrejeni imenik Next.js mora biti čist, ker `frontend/next.config.ts` nalaga `../.env`. V CI uporabimo svež checkout in čist razširjen standalone artefakt. Preverimo imena v arhivu in ciljne poti pred razširitvijo. Ob nedovoljenih datotekah prekinemo brez branja vsebin. Lokalno gradimo v izolirani kopiji. Obstoječega razvojnega strežnika ne uporabimo.
3. Zaganjalnik sestavi okolje podprocesov iz dovoljenega nabora brez podedovanih povezav, nastavitev PG, dotenv ali prednalagalnikov. Zahteva `E2E_MODE=true`, enolični `E2E_RUN_ID` in namenski `E2E_DATABASE_URL`, sestavljen za nov vsebnik. Zavrne druge protokole kot PostgreSQL, gostitelje razen 127.0.0.1, nepričakovana vrata, uporabnike, poti razen `/prvihxi_e2e`, parametre in fragmente. Nikoli ne uporabi rezervnega URL-ja. Pred preverjanjem se dinamično ne uvozi noben modul, ki inicializira povezavo aplikacije.
4. Prek dejanske povezave izvedemo bralni `SELECT current_database(), current_schema(), current_user, inet_server_addr(), inet_server_port()`. Zahtevamo `prvihxi_e2e`, `public`, pričakovano vlogo in ujemanje z vsebnikom. Preverimo zgodovino `_prisma_migrations`, tabele in čakajoči SQL glede na pregledan nabor šestih migracij do `20261206181000_opomba_statusa_nogometasa`. Sveža baza mora biti prazna. Ob odstopanju ustavimo brez resetiranja ali samodejnega označevanja migracij.
5. Iz korena po namestitvi z `pnpm install --frozen-lockfile` uporabimo `pnpm --filter backend exec prisma generate --config e2e/prisma.config.ts` in po potrditvi cilja `pnpm --filter backend exec prisma migrate deploy --config e2e/prisma.config.ts`. Ločena konfiguracija obide privzeto `backend/prisma.config.ts`, ki nalaga `../.env`. Preverimo vseh šest uspešnih migracij, stolpec `opombaStatusa` in prazne domenske tabele.
6. Samo preverjeni URL posredujemo kot `DATABASE_URL` pripravi in strežniku. Pred vsakim zapisovalnim korakom znova preverimo identiteto in stanje faze, tudi prek odjemalca `backend/db` v enakem izoliranem okolju kot strežnik. Zaganjalnik zadrži nadzor nad vsebnikom in nespremenljivim okoljem do konca. Pred testi preverimo v aplikaciji vidne enolične podatke zagona. Začasne poverilnice in `BETTER_AUTH_SECRET` ustvarimo za posamezen zagon, zakrijemo v dnevnikih in ne shranimo v artefakte.
7. `BETTER_AUTH_URL` in Playwright `baseURL` sta `http://127.0.0.1:3100`. Nastavimo `HOSTNAME=127.0.0.1`, `PORT=3100` in `TZ=UTC`. Zaženemo `node runtime/frontend/server.js` iz preverjenega artefakta s statičnimi datotekami. Potrdimo, da proces ostaja živ in njegova pot `/prijava` vrne pričakovani obrazec. Če artefakt ni prenosljiv, diagnosticiramo razlog in preverimo čisto samostojno gradnjo v E2E-opravilu.
8. Ob zaključku ali delnem neuspehu ustavimo aplikacijo, znova preverimo cilj, povrnemo označene zapise v obratnem vrstnem redu odvisnosti in preverimo začetno stanje. Za povrnitev uporabimo evidenco ID-jev in vnaprej znanih enoličnih e-pošt tudi ob prekinitvi registracije. Ob nejasnem izidu najprej beremo. Ob napačnem cilju zapis odpade. Lokalno sprostimo le lasten začasni vsebnik po ID-ju, v CI ga sprosti izvajalnik. Diagnostika vsebuje fazo, vrsto in kodo napake. Brez brisanja baze, množičnega čiščenja ali dostopa do Neon.

## Skupni podatki in neodvisnost

Vsak čist zagon vsebuje šest klubov, 36 igralcev, štiri menedžerje za E2E-02 do E2E-05 in urednika za E2E-05. E2E-01 ustvari dodaten račun. Uporabimo naslov oblike `<namen>-<runId>@example.test` in začasno geslo z vsaj 12 znaki. Predpripravljene račune ustvari strežniški Better Auth. Po preverjanju ID-ja, e-pošte in začetne vloge spremenimo samo vlogo novega testnega urednika pred prvo prijavo. Ne prenašamo sej med testi.

Preverimo obstoječe stanje, označimo zapise in shranimo neobčutljive posnetke pred spremembami. Domenske podatke pripravimo v transakciji. Ustvarimo neobračunani krog 1 s tremi napovedanimi tekmami različnih klubov ob času priprave UTC + 7 dni, nato + 2 in + 4 ure glede na prvo. Z obstoječim pravilom izračunamo rok eno uro pred prvo tekmo in preverimo, da ga `odprtKrog()` izbere. Brez nastopov sta forma in seštevek točk nič.

| Klub E2E | VR | OB | VE | NA |
|---|---:|---:|---:|---:|
| Jantar | 1 | 1 | 1 | 0 |
| Bor | 1 | 1 | 0 | 1 |
| Kamen | 0 | 1 | 1 | 1 |
| Val | 0 | 1 | 2 | 0 |
| Gaj | 0 | 1 | 1 | 1 |
| Skupaj | 2 | 5 | 5 | 3 |

Osnovnih 15 igralcev stane po 6,0 mio. Za E2E-02 je zadnji igralec napadalec, njegova predraga alternativa iz šestega kluba Sokol stane 17,0 mio. Za E2E-04 in E2E-05 pripravimo dve ločeni moštvi brez prestopov in dve postavi po 15 mest v formaciji 4-4-2 z enim kapetanom in rezervnim vratarjem na mestu 12. Samo v E2E-05 nadomestimo enega začetnega igralca Gaja z Žanom Brezarjem iste pozicije in cene. Za E2E-04 je Aleš Jantar na mestu 3, Vid Sokol je zunanji OB za 7,5 mio. Preverimo izračun 10,0 + 6,0 − 7,5 = 8,5.

Za E2E-03 sta zadetka Luka Zoran in Miha Zorec (Jantar, VE, 5,5 in 6,0). Kontrole so Jan Zorman (7,5), Rok Zorič (OB), Tim Zore (Bor) in Nejc Kovač (drug priimek). Vsaka kontrola krši le navedeni pogoj. Preostali katalog ne ustreza celotni kombinaciji.

## Selektorji in dokazi v brskalniku

Uporabimo `getByLabel`, `getByRole` z dostopnim imenom, omejitev na območje ali vrstico in natančna imena. Ne uporabljamo pozicijskih indeksov za identifikacijo igralcev.

| Test | Ključne oznake in posebnosti |
|---|---|
| E2E-01 | Ime, E-pošta, Geslo, gumbi Ustvari račun, Odjava, Prijava in vloga alert. Prijava prek `/` menedžerja usmeri na `/mostvo`, urednika na `/urednik/tekme`. |
| E2E-02 | Ime moštva, Dodaj/Odstrani s polnim imenom, Shrani moštvo, tabela Igralci moštva po pozicijah. Štejemo podatkovne vrstice. |
| E2E-03 | Priimek, Pozicija, Klub, Najvišja cena (mio), Uporabi filtre, Naslednja stran, povezavi Cena in Počisti filtre. Preverimo vrstice v območju Seznam nogometašev. |
| E2E-04 | Območje Kdo odhaja?, priimek in kratica, Išči igralca, Izberi Vid Sokol, Potrdi prestop, Opravljeni prestopi v tem krogu in gumb Vid Sokol, OB. |
| E2E-05 | Ime ali priimek, Išči, Nogometaš, Status, Opomba (neobvezno), Shrani status, vloga status in gumb Poškodovan, opomba. Preverimo besedilo »Poškodba gležnja, predvidoma odsoten dva tedna.« ter povrnemo `na_voljo` in null. |

## CI, komentarji in uvedba

V [ci-cd.yml](../../../.github/workflows/ci-cd.yml) dodamo `e2e` za PR v `main`, z odvisnostjo od `build`. Pogoj po zaključku gradnje naj tudi ob njeni napaki za PR izrecno zavrne preverjanje. Za push opravilo preskočimo. Ohranimo `deploy` z `needs: [lint, build, test]` in njegovim obstoječim pogojem. Uporabimo `contents: read`, checkout brez shranjevanja poverilnic, brez okolja production, in artefakt `prvihxi-build` iz istega zagona. Brskalnik namestimo s `pnpm exec playwright install --with-deps chromium`.

Po skupni pripravi pet stabilno poimenovanih korakov E2E-01 do E2E-05 izvede vsak svojo datoteko z `pnpm exec playwright test <datoteka> --output=test-results/<oznaka>`. Preverimo natanko en pričakovani test na datoteko in zavrnemo preskoke. Pogoj za vsak korak je uspešna priprava in nepreklican zagon tudi po prejšnjem neuspehu. Ne uporabimo `continue-on-error`. Po napaki zberemo `test-results/**/*.webm` v `e2e-videos-<run_id>-<run_attempt>` za 90 dni. Manjkajoči posnetek jasno označimo. Povzetek in povrnitev ne prikrijeta napake.

Ločen `.github/workflows/e2e-pr-comment.yml` se na privzeti veji sproži ob `workflow_run.completed` za »CI/CD Pipeline«. Dovoljenji sta `actions: read` in `pull-requests: write`. Brez checkouta, izvajanja kode PR, prevzemanja predpomnilnika ali odpiranja artefaktov. Prek GitHub API preverimo identiteto izvornega workflowa, dogodek PR, repozitorij, cilj main, odprt PR, izvorni repozitorij in aktualni SHA. Če povezava manjka pri forku, poiščemo enolično ujemanje prek API-ja. Ob dvomu ne pišemo.

Iz metapodatkov opravil in korakov ustreznega poskusa preslikamo le pet znanih oznak v uspešno, neuspešno ali neizvedeno. Naslov artefakta sestavimo iz preverjenega ID-ja istega zagona in poskusa. Komentar vsebuje seštevek, vseh pet vrstic, povezavo do zagona in razpoložljivega videa s hrambo. Ob neuspehu priprave to posebej navedemo. Posodabljamo samo lastni komentar bota z oznako `<!-- prvihxi-e2e-results -->`. Zaporedno pisanje po številki PR in ponovna kontrola najnovejšega zagona ter poskusa tik pred pisanjem preprečita zastarele objave.

Prvi PR preveri teste in artefakte. Komentarja na njem še ne pričakujemo, dokler workflow ni v privzeti veji. Po uvedbi in ločeni odobritvi zaščite veje izvedemo na poskusnem PR-ju začasno napačno trditev v enem od petih testov po prikazu strani, preverimo 4/5, video, komentar in blokado združitve. Odstranimo samo to spremembo, potrdimo 5/5 in posodobitev istega komentarja. Podrobni dokazi so v [nalogah](tasks.md).
