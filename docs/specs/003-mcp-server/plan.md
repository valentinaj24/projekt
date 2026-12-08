# 003 – Tehnični načrt

Načrt temelji na [specifikaciji](spec.md), [arhitekturi PrvihXI](../../04-arhitektura-in-tehnoloski-sklad.md), [ADR-0002](../../adr/0002-server-actions-namesto-rest-api.md), [ADR-0007](../../adr/0007-better-auth-s-sejami-v-bazi.md), [US-08](../001-iskanje-nogometasev/spec.md) in [US-09](../002-status-nogometasa/spec.md).

## Podatkovni tok in ponovna uporaba

`Codex → stdio → lokalni MCP → HTTP(S) → Next.js → backend → PostgreSQL`

Obstoječi `/api/auth/*` obdeluje Better Auth. Dva nova Route Handlerja v `frontend/src/app/api/v1/urednik/nogometasi/` izpostavita tri operacije za dodatnega odjemalca. Spletni obrazci še naprej uporabljajo Server Actions.

| Operacija | Vhod in izhod | Izvedba v aplikaciji |
|---|---|---|
| `GET /api/v1/urednik/nogometasi` | `q`, `limit`, `offset` → `{ items: [{ id, ime, priimek, klub }], nextOffset }`. `nextOffset` je število ali `null`. | Razširi `poisciNogometaseZaUrednika` z izbirnim ostranjevanjem v bazi. Poizvedba bere do enega dodatnega zadetka za določitev naslednje strani. Ohrani ujemanje po delu imena ali priimka, obravnavo iskalnih posebnih znakov, stabilni vrstni red po priimku, imenu in ID-ju ter vedenje obstoječega uredniškega seznama. |
| `GET /api/v1/urednik/nogometasi/{id}/status` | ID je neprazen niz dolžine 1–128 znakov iz ASCII črk, številk, vezaja ali podčrtaja → `{ id, status, opombaStatusa }`. | Dodaj ozko poizvedbo po ID-ju v `backend/nogometasi-baza`. |
| `PUT /api/v1/urednik/nogometasi/{id}/status` | ID je neprazen niz dolžine 1–128 znakov iz ASCII črk, številk, vezaja ali podčrtaja, telo JSON `{ status, opombaStatusa? }` → `{ id, status, opombaStatusa }`. | Uporabi `shraniStatusNogometasa` in `preveriStatusNogometasa`. Z enim zapisom nastavi obe polji in po uspehu osveži `/urednik/nogometasi`, `/nogometasi` in `/postava`. |

Handlerji validirajo vhod po [merilih specifikacije](spec.md). Zapis zahteva JSON in pravilen izvor glede na konfigurirani kanonični naslov aplikacije. Branje uporablja `Cache-Control: no-store`. Dogovori se za JSON napake s stalno kodo in slovenskim sporočilom. Uporabi 400 za neveljaven vnos, 401 za manjkajočo ali poteklo sejo, 403 za blokado ali napačno vlogo, 404 za manjkajoč zapis in 500 za nepričakovano napako. Podatkovna funkcija naj omogoči razlikovanje med manjkajočim zapisom in napako shranjevanja brez primerjave besedil sporočil. Ohrani odgovore, ki jih uporablja obstoječi obrazec. Sprememba uporablja obstoječo shemo US-09.

## Pogodba med orodji in HTTP API-jem

| Orodje | Argumenti MCP | Preslikava v HTTP |
|---|---|---|
| `search_players` | `{ query: string, limit?: number, offset?: number }`. Po obrezovanju ima `query` 2–100 Unicode kodnih točk in ne vsebuje NUL. `limit` je celo število od 1 do 50, privzeto 25. `offset` je nenegativno varno celo število, privzeto 0. | `query → q`, `limit → limit`, `offset → offset`. Uspeh vrne 200 in `items` s polji `id`, `ime`, `priimek` ter `klub` kot naziv kluba. `nextOffset` je `null`, če ni dodatnega zadetka. |
| `get_player_status` | `{ playerId: string }` z veljavnim nizovnim ID-jem, dolgim 1–128 znakov in sestavljenim iz ASCII črk, številk, vezaja ali podčrtaja. | `playerId → {id}`. Uspeh vrne 200 in `{ id, status, opombaStatusa }`. `null` iz podatkovne poizvedbe pomeni manjkajoč zapis. |
| `update_player_status` | `{ playerId: string, status: StatusNogometasa, note?: string \| null }`. ID sledi enaki omejitvi kot `get_player_status`. Veljavni statusi so `na_voljo`, `poskodovan` in `kaznovan`. Neznana polja se zavrnejo. | `playerId → {id}`, `note → opombaStatusa` v JSON telesu skupaj s statusom. Uspeh vrne 200 in dejansko shranjeni `{ id, status, opombaStatusa }`. Pravila za dolžino, NUL in čiščenje opombe določa `preveriStatusNogometasa`. |

Napaka ima obliko `{ koda, napaka, polje? }`. Napačen vhod vrne 400 in `NEVELJAVEN_VNOS`. Manjkajoč nogometaš vrne 404 in `NOGOMETAS_NE_OBSTAJA`. Napaka zapisa vrne 500 in `NAPAKA_SHRANJEVANJA`. Pri manjkajoči ali potekli seji je predvidena koda `NEVELJAVNA_SEJA` (401), pri blokadi ali napačni vlogi `NI_DOSTOPA` (403), pri drugih nepričakovanih napakah pa `NOTRANJA_NAPAKA` (500). HTTP validacija in preslikava sta del MCP-03. Podatkovne funkcije sprejmejo vrednosti, katerih obliko je klicatelj že preveril, in pri zapisu še naprej uveljavijo domenska pravila.

## Seja, vloga in povezava

- Pri zapisu mora glava `Origin` ustrezati izvoru iz strežniške nastavitve `BETTER_AUTH_URL`. Če kanonični URL manjka, je neveljaven ali se izvor ne ujema, API zavrne zapis s 403. Za bralni operaciji glava `Origin` ni obvezna.
- MCP ob prvem podatkovnem klicu izvede `POST /api/auth/sign-in/email` z `PRVIHXI_EDITOR_EMAIL` in `PRVIHXI_EDITOR_PASSWORD`. Sejne piškotke iz `Set-Cookie` hrani v pomnilniku, upošteva njihove posodobitve, uporablja jih samo znotraj istega izvora in zavrne preusmeritve. Sočasne zahteve si delijo prijavo. Po 401 lahko enkrat obnovi sejo in ponovi zahtevo. Po 403 ali nedoločenem izidu zapisa samodejne ponovitve pisanja ni.
- Handler pri vsaki operaciji prebere sejo prek `auth.api.getSession` iz glav zahtevka, preveri `jeBlokiran` in natančno vlogo `urednik` pred podatkovnim klicem. Uporabi JSON odgovore namesto preusmeritvenega pomočnika za strani. Obstoječa prijava in avtorizacija spletnih strani ostaneta v veljavi.
- Registracija Better Auth privzeto dodeli vlogo `menedzer`. Za namenski račun je po izrecni potrditvi potreben pooblaščen administrativni korak dodelitve vloge `urednik`. Za lokalno in produkcijsko aplikacijo uporabi ločeni identiteti. Poverilnice, piškotki in surovi odzivi prijave se ne izpisujejo ali shranjujejo v repozitorij.
- `PRVIHXI_API_URL` določa en izvor. Lokalno uporabi dejanski naslov razvojnega strežnika, ki se mora ujemati s konfiguracijo Better Auth, na primer `http://localhost:3000`. Na Renderju uporabi dejanski javni HTTPS naslov aplikacije z objavljenimi handlerji in že pripravljeno shemo US-09. Produkcijski preizkus, tudi bralni, zahteva izrecno potrditev. Nepričakovan odziv ali časovna omejitev med zagonom Renderja naj vrne jasno napako.

## MCP paket in konfiguracija Codexa

- `mcp-server/package.json` in `tsconfig.json` določita zaseben paket `@prvihxi/mcp-server`, strogi TypeScript in ločeno gradnjo. Uporabi Node.js 22, pnpm 12.21.0, uradni `@modelcontextprotocol/sdk` v1 in Zod. V workspace dodaj paket in posodobi zaklepno datoteko po odobritvi izvedbe in namestitve.
- `src/index.ts` zažene `StdioServerTransport`, `src/streznik.ts` registrira orodja z jasnim opisom, vhodno in izhodno shemo ter statični vir, `src/sheme.ts` določa pogodbe, `src/odjemalec-api.ts` upravlja HTTP in sejo, `src/podatkovni-model.ts` pa vsebuje besedilo vira. Orodja vrnejo strukturirane podatke ali očiščeno napako. `stdout` je namenjen MCP sporočilom, diagnostika gre na `stderr`.
- Projektna konfiguracija Codexa naj iz korena zažene `node mcp-server/dist/index.js` in prek `env_vars` posreduje samo `PRVIHXI_API_URL`, `PRVIHXI_EDITOR_EMAIL` in `PRVIHXI_EDITOR_PASSWORD`. Dosegljivost preveri iz zagnanega MCP procesa. Profil projekta ima omejeno omrežje. Če povezavo blokira, zabeleži konkretno oviro in uporabi odobreno lokalno izvedbo brez spreminjanja varnostnega profila.

## Preverjanje in uvedba

- Vitest pokrije podatkovne funkcije in handlerje z nadomestki seje in podatkovnih funkcij, vhode MCP in API-ja, HTTP odjemalca z nadzorovanimi odzivi ter protokol z dejanskim MCP podprocesom in lokalnim nadomestnim HTTP API-jem. Privzeti testi ne potrebujejo baze, pravega računa ali zunanjega omrežja.
- Korenska ukaza `pnpm lint` in `pnpm test` ter CI vključijo MCP paket. CI poleg obstoječih preverjanj izvede tudi gradnjo MCP paketa. Aplikacijsko gradnjo preveri z `pnpm build`, MCP gradnjo pa z `pnpm --filter @prvihxi/mcp-server build`.
- Za preizkus z agentom uporabi lokalno aplikacijo in odobreno uredniško identiteto. Pred zapisom v namensko testno bazo na strežniku preveri njeno ime in začetno stanje. Za preizkus uporabi namenski zapis ali neobčutljiv posnetek za povrnitev. Po preizkusu povrni stanje in preveri izid. Zabeleži najmanj klica iskanja in branja ter rezultat zapisa, ko so njegovi predpogoji izpolnjeni.
- Uvedba na Render ostane ločena od lokalnega zagona MCP. Pred produkcijskim preverjanjem potrdi objavljeno različico, obstoječo shemo US-09 in ciljni HTTPS izvor. Za produkcijske klice in ustvarjanje računov velja ločena izrecna potrditev.
