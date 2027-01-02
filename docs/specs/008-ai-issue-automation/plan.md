# Načrt 008

1. Pullfrog implementira, Copilot pregleduje. Zahtevamo različni identiteti in formalni pregled na trenutnem SHA. Pri tveganih spremembah odločajo pooblaščeni ljudje.
2. V CI vključimo skupinski dogodek, primerjavo SHA in pripravo E2E. Ohranimo obstoječe pogoje objav. Teste infrastrukture izvajamo z vgrajenim node:test brez novih paketov.
3. Periodično opravilo na privzeti veji obravnava odprte PR-je zaporedno. GitHub API dobavi povezano nalogo, preglede, niti, datoteke in izvor CI. Nejasnost pomeni ustavitev. Za avtomatizacijo dovolimo le ozko določen nabor poti. Namenska aplikacija objavi obvezni prvihxi/pregled. Zaščita zahteva človeka na občutljivih poteh in dovoli odobritev Copilota le na omejenem seznamu.
4. Za popravke uporabimo tri trajne reference oznak Git na PR. Ustvarjanje naslednje reference je atomarna rezervacija. Ob konfliktu se izvajanje ustavi. Zabeležimo SHA in čas. Sprejem omembe bota v Pullfrog je pogoj za vklop.
5. Pred združitvijo ponovimo branje, preverimo aktualnost in zahtevamo isti SHA. Zaščita main mora strežniško zahtevati aktualno vejo. Obe vrsti zapisov privzeto izključimo.
6. Preverimo s simulacijami in projektnimi ukazi. Oddaljene preizkuse in aktivacijo dokumentiramo ločeno.
