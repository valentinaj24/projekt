# 003 – Lokalni MCP strežnik PrvihXI

## Namen in obseg

V drugem delu naloge Agentno programiranje agent v Codexu poišče nogometaša, prebere njegov status in opombo ter na zahtevo urednika spremeni obe vrednosti. Izvedba je predvidena na veji `feature/mcp-server`. Ta specifikacija, [načrt](plan.md) in [naloge](tasks.md) so pripravljeni za pregled pred implementacijo.

## Zahteve in kriteriji sprejemljivosti

| Merilo | Zahteva in dokaz sprejemljivosti |
|---|---|
| KS-01 | Zasebni pnpm paket v `mcp-server/` uporablja uradni TypeScript SDK za MCP in deluje kot lokalni proces prek `stdio`. Pravi MCP odjemalec uspešno inicializira proces in odkrije vsa tri orodja. |
| KS-02 | MCP dostopa do aplikacije izključno prek HTTP API-ja, tudi za prijavo. Pregled uvozov in odvisnosti potrdi odsotnost Prisme, podatkovnih modulov, povezave z bazo in zahteve po `DATABASE_URL` v MCP paketu. Avtomatski test zajame vse tri podatkovne zahtevke na HTTP ravni. |
| KS-03 | `search_players` poišče del imena ali priimka brez razlikovanja velikosti črk. Sprejme obvezen `query` z 2–100 znaki po obrezovanju, izbirni celoštevilski `limit` od 1 do 50 (privzeto 25) in izbirni nenegativni celoštevilski `offset` (privzeto 0). Vrne seznam z ID-jem, imenom, priimkom, klubom in podatek `nextOffset`. Test potrdi razvrstitev, prazne zadetke in nadaljevanje po strani. |
| KS-04 | `get_player_status` sprejme `playerId` kot neprazen niz od 1 do 128 znakov iz iskanja, sestavljen iz ASCII črk, številk, vezaja ali podčrtaja. Vrne ID, status in besedilno ali `null` opombo. Test potrdi uspešno branje ter razloči neveljaven ID od veljavnega ID-ja manjkajočega nogometaša. |
| KS-05 | `update_player_status` sprejme `playerId`, status `na_voljo`, `poskodovan` ali `kaznovan` ter izbirni `note` kot besedilo ali `null`. Vrne dejansko shranjeni status in opombo. Testi potrdijo tri statuse, sprejem 100 in zavrnitev 101 Unicode kodne točke, zavrnitev NUL, neznanih polj in napačnih tipov ter čiščenje opombe pri `na_voljo` in pri izpuščeni, prazni ali `null` opombi. |
| KS-06 | `resources/list` navede vsaj vir `prvihxi://model/nogometas`. `resources/read` vrne opis entitete `Nogometas`, povezave s `Klub`, identifikatorja, statusov in omejitev opombe. Branje vira je mogoče brez povezave z aplikacijo. |
| KS-07 | Namenski račun uporablja obstoječo prijavo Better Auth in vlogo `urednik`. Vse tri API operacije pri manjkajoči ali potekli seji vrnejo 401, pri blokadi ali napačni vlogi 403, pri čemer se podatkovne funkcije ne izvedejo. Test vključuje vlogi `menedzer` in `admin`. Poverilnice MCP prejme izključno iz okoljskih spremenljivk. V konfiguraciji, dokumentaciji, izpisih in repozitoriju so dovoljeni le nazivi spremenljivk in izmišljeni primeri brez skrivnosti. |
| KS-08 | Konfiguracija Codexa zažene zgrajeni MCP paket in posreduje imena okoljskih spremenljivk. Ciljno aplikacijo določi `PRVIHXI_API_URL`. Načrt pokriva lokalni izvor in HTTPS na Renderju. Produkcijsko preverjanje je ločeno in zahteva izrecno potrditev. |
| KS-09 | `mcp-server/README.md` vsebuje predpogoje, ukaze za namestitev in gradnjo, zagon prek Codexa, povezavo na lokalno ali produkcijsko aplikacijo, opis vseh treh orodij z argumenti, opis vira in konkreten zaporedni primer uporabe. |
| KS-10 | Lokalni agent prek Codexa opravi vsaj dva dejanska klica različnih MCP orodij proti delujoči aplikaciji. Evidenca navede okolje, orodji, očiščene argumente in rezultat. Osnovni dokaz sta iskanje in branje z vrnjenim ID-jem. Lokalni zapis se preveri na namenski testni bazi po predpogojih iz načrta. |
| KS-11 | Avtomatski testi pokrivajo API, avtorizacijo, vhodno validacijo, HTTP odjemalca in dejanski MCP protokol prek `stdio`. Korenska `pnpm lint` in `pnpm test` ter CI vključujejo MCP paket. Uspešno se izvedeta gradnji aplikacije in MCP paketa. |
| KS-12 | Obstoječi tokovi US-08 in US-09 prestanejo regresijske teste. Pregled diffa potrdi ohranitev lokalne spremembe `docker-compose.yml` in odsotnost novih migracij ali sprememb podatkovnega modela. |

Ustvarjanje namenskih računov v kateremkoli okolju in produkcijski preizkusi se začnejo šele po ločeni izrecni potrditvi uporabnika. Veljajo varnostna pravila iz [AGENTS.md](../../../AGENTS.md).
