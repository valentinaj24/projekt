# 006 – Varnostni pregled konfiguracije agenta

[Načrt](plan.md) · [Naloge](tasks.md)

## Cilj in merila sprejemljivosti

Vzdrževalec pred združitvijo sprememb agenta vidi, katero preverjanje je uspelo ali odpovedalo. Pregled ne zahteva uporabniškega računa pri zunanjem ponudniku.

- **K01** Ločeni workflow se sproži samo za PR v main ob spremembi AGENTS.md, .codex/**, .agents/**, mcp-server/**, pravil pregleda ali enega od njegovih dveh workflowov. Sprememba samo običajne kode aplikacije ga ne sproži.
- **K02** Vsakič pregledamo celoten izbrani nabor glave PR. Zahtevamo obstoječa skilla, navodila, konfiguracijo Codex, hook, pravila ter manifest in glavne module MCP. Zavrnemo povezave, zaščitena imena in neveljaven vhod.
- **K03** agnix preveri navodila, veščine in konfiguracijo. Obvezna projektna pravila zaznajo oslabitev izolacije, odstranitev zaščite datotek, nepričakovane strežnike ali ukaze, spremembe odobrenega hooka in pravil, značilne zapise poverilnic ter navodila za obhod zaščite.
- **K04** Analiza deluje brez omrežja, zagona MCP, hookov, projektnih skript, namestitve projektnih paketov ali dostopa do skrivnosti. Neuspela priprava, napaka orodja ali obvezna kršitev pomeni neuspeh. Opozorila agnix so informativna.
- **K05** Po uspehu ali neuspehu se posodobi en komentar bota na odprtem PR s štirimi izidi in povezavo do poskusa. Zastareli, dvoumni in napačni dogodki ne smejo pisati. Koda PR nima pravice objave.
- **K06** Pozitivne in negativne kontrole vključujejo sprožilce, nespremenjene zaščite ter zavrnitev sprememb. Simulacije ločimo od potrditve na GitHubu.

Pregled ne potrjuje obnašanja strežnika med izvajanjem ali odsotnosti vseh zlonamernih navodil. Obstoječa CI in zaščita veje ostaneta nespremenjeni.
