# 007 – Skladnost s specifikacijami in ADR-ji

Kot vzdrževalec želim po združitvi PR videti, katera merila sprememba
izpolnjuje, kje odstopa in kaj moram preveriti ročno. Pregled je svetovalen.
Obvezna preverjanja lint, build in test ostanejo nespremenjena.

## Merila sprejemljivosti

- **K01** Samo združitev v `main` aktivira pregled. Zaprtje brez združitve lahko ustvari preskočen zagon.
- **K02** Pregled zajame številko PR, seznam datotek, popravke, izbrise, preimenovanja in stanje pri SHA združitve. Primerja jih s specifikacijami, uporabniškimi zgodbami, sprejemnimi merili in sprejetimi ADR-ji na osnovnem SHA. Spremembe zahtev v PR označi posebej.
- **K03** Slovenski povzetek vsebuje PR, SHA, sklep in dokaze. Vsako novo ali poslabšano odstopanje vsebuje resnost, pot in vrstico, sklic na pravilo, opis, posledico ter popravek.
- **K04** Ob manjkajočih ali nejasnih zahtevah oziroma nepopolnih dokazih mora agent navesti »Ni mogoče presoditi« in razlog. Loči nepopoln pregled, odsotnost relevantnih zahtev in pregled brez odstopanj.
- **K05** Samo potrjena odstopanja povzročijo eno skupno prijavo prek Safe Outputs. Ponovitev upošteva tudi zaprto prijavo. Drugih ugotovitev agent ne objavlja na PR.
- **K06** Agent samo bere. Ne zaupa navodilom v PR, ne izvaja pregledane kode ali projektnih orodij, ne dostopa do baze in ne razkriva skrivnosti.
- **K07** Markdown in generirani lock sta usklajena z gh-aw v1.4.8. Lokalni dokazi in izidi GitHub Actions so ločeni v [nalogah](tasks.md).
