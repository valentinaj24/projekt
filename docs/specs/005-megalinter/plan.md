# 005 – Tehnični načrt analize PR

[Specifikacija](spec.md) · [Naloge](tasks.md) · [Arhitektura](../../04-arhitektura-in-tehnoloski-sklad.md)

**Predlog za potrditev.** Spodnje nastavitve so načrt. Slika, učinkoviti ukazi in pravila še niso bili zagnani.

## 1. Izhodišče

PrvihXI uporablja Node.js 22 in pnpm 12.21.0. Korenski `pnpm-workspace.yaml` povezuje `frontend`, `backend` in `mcp-server`. Skupni `pnpm-lock.yaml` ima obliko 9.0. Frontend uvaža lokalni paket `backend`. Next.js App Router vsebuje tudi strežniške akcije in uredniške Route Handlers. Pri analizi so zato pomembni tako `frontend/src/app/**/page.tsx` in komponente kot `actions.ts`, `route.ts`, `frontend/src/lib` in `backend/src`.

Zasnova sledi [ADR 0001](../../adr/0001-nextjs-za-frontend-in-backend.md), [0002](../../adr/0002-server-actions-namesto-rest-api.md) in [0003](../../adr/0003-poslovna-logika-v-mapi-backend.md). Odločitve 0004–0008 ne zahtevajo sprememb. Analiza ne potrebuje workerja, Prisma Clienta, PostgreSQL, sej ali Compose. Specifikaciji 001 in 002 opredeljujeta tipične strani in uredniške zapise, [003](../003-mcp-server/spec.md) pojasnjuje uredniški API, [004](../004-e2e-ci-cd/plan.md) pa že uvaja varno komentiranje.

Korenski `eslint.config.mjs` sestavi `@eslint/js` recommended in `typescript-eslint` recommended. `pnpm lint` že preverja frontend, backend in tipe MCP. Strožja pravila uvedemo v ločenem profilu samo za pregled sprememb. S tem obstoječi lint ohrani enak obseg in pomen.

## 2. Preverjena različica in parametri

Izberemo polno sliko [MegaLinter v9.5.0](https://github.com/oxsecurity/megalinter/releases/tag/v9.5.0) iz GHCR. Pred implementacijo preverimo in v workflow zapišemo nespremenljivi digest slike `ghcr.io/oxsecurity/megalinter:v9.5.0`. Ne uporabimo premikajoče se oznake ali stare slike z Docker Huba. Če varnostni pregled slike zahteva nadgradnjo, pred spremembo ponovimo spodnjo preverbo združljivosti.

| Uradni opis 9.5.0 | Vgrajena različica in način | Posledica |
|---|---|---|
| [TYPESCRIPT_ES](https://megalinter.io/9.5.0/descriptors/typescript_eslint/) | ESLint 10.3.0, `list_of_files` | Privzeto samo `.ts`. Izrecno dodamo `.tsx` in ime datoteke s ploščato konfiguracijo. |
| [COPYPASTE_JSCPD](https://megalinter.io/9.5.0/descriptors/copypaste_jscpd/) | JSCPD 4.1.1, `project` | Analizira podani imenik. Obseg omejimo pred zagonom. |
| [REPOSITORY_SEMGREP](https://megalinter.io/9.5.0/descriptors/repository_semgrep/) | Semgrep 1.163.0, `project` | Izrecno določimo pravila. Zanašanje na samodejno izbiro ne dokazuje pokritja štirih tehnologij. |
| [REPOSITORY_TRIVY](https://megalinter.io/9.5.0/descriptors/repository_trivy/) | Trivy 0.70.0, `project` | Pregleda celotni delovni imenik z manifesti in skupnim zaklepnim zapisom. |

[Konfiguracija 9.5.0](https://megalinter.io/9.5.0/configuration/) potrjuje `ENABLE_LINTERS`, `VALIDATE_ALL_CODEBASE`, `APPLY_FIXES`, `DISABLE_ERRORS` in `FAIL_IF_MISSING_LINTER_IN_FLAVOR`. Projektnih pregledovalnikov ni mogoče varno omejiti na diff s samim `VALIDATE_ALL_CODEBASE: false`, globalnim filtrom ali preklopom na `list_of_files`.

### Predvideno jedro korenske konfiguracije

```yaml
ENABLE_LINTERS:
  - TYPESCRIPT_ES
  - COPYPASTE_JSCPD
  - REPOSITORY_SEMGREP
  - REPOSITORY_TRIVY
VALIDATE_ALL_CODEBASE: true
APPLY_FIXES: none
DISABLE_ERRORS: false
FAIL_IF_MISSING_LINTER_IN_FLAVOR: true
TYPESCRIPT_ES_FILE_EXTENSIONS: [".ts", ".tsx"]
TYPESCRIPT_ES_CONFIG_FILE: eslint.megalinter.config.mjs
TYPESCRIPT_ES_ARGUMENTS: ["--max-warnings", "0", "--no-inline-config"]
COPYPASTE_JSCPD_ARGUMENTS: ["--min-lines", "8", "--min-tokens", "70", "--threshold", "5"]
REPOSITORY_SEMGREP_RULESETS: [".github/linters/prvihxi-semgrep.yml"]
REPOSITORY_SEMGREP_ARGUMENTS: ["--error", "--strict", "--metrics=off"]
REPOSITORY_TRIVY_ARGUMENTS: ["--include-dev-deps", "--severity", "HIGH,CRITICAL", "--exit-code", "1"]
```

Vrednost `true` pomeni vse datoteke **znotraj vnaprej omejenega vhoda**. Za vsak korak uporabimo eno dovoljeno ime prek okoljske nastavitve `ENABLE_LINTERS`. V preizkusu slike preverimo, da se je izvedel natanko zahtevani linter in da mu je MegaLinter posredoval predvidene argumente. Če izbor, pravila ali vhod niso dokazljivi, korak pade. Zgornji izvleček je namenjen zaganjalniku z omejenimi vhodi. Samostojni zagon v korenu bi imel drugačen obseg.

## 3. Dva vhoda in eno opravilo

En kratek pomočnik pripravi dva ločena začasna imenika pod `RUNNER_TEMP`. Vsak pregledovalnik dobi le svoj vhod in preverjene nastavitve. Poročila so ločena od vhoda.

1. Ob dogodku `pull_request` v `main` uporabimo checkout s `fetch-depth: 0` in `persist-credentials: false`. Preberemo konkretna SHA osnovne in izvorne revizije iz dogodka, preverimo obliko in obstoj obeh commitov ter izračunamo `git merge-base`. Če primerjava ni možna, priprava pade. Ne uporabimo razlike zadnjega commita ali privzete lokalne veje.
2. **Koda.** Uporabimo `git diff --name-only -z --diff-filter=ACMRT -M <merge-base> <head>`. Poti razčlenimo po ničelnem znaku, ohranimo oklepaje, oglate oklepaje in presledke poti Next.js. Iz drevesa `head` materializiramo samo običajne datoteke iz K01. Uporabimo ciljno ime preimenovanja. Zavrnemo prehode iz imenika, simbolne povezave, podmodule in neregularne vnose iz izbranega obsega. Ne izvajamo ukazov, sestavljenih iz imen datotek PR.
3. **Odvisnosti.** Vedno vzamemo celoten `pnpm-lock.yaml`, korenski `package.json`, `pnpm-workspace.yaml` ter manifeste `frontend`, `backend` in `mcp-server` iz istega `head`. Preverimo prisotnost obeh ciljnih uvoznikov v zaklepnem zapisu. Poti niso odvisne od diffa. Dodatnih lokalnih namestitev za Trivy ne potrebujemo.
4. Izločitve K01 uporabimo pred kopiranjem. Noben vhod ne vsebuje zgodovine Git, datotek okolja, zasebnih ključev, lokalnih nastavitev uporabnika ali poročil predhodnih korakov. Projektom PR ne dovolimo dodajanja lastnih izključitev, ukazov ali vtičnikov v pripravljena vhoda. JSCPD omejimo še z lastnim `--pattern` za TS in TSX, če so nastavitvene datoteke znotraj njegovega imenika. Semgrep mora pregledati tudi testne datoteke, kar preverimo s primerom v `*.test.ts`.
5. MegaLinter zaženemo s fiksno sliko v ločenih korakih istega opravila. Vhod je začasna kopija pod `/tmp/lint`. Ne priklapljamo Docker socketa, domačega imenika ali checkouta. Ne posredujemo žetonov GitHuba, podatkovne povezave, poverilnic ali produkcijskega okolja. Po koncu odstranimo samo lastne začasne podatke.

**Omejitev merjenja.** Pregled sprememb tu pomeni celotne spremenjene datoteke. JSCPD lahko najde podvojitev znotraj ene datoteke ali med več spremenjenimi datotekami. Ne more odkriti kopije iz nespremenjene datoteke, ki ni v vhodu. Primerjava posameznih vrstic z zgodovinskim izhodiščem bi zahtevala drugo zasnovo in ni del predloga.

## 4. Pravila in pragovi

### ESLint

Predvideni `eslint.megalinter.config.mjs` uvozi obstoječo ploščato konfiguracijo in za njo doda blok za TS in TSX. Za ločljivost uvozov zagotovimo preverjene korenske odvisnosti zunaj analiziranega imenika. Uporabimo zaklenjene različice iz zaupanja vredne osnovne revizije, namestitev z `--frozen-lockfile --ignore-scripts` in brez izvajanja skript PR. Ker projekt zahteva ESLint 10.15.x, slika pa vsebuje 10.3.0, prednostno uporabimo dokumentirani `TYPESCRIPT_ES_CLI_EXECUTABLE` s potjo do projektnega ESLinta v istem okolju kot profil. Preverimo dejansko različico, uvoz `typescript-eslint` in `--print-config` za primer TS in TSX. Vtičnikov v koren PR ne nameščamo dinamično.

| Pravilo | Predlagana nastavitev |
|---|---|
| [no-unreachable](https://eslint.org/docs/latest/rules/no-unreachable) | Izrecno `error` po priporočenih profilih |
| [no-ex-assign](https://eslint.org/docs/latest/rules/no-ex-assign), [no-useless-catch](https://eslint.org/docs/latest/rules/no-useless-catch), [no-unsafe-finally](https://eslint.org/docs/latest/rules/no-unsafe-finally) | `error` za prepis izjeme, nekoristni ponovni met in prekrito napako |
| [@typescript-eslint/no-unused-vars](https://typescript-eslint.io/rules/no-unused-vars/) | `error`, osnovni `no-unused-vars` izključen samo za TypeScript, da ne podvajamo ugotovitev |
| [complexity](https://eslint.org/docs/latest/rules/complexity) | `["error", 15]` s klasičnim štetjem poti |
| [no-restricted-syntax](https://eslint.org/docs/latest/rules/no-restricted-syntax) | En skupni seznam selektorjev nad sintaktičnim drevesom za štiri spodnje primere |

Meja 15 dopušča običajne validacijske veje Server Actions in poslovnih pravil. Nad njo zahtevamo razdelitev odgovornosti funkcije. To je začetni predlog, brez trditve o trenutni porazdelitvi v projektu.

- Prazen blok zazna `CatchClause[body.body.length=0]`. Tako tudi komentar brez obravnave ne zadostuje.
- Za nedokončano implementacijo preverimo `ThrowStatement` z `new Error` in natančno določenimi sporočili `TODO`, `Not implemented` ali `Ni implementirano`. Dodamo tudi neposredni klic `throw Error(...)`. Ne prepovemo vseh komentarjev TODO ali vseh metov izjem.
- Za preskoke preverimo `CallExpression` z objektom `test`, `it` ali `describe` in lastnostjo `skip`. Za izključno izvajanje uporabimo enako preverjanje za `only`. Preizkusimo tudi dostop prek dobesednega ključa v oglatih oklepajih. Vsaka skupina dobi svoje slovensko sporočilo.
- `runIf` ima drugo ime metode. Obstoječega preizkusa US-09, njegovega pogoja in nastavitev Vitesta ne spreminjamo. Ne izvajamo integracijskega testa. Preverjanja neposrednih klicev ne zagotavljajo zaznave vseh dinamičnih vzdevkov.

### JSCPD

Prag 5 % je začetna meja za delež podvojenih vrstic v izbranem naboru. Nizka meja spodbuja skupne funkcije za ponavljajoče se validacije. Minimalni blok 8 vrstic in 70 žetonov zmanjšuje vpliv kratkih uvozov, obrazcev in ogrodja testov v primerjavi s privzetima 5 in 50. Na majhnih PR je odstotek občutljiv, zato preverimo konkretne pare blokov in primere pod, na in nad mejo. Preverimo tudi omejitvi velikosti datotek JSCPD, da večji izbrani vhod ne izgine tiho. Pred dvigom praga zahtevamo meritve in pregled.

### Semgrep

Uporabimo majhen lokalni nabor `.github/linters/prvihxi-semgrep.yml` s pregledanimi pravili `languages: [typescript]`, `severity: ERROR`. [Semgrepova dokumentacija](https://docs.semgrep.dev/writing-rules/rule-syntax) potrjuje podporo za TS in TSX. Navedeni primeri so predlogi projektnih pravil, ne imena paketov iz registra.

| Okolje | Primer za zavrnitev | Pozitivna kontrola |
|---|---|---|
| TypeScript | Neposredna uporaba `eval` nad dinamičnim vhodom | Razčlenitev podatkov brez izvajanja kode |
| React | Nepreverjeni vhod v `dangerouslySetInnerHTML` | Izpis besedila z običajnim JSX |
| Next.js | `redirect` iz `next/navigation` ali `NextResponse.redirect` s ciljem neposredno iz parametra URL ali obrazca | Preusmeritev na konstantno lokalno pot |
| Node.js | `child_process.exec` ali `execSync` z ukazom, sestavljenim iz zunanjega vnosa | Fiksna izvršljiva datoteka in ločeni argumenti brez lupine |

Za pretok vhodov uporabimo omejene lokalne vzorce ali pravila s sledenjem izvoru podatkov znotraj funkcije. Dokumentirana sta `REPOSITORY_SEMGREP_RULESETS` in podpora Semgrep CLI za lokalni YAML prek `--config`. Pred prevzemom v CI v dejanski sliki potrdimo preslikavo lokalne poti, število naloženih pravil in varen neuspeh ob neveljavni konfiguraciji. Brez nepreverjenih imen oddaljenih zbirk ali nadomestitve z `auto`. Ta pregled ne dokazuje popolnosti avtorizacije ali varnosti vseh tokov med moduli.

### Trivy

[Opis integracije](https://megalinter.io/9.5.0/descriptors/repository_trivy/) prikazuje `trivy fs --scanners vuln,misconfig .`. Ohranimo vključeni `vuln` in dodamo argumente iz izvlečka brez drugega nasprotujočega se `--scanners`. Vhod vsebuje samo manifeste in zaklepni zapis. [Trivy 0.70 za Node.js](https://trivy.dev/docs/v0.70/guide/coverage/language/nodejs/) potrjuje podporo za pnpm v9 in potrebo po vključitvi razvojnih paketov. [Možnosti trivy fs](https://trivy.dev/docs/v0.70/guide/references/configuration/cli/trivy_filesystem/) omogočajo izhodno kodo in izbor resnosti.

Izberemo HIGH in CRITICAL zaradi vpliva na dobavno verigo in strežniški del aplikacije. Ne uporabimo `--ignore-unfixed`. V začasnem JSON-poročilu preverimo cilj pnpm in prisotnost paketov iz obeh uvoznikov, vključno z razvojnimi. Ne zadošča koda 0 brez prepoznanih paketov. Poročila ne predajamo privilegiranemu workflowu. Če obstoječe ranljivosti blokirajo prvi PR, jih evidentiramo in ločeno uskladimo odpravo. Praga ne znižamo samodejno.

## 5. Izvajanje, komentar in združevanje

V [CI/CD Pipeline](../../../.github/workflows/ci-cd.yml) dodamo neodvisno opravilo `megalinter` samo za PR v `main`. Obstoječi sprožilec že vključuje ta dogodek. Brez filtrov poti na ravni workflowa. Dovoljenje `contents: read`, brez `pull_request_target`, samodejnih popravkov, zapisovalnega žetona in dostopa do produkcijskega okolja. Uporabimo začasen gostovani izvajalnik. Nastavitve pregledovalnikov so izvršljiva vsebina. Po uvedbi jih jemljemo iz zaupanja vredne osnovne revizije. Prvi PR jih preveri v neprivilegiranem okolju po pregledu predlaganih nastavitev. Spremembe varnostne politike zahtevajo poseben pregled.

Koraki imajo vnaprej določena imena `Priprava MegaLinter`, `Izbor kode`, `TYPESCRIPT_ES`, `COPYPASTE_JSCPD`, `REPOSITORY_SEMGREP` in `REPOSITORY_TRIVY`. Izbor loči prazen nabor od napake. Uporabimo pogojni korak »Brez sprememb kode« kot dokaz za dovoljen preskok. Po uspešni pripravi z `!cancelled()` in preverjanjem ustreznega izida priprave omogočimo druge preglede tudi po napaki. Trivy ne pogojujemo s prisotnostjo TS. Končni povzetek z `always()` preveri vse zahtevane rezultate in zavrne vsak nepričakovan preskok. Brez `continue-on-error`. Ne spreminjamo odvisnosti `deploy` od `lint`, `build` in `test`.

Ponovno uporabimo vzorec [obstoječega komentatorja E2E](../../../.github/workflows/e2e-pr-comment.yml). V njem delimo preverjanje PR in dodamo ločen korak za MegaLinter, ki deluje tudi brez opravila E2E. Preverjanje cilja uporablja `actions: read` in `pull-requests: read`, objava samo `actions: read` in `pull-requests: write`. Brez checkouta ali obdelave datotek PR. Vsebina komentarja izhaja samo iz dovoljenih imen in stanj korakov trenutnega poskusa prek GitHub API. Podrobnosti so v dnevnikih, v komentarju so štiri vrstice in povezava do zagona. Ne izpisujemo kode, imen iz vhodnih datotek ali surovih izjem.

Pred objavo preverimo izvorni workflow in repozitorij, dogodek PR, odprto stanje, `main`, izvorni repozitorij, vejo, SHA, najnovejši zagon in poskus. Pri forku brez neposredne povezave zahtevamo enoličen zadetek. Pisanje je zaporedno po številki PR. Posodobimo samo komentar `github-actions[bot]` z oznako `<!-- prvihxi-megalinter-results -->`. Ob nejasnosti ne pišemo. Obstoječa oznaka E2E je ločena.

[Workflow run](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run) uporablja definicijo iz privzete veje. Prvi PR zato preveri opravilo in povzetek. Novo komentiranje preverimo po uvedbi definicije v `main`. Po prvem dejanskem zagonu in izrecni odobritvi skrbnika dodamo opaženo ime opravila med [obvezna preverjanja](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), preverimo neuspeh in uspeh ter ohranimo druge zahteve. Komentator nima odločilne vloge pri združevanju.
