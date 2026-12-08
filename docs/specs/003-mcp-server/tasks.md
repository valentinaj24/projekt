# 003 – Izvedbene naloge

Veja `feature/mcp-server`. Merila so v [specifikaciji](spec.md), izvedba v [načrtu](plan.md). MCP-01 do MCP-05 so zaključeni. MCP-06 je zaključen. MCP-07 je zaključena, MCP-08 je zaključena, MCP-09 je zaključena, MCP-10 je neobvezna in se ne izvaja. Namestitev novih odvisnosti, spremembe konfiguracije in avtorizacije ter poseg v CI/CD upoštevajo dovoljenja iz [AGENTS.md](../../../AGENTS.md). Ustvarjanje namenskih računov in vsi produkcijski preizkusi čakajo na ločeno izrecno potrditev.

| Naloga | Izvedba | Preverjanje |
|---|---|---|
| MCP-01 – zaključeno | Dodaj zasebni paket `mcp-server/` v pnpm workspace. Pripravi strogo gradnjo TypeScript in pripni uradni SDK ter validacijsko knjižnico. | Preveri prepoznavo paketa s pnpm, ponovljivo namestitev iz zaklepne datoteke in gradnjo. Preglej uvoze ter odvisnosti paketa za KS-01 in KS-02. |
| MCP-02 – zaključeno | Pripravi pogodbe za tri API operacije. Razširi uredniško poizvedbo z izbirnim ostranjevanjem, dodaj branje statusa po ID-ju in ponovno uporabi domenski zapis US-09 s stabilnimi kodami napak. | Vitest preveri stabilni vrstni red, prazne zadetke, meje strani, ohranitev obstoječega klica, branje obstoječega in manjkajočega ID-ja, validacijo ter skupni zapis statusa in opombe. KS-03–05, KS-12. |
| MCP-03 – zaključeno | Dodaj oba JSON Route Handlerja, strežniško preverjanje seje in uredniške vloge, validacijo in osveževanje prizadetih poti po zapisu. | Vitest za vse tri operacije preveri 401 brez veljavne seje, 403 za blokado, menedžerja in administratorja ter uspeh urednika. Preveri odsotnost podatkovnega klica ob zavrnitvi, napake 400/404/500, preverjanje izvora in ponovno validacijo poti po uspešnem zapisu. KS-02–05, KS-07, KS-11. |
| MCP-04 – zaključeno | Implementiraj HTTP odjemalca s prijavo Better Auth, konfiguracijo iz okolja in pomnilniško sejo. | Z nadzorovanimi HTTP odzivi preveri prijavo in piškotke, poti, argumente, telo zapisa, napačno konfiguracijo, obnovo po 401, sočasne klice, 403 brez ponovitve, zavračanje preusmeritev, časovne omejitve, nepričakovane odzive in odsotnost skrivnosti v diagnostiki. KS-02, KS-07, KS-08, KS-11. |
| MCP-05 – zaključeno | Registriraj tri orodja s shemami in opisi ter statični vir `prvihxi://model/nogometas`. Zaženi MCP prek `stdio`. | Preveri napačne tipe, neznana polja, meje poizvedbe in opombe ter zavrnitev neveljavnega vnosa pred HTTP klicem. S pravim SDK odjemalcem in MCP podprocesom izvedi inicializacijo, `tools/list`, klic vseh treh orodij proti lokalnemu nadomestnemu API-ju ter `resources/list` in `resources/read`. KS-01, KS-03–06, KS-11. |
| MCP-06 – zaključeno | Pripravi konfiguracijo Codexa in `mcp-server/README.md` z opisom orodij, vira, okolij in zaporedjem iskanje → branje → sprememba. | Preglej ukaze, imena spremenljivk in odsotnost skrivnosti. Preveri, da Codex zažene zgrajeni proces in odkrije orodja. KS-08–09. |
| MCP-07 – zaključeno | Vključi MCP paket v korenska lint in test ukaza ter v CI preverjanja za lint, test in gradnjo. Ohrani obstoječa preverjanja in način objave aplikacije. | Zaženi `pnpm lint`, `pnpm test`, `pnpm build` in `pnpm --filter @prvihxi/mcp-server build`. V CI preveri izvajanje MCP korakov in obstoječih preverjanj. Preglej rezultate regresijskih testov US-08 in US-09 ter diff sheme, migracij in `docker-compose.yml`. KS-11–12. |
| MCP-08 – zaključeno | Pripravi namensko lokalno uredniško identiteto po izrecni potrditvi in preveri testno okolje. | Na pooblaščen način potrdi uspešno prijavo in vlogo `urednik` brez prikaza poverilnic. Pred vsakim testnim zapisom preveri strežniško ime namenske baze, začetno stanje in način povrnitve. KS-07, KS-10. |
| MCP-09 – zaključeno | Izvedi končni lokalni preizkus z agentom v Codexu. | Zabeleži najmanj dejanska klica `search_players` in `get_player_status` z vrnjenim ID-jem ter preveri `update_player_status` na namenskem zapisu ob izpolnjenih predpogojih MCP-08. Z branjem potrdi zapis in po povrnitvi preveri začetno stanje. Evidenca vsebuje okolje, očiščene argumente, rezultate in morebitne konkretne ovire. KS-08, KS-10, KS-12. |
| MCP-10 – neobvezno, ni izvedeno | Po ločeni izrecni potrditvi preveri povezavo s produkcijsko aplikacijo na Renderju. | Potrdi objavljeno različico, že pripravljeno shemo US-09, HTTPS izvor in odobreno produkcijsko identiteto. Demonstriraj prijavo, iskanje in branje. Produkcijski zapis je predmet posebej potrjenega preizkusa. KS-07–08. |

MCP-08 lahko uporabi že odobren obstoječi namenski račun. Če računa ali dostopa ni, se lokalni preizkus z agentom zabeleži kot čakajoč. Rezultati avtomatskega preizkusa prek `stdio` se zabeležijo ločeno od dejanskih klicev proti lokalni ali produkcijski aplikaciji.

## Evidenca MCP-01

- **Ročno preverjanje uporabnice.** V PowerShellu so uspeli `pnpm install`, `pnpm install --frozen-lockfile` in `pnpm --filter @prvihxi/mcp-server build`. Prva namestitev je dodala 75 paketov in posodobila `pnpm-lock.yaml`.
- **Preverjanje agenta.** pnpm prepozna zasebni paket. Nameščeni SDK 1.32.2, Zod 4.6.7 in TypeScript 5.9.3 se ujemajo z manifestom in zaklepno datoteko. SDK zahteva Node.js 18 ali novejši in sprejme Zod 4. Na Node.js 22.20.0 je začasni preizkus uspešno registriral orodje s shemo Zod. Paket nima uvozov ali neposrednih odvisnosti od podatkovne baze oziroma backenda. Git prezre `dist/` in `node_modules/`.
- **Vrstniške odvisnosti.** `pnpm peers check` je našel opozorilo v paketu `frontend`. Vitest 5.1.0 zahteva `@types/node` v območju `^22.0.0 || >=24.0.0`, nameščena pa je različica 20.19.43. Za paket MCP ni izpisal težav. pnpm ostaja na 12.21.0, čakajoča odobritev veščine dotenv pa ostaja odprta.

## Evidenca MCP-02

- [API pogodba](plan.md#pogodba-med-orodji-in-http-api-jem) določa vhode, izhode in kode napak. Podatkovni modul podpira izbirno ostranjevanje in branje statusa po ID-ju ter vrača stabilne kode napak ob ohranjenih slovenskih sporočilih. Obstoječi uredniški klic še naprej prejme neostranjen seznam.
- Uspeli so `pnpm lint`, TypeScript preverjanji backenda in frontenda ter vseh 19 ciljnih testov. `pnpm test` je uspešno izvedel 198 testov, privzeto preskočen je bil en integracijski test z namensko bazo. Oba nabora sta uspela tudi s pokritostjo V8. Spremenjeni podatkovni modul ima 100 % pokritost vrstic.
- Produkcijska gradnja aplikacije ostaja nepreverjena, ker konfiguracija Next.js med gradnjo nalaga zaščiteni `.env`. Preverjanja MCP-02 so potekala brez povezave z bazo.

## Evidenca MCP-03

- Dva Route Handlerja izvajata tri operacije iz [API pogodbe](plan.md#pogodba-med-orodji-in-http-api-jem). Vse operacije uporabljajo obstoječo sejo Better Auth in zahtevajo neblokiranega urednika. Zapis preveri `Origin` glede na `BETTER_AUTH_URL` ter po uspehu osveži tri dogovorjene poti.
- Uspelo je vseh 55 ciljnih testov. `pnpm test` je izvedel 253 uspešnih testov, en obstoječi test z namensko bazo pa je privzeto preskočen. Uspeli so tudi `pnpm lint`, TypeScript preverjanji obeh paketov in oba nabora s pokritostjo V8.
- Preverjanja so potekala brez povezave z bazo ali produkcijo. Produkcijska gradnja ostaja nepreverjena, ker konfiguracija Next.js med gradnjo nalaga zaščiteni `.env`.

## Evidenca MCP-04

- Odjemalec preveri konfiguracijo iz okolja in tri operacije kliče prek izbranega izvora. HTTP dovoli samo na naslovih `localhost`, `127.0.0.1` in `[::1]`. Prijavi in podatkovnim zahtevkom doda `Origin` iz konfiguracije. Sejne piškotke Better Auth hrani v pomnilniku, upošteva posodobitve in združi sočasne prijave. Privzeta časovna omejitev posameznega zahtevka je 15 sekund. Po 401 se zahtevek ponovi največ enkrat.
- `pnpm --filter @prvihxi/mcp-server test` je zgradil paket in uspešno izvedel vseh 12 ciljnih testov z nadomestnim HTTP odjemalcem. Uspela sta obstoječi `pnpm lint` in ločeni ESLint za novi datoteki. `pnpm test` je izvedel 253 uspešnih testov, en obstoječi integracijski test z namensko bazo pa je privzeto preskočen.
- Preverjanja so uporabila izmišljene poverilnice in nadzorovane odzive brez povezave z zunanjo storitvijo. Dejanska prijava proti aplikaciji je del poznejšega lokalnega preizkusa.

## Evidenca MCP-05

- `McpServer` in `StdioServerTransport` iz uradnega SDK-ja izpostavljata natančno `search_players`, `get_player_status` in `update_player_status` ter statični vir `prvihxi://model/nogometas`. Zod preveri argumente pred podatkovnim klicem. Uspeh vrne strukturiran rezultat, napaka pa varno besedilo in oznako `isError`. Diagnostika uporablja `stderr`.
- `pnpm --filter @prvihxi/mcp-server test` je zgradil paket in izvedel vseh 14 testov. Dva testa uporabljata dejanski SDK odjemalec in MCP podproces. Preverita inicializacijo, odkrivanje orodij, branje vira brez konfiguriranega API-ja, klice vseh treh orodij proti nadomestnemu HTTP API-ju na loopback naslovu, zavrnitev neveljavnih vhodov brez HTTP klica in varne odgovore na napake.
- Uspeli so korenski `pnpm lint`, ločeni lint MCP paketa in `pnpm test` z 253 uspešnimi testi in enim privzeto preskočenim integracijskim testom. Uporabljene so bile izmišljene poverilnice. Preizkus proti delujoči aplikaciji je del MCP-09.

## Evidenca MCP-06

- [README](../../../mcp-server/README.md) vsebuje navodila za zagon in preverjen predlog bloka TOML. Razčlenjevanje predloga skupaj z obstoječo projektno konfiguracijo je uspelo. Primeri JSON in sintaksa ukazov PowerShell so veljavni. Gradnja in vseh 14 testov MCP paketa so uspeli, vključno z odkrivanjem orodij prek SDK odjemalca brez računa.
- **Ročno preverjanje uporabnice.** Uporabnica je v `.codex/config.toml` dodala konfiguracijo `prvihxi`, nastavila začasne izmišljene okoljske spremenljivke, uspešno zgradila MCP paket in ponovno zagnala Codex. Ukaz `/mcp verbose` je potrdil `prvihxi: connected (3 tools)`, odkrivanje orodij `get_player_status`, `search_players` in `update_player_status` ter vira `model-nogometas` (`prvihxi://model/nogometas`). Obstoječi Playwright MCP je bil prav tako povezan s 25 orodji.
- Preverjanje je zajelo odkrivanje orodij in vira. Dejanska prijava v aplikacijo in izvajanje operacij nad njo ostajata nepreverjena.

## Evidenca MCP-07

- Korenski `pnpm lint` vključuje preverjanje TypeScript za MCP paket. Korenski `pnpm test` izvede obstoječa backend in frontend testa ter MCP paket, katerega testni ukaz zgradi TypeScript in zažene vse teste, vključno s protokolarnima testoma prek `stdio`.
- CI lint opravilo uporablja korenski lint. CI gradnja po generiranju Prisma Clienta izvede gradnjo MCP paketa pred aplikacijsko gradnjo. CI test opravilo ohranja teste frontenda in backenda s pokritostjo ter izvede MCP teste. Ti testi uporabljajo nadomestne HTTP odzive in lokalni loopback strežnik, brez baze, pravih poverilnic ali produkcije. Artefakt aplikacije in pogoji za objavo na Render ostajajo vključeni.
- `pnpm install --frozen-lockfile` ni uspel, ker je dostop do pnpm store operacijskega zaklepa zavrnjen (`ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK`, dostop zavrnjen). Preverjanja kode so uspela z že nameščenimi odvisnostmi.
- `pnpm lint`, `pnpm test` in `pnpm --filter @prvihxi/mcp-server build` so uspeli. Testi so izvedli 147 backend testov (en integracijski test preskočen), 106 frontend testov in vseh 14 MCP testov, vključno z obema `stdio` testoma.
- `pnpm build` je uspel. Gradnja Next.js je izpisala opozorilo Better Auth o privzeti skrivnosti in manjkajočem base URL, ker okolje gradnje teh vrednosti ne vsebuje. Dejansko GitHub Actions workflow bo preverjen po odprtju PR.
- Pregled diff potrjuje, da spremembe niso posegle v poslovno logiko, avtentikacijo, podatkovni model, migracije ali lokalne spremembe `docker-compose.yml`.
## Evidenca MCP-08

- V lokalnem Docker PostgreSQL je bilo potrjeno `current_database() = prvihxi_test` in `current_schema() = public`. Aplikacija Next.js je delovala na `http://127.0.0.1:3109` z izrecnim `DATABASE_URL` za `127.0.0.1:5433/prvihxi_test`.
- Namenski MCP uporabnik je bil ustvarjen prek obstoječega Better Auth endpointa. Vloga `urednik` je bila dodeljena po vzorcu iz US-09 po ponovnem preverjanju ciljne baze. Skripta ne izpiše poverilnic.
- Preverjanje je potrdilo, da je uporabnik neblokiran, da je prijava prek Better Auth uspešna in da seja z vlogo urednik doseže lokalni API. Prvi poskus preverjanja uredniškega API-ja je vrnil HTTP 400, ker je manjkal obvezni parameter `q` z najmanj dvema znakoma. Preverjalna skripta je bila popravljena na `q=Nov&limit=1`; uspešen ponovni izid je bil `Better Auth prijava in dostop urednika sta uspešna.`
- Preverjanja in zapis so bili omejeni na lokalno bazo `prvihxi_test`. Produkcija in drugi uporabniki niso bili uporabljeni.

## Evidenca MCP-09

- Dejanski preizkus je bil izveden v Codexu prek povezanega MCP strežnika proti lokalni aplikaciji `http://127.0.0.1:3109` in izključno podatkovni bazi `prvihxi_test`, shemi `public`. Ciljna baza je bila pred zapisom potrjena iz strežniške povezave PostgreSQL.
- `search_players` je našel testnega nogometaša z ID-jem `t06-igralec-1`. `get_player_status` je potrdil začetni status `na_voljo` in opombo `null`.
- Po odobritvi uporabnice je `update_player_status` nastavil status `poskodovan` in opombo `MCP-09 test statusa`. Naslednji `get_player_status` je potrdil zapis. Orodje je nato obnovilo status `na_voljo` in opombo `null`, končno branje pa je potrdilo povrnitev začetnih vrednosti.
- Preizkus je uporabljal samo lokalno testno okolje. Poverilnice niso vključene v evidenco. MCP-10 ostaja neizveden, ker gre za neobvezno produkcijsko preverjanje.