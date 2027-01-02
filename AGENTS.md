# Navodila za delo v repozitoriju PrvihXI

## 1. Opis projekta

PrvihXI je spletna fantasy nogometna igra za slovensko Prvo ligo. Menedžerji sestavljajo moštva, izbirajo postavo in kapetana ter opravljajo prestope. Pravila igre povezujejo točke z nastopi na resničnih tekmah.

Projekt uporablja pnpm workspace, Next.js (App Router in Server Actions), React, strogi TypeScript, Tailwind CSS, PostgreSQL, Prisma, Better Auth, ESLint in Vitest. Frontend in backend delujeta znotraj iste aplikacije Next.js. Frontend uvaža poslovno logiko iz lokalnega paketa `backend`, ki nima samostojnega strežniškega zagona.

## 2. Struktura projekta

- `frontend/` vsebuje poti in Server Actions v `src/app/`, skupne komponente v `src/components/` ter pomožne funkcije v `src/lib/`.
- `backend/` vsebuje poslovno logiko, dostop do baze in strežniško konfiguracijo Better Auth.
- `backend/prisma/` vsebuje shemo PostgreSQL, migracije in seed.
- `mcp-server/` je lokalni paket `@prvihxi/mcp-server`. V `src/` so vstopna točka `stdio`, orodja, sheme, statični vir in HTTP odjemalec. `test/` vsebuje teste odjemalca in protokola, `dist/` pa izhod gradnje.
- `docs/` vsebuje zasnovo, funkcionalni obseg, podatkovni model, arhitekturo, uporabniške zgodbe in wireframe.
- `docs/adr/` vsebuje arhitekturne odločitve.
- `.github/workflows/` vsebuje GitHub Actions konfiguracijo CI/CD.

## 3. Razvojni ukazi

Uporabljaj **Node.js 22** in **pnpm 12.21.0**, skladno s CI. Ukaze izvajaj iz korena repozitorija.

| Opravilo | Ukaz |
| --- | --- |
| Namestitev obstoječih odvisnosti po zaklepni datoteki | `pnpm install --frozen-lockfile` |
| Zagon lokalnega PostgreSQL in Mailpita | `docker compose up -d` |
| Generiranje Prisma Clienta | `pnpm db:generate` |
| Razvojni zagon aplikacije | `pnpm dev` |
| Gradnja aplikacije | `pnpm build` |
| ESLint frontenda in backenda ter preverjanje tipov MCP | `pnpm lint` |
| Lint frontenda | `pnpm exec eslint frontend` |
| Lint backenda | `pnpm exec eslint backend` |
| Testi vseh treh paketov | `pnpm test` |
| Testi frontenda | `pnpm --filter frontend test` |
| Testi backenda | `pnpm --filter backend test` |
| Gradnja MCP | `pnpm --filter @prvihxi/mcp-server build` |
| Gradnja in testi MCP | `pnpm --filter @prvihxi/mcp-server test` |

Lokalni zagon predvideva pripravljeno okolje in podatkovno bazo z obstoječo shemo. Upoštevaj omejitve v razdelku 7.

## 4. Projektna dokumentacija

- [Uporabniške zgodbe in kriteriji sprejemljivosti](docs/05-uporabniske-zgodbe.md)
- [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [Podatkovni model](docs/03-podatkovni-model.md)
- [Wireframi](docs/06-wireframes.md) in [slike](docs/wireframes/)
- [Arhitekturne odločitve](docs/adr/)

Pred implementacijo nove funkcionalnosti preberi pripadajočo uporabniško zgodbo s kriteriji sprejemljivosti, funkcionalni obseg in arhitekturo. Za spremembe podatkov preberi tudi podatkovni model, za spremembe vmesnika pa pripadajoče wireframe. Pred arhitekturno spremembo preberi opis arhitekture in vse ADR-je, na katere sprememba vpliva.

Pri specifikacijsko vodenem razvoju sledi zaporedju `spec.md` → `plan.md` → `tasks.md` → implementacija → preverjanje. Specifikacijo, načrt in naloge potrdi z uporabnikom pred prehodom v naslednjo fazo. Dogovorjene faze izvedbe potrjuj sproti in skupaj preglej dokaze za kriterije sprejemljivosti.

### Delo iz GitHub Issues

Pred implementacijo preveri dejanski Issue Type na GitHubu in natanko eno oznako velikosti na issueju. Ob manjkajočih, nedostopnih ali nasprotujočih si podatkih ustavi delo in zahtevaj pojasnilo človeka. Za vsak issue uporabi ločeno razvojno vejo in en PR v main s povezavo `Closes #številka`.

- Bug ali Task s `size:small` omeji na zahtevano spremembo, dodaj ciljne teste in preveri rezultat.
- Bug ali Task s `size:large` zahteva načrt in seznam preverjanj pred implementacijo.
- Za vsak Feature pred implementacijo pripravi spec.md, plan.md in tasks.md sorazmerno velikosti. Upoštevaj potrditve iz razdelka 4.

Implementator ne sme ocenjevati ali odobriti lastnega dela. Samodejno združevanje majhnih Bug in Task zahteva formalni APPROVED neodvisnega GitHub Copilota za zadnji SHA. Pullfrog implementira. Feature, size:large, needs-human in občutljivi posegi, vključno s spremembami avtomatizacije, zahtevajo človeško odobritev zadnjega SHA in ročno združitev. Ločeni pregledovalec za zadnji SHA preveri pravilnost, sprejemne kriterije, teste, varnost, specifikacije in ADR-je po postopku 008 (`docs/specs/008-ai-issue-automation/README.md`). Vsak nov commit zahteva nov pregled. Samodejne popravke sme sprožiti le omejevalnik iz postopka 008. Obhod zaščite veje main ali oznake needs-human je prepovedan.

## 5. Konvencije kodiranja

- Ohrani strogi TypeScript in strukturo obstoječih modulov. Uporabljaj `camelCase` za funkcije in spremenljivke, `PascalCase` za tipe in komponente ter `UPPER_SNAKE_CASE` za konstante.
- Ohrani slovenska domenska imena brez šumnikov v identifikatorjih ter slovenščino s šumniki v uporabniških sporočilih in opisih testov.
- Poimenuj datoteke komponent po komponentah, na primer `UrejanjePostave.tsx`. Pri poteh uporabljaj konvencije App Routerja, na primer `page.tsx`, `layout.tsx` in `actions.ts` ob pripadajoči poti.
- Poslovna pravila umeščaj v `backend/src/`. Ohrani glavni izvoz `backend` primeren za uporabo v brskalniku. Za podatkovno bazo in avtentikacijo uporabljaj ločene strežniške izvoze.
- V Server Actions preveri sejo, zahtevano vlogo in obliko vhodnih podatkov. Uporabi obstoječe funkcije iz `frontend/src/lib/seja.ts`, poslovno validacijo prepusti backendu in po uspešnem zapisu po potrebi pokliči `revalidatePath`.
- V zaščitenih Route Handlers preveri sejo in zahtevano vlogo, pri uredniškem zapisu pa tudi izvor zahteve. Preveri parametre poti in poizvedbe ter tip in obliko telesa pred poslovno validacijo v backendu. Uporabi ustrezne kode HTTP: 200 za uspeh, 400 za neveljaven vnos, 401 brez seje, 403 za zavrnjen dostop, 404 za manjkajoč zapis in 500 za nepričakovano napako brez razkrivanja podrobnosti.
- Teste aplikacije piši z Vitestom v datotekah `*.test.ts` ob modulih. Sledi vzorcu `describe`, `it` in `expect`. Za MCP uporabi `node:test` v `mcp-server/test/*.test.mjs`, nadomestni HTTP API in po potrebi dejanski podproces `stdio`.

## 6. Preverjanje kakovosti

- Pred oddajo sprememb samostojno izvedi `pnpm lint` in `pnpm test`. Pri spremembah aplikacijske kode izvedi tudi `pnpm build`.
- Ob spremembah paketa MCP izvedi `pnpm --filter @prvihxi/mcp-server build`.
- Če testi ali moduli, ki jih uvažajo, potrebujejo generirani Prisma Client, v čistem okolju CI po namestitvi odvisnosti in pred testi zaženi `pnpm db:generate`. Za generiranje uporabi neobčutljiv nadomestni `DATABASE_URL`. Privzeti testi naj ostanejo izvedljivi brez povezave z bazo.
- Odpravi napake, ki jih povzročijo tvoje spremembe, in ponovi potrebna preverjanja. Ob oddaji poročaj o izidih in navedi konkretno oviro za vsako neizvedeno preverjanje.
- Ne izključuj testov in ne spreminjaj pravil linterja zgolj zato, da preverjanja uspejo.
- Če gradnja ali zagon aplikacije potrebuje zaščiteni `.env`, uporabi neodvisna preverjanja, ki so izvedljiva v peskovniku. Gradnjo ali zagon nato izvede uporabnik lokalno. Njegov izid zabeleži ločeno od preverjanj agenta.
- Integracijske teste, ki zapisujejo podatke, izvedi v namenski testni bazi. Pred zapisom s strežniškim preverjanjem potrdi ime baze in pričakovano začetno stanje. V diagnostični izpis vključi fazo, vrsto in kodo napake, brez surove izjeme ali prijavnih podatkov.
- Pred pripravo namenskih podatkov preveri, ali obstoječi nabor omogoča veljaven uporabniški tok. Začasne zapise označi, pripravo izvedi transakcijsko, kjer je mogoče, in pred spremembo obstoječih vrstic shrani neobčutljiv posnetek za povrnitev. Povrnitev naj deluje tudi po delni pripravi. Po njej preveri začetno stanje.
- Pred uporabo migracije preveri dejanski cilj povezave, zgodovino migracij in čakajoči SQL. Prazna zgodovina ob obstoječi shemi zahteva pregled skladnosti pred morebitnim `migrate resolve --applied`. Zabeleži šele preverjene predhodne migracije. Pri aditivni migraciji preveri ohranitev podatkov in uvedbo sheme pred kodo, ki bere novo polje.
- Pri težavah s prijavo najprej primerjaj dejanski izvor aplikacije (protokol, gostitelj in vrata) s konfiguracijo Better Auth. Upoštevaj samodejni prehod razvojnega strežnika na druga vrata. Vsak HTTP 403 se trenutno lahko prikaže kot »Račun je blokiran«. Za diagnozo uporabi izvorno kodo odgovora, brez glav s piškotki ali prijavnih podatkov.

## 7. Varnost in omejitve

- Seed zahteva izrecno potrditev za lokalno razvojno bazo `prvihxi` in shemo `public`. Pred zapisom preveri dejanski cilj na strežniku. Oddaljene baze, tudi Neon prek tunela, so prepovedane. Vrednosti `SEED_PASSWORD` ne beri ali izpisuj. Za teste uporabi izmišljene podatke.

- Brez izrecne potrditve uporabnika ne spreminjaj migracij, Prisma sheme, CI/CD konfiguracije, konfiguracije okolja, Docker konfiguracije, avtentikacije ali avtorizacije.
- Ne dostopaj do datotek `.env`, zasebnih ključev, gesel ali žetonov.
- Ne izvajaj nevarnih ukazov, kot so `rm -rf`, `git push --force`, `git reset --hard` ali brisanje podatkovne baze.
- Ohrani obstoječe lokalne spremembe uporabnika v `docker-compose.yml`.
- Ne nameščaj novih odvisnosti brez potrditve uporabnika.

## 8. Git potek dela

- Delaj v ločeni veji in ne potiskaj sprememb neposredno na `main`.
- Spremembe se združujejo prek pull requesta.
- Ohrani uspešno izvajanje obstoječega CI/CD cevovoda. Opravila `lint`, `build` in `test` so obvezna preverjanja za `main`.

## Varnostne nastavitve in avtomatizacija agenta

- Projektna konfiguracija Codex CLI je v `.codex/config.toml`.
- Profil `prvihxi` omejuje dostop do datotek `.env`, `.env.*`,
  `*.pem` in `*.key` ter onemogoča omrežni dostop v peskovniku.
- Politika `approval_policy = "never"` preprečuje zahteve
  za razširitev dovoljenj.
- Pravila v `.codex/rules/default.rules` prepovedujejo določene
  nevarne ukaze, kot so `rm -rf`, `git push --force` in
  `git reset --hard`.
- Hook `PostToolUse` je definiran v `.codex/hooks.json`.
- Skripta `.codex/hooks/lint-changed.mjs` po `apply_patch` zažene ESLint samo za spremenjene datoteke JavaScript in TypeScript v `frontend/` in `backend/`.
- Codex zaženi iz korena repozitorija z ukazom
  `codex --strict-config -c features.code_mode=false`.
- Ob spremembi definicije hooka ga ponovno preglej in potrdi
  z ukazom `/hooks`.
- Hook ne nadomešča obveznega izvajanja `pnpm lint` in `pnpm test`.

### Omejitve in preverjanje

- Samodejni zagon hooka je bil uspešno preverjen na Windows
  z neposrednim orodjem `apply_patch`.
- Hook ne pokriva sprememb prek PowerShella ali zunanjih urejevalnikov.
- Pravila nevarnih ukazov so bila preverjena z `codex execpolicy check`,
  vendar ne pokrivajo vseh možnih oblik ukazov.
- Agent je prepoznal prepoved branja občutljivih datotek,
  dejanska tehnična zavrnitev branja pa ni bila praktično preverjena.

## Playwright MCP

- Projekt uporablja Playwright MCP (`@playwright/mcp@0.0.86`)
  za preverjanje spletnega uporabniškega vmesnika.
- Konfiguracija je v `.codex/config.toml` in ne vsebuje skrivnosti.
- Brskalnik se izvaja v izoliranem načinu brez grafičnega vmesnika.
- Za uporabo MCP orodij, ki zahtevajo odobritev, zaženi Codex z:
  `codex --strict-config -c features.code_mode=false -c 'approval_policy="on-request"'`.
- Odobri samo posamezne potrebne klice MCP orodij.
- Privzeta varnostna politika ostaja `approval_policy = "never"`.
- Povezava in uporaba strežnika sta bili uspešno preverjeni
  na nameščeni aplikaciji PrvihXI.
- Uporabljena orodja: `browser_navigate`, `browser_snapshot`,
  `browser_wait_for` in `browser_console_messages`.
- Začasne datoteke v `.playwright-mcp/` niso del repozitorija.

## Lastni MCP strežnik PrvihXI

- Pri razvoju funkcionalnosti s skillom `add-feature` preveri pogodbo uredniškega API-ja ter orodja in sheme MCP. Pri uporabi `write-tests` upoštevaj, da korenski testni ukaz zajema tri pakete in da testi MCP uporabljajo zgrajene module, lokalni nadomestni API in izmišljene poverilnice.
- Codex zažene lokalni proces prek `stdio`. MCP dostopa do aplikacije izključno prek HTTP(S) API-ja. Dostop do baze, avtorizacija in poslovna pravila so odgovornost aplikacije.
- `search_players` poišče nogometaše, `get_player_status` prebere status in opombo, `update_player_status` ju spremeni. Statični vir `prvihxi://model/nogometas` opisuje podatkovni model in je dostopen brez prijave.
- Za podatkovne klice uporabi odobren namenski račun z vlogo `urednik`. Uporabnik ob zagonu nastavi izvor in poverilnice procesa. Skrivnosti in sejni piškotki ne sodijo v konfiguracijo, pogovor ali izpise.
- Pred vsakim zapisom, tudi povrnitvijo, pridobi izrecno odobritev za cilj, ID in vrednosti. Za zahtevano odobritev klica uporabi začasno sejo `on-request` in odobri posamezni klic. Produkcijski preizkus zahteva posebno izrecno potrditev.
- Pred testnim zapisom prek strežniške povezave aplikacije preveri `current_database()` in `current_schema()` namenske testne baze. Preberi začetni status in opombo, shrani neobčutljiv posnetek in določi povrnitev. Po zapisu in povrnitvi vrednosti znova preberi. Ob nejasnem izidu najprej preveri stanje.
- [Navodila za zagon in primer zapisa s povrnitvijo](mcp-server/README.md)
