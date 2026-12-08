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

### Preverjanje odkrivanja brez računa

1. Po gradnji v korenu zaženi `codex mcp get prvihxi` in preveri ukaz, pot ter nazive posredovanih spremenljivk.
2. Zaženi novo sejo z `codex --strict-config -c features.code_mode=false`. Za samo odkrivanje orodij izpusti vnos poverilnic.
3. V seji odpri `/mcp`, izberi `prvihxi` in preveri, da so navedena vsa tri spodnja orodja. Za to preverjanje jih ni treba poklicati.

Za samostojen zagon procesa prek `stdio` iz korena uporabi `node mcp-server/dist/index.js`. Proces čaka na MCP odjemalca. Če ga zaženeš ročno v terminalu, ga zaključiš s `Ctrl+C`.

### Povezava na Render

Po izrecni potrditvi produkcijskega preizkusa nastavi `PRVIHXI_API_URL` na kanonični javni HTTPS izvor nameščene aplikacije, na primer `https://prvihxi-primer.onrender.com`. Nadomestni naslov zamenjaj z dejanskim naslovom brez poti, poizvedbe ali fragmenta. Aplikacija mora imeti objavljen uredniški API in obstoječo shemo US-09. Uporabi posebej odobren produkcijski uredniški račun. MCP še vedno teče lokalno, začetni produkcijski preizkus pa zajema prijavo, iskanje in branje. Produkcijski zapis zahteva posebej potrjen preizkus.

## Orodja in vir

Vsa orodja zavrnejo neznana polja. Primeri rezultatov so izmišljeni.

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

## Primer poziva agentu

> V lokalnem testnem okolju z orodjem `search_players` poišči Jana Novaka iz Celja. Če zadetka ne moreš enolično določiti, se ustavi in mi pokaži ujemanja. Za izbrani ID pokliči `get_player_status` in zabeleži začetni status ter opombo. Nato z `update_player_status` nastavi `kaznovan` z opombo »Izpusti naslednji krog.«. Z istim ID-jem ponovno pokliči `get_player_status` in poročaj o vrednostih pred spremembo in po njej.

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

## Evidenca lokalnega preizkusa MCP-09

Dejanski preizkus v Codexu je uspel proti lokalni aplikaciji `http://127.0.0.1:3109` in testni podatkovni bazi `prvihxi_test` (`public`). Pred zapisom je bila ciljna baza potrjena prek PostgreSQL povezave.

- `search_players` je našel `t06-igralec-1`, `get_player_status` pa je prebral začetni status `na_voljo` in opombo `null`.
- Po potrditvi je `update_player_status` nastavil `poskodovan` z opombo `MCP-09 test statusa`. Branje je potrdilo spremembo.
- Test je nato obnovil `na_voljo` in `null`. Končno branje je potrdilo prvotne vrednosti.

Poverilnice niso del dokumentacije. Produkcijski preizkus MCP-10 ni bil izveden.
