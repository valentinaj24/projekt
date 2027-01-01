# PrvihXI

Spletna fantasy nogometna igra za slovensko Prvo ligo z zasebnimi ligami med prijatelji.

Menedžer v okviru proračuna sestavi moštvo iz resničnih nogometašev Prve lige, pred vsakim krogom izbere postavo in kapetana ter zbira točke glede na nastope igralcev na resničnih tekmah. Statistika tekem se med tekmo samodejno uvaža iz zunanjega API-ja, urednik jo po tekmi preveri in potrdi, sistem pa obračuna krog in posodobi lestvice zasebnih lig.

## Tehnologije

| Področje | Tehnologije |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Backend | Next.js Server Actions in Route Handlers (REST API), Node.js, TypeScript, worker z `node-cron` |
| Podatkovna baza | PostgreSQL, Prisma ORM |
| Avtentikacija | Better Auth (e-pošta in geslo, seje v bazi) |
| Lokalni MCP strežnik | Node.js 22, TypeScript, uradni MCP SDK, Zod, prenos prek `stdio` |
| Preverjanje | ESLint in TypeScript, Vitest s pokritostjo V8, `node:test` za MCP |
| Produkcija | Aplikaciji na Renderju, PostgreSQL na Neonu |
| CI/CD | GitHub Actions, GitHub Container Registry (GHCR), Render |
| Zunanje storitve | API-Football, SMTP (lokalno Mailpit) |
| Lokalni razvoj | Docker Desktop, Node.js, pnpm, Git in GitHub |

## Struktura repozitorija

```
projekt/
├── frontend/   # Next.js aplikacija (uporabniški vmesnik in Server Actions)
├── backend/    # poslovna logika, dostop do baze (Prisma) in worker
├── mcp-server/ # lokalni MCP strežnik, HTTP odjemalec in testi protokola
├── docs/       # dokumentacija, ADR-ji in specifikacije v specs/
├── .agents/    # projektni veščini za funkcionalnosti in teste
├── .codex/     # projektne nastavitve agenta, pravila, hook in MCP
└── .github/workflows/ # CI/CD
```

## Lokalni zagon

### Predpogoji

- [Node.js](https://nodejs.org) 22
- [pnpm](https://pnpm.io) 12.21.0 (`npm install -g pnpm@12.21.0`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), ki mora med razvojem teči
- Git

### Prvi zagon

```bash
# 1. kloniraj repozitorij
git clone https://github.com/valentinaj24/projekt.git
cd projekt

# 2. nastavitve okolja
cp .env.example .env
# V .env nastavi BETTER_AUTH_SECRET in SEED_PASSWORD
# SEED_PASSWORD mora vsebovati najmanj 8 znakov

# 3. zaženi bazo PostgreSQL in Mailpit
docker compose up -d

# 4. namesti odvisnosti
pnpm install --frozen-lockfile

# 5. ustvari tabele v bazi in Prisma Client
pnpm db:migrate
pnpm db:generate

# 6. dodaj testne podatke (uporabniki, klubi, nogometaši, krogi)
pnpm db:seed

# 7. zaženi aplikacijo
pnpm dev
```

Aplikacija teče na http://localhost:3000, Mailpit (testna e-pošta) na http://localhost:8025.

### Testni uporabniki

Testne uporabnike ustvari ukaz `pnpm db:seed`.
Geslo se nastavi prek okoljske spremenljivke `SEED_PASSWORD`
v lokalni datoteki `.env` in mora vsebovati najmanj 8 znakov.

Testni uporabniki so namenjeni izključno lokalnemu razvoju.
Produkcijska gesla so ločena od lokalnih testnih gesel
in niso shranjena v repozitoriju.

Seed uporabi geslo samo pri registraciji novih računov. Ponovni zagon ohrani gesla in vloge obstoječih računov. Če se vloga razlikuje od pričakovane, se seed ustavi. Sprememba `SEED_PASSWORD` ne ponastavi gesel.

Seed zaženi samo lokalno z nenastavljenim `NODE_ENV` ali vrednostjo `development`. Povezava mora uporabljati `postgresql://` ali `postgres://`, gostitelja `localhost`, `127.0.0.1` ali `[::1]`, izrecna vrata `5432` ali `5433` in bazo `prvihxi`. Edini dovoljeni parameter je `?schema=public`. Seed pred zapisom na strežniku preveri ime baze in shemo `public`. Ne uporabljaj tunela do oddaljene baze. V produkciji ne nastavljaj `SEED_PASSWORD`.

| E-pošta | Vloga |
|---|---|
| `menedzer@prvihxi.si` | menedžer |
| `urednik@prvihxi.si` | urednik statistike |
| `admin@prvihxi.si` | administrator |

Seed ustvari tudi razpored 9 krogov glede na datum zagona: 1. krog je bil prejšnji vikend (rok je že potekel), 2. krog je ta vikend, nato vsak teden en krog. Za svež razpored lahko **izključno lokalno razvojno bazo** ponastaviš z ukazom `pnpm --filter backend exec prisma migrate reset` in nato znova zaženeš `pnpm db:seed`. Ponastavitev izbriše vse podatke. Pred ukazom preveri cilj povezave. Produkcijske baze nikoli ne ponastavljaj.

### Uporabni ukazi

| Ukaz | Kaj naredi |
|---|---|
| `pnpm dev` | zažene aplikacijo v razvojnem načinu |
| `pnpm db:migrate` | uporabi nove migracije (ob spremembi `schema.prisma` ustvari novo) |
| `pnpm db:generate` | ponovno ustvari Prisma Client |
| `pnpm db:seed` | doda lokalne testne uporabnike, klube, nogometaše in razpored 9 krogov; zahteva SEED_PASSWORD in lokalno podatkovno bazo (ponovni zagon ne ustvari dvojnikov) |
| `pnpm db:studio` | odpre pregled baze v brskalniku |
| `pnpm lint` | zažene ESLint za aplikacijo in preveri tipe paketa MCP |
| `pnpm test` | zažene Vitest za frontend in backend ter `node:test` za MCP |
| `pnpm --filter @prvihxi/mcp-server build` | zgradi lokalni MCP strežnik |
| `pnpm --filter @prvihxi/mcp-server test` | zgradi in preizkusi paket MCP |
| `docker compose down` | ustavi bazo in Mailpit (podatki ostanejo) |

### Pogoste težave

- **`Module not found: Can't resolve './generated/prisma/client'`**: Prisma Client še ni ustvarjen. Poženi `pnpm db:generate`.
- **Napaka pri povezavi z bazo (`ECONNREFUSED` ali `Can't reach database server`)**: Docker Desktop ne teče ali baza ni zagnana. Poženi `docker compose up -d`.
- **`zsh: command not found: pnpm`**: pnpm 12.21.0 namesti z `npm install -g pnpm@12.21.0`.

## Dokumentacija

- [01 – Zasnova rešitve](docs/01-zasnova-resitve.md)
- [02 – Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [03 – Podatkovni model](docs/03-podatkovni-model.md)
- [04 – Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [05 – Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [06 – Wireframes](docs/06-wireframes.md)
- [Arhitekturne odločitve (ADR)](docs/adr/)

## Način dela

Razvoj poteka po strategiji GitHub Flow: vsaka sprememba nastane v svoji veji in se v `main` združi prek pull requesta. Veja `main` je zaščitena.


## CI/CD

![CI/CD Pipeline](https://github.com/valentinaj24/projekt/actions/workflows/ci-cd.yml/badge.svg)

### Nameščena aplikacija

Aplikacija PrvihXI je javno dostopna na povezavi:

https://prvihxi-docker.onrender.com

### Faze CI/CD cevovoda

CI/CD cevovod je implementiran z GitHub Actions in vključuje štiri faze:

- **Lint** zažene ESLint za frontend in backend ter `tsc --noEmit` za paket MCP.
- **Build** generira Prisma Client, zgradi MCP in aplikacijo Next.js ter pripravi in preveri samostojni produkcijski artefakt aplikacije.
- **Test** generira Prisma Client, zažene Vitest s pokritostjo za frontend in backend ter zgradi in preizkusi MCP, vključno s protokolom `stdio`. Objavi poročili o pokritosti aplikacijskih paketov.
- **Deploy:** po uspešno zaključenih fazah lint, build in test se ob potisku na vejo `main` prenese artefakt iz faze build, pripravi Docker slika in objavi v GitHub Container Registry (GHCR). Namestitev na Render se samodejno sproži prek Deploy Hooka.

Cevovod se sproži ob pull requestih za vejo `main` in ob potisku sprememb na vejo `main`. Faza deploy se izvaja samo ob potisku na `main`.

Opravila lint, build in test uporabljajo Node.js 22, pnpm 12.21.0 in namestitev iz zaklepne datoteke. MCP strežnik se zažene lokalno iz Codexa. Artefakt za Render vsebuje aplikacijo Next.js z uredniškim HTTP API-jem.

Veja `main` je zaščitena z obveznimi preverjanji `lint`, `build` in `test`, zato združitev pull requesta ni dovoljena, če katero od preverjanj ni uspešno.

## Agentno programiranje

PrvihXI uporablja OpenAI Codex CLI za delo v terminalu. Agent pregleda projektno dokumentacijo in kodo, pripravi načrt sprememb, izvede dogovorjene naloge in zažene preverjanja v okviru dovoljenj delovnega prostora. Preverjeni različici Codex CLI na Windows sta `0.172.0` in `0.174.0`. Za projektna preverjanja uporabi Node.js 22 in pnpm 12.21.0, skladno s CI.

### Namestitev in zagon

Codex CLI namesti globalno. V terminalu se prijavi s `codex login`, nato iz korena repozitorija zaženi agenta s projektno konfiguracijo. [Uradna navodila za namestitev Codex CLI](https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex)

```powershell
npm install -g @openai/codex@latest
codex --version
codex login
codex --strict-config -c features.code_mode=false
```

Projektni zagon uporablja neposredni `apply_patch`, da hook prejme povzetek urejenih datotek.

### Navodila, veščini in omejitve

- [AGENTS.md](AGENTS.md) določa strukturo repozitorija, konvencije TypeScript, delo v ločeni veji, projektne ukaze, zahtevana preverjanja ter omejitve ravnanja s podatki in konfiguracijo.
- [`$add-feature`](.agents/skills/add-feature/SKILL.md) vodi pregled uporabniške zgodbe, arhitekturnih odločitev in obstoječe kode, razdelitev odgovornosti ter povezavo izvedbe s kriteriji sprejemljivosti.
- [`$write-tests`](.agents/skills/write-tests/SKILL.md) določa pripravo ciljnih primerov v Vitestu, enotsko preverjanje brez baze ter zagon celotnega nabora in pokritosti. Veščini lahko prikličeš po imenu v navodilu agentu.
- [.codex/config.toml](.codex/config.toml) uporablja profil `prvihxi` z dovoljenjem za pisanje v delovnem prostoru, onemogočenim omrežjem v peskovniku in prepovedjo branja `.env`, `.env.*`, `*.pem` in `*.key`. Privzeti `approval_policy = "never"` preprečuje zahteve za razširitev dovoljenj.
- [.codex/rules/default.rules](.codex/rules/default.rules) prepoveduje navedene oblike `rm -rf`, prisilnega potiska in `git reset --hard` ter za `Remove-Item` določa zahtevo za odobritev. Pravila predpon so bila preverjena z `codex execpolicy check`. Pokrivajo zapisane predpone. Tehničnega zavračanja branja zaupnih datotek pri tem delu nismo preizkušali z odpiranjem teh datotek.
- [ESLint hook](.codex/hooks.json) ob dogodku `PostToolUse` za neposredni `apply_patch` požene [`lint-changed.mjs`](.codex/hooks/lint-changed.mjs) nad spremenjenimi datotekami JavaScript in TypeScript v obeh paketih. Pri US-08 je za preverjene izvorne datoteke poročal o nič napakah in opozorilih. Urejanje v PowerShellu ali zunanjem urejevalniku tega hooka ne sproži. Celotni `pnpm lint` in `pnpm test` sta samostojni preverjanji. Po spremembi definicije hooka ga preglej z `/hooks`.

### Preverjanje s Playwright MCP

Projekt zažene `@playwright/mcp@0.0.86` z možnostma `--headless` in `--isolated`. Povezava je bila preverjena na nameščeni aplikaciji PrvihXI z orodji `browser_navigate`, `browser_snapshot`, `browser_wait_for` in `browser_console_messages`. Za posamezne klice, ki potrebujejo odobritev, [AGENTS.md](AGENTS.md) opisuje ločen zagon z odobritvijo na zahtevo. Pri US-08 je uporabnica scenarije v brskalniku preverila ročno. Avtomatizirani testi strani uporabljajo strežniško upodabljanje z nadomestki za sejo in podatkovni modul.

### Specifikacijsko voden razvoj US-08

1. [`spec.md`](docs/specs/001-iskanje-nogometasev/spec.md) opredeli samostojni katalog nogometašev, obseg in kriterije KS-01–KS-12.
2. [`plan.md`](docs/specs/001-iskanje-nogometasev/plan.md) razdeli delo na domensko logiko, branje iz PostgreSQL in strežniški prikaz ter zabeleži potrjene odločitve o formi, iskanju in vrstnem redu.
3. [`tasks.md`](docs/specs/001-iskanje-nogometasev/tasks.md) razdeli izvedbo na T01–T11. Načrt, naloge in posamezne faze je uporabnica potrdila pred nadaljevanjem. Matrika kriterijev loči ročne potrditve, avtomatizirane teste in pregled kode.

### Rezultati in znane omejitve US-08

- Uspešni so bili `pnpm lint`, preverjanje tipov obeh paketov in vseh 118 testov Vitest, od tega 101 v backendu in 17 v frontendu. Poročilo V8 za module strani `/nogometasi` kaže 100 % pokritost vrstic in 88,9 % pokritost vej.
- PostgreSQL preizkus T06 v namenski bazi `prvihxi_test` je potrdil 33 točk in formo 2,0 ter 0 točk in formo 0,0. Izmerjeni klic je trajal 29,8 ms in prebral 3.152 od 3.792 nastopov. Ocenjena velikost projekcij v JSON je bila 271.501 B. Prvi ročni vnos prijavnih podatkov je povzročil `P2010` in `28P01`. Uspel je lokalni zagon z obstoječim povezovalnim nizom, pri katerem se je v podprocesu zamenjalo samo ime baze. [Postopek in rezultati T06](docs/specs/001-iskanje-nogometasev/t06-preverjanje.md)
- Ročni preizkus je potrdil osnovne tokove za menedžerja, zavrnitev urednika in administratorja, preusmeritev neprijavljenega uporabnika, zgodovino brskalnika, vidni fokus in ozek prikaz. Nekateri robni primeri, denimo blokirana seja ter ponastavitev na prvo stran iz druge strani, imajo avtomatizirano potrditev. [Matrika kriterijev](docs/specs/001-iskanje-nogometasev/tasks.md#pregled-kriterijev-t10-in-t11)
- Uporabnica je lokalno uspešno izvedla produkcijski `pnpm build`, vključno s preverjanjem TypeScript in dinamično potjo `/nogometasi`. Konfiguracija Next.js med gradnjo bere korenski `.env`, zato agent gradnje v omejenem okolju ni izvajal. V peskovniku je bil pri zagonu `tsx` zabeležen tudi `uv_os_get_passwd`, zato je integracijski preizkus potekal v uporabničinem terminalu.

### Specifikacijsko voden razvoj US-09

US-09 uredniku omogoča urejanje statusa in opombe nogometaša. Menedžer vidi status v katalogu in postavi ter povzetek odsotnosti v postavi.

1. Specifikacija določa uredniški potek, prikaz menedžerju in kriterije sprejemljivosti. [Specifikacija](docs/specs/002-status-nogometasa/spec.md)
2. Načrt opiše aditivno migracijo, skupna poslovna pravila, uredniški zapis in dostopni prikaz. [Tehnični načrt](docs/specs/002-status-nogometasa/plan.md)
3. Naloge US09-01–US09-12 povežejo izvedbo s preverjanji. Evidenca vključuje uspešen integracijski test v namenski bazi in lokalno produkcijsko gradnjo uporabnice. Osnovni brskalniški tok je bil ročno potrjen. Dodatni scenariji in zagon Playwright MCP so evidentirani kot neizvedeni. [Izvedbene naloge](docs/specs/002-status-nogometasa/tasks.md) · [Brskalniška evidenca](docs/specs/002-status-nogometasa/us09-11-preverjanje-v-brskalniku.md)

### Pregled skladnosti PR s specifikacijami in ADR-ji

[GitHub Agentic Workflow](.github/workflows/spec-adr-compliance.md) pregleda PR po združitvi v `main`. Ob zaprtju brez združitve se pregled preskoči. Pri PR-jih iz razcepov lahko GitHub omeji dostop do skrivnosti in pisanje prijav. Za Copilot mora biti v GitHub Actions nastavljena skrivnost `COPILOT_GITHUB_TOKEN`. Vrednosti ne zapisuj v repozitorij.

Agent bere kodo in podatke PR. Ob potrjenih odstopanjih Safe Outputs ustvari eno skupno prijavo za PR. Ob nejasnih zahtevah povzetek označi vrzeli. [Načrt in prevajanje](docs/specs/007-spec-adr-compliance/plan.md) · [Kontrolni primeri](docs/specs/007-spec-adr-compliance/tasks.md) · [Generirani workflow](.github/workflows/spec-adr-compliance.lock.yml)

### Lastni MCP strežnik PrvihXI

Codex prek `stdio` zažene lokalni paket `@prvihxi/mcp-server`. Strežnik z namenskim računom v vlogi `urednik` dostopa do aplikacije izključno prek HTTP API-ja. Ponuja `search_players`, `get_player_status`, `update_player_status` in statični vir `prvihxi://model/nogometas`. [Navodila za zagon, uporabo in teste](mcp-server/README.md)

Pri MCP-07 so uspeli `pnpm lint`, `pnpm test` in `pnpm build`. Gradnja je izpisala opozorili Better Auth o privzeti skrivnosti in manjkajočem osnovnem URL-ju. Pri poznejšem dokumentacijskem pregledu sta uspela `pnpm lint` in `pnpm test` z 271 uspešnimi testi (147 backend, 108 frontend, 16 MCP) in enim preskočenim integracijskim testom. [Evidenca MCP-07](docs/specs/003-mcp-server/tasks.md#evidenca-mcp-07)

Lokalni preizkus MCP-09 je potrdil iskanje, branje, odobren zapis in obnovitev začetnega statusa ter opombe v namenski bazi. Produkcijski preizkus MCP-10 ni bil izveden. [Specifikacija](docs/specs/003-mcp-server/spec.md) · [Načrt](docs/specs/003-mcp-server/plan.md) · [Naloge in evidenca](docs/specs/003-mcp-server/tasks.md)
