# Tehnični načrt – US-08 Iskanje nogometašev

## Obseg in izhodišča

Samostojna stran `/nogometasi` menedžerju omogoča pregled vseh nogometašev v obstoječi bazi, tudi če še nima moštva ali če ni na voljo izračunanih točk. Stran je namenjena branju in primerjavi. Omejitve prestopov in sestave moštva za ta seznam ne veljajo.

Načrt temelji na [specifikaciji US-08](spec.md), [uporabniških zgodbah US-05, US-06 in US-08](../../05-uporabniske-zgodbe.md), [funkcionalnem obsegu](../../02-funkcionalnosti-in-obseg.md), [podatkovnem modelu](../../03-podatkovni-model.md), [arhitekturi](../../04-arhitektura-in-tehnoloski-sklad.md) in [AGENTS.md](../../../AGENTS.md). Wireframe [WF-02 Prestopi](../../06-wireframes.md#2-prestopi) je referenca za kontrole pozicije, kluba in cene. Za samostojni seznam wireframe ni predviden. Obstoječi `IzbiraPrestopa.tsx` je vizualni zgled, njegovo iskanje po imenu in priimku ter prestopne omejitve pa so vezani na prestope.

## Arhitektura in odgovornosti

- **Frontend.** Strežniška stran Next.js preveri dostop, prebere `searchParams`, pokliče strežniški izvoz backenda in upodobi trenutno stran. Obrazec GET z gumbom »Uporabi filtre« pošlje filtre in iskanje. Glave stolpcev, prejšnja in naslednja stran ter ponastavitev so povezave, zato URL omogoča ponovitev prikaza, osvežitev in navigacijo nazaj. Tabela uporablja obstoječe oblikovanje, slovenske oznake, vidni fokus, `aria-sort` na aktivnem stolpcu in vodoravni pomik na ozkih zaslonih. Stolpci so »Ime in priimek«, »Klub«, »Pozicija«, »Cena«, »Skupne točke« in »Forma«. Gumb »Počisti filtre« je dostopen tudi pri nepraznem seznamu. Ob praznem rezultatu se prikaže »Ni zadetkov«.
- **Backend.** Tipsko varen strežniški modul z obstoječim odjemalcem Prisma naloži izbrane podatke in jih pretvori v preproste tipe. Čisti domenski modul preveri in normalizira parametre ter izvede izračune, filtre, iskanje, razvrščanje in ostranjevanje. Frontend prejme samo vrstice trenutne strani, klube za izbirnik, normalizirane parametre ter podatke o številu zadetkov in straneh.
- **Dostop.** Pred branjem kataloga uporabi `zahtevajUporabnika()` iz `frontend/src/lib/seja.ts`. Obstoječa funkcija neprijavljenega ali blokiranega uporabnika preusmeri na `/prijava`. Za urednika in administratorja stran upodobi obstoječo komponento `NiDostopa` pred klicem podatkovnega modula. Povezavo »Nogometaši« prikaži izrecno za `vloga === "menedzer"`, ker `Glava` zdaj pri vlogah, ki niso urednik, privzeto izbere menedžersko navigacijo. Preverjanje velja tudi pri neposrednem vpisu URL-ja.

Pristop sledi [ADR-0001](../../adr/0001-nextjs-za-frontend-in-backend.md), [ADR-0002](../../adr/0002-server-actions-namesto-rest-api.md), [ADR-0003](../../adr/0003-poslovna-logika-v-mapi-backend.md), [ADR-0005](../../adr/0005-postgresql-kot-podatkovna-baza.md), [ADR-0006](../../adr/0006-prisma-za-dostop-do-baze.md) in [ADR-0007](../../adr/0007-better-auth-s-sejami-v-bazi.md). Branje poteka znotraj zahtevka za stran. Za ta potek zadoščajo obstoječi Next.js, Better Auth in PostgreSQL.

## Pridobivanje podatkov in izračuni

1. Po vzoru `prestop-baza.ts` in `tekma-baza.ts` uporabi obstoječi `prisma` iz `backend/src/db.ts`. V paketnem izvozu uporabi ločeno strežniško vstopno točko. V kratki bralni transakciji z enotnim posnetkom (`RepeatableRead`) izberi nogometaše (`id`, `ime`, `priimek`, `klubId`, `pozicija`, `cena`), klube (`id`, `naziv`), zadnjih največ pet zaključenih krogov in nastope s potrjenih tekem, ki imajo `tocke != null`. Za nastop zadoščajo `nogometasId`, `tocke` in `tekma.krogId`. Uporabi množične bralne poizvedbe s ciljnim `select` in oblikuj vrstice tudi za igralce brez nastopov. Ceno iz `Decimal(4,1)` pretvori v število na meji podatkovnega sloja, za primerjavo z mejo uporabi desetinke milijona.
2. **Zaključen krog.** Krog ima vsaj eno tekmo in vse njegove tekme imajo `status = potrjena`. Pri Prisma relaciji uporabi hkrati `some` in `every`, da prazen krog ne ustreza. Izberi pet krogov po `Krog.stevilka DESC` med vsemi zaključenimi krogi, neodvisno od filtrov ali nastopov posameznega igralca.
3. **Skupne točke.** Seštej vse nenull vrednosti `Nastop.tocke` nogometaša na potrjenih tekmah, tudi na potrjeni tekmi še nezaključenega kroga. Ohrani ničelne in negativne vrednosti. Prazen seštevek je 0. Vir so osebne točke iz nastopov, zato podatki fantasy moštev, kapetanov, postav in prestopov v agregat ne vstopajo.
4. **Forma.** Seštej točke iz vseh upoštevanih nastopov v izbranih krogih in vsoto deli s številom izbranih krogov. Več tekem istega igralca v krogu prispeva vsoto, krog brez nastopa z izračunanimi točkami prispeva 0 in ostane v imenovalcu. Če je izbranih krogov 0, je forma 0. Na primer, nastopa s 4 in 2 točkama v enem krogu, −1 v drugem in manjkajoč nastop v tretjem dajo formo `5 / 3`, prikazano kot »1,7«. Za razvrščanje uporabi nezaokroženo vrednost. Prikaz forme oblikuj z `Intl.NumberFormat("sl-SI")` z eno decimalno števko, tudi za »0,0«.

## Parametri, vrstni red in ostranjevanje

- Dovoljeni parametri so `pozicija`, `klub`, `najvisjaCena`, `q`, `razvrsti`, `smer` in `stran`. Na strežniku sprejmi en niz na parameter. Neznane in ponovljene parametre prezri, neveljavne vrednosti pa nadomesti s privzetimi vrednostmi. Preveri pozicijo proti `VR/OB/VE/NA` in klub proti obstoječim ID-jem. Cena je neobvezna nenegativna vrednost z največ eno decimalko v razponu `Decimal(4,1)`. Sprejmi decimalno vejico ali piko, zavrni delno veljavne zapise. Stran mora biti pozitivno varno celo število.
- Vse aktivne filtre poveži z logičnim IN. Cena je vključujoča meja. Pri iskanju obreži presledke, normaliziraj Unicode v NFC in uporabi primerjavo podniza samo v priimku brez razlikovanja velikosti črk. Prag dveh znakov preveri po obrezovanju in normalizaciji s štetjem kodnih točk Unicode. Pri krajšem vnosu iskalni pogoj miruje, drugi filtri pa veljajo. Šumniki se ohranijo.
- Po filtriranju razvrsti celoten nabor po `cena`, `skupneTocke` ali `forma`. Privzeti vrstni red je po skupnih točkah padajoče. Prvi klik na drug stolpec izbere naraščajočo smer pri ceni in padajočo pri točkah ali formi. Ponovni klik zamenja smer. Pri enaki vrednosti odloča priimek, nato ime po slovenskem vrstnem redu in nazadnje enolični ID, vedno naraščajoče.
- Po razvrščanju izračunaj število strani in izreži do 25 vrstic. Previsoko zahtevano stran omeji na zadnjo obstoječo, neveljavno na prvo. Pri praznem naboru prikaži prazno stanje brez povezav za pomik. Povezave za ostranjevanje ohranijo aktivne pogoje in vrstni red. Oddaja obrazca, sprememba vrstnega reda in ponastavitev začnejo na prvi strani. Ponastavitev odstrani pozicijo, klub, ceno in `q`, izbrano razvrščanje pa ohrani.

## Predvidene datoteke

| Vrsta | Datoteka | Namen |
| --- | --- | --- |
| Nova | `frontend/src/app/nogometasi/page.tsx` | Preverjanje seje in vloge, branje parametrov, klic backenda in sestava strani |
| Nova | `frontend/src/app/nogometasi/SeznamNogometasev.tsx` | Strežniški prikaz obrazca, tabele, praznega stanja in navigacije po straneh |
| Nova | `backend/src/nogometasi.ts` | Domenski tipi, normalizacija parametrov, agregacija, izbor vrstic in vrstni red |
| Nova | `backend/src/nogometasi-baza.ts` | Prisma poizvedbe in strežniško sestavljanje rezultata |
| Nova | `backend/src/nogometasi.test.ts` | Vitest za domenska pravila in robne primere |
| Sprememba | `backend/package.json` | Dodaj izvoz `backend/nogometasi-baza` po vzoru drugih strežniških modulov |
| Sprememba | `frontend/src/components/Glava.tsx` | Povezava »Nogometaši« za menedžerja in označitev aktivne strani |

## Strategija testiranja in kriteriji sprejemljivosti

Enotski testi sledijo obstoječemu vzorcu `describe`, `it` in `expect` s slovenskimi opisi. Ročni scenariji v brskalniku ali prek Playwright MCP preverijo obnašanje prek običajnih poti. Za preverjanje poizvedb uporabi pripravljeno testno PostgreSQL okolje z obstoječo shemo in primeri z več kot 25 nogometaši, različnimi statusi tekem ter manjkajočimi in izračunanimi točkami.

| Kriterij | Predvideno preverjanje |
| --- | --- |
| KS-01 | V brskalniku iz menedžerskega menija odpri »Nogometaši« in preveri URL ter aktivno povezavo. |
| KS-02 | Enotsko preveri vsak filter in njihov presek, vključujočo mejo cene, decimalno vejico in neveljavne vrednosti. Preizkusi kombinacijo tudi prek obrazca. |
| KS-03 | Enotsko in v brskalniku preveri en in dva znaka, presledke, podniz, velike in male črke, šumnike in vnos, ki ustreza samo imenu. |
| KS-04 | V brskalniku primerjaj vse prikazane podatke znanega igralca s testnimi zapisi, vključno z imenom, priimkom in obliko cene ter forme. |
| KS-05 | Enotsko preveri vsoto, negativne vrednosti, več nastopov v istem krogu, ničelne kroge in izbiro okna pri manj in več kot petih zaključenih krogih. V PostgreSQL preveri še prazen in delno potrjen krog, potrjeno tekmo odprtega kroga ter nenull točke na nepotrjeni tekmi. |
| KS-06 | Enotsko preveri obe smeri vseh treh meril, izenačenja in različne forme z enakim prikazom. V brskalniku klikni vsako glavo in preveri spremembo smeri. |
| KS-07 | Z 0, 25, 26 in 51 vrsticami preveri meje, zadnjo stran, manjkajočo ali previsoko številko strani ter stabilen prehod brez podvajanj pri nespremenjenih podatkih. |
| KS-08 | Z druge strani oddaj spremenjen filter in nato ločeno spremenjen iskalni niz. V obeh primerih preveri prvo stran in ohranitev drugih nastavitev. |
| KS-09 | V brskalniku uporabi kombinacijo brez zadetkov in preveri »Ni zadetkov« ter »Počisti filtre«. |
| KS-10 | Klikni »Počisti filtre« pri aktivnih filtrih in iskanju. Preveri očiščena polja, prvo stran in ponovno prikazan katalog. |
| KS-11 | Neposredno odpri URL kot neprijavljen, blokiran uporabnik, urednik, administrator in menedžer brez moštva. Preveri preusmeritev ali »Ni dostopa«, odsotnost kataloga pri zavrnitvi ter uspešen prikaz samo za menedžerja. |
| KS-12 | Preveri katalog brez nastopov, s samimi `null` točkami in brez zaključenih krogov. Stolpca kažeta »0« in »0,0«, ostale funkcije delujejo. |

Po implementaciji iz korena z Node.js 22 in pnpm 12.21.0 izvedi `pnpm lint`, `pnpm test` in `pnpm build`. Za test prikaza uporabi pripravljeno okolje in obstoječa orodja projekta brez sprememb konfiguracije ali dostopa do skrivnosti.

## Potrjene odločitve

- Zaključen krog ima vsaj eno tekmo in vse njegove tekme so potrjene. Za formo se izbere največ pet zaključenih krogov po številki padajoče, tudi pri preloženih tekmah. Izračun je neodvisen od obračuna moštev iz US-06.
- Privzeto se seznam razvrsti po skupnih točkah padajoče. Pri izenačenju velja vrstni red iz razdelka o razvrščanju.
- Iskanje primerja podniz priimka brez razlikovanja velikosti črk in ohrani šumnike. Filtre in iskanje odda obrazec z gumbom »Uporabi filtre«. »Počisti filtre« ohrani izbrano razvrščanje.

## Tveganja in odvisnosti

- WF-02 prikazuje izbiro prestopa. Samostojna stran iz specifikacije prevzame vzorec filtrov iz tega wireframa.
- `shraniStatistikoTekme` trenutno nastavi `v_vnosu` in zapisuje nastope brez `tocke`. Dokler v bazi ni potrjenih tekem z izračunanimi točkami, stran uporablja ničelne vrednosti. Preizkus z neničelnimi točkami zato potrebuje ustrezne testne zapise v obstoječi shemi. Dokončanje US-05 in implementacija US-06 sta zunaj obsega.
- Branje minimalnih podatkov in agregiranje v pomnilniku na strežniku je predlagano za trenutni katalog ene lige. Pred oddajo preveri čas odziva in velikost prebranih podatkov s sezonsko količino nastopov. Če meritve pokažejo težavo, je možna agregacija v PostgreSQL prek parametrizirane poizvedbe Prisma z enakimi pravili in brez spremembe sheme.
- Implementacija sledi omejitvam `AGENTS.md` in specifikacije. Uporabi ločeno vejo in obstoječe izvoze sej, shemo, migracije, odvisnosti, CI/CD, okolje in Docker konfiguracijo.
