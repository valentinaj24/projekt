# US-09 – Izvedbene naloge

Veja `feature/us09-player-status`. Merila izhajajo iz [specifikacije](spec.md) in [potrjenega tehničnega načrta](plan.md). Vse spodnje naloge čakajo na pregled. Lastni MCP strežnik je predmet ločene veje in pull requesta.

**Izrecna potrditev** je potrebna pred posegi iz US09-02 in US09-06. Potrditev načrta je ločena od teh dovoljenj. **Ročno** pomeni, da uporabnik izvede del koraka, ki zahteva dostop do Renderja, zaščitene konfiguracije ali testne baze, kadar agent tega dostopa nima. Uporabnik posreduje samo izid brez skrivnosti. Lokalna sprememba v `docker-compose.yml` se ohrani.

### US09-01 – Preveri obstoječi postopek uvedbe na Render

- **Opis.** Sledi poti od gradnje do zagona in ugotovi, ali ter kdaj se izvede `prisma migrate deploy`, iz katerega artefakta in glede na katero različico aplikacije.
- **Predvidene datoteke.** Bralni pregled `.github/workflows/ci-cd.yml`, `Dockerfile.deploy`, `backend/package.json` in `backend/prisma.config.ts`.
- **Odvisnosti.** Pregled tega seznama nalog.
- **Dokončanje.** Zabeležen je izvajalec migracije, faza, razpoložljivost Prisma CLI in migracijskih datotek ter vrstni red pred zagonom kode, ki bere novo polje. Repo izkazuje sprožitev Render deploy hooka in privzeti zagon `node frontend/server.js`. Dejanska nastavitev storitve zahteva ločeno preverjanje. Če ni potrjenega koraka za migracijo, ostane uvedba odprta in se predlaga ločena odločitev o postopku.
- **Preverjanje – ročno na Renderju.** Uporabnik samo za branje preveri nastavitev ukaza pred uvedbo, morebitno preglasitev zagona in zapis zadnje uvedbe ter sporoči povzetek brez poverilnic. Ta naloga obsega pregled brez sprožitve uvedbe, sprememb nastavitev, CI/CD ali produkcijske baze.

**Ugotovitve.** Uporabnica je na Renderju potrdila, da je `Docker Command` prazen ter da je `Pre-Deploy Command` prazen in zaklenjen. `Dockerfile.deploy` določa `CMD ["node", "frontend/server.js"]`. Obstoječi CI/CD izvede `pnpm db:generate`, koraka `prisma migrate deploy` pa nima. Produkcijska migracija je predvidena kot ločen korak pred združitvijo pull requesta. Izvajalca, ukaz in način izvedbe tega koraka je treba še potrditi.

### US09-02 – Pripravi aditivno migracijo

- **Opis.** Dodaj `Nogometas.opombaStatusa String? @db.VarChar(100)` in novo migracijo s spremembo nullable stolpca. Ponovno uporabi `StatusNogometasa` in privzeti status.
- **Predvidene datoteke.** `backend/prisma/schema.prisma` in `backend/prisma/migrations/<čas>_opomba_statusa_nogometasa/migration.sql`.
- **Odvisnosti.** US09-01 in **izrecna potrditev spremembe sheme in migracije**.
- **Dokončanje.** SQL doda en nullable stolpec. Obstoječi statusi, povezave in zapisi ostanejo ohranjeni, opomba obstoječih vrstic je `NULL`.
- **Preverjanje.** Preglej diff sheme in SQL pred uporabo, nato preveri dejansko nadgradnjo v US09-03.

### US09-03 – Preveri migracijo in generiraj Prisma Client

**Zaključeno – lokalno preverila uporabnica.** Primerjava shem razvojne in namenske testne baze `prvihxi_test` na `127.0.0.1:5433` je pred nadgradnjo vrnila `True`. Uporabnica je v prazno zgodovino testne baze evidentirala pet predhodnih migracij z `prisma migrate resolve --applied` in nato uporabila `20261206181000_opomba_statusa_nogometasa` z `prisma migrate deploy`.

Zgoščene vrednosti pred in po nadgradnji so se ujemale. Ohranjenih je 112 nogometašev, 10 klubov, 3792 nastopov in 6 tujih ključev. Stolpec je nullable `VARCHAR(100)` in ima pri vseh obstoječih nogometaših vrednost `NULL`. Transakcijski preizkus je potrdil privzeti status `na_voljo`, privzeto opombo `NULL`, sprejem 100 in zavrnitev 101 znaka. Preizkusni zapis je bil razveljavljen z `ROLLBACK`. Ukaz `pnpm db:generate` je uspel in generirani model vsebuje `opombaStatusa: string | null`. Produkcijska migracija ostaja odprta.

- **Opis.** Pred uporabo migracije strežniško preveri ime namenske testne baze, predhodno različico sheme in pričakovane testne podatke. Uporabi migracijo prek Prisma Migrate, nato generiraj odjemalca.
- **Predvidene datoteke.** Bralno uporabi `backend/prisma/schema.prisma` in novo migracijo. `backend/src/generated/prisma/` je izhod generatorja.
- **Odvisnosti.** US09-02 in pripravljena namenska baza.
- **Dokončanje.** Primerjava pred in po migraciji potrdi število vrstic, ID-je, povezave in statuse. Obstoječi zapisi imajo opombo `NULL`, nov zapis brez statusa ima `na_voljo` in stolpec uveljavi mejo 100 znakov. Generirani tip pozna nullable opombo.
- **Preverjanje – ročno ob zaščitenem dostopu.** Uporabnik v svojem okolju izvede migracijo in preverjanje baze, če agent nima dovoljenega dostopa. Iz korena zaženi `pnpm db:generate` in preveri izhod. Če generiranje zahteva zaščiteno konfiguracijo, ga lokalno izvede uporabnik. Diagnostika vsebuje fazo, vrsto in kodo napake.

### US09-04 – Dodaj domenska pravila in enotske teste

- **Opis.** Določi tri dovoljene vrednosti statusa, prepoznavo opozorilnega statusa in normalizacijo opombe. Pred obrezovanjem robnih presledkov preveri dolžino po Unicode kodnih točkah in zavrni NUL. Prazna opomba in vsak veljaven vnos s statusom `na_voljo` se shranita kot `null`.
- **Predvidene datoteke.** `backend/src/status-nogometasa.ts`, sosednji `status-nogometasa.test.ts` in `backend/src/index.ts`.
- **Odvisnosti.** US09-02 za potrjeno podatkovno pogodbo.
- **Dokončanje.** Glavni izvoz je primeren za brskalnik. Testi pokrijejo tri statuse, neveljavno vrednost, manjkajočo in prazno opombo, mejo 100/101 s šumniki in znaki zunaj osnovne večjezične ravnine, NUL ter čiščenje opombe (KS-01–03, KS-09).
- **Preverjanje.** `pnpm --filter backend exec vitest run src/status-nogometasa.test.ts` brez baze. Uporabi `describe`, `it` in `expect` s slovenskimi opisi in trditvami o opaznem vedenju.

### US09-05 – Poveži poizvedbe in atomarni zapis

**Zaključeno.** Uredniška poizvedba išče po delu imena ali priimka in vrne klub, status ter opombo. Zapis po domenski validaciji z enim Prisma `update` spremeni obe polji in ob manjkajoči vrstici vrne namensko napako. Katalog in vse tri različice postave prenesejo dejanski status in opombo. Združeno polje `poskodovan` ostane na voljo obstoječemu prikazu postave do US09-09.

Preverjanje z nadomestkom Prisma pokriva uredniško poizvedbo, uspešen zapis in čiščenje opombe, zavrnitve, katalog s filtrom in točkami ter shranjeno, prevzeto in privzeto postavo. `pnpm lint`, `pnpm test` (128 backend in 17 frontend testov), preverjanje tipov obeh paketov in oba zagona s pokritostjo so uspeli. Preverjanje na namenski bazi sledi v US09-10. Produkcijska gradnja ostaja za lokalno izvedbo zaradi zaščitene konfiguracije.

- **Opis.** V strežniški modul dodaj ozko uredniško poizvedbo (ID, ime, priimek, klub, status, opomba) z določenim vrstnim redom. Posodobi par status/opomba z enim `update` po ID-ju. Prenesi obe polji tudi skozi obstoječe kataloške in postavne bralne podatke.
- **Predvidene datoteke.** `backend/src/nogometasi-baza.ts`, `backend/src/nogometasi.ts`, `backend/src/postava-baza.ts`.
- **Odvisnosti.** US09-03, US09-04.
- **Dokončanje.** Neobstoječ ID vrne namensko slovensko napako. Nepričakovana napaka ima splošno sporočilo. Ponovljena oddaja istega vnosa ohrani rezultat, sočasna zapisa pa pustita skladen par zadnjega uspešnega zapisa. Katalog ohrani točke in obdelavo filtrov. Shranjena, prevzeta in privzeta postava dobijo dejanski status.
- **Preverjanje.** Preglej Prisma izbire in da zapis spreminja samo obe ciljni polji. Dejanski zapis in branje preveri v US09-10.

### US09-06 – Zaščiti uredniško stran in Server Action

**Zaključeno.** Stran in neposredni klic akcije preverita sejo in natančno vlogo pred podatkovnim dostopom. Akcija preveri obliko obrazca, domensko validacijo in obravnavo manjkajočega nogometaša pa prevzame obstoječi podatkovni modul. Po uspešnem zapisu akcija revalidira vse tri dogovorjene poti. Uredniški obrazec sledi v US09-07.

Preverjanje zajema dovoljen dostop in oddajo urednika, zavrnitev neprijavljenega, blokiranega, menedžerja in administratorja brez dostopa do podatkov ter neveljavne vhode in domenske zavrnitve brez revalidacije. `pnpm lint`, `pnpm test` (128 backend in 34 frontend testov), preverjanje tipov obeh paketov in oba zagona s pokritostjo so uspeli. Produkcijska gradnja ostaja za lokalno izvedbo zaradi zaščitene konfiguracije.

- **Opis.** Na `/urednik/nogometasi` in v akciji ponovno uporabi `zahtevajUporabnika` in preveri natančno vlogo `urednik` pred poizvedbo ali zapisom. Neprijavljene in blokirane obravnava obstoječi pomočnik. Stran drugim prijavljenim pokaže `NiDostopa`. Akcija preveri neprazen besedilni ID in obliko besedilnih polj, nato pokliče strežniški zapis.
- **Predvidene datoteke.** `frontend/src/app/urednik/nogometasi/page.tsx`, `actions.ts` in sosednja `page.test.ts` ter `actions.test.ts`.
- **Odvisnosti.** US09-05 in **izrecna potrditev avtorizacije nove strani in akcije**.
- **Dokončanje.** Anonimni, blokirani, menedžer in administrator so zavrnjeni tudi ob neposrednem klicu akcije. Napačen tip, datoteka v besedilnem polju in nedovoljen status ne povzročijo zapisa. Akcija revalidira `/urednik/nogometasi`, `/nogometasi` in `/postava` samo po uspehu (KS-03, KS-04).
- **Preverjanje.** Ciljni testi Vitest z nadomestki seje, podatkovnega modula in revalidacije potrdijo vrstni red preverjanja, odsotnost branja oziroma zapisa ob zavrnitvi ter uspešno oddajo urednika.

### US09-07 – Izdelaj uredniški obrazec

**Zaključeno.** Uredniška navigacija odpre iskanje po imenu ali priimku. Izbira prikaže klub, trenutni status in opombo. Obrazec uporablja akcijo iz US09-06, šteje Unicode kodne točke, pri preseženi meji prepreči oddajo ter pri statusu `na_voljo` pojasni čiščenje opombe. Med oddajo onemogoči polja in izbiro. Napake so povezane s polji, potrditev pa ima živo območje in je vezana na izbranega nogometaša.

`pnpm lint`, `pnpm test` (128 backend in 41 frontend testov), preverjanje tipov obeh paketov in oba zagona s pokritostjo so uspeli. Testi izrisa pokrivajo uredniško navigacijo, iskanje, prazni rezultat, predizpolnjene vrednosti, mejo 100/101 znakov ter prikaz shranjevanja, napake in potrditve. Interakcije v brskalniku ostajajo za US09-11. Produkcijska gradnja ostaja za lokalno izvedbo zaradi zaščitene konfiguracije.

- **Opis.** Dodaj uredniško navigacijo in iskanje po delu imena ali priimka brez občutljivosti na velikost črk. Prikaži klub, prazno stanje, trenutne vrednosti ter obrazec s tremi statusi in opombo. Ponovno uporabi ustrezne `Gumb`, `Polje` in `Napaka`.
- **Predvidene datoteke.** `frontend/src/components/Glava.tsx`, `frontend/src/app/urednik/nogometasi/UrejanjeStatusaNogometasa.tsx` in povezava obrazca v `page.tsx`.
- **Odvisnosti.** US09-06.
- **Dokončanje.** Pri `na_voljo` polje opombe pojasni čiščenje ob shranjevanju in je onemogočeno. Pri drugih statusih šteje znake enako kot backend. Med oddajo prepreči dvojni klik, napaka ohrani vnos, uspeh je vezan na izbranega nogometaša. Oznake in napake so povezane s polji, potrditev je v `role="status"`.
- **Preverjanje.** V US09-11 preveri iskanje, izbiro soimenjakov, prazni rezultat, mejo dolžine, napako in potrditve vseh treh statusov (KS-01, KS-02).

### US09-08 – Dodaj skupno dostopno oznako in jo uporabi v katalogu

**Zaključeno.** Katalog ob imenu prikaže besedilno oznako poškodbe ali kazni. Skupna komponenta omogoča tudi kompaktni prikaz s polnim dostopnim imenom. Opomba se razkrije ob miški, fokusu ali aktivaciji gumba in se zapre z Escape. Razkritje je znotraj celice tabele, zato je besedilo dosegljivo tudi pri vodoravnem pomikanju.

`pnpm lint`, `pnpm test` (128 backend in 47 frontend testov), preverjanje tipov obeh paketov in oba zagona s pokritostjo so uspeli. Šest novih testov pokriva tri statuse, dostopna imena, povezavo gumba s skrito in razkrito opombo ter ohranitev točk, forme in parametrov ostranjevanja. Obstoječi testi še naprej pokrivajo iskanje, filtre in razvrščanje. Dejanske interakcije z miško, tipkovnico in dotikom se preverijo v US09-11. Produkcijska gradnja ostaja za lokalno izvedbo zaradi zaščitene konfiguracije.

- **Opis.** Prikaži različni oznaki poškodbe in kazni ob imenu, s polnim dostopnim imenom tudi v kompaktni različici. Ob opombi uporabi gumb za razkritje z `aria-expanded` in povezavo z vsebino.
- **Predvidene datoteke.** `frontend/src/components/OznakaStatusaNogometasa.tsx`, sosednji `OznakaStatusaNogometasa.test.ts`, `frontend/src/app/nogometasi/SeznamNogometasev.tsx`, `backend/src/nogometasi.test.ts`.
- **Odvisnosti.** US09-05.
- **Dokončanje.** Razlikovanje je mogoče brez barve. Pri `na_voljo` oznake ni. Pri opozorilnem statusu brez opombe zadošča navadna oznaka. Opomba je dostopna prek miške, fokusa, Enter, preslednice in dotika. Ostane dosegljiva ob premiku kazalca na vsebino. Escape jo zapre in ohrani fokus na sprožilcu. Dolgo besedilo se ustrezno prelomi.
- **Preverjanje.** Ciljni testi z Reactovim strežniškim izrisom preverijo oznake in dostopna imena. Kataloški testi primerjajo parametre, rezultate, ostranjevanje in točke. Interakcije preveri v US09-11 (KS-05, KS-06, KS-09).

### US09-09 – Prikaži statuse in povzetek v postavi

**Zaključeno.** Igrišče in klop uporabljata dejanski status in opombo ter skupno kompaktno oznako. Gumb opombe je ločen od izbire igralca. Povzetek nad igriščem prikaže vsa prizadeta začetna mesta tudi po zaklepu. Sveži statusi se povežejo po ID-ju z lokalnimi mesti in kapetanom. Združeno polje `poskodovan` je odstranjeno iz podatkov postave.

`pnpm lint`, `pnpm test` (129 backend in 51 frontend testov), preverjanje tipov obeh paketov in oba zagona s pokritostjo so uspeli. Pet novih testov pokriva oba statusa, vrstni red imen, klop, zaklenjeni prikaz, odstranitev opozorila, ločena gumba ter ohranitev lokalne menjave in kapetana ob svežih podatkih. Interakcije v brskalniku ostajajo za US09-11. Produkcijska gradnja ostaja za lokalno izvedbo zaradi zaščitene konfiguracije.

- **Opis.** Uporabi skupno oznako ob igralcu. Iz prikazane postave z `jeZacetni` izpelji vsa prizadeta začetna mesta. Sveže statuse in opombe poveži z lokalnimi mesti po ID-ju.
- **Predvidene datoteke.** `backend/src/postava.ts`, `backend/src/postava.test.ts`, `frontend/src/app/postava/UrejanjePostave.tsx`, `frontend/src/components/IgriscePostave.tsx`.
- **Odvisnosti.** US09-05, US09-08.
- **Dokončanje.** Povzetek vsebuje polna imena po mestih, tudi v zaklenjeni postavi. Menjava s klopjo ga takoj osveži. Igralci na klopi sami ne sprožijo povzetka. Osvežitev statusa ne prepiše neshranjenih mest ali kapetana. Sprožilec opombe je zunaj gumba za izbiro in zunaj dela kartice z `aria-hidden`.
- **Preverjanje.** Ciljni test pokrije oba statusa, več imen, klop, zamenjavo in prazno opozorilo. US09-11 preveri tudi zaklenjen prikaz in soobstoj s kapetansko oznako (KS-05–09).

### US09-10 – Preveri integracijo s PostgreSQL

**Zaključeno – lokalno izvedla uporabnica na namenski bazi `prvihxi_test`.** Vitest je poročal `Test Files 1 passed (1)`, `Tests 1 passed (1)` in `nogometasi-baza.integration.test.ts (1 test) 1194ms`. Skupno trajanje je bilo `1.80s`. Integracijski preizkus izvede podatkovne funkcije na pravih Prisma delegatih v eni transakciji PostgreSQL. Za kataloške poizvedbe uporabi isto transakcijo `RepeatableRead`. Pred prvim zapisom preveri fiksni naslov in ime baze, strežniško ime baze in sheme, izvedeno migracijo US09-03 ter začetne količine podatkov US-08 (112 nogometašev, 10 klubov, 3792 nastopov). Namenski nogometaš, uporabnik, moštvo in postava se po preizkusu povrnejo z razveljavitvijo transakcije. Potem test preveri odsotnost namenskih zapisov.

Lokalni zagon iz korena repozitorija v PowerShellu, ko je lokalni PostgreSQL dosegljiv na vratih 5433 in je Prisma Client že generiran:

```powershell
$us09Prijava = Get-Credential -Message 'Lokalna testna baza prvihxi_test na 127.0.0.1:5433'
$us09PrejsnjiUrl = $env:US09_TEST_DATABASE_URL
$us09PrejsnjaZastavica = $env:US09_INTEGRATION
try {
    $env:US09_TEST_DATABASE_URL = 'postgresql://{0}:{1}@127.0.0.1:5433/prvihxi_test' -f `
        [uri]::EscapeDataString($us09Prijava.UserName), `
        [uri]::EscapeDataString($us09Prijava.GetNetworkCredential().Password)
    $env:US09_INTEGRATION = '1'
    pnpm --filter backend exec vitest run src/nogometasi-baza.integration.test.ts
    if ($LASTEXITCODE -ne 0) { throw "US09-10 se je končal z izhodno kodo $LASTEXITCODE." }
} finally {
    $env:US09_TEST_DATABASE_URL = $us09PrejsnjiUrl
    $env:US09_INTEGRATION = $us09PrejsnjaZastavica
    Remove-Variable us09Prijava, us09PrejsnjiUrl, us09PrejsnjaZastavica
}
```

Pričakovani izid je en uspešen integracijski test. Ob neuspehu zabeleži fazo, vrsto in kodo iz diagnostične vrstice. Brez izrecne zastavice je test pri običajnem `pnpm test` preskočen.

- **Opis.** Na namenskih podatkih preveri pot od podatkovnega zapisa do svežega branja kataloga in postave. Pred vsakim testnim zagonom z zapisi potrdi ime baze in pričakovano začetno stanje prek strežnika. Uporabi namenske zapise, ki jih test lahko varno ponovi ali pospravi.
- **Predvidene datoteke.** Predlagani `backend/src/nogometasi-baza.integration.test.ts` ob podatkovnem modulu, s posebej sproženim zagonom za testno bazo. Običajni `pnpm test` ostane izvedljiv brez povezave.
- **Odvisnosti.** US09-03, US09-05, US09-09.
- **Dokončanje.** Potrjeni so dvojica status/opomba po uspehu, ponovitev, zavrnitev manjkajočega ID-ja, meja dolžine, ohranitev drugih vrstic in čiščenje opombe ob `na_voljo`. Branje vrne enako stanje v katalogu in postavi (KS-01–03, KS-05, KS-09).
- **Preverjanje – ročno ob zaščitenem dostopu.** Zaženi ciljni integracijski test samo v potrjeni namenski bazi. Če agent nima dovoljenega dostopa, ga izvede uporabnik. Poročilo loči izvajalca, fazo, izid in morebitno vrsto ter kodo napake.

### US09-11 – Preveri tok v brskalniku

**Zaključeno s sprejetimi omejitvami.** Uporabnica je na `http://127.0.0.1:3109` z namensko bazo `prvihxi_test` potrdila uredniško prijavo, iskanje, spreminjanje in shranjevanje statusov z opombami, oznake in opozorila v postavi ter zavrnitev nepooblaščenega dostopa. Priprava in povrnitev podatkov sta uspeli. Po povrnitvi je SQL potrdil 0 uporabnikov, 0 moštev, 0 postav, 112 nogometašev, 10 klubov, 3792 nastopov in 36 zaklenjenih krogov.

Uporabnica je sprejela dosedanje dokaze in zaključila nalogo brez dodatnega zagona Playwright MCP. Preostali brskalniški koraki so evidentirani kot neizvedeni. [Ročni izidi, avtomatizirana pokritost in sprejete omejitve](us09-11-preverjanje-v-brskalniku.md#evidenca-izvedbe).

- **Opis.** V ločenih sejah urednika in menedžerja izpelji poškodba → kazen → na voljo. Preveri ponovno nalaganje parametriziranega kataloga in kroga ter navigacijo in neposredni dostop po vlogah. Uporabi obstoječi Playwright MCP, če je dostopen.
- **Predvidene datoteke.** Načrt in izidi se zabeležijo v dokumentaciji preverjanja.
- **Odvisnosti.** US09-07–10, aplikacija na namenski testni bazi.
- **Dokončanje.** Potrdi oznake in opombe z miško, tipkovnico in dotikom. Preveri vidni fokus, kontrast, velikost sprožilca, ozki zaslon, prekrivanje kapetana in obrezovanje opombe. Preveri več prizadetih začetnih igralcev, klop, shranjevanje in zaklep, zgodovinski krog ter prikaz po prestopu. Po osvežitvi podatkov preveri ohranitev neshranjenih mest. Ponovi iskanje, kombinirane filtre, razvrščanje, ostranjevanje in prazen rezultat (KS-01, KS-02, KS-04–09).
- **Preverjanje – ročno ob zaščitenem dostopu.** Zabeleži uporabljene vloge, scenarije in izide. Če zagon zahteva zaščiteno konfiguracijo ali prijavo izven dovoljenega okolja, potek izvede uporabnik v testnem okolju.

### US09-12 – Izvedi končna preverjanja in pripravi poročilo

**Zaključeno.** Uporabnica je potrdila uspešen korenski `pnpm build`, migracijo lokalne razvojne baze `prvihxi` in delovanje prijave ter US-09 na `http://localhost:3000`.

#### Poročilo za pull request

**Obseg.** US-09 dodaja uredniško urejanje statusov in opomb, zaščiten zapis, prikaz v katalogu in postavi ter aditivno migracijo za nullable `VARCHAR(100)`. Pregled delovnega drevesa je potrdil eno novo migracijo s samo enim `ADD COLUMN` in eno dodatno polje v shemi. Obstoječi CI/CD, Dockerfile, zaklepna datoteka in sistem avtentikacije so brez sprememb. Lokalna uporabničina sprememba `docker-compose.yml` je predhodna in ostaja zunaj pull requesta. Lastni MCP ostaja zunaj obsega.

| Kriterij | Izid in dokaz |
|---|---|
| KS-01 | Pokrit. Uporabnica je ročno potrdila uredniško iskanje in shranjevanje. Integracijski test US09-10 potrdi zapis in branje vseh treh statusov. |
| KS-02 | Pokrit. Domenska validacija in test izrisa obrazca preverita 100 in 101 Unicode kodno točko. Integracijski preizkus potrdi zapis 100 ter zavrnitev 101 znaka ob ohranitvi zapisa. |
| KS-03 | Pokrit. Testi akcije in integracije preverijo neveljavne vhode, nedovoljen status in neobstoječega nogometaša. Integracija potrdi ohranitev zapisa. |
| KS-04 | Pokrit. Uporabnica je ročno potrdila zavrnitev nepooblaščenega dostopa. Testi strani in akcije pokrivajo anonimne, blokirane, menedžerje in administratorje brez dovoljenega zapisa. |
| KS-05 | Pokrit z ročnim prikazom postave, razlikovanjem oznak v izrisu ter integracijskim branjem statusa v katalogu in postavi. Ponovitev kataloškega toka v brskalniku je ostala neizvedena. |
| KS-06 | Sprejeta omejitev. Testi izrisa potrjujejo dostopno ime, povezavo gumba z opombo ter odprto in zaprto stanje. Interakcije z miško, tipkovnico, Escape in dotikom ter odzivnost niso bile preverjene v dodatnem brskalniškem preizkusu. |
| KS-07 | Pokrit. Uporabnica je ročno potrdila opozorila v postavi, domenski testi in testi izrisa pa preverijo vsa začetna imena po mestih tudi v zaklenjenem prikazu. Dejanska menjava, mehka osvežitev in ponovitev zaklenjenega toka so sprejete omejitve brskalniškega preverjanja. |
| KS-08 | Pokrit. Domenski test in test izrisa potrjujeta, da igralec na klopi sam ne sproži povzetka. |
| KS-09 | Pokrit. Integracija preveri čiščenje opombe na `NULL` in branje v obeh pogledih. Testi izrisa preverijo odstranitev oznake in povzetka. |
| KS-10 | Pokrit. Agent je uspešno izvedel lint in 188 običajnih testov, uporabnica pa v običajnem lokalnem okolju uspešno izvedla korenski `pnpm build`. |

**Preverjanja agenta.** Z Node.js 22.20.0 in pnpm 12.21.0 so uspeli `pnpm lint`, `pnpm test` (137 backend in 51 frontend testov), preverjanje tipov obeh paketov in oba zagona Vitest s pokritostjo. Pokritost vrstic je 90,53 % za backend in 67,12 % za frontend v obsegu poročil. Integracijski test je pri običajnem zagonu namensko preskočen. Brskalniški obdelovalci dogodkov ostajajo zunaj dosega statičnih testov izrisa.

**Produkcijska gradnja.** V izolirani kopiji brez zaščitenih datotek je korenski `pnpm build` obstal pri zaklepu shrambe in varovalu za povezani imenik `node_modules` (`ERR_PNPM_UNSAFE_TASK_RUN_STATE_PATH`). Neposredni `next build --webpack`, ki je isti gradni ukaz frontenda, je v isti izolirani kopiji uspel z izhodno kodo 0. Ustvaril je statične strani, sledi gradnje in samostojni zagonski skript. Seznam dinamičnih poti vsebuje `/urednik/nogometasi`, `/nogometasi` in `/postava`. Izolirani izhod je bil namenjen preverjanju gradnje in ni bil zagnan kot namestitveni artefakt.

**Preverjanja uporabnice.** Migracija US09-03 in generiranje Prisma Clienta sta lokalno uspela. US09-10 je prestal 1 integracijski test. US09-11 je zaključen s sprejetimi omejitvami, uporabnica pa je potrdila povrnitev namenske baze na izhodiščno stanje. Nato je uspešno uporabila migracijo tudi na lokalni razvojni bazi `prvihxi`, izvedla korenski `pnpm build` in potrdila prijavo ter delovanje US-09. Prijava je sprva na vratih 3001 prikazala »Račun je blokiran«, po zagonu na `localhost:3000` pa je uspela. Obstoječi prevod napak uporabi to sporočilo za vsak HTTP 403. [Podrobna evidenca po scenarijih](us09-11-preverjanje-v-brskalniku.md#evidenca-izvedbe).

**Uvedba.** Produkcijska migracija ostaja ločen korak pred združitvijo pull requesta. Izvajalec in postopek še nista potrjena.

- **Opis.** Zaženi ciljne teste ter celoten lint, teste, pokritost in produkcijsko gradnjo. Za regresijske primere, kjer je izvedljivo, potrdi pričakovani neuspeh pred popravkom. Preglej nepokrite veje spremenjenega vedenja.
- **Predvidene datoteke.** Brez dodatnih datotek. Rezultate in povezavo med kriteriji ter preverjanji zabeleži v poročilu za pull request.
- **Odvisnosti.** US09-01–11.
- **Dokončanje.** Poročilo vsebuje izid vsakega kriterija od KS-01 do KS-10, ločene izide agenta in uporabnika ter konkretne ovire pri še odprtih preverjanjih. Pregled diffa potrdi predvideni obseg in ohranitev lokalne Docker spremembe.
- **Preverjanje.** Z Node.js 22 in pnpm 12.21.0 iz korena izvedi `pnpm lint`, `pnpm test`, `pnpm --filter backend exec vitest run --coverage`, `pnpm --filter frontend exec vitest run --coverage` in `pnpm build`. Če gradnja zahteva zaščiteno konfiguracijo, jo **ročno izvede uporabnik**. KS-10 zahteva uspešne izide linta, testov in gradnje.
