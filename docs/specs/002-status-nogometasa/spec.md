# US-09 – Status nogometaša

## 1. Namen

Menedžerjem omogočiti pravočasen pregled informacij o poškodovanih in kaznovanih nogometaših ter urednikom omogočiti upravljanje njihovih statusov.

## 2. Uporabniška zgodba

Kot urednik želim nogometašu nastaviti status poškodovan ali kaznovan, da menedžerji pravočasno vedo, da igralec verjetno ne bo igral.

## 3. Funkcionalne zahteve

### FZ-01 – Upravljanje statusa

- Urednik lahko poišče in izbere nogometaša.
- Urednik lahko nastavi enega od treh statusov: `na_voljo`, `poskodovan`, `kaznovan`.
- Urednik lahko vnese neobvezno opombo z največ 100 znaki.
- Status in opomba se shranita v podatkovno bazo.
- Ob nastavitvi statusa `na_voljo` se obstoječa opomba počisti.
- Sistem po uspešnem shranjevanju prikaže potrditev.

### FZ-02 – Prikaz statusa v katalogu

- Na obstoječi strani `/nogometasi` se pri poškodovanih in kaznovanih nogometaših prikaže opozorilna oznaka.
- Oznaka jasno razlikuje med poškodbo in kaznijo.
- Opomba je dostopna ob prehodu z miško, prek tipkovnice in na napravah na dotik.
- Obstoječe iskanje, filtriranje, razvrščanje in ostranjevanje ostanejo nespremenjeni.

### FZ-03 – Prikaz statusa v postavi

- Na igrišču se pri poškodovanih in kaznovanih nogometaših prikaže opozorilna oznaka.
- Oznaka prikazuje dejanski status nogometaša in omogoča pregled opombe.
- Če je v začetni enajsterici poškodovan ali kaznovan nogometaš, se prikaže opozorilo z njegovim imenom.
- Če je takih nogometašev več, opozorilo vsebuje vsa njihova imena.
- Opozorila so vidna tudi po zaklepu postave.

## 4. Nefunkcionalne zahteve

- Upravljanje statusov je dovoljeno samo prijavljenim uporabnikom z vlogo urednika.
- Avtentikacija, avtorizacija in validacija se izvajajo tudi na strežniški strani.
- Uporabniški vmesnik je v slovenščini in sledi obstoječemu oblikovanju aplikacije.
- Poslovna logika je ločena od uporabniškega vmesnika.
- Obstoječe funkcionalnosti morajo po implementaciji delovati brez regresij.

## 5. Podatkovni model

Ponovno se uporabi obstoječi enum `StatusNogometasa`.

Model nogometaša se razširi z neobveznim poljem `opombaStatusa`, ki omogoča shranjevanje opombe z največ 100 znaki.

Sprememba podatkovnega modela mora biti izvedena z aditivno Prisma migracijo, ki ohrani obstoječe podatke.

## 6. Kriteriji sprejemljivosti

- **KS-01:** Urednik lahko uspešno nastavi vse tri veljavne statuse.
- **KS-02:** Opomba s 100 znaki je dovoljena, opomba s 101 znakom pa zavrnjena.
- **KS-03:** Neveljaven status ali neobstoječ nogometaš ne omogoča uspešnega zapisa.
- **KS-04:** Nepooblaščeni uporabnik ne more spreminjati statusov.
- **KS-05:** Poškodovani in kaznovani nogometaši imajo ustrezno oznako v katalogu in na igrišču.
- **KS-06:** Opomba je dostopna pri opozorilni oznaki.
- **KS-07:** Na strani postave so navedena imena vseh poškodovanih in kaznovanih nogometašev v začetni enajsterici.
- **KS-08:** Nogometaš na klopi ne sproži opozorila za začetno enajsterico.
- **KS-09:** Ob vrnitvi na status `na_voljo` se opomba in opozorilne oznake odstranijo.
- **KS-10:** Obstoječi testi, novi testi, lint in produkcijska gradnja se uspešno izvedejo.

## 7. Omejitve obsega

V okviru te uporabniške zgodbe ne implementiramo:

- samodejnega pridobivanja statusov iz zunanjega API-ja,
- e-poštnih opomnikov,
- samodejnega odstranjevanja poškodovanih ali kaznovanih nogometašev iz postave,
- zgodovine sprememb statusov,
- lastnega MCP strežnika.

MCP strežnik bo implementiran v ločeni veji in ločenem pull requestu po zaključku US-09.

## 8. Preverjanje

Implementacija mora vključevati enotske teste poslovne logike, validacije in prikaza opozoril ter preverjanje dostopa glede na uporabniško vlogo.

Celoten uporabniški tok se preveri tudi v brskalniku.

Pred zaključkom razvoja je treba uspešno izvesti:

- `pnpm lint`
- `pnpm test`
- `pnpm build`