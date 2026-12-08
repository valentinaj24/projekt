# Lokalni MCP strežnik PrvihXI

Strežnik omogoča agentu v Codexu iskanje nogometašev ter branje in urejanje njihovih statusov z namenskim računom z vlogo `urednik`.

```text
Codex → stdio (MCP) → lokalni proces Node.js → HTTP(S) → API Next.js → poslovna logika PrvihXI
```

MCP uporablja uradni TypeScript SDK. Z aplikacijo komunicira prek njenega HTTP API-ja, dostop do baze pa upravlja aplikacija. Ob prvem podatkovnem klicu se prijavi prek Better Auth. Sejni piškotek hrani samo v pomnilniku in ga pošilja samo nastavljenemu izvoru. `stdout` je namenjen MCP sporočilom, diagnostika gre na `stderr`.

## Predpogoji in gradnja

- Node.js 22, pnpm 12.21.0 in Codex CLI.
- Za podatkovne klice potrebuješ delujočo aplikacijo PrvihXI z uredniškim API-jem in odobren namenski račun z vlogo `urednik`. Seznam orodij in statični vir sta dostopna tudi brez računa.

V PowerShellu iz korena repozitorija izvedi namestitev in gradnjo.

```powershell
pnpm install --frozen-lockfile
pnpm --filter @prvihxi/mcp-server build
```

Gradnja ustvari `mcp-server/dist/index.js`. Za lokalni razvoj po običajnem postopku zaženi aplikacijo v ločenem terminalu z `pnpm dev` in preveri naslov, ki ga izpiše Next.js. Primer spodaj predpostavlja `http://localhost:3000`.

## Konfiguracija in zagon Codexa

V projektno datoteko [`.codex/config.toml`](../.codex/config.toml) dodaj naslednji blok, če še manjka. Blok naj bo poleg obstoječe konfiguracije Playwright in vsebuje samo imena okoljskih spremenljivk.

```toml
[mcp_servers.prvihxi]
command = "node"
args = ["mcp-server/dist/index.js"]
env_vars = ["PRVIHXI_API_URL", "PRVIHXI_EDITOR_EMAIL", "PRVIHXI_EDITOR_PASSWORD"]
enabled_tools = ["search_players", "get_player_status", "update_player_status"]
```

Codex zaženi iz korena zaupanja vrednega repozitorija, da se relativna pot razreši do zgrajenega strežnika. Po spremembi konfiguracije ali okolja zaženi novo sejo iz istega PowerShella, v katerem nastaviš spremenljivke. [Uradna navodila za Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

Za podatkovne klice določi izvor ter vnesi e-pošto in geslo odobrenega namenskega računa. Poziv zakrije vnos gesla. Gesla ne vpisuj v ukaz, konfiguracijo ali pogovor z agentom.

```powershell
$env:PRVIHXI_API_URL = 'http://localhost:3000'
$env:PRVIHXI_EDITOR_EMAIL = Read-Host 'E-pošta namenskega urednika'
$prvihxiGeslo = Read-Host 'Geslo namenskega urednika' -AsSecureString
try {
    $env:PRVIHXI_EDITOR_PASSWORD = [System.Net.NetworkCredential]::new('', $prvihxiGeslo).Password
    codex --strict-config -c features.code_mode=false
} finally {
    Remove-Item Env:PRVIHXI_EDITOR_PASSWORD, Env:PRVIHXI_EDITOR_EMAIL, Env:PRVIHXI_API_URL -ErrorAction SilentlyContinue
    $prvihxiGeslo.Dispose()
    Remove-Variable prvihxiGeslo
}
```

Med izvajanjem je geslo dostopno iz okolja procesa. Po izhodu iz Codexa ga blok `finally` odstrani iz trenutne lupine.

### Začasna seja za odobritev klicev

Če klic potrebuje odobritev, v zgornjem bloku `try` zamenjaj zagonski ukaz z naslednjim. Ohrani vnos poverilnic in čiščenje okolja.

```powershell
codex --strict-config -c features.code_mode=false -c 'approval_policy="on-request"'
```

Prepis velja za to sejo. Projektna politika ostane `never`. Odobri posamezni potrebni klic in pred vsakim zapisom, vključno s povrnitvijo, preveri cilj, ID, status in opombo.

### Preverjanje odkrivanja brez računa

1. Po gradnji v korenu zaženi `codex mcp get prvihxi` in preveri ukaz, pot ter nazive posredovanih spremenljivk.
2. Zaženi novo sejo z `codex --strict-config -c features.code_mode=false`. Za samo odkrivanje orodij izpusti vnos poverilnic.
3. V seji zaženi `/mcp verbose` in preveri, da je `prvihxi` povezan ter da izpis vsebuje tri spodnja orodja in vir `prvihxi://model/nogometas`. Za to preverjanje jih ni treba poklicati.

Za samostojen zagon procesa prek `stdio` iz korena uporabi `node mcp-server/dist/index.js`. Proces čaka na MCP odjemalca. Če ga zaženeš ročno v terminalu, ga zaključiš s `Ctrl+C`.

### Povezava na Render

Po izrecni potrditvi produkcijskega preizkusa nastavi `PRVIHXI_API_URL` na javni HTTPS izvor `https://prvihxi-docker.onrender.com` brez poti, poizvedbe ali fragmenta. Aplikacija mora imeti objavljen uredniški API in obstoječo shemo US-09. Uporabi posebej odobren produkcijski uredniški račun. MCP še vedno teče lokalno, začetni produkcijski preizkus pa zajema prijavo, iskanje in branje. Produkcijski zapis zahteva posebej potrjen preizkus.

## Orodja in vir

Vsa orodja zavrnejo neznana polja. Primeri rezultatov so izmišljeni.

| Orodje MCP | Metoda in pot HTTP | Preslikava argumentov |
|---|---|---|
| `search_players` | `GET /api/v1/urednik/nogometasi` | `query` postane `q`, `limit` in `offset` sta parametra poizvedbe. |
| `get_player_status` | `GET /api/v1/urednik/nogometasi/{id}/status` | `playerId` določi `{id}`. |
| `update_player_status` | `PUT /api/v1/urednik/nogometasi/{id}/status` | `playerId` določi `{id}`, telo JSON vsebuje `status` in izbirno `opombaStatusa` iz `note`. |

### `search_players`

Poišče nogometaše po delu imena ali priimka brez razlikovanja velikosti črk. Orodje je samo za branje.

- `query` (obvezno besedilo) ima 2–100 Unicode kodnih točk po obrezovanju in zavrne NUL.
- `limit` (izbirno celo število) je med 1 in 50, privzeto 25.
- `offset` (izbirno nenegativno varno celo število) je privzeto 0. Za nadaljevanje uporabi `nextOffset`. Vrednost `null` pomeni, da ni naslednje strani.

```json
{"items":[{"id":"550e8400-e29b-41d4-a716-446655440000","ime":"Jan","priimek":"Novak","klub":"Celje"}],"nextOffset":null}
```

### `get_player_status`

Prebere trenutni status in opombo. Orodje je samo za branje.

- `playerId` (obvezni niz, 1–128 znakov iz ASCII črk, številk, vezaja ali podčrtaja) je `id` iz rezultata iskanja. Klub in ime pomagata razlikovati soimenjake.

```json
{"id":"550e8400-e29b-41d4-a716-446655440000","status":"na_voljo","opombaStatusa":null}
```

### `update_player_status`

Skupaj nastavi status in opombo ter vrne dejansko shranjene vrednosti. Orodje spreminja podatke.

- `playerId` (obvezni niz, 1–128 znakov iz ASCII črk, številk, vezaja ali podčrtaja) je `id` iz rezultata iskanja.
- `status` (obvezno) je `na_voljo`, `poskodovan` ali `kaznovan`.
- `note` (izbirno besedilo ali `null`) ima največ 100 Unicode kodnih točk pred obrezovanjem in zavrne NUL. Izpuščena, prazna ali `null` opomba se počisti. Status `na_voljo` opombo vedno počisti.

```json
{"id":"550e8400-e29b-41d4-a716-446655440000","status":"kaznovan","opombaStatusa":"Izpusti naslednji krog."}
```

### `prvihxi://model/nogometas`

Statični vir tipa `text/markdown` opisuje entiteto `Nogometas`, njeno povezavo s `Klub`, nizovni identifikator, statuse in pravila za opombo. Odjemalec ga odkrije z `resources/list` in prebere z `resources/read` brez povezave z aplikacijo.

## Primer varnega zapisa in povrnitve

1. Zaženi lokalno aplikacijo z namensko bazo `prvihxi_test` in kot `PRVIHXI_API_URL` nastavi dejanski lokalni izvor. V pooblaščeni strežniški povezavi, ki uporablja isti cilj kot aplikacija, izvedi spodnjo bralno poizvedbo. Pred zapisom potrdi rezultat `prvihxi_test` in pričakovano shemo, v tem primeru `public`. MCP ves čas uporablja samo HTTP API.

   ```sql
   SELECT current_database(), current_schema();
   ```

2. Na namenskem testnem zapisu začni z branjem. Primer poziva agentu uporablja izmišljeno ime in klub. Zamenjaj ju z vrednostma svojega testnega zapisa.

   > Z `search_players` poišči Jana Novaka iz Celja. Če zadetka ne moreš enolično določiti, mi pokaži ujemanja in počakaj. Za izbrani ID z `get_player_status` preberi in zabeleži `id`, `status` ter `opombaStatusa`. Predlagaj spremembo na `kaznovan` z opombo »MCP – test statusa« in počakaj na mojo odobritev.

3. Po izrecni odobritvi pokliči `update_player_status` z ugotovljenim `playerId`, statusom `kaznovan` in `note: "MCP – test statusa"`. Z `get_player_status` na istem ID-ju potrdi obe vrednosti. Ob napaki z nejasnim izidom najprej znova preberi stanje.
4. Predlagaj povrnitev z istim ID-jem, začetnim `status` in začetno `opombaStatusa` kot argumentom `note`. Če je začetno stanje `na_voljo` in `null`, pošlji `status: "na_voljo"` in `note: null`. Po odobritvi izvedi povrnitev ter s končnim `get_player_status` primerjaj obe vrednosti s posnetkom. Če branje pokaže vmesno spremembo drugega uporabnika, pred prepisom razjasni neskladje.

Dejanska lokalna demonstracija MCP-09 je zabeležena v razdelku [Evidenca lokalnega preizkusa MCP-09](#evidenca-lokalnega-preizkusa-mcp-09).

## Testi in odpravljanje težav

```powershell
pnpm --filter @prvihxi/mcp-server test
```

Ukaz zgradi paket, preveri HTTP odjemalca in prek dejanskega MCP podprocesa preizkusi protokol `stdio` proti lokalnemu nadomestnemu API-ju. Uporablja izmišljene poverilnice.

| Simptom | Kaj preveriti |
|---|---|
| Codex ne najde strežnika ali datoteke `dist/index.js`. | Preveri uspešno gradnjo, Node.js v `PATH`, zaupanje projektu in zagon nove seje iz korena. `codex mcp get prvihxi` pokaže naložene nastavitve strežnika. |
| Orodje vrne `KONFIGURACIJA`. | Preveri vse tri spremenljivke v lupini pred zagonom Codexa. URL mora biti samo izvor. HTTP je dovoljen za `localhost`, `127.0.0.1` in `[::1]`. |
| Prijava ali zapis vrne 401 ali 403. | Preveri odobreni račun, vlogo in blokado. Primerjaj protokol, gostitelja in vrata z izvorom aplikacije v Better Auth. Če Next.js zaradi zasedenih vrat izbere drug naslov, uporabi dejanski kanonični izvor. |
| Orodje vrne `POVEZAVA`, `CASOVNA_OMEJITEV` ali `PREUSMERITEV`. | Preveri, ali je kanonični izvor neposredno dosegljiv iz MCP procesa. Upoštevaj omejitve omrežja profila `prvihxi` in morebitni hladni zagon Renderja. Po nejasnem izidu zapisa najprej preberi trenutno stanje. |
| Orodje vrne `NEPRICAKOVAN_ODGOVOR` ali 404. | Preveri, ali ciljna aplikacija vsebuje nove API poti in ali ID še obstaja. HTML namesto JSON lahko pomeni napačen izvor ali nedosegljiv API. |

## Lokalno testno okolje za MCP-09

Predpogoj je obstoječa namenska baza `prvihxi_test` v shemi `public` na `127.0.0.1:5433`, z uporabljeno shemo US-09, usklajenimi migracijami in namenskim nogometašem. Za zgodovinski scenarij uporabi `t06-igralec-1`, če je še prisoten. Spodnje ukaze izvedi iz korena v dveh ločenih sejah PowerShell. Poverilnice vnesi lokalno ob pozivu.

1. V **obeh sejah** nastavi namensko povezavo in preveri dejansko bazo. [Skripta za preverjanje baze](../backend/scripts/preveri-mcp-test-bazo.ts)

   ```powershell
   $mcpBaza = Get-Credential -Message 'Namenska baza prvihxi_test na 127.0.0.1:5433'
   $env:DATABASE_URL = 'postgresql://{0}:{1}@127.0.0.1:5433/prvihxi_test' -f `
       [uri]::EscapeDataString($mcpBaza.UserName), `
       [uri]::EscapeDataString($mcpBaza.GetNetworkCredential().Password)
   Remove-Variable mcpBaza
   $env:BETTER_AUTH_URL = 'http://127.0.0.1:3109'
   $env:PRVIHXI_API_URL = 'http://127.0.0.1:3109'
   pnpm db:generate
   if ($LASTEXITCODE -ne 0) { throw 'Generiranje Prisma Clienta ni uspelo.' }
   pnpm --filter backend exec tsx scripts/preveri-mcp-test-bazo.ts
   if ($LASTEXITCODE -ne 0) { throw 'Namenska baza ni potrjena.' }
   ```

   Nadaljuj šele, ko skripta prek PostgreSQL potrdi `prvihxi_test/public`.

2. V **prvi seji** določi začasno skrivnost Better Auth in zaženi aplikacijo. Pred nadaljevanjem preveri, da Next.js izpiše natanko `http://127.0.0.1:3109`. Ob zasedenih vratih ustavi zagon in sprosti vrata 3109.

   ```powershell
   $env:BETTER_AUTH_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
   pnpm --filter frontend dev --hostname 127.0.0.1 --port 3109
   ```

3. V **drugi seji** nastavi `PRVIHXI_MCP_TEST_EMAIL` in `PRVIHXI_MCP_TEST_PASSWORD` za namenskega urednika. Geslo mora imeti vsaj osem znakov. Skripta preveri ciljno bazo, registrira račun prek lokalnega Better Auth in mu v testni bazi dodeli vlogo `urednik`. Ukaz brez zastavice izvedi samo po izrecni potrditvi ustvarjanja računa in če predpregled ugotovi, da račun še ne obstaja. Če ustvarjanje odpove po registraciji, pred ponovitvijo znova preveri obstoj in vlogo. [Skripta za namenskega uporabnika](../backend/scripts/ustvari-mcp-test-uporabnika.ts)

   ```powershell
   $env:PRVIHXI_MCP_TEST_EMAIL = Read-Host 'E-pošta namenskega testnega urednika'
   $mcpGeslo = Read-Host 'Geslo namenskega testnega urednika' -AsSecureString
   $env:PRVIHXI_MCP_TEST_PASSWORD = [System.Net.NetworkCredential]::new('', $mcpGeslo).Password
   $mcpGeslo.Dispose()
   Remove-Variable mcpGeslo

   pnpm --filter backend exec tsx scripts/ustvari-mcp-test-uporabnika.ts --preveri-obstoj
   # Samo po potrditvi in če račun še ne obstaja
   pnpm --filter backend exec tsx scripts/ustvari-mcp-test-uporabnika.ts
   # Potrdi prijavo in dostop obstoječega namenskega urednika do lokalnega API-ja
   pnpm --filter backend exec tsx scripts/ustvari-mcp-test-uporabnika.ts --preveri-prijavo
   ```

4. Po uspešnem preverjanju prijave v **drugi seji** zgradi MCP in zaženi Codex. Skripti uporabljata nastavitve za testno pripravo, MCP pa za podatkovne klice bere `PRVIHXI_EDITOR_EMAIL` in `PRVIHXI_EDITOR_PASSWORD`.

   ```powershell
   pnpm --filter @prvihxi/mcp-server build
   if ($LASTEXITCODE -ne 0) { throw 'Gradnja MCP ni uspela.' }
   $env:PRVIHXI_EDITOR_EMAIL = $env:PRVIHXI_MCP_TEST_EMAIL
   $env:PRVIHXI_EDITOR_PASSWORD = $env:PRVIHXI_MCP_TEST_PASSWORD
   Remove-Item Env:DATABASE_URL, Env:BETTER_AUTH_URL, Env:PRVIHXI_MCP_TEST_EMAIL, Env:PRVIHXI_MCP_TEST_PASSWORD
   try {
       codex --strict-config -c features.code_mode=false -c 'approval_policy="on-request"'
   } finally {
       Remove-Item Env:PRVIHXI_EDITOR_EMAIL, Env:PRVIHXI_EDITOR_PASSWORD, Env:PRVIHXI_API_URL -ErrorAction SilentlyContinue
   }
   ```

5. Z `/mcp verbose` potrdi povezavo. Izvedi [varen zapis in povrnitev](#primer-varnega-zapisa-in-povrnitve) na namenskem zapisu z izrecnima odobritvama za zapis in povrnitev. Po končnem branju zaustavi aplikacijo in zapri obe namenski seji PowerShell. Če postopek prekineš pred čiščenjem, prav tako zapri namenski seji.

## Evidenca lokalnega preizkusa MCP-09

Dejanski preizkus v Codexu je uspel proti lokalni aplikaciji `http://127.0.0.1:3109` in testni podatkovni bazi `prvihxi_test` (`public`). Pred zapisom je bila ciljna baza potrjena prek PostgreSQL povezave.

- `search_players` je našel `t06-igralec-1`, `get_player_status` pa je prebral začetni status `na_voljo` in opombo `null`.
- Po potrditvi je `update_player_status` nastavil `poskodovan` z opombo `MCP-09 test statusa`. Branje je potrdilo spremembo.
- Test je nato obnovil `na_voljo` in `null`. Končno branje je potrdilo prvotne vrednosti.

Poverilnice niso del dokumentacije. Produkcijski preizkus MCP-10 ni bil izveden.
