# Specifikacija – US-08: Iskanje nogometašev

## 1. Namen

Menedžerju omogočiti samostojen pregled, iskanje in primerjavo nogometašev na podlagi njihovih lastnosti, cene, skupnih točk in trenutne forme.

## 2. Uporabniška zgodba

Kot menedžer želim iskati in primerjati nogometaše po poziciji, klubu, ceni in točkah, da se lažje odločim, koga izbrati.

## 3. Funkcionalne zahteve

- Menedžer ima dostop do samostojne strani s seznamom nogometašev prek navigacijskega menija.
- Seznam omogoča filtriranje po poziciji, klubu in najvišji ceni.
- Iskanje po priimku se izvede pri vnosu najmanj dveh znakov in ne razlikuje med velikimi in malimi črkami.
- Filtre je mogoče uporabljati hkrati.
- Za vsakega nogometaša so prikazani ime, priimek, klub, pozicija, cena, skupne točke in forma.
- Seznam omogoča naraščajoče in padajoče razvrščanje po ceni, skupnih točkah in formi.
- Na posamezni strani je prikazanih največ 25 nogometašev.
- Menedžer lahko počisti vse filtre in iskalni niz.

## 4. Pravila izračuna

- Skupne točke predstavljajo vsoto točk nogometaša iz potrjenih tekem.
- Forma predstavlja povprečje točk v zadnjih petih zaključenih krogih.
- Če je zaključenih manj kot pet krogov, se upoštevajo vsi zaključeni krogi.
- Če nogometaš v upoštevanem krogu nima nastopa z izračunanimi točkami, se za ta krog upošteva vrednost 0.
- Če ni razpoložljivih izračunanih točk oziroma zaključenih krogov, se prikaže vrednost 0.
- Forma se prikaže na eno decimalno mesto.

## 5. Kriteriji sprejemljivosti

- **KS-01:** Menedžer lahko prek navigacijskega menija odpre seznam nogometašev.
- **KS-02:** Seznam je mogoče filtrirati po poziciji, klubu in najvišji ceni, tudi s kombinacijo filtrov.
- **KS-03:** Iskanje po priimku deluje pri vnosu najmanj dveh znakov.
- **KS-04:** Za vsakega nogometaša so prikazani vsi zahtevani podatki.
- **KS-05:** Skupne točke in forma so pravilno izračunane na podlagi obstoječih podatkov.
- **KS-06:** Klik na glavo stolpca za ceno, skupne točke ali formo omogoča razvrščanje v obe smeri.
- **KS-07:** Na strani je največ 25 nogometašev, med stranmi pa je mogoče prehajati.
- **KS-08:** Ob spremembi filtrov ali iskalnega niza se ostranjevanje ponastavi na prvo stran.
- **KS-09:** Če ni zadetkov, se prikažeta sporočilo »Ni zadetkov« in gumb »Počisti filtre«.
- **KS-10:** Gumb »Počisti filtre« ponastavi filtre in iskalni niz.
- **KS-11:** Dostop do strani je omejen na prijavljene uporabnike z vlogo menedžerja.
- **KS-12:** Funkcionalnost deluje tudi brez razpoložljivih izračunanih točk.

## 6. Omejitve

- Uporabi se obstoječa podatkovna shema Prisma.
- Spremembe podatkovne sheme in migracij niso dovoljene.
- Uporabi se obstoječi mehanizem avtentikacije in preverjanja vlog.
- Uporabniški vmesnik mora biti v slovenščini in skladen z obstoječim videzom aplikacije.
- Dokončanje US-05 in implementacija US-06 nista del te specifikacije.
- Spremembe CI/CD konfiguracije in dodajanje novih odvisnosti niso predvidene.

## 7. Testiranje

- Enotski testi filtriranja, iskanja, razvrščanja in ostranjevanja.
- Enotski testi izračuna skupnih točk in forme, vključno z manjkajočimi podatki.
- Preverjanje uporabniškega vmesnika in dostopa glede na vlogo.
- Uspešno izvajanje ukazov `pnpm lint`, `pnpm test` in `pnpm build`.

## 8. Povezani dokumenti

- `docs/02-funkcionalnosti-in-obseg.md`
- `docs/03-podatkovni-model.md`
- `docs/04-arhitektura-in-tehnoloski-sklad.md`
- `docs/05-uporabniske-zgodbe.md`
- `AGENTS.md`