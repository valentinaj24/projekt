# 007 – Tehnični načrt

## Lokalna alternativa

Za neposredno uporabo v razvojnem agentu odpri [SKILL.md](spec-adr-compliance/SKILL.md)
in naroči pregled po teh navodilih. Za samodejno odkrivanje je ciljna pot
`.agents/skills/spec-adr-compliance/SKILL.md`. Primer poziva po namestitvi

> Uporabi $spec-adr-compliance za pregled združenega PR #13 (US-09).
> Rezultat shrani v docs/specs/007-spec-adr-compliance/review-report.md.

Agent preveri povezavo med PR-jem in združitvijo, primerja prvi starš
z združitvijo in loči nove specifikacije od že veljavnih zahtev. Potrebuje
lokalno zgodovino obeh revizij. Če je zgodovina nepopolna, navede vrzel.
Za drug PR izberi drugo ime poročila, da ohraniš prejšnje ugotovitve.

## GitHub Agentic Workflow

1. [Sprožilec](https://github.github.com/gh-aw/reference/triggers/) omeji dogodek `pull_request` na `closed` in cilj `main`. Pogoj `merged == true` varuje aktivacijo. Skupina sočasnosti po številki PR zaporedno obravnava ponovitve. Filter dopušča razcepe, a GitHub lahko zadrži skrivnost ali omeji žeton na branje, tudi pri Dependabotu. Tak zagon zahteva ročni pregled. Privilegiranega dogodka `pull_request_target` ne uporabljamo.
2. Priprava v izoliranem Pythonu bere strani API-ja za datoteke PR, drevesi obeh SHA in besedila prek Git blobov. Vhodna imena ostanejo podatki JSON. Datoteke dobijo številska imena. Izločimo občutljive poti, povezave in binarne vsebine. Indeks označi vrzeli zaradi omejitev API-ja ali velikosti (200 kB za blob, 250 kB za zapis, 4 MB za zapise skupaj). Napaka API-ja ustavi korak in zahteva ponovitev.
3. [Codex prek GitHub Copilot inference](https://github.github.com/gh-aw/reference/engines/codex/#github-copilot-inference) uporablja `model-provider: github` in `model: copilot/auto`. Opravilo `agent` ima le `contents: read` in `pull-requests: read`. Nastavitve `github: false`, `bash: false` in `cli-proxy: false` izključijo GitHub MCP, lupino agenta in posredovanje prek CLI. Safe Outputs je dostopen neposredno prek MCP. Pripravo podatkov in preverjanje dvojnikov izvajata določena koraka workflowa. Agent ne zaganja projektnega MCP, aplikacije ali baze.
4. [Safe Outputs](https://github.github.com/gh-aw/reference/safe-outputs/) sprejme `noop` s povzetkom ali en `create_issue`. Po zaznavanju groženj ločeno opravilo nastavi naslov in oznako telesa po PR. Prebere vse strani odprtih in zaprtih prijav, izloči PR-je in zavrže podvojeni predlog. Vgrajena primerjava naslova je dodatna zaščita. Če nekdo spremeni naslov in odstrani oznako, povezava ni več zanesljiva.
5. Prevedi iz korena z `gh aw compile spec-adr-compliance --strict --validate`. Lock se generira, ročno ga ne urejamo.

## Omejitev lokalnega pregleda (K06)

Prejšnje merilo »Agent samo bere« smo zožili na zaščito oddaljene kode
in pravila ravnanja z dokazi. [AWF](https://github.github.com/gh-aw/reference/sandbox/)
dovoljuje pisanje v delovni imenik in `/tmp`. Codex ima lahko na voljo
`apply_patch`, čeprav je lupina izključena. Poziv prepoveduje njegovo
uporabo in spremembe `pregled/index.json` ter oštevilčenih datotek.
Sprememba lokalne kopije bi lahko vplivala na sklep. Zaznavanje groženj
in deduplikacija ne preverjata pristnosti lokalnih kopij. Pri preverjanju
ugotovitve primerjaj navedene poti in vrstice z izvirnikom pri ustreznem SHA.

## Vir navodil ob aktivaciji

`checkout: false` izključi prevzem repozitorija v opravilu `agent`.
Opravilo `activation` posebej prevzame konfiguracijske mape, tudi `.github`.
[on.activation-context: current](https://github.github.com/gh-aw/reference/checkout/#activation-context)
uporabi revizijo dogodka. Pri [zaprtju z združitvijo](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request)
je to revizija na ciljni veji `main`. Osnovni SHA ostaja vir začetnih zahtev.

Navodila, uvozi med izvajanjem, veščine in konfiguracija agenta lahko
vključujejo spremembe pravkar združenega PR. Pred združitvijo jih zato
preglej kot zaupanja vredno kodo. Nastavitev je vezana na pogoj združitve
v `main`. Pred razširitvijo na nezdružene PR-je ponovno presodi vir navodil.

## Varnostni pregled pred združitvijo

V opis PR vključi pregled manifesta locka. Posrednik AWF za GitHub Copilot
uporablja obstoječi `COPILOT_GITHUB_TOKEN`. Vsebnik agenta prejme nadomestno
vrednost za `CODEX_API_KEY`. Ključ OpenAI ni potreben. Opravila uporabljajo
samodejni `GITHUB_TOKEN`. Predloga vsebuje
še izbirne sklice GH_AW_DEFAULT_OTLP_ENDPOINT, GH_AW_DEFAULT_OTLP_HEADERS,
GH_AW_GITHUB_MCP_SERVER_TOKEN in GH_AW_GITHUB_TOKEN. Dodatnih skrivnosti ne nastavljaj.
Ogrodje dodeli tudi aktivaciji in zaključku pravice za issues in OIDC.
Preglej te pravice, omejeni checkout konfiguracije, prenos artefaktov,
github-script in setup-node (actions so pripete na SHA). Preveri izvor
`github/gh-aw-actions/setup` (v1.4.8, pripet na SHA) ter različici
Codex CLI za pregled in Copilot CLI za zaznavanje groženj. Pred odobritvijo preglej tudi spremembe samega workflowa,
ker postanejo del zaupanja vredne avtomatizacije.
