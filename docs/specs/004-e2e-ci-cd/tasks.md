# 004 – Izvedbene naloge

[Specifikacija](spec.md) · [Tehnični načrt](plan.md)

Dokumenti so potrjeni. Prva faza T01–T04 je zaključena. T05–T13 so zaključene. T14–T17 čakajo na preverjanje v GitHub Actions. Ob zaključku vsake faze skupaj pregledamo dokaze. Pred spremembami CI/CD in nastavitev repozitorija uporabnica potrdi obseg posegov.

## Faza 1 – Orodja in varnost (K01, K02)

- [x] **T01** Uskladi Node.js 22, pnpm 12.21.0, Playwright, zaklepno datoteko, tipizacijo in prezrte izhode. Preveri zagon Chromiuma in ohranitev korenskega ukaza za tri pakete.
- [x] **T02** Pripravi izolirano delovno okolje in lokalni začasni PostgreSQL 17. Dokaži ločen ID vsebnika, vezavo na loopback in zavrnitev zasedenih vrat. Z izmišljenimi nastavitvami preveri, da podedovani URL ne doseže podprocesov.
- [x] **T03** Implementiraj skupno zaščito cilja. S testi brez baze preveri zavrnitev manjkajočega načina E2E, napačne poti, gostitelja, vrat, parametrov, vloge, sheme, identitete in stanja. Dokaži nič zapisov pri zavrnitvi. Dokaz v `backend/e2e/baza.test.ts` zahteva nič klicev zapisovalne funkcije ob zavrnitvi. Uspelo je 21/21 primerov brez povezave z bazo.
- [x] **T04** Pripravi ločeno konfiguracijo Prisma. Preglej zgodovino in čakajoči SQL ter v preverjenem svežem vsebniku uporabi obstoječe migracije. Potrdi šest uspešnih vnosov, stolpec opombe in prazne domenske tabele.

### Dokazi prve faze

- **T01 – lokalno preverjanje uporabnice.** Uspeli so `pnpm install`, `pnpm install --frozen-lockfile`, `pnpm exec playwright install chromium` in `pnpm e2e:typecheck`. Nameščen je @playwright/test 1.66.1. Chromium 161.0.8219.4 se je zagnal.
- **T01 – preverjanje agenta.** Node.js 22.20.0 in pnpm 12.21.0. Po namestitvi so uspeli `pnpm e2e:typecheck`, `pnpm lint` in `pnpm test`. Uspelo je 195 testov backenda, 108 frontenda in 16 MCP. En pogojni integracijski test backenda je bil preskočen. Zaklepna datoteka dodaja tri pakete Playwright 1.66.1. Spremenjene reference Next.js 16.4.5 in Better Auth 1.7.18 vključujejo novo izbirno odvisnost Next.js brez spremembe obstoječih različic.
- **T02 – lokalno preverjanje uporabnice.** `pnpm e2e preveri` je potrdil identiteto začasnega PostgreSQL 17, vezavo 127.0.0.1 na vratih 55432, bazo `prvihxi_e2e`, shemo `public` in prazno začetno stanje.
- **T02 – preverjanje agenta.** Pri načinih generiraj, preveri in migracije je zaganjalnik z nadomestnim diagnostičnim podprocesom uporabil tri različne prazne imenike zunaj projekta in jih sprostil. Nobeden ni prejel sintetičnih DATABASE_URL, E2E_DATABASE_URL, PGHOST, PGDATABASE, PGSERVICE, BETTER_AUTH_URL, DOTENV_CONFIG_PATH, NODE_OPTIONS ali E2E_RUN_ID. Simulirana napaka pri zagonu Dockerja zaradi zasedenih vrat je vrnila kodo 1 in sprožila odstranitev lastnega vsebnika pred povezavo z bazo.
- **T02 – dopolnitev izolacije.** Zaganjalnik pred Dockerjem preizkusi vezavo vrat. V začasno kopijo prenese tri datoteke E2E, shemo, zaklep migracij, šest datotek SQL in potrebne dele nameščenih odvisnosti. Odjemalec se generira na novo v začasni kopiji pri vsakem zagonu. Po koncu se kopija odstrani. Izolacija delovne kopije ne predstavlja omejitve dostopa do datotečnega sistema na ravni OS.
- **T02 – dodatna preverjanja agenta.** Uspelo je 6/6 testov izolacije, vključno z zavrnitvijo povezav, čiščenjem po napaki in preizkusom TCP. Pri ločenem preizkusu z dejanskim poslušalcem na 127.0.0.1:55432 je ukaz `node e2e/zagon.mjs preveri` vrnil EADDRINUSE in kodo 1 pred pripravo kopije ali Dockerjem. Poslušalec je ostal aktiven brez čakajočih povezav. Uspeli so izolirano generiranje Prisma Clienta 7.10.1, `pnpm e2e:typecheck`, `pnpm lint`, `pnpm test` (201 backend, 108 frontend, 16 MCP, en preskočen integracijski test) ter `git diff --check`.
- **T02 – zaključna lokalna potrditev uporabnice.** `pnpm e2e generiraj` je vrnil kodo 0 (Prisma Client 7.10.1). `pnpm e2e preveri` je v novi kopiji z Dockerjem potrdil PostgreSQL 17, `prvihxi_e2e`, `public`, prazno stanje in nabor šestih migracij. Začasni imeniki in vsebniki so bili odstranjeni, vrata 55432 sproščena. Ob zasedenih vratih je PowerShell potrdil EADDRINUSE in kodo 1, aktiven poslušalec brez povezav ter izpis »USPEH: zasedena vrata so bila varno zavrnjena.«
- **T04 – lokalno preverjanje uporabnice.** Po statičnem pregledu šestih migracij in uspešnem agentovem preverjanju konfiguracije Prisma je `pnpm e2e generiraj` ustvaril Prisma Client 7.10.1. Po ročni potrditvi ID-ja vsebnika je `pnpm e2e migracije` vrnil »Potrjenih šest migracij, opomba statusa in 13 praznih tabel.«

## Faza 2 – Priprava in povrnitev (K02)

- [x] **T05** Pripravi skupni katalog in račune. Preveri 6 klubov, 36 igralcev, 4 menedžerje, 1 urednika, 2 veljavni moštvi, 30 mest postav, 0 prestopov, 3 tekme in pravilen prihodnji rok.
  - **T05 – implementacija brez zapisov.** Skupni katalog je v `backend/e2e/podatki.ts`, priprava v `backend/e2e/priprava.ts`. Način `pnpm e2e podatki` zahteva dve ločeni potrditvi za isti vsebnik. Samo ID dovoli migracije, šele `PODATKI <ID>` dovoli registracije in domenske zapise. Prazen vnos prekine nadaljevanje.
  - **Dokazi agenta.** Uspelo je 23 ciljnih testov kataloga in simulirane priprave ter dodatni test izolacije. Uspeli so `pnpm e2e:typecheck`, `pnpm lint`, `pnpm test` (225 backend, 108 frontend, 16 MCP, en preskočen integracijski test) in `git diff --check`. V izolirani kopiji sta se z vgrajenim nalagalnikom TypeScript v Node.js naložila Better Auth in priprava. Običajni tsx v peskovniku odpove pri os.userInfo().
  - **T05 – lokalna potrditev uporabnice.** Preverjanje tipov, 23/23 ciljnih in 51/51 pomožnih testov je uspelo. Po izoliranem generiranju odjemalca in potrditvi identitete PostgreSQL 17 sta bili potrditvi ločeni. Šestim migracijam, potrditvi stolpca opombaStatusa in 13 praznih tabel je sledilo pet registracij Better Auth. Rezultat je bil 6 klubov, 36 igralcev, 1 krog, 3 tekme, 2 moštvi, 30 članstev, 30 mest postav, 0 prestopov, 0 nastopov, 0 potrditev, 4 menedžerji in 1 urednik. Rok tega zagona je bil `2027-01-04T20:14:18.547Z`. Izhodna koda 0, vsebnik in imenik odstranjena, vrata 55432 sproščena.
- [x] **T06** Poveži aplikacijo z isto preverjeno bazo. Dokaži ujemanje cilja prek odjemalca aplikacije, izvor na vratih 3100, odziv prijavnega obrazca in vidnost podatkov zagona.
  - **T06 – izvedba.** `pnpm e2e gradnja` preveri lokalno produkcijsko gradnjo v začasni kopiji brez baze. `pnpm e2e aplikacija` preveri še vrata 3100 in 55432, pripravi kopijo ter po obeh ročnih potrditvah iz T05 pred zagonom znova preveri strežnik PostgreSQL. Lokalno uporablja Next.js build z webpackom in Next.js start. Uporaba standalone artefakta v CI ostane del T14.
  - **Dokaz povezave.** Preverjanje `http://127.0.0.1:3100/prijava` zahteva odgovor HTTP 200 brez preusmerjanja, polji obrazca in oznako trenutnega procesa. Samo izolirana predloga po preverjanju izvora Better Auth, identitete baze prek `backend/db` in ID-ja kluba E2E Jantar vrne to oznako. Časovna meja je 60 sekund. Po preizkusu se strežnik ustavi. Poverilnice ostanejo v pomnilniku, za bodočega delavca je pripravljeno posredovanje posameznega računa po IPC.
  - **Dokazi agenta.** Izolirana gradnja Next.js 16.4.5 je uspela. Ob dejansko zasedenih vratih 3100 je zaganjalnik vrnil EADDRINUSE in kodo 1 brez povezave s poslušalcem. Uspešnih je 10 novih testov T06 s simuliranimi odgovori HTTP, preverjanjem izolacije in IPC. Celoten nabor je vrnil 235 uspešnih testov backenda, 108 frontenda in 16 MCP, en pogojni integracijski test je bil preskočen. Preverjanje tipov, lint in pregled razlik so uspeli.
  - **T06 – lokalni dokazi uporabnice.** Uspeli so `pnpm e2e:typecheck`, 10/10 testov aplikacije in 61/61 pomožnih testov ter `pnpm e2e gradnja` s kodo 0. Docker je uporabil lokalno povezavo `npipe:////./pipe/docker_engine`. Pri `pnpm e2e aplikacija` so uspeli izolirana produkcijska gradnja Next.js, preverjanje identitete PostgreSQL 17, šest migracij po prvi potrditvi in priprava petih računov ter vseh podatkov po drugi potrditvi. Izpis je bil »Prijava na http://127.0.0.1:3100/prijava je pripravljena. Izvor, baza in klub zagona so potrjeni.« Izhodna koda 0, vrata 3100 in 55432 sproščena, začasni vsebnik in imenik odstranjena.
  - **T06 – razširitev preverjanja prijave.** Po potrditvi pripravljenosti `pnpm e2e aplikacija` prek HTTP prijavi računa `mostvo` in `urednik`. Za vsakega preveri identiteto, vlogo, veljavno sejo in zaščitene strani. Uredniški API mora menedžerju vrniti 403, uredniku pa 200 z zadetkom Brezar. Po odjavi isti piškotek ne sme vrniti seje, uredniški API mora odgovoriti s 401. Pred vsako prijavo in odjavo znova preverimo bazo.
  - **Dokazi agenta za razširitev.** Uspelo je 24/24 testov aplikacije, vključno s 14 novimi simulacijami. Uspeli so `pnpm e2e:typecheck`, `pnpm lint`, `pnpm test` (249 backend, 108 frontend, 16 MCP, en pogojni integracijski test preskočen) in `git diff --check`. Simulacije ne dokazujejo dejanske prijave.
  - **T06 – končna lokalna potrditev uporabnice.** Uspeli so `pnpm e2e:typecheck`, 24/24 testov aplikacije in 75/75 pomožnih testov E2E, izolirana gradnja Next.js, šest migracij in priprava podatkov. Potrjeni sta dejanski prijavi menedžerja in urednika ter preverjanje sej, vlog in pravic. Menedžerju je bil uredniški dostop zavrnjen. Obe seji sta bili po odjavi neveljavni. Izhodna koda 0, vrata 3100 in 55432 sproščena, začasni vsebnik in delovni imenik odstranjena.
- [x] **T07** Preveri povrnitev po uspehu in simulirani delni pripravi. Primerjaj začetne vrednosti in števila zapisov, potrdi odsotnost preostalih testnih računov in sprostitev lastnega vsebnika.
  - **T07 – izvedba.** Po ustavitvi aplikacije zaganjalnik ponovno preveri identiteto vsebnika in PostgreSQL. V transakciji obnovi in prebere začetno stanje Žana Brezarja, odstrani podatke po ID-jih kataloga in šestih dovoljenih naslovih ter preveri praznost vseh 13 tabel. Preverjanje po potrditvi transakcije in obstoječa sprostitev lastnega vsebnika ter imenika ostaneta ločena. Simulacija pokriva tudi prekinitev registracije pred prejemom ID-ja.

## Faza 3 – Pet samostojnih testov (K01)

Vsako nalogo preveri s samostojnim zagonom v novem kontekstu in z vsemi merili pripadajočega scenarija iz specifikacije.

- [x] **T08** E2E-01 / US-01 – registracija, odjava, zaščitena pot, napačno geslo in ponovna prijava. Dokaži privzeto vlogo in sejo po osvežitvi.
- [x] **T09** E2E-02 / US-02 – preveri četrtega igralca kluba, 14 igralcev in 101,0 mio. Po shranjevanju potrdi sestavo 2/5/5/3 in preostanek 10,0 mio.
- [x] **T10** E2E-03 / US-08 – preveri strani 25/11, dva točna zadetka, obe smeri razvrščanja, prazno stanje in čiščenje filtrov.
- [x] **T11** E2E-04 / US-04 – potrdi brezplačen prestop, 8,5 mio, zgodovino, mesto 3 in opozorilo za drugi prestop brez njegove potrditve.
- [x] **T12** E2E-05 / US-09 – preveri zavrnjen uredniški dostop menedžerja, mejo opombe, shranjevanje, prikaz na obeh straneh in obnovitev začetnega statusa.
- [x] **T13** Preveri seznam natanko petih testov, nato izvedi dva čista zagona v običajnem in obratnem vrstnem redu. Dokaz sta izida 5/5 brez preskokov ali ponovitev.

### Dokazi za T07–T12

- `pnpm e2e:typecheck`, `pnpm lint`, `pnpm exec eslint e2e playwright.config.ts`, `pnpm test` in izolirana gradnja brez baze so uspeli. Pomožni testi E2E so uspeli 84/84. Playwright je odkril pet datotek s po enim scenarijem. Vsak filter E2E-01 do E2E-05 je izbral po en test.
- Po odobritvi zapisov v namenski začasni vsebnik zaženemo `pnpm e2e testi`. Po preverjanju cilja potrdimo migracije s celotnim ID-jem, nato pripravo, teste in povrnitev z `PODATKI <ID>`. Ena izolirana gradnja in ena priprava podatkov zadostujeta. Vsak scenarij dobi nov proces Next.js zaradi skupne omejitve prijav Better Auth in ločen kontekst Chromiuma. Račune posredujemo po lokalnem kanalu IPC. Posnetki neuspehov ostanejo pod `test-results/E2E-<številka>-<UUID>/`.
- **Prvi lokalni zagon uporabnice** z `pnpm e2e testi` je vrnil 4/5 in izhodno kodo 1. Uspeli so E2E-01 (4,4 s), E2E-02 (3,4 s), E2E-03 (2,8 s) in E2E-04 (3,2 s), vključno s preverjanjem mesta 3 v bazi.
- **T07** je potrjena s simulacijo delne priprave in dejansko povrnitvijo po uspešni pripravi ter neuspehu petega testa. Potrjeno je bilo začetno stanje Žana Brezarja brez opombe in vseh 13 praznih tabel. Vsebnik in začasni imenik sta bila odstranjena, vrata 3100 in 55432 sproščena.
- **T12 – prvi poskus.** E2E-05 (12,8 s) se je ustavil pred spremembo statusa. Urednik je po prijavi pristal na podrobnostih prve tekme, test pa je pričakoval `/urednik/tekme`. Nastala sta `video.webm` in `test-failed-1.png`. Popravljeno preverjanje zahteva URL podrobnosti z UUID in naslov domače ekipe E2E Jantar.
- **T12 – ponovni lokalni zagon uporabnice.** Uspelo je 5/5 v običajnem vrstnem redu. E2E-01 je trajal 2,9 s, E2E-02 3,1 s, E2E-03 2,7 s, E2E-04 3,1 s in E2E-05 5,5 s. Potrjeni so shranjevanje, prikaz in povrnitev začetnega stanja Žana Brezarja brez opombe ter 13 praznih tabel. Izhodna koda 0, vrata 3100 in 55432 sproščena, začasni vsebnik in imenik odstranjena. Novega videa ni bilo, ostal je samo posnetek prvega neuspeha.

## Faza 4 – CI in pregled prvega PR-ja (K03)

- [ ] **T14** Dodaj opravilo `e2e` za PR v `main` s PostgreSQL 17 in obstoječim standalone artefaktom. Preveri pravilno vejo ob napaki gradnje in primerjaj pogoje ter odvisnosti deploya s prvotnim stanjem.
- [ ] **T15** Dodaj pet ločenih korakov, povzetek, nalaganje videov in povrnitev. Preveri razlikovanje napake priprave od neuspeha testa, ločene izhode in 7-dnevno hrambo. Pri 5/5 ne sme biti videa.
- [ ] **T16** Pripravi ločen workflow za komentar. S simuliranimi metapodatki preveri 5/5, 4/5, manjkajoči video, neizvedene teste, fork, napačen PR, zastarel SHA in ponovljen poskus. Potrdi omejena dovoljenja in odsotnost izvajanja kode PR.
- [ ] **T17** Dopolni slovenska navodila za lokalni in CI-zagon. Izvedi `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm e2e:typecheck`, `pnpm e2e` in preveri pokritost obeh paketov kot v CI. Preglej razliko zaščitenih datotek glede na začetno stanje. V prvem PR-ju preveri uspeh opravil in odsotnost deploya.

### Izvedba in odprti dokazi T13–T17

- **T13.** [Navodila za zagon](../../../e2e/README.md) opisujejo oba vrstna reda. Uporabnica je potrdila običajni lokalni zagon 5/5 in nato `pnpm e2e obratno` z izhodno kodo 0. Pregled zaganjalnika in poročevalca potrjuje, da ta koda zahteva pet uspehov v vrstnem redu 05 → 01 brez preskokov ali ponovitev. Vrata 3100 in 55432 so bila sproščena, začasnega vsebnika in delovnega imenika ni bilo več. Novih videoposnetkov ni bilo.
- **T14 in T15.** Dodani so storitev PostgreSQL 17, pregled in zagon artefakta iste gradnje, priprava v CI, pet ločenih korakov, povrnitev, povzetek in sedemdnevna hramba videov. Primerjava YAML z izhodiščem je potrdila nespremenjene lint, test in deploy ter vse prvotne korake build. Gradnja za PR ustvari tudi naključno geslo začasne storitve. Simulirani izhodi korakov 0, 1, 0, 0, 0 in povrnitve 0 potrjujejo prenos neuspeha. Pregled arhiva je prestal sedem lokalnih primerov. Manjkajo dokazi dejanskega izvajalnika, vključno s prenosljivostjo artefakta in odzivom ob napaki gradnje.
- **T16.** Ločeni workflow uporablja samo metapodatke. Simulacije pokrivajo rezultate, identiteto PR, fork, starejše zagone, poskuse in posodobitev komentarja. Prvi PR še ne potrdi objave komentarja, ker mora biti workflow najprej prisoten v privzeti veji.
- **T17.** Lokalno so uspeli preverjanje tipov E2E, ESLint, testi paketov, pokritost obeh paketov, odkrivanje petih scenarijev, izolirana gradnja brez baze in preverjanje sintakse YAML ter Bash. Navadna gradnja bere razvojno okolje, zato je bil uporabljen `pnpm e2e gradnja`. T14–T17 ostajajo odprte do zahtevanih dokazov v GitHub Actions.

### Pregled pred prvim PR

- Ob napaki gradnje je predhodna konfiguracija lahko sprožila inicializacijo PostgreSQL brez gesla še pred korakom za preverjanje gradnje. Gradnja zdaj potrdi obliko naključnega gesla. Če gradnja ni uspešna ali izhod manjka, se storitev ne zažene, preverjanje pa izrecno vrne napako.
- Pravila Git poleg rezultatov in datotek okolja izključujejo še zasebne ključe, datoteke PEM, PFX in lokalno datoteko gesel PostgreSQL.

## Faza 5 – Naknadno preverjanje na GitHubu (K03)

Pogoj je prisotnost komentatorskega workflowa na privzeti veji. Za spremembo zaščite in objavo poskusnega PR-ja je potrebna ustrezna odobritev. Do takrat se spodnji dokazi vodijo kot čakajoči.

- [ ] **T18** Potrdi natančno ime preverjanja `e2e` in ga vključi med zahtevana preverjanja za `main` ob ohranitvi `lint`, `build` in `test`. Zabeleži potrjeno pravilo.
- [ ] **T19** Na ločenem poskusnem PR-ju začasno spremeni eno pričakovano vrednost po odprtju strani. Potrdi 4/5, rdeč status, blokirano združitev, komentar s petimi rezultati in delujočo povezavo do predvajljivega videa samo neuspešnega testa. PR-ja v tem stanju ne združi.
- [ ] **T20** Odstrani začasno spremembo in preglej končno razliko. Preveri 5/5, posodobitev istega komentarja brez stare povezave, odsotnost novega videoartefakta in uspešno zahtevano preverjanje. Zabeleži povezavi do obeh zagonov in komentarja. Potrdi, da ni ostala namerna napaka, preskok ali šesti test.
