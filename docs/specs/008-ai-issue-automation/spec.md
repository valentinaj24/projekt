# 008 – Avtomatizacija razvoja od naloge do združitve

Specifikacija vključuje dopolnitev o samostojni AI pregledovalni vlogi. Obseg zajema razvojni proces javnega osebnega forka PrvihXI. Poslovna pravila igre, podatki in generirani Pullfrog workflow ostanejo nespremenjeni.

## Uporabniške zgodbe in kriteriji sprejemljivosti

### 1. Kot vzdrževalec želim sledljiv obseg dela

Agent pred implementacijo prebere dejanski GitHub Issue Type in natanko eno oznako velikosti na eni povezani nalogi. Naslov, besedilo in oznaka tipa ne dokazujejo tipa. Manjkajoči, neznani, nedostopni ali protislovni podatki zahtevajo pojasnilo človeka. Vsaka naloga dobi svojo vejo in en PR s povezavo na nalogo.

| Tip | Velikost | Zahteva |
| --- | --- | --- |
| Bug ali Task | size:small | Omejen poseg, ciljni testi in preverjen rezultat |
| Bug ali Task | size:large | Predhodni načrt in seznam preverjanj |
| Feature | obe | Glede na obseg prilagojeni spec.md, plan.md in tasks.md s potrditvami po AGENTS.md |

Obvezna preverjanja projekta veljajo za vse vrstice.

### 2. Kot pregledovalec želim odločati o točno določeni različici

Ločena pregledovalna vloga brez pravice spreminjanja kode oceni pravilnost, vsak sprejemni kriterij, teste, varnost, specifikacije in ADR-je. Rezultat vsebuje identiteto, SHA glave PR-ja, izid in ugotovitve. Implementatorjeva ocena, manjkajoč rezultat, nepopoln pregled ali starejši SHA ne štejejo. Nov commit zahteva nov pregled. Nerešene razprave ali odprte ugotovitve preprečijo združitev.

[Pullfrog](https://pullfrog.com/docs/addressing-reviews) lahko po popravkih sam odobri PR. To možnost in neposredne samodejne popravke je treba izklopiti. [GitHub Copilot review](https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/copilot-code-review) je obvezen za samodejno združitev. Potreben je formalni APPROVED drugega bota na zadnjem SHA. Za majhen Bug ali Task na dovoljenih poteh človeška odobritev ni zahtevana. Razpoložljivost za račun in ponavljanje po vsakem potisku je treba preveriti. Sam komentar ali odsotnost komentarjev ne zadošča za pozitiven izid.

### 3. Kot vzdrževalec želim omejiti ponavljanje popravkov

Pred vsakim avtomatiziranim popravkom mora sistem trajno in atomarno rezervirati poskus za repozitorij in PR. Ponovljeni dogodki za isto zahtevo ne sprožijo drugega popravka. Vzporedni zagoni skupaj porabijo največ tri poskuse, tudi čez več commitov. Nejasen izid po rezervaciji porabi poskus. Napaka pri branju ali zapisovanju stanja prepreči zagon. Vse samodejne poti mimo števca morajo ostati izključene.

Po tretjem neuspešnem poskusu ali kadar uspeha ni mogoče potrditi, sistem ustavi popravke, označi PR z needs-human in objavi povzetek odprtih težav s povezavami oziroma navede, kateri dokaz manjka. Ponovitev po napaki objave sme dopolniti obvestilo brez novega popravka. Odstranitev oznake ne ponastavi števca.

### 4. Kot skrbnik želim zaščititi main

Samodejna združitev je dovoljena samo za odprt, pripravljen, aktualen PR v main za Bug ali Task s size:small. Zahteva uspešne build, lint, test, e2e in megalinter iz pričakovanega CI za aktualno različico ter uspešen neodvisen pregled brez odprtih ugotovitev. Preskočen, manjkajoč ali dvoumen rezultat ne šteje.

Feature, size:large, needs-human na nalogi ali PR-ju in občutljivi posegi zahtevajo ročno združitev s tehnično preverjeno odobritvijo pooblaščenega človeka za zadnji SHA. To vključuje CI/CD, agente, varnostna pravila, avtentikacijo, avtorizacijo, migracije, okolje in upravljanje skrivnosti. Preverjanje zajame tudi stare poti preimenovanj in brisanja. Nepopoln seznam ali nejasno tveganje prepreči samodejno združitev.

Odločanje uporablja zaupanja vredno kodo iz zaščitene veje. Privilegiran proces ne izvaja kode iz PR-ja. Neposredni potiski v main in obhod zaščite so prepovedani. Tehnična napaka, sprememba glave ali podlage in nepreverljivi pogoji ustavijo združitev. Dokler zaščita in integracije niso preverjene, avtomatizirani zapisi ostanejo izključeni.

### 5. Kot skrbnik CI želim preveriti rezultat združitve

Dogodek merge_group sproži vseh pet preverjanj na skupinskem SHA brez objave komentarjev na PR in brez deploymenta. Obstoječi poteki za PR in push ostanejo ohranjeni.

[GitHub Merge Queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) zahteva organizacijskega lastnika in za ta osebni fork ni na voljo. Alternativa je serijska obdelava z največ eno združitvijo hkrati, ponovno preverbo pogojev tik pred zapisom, zahtevo po aktualni podlagi v zaščiti veje in vezavo združitve na pričakovani SHA. Po premiku main mora naslednji zastareli PR skozi posodobitev in ponovno preverjanje. Alternativa ni izvorni GitHub Merge Queue in pred uporabo zahteva potrditev izvajalca predmeta.

## Dokazi za prevzem

Lokalni avtomatizirani testi s simuliranimi odgovori morajo pokriti dovoljeni obe vrsti majhnih nalog, zavrnitve iz vseh zgornjih kriterijev, spremembe SHA, neuspešna preverjanja, vzporedne in ponovljene dogodke, trajnost števca, četrti poskus in napake integracij. Preveriti je treba tudi pogoje CI za PR, skupino in push ter izvesti pnpm lint in pnpm test.

Poročilo loči lokalne dokaze od poznejšega preverjanja na GitHubu ter navede ročne nastavitve in omejitve. V tej nalogi ni oddaljenih sprememb, dejanskih nalog, commitov, potiskov, združitev, dostopa do skrivnosti ali produkcijske baze.
