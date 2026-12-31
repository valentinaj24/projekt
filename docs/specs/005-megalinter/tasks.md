# 005 – Izvedbene naloge za MegaLinter

[Specifikacija](spec.md) · [Tehnični načrt](plan.md)

**Stanje** je predlog za pregled. Nobena izvedbena naloga še ni potrjena kot zaključena. Pred implementacijo uporabnica potrdi vse tri dokumente. Pri vsakem sklopu zabeležimo ukaze, izide in morebitne omejitve. Preskusi pravil uporabljajo začasne izmišljene primere brez dostopa do aplikacijske baze.

## Sklop A – Orodja, vhod in pravila kakovosti (K01–K03)

- [ ] **T01** Preveri izvor in digest polne slike MegaLinter 9.5.0 iz GHCR. V korenu dodaj `.mega-linter.yml` z izključno štirimi odobrenimi imeni. Zabeleži vgrajene različice, dejansko različico ESLinta in učinkovit izbor enega linterja na korak. Preveri, da manjkajoče orodje povzroči neuspeh.
- [ ] **T02** Pripravi skupni izbor izvornih datotek po razliki med skupnim prednikom in glavo PR ter ločen vhod za celoten graf odvisnosti. Preizkusi več commitov, preimenovanje, izbris, poti `(prijava)` in `[id]`, presledke, povezavo izven korena, izključene izhode, prazno razliko in neveljaven SHA. Dokaži, da neznan primerjalni commit ne povzroči lažnega uspeha.
- [ ] **T03** Dodaj ločen profil ESLint nad obstoječo konfiguracijo. Preveri razrešitev odvisnosti ter dejanski izbor TS in TSX. Za nedosegljivo kodo, tri napake obravnave izjem, neuporabljene spremenljivke in kompleksnost 15/16 zabeleži pričakovano pravilo in izhodno kodo.
- [ ] **T04** Dodaj štiri preverjanja razvojnih bližnjic. Preizkusi prazni `catch` tudi s komentarjem, nadomestni met izjeme, `.skip` in `.only` pri `test`, `it` in `describe`. Dokaži, da obstoječi `it.runIf` ostane veljaven, dodatni `it.only` v kopiji iste datoteke pa pade.
- [ ] **T05** Nastavi JSCPD na 5 %, najmanj 8 vrstic in 70 žetonov. Preveri vzorce pod pragom, na meji in nad njo, primer z enim spremenjenim virom ter dvojnik v nespremenjenem ali generiranem viru. Zabeleži izmerjene odstotke in število analiziranih datotek. Odstopanja od dokumentirane meje uskladi pred uvedbo.

**Dokaz sklopa** je ponovljiv lokalni preizkus obsega in pravil. Obstoječi `pnpm lint` ohrani dosedanje vedenje.

## Sklop B – Varnost kode in odvisnosti (K04–K05)

- [ ] **T06** Pripravi lokalna pravila Semgrep za TypeScript, React, Next.js in Node.js. Preveri razrešitev lokalnega YAML v izbrani sliki, seznam naloženih pravil, obravnavo TSX in testov ter vsaj štiri nevarne in štiri varne primere. Napačna konfiguracija in manjkajoča pravila morajo povzročiti neuspeh.
- [ ] **T07** Nastavi Trivy za celotni skupni zaklepni zapis v9, vključno z razvojnimi odvisnostmi. Preveri prisotnost obeh uvoznikov ter neposrednih in prehodnih paketov v rezultatu. S kontrolnim vhodom potrdi zavrnitev HIGH in CRITICAL tudi ob spremembi samo dokumentacije. Preveri še manjkajoči lockfile, neprepoznan vhod in nedostopno bazo ranljivosti brez veljavne lokalne kopije.

**Dokaz sklopa** so dejanski izidi obeh pregledovalnikov na varnih preizkusnih vhodih, potrjen obseg in pregled začetnih ugotovitev. Za preizkus ne spreminjaj produkcijskih odvisnosti.

## Sklop C – CI, povzetek in varen komentar (K06–K07)

- [ ] **T08** V obstoječi cevovod dodaj opravilo `megalinter` za PR v `main` z dovoljenjem `contents: read`. Dodaj pripravo, štiri prepoznavne korake in povzetek. Preveri 4 uspehe, neuspeh prvega orodja z nadaljevanjem ostalih, napako priprave, dovoljen prazen izbor ter nepričakovani preskok. Primerjaj prvotne pogoje in odvisnosti vseh petih obstoječih opravil.
- [ ] **T09** Razširi zaupanja vredni `workflow_run` s samostojnim komentarjem MegaLinter. Uporabi že preverjeno povezovanje PR z zagonom. Ne zahtevaj rezultata E2E za objavo MegaLinterja. Preveri pravice, odsotnost checkouta, dostopa do artefaktov in izvajanja kode PR v privilegiranem delu.
- [ ] **T10** Simuliraj PR iz istega repozitorija in forka, nejasno povezavo, napačen cilj, zastarel SHA, ponovni poskus, napako priprave, prazen izbor ter prehod iz neuspeha v uspeh. Potrdi en posodobljen komentar in neodvisnost komentarja E2E. Ohrani obstoječe teste komentatorja.
- [ ] **T11** Dopolni slovenska navodila za lokalni pregled, razlago pragov, primerjavo z osnovno vejo in odpravo napak. Preveri sintakso obeh workflowov tudi z orodjem za GitHub Actions, če je na voljo. Izvedi `pnpm lint`, `pnpm test`, `pnpm e2e:typecheck`, pregled pokritosti obeh paketov in `git diff --check`. Preveri izključitve poročil in odsotnost sprememb zaščitenih datotek.

**Dokaz sklopa** so lokalni rezultati in nato prvi odobreni PR z vidnim opravilom, štirimi izidi ter nespremenjenim obstoječim cevovodom. Dejanski komentar zahteva posodobljeno definicijo na privzeti veji.

## Sklop D – Potrditev na GitHubu in obvezno preverjanje (K06–K07)

- [ ] **T12** Po uvedbi v privzeto vejo na odobrenem poskusnem PR potrdi dejanski komentar, povezavo do pravega poskusa in njegovo posodobitev brez podvajanja. Potrdi tudi delovanje obstoječega komentarja E2E.
- [ ] **T13** Po izrecni odobritvi skrbnika dodaj dejansko ime preverjanja med obvezna preverjanja za `main`. Evidentiraj prejšnje in novo stanje brez odstranjevanja zahtev. Na poskusnem PR z namensko nenevarno kršitvijo potrdi neuspeh, blokirano združitev in komentar. Odstrani kršitev ter potrdi uspeh, posodobitev komentarja in sprostitev te blokade.

**Zaključek** zahteva povezave do dejanskih zagonov, komentarja in dokaz nastavitve zaščite veje. V končni različici ne sme ostati namerna kršitev, izklop obveznega pregledovalnika ali izjema za celotno datoteko.
