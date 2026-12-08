import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ID, ODGOVOR_ISKANJA } from "../dist/sheme.js";

const izvor = process.env.PRVIHXI_API_URL;
if (izvor !== "http://127.0.0.1:3109") {
  console.error("CILJ_NI_LOKALNI");
  process.exit(1);
}

function tipi(vrednost) {
  if (typeof vrednost !== "object" || vrednost === null || Array.isArray(vrednost)) return [];
  return Object.entries(vrednost).map(([ime, polje]) =>
    `${ime}:${polje === null ? "null" : Array.isArray(polje) ? "array" : typeof polje}`);
}

const prijava = await fetch(`${izvor}/api/auth/sign-in/email`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: izvor },
  body: JSON.stringify({ email: process.env.PRVIHXI_EDITOR_EMAIL, password: process.env.PRVIHXI_EDITOR_PASSWORD }),
  redirect: "error",
});
console.log(`auth-sign-in-http=${prijava.status}`);
if (!prijava.ok) process.exit(1);
const cookies = prijava.headers.getSetCookie().map((cookie) => cookie.split(";", 1)[0]).filter((cookie) => cookie.includes("="));
if (!cookies.length) {
  console.error("SEJNI_PISKOTEK_MANJKA");
  process.exit(1);
}

for (const query of ["an", "er"]) {
  const response = await fetch(`${izvor}/api/v1/urednik/nogometasi?q=${query}&limit=25`, {
    headers: { Accept: "application/json", Cookie: cookies.join("; "), Origin: izvor },
  });
  console.log(`direct-api q=${query} http=${response.status}`);
  if (!response.ok) continue;
  const payload = await response.json();
  console.log(`top-fields=${tipi(payload).join(",")}`);
  if (Array.isArray(payload.items)) {
    console.log(`items-count=${payload.items.length}`);
    for (const [index, item] of payload.items.entries()) {
      console.log(`item-${index}-fields=${tipi(item).join(",")}`);
      const id = item?.id;
      const podpis = typeof id === "string"
        ? id.replace(/[A-Z]/g, "A").replace(/[a-z]/g, "a").replace(/[0-9]/g, "0").replace(/[^Aa0_-]/g, "?")
        : "not-string";
      console.log(`item-${index}-id-length=${typeof id === "string" ? id.length : "n/a"}`);
      console.log(`item-${index}-id-pattern=${podpis}`);
      console.log(`item-${index}-id-valid=${ID.safeParse(id).success}`);
    }
  }
  const parsed = ODGOVOR_ISKANJA.safeParse(payload);
  console.log(`dist-schema=${parsed.success ? "valid" : "invalid"}`);
  if (!parsed.success)
    console.log(`zod-issues=${JSON.stringify(parsed.error.issues.map(({ path, code }) => ({ path, code })))}`);
}

const node = process.execPath;
const serverPath = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const env = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== undefined));
const transport = new StdioClientTransport({ command: node, args: [serverPath], stderr: "pipe", env });
const client = new Client({ name: "prvihxi-local-diagnostics", version: "0.1.0" });
transport.stderr.setEncoding("utf8").on("data", () => {});
try {
  await client.connect(transport);
  for (const query of ["an", "er"]) {
    const result = await client.callTool({ name: "search_players", arguments: { query, limit: 25 } });
    const payload = result.structuredContent;
    console.log(`built-mcp q=${query} error=${Boolean(result.isError)} fields=${tipi(payload).join(",")}`);
    if (result.isError) console.log(`built-mcp-code=${String(result.content?.[0]?.text ?? "").split(" ")[0]}`);
  }
} finally {
  await client.close();
}
