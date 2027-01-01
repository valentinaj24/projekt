# 006 – Tehnični načrt

[Merila](spec.md) · [Naloge in dokazi](tasks.md)

## A – Vhod in orodje

Uporabimo [agnix 0.69.0](https://github.com/agent-sh/agnix/releases/tag/v0.69.0) iz [PyPI](https://pypi.org/project/agnix/0.69.0/#files). Linux x86-64 glibc wheel vsebuje izvedljivo datoteko. Namestitev v začasno okolje zahteva točno različico in SHA-256, brez izvornih distribucij ali dodatnih odvisnosti. [Specifikacija orodja](https://github.com/agent-sh/agnix/blob/main/SPEC.md) opisuje Codex, SKILL.md in MCP. Za konkretni tabeli mcp_servers in profil prvihxi dodamo lastno validacijo TOML. Podpore za poljubno poslovno logiko strežnika ne predpostavljamo.

Python 3.11+ iz Gitovih objektov izbrane revizije prebere samo običajne datoteke dovoljenih poti. Izloči odvisnosti in gradnje. V prazen imenik prenese samo deklarativne vhode za agnix. Skripte pregleda kot besedilo. Brez uvoza modulov iz projekta, eval, shell izvajanja, samodejnih popravkov ali odkrivanja uporabnikovih konfiguracij. CI loči omrežno namestitev od pregleda v omrežnem imenskem prostoru Linux brez zunanjih povezav.

## B – Projektna pravila

Preverimo odobreni profil, vse prepovedi dostopa do datotek, točna ukaza Playwright in PrvihXI z argumenti, imeni spremenljivk in dovoljenimi orodji. Za obstoječa hooka (deklaracijo in skripto) in pravila ukazov je osnova pregledana vsebina s poenotenimi prelomi vrstic. Sprememba teh zaščit zahteva predhoden ločen pregled politike. Za Markdown in skripte uporabimo omejena pravila za neposreden obhod zaščit, poverilnice in nevarno izvajanje. Izpis vsebuje samo kategorijo in kodo pravila. Nizi, vzdevki in posredno sestavljeni ukazi lahko uidejo vzorcem. Poštena omemba prepovedanega ukaza lahko sproži lažni alarm.

## C – GitHub Actions

Običajni pull_request ima samo contents: read. Po uvedbi vzamemo pregledovalnik iz osnovne revizije. Prva uvedba potrebuje pregled samega preverjevalnika na PR. Ne zaupamo nastavitvam agnix iz pregledovanega drevesa. Ločeni workflow_run po vzoru E2E uporabi samo metapodatke API in lastno predlogo. Brez checkouta, prenosa artefaktov ali dodatnih GitHub Secrets. Pred objavo preveri izvor, številko PR, SHA, veji, repozitorija in aktualni poskus. Objava nima vpliva na izid analize.

## D – Potrditev

Na prvem PR preverimo namestitev in štiri korake. Po uvedbi v main na poskusnem PR preverimo varen in neveljaven primer ter en posodobljen komentar. Pri spremembi samo dokumentacije zunaj obsega pričakujemo odsotnost zagona. GitHubov filter paths je omejen na prvih 300 spremenjenih datotek in pri zelo velikih razlikah lahko deluje drugače. Preverjanja s filtrom poti ne dodamo brezpogojno med zahtevana preverjanja.
