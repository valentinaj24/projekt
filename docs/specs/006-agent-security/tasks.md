# 006 – Naloge in dokazi

[Specifikacija](spec.md) · [Načrt](plan.md)

- [x] A – Pripni agnix, preveri vhod in dokumentirano podporo.
- [x] B – Dodaj projektna pravila ter pozitivne in negativne kontrole.
- [x] C – Omeji sprožitve, loči komentar in preveri odziv na neuspeh.
- [x] D – Izvedi ciljne lokalne kontrole in evidentiraj omejitve.
- [ ] GitHub – Potrdi dejanski zagon agnix in objavo ter posodobitev komentarja po uvedbi v main.


## Lokalna dokazila na veji feature/agent-security

Pregledana je revizija `ce82525` po združitvi PR #19. Vsi trije projektni pregledi so uspeli. Ugotovljeni so profil prvihxi z izklopljenim omrežjem in osmimi prepovedmi dostopa, strežnika Playwright 0.0.86 in PrvihXI ter skilla add-feature in write-tests. Ukaz npx ob običajni uporabi lahko prenese paket, lokalni strežnik pa potrebuje zgrajeni dist in poverilnice urednika. Pregled ne izvaja nobenega od teh ukazov. Prepozna imena dovoljenih spremenljivk brez branja vrednosti.

Prvotni vzorci so opozorili na regularni izraz v hooku in izmišljene prijavne podatke v testih. Po popravku razlikujemo klic metode na regularnem izrazu od zagona ukaza. Za mcp-server/test izločimo dve konkretni izmišljeni gesli in kratka polja token v testnih odgovorih. To je omejitev zaznavanja, ne jamstvo, da datoteke ne vsebujejo drugih skrivnosti.

- Python je opravil 7/7 ciljnih testov, tudi preverjanje dejanske revizije, zavrnitev sprememb, obravnavo povezav, simuliran vmesnik agnix in filtre YAML.
- Node.js je opravil 13/13 simulacij skript workflow_run. Vključeni so fork, neuspeh, neuspešna priprava, posodobitev, napačen PR, zastarel poskus in novejši zagon.
- Povzetek v Bashu je prestal 12 kombinacij uspeha, napake in preskoka. Oba workflowa sta razčlenjena s PyYAML. Orodje actionlint ni na voljo.
- Lokalne izvedbe agnix ni bilo. Paket ni nameščen in pip v peskovniku ni našel različice 0.69.0. Referenco in hash za Linux smo preverili po objavi na PyPI. Dejanski zagon mora v CI najprej zaznati neveljavno definicijo MCP in manjkajočo glavo SKILL.md, nato pregledati projekt.
- Spremenjena pravila pregledovalnika po prvi uvedbi veljajo za naslednje PR po združitvi. Pred prvo uvedbo primerjamo tudi SHA-256 skripte v workflowu. Spremembe te skripte zahtevajo uskladitev začetne kontrolne vsote. Ta preverba ne nadomešča pregleda sprememb workflowa.

## Ponovitev iz korena (Python 3.11+, PyYAML za teste in Node.js 22)

```powershell
$sha = git rev-parse HEAD
foreach ($sklop in 'codex','skills','mcp') {
    python -I .github/agent-security/pregled.py $sklop $sha
    if ($LASTEXITCODE -ne 0) { throw "Neuspeh $sklop" }
}
python -B .github/agent-security/test_pregled.py
node --test .github/agent-security/komentar.test.mjs
```

## Potrditev na GitHubu

1. Na prvem PR v main preverimo namestitev, štiri izide v agent-security in povzetek. Ob napaki preverimo kodo pravila in prizadeto datoteko lokalno. Obveznih pravil ne izključujemo.
2. Ko je komentator v privzeti veji, na ločenem PR dodamo neškodljiv neveljaven SKILL.md brez glave. Pričakujemo rdeč izid in en komentar s povezavo na poskus. Popravimo glavo, preverimo zelen izid in posodobitev istega komentarja. Za preverjanje ne spreminjamo dovoljenj ali dejanskih strežnikov.
3. Na PR brez relevantnih sprememb potrdimo odsotnost zagona. Dokazila o zagonih in komentarju še niso na voljo.
