# 005 – Izvedbene naloge za MegaLinter

[Specifikacija](spec.md) · [Tehnični načrt](plan.md)

**Stanje** Lokalno so potrjeni T03, T04 in T08–T10. Za dejansko izvajanje na GitHubu, odprte ugotovitve pregledovalnikov in zaščito veje glej spodnja dokazila.

## Sklop A – Orodja, vhod in pravila kakovosti (K01–K03)

- [ ] **T01** Preveri izvor in digest polne slike MegaLinter 9.5.0 iz GHCR. V korenu dodaj `.mega-linter.yml` z izključno štirimi odobrenimi imeni. Zabeleži vgrajene različice, dejansko različico ESLinta in učinkovit izbor enega linterja na korak. Preveri, da manjkajoče orodje povzroči neuspeh.
- [ ] **T02** Pripravi skupni izbor izvornih datotek po razliki med skupnim prednikom in glavo PR ter ločen vhod za celoten graf odvisnosti. Preizkusi več commitov, preimenovanje, izbris, poti `(prijava)` in `[id]`, presledke, povezavo izven korena, izključene izhode, prazno razliko in neveljaven SHA. Dokaži, da neznan primerjalni commit ne povzroči lažnega uspeha.
- [x] **T03** Dodaj ločen profil ESLint nad obstoječo konfiguracijo. Preveri razrešitev odvisnosti ter dejanski izbor TS in TSX. Za nedosegljivo kodo, tri napake obravnave izjem, neuporabljene spremenljivke in kompleksnost 15/16 zabeleži pričakovano pravilo in izhodno kodo.
- [x] **T04** Dodaj štiri preverjanja razvojnih bližnjic. Preizkusi prazni `catch` tudi s komentarjem, nadomestni met izjeme, `.skip` in `.only` pri `test`, `it` in `describe`. Dokaži, da obstoječi `it.runIf` ostane veljaven, dodatni `it.only` v kopiji iste datoteke pa pade.
- [ ] **T05** Nastavi JSCPD na 5 %, najmanj 8 vrstic in 70 žetonov. Preveri vzorce pod pragom, na meji in nad njo, primer z enim spremenjenim virom ter dvojnik v nespremenjenem ali generiranem viru. Zabeleži izmerjene odstotke in število analiziranih datotek. Odstopanja od dokumentirane meje uskladi pred uvedbo.

**Dokaz sklopa** je ponovljiv lokalni preizkus obsega in pravil. Obstoječi `pnpm lint` ohrani dosedanje vedenje.

## Sklop B – Varnost kode in odvisnosti (K04–K05)

- [ ] **T06** Pripravi lokalna pravila Semgrep za TypeScript, React, Next.js in Node.js. Preveri razrešitev lokalnega YAML v izbrani sliki, seznam naloženih pravil, obravnavo TSX in testov ter vsaj štiri nevarne in štiri varne primere. Napačna konfiguracija in manjkajoča pravila morajo povzročiti neuspeh.
- [ ] **T07** Nastavi Trivy za celotni skupni zaklepni zapis v9, vključno z razvojnimi odvisnostmi. Preveri prisotnost obeh uvoznikov ter neposrednih in prehodnih paketov v rezultatu. S kontrolnim vhodom potrdi zavrnitev HIGH in CRITICAL tudi ob spremembi samo dokumentacije. Preveri še manjkajoči lockfile, neprepoznan vhod in nedostopno bazo ranljivosti brez veljavne lokalne kopije.

**Dokaz sklopa** so dejanski izidi obeh pregledovalnikov na varnih preizkusnih vhodih, potrjen obseg in pregled začetnih ugotovitev. Za preizkus ne spreminjaj produkcijskih odvisnosti.

### Lokalni dokazi in ponovitev za A in B

- `node --test megalinter/kakovost.test.mjs megalinter/vhod.test.mjs` je opravil 13/13 preverjanj. `pnpm lint` in `pnpm test` sta uspela (275 backend, 108 frontend, 16 MCP, en pogojni preskok US-09). Ločeni meritvi Vitest sta pokazali 85,90 % pokritost vrstic backenda in 75,25 % frontenda.
- **T01** Uporabnica je potrdila digest GHCR v9.5.0, različice v sliki in posredovanje TS/TSX profila. CI uporablja nespremenljivo referenco v `megalinter/ci.mjs`. Odprti ostajata preverjanji vseh štirih pregledovalnikov v isti izvedbi in manjkajočega orodja.
- **T02** Primerjava `786c060..a1da484` je izbrala 26 virov, primerjava lokalnega main z glavo pa nič. Prazna razlika je ohranila šest vhodov Trivy. Neveljavni SHA so zavrnjeni. Poti, izločitve in načini povezav so preverjeni s kontrolnimi vnosi. Git uporablja `--no-renames --diff-filter=ACMT`, zato od preimenovanja ostane dodana ciljna pot. Dejanski preizkus preimenovanja in izbrisa v zgodovini še manjka.
- **T03 in T04** Projektni ESLint 10.15.0 je z ločenim profilom in `--print-config` potrdil TS in TSX. Negativna nabora sta vrnila 1 z ugotovitvami na pričakovanih vrsticah za `no-unreachable`, `no-ex-assign`, `no-useless-catch`, `no-unsafe-finally`, `@typescript-eslint/no-unused-vars`, `complexity` pri 16 in `no-restricted-syntax` za vse štiri bližnjice. Kompleksnost 15 in izvirni US-09 sta vrnila 0, njegova kopija v pomnilniku z dodanim `it.only` pa 1.
- **T05–T07** Prag JSCPD ostaja 5 % pri 8 vrsticah in 70 žetonih. Simulacija zavrne tudi natanko 5 %. Dejanska meritev meje in uspešna poročila JSCPD ter Semgrep še niso potrjeni. Trivy je pri lokalnem zagonu zaznal HIGH/CRITICAL za `cross-spawn@7.0.6`, `effect@3.20.0` in `mysql2@3.24.4`. Ugotovitve ostajajo obvezne. Preglej izpis Trivy, preveri združljivost popravkov in po posodobitvi grafa ponovi pregled. Za manjkajoča poročila preglej `docker.log` in podimenik `porocila` na poti, ki jo izpiše `kontrole.mjs`. Dnevniki so zunaj projekta.

Iz korena zaupanja vredne delovne kopije z obstoječimi zaklenjenimi odvisnostmi izvedemo spodnje ukaze. Za vsebnik potrebujemo Linuxu združljive povezave pnpm v korenskem `node_modules`. Konfiguracija in zaganjalnik morata izvirati iz pregledane kopije. Iz glave PR se berejo samo podatki Git. Oznako primerjamo z objavljenim digestom GHCR pred uporabo. Zaganjalnik uporabi lokalno razrešen digest, sam ne preverja njegove pristnosti.

```powershell
docker pull ghcr.io/oxsecurity/megalinter:v9.5.0
docker image inspect ghcr.io/oxsecurity/megalinter:v9.5.0 --format '{{json .RepoDigests}}'
node --test megalinter/kontrole.mjs
node megalinter/zagon.mjs (git rev-parse main) (git rev-parse HEAD)
```

Zadnji ukaz za lokalno primerjavo zajame le vsebino commitov. Za PR podamo natančna SHA osnovne revizije in glave. Če v razliki ni izvornih datotek, teče samo Trivy. Kontrolni primeri za pregledovalnike so ločeni od te primerjave.

## Sklop C – CI, povzetek in varen komentar (K06–K07)

- [x] **T08** V obstoječi cevovod dodaj opravilo `megalinter` za PR v `main` z dovoljenjem `contents: read`. Dodaj pripravo, štiri prepoznavne korake in povzetek. Preveri 4 uspehe, neuspeh prvega orodja z nadaljevanjem ostalih, napako priprave, dovoljen prazen izbor ter nepričakovani preskok. Primerjaj prvotne pogoje in odvisnosti vseh petih obstoječih opravil.
- [x] **T09** Razširi zaupanja vredni `workflow_run` s samostojnim komentarjem MegaLinter. Uporabi že preverjeno povezovanje PR z zagonom. Ne zahtevaj rezultata E2E za objavo MegaLinterja. Preveri pravice, odsotnost checkouta, dostopa do artefaktov in izvajanja kode PR v privilegiranem delu.
- [x] **T10** Simuliraj PR iz istega repozitorija in forka, nejasno povezavo, napačen cilj, zastarel SHA, ponovni poskus, napako priprave, prazen izbor ter prehod iz neuspeha v uspeh. Potrdi en posodobljen komentar in neodvisnost komentarja E2E. Ohrani obstoječe teste komentatorja.
- [ ] **T11** Dopolni slovenska navodila za lokalni pregled, razlago pragov, primerjavo z osnovno vejo in odpravo napak. Preveri sintakso obeh workflowov tudi z orodjem za GitHub Actions, če je na voljo. Izvedi `pnpm lint`, `pnpm test`, `pnpm e2e:typecheck`, pregled pokritosti obeh paketov in `git diff --check`. Preveri izključitve poročil in odsotnost sprememb zaščitenih datotek.

### Dokazi sklopa C

- **T08** Razčlenjeni definiciji imata glede na HEAD enaka opravila lint, build, test, e2e in deploy. Novi korak izbora je na dveh primerjavah Git vrnil 0 in 26 virov. V Bashu je 12/12 simulacij dejanskega povzetka pravilno obravnavalo uspeh, napako priprave, vsako posamezno napako ali nepričakovan preskok, prazen izbor in manjkajoči Trivy. Pogoji po uspešnem izboru dovoljujejo nadaljevanje po napaki. Dnevnik je v artefaktu posameznega poskusa 7 dni.
- **T09–T10** Pisanje je samo v `workflow_run` brez checkouta. Komentar MegaLinter uporablja samo metapodatke opravil. E2E uporablja tudi metapodatke videoartefaktov s hrambo 90 dni. Ciljni zagon `pnpm --filter backend exec vitest run e2e/komentar.test.ts` je potrdil 18/18 primerov nad dejanskima skriptama s simuliranim API. Preverjeni so tudi sočasna prisotnost obeh opravil, ločena objava, napaka, ponovni uspeh in preprečevanje podvajanja.
- **T11** Oba YAML sta uspešno razčlenjena, `actionlint` ni nameščen. Strožji ESLint za spremenjeni test in `git diff --check` sta uspela. Prej potrjenih 5/5 E2E, 399 avtomatiziranih in 13/13 pomožnih testov nismo ponavljali. Prvi PR je potrdil izvedbo vseh štirih pregledovalnikov. Ponovitev po popravku čiščenja še ni potrjena.

### Prvi zagon na GitHub Actions

ESLint, JSCPD, Semgrep in Trivy so vsi izpisali `Successfully linted all files without errors`. Vsi štirje koraki so nato padli zaradi `EACCES` pri odstranjevanju podimenikov `izhod/IDE-config` oziroma dnevnika v `izhod/linters_logs`. Uspešen izpis pregledovalnikov še ne dokazuje, da je zaganjalnik potrdil vsa poročila JSON. E2E, build, lint in avtomatizirani testi so uspeli.

Na Linuxu zaganjalnik pred obdelavo poročil vrne lastništvo začasnega izhoda izvajalniku. Napake čiščenja izpiše ločeno. Na naslednjem zagonu preverimo vse štiri izide, pokritost poročil in odsotnost opozoril pri čiščenju.

**Dokaz sklopa** so lokalni rezultati in nato prvi odobreni PR z vidnim opravilom, štirimi izidi ter nespremenjenim obstoječim cevovodom. Dejanski komentar zahteva posodobljeno definicijo na privzeti veji.

## Sklop D – Potrditev na GitHubu in obvezno preverjanje (K06–K07)

- [ ] **T12** Po uvedbi v privzeto vejo na odobrenem poskusnem PR potrdi dejanski komentar, povezavo do pravega poskusa in njegovo posodobitev brez podvajanja. Potrdi tudi delovanje obstoječega komentarja E2E.
- [ ] **T13** Po izrecni odobritvi skrbnika dodaj dejansko ime preverjanja med obvezna preverjanja za `main`. Evidentiraj prejšnje in novo stanje brez odstranjevanja zahtev. Na poskusnem PR z namensko nenevarno kršitvijo potrdi neuspeh, blokirano združitev in komentar. Odstrani kršitev ter potrdi uspeh, posodobitev komentarja in sprostitev te blokade.

**Zaključek** zahteva povezave do dejanskih zagonov, komentarja in dokaz nastavitve zaščite veje. V končni različici ne sme ostati namerna kršitev, izklop obveznega pregledovalnika ali izjema za celotno datoteko.
