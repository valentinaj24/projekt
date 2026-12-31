# Preverjanje PrvihXI v Chromiumu

[Specifikacija](../docs/specs/004-e2e-ci-cd/spec.md) · [Dokazi in odprta preverjanja](../docs/specs/004-e2e-ci-cd/tasks.md)

## Lokalni zagon

V korenu projekta uporabljamo Node.js 22, pnpm 12.21.0 in lokalni Docker z Linux vsebniki. Za prvo namestitev uporabimo `pnpm install --frozen-lockfile`, `pnpm exec playwright install chromium` in po potrebi `docker --context default pull postgres:17`. Zaganjalnik sam generira začasni Prisma Client. Preverjanje tipov v izvorni kopiji predvideva že generiranega odjemalca backenda.

```powershell
pnpm e2e:typecheck
pnpm exec playwright test --list
docker --context default image inspect postgres:17 --format '{{.Id}}'
Get-NetTCPConnection -LocalPort 3100,55432 -State Listen -ErrorAction SilentlyContinue
```

Pričakujemo natanko pet testov in prosti vrati. Vsak spodnji ukaz ustvari svojo delovno kopijo, zgradi aplikacijo in zažene nov začasni PostgreSQL 17 na 127.0.0.1:55432. Obstoječega razvojnega strežnika, seeda ali Compose ne potrebujemo.

```powershell
pnpm e2e testi
if ($LASTEXITCODE -ne 0) { throw "Običajni zagon ni uspel." }
pnpm e2e obratno
if ($LASTEXITCODE -ne 0) { throw "Obratni zagon ni uspel." }
```

Pri vsakem zagonu preverimo novi ID, prazno bazo `prvihxi_e2e`, shemo `public`, vlogo, različico strežnika in seznam šestih migracij. Za migracije vnesemo celoten prikazani ID. Po potrditvi zgodovine, stolpca opombe in 13 praznih tabel vnesemo `PODATKI <ID>` z istim ID-jem. Prazen vnos prekine nadaljevanje. Poverilnic ne vnašamo in ne kopiramo v dnevnike.

Prvi vrstni red je 01 → 05, drugi 05 → 01. Vsak scenarij uporablja novo okno brskalnika in svoj proces Next.js na http://127.0.0.1:3100 zaradi omejitve števila prijav na isti naslov. En delavec izvede vsak scenarij enkrat. Poročevalec zahteva en sam uspešen rezultat s pričakovano oznako. Po obeh zagonih preverimo 5/5, stanje Žana Brezarja brez opombe, 13 praznih tabel, kodo 0 in sprostitev virov.

```powershell
docker --context default ps -a --filter "name=prvihxi-e2e-"
Get-NetTCPConnection -LocalPort 3100,55432 -State Listen -ErrorAction SilentlyContinue
Get-ChildItem $env:TEMP -Directory -Filter 'prvihxi-e2e-*'
Get-ChildItem test-results -Recurse -Filter *.webm | Select-Object FullName, LastWriteTime
```

Lokalni posnetki ostanejo v `test-results/E2E-<oznaka>-<UUID>/`. Pri uspehu se video izbriše. Prejšnje imenike ločimo po času. Ob napaki lahko lokalno pregledamo tudi sliko zaslona. Rezultatov ne dodajamo v Git.

## Pull request v main

Opravilo [e2e](../.github/workflows/ci-cd.yml) ima omejitev 20 minut in pravico `contents: read`. Uporabi artefakt `prvihxi-build` iz istega zagona. Gradnja za PR ustvari naključno geslo samo za storitev PostgreSQL 17. Izvajalnik poveže vrata 5432 na lokalnem naslovu in ob koncu odstrani storitev. Če gradnja ni uspešna, preverjanje ne more uspeti.

Zaganjalnik sprejme način CI le za opravilo e2e na Linuxu ob PR v main. ID posreduje GitHub prek `job.services.postgres.id`. Preverimo sliko, ID, vezavo vrat, naslov in identifikator strežnika prek Dockerja in iste povezave kot pri migracijah. Samodejni potrditvi sta vezani na ta ID. Veljajo enake omejitve cilja, kontrolnih vsot in začetnega stanja kot lokalno.

Pred razširitvijo preverimo imena in cilje povezav arhiva. Zaženemo `runtime/frontend/server.js` s statičnimi datotekami. Ker ta gradnja nima lokalne diagnostične predloge, pred testi preverimo prijavo obeh vlog, pravice, ID igralca tega zagona prek uredniškega API-ja in odjavo. Odjemalec priprave preveri tudi identiteto baze in klub pred vsakim zagonom strežnika.

Koraki E2E-01 do E2E-05 sprožijo scenarije prek istega zaganjalnika. V začasni mapi izvajalnika si podajajo oznake zahtev in izidov. Računi ostanejo v pomnilniku in jih delavci dobijo po IPC. Napaka priprave prepreči izvajanje scenarijev. Neuspešen test vrne neuspeh svojega koraka, ostali se izvedejo, če zagon ni preklican. Zaganjalnik v bloku `finally` povrne podatke tudi ob delni pripravi. Povzetek zahteva pet uspehov. Deploy ostaja omejen na push v main in odvisen od lint, build in test.

## Rezultati in komentar

V povzetku zagona pregledamo izide in povezavo do artefakta `e2e-videos-<run_id>-<run_attempt>`, kadar obstaja. Hranimo samo datoteke WebM neuspešnih testov za sedem dni. Pri napaki pred snemanjem lahko video manjka. Slike, sledi, podatkovna baza in prijavni podatki niso del videoartefakta.

[Ločeni workflow](../.github/workflows/e2e-pr-comment.yml) se sproži po zaključku CI/CD Pipeline. Za prvi PR ga na privzeti veji še ni, zato preverimo rezultate neposredno v Actions. Po vključitvi v main bo mogoče na naslednjem PR preveriti ustvarjanje in posodobitev istega komentarja. Komentator ne prevzame kode PR, predpomnilnika ali vsebine artefaktov. Uporabi samo metapodatke GitHuba, preveri izvor, odprti PR, trenutni SHA in poskus ter ob nejasni povezavi ne piše. Obveznost preverjanja za združitev se nastavlja ločeno.
