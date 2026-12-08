# US09-11 – Preverjanje v brskalniku

US09-11 je zaključen s sprejetimi omejitvami. Osnovni uporabniški tok je ročno potrjen na lokalni namenski bazi `prvihxi_test`. Uporabnica je sprejela kombinacijo ročnih, avtomatiziranih in integracijskih dokazov. Dodatni brskalniški preizkusi in zagon Playwright MCP za te scenarije niso bili izvedeni.

## Evidenca izvedbe

Uporabnica je pripravila namenske podatke, zagnala aplikacijo na `http://127.0.0.1:3109` in izvedla ročni pregled. Po zaustavitvi aplikacije je skripta izpisala »US09-11: namenski podatki povrnjeni.« Dodatna SQL-poizvedba je potrdila 0 uporabnikov, 0 moštev, 0 postav, 112 nogometašev, 10 klubov, 3792 nastopov in 36 zaklenjenih krogov.

| Scenarij | Ročno potrjeno | Še brez izrecne ročne potrditve |
|---|---|---|
| B01 | Prijava urednika, prikaz uredniške strani in zavrnitev nepooblaščenega dostopa. | Izidi po posameznih vlogah, preusmeritev anonimnega uporabnika, vidnost povezave po vlogah in primer blokiranega računa, če je pripravljen. |
| B02 | Iskanje nogometašev, spreminjanje in shranjevanje statusov z opombami. | Ime in priimek ločeno, prazni rezultat, robni presledki, velikost črk, prikaz kluba in predizpolnjenih vrednosti, zaporedje vseh treh statusov, ponovno odprtje in blokada ponovne oddaje. |
| B03 | — | Števec in meja 100/101 znakov v brskalniku. |
| B04 | Opozorilne oznake v postavi menedžerja. | Katalog, ponovno branje po spremembi, razlikovanje statusov brez barve, pravilne opombe, oznaka brez opombe in soobstoj s kapetanom. |
| B05 | — | Razkritje z miško, tipkovnico in dotikom ter zapiranje z Escape brez izgube fokusa ali spremembe izbire igralca. |
| B06 | Prikaz opozoril v postavi menedžerja. | Izpis vseh začetnih imen, izključitev klopi, menjava in posodobitev povzetka, zaklenjen oziroma prejšnji krog. |
| B07 | — | Osvežitev podatkov ob ohranitvi neshranjenih menjav in kapetana ter običajni tok shranjevanja postave. |
| B08 | — | Čiščenje opombe in odstranitev oznak ter povzetka po vrnitvi na »Na voljo«. |
| B09 | — | Ozki in široki zaslon, kontrast, fokus, doseg sprožilca in prelom dolge opombe. |
| B10 | — | Brskalniška ponovitev iskanja, filtrov, razvrščanja, točk, forme in ostranjevanja US-08. |

**Avtomatizirana preverjanja.** Zadnji običajni zagon je imel 188 uspešnih testov. Testi US09-06 pokrivajo dostop po vlogah in zavrnitve strežniške akcije. US09-07 preverja mejo 100/101, obrazec in povratna sporočila, US09-08 izris oznak in regresije kataloga, US09-09 pa izris zaklenjene postave, izključitev klopi, odstranitev opozoril in ohranitev lokalne menjave ter kapetana. Ločeno je uporabnica uspešno izvedla integracijski test US09-10. Ti rezultati so ločeni od ročnih brskalniških izidov.

### Presoja preostalih scenarijev

| Scenarij | Konkretni dokazi | Presoja |
|---|---|---|
| B01 · KS-04 | [Uredniška stran](../../../frontend/src/app/urednik/nogometasi/page.test.ts#L22) naloži seznam uredniku, zavrne menedžerja in administratorja pred branjem ter preusmeri anonimnega in blokiranega. [Akcija](../../../frontend/src/app/urednik/nogometasi/actions.test.ts#L35) zavrne iste vloge brez klica podatkovnega zapisa ali revalidacije. | Kriterij je pokrit skupaj z ročno potrditvijo dostopa. |
| B02 · KS-01 | [Integracijski test](../../../backend/src/nogometasi-baza.integration.test.ts#L88) v PostgreSQL išče po delu imena in priimka, ne glede na velikost črk in robne presledke, ter zapiše in prebere vse tri statuse. [Uredniška stran](../../../frontend/src/app/urednik/nogometasi/page.test.ts#L22) preveri klub, predizpolnjene vrednosti in prazen rezultat. [Obrazec](../../../frontend/src/app/urednik/nogometasi/UrejanjeStatusaNogometasa.test.ts#L38) preveri izris onemogočene oddaje in potrditve. [Akcija](../../../frontend/src/app/urednik/nogometasi/actions.test.ts#L27) preveri revalidacijo vseh treh poti. | Kriterij je pokrit skupaj z ročno potrditvijo uredniškega toka. Izris onemogočene oddaje je avtomatiziran, hiter dvojni klik v brskalniku ostaja brez ročnega izida. |
| B03 · KS-02 | [Domenska validacija](../../../backend/src/status-nogometasa.test.ts#L29) sprejme 100 in zavrne 101 ponovitev znaka, tudi šumnika in emojija. [Obrazec](../../../frontend/src/app/urednik/nogometasi/UrejanjeStatusaNogometasa.test.ts#L32) preveri števec in onemogočen gumb pri 101 znaku. [Integracijski test](../../../backend/src/nogometasi-baza.integration.test.ts#L105) shrani 100 znakov, zavrne 101 znak in prebere nespremenjeno vrednost. | Kriterij je pokrit. |
| B04 · KS-05, KS-06 | [Oznaka](../../../frontend/src/components/OznakaStatusaNogometasa.test.ts#L20) preveri besedili obeh statusov, oznako brez opombe ter dostopno ime in povezavo z opombo. [Katalog](../../../frontend/src/app/nogometasi/page.test.ts#L71) izriše status kazni in opombo, [postava](../../../frontend/src/app/postava/UrejanjePostave.test.ts#L35) pa obe oznaki in kapetana tudi po zaklepu. [Integracijski test](../../../backend/src/nogometasi-baza.integration.test.ts#L98) potrdi prenos dejanskega statusa in opombe v oba pogleda. | Izris in podatki pokrivajo KS-05. Dostopnost opombe ostaja odprta v B05 in B09. |
| B05 · KS-06 | [Test oznake](../../../frontend/src/components/OznakaStatusaNogometasa.test.ts#L29) preveri `aria-controls`, `aria-expanded` in skrito vsebino. Pri odprtem prikazu uporabi nadomeščeno stanje. [Test postave](../../../frontend/src/app/postava/UrejanjePostave.test.ts#L35) preveri strukturo brez gnezdenih gumbov. | Odprto. Testi izrisa ne sprožijo dogodkov miške, tipkovnice ali dotika. |
| B06 · KS-07, KS-08 | [Domensko pravilo](../../../backend/src/postava.test.ts#L5) vrne obe opozorili po mestih in izpusti klop. [Izris postave](../../../frontend/src/app/postava/UrejanjePostave.test.ts#L35) preveri več imen, klop, zaklenjen prikaz in odsotnost gumba za shranjevanje po zaklepu. [Branje postave](../../../backend/src/postava-baza.test.ts#L30) preveri shranjeno, prevzeto in privzeto postavo. [Pravilo roka](../../../backend/src/krog.test.ts#L34) preveri mejo zaklepa. | KS-07 in KS-08 sta pokrita na ravni pravil in izrisa. Za dogovorjeni brskalniški tok ostajata odprta dejanska menjava in shranjevanje ter pregled zaklenjenega kroga. Test branja ne simulira prehoda po prestopu. |
| B07 · Ohranjanje sprememb | [Test »ob svežih statusih ohrani lokalno menjavo in izbranega kapetana«](../../../frontend/src/app/postava/UrejanjePostave.test.ts#L55) vstavi lokalno stanje in izriše sveže podatke. Preveri nova opozorila, lokalnega kapetana in omogočeno shranjevanje. | Zlitje stanja je pokrito. Dejanska mehka osvežitev brez ponovnega nameščanja komponente ter možnost shranjevanja po njej ostajata brez brskalniškega izida. |
| B08 · KS-09 | [Integracijski test](../../../backend/src/nogometasi-baza.integration.test.ts#L128) ob `na_voljo` shrani `NULL` in ga prebere v uredniškem seznamu, katalogu in postavi. [Oznaka](../../../frontend/src/components/OznakaStatusaNogometasa.test.ts#L16) ne izriše opozorila, [postava](../../../frontend/src/app/postava/UrejanjePostave.test.ts#L47) odstrani povzetek, [obrazec](../../../frontend/src/app/urednik/nogometasi/UrejanjeStatusaNogometasa.test.ts#L26) pa onemogoči opombo. | Kriterij je pokrit na ravni zapisa, branja in izrisa. |
| B09 · KS-06, odzivnost | [Test kompaktne oznake](../../../frontend/src/components/OznakaStatusaNogometasa.test.ts#L39) preveri polno dostopno ime in izris odprte opombe. | Odprto. Statični izris ne preveri vidnega fokusa, kontrasta, velikosti sprožilca, preloma, vodoravnega pomika ali prekrivanja. |
| B10 · US-08 | [Domenski testi kataloga](../../../backend/src/nogometasi.test.ts#L31) pokrivajo iskanje in filtre. Test »pred rezanjem strani filtrira in razvrsti ves nabor« preveri vrstni red operacij. [Testi strani](../../../frontend/src/app/nogometasi/page.test.ts#L71) preverijo točke, formo ter parametre razvrščanja in naslednje strani. | Regresije so pokrite na ravni poizvedbe, obdelave in izrisa. Dogovorjena ponovitev toka v brskalniku ostaja odprta. |

KS-03 dodatno pokrivata [test strežniške akcije](../../../frontend/src/app/urednik/nogometasi/actions.test.ts#L52) za neveljavne vhode in [integracijski test](../../../backend/src/nogometasi-baza.integration.test.ts#L111) za neveljaven status, predolgo opombo in manjkajoč ID brez spremembe shranjenih vrednosti. KS-10 se zaključi v US09-12.

### Sprejete omejitve brskalniškega preverjanja

Spodnji dodatni preizkusi so bili predvideni po presoji pokritosti. Na podlagi uporabničine potrditve so ostali neizvedeni. Ustrezni avtomatizirani dokazi in njihove omejitve so navedeni v zgornji tabeli.

1. V katalogu in na igrišču preveri opombo z miško, tipkovnico, Escape in dotikom. V ozkem in širšem prikazu hkrati preveri fokus, kontrast, velikost sprožilca, prelom dolge opombe, pomik tabele in soobstoj s kapetanom. To pokrije odprti del KS-06 ter B04, B05 in B09.
2. V enem toku postave preveri menjavo s klopjo, shranjevanje, zaklenjeni oziroma prejšnji krog in mehko osvežitev ob neshranjenih mestih in kapetanu. Če mehke osvežitve brez ponovnega nameščanja komponente ni mogoče sprožiti, izrecno zabeleži omejitev in sklic na test B07. Primer po prestopu uporabi, če je namensko stanje že pripravljeno. To pokrije preostali brskalniški del B06 in B07.
3. V katalogu ponovi kombinirano iskanje in filtre, razvrščanje, prehod med stranmi in prazen rezultat. Pri tem preveri točke in formo. To izpolni dogovorjeni brskalniški regresijski pregled B10.

## Bralni predpregled

V korenu repozitorija preveri preslikavo vrat z `docker port prvihxi-db 5432/tcp`. Pričakovano je lokalno dosegljivo gostiteljsko pristanišče 5433. Naslednji blok bere le namensko bazo in izpiše števila brez prijavnih podatkov.

```powershell
@'
BEGIN READ ONLY;
DO $$
BEGIN
    IF current_database() <> 'prvihxi_test' THEN
        RAISE EXCEPTION 'Napačna ciljna baza';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public._prisma_migrations
        WHERE migration_name = '20261206181000_opomba_statusa_nogometasa'
          AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    ) THEN
        RAISE EXCEPTION 'Migracija US09-03 manjka';
    END IF;
END $$;
SELECT current_database(), current_schema();
SELECT vloga, je_blokiran, count(*) FROM public.uporabnik GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS nogometasi FROM public.nogometas;
SELECT count(*) AS klubi FROM public.klub;
SELECT count(*) AS nastopi FROM public.nastop;
SELECT count(*) AS mostva FROM public.mostvo;
SELECT stevilka, rok, rok <= now() AS zaklenjen FROM public.krog ORDER BY stevilka;
SELECT k.stevilka, count(DISTINCT p.mostvo_id) AS mostva_s_postavo
FROM public.postava p JOIN public.krog k ON k.id = p.krog_id
GROUP BY k.stevilka ORDER BY k.stevilka;
COMMIT;
'@ | docker exec -i prvihxi-db sh -c 'exec psql -X -w -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d prvihxi_test'
if ($LASTEXITCODE -ne 0) { throw "Predpregled ni uspel. Izhodna koda $LASTEXITCODE." }
```

Pričakovani podatki US-08 so 112 nogometašev, 10 klubov in 3792 nastopov. Število računov ne potrjuje, da so njihove prijave na voljo. Pred pripravo podatkov lokalno preveri, katere od spodnjih predpogojev že imaš. Sporoči le vloge in manjkajoče predpogoje.

| Potrebno | Namen |
|---|---|
| Anonimna seja ter dostopni namenski računi urednika, menedžerja in administratorja | Neposredni dostop in navigacija po vlogah. Blokiran namenski račun, če je že pripravljen, omogoča še preverjanje blokade. |
| Menedžer z veljavnim moštvom 15 igralcev in odprtim krogom | Menjave, kapetan, neshranjene spremembe in shranjevanje. |
| Zaklenjen krog, po možnosti s shranjeno postavo istega moštva | Opozorila po zaklepu in pregled prejšnjega kroga. |
| Trije namenski igralci v moštvu, dva med začetnimi in eden na klopi | Hkratna poškodba, kazen in oznaka na klopi. Za menjavo imej na voljo igralca iste pozicije. Zapiši začetne statuse, opombe, mesta in kapetana za poznejšo povrnitev. |
| Dovolj zadetkov v katalogu, igralci z različnimi cenami, točkami in formo | Razvrščanje in prehod na drugo stran. Soimenjaka iz različnih klubov, če sta že na voljo, omogočata preverjanje razlikovanja pri izbiri. |

## Priprava in povrnitev namenskih podatkov

**Potrjena namenska dopolnitev.** Generator US-08 je vseh 112 igralcev ustvaril na poziciji `OB` po 7,1 mio. Skripta doda 2 vratarja, 5 vezistov in 3 napadalce po 6 mio ter uporabi po enega začasnega igralca na klub. Z njimi in petimi obstoječimi branilci sestavi moštvo za 95,5 mio. Cene in pozicije obstoječih igralcev ostanejo enake.

Prejšnja napaka `MOSTVO_NI_VALIDNO` je nastala pred zapisom posnetka in pred registracijo računov. Sama ta izvedba ne zahteva povrnitve. Za prvi zagon dopolnjene skripte uporabi novo pot do posnetka.

Ustavi lokalno aplikacijo in izvedi pripravo v enem terminalu. Skripta najprej preveri 112 obstoječih branilcev, 10 klubov in 3792 nastopov ter shrani posnetek. Nato ustvari tri račune prek Better Auth. Začasne igralce, dodelitev vlog, moštvo, shranjeno postavo in urnik zapiše v eni transakciji. Uporabi veljavno privzeto postavo s kapetanom za zaklenjeni 35. krog. Začetke tekem 36. kroga premakne za enak časovni zamik in izračuna rok na eno uro pred prvo tekmo. Rok bo približno 48 ur po pripravi. Rezultati, statusi tekem in nastopi ostanejo enaki. Po uspešni pripravi baza vsebuje 122 nogometašev, 10 klubov in 3792 nastopov.

V ločeni seji PowerShell iz korena repozitorija izvedi:

```powershell
$us09Posnetek = Join-Path ([IO.Path]::GetTempPath()) ("prvihxi-us09-11-" + [guid]::NewGuid().ToString('N') + ".json")

function Invoke-Us09Podatki([ValidateSet('pripravi', 'povrni')][string]$Nacin) {
    $us09Prijava = Get-Credential -Message 'Namenska baza prvihxi_test na 127.0.0.1:5433'
    $us09StariUrl = $env:US09_TEST_DATABASE_URL
    $us09StaroGeslo = $env:US09_TEST_PASSWORD
    $us09StariAuthUrl = $env:BETTER_AUTH_URL
    $us09StaraSkrivnost = $env:BETTER_AUTH_SECRET
    try {
        $env:US09_TEST_DATABASE_URL = 'postgresql://{0}:{1}@127.0.0.1:5433/prvihxi_test' -f `
            [uri]::EscapeDataString($us09Prijava.UserName), `
            [uri]::EscapeDataString($us09Prijava.GetNetworkCredential().Password)
        if ($Nacin -eq 'pripravi') {
            $us09Geslo = Read-Host 'Novo lokalno testno geslo (vsaj 12 znakov)' -AsSecureString
            $env:US09_TEST_PASSWORD = [Net.NetworkCredential]::new('', $us09Geslo).Password
            $env:BETTER_AUTH_URL = 'http://127.0.0.1:3109'
            $env:BETTER_AUTH_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        }
        Write-Host "Posnetek za povrnitev: $us09Posnetek"
        pnpm --filter backend exec tsx src/us09-11-testni-podatki.ts $Nacin $us09Posnetek
        if ($LASTEXITCODE -ne 0) { throw "US09-11 ($Nacin) je vrnil kodo $LASTEXITCODE." }
    } finally {
        $env:US09_TEST_DATABASE_URL = $us09StariUrl
        $env:US09_TEST_PASSWORD = $us09StaroGeslo
        $env:BETTER_AUTH_URL = $us09StariAuthUrl
        $env:BETTER_AUTH_SECRET = $us09StaraSkrivnost
    }
}

Invoke-Us09Podatki pripravi
```

Shrani izpisane testne e-naslove in pot do posnetka. Posnetek ne vsebuje gesel ali povezovalnega URL-ja. Za prijavo vseh treh računov uporabi testno geslo, ki si ga pravkar vnesla. Status in opombo spreminjaj samo igralcem iz izpisanega moštva, ker posnetek zajame njihove prvotne vrednosti. Priprava ne uporablja običajnega seeda.

Po testiranju ustavi aplikacijo in v istem terminalu zaženi:

```powershell
Invoke-Us09Podatki povrni
```

Če je bil terminal zaprt, obnovi definicijo funkcije in nastavi `$us09Posnetek` na izpisano pot. Pri delno uspešni pripravi uporabi isti posnetek. Če so se registrirali le računi, povrnitev odstrani te račune in povezane zapise. Po uspešni pripravi v isti transakciji odstrani tudi vseh 10 začasnih igralcev po namenskih ID-jih, obnovi prvotne statuse in opombe petih obstoječih igralcev ter vrne rok in začetke tekem 36. kroga. Ob nenavadnem številu igralcev ali tujih zapisih se povrnitev ustavi brez delnega brisanja. Po povrnitvi ponovi bralni predpregled. Pričakuj prazne uporabniške tabele, 36 zaklenjenih krogov ter 112 nogometašev, 10 klubov in 3792 nastopov. Za ponovitev priprave določi novo pot do posnetka.

## Lokalni zagon po pripravi

V ločeni seji PowerShell zaženi iz korena repozitorija. Uporabi obstoječi Prisma Client iz US09-03. Poverilnice vneseš v lokalno pogovorno okno. Ukaz nastavi izrecen ciljni URL in enkratno lokalno skrivnost Better Auth samo za ta proces. Ob novem zagonu se ponovno prijavi.

```powershell
$us09Prijava = Get-Credential -Message 'Namenska baza prvihxi_test na 127.0.0.1:5433'
$us09StariUrl = $env:DATABASE_URL
$us09StariAuthUrl = $env:BETTER_AUTH_URL
$us09StaraSkrivnost = $env:BETTER_AUTH_SECRET
try {
    $env:DATABASE_URL = 'postgresql://{0}:{1}@127.0.0.1:5433/prvihxi_test' -f `
        [uri]::EscapeDataString($us09Prijava.UserName), `
        [uri]::EscapeDataString($us09Prijava.GetNetworkCredential().Password)
    $env:BETTER_AUTH_URL = 'http://127.0.0.1:3109'
    $env:BETTER_AUTH_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')

    pnpm --filter backend exec prisma migrate status
    if ($LASTEXITCODE -ne 0) { throw "Preverjanje migracij ni uspelo. Izhodna koda $LASTEXITCODE." }
    if ((Read-Host 'Če izpis potrjuje prvihxi_test, public in 127.0.0.1:5433, vpiši prvihxi_test') -cne 'prvihxi_test') {
        throw 'Ciljna baza ni potrjena.'
    }

    pnpm --filter frontend dev --hostname 127.0.0.1 --port 3109
} finally {
    $env:DATABASE_URL = $us09StariUrl
    $env:BETTER_AUTH_URL = $us09StariAuthUrl
    $env:BETTER_AUTH_SECRET = $us09StaraSkrivnost
    Remove-Variable us09Prijava, us09StariUrl, us09StariAuthUrl, us09StaraSkrivnost
}
```

Pred prijavo preveri, da `migrate status` izpiše `prvihxi_test`, `public`, `127.0.0.1:5433` in usklajene migracije. Ob odstopanju ustavi zagon. Odpri samo `http://127.0.0.1:3109`. Uporabi ločene profile ali izolirane kontekste brskalnika za različne vloge. Playwright MCP je na voljo v seji. Uporabi ga, če doseže lokalni naslov in je uporaba dovoljena. Vpis gesel naj uporabnica opravi lokalno.

## Scenariji

| ID | Koraki in pričakovani izid |
|---|---|
| B01 · KS-04 | Kot anonimni odpri `/urednik/nogometasi` in preveri preusmeritev na prijavo. Menedžer in administrator dobita »Ni dostopa« in nimata uredniške povezave. Urednik vidi povezavo in obrazec. Pri pripravljenem blokiranem računu preveri zavrnjeno prijavo oziroma preusmeritev. Neposredni klic akcije po vlogah je že pokrit z avtomatiziranimi testi US09-06. |
| B02 · KS-01 | Kot urednik išči z delom imena in nato priimka, tudi z drugačno velikostjo črk in robnimi presledki. Preveri prazen rezultat. Izberi igralca in preveri klub, predizpolnjeni status ter opombo. Nastavi poškodbo, nato kazen. Po vsakem zapisu preveri potrditev in shranjene vrednosti po ponovnem odprtju. Pri hitrem dvakratnem kliku preveri začasno onemogočeno oddajo in izbiro. |
| B03 · KS-02 | Vnesi 100 znakov, tudi niz s šumniki in emoji. Preveri števec in uspešen zapis. Dodaj 101. znak in preveri sporočilo, nedostopno oddajo ter ohranitev zadnje shranjene vrednosti po ponovnem odprtju. |
| B04 · KS-05, KS-06 | Kot menedžer odpri katalog s filtri in `/postava?krog=<številka>`. Po urednikovi spremembi znova naloži bralne podatke. Preveri razliko med poškodbo in kaznijo brez barve, pravilni opombi ter soobstoj s kapetansko oznako. Preveri tudi opozorilni status brez opombe. |
| B05 · KS-06 | Na obeh zaslonih odpri opombo z miško in premakni kazalec na besedilo. S Tab preveri vidni fokus in odprtje, z Enter ali preslednico aktivacijo ter z Escape zapiranje brez izgube fokusa. Na dotik odpri opombo s pritiskom na oznako. Na igrišču interakcija z oznako ne sme izbrati ali zamenjati igralca. |
| B06 · KS-07, KS-08 | Dva začetna igralca označi z različnima opozorilnima statusoma in tretjega na klopi. Povzetek vsebuje samo začetni imeni po mestih. Zamenjaj igralca s klopi in preveri takojšen popravek imen. V zaklenjenem oziroma prejšnjem krogu preveri oznake, dostopne opombe in povzetek, urejanje in shranjevanje pa sta onemogočena. |
| B07 · KS-07–09 | Pusti odprto menedžerjevo postavo, naredi veljavno neshranjeno menjavo in določi drugega kapetana. V ločeni seji spremeni status. Če je na voljo osvežitev strežniških podatkov na isti strani, ki ohrani nameščeno komponento, potrdi nov status in opombo ob ohranjenih mestih, kapetanu in možnosti shranjevanja. Celotna osvežitev zavihka znova naloži komponento. Če mehke osvežitve brez shranjevanja ni mogoče sprožiti, označi ta brskalniški korak kot neizveden in navedi obstoječi avtomatizirani test US09-09. Nato preveri normalen tok shranjevanja in prikaz shranjene postave. |
| B08 · KS-09 | V uredniški seji vrni opozorjene začetne igralce na »Na voljo«. Preveri onemogočeno polje opombe in potrditev. Ob ponovnem odprtju je opomba prazna. Ob ponovni navigaciji menedžerja oznaka izgine v katalogu in postavi, ime izgine iz povzetka. Če ni več prizadetih začetnih igralcev, izgine celoten povzetek. |
| B09 · KS-05, KS-06 | Preveri približno 360 px in širok zaslon. Ime, oznaki, vidni fokus in opomba naj ostanejo čitljivi. Dolga opomba se prelomi, gumb je dosegljiv na dotik, kapetanska oznaka ostane vidna. Na ozkem zaslonu se tabela vodoravno pomika znotraj svoje regije. Preveri, da je tudi po pomiku opomba dosegljiva. |
| B10 · US-08 | V katalogu ponovi iskanje po priimku, kombinacijo kluba, pozicije in najvišje cene, čiščenje filtrov ter prazen rezultat. Preklopi smer razvrščanja za ceno, točke in formo. Sledi prejšnji in naslednji strani ter preveri ohranitev parametrov v URL-ju, obstoječi prikaz točk in forme ter vrnitev na prvo stran po spremembi filtrov. |

Če je že pripravljeno namensko moštvo po prestopu, v B06 preveri še obstoječi prikaz postave, ko se njena sestava razlikuje od prejšnjega kroga. Za pripravo tega primera ne izvedi dodatnega prestopa brez potrditve.

Po testu uporabi zgornji postopek povrnitve. Zabeleži ID scenarija, vlogo, širino oziroma način vnosa, izid in morebitno odstopanje. Dopustni izidi so `uspel`, `ni uspel` in `neizveden`. Ob napaki sporoči fazo, vrsto in kodo, če je na voljo.
