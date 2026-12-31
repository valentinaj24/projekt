# 004 – Pet E2E-testov v CI/CD PrvihXI

## Namen in obseg

Ob vsakem pull requestu (PR) v `main` želimo pred združitvijo preveriti pet uporabniških poti v dejanskem Chromiumu. Merila izhajajo iz [uporabniških zgodb](../../05-uporabniske-zgodbe.md). [Tehnični načrt](plan.md) in [naloge](tasks.md) določajo izvedbo in dokaze. Dokumenti so predlog za pregled pred implementacijo.

## Zahteve in kriteriji sprejemljivosti

### E2E-01 – Registracija in prijava (US-01)

Gost na `/registracija` vnese ime, enolično e-pošto in geslo z vsaj 8 znaki. Izbira vloge ni na voljo. Po registraciji vidi »Sestavi moštvo« na `/mostvo` in ima vlogo `menedzer`. Po odjavi ga tudi neposreden obisk zaščitene strani vrne na `/prijava`. Napačno geslo prikaže »Napačna e-pošta ali geslo.«. S pravilnim geslom znova pride na `/mostvo` in ostane prijavljen po osvežitvi.

### E2E-02 – Sestava moštva (US-02)

Menedžer brez moštva na `/mostvo` poimenuje moštvo in izbira igralce. Začetni proračun je 100,0 mio. Četrti igralec istega kluba je onemogočen z razlogom »Največ 3 igralci iz istega kluba«. Pri 14 igralcih in pri 15 igralcih za 101,0 mio shranjevanje ni mogoče. Po zamenjavi predragega igralca shrani »E2E Zeleni«. Po osvežitvi vidi vseh 15 pričakovanih igralcev (2 VR, 5 OB, 5 VE, 3 NA), vrednost 90,0 mio in preostanek 10,0 mio. Obrazca za novo moštvo ni več.

### E2E-03 – Iskanje in filtriranje (US-08)

Menedžer na `/nogometasi` pri 36 igralcih vidi 25 vrstic na prvi in 11 na drugi strani. Z druge strani uporabi priimek »Zor«, pozicijo VE, klub E2E Jantar in zgornjo mejo 6,0 mio. Ostanejo le Luka Zoran in Miha Zorec. Dva klika na »Cena« dokažeta vrstna reda 5,5 → 6,0 in 6,0 → 5,5. Iskanje neobstoječega priimka vrne »Ni zadetkov«. Povezava »Počisti filtre« izprazni štiri polja in obnovi seznam ob ohranjeni razvrstitvi.

### E2E-04 – Prestop (US-04)

Menedžer na `/postava` preveri začetnega branilca Aleša Jantarja. Na `/prestopi` ima en prost prestop. Med kandidati so samo branilci zunaj moštva. Izbere Vida Sokola in pred potrditvijo vidi 8,5 mio. Po potrditvi je v zgodovini en brezplačen prestop s pravilnim parom, prostih prestopov je 0. Pred drugim veljavnim prestopom vidi opozorilo o 4 točkah in ga ne potrdi. Po ponovnem obisku `/mostvo` ostane 15 igralcev, 8,5 mio in novi branilec namesto starega. Po osvežitvi `/postava` je novi igralec v začetni enajsterici. Branje baze potrdi isto mesto 3 v odprtem krogu.

### E2E-05 – Urejanje statusa (US-09)

Menedžer na `/urednik/nogometasi` vidi »Ni dostopa«. Žan Brezar je v začetni postavi brez opozorila. Po menjavi računa urednik poišče igralca, izbere »Poškodovan« in preveri, da 101 znak opombe onemogoči shranjevanje. Shrani veljavno opombo do 100 znakov. Vidi »Status nogometaša je shranjen.« in po osvežitvi enaki vrednosti. Po ponovni prijavi menedžer na seznamu vidi oznako in ob prehodu z miško točno opombo. Na igrišču vidi oznako in v opozorilu ime igralca. Povrnitev potrdi začetni status in prazno opombo.

### K01 – Ponovljivost

- Playwright odkrije natanko pet slovenskih scenarijev. Vsak izvede povezana dejanja prek vmesnika brez nadomestne avtentikacije ali prestrezanja poslovnih odgovorov.
- Vsak uspe samostojno. Dva čista zagona, od tega eden v obratnem vrstnem redu, vrneta 5/5 brez ponovitev. Nobena seja ali sprememba drugega testa ni predpogoj.

### K02 – Izolacija in varnost

- Lokalno in v CI je edini dovoljeni cilj nov začasni PostgreSQL 17, baza `prvihxi_e2e`, shema `public`. Pred prvim zapisom se ujemajo izvor povezave, identiteta vsebnika, strežniški cilj, vloga in pričakovano stanje za fazo.
- Manjkajoča nastavitev, napačen cilj, tunel, nepričakovana zgodovina ali podatki ustavijo postopek pred zapisom. Negativne primere preverimo z izmišljenimi vhodi in simuliranimi odgovori, brez povezave z razvojnimi ali oddaljenimi bazami.
- Gradnja za E2E, aplikacija, migracije in priprava delujejo brez datotek okolja in podedovanih povezav. Vsi računi so izmišljeni. Rok je uro pred prvo prihodnjo tekmo. Po delnem neuspehu je povrnitev preverljiva.
- Obstoječi seed, njegova varnost, shema, migracije, avtentikacija, avtorizacija in `docker-compose.yml` ostanejo nespremenjeni.

### K03 – CI in dokazi

- PR v `main` sproži `e2e`. Neuspeh testa povzroči rdeče preverjanje. Če je okolje pripravljeno, se izvedejo tudi preostali testi. Napaka priprave ali gradnje ne more dati zelenega rezultata E2E.
- Pri 5/5 ni videoartefakta. Pri nadzorovanem neuspehu 4/5 artefakt vsebuje predvajljiv posnetek neuspelega testa in nobenega uspešnega. Hramba je 90 dni. Napaka pred snemanjem se označi brez izmišljene povezave.
- Po uvedbi komentiranja v privzeto vejo en posodobljen komentar na PR prikazuje pet izidov, seštevek, povezavo do zagona in povezavo do videa, kadar obstaja. Starejši zagon ne prepiše novejšega. Neizvedeni testi so označeni ločeno.
- Koda PR nima pravic pisanja komentarjev ali dostopa do produkcijskih skrivnosti. Privilegirani del ne izvaja kode PR in ne odpira vsebine njegovih artefaktov.
- Obvezni `e2e` po vključitvi v zaščito veje dokazano blokira združitev ob 4/5. Po odstranitvi začasne napake je izid 5/5. Končna veja ne vsebuje namernega neuspeha.
- Obstoječi `lint`, `build`, `test` in `deploy` ostanejo ohranjeni. Deploy ostane vezan na push v `main` in odvisen od prvih treh opravil. Privzeti testi ne zahtevajo E2E-baze.
