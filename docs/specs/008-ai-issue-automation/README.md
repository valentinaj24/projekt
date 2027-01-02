# Upravljanje avtomatizacije 008

## Kaj deluje lokalno

Načrtovani potek ai-issue.yml ob minutah 07, 22, 37 in 52 UTC bere odprte PR-je za main od najstarejšega naprej. Zagoni so lahko zamaknjeni. Skupina prvihxi-main-serial dovoli en aktiven zagon. Skripta teče na privzeti veji main in ne izvaja kode iz PR-ja. Izpusti osnutke in zunanje forke. Bere dejanski tip prek REST issues.get in povezavo prek GraphQL closingIssuesReferences. PR naj v opisu vsebuje Closes #123 za eno odprto nalogo iz istega repozitorija. Velikost nastavi na nalogi. Neznana vrsta, protislovne oznake, več povezav, nepopolni podatki ali neuspel API preprečijo združitev.

Najprej preberi [specifikacijo](spec.md), [načrt](plan.md) in [stanje nalog](tasks.md). Začetno implementacijo naroči po pravilih AGENTS.md. Ta rešitev ne ustvarja issuejev ali vej. Preverjanje pred začetkom dela in zahteva po eni veji na nalogo sta navodili agentu. Potek obdeluje že odprte PR-je.

### Neodvisni AI pregled

Pullfrog implementira, GitHub Copilot code review pregleduje. [Pullfrog PR reviews](https://pullfrog.com/docs/pr-reviews) podpira Review Pullfrog's own PRs in preverjanje pullfrog-approval. S tem še ni dokazano, da je odločitev sprejela druga identiteta. Zato ti rezultati ne odklenejo združitve.

[Copilot](https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review) mora oddati formalni APPROVED. Navodila v .github/copilot-instructions.md zahtevajo pregled kriterijev, pravilnosti, testov, varnosti, specifikacij in ADR-jev. Preverjanje potrdi identiteto, odločitev in SHA. Ne more dokazati kakovosti razmišljanja modela ali tega, da je dejansko prebral vse vire.

| Situacija | Zahtevani dokaz | Izid |
| --- | --- | --- |
| Majhen Bug ali Task na dovoljenih poteh | PR odpre bot Pullfrog, Copilot odda APPROVED na glavi PR-ja, CI uspe, vse niti so rešene | Možna samodejna združitev brez človeka |
| Feature, size:large, needs-human, neznana ali občutljiva pot | APPROVED na zadnjem SHA od človeka s seznama s pravico write ali admin, ki ni avtor | Samo ročna združitev |
| Nejasen tip, konflikt velikosti, manjkajoč dokaz, neuspešen CI, nedokončan pregled | Pojasnilo ali nov pregled | Blokada |

Za AI odločitev preverimo REST user.type Bot, login pregledovalca Copilot in njegov nastavljeni ID, login avtorja PR-ja pullfrog[bot] in njegov ločeni ID, ID pregleda, submitted_at in commit_id. Zadnji komentar Copilota brez formalne odobritve, umik ali starejši SHA ne zadoščajo. Če Pullfrog odpira PR v imenu človeka ali Copilot uporablja drugo identiteto, se samodejna pot ustavi. Copilotu ne dodeljuj implementacije ali popravkov. Sam ID avtorja PR-ja ne dokazuje avtorstva vsake vrstice.

Za popravek pooblaščeni človek odda Request changes s prvo vrstico [popravi] in opisom v naslednjih vrsticah. Komentar AI sam ne sproži popravka. Nov commit potrebuje nov pregled. Ob več kot 100 nitih ali nepopolnih podatkih sistem ustavi postopek.

### Zaščita samega postopka

Obvezni rezultat prvihxi/pregled objavlja namenska GitHub App na SHA glave PR-ja. Vsebuje številko PR-ja, odločitev in pri AI pregledu ID pregleda. Potek uporablja samo načrtovani dogodek na main, pripet checkout github.sha in preveri skladnost s trenutnim main. PR z mešanico dovoljenih in občutljivih poti zahteva človeka. Sprememba pravil v lastnem PR-ju ne spremeni kode, ki odloča o njem. Po združitvi se zagon konča. Naslednji uporabi nove predpise.

GitHub veže preverjanje na commit. Dva odprta PR-ja z istim SHA zato blokiramo. Spreminjanje oznak, povezav in pregledov brez novega SHA ne razveljavi starega rezultata v trenutku. Periodični zagon ga posodobi, ob izpadu API-ja lahko prejšnji rezultat ostane viden. Ne združuj ročno med spremembo metapodatkov in ponovnim preverjanjem. Samodejni postopek tik pred zapisom ponovno prebere podatke. Stanje blocked lahko prejme uspešen rezultat pregleda, da se odklene obvezno preverjanje. Dejanska samodejna združitev zahteva clean.

### Odločanje in omejitve

- Samo Bug ali Task s size:small na lokalni veji feature/, fix/, bugfix/ ali task/ je kandidat za avtomatizirano obdelavo. Dovoljene so dodane ali spremenjene datoteke frontend/src/app/globals.css, komponente Gumb, Igrisce, Odstevanje in Polje v frontend/src/components/*.tsx ter PNG v docs/wireframes z enostavnim imenom. Drugo zahteva ročni postopek. Vzdrževalec mora označiti needs-human tudi za občutljivo vsebino na dovoljenih poteh. Skripta ne izvaja semantične analize kode.
- Za vsako rezervacijo nastane anotirana oznaka Git prvihxi-ai/<PR>/<1 do 3>. Ustvarjanje reference uspe največ enkrat. Ne briši ali premikaj teh oznak. Poskus pomeni rezervacijo ene zahteve, tudi če objava spodleti. Ponovitev istega SHA ne sproži nove zahteve. Če izvajalec ne odgovori že pri prvem ali drugem poskusu, preveri dostavo ročno. Na novem SHA je potreben nov pregled.
- Po tretji rezervaciji nadaljnjih poskusov ni. Nova zahteva za popravek na spremenjenem SHA sproži predajo. Sicer sistem počaka do ene ure na dokaz uspeha in ob naslednjem pregledu brez uspeha nastavi needs-human ter objavi povzetek s povezavami. Ob izpadu API-ja se predaja lahko zakasni. Odpravi napako in preveri naslednji zagon. Odstranitev oznake needs-human ne sprosti poskusov.
- Tik pred samodejno združitvijo sistem še enkrat prebere dokaze, primerja glavo, podlago in povezano nalogo ter pošlje pričakovani SHA v GitHubov squash merge. Zahteva aktualno vejo, clean, vse rešene niti in uspeh vseh petih opravil zadnjega ustreznega zagona ci-cd.yml za PR. GitHubov API ne omogoča ene atomske transakcije za oznake, preglede in združitev. Zato morajo biti aktivne tudi strežniške zaščite. Sprememba oznak v kratkem časovnem oknu po zadnjem branju ostaja tveganje.
- [GitHub Merge Queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) ni na voljo osebnemu forku. Serijska rešitev ni izvorni GitHub Merge Queue. **Pred vklopom pridobi potrditev izvajalca predmeta.** Serijska rešitev ne ustvarja dogodkov merge_group. Po premiku main posodobi naslednjo vejo in ponovi CI ter pregled.

## Ročna uvedba

1. V GitHub Settings → General nastavi main kot privzeto vejo in omogoči squash. Izklopi Allow auto-merge in druge vzporedne avtomatizacije združevanja. V Actions omogoči poteke forka in uporabljene akcije. Pusti izključeno dovoljenje za odobritve PR-jev s strani GitHub Actions.
2. Ohrani obstoječe zaščite skozi celoten preizkus. V Settings → Rules → Rulesets za main zahtevaj PR, najmanj eno veljavno odobritev, Dismiss stale pull request approvals, Require approval of the most recent reviewable push, Require conversation resolution, Require status checks to pass in Require branches to be up to date before merging. Obvezna opravila so build, lint, test, e2e in megalinter z izvorom GitHub Actions. Prepovej brisanje, prisilne potiske in bypass za main tudi skrbnikom in aplikacijam.
3. Splošno pravilo CODEOWNERS z obveznim človeškim lastnikom za * prepreči AI združitev. Šele po potrditvi dodatnega obveznega preverjanja ga v pregledanem PR-ju omeji na zaščitene poti. Ohrani Require review from Code Owners. Za vsako spodnjo pot določi resnično človeško ekipo ali uporabnika s pravico write. Primer z nadomestnim imenom:

~~~text
/.github/ @pregledovalec
/.codex/ @pregledovalec
/.agents/ @pregledovalec
/AGENTS.md @pregledovalec
/backend/ @pregledovalec
/frontend/src/lib/ @pregledovalec
/mcp-server/ @pregledovalec
/docs/specs/ @pregledovalec
~~~

Ostale nedovoljene poti in razvrstitev po Issue Type ter oznakah pokriva prvihxi/pregled. CODEOWNERS sam ne pozna metapodatkov naloge.

4. Za oznake Git z vzorcem `prvihxi-ai/**/*` aktiviraj Restrict updates in Restrict deletions brez izjem. V ločenem pravilu Restrict creations dovoli izjemo samo namenski aplikaciji za te oznake. Preveri ujemanje na primeru prvihxi-ai/123/1. Ta izjema ne velja za main.
5. V Settings → Environments ustvari ai-automation, dovoli samo vejo main, brez oznak Git. V Settings → Secrets and variables → Actions → Variables nastavi repozitorijske spremenljivke iz spodnje tabele. Najprej uporabi samo branje. Privzeto ostane celoten potek izključen.
6. Za zapise ustvari ločeno [GitHub App](https://github.com/actions/create-github-app-token) brez webhooka, nameščeno samo na ta repozitorij. Daj ji Actions read, Checks write, Contents write, Issues write, Pull requests write in privzeti Metadata read. Brez bypass za main. Client ID nastavi kot AI_CLIENT_ID. Zasebni ključ shrani izključno kot okoljsko skrivnost AI_PRIVATE_KEY v ai-automation. Ključa ne pošiljaj agentu. Za zapise potrebujemo ločeno identiteto, ker [GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token) praviloma ne sproži nadaljnjega push poteka za deployment.
7. V Pullfrog → Automations pusti izključene Review PRs, Address reviews, oba sprožilca Fix CI failures, Allow Pullfrog to approve PRs, samodejno združevanje, Quick Links in druge samodejne sprožilce popravkov. Pusti omejitev potiskov na razvojne veje. V Mentions izključi Include mentions from non-collaborators. [Dokumentacija omemb](https://pullfrog.com/docs/prompts) in [odzivanja na pregled](https://pullfrog.com/docs/addressing-reviews) ne potrjujeta, da bo Pullfrog sprejel omembo namenske GitHub App. Neposredne ročne omembe in druge integracije niso omejene s tem števcem. Če ne moreš izključiti drugih avtomatiziranih poti, AI_POPRAVKI pusti izključen.
8. Po [navodilih za Copilot](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review) vključi Automatically request Copilot code review in Review new pushes. V nastavitvah repozitorija za Copilot code review → Auto-approval omogoči Allow Copilot to approve pull requests in Allow Copilot approvals to count toward merge requirements. V File paths vnesi po eno pravilo v vrstico. Polje ne sme ostati prazno.

~~~text
frontend/src/app/globals.css
frontend/src/components/Gumb.tsx
frontend/src/components/Igrisce.tsx
frontend/src/components/Odstevanje.tsx
frontend/src/components/Polje.tsx
docs/wireframes/*.png
~~~

Če te možnosti, dovoljenja za tega bota ali potrebna naročnina na osebnem forku niso na voljo, ohrani človeško zaščito in ne vključi samodejnega združevanja. Naročnina ChatGPT Plus ne potrjuje dostopa do Copilota.

9. V testnem repozitoriju nastavi AI_OBDELAVA=true, AI_VRATA=true, AI_POPRAVKI=false in AI_ZDRUZI=false. Po prvi objavi v pravilih main dodaj obvezni prvihxi/pregled z izrecno izbrano namensko GitHub App kot virom. Izvor Any source ni sprejemljiv. Preveri, da lahko okolje ai-automation uporablja samo main, da ključ ni dostopen potekom PR-ja in da druga aplikacija z istim imenom preverjanja ne zadosti pravilu. Če je omogočen izvorni Merge Queue, je pred uvedbo dodatnega obveznega preverjanja potrebna tudi podpora temu preverjanju na skupinskem SHA. Ta potek je pripravljen za osebni fork brez vrste.
10. V ločenem testnem repozitoriju preveri dostop do dejanskega Issue Type, povezavo PR-ja, zavrnitev lastne odobritve, spremembo SHA, trk rezervacij, odziv Pullfrog na eno omembo, odsotnost četrtega popravka, predajo in sprožitev push CI po združitvi. Brez uspešnega preizkusa ne aktiviraj zapisov. Ob težavi izključi obe vrsti zapisov in ustavi morebitni tekoči zagon.

| Spremenljivka | Začetna vrednost | Namen |
| --- | --- | --- |
| AI_VRATA | false | objavi obvezni rezultat, pogoj za AI_ZDRUZI |
| AI_APP_ID | številčni App ID | izdajatelj preverjanja, ločen od Client ID |
| AI_PULLFROG_ID | 226033991 | pričakovani implementator |
| AI_COPILOT_ID | 175728472 | neodvisno potrjena identiteta pregledovalca |
| AI_OBDELAVA | false | true vključi periodično branje |
| AI_PREGLEDOVALCI | prijave brez @, ločene z vejico | neodvisni človeški pregledovalci |
| AI_POPRAVKI | false | true omogoči omejene zahteve za popravke in predajo |
| AI_ZDRUZI | false | true omogoči serijsko združevanje |
| AI_CLIENT_ID | javni ID namenske aplikacije | samo za zapise |

## Oddaljeni prevzem pred vklopom

1. Na testnem PR-ju Pullfrog preveri prek REST pulls.get in pulls.listReviews identitete obeh uradnih botov, formalni APPROVED, commit_id, review ID in dejanski pregled kriterijev. Preveri povezavo CI z glavo in trenutno podlago. Zabeleži SHA in povezavo do preverjanja brez poverilnic.
2. Potrdi, da majhen Bug in Task po petih zelenih opravilih in neodvisnem AI pregledu brez človeka dobita uspešen prvihxi/pregled. Po potisku naj stari pregled ne zadošča. Preizkusi še umik, COMMENTED, odprto nit, neuspeh CI in dvojnik SHA.
3. Pri Feature, size:large in needs-human z enako dovoljeno datoteko preveri zavrnitev brez človeške odobritve. Ponovi s spremembo samega ai-issue.yml, pravil, CODEOWNERS in navodil pregledovalca. Potrdi tudi zavrnitev neposredno v GitHubu. Po človeškem APPROVED na zadnjem SHA mora biti možna samo ročna združitev.
4. Po soglasju izvajalca in samo v testnem okolju preveri samodejno združitev, posodobitev main ter blokado naslednjega zastarelega PR-ja. Pred vključitvijo v pravem repozitoriju ponovi preverjanje pravic. Če kateri pogoj odpove, zaščit ne odstranjuj.

## Lokalne preizkušnje

Iz korena izvedi `node --test --experimental-test-coverage .github/automation/*.test.mjs`, `pnpm lint` in `pnpm test`. Testi avtomatizacije so dodatni korak opravila test v CI. Uporabljajo nadomestni API brez povezave na GitHub. Preverjanje YAML in simulacije ne dokazujejo uspeha gostovanih potekov, zaščite vej, dostave omembe ali deploymenta.
