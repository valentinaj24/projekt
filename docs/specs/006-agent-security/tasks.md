# 006 – Naloge in dokazi

[Specifikacija](spec.md) · [Načrt](plan.md)

- [x] A – Pripni agnix, preveri vhod in dokumentirano podporo.
- [x] B – Dodaj projektna pravila ter pozitivne in negativne kontrole.
- [x] C – Omeji sprožitve, loči komentar in preveri odziv na neuspeh.
- [x] D – Izvedi ciljne lokalne kontrole in evidentiraj omejitve.
- [x] GitHub – Potrjena namestitev, zagon agnix in obe kontrolni ugotovitvi.
- [ ] GitHub – Potrdi ponovni pregled po popravku referenc ter objavo in posodobitev komentarja po uvedbi v main.


## Lokalna dokazila na veji feature/agent-security

Pregledana je revizija `ce82525` po združitvi PR #19. Vsi trije projektni pregledi so uspeli. Ugotovljeni so profil prvihxi z izklopljenim omrežjem in osmimi prepovedmi dostopa, strežnika Playwright 0.0.86 in PrvihXI ter skilla add-feature in write-tests. Ukaz npx ob običajni uporabi lahko prenese paket, lokalni strežnik pa potrebuje zgrajeni dist in poverilnice urednika. Pregled ne izvaja nobenega od teh ukazov. Prepozna imena dovoljenih spremenljivk brez branja vrednosti.

Prvotni vzorci so opozorili na regularni izraz v hooku in izmišljene prijavne podatke v testih. Po popravku razlikujemo klic metode na regularnem izrazu od zagona ukaza. Za mcp-server/test izločimo dve konkretni izmišljeni gesli in kratka polja token v testnih odgovorih. To je omejitev zaznavanja, ne jamstvo, da datoteke ne vsebujejo drugih skrivnosti.

- Python je opravil 11/11 ciljnih testov, tudi preverjanje dejanske revizije, zavrnitev sprememb, obravnavo povezav, simuliran vmesnik agnix in filtre YAML.
- Node.js je opravil 13/13 simulacij skript workflow_run. Vključeni so fork, neuspeh, neuspešna priprava, posodobitev, napačen PR, zastarel poskus in novejši zagon.
- Povzetek v Bashu je prestal 12 kombinacij uspeha, napake in preskoka. Oba workflowa sta razčlenjena s PyYAML. Orodje actionlint ni na voljo.
- Lokalne izvedbe agnix ni bilo. Paket ni nameščen in pip v peskovniku ni našel različice 0.69.0. Referenco in hash za Linux smo preverili po objavi na PyPI. Dejanski prvi zagon v CI je potrdil obe kontrolni ugotovitvi.
- Spremenjena pravila pregledovalnika po prvi uvedbi veljajo za naslednje PR po združitvi. Pred prvo uvedbo primerjamo tudi SHA-256 skripte v workflowu. Spremembe te skripte zahtevajo uskladitev začetne kontrolne vsote. Ta preverba ne nadomešča pregleda sprememb workflowa.

## Prvi zagon v GitHub Actions in popravek

Priprava, Codex, Skills in MCP so uspeli. agnix 0.69.0 je po kontrolah vrnil 1. Stari dnevnik je vseboval le oznake. Natančnih prvotnih vrstic in števila napak zato ni mogoče rekonstruirati. Pomen in privzete resnosti so iz [kataloga pripete različice](https://raw.githubusercontent.com/agent-sh/agnix/v0.69.0/knowledge-base/rules.json).

| Oznaka | Privzeta resnost | Ugotovitev |
|---|---|---|
| REF-002 | HIGH | Vseh osem lokalnih ciljev povezav AGENTS.md obstaja v Gitu, vendar jih agnix prej ni videl. To je najverjetnejši razlog za napake. |
| CDX-AG-005 | MEDIUM | Sklic na manjkajočo datoteko v AGENTS.md. Prej sta manjkali tudi poti frontend/src/lib/seja.ts in .codex/hooks/lint-changed.mjs. Točno vrstico bo pokazal ponovni zagon. |
| VER-001 | LOW | Manjkajo različice ciljnih orodij ali revizije specifikacij za agnix. Pripeta različica pregledovalnika ni različica Codexa. Ne ugibamo različic. |
| AS-020 | LOW | Obe slovenski glavi opisujeta, kdaj uporabiti skill. Verjetna jezikovna omejitev prepoznave sprožilca. |
| CDX-RL-001 | LOW | 18 prepovedi nima parametra justification. Priporočilo ostaja vidno. Zaščitena datoteka in njen odobreni hash sta nespremenjena. |
| AGM-004 | LOW | Kontekst je v razdelku »Opis projekta«. Verjetna jezikovna omejitev. |

AGNIX je zbirna oznaka zaganjalnika. Nobeno pravilo ni izločeno. Vhod zdaj prikaže samo obstoj desetih točno določenih poti, potrjenih z git ls-tree iste revizije. Za datoteke ustvari prazne predstavitve, za drevesa imenike. Vsebina teh ciljev in sidra niso predmet preverjanja. Manjkajoče poti se ne ustvarijo, povezave se zavrnejo. Ob dodajanju nove povezave je treba dopolniti seznam dovoljenih ciljev.

Izpis uporablja raven level, resnost rule_severity, če je na voljo, dovoljeno relativno pot, vrstico in statičen slovenski opis. Surova sporočila, predlogi in nepričakovane poti se ne objavijo. Informacije in opozorila sama po sebi ne blokirajo. Napake agnix ali projektne kršitve vrnejo 1, tehnična napaka ali neskladje poročila vrne 2. Oboje ustavi uspešno preverjanje. Ciljni testi so potrdili povezave iz Gitove revizije, zavrnitev neveljavnih ciljev, prikrivanje občutljivih podatkov in ločevanje izidov s simuliranimi poročili. Dejanski rezultat po popravku še zahteva nov zagon na GitHubu.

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
