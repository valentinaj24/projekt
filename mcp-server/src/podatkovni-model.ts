export const URI_MODELA_NOGOMETASA = "prvihxi://model/nogometas";

export const OPIS_MODELA_NOGOMETASA = `# Nogometas

Nogometas predstavlja nogometaša v katalogu PrvihXI. Identifikator \`id\` je neprazen niz do 128 črk, številk, vezajev ali podčrtajev.
Nogometaš pripada enemu klubu. Povezavo do entitete Klub določa \`klubId\`, pri iskanju
pa je pod \`klub\` vrnjen naziv kluba.

| Polje | Pomen |
|---|---|
| \`status\` | \`na_voljo\` (privzeto), \`poskodovan\` ali \`kaznovan\`. |
| \`opombaStatusa\` | Besedilo ali \`null\`. Največ 100 Unicode kodnih točk pred obrezovanjem. Znak NUL ni dovoljen. |

Opomba se obreže. Izpuščena, prazna ali \`null\` opomba se shrani kot \`null\`.
Pri statusu \`na_voljo\` se opomba vedno počisti. Status in opomba se shranita skupaj.
`;
