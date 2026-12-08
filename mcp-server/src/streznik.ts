import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { BRANJE_STATUSA, ISKANJE, ODGOVOR_ISKANJA, ODGOVOR_STATUSA, SPREMEMBA_STATUSA } from "./sheme.js";
import { NapakaPrvihXI, OdjemalecPrvihXI } from "./odjemalec-api.js";
import { OPIS_MODELA_NOGOMETASA, URI_MODELA_NOGOMETASA } from "./podatkovni-model.js";

export function ustvariStreznik() {
  const streznik = new McpServer({ name: "prvihxi", version: "0.1.0" });
  let odjemalec: OdjemalecPrvihXI | undefined;

  async function izvedi(operacija: (api: OdjemalecPrvihXI) => Promise<Record<string, unknown>>): Promise<CallToolResult> {
    try {
      odjemalec ??= new OdjemalecPrvihXI();
      const podatki = await operacija(odjemalec);
      return { structuredContent: podatki, content: [{ type: "text", text: JSON.stringify(podatki) }] };
    } catch (napaka) {
      if (napaka instanceof NapakaPrvihXI) {
        const koda = napaka.status === undefined ? napaka.koda : `${napaka.koda} (${napaka.status})`;
        return {
          isError: true,
          content: [{ type: "text", text: `${koda} – ${napaka.message}` }],
        };
      }

      console.error("Pri obdelavi orodja PrvihXI je prišlo do nepričakovane napake.");
      return {
        isError: true,
        content: [{ type: "text", text: "NOTRANJA_NAPAKA – Zahteve ni bilo mogoče obdelati." }],
      };
    }
  }

  streznik.registerTool("search_players", {
    description: "Poišče nogometaše po delu imena ali priimka brez razlikovanja velikosti črk. Vrne identifikator in klub za izbiro pravega nogometaša ter odmik za naslednjo stran.",
    inputSchema: ISKANJE,
    outputSchema: ODGOVOR_ISKANJA,
    annotations: { readOnlyHint: true },
  }, (vnos) => izvedi((api) => api.poisciNogometase(vnos)));

  streznik.registerTool("get_player_status", {
    description: "Prebere trenutni status in opombo nogometaša po njegovem identifikatorju.",
    inputSchema: BRANJE_STATUSA,
    outputSchema: ODGOVOR_STATUSA,
    annotations: { readOnlyHint: true },
  }, ({ playerId }) => izvedi((api) => api.preberiStatus(playerId)));

  streznik.registerTool("update_player_status", {
    description: "Spremeni status in opombo nogometaša po njegovem identifikatorju ter vrne shranjene vrednosti. Status na_voljo vedno počisti opombo.",
    inputSchema: SPREMEMBA_STATUSA,
    outputSchema: ODGOVOR_STATUSA,
    annotations: { readOnlyHint: false, destructiveHint: true },
  }, (vnos) => izvedi((api) => api.spremeniStatus(vnos)));

  streznik.registerResource("model-nogometas", URI_MODELA_NOGOMETASA, {
    description: "Opis podatkovnega modela nogometaša, povezave s klubom in pravil za status ter opombo.",
    mimeType: "text/markdown",
  }, (uri) => ({
    contents: [{ uri: uri.href, mimeType: "text/markdown", text: OPIS_MODELA_NOGOMETASA }],
  }));

  return streznik;
}
