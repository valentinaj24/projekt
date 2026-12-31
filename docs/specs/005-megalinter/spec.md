# 005 – Analiza sprememb in odvisnosti z MegaLinterjem

[Tehnični načrt](plan.md) · [Izvedbene naloge](tasks.md) · [Obstoječe preverjanje E2E](../004-e2e-ci-cd/spec.md)

**Stanje dokumenta** je predlog za potrditev. Ta faza obsega samo dokumentacijo.

## Namen

Razvijalec ob vsakem pull requestu (PR) v `main` prejme pregled kakovosti sprememb in varnostnih tveganj. Pregledovalec v enem komentarju vidi, kaj je bilo pregledano, zakaj je preverjanje uspelo ali padlo in kje so podrobnosti. Po uvedbi obveznega preverjanja neuspeh prepreči združitev.

## Zahteve in merljivi kriteriji sprejemljivosti

### K01 – Izbira orodij in obseg

- Korenska `.mega-linter.yml` z `ENABLE_LINTERS` izrecno dovoli samo `TYPESCRIPT_ES`, `COPYPASTE_JSCPD`, `REPOSITORY_SEMGREP` in `REPOSITORY_TRIVY`. Različica in način preverjanja sta določena v [načrtu](plan.md).
- Enota pregleda kakovosti je dodana, spremenjena ali preimenovana datoteka PR glede na skupnega prednika z osnovno vejo. Pregledamo celotno trenutno vsebino izbrane datoteke. To lahko razkrije stare težave v isti funkciji. Nespremenjena sosednja datoteka ne sme povzročiti novega neuspeha kakovosti.
- Zajeti so ročno napisani `.ts` in `.tsx` v `frontend/`, `backend/` in `e2e/` ter korenski `playwright.config.ts`. Vključeni so Vitest in Playwright testi. Nova analiza ne širi obsega na samostojni MCP paket. Njegove odvisnosti so lahko del skupnega zaklepnega zapisa.
- Preizkus z eno spremenjeno datoteko TS, eno TSX, preimenovanjem, izbrisom in nespremenjeno kontrolno datoteko potrdi natančni seznam vhodov. Pri spremembi samo dokumentacije tri preverjanja kode sporočijo »Ni ustreznih sprememb«. Trivy ostane obvezen.
- Izločimo vse ravni `node_modules`, `generated` (zlasti `backend/src/generated/prisma`), `.next`, `dist`, `build`, `out`, `coverage`, `test-results`, `e2e-results`, `playwright-report`, `blob-report`, `megalinter-reports`, `.playwright-mcp`, `next-env.d.ts` in druge generirane izhode. Izločitev velja tudi za projektne pregledovalnike.

### K02 – Pravilnost kode in razvojne bližnjice

Vsak spodnji primer preizkusimo ločeno v začasnih vzorcih. Veljavni primer mora uspeti, kršitev mora vrniti neuspeh in ime pravila. Enaka merila veljajo ne glede na avtorstvo kode.

| Primer | Zahtevani rezultat |
|---|---|
| Izjava neposredno za brezpogojnim `return` ali `throw` | Napaka nedosegljive kode |
| Prepis ujete izjeme, nepotrebni ponovni met iste izjeme ali `return` iz `finally`, ki prekrije napako | Napaka za vsako od treh oblik |
| Neuporabljena lokalna spremenljivka v TS ali TSX | Ena prijava pravila za TypeScript |
| Ciklomatska kompleksnost 15 oziroma 16 | 15 dovoljeno, 16 povzroči neuspeh |
| Prazen `catch {}` ali telo samo s komentarjem | Napaka tudi pri neobvezni vezavi izjeme |
| Nadomestna implementacija `throw new Error("Not implemented")` ali `throw new Error("TODO")` | Napaka tudi pri enojnih narekovajih. Običajna domenska izjema je dovoljena. |
| `test.skip(...)`, `it.skip(...)` ali `describe.skip(...)` | Napaka za vsak neposredni klic |
| `test.only(...)`, `it.only(...)` ali `describe.only(...)` | Napaka za vsak neposredni klic |

Obstoječi `it.runIf(process.env.US09_INTEGRATION === "1")` v `backend/src/nogometasi-baza.integration.test.ts` ostane veljaven in pogojno izključen. Pregled tega testa ne sme vključiti integracijskega izvajanja ali izvzeti celotne datoteke iz analize. Ista datoteka z dodanim `it.only` mora pasti. Besedilo primera v komentarju ali nizu samo po sebi ne sme sprožiti napake.

### K03 – Podvajanje

JSCPD pregleda samo izbrane izvorne datoteke skupaj. Predlagani prag je 5 % podvojenih vrstic pri najmanj 8 vrsticah in 70 žetonih na blok. Po dokumentiranem vedenju JSCPD 4.1.1 pričakujemo neuspeh od 5 % naprej. Pred uvedbo preverimo tudi natančno mejo. Če je vedenje drugačno, uskladimo merilo pred potrditvijo.

Poročilo navede obseg in izmerjeni delež. Vzorec brez dvojnikov uspe, dovolj dolg podvojen blok nad pragom pade. Dvojnik, ki obstaja samo v nespremenjeni datoteki zunaj izbora, se ne všteva. Rezultat ni ocena podvajanja celotnega projekta.

### K04 – Varnost kode

Semgrep na spremenjenih TS in TSX preveri vsaj po en dokazljiv nevaren in en varen primer za TypeScript, React, Next.js in Node.js. Primeri so ovrednotenje dinamične kode, neposredno vstavljanje HTML, preusmeritev na nepreverjen cilj iz zahteve in izvajanje ukaza iz zunanjega vnosa. Zaznava obveznega pravila, neveljavno pravilo ali napaka skeniranja povzroči neuspeh. Noben primer se med preverjanjem ne izvaja.

### K05 – Varnost celotnega grafa odvisnosti

- Trivy ob vsakem PR preveri celotni korenski `pnpm-lock.yaml` z neposrednimi, prehodnimi in razvojnimi odvisnostmi obeh paketov. To velja tudi, kadar se noben manifest ni spremenil. Večji obseg skupnega grafa je sprejemljiv.
- Vsaka zaznana ranljivost `HIGH` ali `CRITICAL` povzroči neuspeh, tudi če popravek še ni objavljen. Pregled mora zaznati tudi znano ranljivo odvisnost nespremenjenega paketa v kontrolnem vzorcu.
- Manjkajoč ali neberljiv zaklepni zapis, neuspešna pridobitev veljavne baze ranljivosti, izpuščen skener ali odsotnost dokaza o prepoznanem pnpm vhodu ne štejejo kot uspeh.

### K06 – CI in obvezno preverjanje

Eno opravilo s stabilnim imenom `megalinter` se izvede ob vsakem PR v `main`, tudi iz forka. Po uspešni pripravi zbere izide vseh štirih orodij tudi ob posameznem neuspehu. Končni izid je neuspešen ob vsaki obvezni kršitvi ali tehnični napaki. Obstoječi `lint`, `build`, `test`, `e2e` in `deploy` ohranijo pogoje, ukaze in odvisnosti. Obstoječi `lint` še vedno pregleda svoj dosedanji obseg.

Po izrecni odobritvi skrbnika se v zaščito `main` doda zahtevano preverjanje `megalinter` ob ohranitvi vseh obstoječih zahtev. Dokaz je blokirana združitev ob neuspehu in odpravljena blokada tega preverjanja po popravku. Sam rdeč izid opravila tega še ne dokazuje.

### K07 – Komentar in varnost izvajanja

Po zaključku pregleda se za aktualni SHA odprtega PR ustvari ali posodobi en ločen komentar bota. Vsebuje štiri vrstice, stanje priprave, skupni izid, povezavo do točnega poskusa in razlikovanje med uspehom, kršitvijo oziroma napako, odsotnostjo sprememb in neizvedenim pregledom. Ponovni uspeh odstrani zastarele napake. Komentar E2E ostane nespremenjen.

Koda PR nima dovoljenja za objavo komentarjev ali dostopa do produkcijskih skrivnosti. Privilegirani workflow ne prevzame kode PR, ne bere njegovih datotek, poročil ali predpomnilnika in ne izvaja posredovanih ukazov. Nejasen PR, napačen repozitorij, zaprti PR, druga ciljna veja ali zastarel poskus preprečijo objavo.

## Meje naloge

Brez sprememb funkcionalnosti aplikacije, produkcijske avtentikacije, podatkovne baze, migracij, seeda ali Compose. Brez samodejnega popravljanja in potiskanja sprememb. Uvedba obveznega preverjanja, objava PR in preizkusi na GitHubu so ločeni koraki po potrditvi.
