# US-09 – Tehnični načrt

Načrt za vejo `feature/us09-player-status` temelji na [specifikaciji US-09](spec.md), [uporabniški zgodbi](../../05-uporabniske-zgodbe.md#us-09--status-nogometaša), [funkcionalnem obsegu](../../02-funkcionalnosti-in-obseg.md), [podatkovnem modelu](../../03-podatkovni-model.md), [arhitekturi](../../04-arhitektura-in-tehnoloski-sklad.md) in [wireframih](../../06-wireframes.md). Izvedba sledi po izrecni potrditvi načrta in predvidenih posegov v shemo, migracijo ter avtorizacijo nove poti in akcije.

## Arhitektura in obseg

Uredniška strežniška stran odpre obrazec v obstoječi aplikaciji Next.js. Obrazec odda Server Action, ki preveri sejo, vlogo in vhod ter kliče strežniški modul paketa `backend`. Ta uporabi čista domenska pravila in prek Prisme atomarno posodobi nogometaša v PostgreSQL. Katalog in postava prebereta status in opombo v obstoječih poizvedbah ter uporabita isto komponento za prikaz oznake. To sledi ADR-0001–0003 in ADR-0005–0007. Glavni izvoz `backend` ostane varen za brskalnik, podatkovne funkcije uporablja strežniški izvoz `backend/nogometasi-baza`.

US-09 pokriva ročno spremembo trenutnega statusa in informativni prikaz. Samodejni uvoz, opomniki, samodejno odstranjevanje iz postave in zgodovina statusov so zunaj obsega. Lastni MCP strežnik je predmet ločene veje in pull requesta. Obstoječi Playwright MCP se lahko uporabi za preverjanje vmesnika.

## Podatkovni model in uvedba

- Na model `Nogometas` dodaj `opombaStatusa String? @db.VarChar(100)`. Uporabi obstoječi enum `StatusNogometasa` z vrednostmi `na_voljo`, `poskodovan` in `kaznovan` ter obstoječo privzeto vrednost statusa.
- Nova Prisma migracija v `backend/prisma/migrations/<čas>_opomba_statusa_nogometasa/migration.sql` samo doda nullable stolpec `opombaStatusa` tipa `VARCHAR(100)` na tabelo modela. Obstoječi zapisi dobijo `NULL` za opombo in obdržijo stanje statusa. Preglej SQL za odsotnost prepisov vrstic, dodatnih tabel in sprememb enuma. Seed lahko še naprej izpušča opombo.
- Na namenski bazi uporabi migracijo na podatkih pred spremembo in preveri število zapisov, identifikatorje, povezave, statuse, privzeto vrednost pri novem zapisu in omejitev dolžine. Nato generiraj Prisma Client z `pnpm db:generate`. Pri uvedbi uporabi migracijo pred zagonom kode, ki bere novo polje. Ob umiku aplikacijske različice pusti aditivni stolpec v bazi, da se ohranijo že vnesene opombe.

## Uredniški potek in zapis

1. Dodaj povezavo »Statusi nogometašev« v uredniško navigacijo `Glava` ter stran `/urednik/nogometasi`. Sledi vzorcu `/urednik/tekme`. Pred branjem preveri sejo z `zahtevajUporabnika` in zahtevaj natančno vlogo `urednik`. Za prijavljenega uporabnika druge vloge uporabi `NiDostopa`. Obstoječi pomočnik zajame tudi manjkajočo sejo in blokiran račun.
2. Na strežniku naloži ozek seznam z ID-jem, imenom, priimkom, klubom, statusom in opombo. Iskanje v obrazcu naj ustreza delnemu imenu ali priimku brez upoštevanja velikosti črk. Rezultate razvrsti po priimku, imenu in ID-ju, klub pa prikaži za razlikovanje soimenjakov. Ob izbiri predizpolni shranjeni status in opombo. Prikaži prazno stanje, tri slovensko poimenovane možnosti in neobvezno opombo z namigom o omejitvi. Ponovno uporabi `Gumb`, `Polje` in `Napaka`, kjer ustrezajo tipu kontrolnika in napake.
3. V `actions.ts` ponovno preveri sejo in vlogo pred validacijo in dostopom do baze. Vloga se vzame iz strežniške seje ob vsaki oddaji. Enako zavrni neposreden klic menedžerja, administratorja, neprijavljenega ali blokiranega uporabnika. Podatki iz obrazca ne vsebujejo vloge ali identitete urednika. Urednik lahko ureja vse obstoječe nogometaše.
4. Preveri obliko vhoda med izvajanjem. Zahtevaj neprazen niz za ID ter besedilno vrednost za status in morebitno opombo. Zavrni nepričakovane tipe, tudi datoteko v besedilnem polju. V backendu preveri natančno članstvo statusa v množici treh dovoljenih vrednosti in dolžino poslane opombe pred normalizacijo. Predlagano štetje po Unicode kodnih točkah naj bo enako na odjemalcu in strežniku ter poravnano z omejitvijo PostgreSQL. Preveri tudi večbajtne znake in zavrni znak NUL. Obreži robne presledke in prazno opombo pretvori v `null`. Pri `na_voljo` vedno zapiši `null`. V obrazcu za ta status onemogoči polje in razloži, da bo ob shranjevanju opomba počiščena.
5. Z enim `update` po ID-ju zapiši status in opombo skupaj. Manjkajoči zapis (tudi če je bil izbrisan med izbiro in zapisom) preslikaj v slovensko napako za neobstoječega nogometaša. Nepričakovano napako baze prikaži kot splošno napako shranjevanja. Ob sočasni oddaji velja zadnji uspešen zapis obeh polj. Ponovna oddaja istega vnosa vrne enako stanje.
6. Ob uspehu vrni shranjene vrednosti in potrditveno sporočilo. Pokliči `revalidatePath` za `/urednik/nogometasi`, `/nogometasi` in `/postava`. Preveri sveže podatke tudi na poteh s parametri iskanja in kroga pri naslednjem strežniškem nalaganju. Obrazec med oddajo prepreči podvojeno oddajo, ob zavrnitvi pa ohrani vnos in prikaže napako. Potrditev veži na izbranega nogometaša, da se stanje prejšnje oddaje ob menjavi izbire ne prikaže pri drugem.

## Katalog, postava in dostopnost

- **Katalog.** V obstoječi izbiri podatkov `naloziNogometase` pridobi `status` in `opombaStatusa` ter ju prenesi prek `NogometasKataloga` do `SeznamNogometasev`. Oznako postavi ob ime. Ohrani stolpce, parametre URL-ja, filtre, vrstni red, ostranjevanje in izračun forme ter točk. Uredniški seznam uporabi lastno ozko poizvedbo brez računanja točk.
- **Postava.** V `IgralecNaPostavi` prenesi status in opombo nogometaša namesto združenega bralnega polja `poskodovan`. Uporabi podatke pri vseh obstoječih virih postave (shranjena, prevzeta in privzeta). Zaklenjeni prikaz bere trenutni status nogometaša za prikazano postavo. Ko se strežniški podatki osvežijo, poveži aktualni status in opombo po ID-ju z lokalnimi mesti in kapetanom, da osvežitev podatkov ne prepiše neshranjenih menjav.
- **Povzetek.** V `UrejanjePostave` izpelji seznam vseh poškodovanih ali kaznovanih na začetnih mestih z obstoječim `jeZacetni`. Prikaži polna imena v vrstnem redu mest, tudi po zaklepu. Ob menjavi s klopjo takoj preračunaj seznam iz prikazane postave. Če je seznam prazen, povzetek skrij. Klop lahko še vedno prikaže oznako ob igralcu. Status je informativen pri izbiri igralcev, določitvi kapetana in shranjevanju veljavne postave.
- **Skupna oznaka.** `OznakaStatusaNogometasa` uporabi napisa »Poškodovan« in »Kaznovan« oziroma razločljiva kompaktna simbola s polnim dostopnim imenom na igrišču. Barva je dopolnilo. Pri `na_voljo` oznake ni. Pri statusu z opombo uporabi samostojen sprožilec, ki je sorojenec gumba za izbiro igralca. Oznaka mora biti tudi zunaj dela zaklenjene kartice z `aria-hidden`. Preveri prekrivanje oznake kapetana in obrezovanje zaradi `overflow-hidden` na igrišču.
- **Opomba.** Uporabi dostopno razkritje z gumbom, `aria-expanded` in povezavo z vsebino. Opomba je dosegljiva ob prehodu z miško, fokusu ter z aktivacijo prek Enter, preslednice ali dotika. Ostane dosegljiva pri premiku kazalca na vsebino. Escape zapre razkritje, fokus ostane na sprožilcu. Opombo izriši kot besedilo in omogoči prelom dolgih nizov. Pri statusu brez opombe zadošča neinteraktivna oznaka. Preveri kontrast, vidni fokus, vrstni red tipkovnice in velikost območja za dotik na ozkem zaslonu.
- **Obrazec in povzetek.** Poveži oznake in napake s polji, označi neveljavna polja in uporabi `role="status"` za potrditev. Pri spremembah začetne enajsterice uporabi mirno živo območje za povzetek. Upoštevaj postavitev opozorila iz WF-01 in oblikovne vzorce uredniškega zaslona iz WF-03.

## Predvidene datoteke

| Poseg | Datoteke | Namen |
|---|---|---|
| Spremeni in dodaj | `backend/prisma/schema.prisma`, nova migracija | Aditivni stolpec. |
| Dodaj | `backend/src/status-nogometasa.ts`, `backend/src/status-nogometasa.test.ts` | Tip statusa, normalizacija in validacija, skupno pravilo za opozorilni status. |
| Spremeni | `backend/src/index.ts`, `backend/src/nogometasi.ts`, `backend/src/nogometasi-baza.ts` | Izvoz čistih pravil, prenos podatkov kataloga, uredniško branje in zapis. |
| Spremeni | `backend/src/postava-baza.ts`, `backend/src/postava.ts` | Bralni podatki postave ter čista izpeljava opozoril za začetna mesta. |
| Dodaj | `frontend/src/app/urednik/nogometasi/page.tsx`, `actions.ts`, `UrejanjeStatusaNogometasa.tsx` v isti mapi | Zaščitena stran, akcija in obrazec. |
| Dodaj | `frontend/src/components/OznakaStatusaNogometasa.tsx` | Skupna oznaka in razkritje opombe. |
| Spremeni | `frontend/src/components/Glava.tsx`, `frontend/src/components/IgriscePostave.tsx`, `frontend/src/app/postava/UrejanjePostave.tsx`, `frontend/src/app/nogometasi/SeznamNogometasev.tsx` | Navigacija, postava, povzetek in katalog. |
| Dodaj ali dopolni teste | `frontend/src/app/urednik/nogometasi/actions.test.ts`, `page.test.ts` v isti mapi, `frontend/src/components/OznakaStatusaNogometasa.test.ts`, `backend/src/nogometasi.test.ts`, `backend/src/postava.test.ts` | Dostop, prikaz, validacija in regresije. |

## Preverjanje sprejemljivosti

| Kriterij | Predvideno preverjanje |
|---|---|
| KS-01 | Urednik v brskalniku poišče igralca, zaporedoma shrani vse tri statuse in vidi potrditev. Ponovno nalaganje pokaže shranjeno stanje. |
| KS-02 | Enotski test preveri 100 in 101 znakov na strežniku, tudi s šumniki in znaki zunaj osnovne večjezične ravnine. Preveri ustrezno napako v obrazcu in preprečen zapis. |
| KS-03 | Test Server Action pošlje neveljaven status in napačno obliko. Test shranjevanja z manjkajočim ID-jem preveri zavrnitev brez spremembe drugih zapisov. |
| KS-04 | Z nadomestki seje preveri stran in neposreden klic akcije za anonimnega, blokiranega, menedžerja in administratorja. Potrdi, da zavrnitev nastopi pred branjem uredniških podatkov oziroma zapisom. V brskalniku preveri še navigacijo po vlogah. |
| KS-05 | Preveri razločljivi oznaki za oba statusa v katalogu in na igrišču, tudi pri kapetanu in v zaklenjenem prikazu. |
| KS-06 | V katalogu in postavi odpri opombo z miško, tipkovnico in dotikom. Preveri Escape, dostopno ime, premik fokusa, primer brez opombe in dolgo besedilo. |
| KS-07 | Enotski test zajame več prizadetih začetnih igralcev, tudi z različnima statusoma. V brskalniku preveri vsa polna imena pred zaklepom in po njem ter osvežitev seznama ob menjavi. |
| KS-08 | Testira se prizadet igralec na klopi ter menjava začetnega igralca s klopjo. Klop sama ne sproži povzetka. |
| KS-09 | Po shranitvi `na_voljo` preveri `NULL` v bazi in odstranitev oznak ter pripadajočega imena v opozorilu po ponovnem nalaganju. |
| KS-10 | Po implementaciji uspešno izvesti `pnpm lint`, `pnpm test` in `pnpm build` ter zabeležiti rezultate. |

Enotske teste izvedi v Vitestu z obstoječim vzorcem in slovenskimi opisi. Za test prikaza uporabi obstoječe zmožnosti Vitesta in Reactovega strežniškega izrisa, interakcije pa preveri v brskalniku. Za akcijo nadomesti sejo, zapis in revalidacijo ter preveri, da se poti osvežijo samo po uspehu. Integracijske zapise izvajaj v namenski testni bazi po strežniški potrditvi imena baze in začetnega stanja. Diagnostika naj izpiše fazo, vrsto in kodo napake.

## Zaporedje izvedbe in preprečevanje regresij

1. Po potrditvi pripravi in preveri migracijo na obstoječih testnih podatkih. Preglej shemo, SQL in generirane tipe. Za preverjanje uporabi Node.js 22 in pnpm 12.21.0 iz korena repozitorija.
2. Dodaj domensko validacijo, poizvedbo in atomarni zapis ter preizkusi meje in napake. Nato poveži uredniški potek in preveri neposreden dostop do strani in akcije.
3. Poveži skupno oznako in povzetek. Preveri katalog z enakimi poizvedbami pred in po spremembi, vključno s kombiniranimi filtri, razvrščanjem, ostranjevanjem, praznim rezultatom in točkami. Z obstoječimi testi ter brskalnikom preveri formacijo, kapetana, klop, shranjevanje in zavrnitev sprememb po roku. Posebej preizkusi zgodovinski krog in obstoječi potek ob neujemajočem se moštvu po prestopu.
4. V ločenih sejah urednika in menedžerja preveri prehod poškodba → kazen → na voljo, svež prikaz po ponovni navigaciji ali osvežitvi in ohranitev neshranjenih mest, če komponenta prejme posodobljene strežniške podatke. Tako pokrij zastarel predpomnilnik, napačno označevanje kazni in izgubo lokalnih sprememb.
5. Izvedi celoten lint, teste in produkcijsko gradnjo. Če okolje gradnjo ali brskalniški tok pogojuje z zaščiteno konfiguracijo, izvedi dostopna neodvisna preverjanja in zabeleži konkretno oviro. Izid lokalnega preverjanja uporabnika zabeleži ločeno.
