import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ustvariStreznik } from "./streznik.js";

try {
  const streznik = ustvariStreznik();
  streznik.server.onerror = () => console.error("Napaka v komunikaciji MCP strežnika PrvihXI.");
  await streznik.connect(new StdioServerTransport());
} catch {
  console.error("MCP strežnika PrvihXI ni bilo mogoče zagnati.");
  (globalThis as typeof globalThis & { process: { exitCode: number } }).process.exitCode = 1;
}
