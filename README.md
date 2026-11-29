# PrvihXI

Spletna fantasy nogometna igra za slovensko Prvo ligo z zasebnimi ligami med prijatelji.

Menedžer v okviru proračuna sestavi moštvo iz resničnih nogometašev Prve lige, pred vsakim krogom izbere postavo in kapetana ter zbira točke glede na nastope igralcev na resničnih tekmah. Statistika tekem se med tekmo samodejno uvaža iz zunanjega API-ja, urednik jo po tekmi preveri in potrdi, sistem pa obračuna krog in posodobi lestvice zasebnih lig.

## Tehnologije

| Področje | Tehnologije |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Backend | Next.js Server Actions, Node.js, TypeScript, worker z `node-cron` |
| Podatkovna baza | PostgreSQL, Prisma ORM |
| Avtentikacija | Better Auth (e-pošta in geslo, seje v bazi) |
| Zunanje storitve | API-Football, SMTP (lokalno Mailpit) |
| Lokalni razvoj | Docker Desktop, Node.js, pnpm, Git in GitHub |

## Struktura repozitorija

```
projekt/
├── frontend/   # Next.js aplikacija (uporabniški vmesnik in Server Actions)
├── backend/    # poslovna logika, dostop do baze (Prisma) in worker
└── docs/       # dokumentacija projekta
```

## Lokalni zagon

### Predpogoji

- [Node.js](https://nodejs.org) 20.9 ali novejši (priporočen je 24 LTS)
- [pnpm](https://pnpm.io): `npm install -g pnpm` ali `brew install pnpm`
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), ki mora med razvojem teči
- Git

### Prvi zagon

```bash
# 1. kloniraj repozitorij
git clone https://github.com/WoLfe7z/projekt.git
cd projekt

# 2. nastavitve okolja (v .env zamenjaj BETTER_AUTH_SECRET)
cp .env.example .env

# 3. zaženi bazo PostgreSQL in Mailpit
docker compose up -d

# 4. namesti odvisnosti
pnpm install

# 5. ustvari tabele v bazi in Prisma Client
pnpm db:migrate

# 6. dodaj testne podatke (uporabniki, klubi, nogometaši, krogi)
pnpm db:seed

# 7. zaženi aplikacijo
pnpm dev
```

Aplikacija teče na http://localhost:3000, Mailpit (testna e-pošta) na http://localhost:8025.

### Testni uporabniki

Ustvari jih ukaz `pnpm db:seed`. Vsi imajo geslo `geslo1234` in so namenjeni samo lokalnemu razvoju.

| E-pošta | Vloga |
|---|---|
| `menedzer@prvihxi.si` | menedžer |
| `urednik@prvihxi.si` | urednik statistike |
| `admin@prvihxi.si` | administrator |

Seed ustvari tudi razpored 9 krogov glede na datum zagona: 1. krog je bil prejšnji vikend (rok je že potekel), 2. krog je ta vikend, nato vsak teden en krog. Za svež razpored ponastavi bazo s `pnpm --filter backend exec prisma migrate reset` (izbriše vse podatke) in ponovno zaženi `pnpm db:seed`.

### Uporabni ukazi

| Ukaz | Kaj naredi |
|---|---|
| `pnpm dev` | zažene aplikacijo v razvojnem načinu |
| `pnpm db:migrate` | uporabi nove migracije (ob spremembi `schema.prisma` ustvari novo) |
| `pnpm db:generate` | ponovno ustvari Prisma Client |
| `pnpm db:seed` | doda testne uporabnike, klube, nogometaše in razpored 9 krogov (ponovni zagon ne ustvari dvojnikov) |
| `pnpm db:studio` | odpre pregled baze v brskalniku |
| `pnpm test` | zažene teste (Vitest) |
| `docker compose down` | ustavi bazo in Mailpit (podatki ostanejo) |

### Pogoste težave

- **`Module not found: Can't resolve './generated/prisma/client'`**: Prisma Client še ni ustvarjen. Poženi `pnpm db:generate`.
- **Napaka pri povezavi z bazo (`ECONNREFUSED` ali `Can't reach database server`)**: Docker Desktop ne teče ali baza ni zagnana. Poženi `docker compose up -d`.
- **`zsh: command not found: pnpm`**: pnpm ni nameščen. Namesti ga z `npm install -g pnpm` ali `brew install pnpm` (pri Homebrew bo morda treba najprej potrditi licenco Xcode: `sudo xcodebuild -license accept`).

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

- **Lint:** preverjanje kakovosti kode frontenda in backenda.
- **Build:** generiranje Prisma Clienta, gradnja aplikacije Next.js in priprava produkcijskega artefakta.
- **Test:** izvajanje avtomatiziranih testov frontenda in backenda z orodjem Vitest ter ustvarjanje poročil o pokritosti kode.
- **Deploy:** po uspešno zaključenih fazah lint, build in test se ob potisku na vejo `main` prenese artefakt iz faze build, pripravi Docker slika in objavi v GitHub Container Registry (GHCR). Namestitev na Render se samodejno sproži prek Deploy Hooka.

Cevovod se sproži ob pull requestih za vejo `main` in ob potisku sprememb na vejo `main`. Faza deploy se izvaja samo ob potisku na `main`.

Veja `main` je zaščitena z obveznimi preverjanji `lint`, `build` in `test`, zato združitev pull requesta ni dovoljena, če katero od preverjanj ni uspešno.

## Agentno programiranje

PrvihXI uporablja OpenAI Codex CLI za delo v terminalu. Agent pregleda projektno dokumentacijo in kodo, pripravi načrt sprememb, izvede dogovorjene naloge in zažene preverjanja v okviru dovoljenj delovnega prostora. Na Windows je bila v tem okolju preverjena različica `codex-cli 0.172.0`. Za projektna preverjanja uporabi Node.js 22 in pnpm 12.21.0, skladno s CI.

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

### Rezultati in znane omejitve

- Uspešni so bili `pnpm lint`, preverjanje tipov obeh paketov in vseh 118 testov Vitest, od tega 101 v backendu in 17 v frontendu. Poročilo V8 za module strani `/nogometasi` kaže 100 % pokritost vrstic in 88,9 % pokritost vej.
- PostgreSQL preizkus T06 v namenski bazi `prvihxi_test` je potrdil 33 točk in formo 2,0 ter 0 točk in formo 0,0. Izmerjeni klic je trajal 29,8 ms in prebral 3.152 od 3.792 nastopov. Ocenjena velikost projekcij v JSON je bila 271.501 B. Prvi ročni vnos prijavnih podatkov je povzročil `P2010` in `28P01`. Uspel je lokalni zagon z obstoječim povezovalnim nizom, pri katerem se je v podprocesu zamenjalo samo ime baze. [Postopek in rezultati T06](docs/specs/001-iskanje-nogometasev/t06-preverjanje.md)
- Ročni preizkus je potrdil osnovne tokove za menedžerja, zavrnitev urednika in administratorja, preusmeritev neprijavljenega uporabnika, zgodovino brskalnika, vidni fokus in ozek prikaz. Nekateri robni primeri, denimo blokirana seja ter ponastavitev na prvo stran iz druge strani, imajo avtomatizirano potrditev. [Matrika kriterijev](docs/specs/001-iskanje-nogometasev/tasks.md#pregled-kriterijev-t10-in-t11)
- Uporabnica je lokalno uspešno izvedla produkcijski `pnpm build`, vključno s preverjanjem TypeScript in dinamično potjo `/nogometasi`. Konfiguracija Next.js med gradnjo bere korenski `.env`, zato agent gradnje v omejenem okolju ni izvajal. V peskovniku je bil pri zagonu `tsx` zabeležen tudi `uv_os_get_passwd`, zato je integracijski preizkus potekal v uporabničinem terminalu.
