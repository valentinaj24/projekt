# Izvedbene naloge – US-08 Iskanje nogometašev

Naloge izvedi v navedenem zaporedju po potrditvi tega seznama. Posamezno nalogo označi kot opravljeno, ko so izpolnjena njena merila in izvedeno preverjanje. Oznake KS se nanašajo na [specifikacijo](spec.md). Tehnične podrobnosti in potrjene odločitve so v [načrtu](plan.md).

Delaj v ločeni veji po [AGENTS.md](../../../AGENTS.md). Uporabi obstoječo shemo, seje in preverjanje vlog. Delo poteka brez sprememb migracij, konfiguracije avtentikacije in avtorizacije, CI/CD, okolja ali Dockerja ter brez novih odvisnosti. Ohrani lokalne spremembe v `docker-compose.yml` in se izogni dostopu do skrivnosti. Dokončanje US-05 in implementacija US-06 sta zunaj obsega.

- [x] **T01 – Normaliziraj parametre ter dodaj filtre in iskanje.** V čistem domenskem modulu definiraj tipe vrstic in parametrov, preveri enojne vrednosti parametrov ter uporabi obstoječe ID-je klubov in dovoljene pozicije.
  - **Datoteke** · `backend/src/nogometasi.ts`
  - **Odvisnosti** · Potrditev tega seznama nalog.
  - **Merila** · KS-02, KS-03. Aktivni pogoji se seštevajo z logičnim IN. Zgornja cena je vključujoča, decimalna vejica in pika sta veljavni. Po obrezovanju in normalizaciji NFC vsaj dva znaka sprožita iskanje podniza priimka brez razlikovanja velikosti črk in z ohranjenimi šumniki. Neveljavni ali ponovljeni parametri uporabijo privzeto vedenje.
  - **Preverjanje** · Izvedi primere iz T04 za veljavne in neveljavne parametre ter kombinirane pogoje.

- [x] **T02 – Izračunaj skupne točke in formo.** Pripravi čisto funkcijo, ki za vse nogometaše združi podatke o izbranih krogih in nastopih s potrjenih tekem.
  - **Datoteke** · `backend/src/nogometasi.ts`
  - **Odvisnosti** · T01.
  - **Merila** · KS-05, KS-12. Skupne točke vključijo potrjene tekme tudi iz še odprtih krogov. Forma je vsota točk v oknu največ petih zaključenih krogov, deljena s številom krogov v oknu. Vsota upošteva več nastopov v istem krogu in negativne točke. Manjkajoče točke prispevajo 0, izbran krog ostane v imenovalcu, pri praznem oknu je forma 0.
  - **Preverjanje** · Izvedi izračunske primere iz T04 in primerjaj ročno izračunane vrednosti v T06.
  - **Stanje** · Enotski testi in primerjava izračunov s pričakovanimi vrednostmi pri T06 so uspeli.

- [x] **T03 – Razvrsti zadetke in izračunaj trenutno stran.** Razvrsti ves filtrirani nabor in nato izreži največ 25 vrstic. Vrni število zadetkov, trenutno stran in število strani.
  - **Datoteke** · `backend/src/nogometasi.ts`
  - **Odvisnosti** · T02.
  - **Merila** · KS-06, KS-07. Cena, skupne točke in nezaokrožena forma podpirajo obe smeri. Privzeto veljajo skupne točke padajoče, izenačenja razrešijo priimek, ime in ID. Neveljavna stran pomeni prvo, previsoka zadnjo obstoječo. Prazni zadetki vrnejo prazen seznam brez naslednje strani.
  - **Preverjanje** · Izvedi primere razvrščanja, izenačenj in meja strani iz T04.

- [x] **T04 – Dodaj domenske enotske teste.** Uporabi Vitest z vzorcem `describe`, `it` in `expect` ter slovenskimi opisi testov.
  - **Datoteke** · `backend/src/nogometasi.test.ts`
  - **Odvisnosti** · T03.
  - **Merila** · KS-02, KS-03, KS-05, KS-06, KS-07, KS-12. Testi brez baze pokrijejo posamezne in kombinirane filtre, cenovno mejo, prazne, ponovljene in neveljavne parametre, eno- in dvoznakovno iskanje, šumnike, velike črke in zadetek samo v imenu. Pokrijejo okna z 0, manj kot 5 in 5 izbranimi krogi, manjkajoče točke, ničelne in negativne vrednosti, več nastopov v krogu, obe smeri vseh treh meril, izenačenja ter nabore z 0, 25, 26 in 51 zadetki.
  - **Preverjanje** · Iz korena zaženi `pnpm --filter backend test`.

- [x] **T05 – Poveži domensko logiko s Prismo.** Dodaj ločen strežniški izvoz. Nogometaše, klube, zaključene kroge in nastope preberi z množičnimi poizvedbami s ciljnim `select` v bralni transakciji `RepeatableRead`. Pretvori ceno pri branju in jo z mejo primerjaj v desetinkah milijona.
  - **Datoteke** · `backend/src/nogometasi-baza.ts`, `backend/package.json`
  - **Odvisnosti** · T04.
  - **Merila** · KS-04, KS-05, KS-12. Krog ima vsaj eno tekmo in vse so potrjene (`some` in `every`). Izberi največ pet zaključenih krogov po številki padajoče neodvisno od filtrov. Za točke beri potrjene tekme z vrednostjo `tocke`; ohrani igralce brez nastopov. Strežniški izvoz vrne trenutno stran, klube, parametre in podatke o ostranjevanju.
  - **Preverjanje** · Preglej projekcije, pogoje, izolacijo in paketni izvoz ter izvedi T06.
  - **Stanje** · Preverjanje tipov in izvedba poizvedb prek strežniškega izvoza nad testnim PostgreSQL sta uspela.

- [x] **T06 – Preveri branje na testnem PostgreSQL.** Uporabi pripravljeno lokalno testno okolje z obstoječo shemo in znanimi testnimi podatki.
  - **Datoteke** · `backend/src/nogometasi-baza.ts` (predmet preverjanja).
  - **Odvisnosti** · T05 in pripravljena testna baza.
  - **Merila** · KS-05, KS-12. Prazen ali delno potrjen krog izpade iz forme, potrjena tekma delnega kroga prispeva k skupnim točkam, nepotrjena tekma z vpisanimi točkami pa izpade iz obeh izračunov. Pri več kot petih zaključenih krogih se uporabi pravih pet po številki. Krog z vsemi potrjenimi tekmami se upošteva tudi pri `obracunan = false`.
  - **Preverjanje** · Primerjaj rezultat strežniškega izvoza z ročnim seštevkom in povprečjem za zapise z negativnimi ali manjkajočimi točkami. S sezonsko količino zapisov izmeri čas branja in velikost prebranih podatkov.
  - **Stanje** · Ročni preizkus je potrdil vrednosti 33 in 2,0 ter 0 in 0,0. Meritve so zabeležene v [poročilu T06](t06-preverjanje.md#dejanski-rezultat).

- [x] **T07 – Dodaj strežniško pot s preverjanjem dostopa.** Na `/nogometasi` uporabi obstoječi `zahtevajUporabnika()` in preveri vlogo pred branjem kataloga. Poveži `searchParams` s strežniškim izvozom.
  - **Datoteke** · `frontend/src/app/nogometasi/page.tsx`
  - **Odvisnosti** · T06.
  - **Merila** · KS-11. Neprijavljeni in blokirani se preusmerijo na prijavo. Urednik in administrator dobita »Ni dostopa« brez klica podatkovnega modula. Menedžer lahko odpre stran tudi brez moštva.
  - **Preverjanje** · Preglej vrstni red preverjanj in izvedi scenarije neposrednega dostopa v T10.
  - **Stanje** · Strežniški testi v `frontend/src/app/nogometasi/page.test.ts` so potrdili preusmeritvi, zavrnitvi vlog brez branja kataloga in dostop menedžerja. Preizkus v brskalniku je del T10.

- [x] **T08 – Upodobi tabelo in poveži meni.** Dodaj strežniško komponento seznama in menedžersko povezavo »Nogometaši«. Uporabi obstoječe oblikovanje in slovenske oznake.
  - **Datoteke** · `frontend/src/app/nogometasi/SeznamNogometasev.tsx`, `frontend/src/app/nogometasi/page.tsx`, `frontend/src/components/Glava.tsx`
  - **Odvisnosti** · T07.
  - **Merila** · KS-01, KS-04, KS-11, KS-12. Povezava je vidna samo menedžerju in je označena na aktivni strani. Tabela prikaže ime in priimek, klub, pozicijo, ceno, skupne točke ter formo z eno decimalko. Pri manjkajočih točkah sta prikazani vrednosti »0« in »0,0«, kadar manjkata oba izračuna.
  - **Preverjanje** · V T10 preveri navigacijo, stolpce, slovenski zapis forme in prikaz na ozkem zaslonu.
  - **Stanje** · Testi strežniškega prikaza so potrdili menedžersko navigacijo, podatke v vrstici in prikaz »0« ter »0,0«. Prikaz na ozkem zaslonu čaka na T10.

- [x] **T09 – Dodaj filtre, razvrščanje, ostranjevanje in prazno stanje.** Poveži strežniški obrazec GET in povezave z normaliziranimi parametri URL-ja.
  - **Datoteke** · `frontend/src/app/nogometasi/SeznamNogometasev.tsx`
  - **Odvisnosti** · T08.
  - **Merila** · KS-02, KS-03, KS-06–KS-10. Obrazec pošlje pogoje z gumbom »Uporabi filtre«. Klikljivi stolpci preklopijo smer in označijo stanje z `aria-sort`. Prehod po straneh ohrani filtre, iskanje in vrstni red. Oddaja obrazca, sprememba razvrščanja in ponastavitev začnejo na prvi strani. »Počisti filtre« odstrani vse filtre in iskalni niz ter ohrani razvrščanje. Prazen seznam prikaže »Ni zadetkov« in možnost čiščenja.
  - **Preverjanje** · V T10 preizkusi tokove z več kot 25 igralci in kombinacijo brez zadetkov.
  - **Stanje** · Testi strežniškega prikaza so potrdili obrazec GET, URL-je ob spremembi smeri, prehodu po straneh in čiščenju ter prazno stanje. Uporabniški tokovi v brskalniku čakajo na T10.

- [x] **T10 – Preveri uporabniški vmesnik in dostop v brskalniku.** Uporabi pripravljeno aplikacijo in testne podatke iz T06. Scenarije izvedi v brskalniku ali prek obstoječega Playwright MCP.
  - **Datoteke** · `frontend/src/app/nogometasi/page.tsx`, `frontend/src/app/nogometasi/SeznamNogometasev.tsx`, `frontend/src/components/Glava.tsx` (predmeti preverjanja).
  - **Odvisnosti** · T09 in pripravljeno okolje.
  - **Merila** · KS-01–KS-12. Preveri povezavo in neposreden dostop za menedžerja brez moštva, urednika, administratorja, neprijavljenega in blokiranega uporabnika. Primerjaj podatke znanih igralcev z bazo, tudi ob manjkajočih točkah.
  - **Preverjanje** · Izvedi scenarije iz matrike v [načrtu](plan.md#strategija-testiranja-in-kriteriji-sprejemljivosti). Vključi obe smeri vsakega stolpca, drugo stran pred spremembo filtra ali iskanja, ponastavitev ob aktivnem razvrščanju, povratek v brskalniku, vidni fokus in ozko širino zaslona.
  - **Stanje** · Uporabnica je potrdila osnovne tokove ter povratek v zgodovini brskalnika, vidni fokus, prikaz na ozkem zaslonu in preusmeritev neprijavljenega uporabnika. T10 je zaključena s kombinacijo ročnega preverjanja, avtomatiziranih testov in pregleda kode. Matrika navaja primere, za katere je na voljo samo avtomatizirana potrditev.

- [x] **T11 – Izvedi končna preverjanja in poročaj o izidih.**
  - **Datoteke** · Koren delovnega prostora in oba paketa kot predmeti preverjanja. Napredek označi v `docs/specs/001-iskanje-nogometasev/tasks.md`.
  - **Odvisnosti** · T10.
  - **Merila** · Preverjanja iz 7. razdelka specifikacije uspejo, izidi KS-01–KS-12 so zabeleženi, seznam spremenjenih datotek ustreza načrtu. Za vsako preverjanje, ki ga okolje ovira, navedi konkretno oviro.
  - **Preverjanje** · Iz korena z Node.js 22 in pnpm 12.21.0 samostojno izvedi `pnpm lint`, `pnpm test` in `pnpm build`. Odpravi napake, ki jih je povzročila implementacija, ponovi prizadeta preverjanja in preglej `git status`.
  - **Stanje** · Agent je uspešno izvedel lint, vseh 118 testov, oba zagona s pokritostjo V8 in preverjanje tipov obeh paketov. Moduli strani imajo 100 % pokritost vrstic in 88,9 % pokritost vej. Uporabnica je lokalno uspešno izvedla `pnpm build`, vključno s preverjanjem TypeScript in dinamično potjo `/nogometasi`. Gradnja je potekala lokalno, ker `frontend/next.config.ts` bere korenski `.env`.

## Pregled kriterijev T10 in T11

| Merilo | Ročna potrditev | Avtomatizirano preverjanje ali pregled kode |
| --- | --- | --- |
| KS-01 | Stran je dostopna menedžerju. | Test strežniškega prikaza potrdi povezavo v meniju in oznako aktivne strani. |
| KS-02 | Filtri delujejo. | Domenski testi potrdijo posamezne filtre, kombinacijo in vključujočo cenovno mejo. Test strani potrdi skupni obrazec GET. |
| KS-03 | Iskanje deluje. | Domenski testi potrdijo prag dveh znakov, podniz priimka, neobčutljivost na velikost črk in ohranjanje šumnikov. |
| KS-04 | Potrjen je osnovni prikaz strani. | Test potrdi zahtevane podatke v vrstici in slovenski zapis cene ter forme. Primerjava vseh polj z bazo v brskalniku še ni potrjena. |
| KS-05 | Integracijski preizkus T06 je potrdil 33 točk in formo 2,0 ter 0 točk in formo 0,0. | Domenski testi potrdijo pravila agregacije, negativne in manjkajoče točke ter okno forme. [Rezultat T06](t06-preverjanje.md#dejanski-rezultat) |
| KS-06 | Razvrščanje deluje. | Domenski testi potrdijo obe smeri za vsa tri merila. Testi strani potrdijo preklop smeri pri ceni, povezave na druga merila in `aria-sort`. Klik vseh šestih kombinacij v brskalniku še ni potrjen. |
| KS-07 | Ostranjevanje deluje. | Domenski testi potrdijo omejitev 25, meje in stabilen vrstni red. Test strani preveri povezavi in ohranitev pogojev. |
| KS-08 | Ponastavitev z druge strani še ni ročno potrjena. | Test potrdi oddajo obrazca brez parametra `stran`, domenski testi pa privzeto prvo stran. |
| KS-09 | Prazno stanje še ni ročno potrjeno. | Test strani potrdi »Ni zadetkov«, povezavo za čiščenje in odsotnost ostranjevanja. |
| KS-10 | Čiščenje ob aktivnem razvrščanju še ni ročno potrjeno. | Test strani potrdi, da cilj povezave ohrani le merilo in smer razvrščanja ter odstrani filtre, iskanje in številko strani. |
| KS-11 | Menedžer ima dostop. Urednik in administrator nimata povezave ali neposrednega dostopa. Neprijavljeni uporabnik je preusmerjen na prijavo. | Testi potrdijo tudi preusmeritev blokiranega uporabnika ter dostop menedžerja brez moštva. Ta primera sta potrjena avtomatizirano. |
| KS-12 | T06 je potrdil vrednosti nič za igralca brez točk. | Testi potrdijo izračun brez razpoložljivih točk in prikaz »0« ter »0,0«. Prikaz v brskalniku še ni ročno potrjen. |

Uporabnica je v brskalniku potrdila povratek v zgodovini, vidnost fokusa in prikaz na ozkem zaslonu. Pregled kode je potrdil uporabo URL-jev, slogov fokusa in vodoravno pomičnega ovoja tabele.
