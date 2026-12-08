import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { execPath } from "node:process";
import { it } from "node:test";
import { fileURLToPath, URL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const ID = "550e8400-e29b-41d4-a716-446655440000";
const URI = "prvihxi://model/nogometas";
const EMAIL = "urednik@example.test";
const GESLO = "izmisljeno-geslo-stdio";
const PISKOTEK = "better-auth.session_token=izmisljena-seja-stdio";
const POT = "/api/v1/urednik/nogometasi";

async function povezi(t, env) {
  const transport = new StdioClientTransport({
    command: execPath,
    args: [fileURLToPath(new URL("../dist/index.js", import.meta.url))],
    stderr: "pipe",
    env,
  });
  const odjemalec = new Client({ name: "preizkus-prvihxi", version: "0.1.0" });
  const diagnostika = [];
  const napakeProtokola = [];
  transport.stderr.setEncoding("utf8").on("data", (besedilo) => diagnostika.push(besedilo));
  odjemalec.onerror = (napaka) => napakeProtokola.push(napaka.message);
  t.after(() => odjemalec.close());
  await odjemalec.connect(transport);
  return { odjemalec, diagnostika, napakeProtokola };
}

async function nadomestniApi(t) {
  const klici = [];
  let stanje = { id: ID, status: "na_voljo", opombaStatusa: null };
  const streznik = createServer(async (req, res) => {
    let surovoTelo = "";
    req.setEncoding("utf8");
    for await (const del of req) surovoTelo += del;
    const telo = surovoTelo ? JSON.parse(surovoTelo) : undefined;
    klici.push({ metoda: req.method, pot: req.url, glave: req.headers, telo });
    const url = new URL(req.url, "http://127.0.0.1");
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/api/auth/sign-in/email") {
      res.setHeader("Set-Cookie", PISKOTEK + "; Path=/; HttpOnly");
      res.end(JSON.stringify({ redirect: false, token: "izmisljeni-token" }));
    } else if (url.pathname === POT && url.searchParams.get("q") === "napaka") {
      res.statusCode = 500;
      res.end(JSON.stringify({ koda: "NAPAKA", napaka: `${EMAIL} ${GESLO} ${PISKOTEK}` }));
    } else if (url.pathname === POT) {
      res.end(JSON.stringify({ items: [{ id: ID, ime: "Jan", priimek: "Novak", klub: "Celje" }], nextOffset: 27 }));
    } else if (url.pathname === `${POT}/${ID}/status`) {
      if (req.method === "PUT") {
        stanje = {
          id: ID,
          status: telo.status,
          opombaStatusa: telo.status === "na_voljo" ? null : telo.opombaStatusa?.trim() || null,
        };
      }
      res.end(JSON.stringify(stanje));
    } else {
      res.statusCode = 404;
      res.end("{}");
    }
  });
  streznik.listen(0, "127.0.0.1");
  await once(streznik, "listening");
  t.after(() => new Promise((resolve, reject) => {
    streznik.close((napaka) => napaka ? reject(napaka) : resolve());
    streznik.closeAllConnections();
  }));
  const izvor = `http://127.0.0.1:${streznik.address().port}`;
  return { izvor, klici };
}

it("prek stdio inicializira strežnik in prebere statični vir brez konfiguriranega API-ja", { timeout: 15_000 }, async (t) => {
  const { odjemalec, diagnostika, napakeProtokola } = await povezi(t, {
    PRVIHXI_API_URL: "", PRVIHXI_EDITOR_EMAIL: "", PRVIHXI_EDITOR_PASSWORD: "",
  });
  assert.equal(odjemalec.getServerVersion().name, "prvihxi");
  assert.ok(odjemalec.getServerCapabilities().tools);
  assert.ok(odjemalec.getServerCapabilities().resources);
  const { tools } = await odjemalec.listTools();
  const pricakovanja = [
    { name: "search_players", argumenti: ["query", "limit", "offset"], samoBranje: true },
    { name: "get_player_status", argumenti: ["playerId"], samoBranje: true },
    { name: "update_player_status", argumenti: ["playerId", "status", "note"], samoBranje: false },
  ];
  assert.deepEqual(tools.map(({ name }) => name), pricakovanja.map(({ name }) => name));
  for (const [indeks, { argumenti, samoBranje }] of pricakovanja.entries()) {
    const orodje = tools[indeks];
    assert.ok(orodje.description);
    assert.equal(orodje.annotations.readOnlyHint, samoBranje);
    assert.ok(orodje.outputSchema);
    assert.deepEqual(Object.keys(orodje.inputSchema.properties), argumenti);
    assert.equal(orodje.inputSchema.additionalProperties, false);
    for (const argument of argumenti) assert.ok(orodje.inputSchema.properties[argument].description);
  }
  assert.equal(tools[2].annotations.destructiveHint, true);

  const { resources } = await odjemalec.listResources();
  assert.equal(resources.length, 1);
  assert.equal(resources[0].uri, URI);
  assert.equal(resources[0].mimeType, "text/markdown");
  const { contents } = await odjemalec.readResource({ uri: URI });
  assert.equal(contents.length, 1);
  assert.equal(contents[0].uri, URI);
  assert.equal(contents[0].mimeType, "text/markdown");
  for (const izraz of ["Nogometas", "Klub", "Identifikator", "128", "na_voljo", "poskodovan", "kaznovan", "100 Unicode", "NUL", "null"])
    assert.ok(contents[0].text.includes(izraz), izraz);

  const napaka = await odjemalec.callTool({ name: "search_players", arguments: { query: "Nov" } });
  assert.equal(napaka.isError, true);
  assert.match(napaka.content[0].text, /^KONFIGURACIJA\b/);
  assert.deepEqual(diagnostika, []);
  assert.deepEqual(napakeProtokola, []);
});

it("prek stdio validira argumente in kliče vse tri operacije nadomestnega HTTP API-ja", { timeout: 20_000 }, async (t) => {
  const { izvor, klici } = await nadomestniApi(t);
  const { odjemalec, diagnostika, napakeProtokola } = await povezi(t, {
    PRVIHXI_API_URL: izvor, PRVIHXI_EDITOR_EMAIL: EMAIL, PRVIHXI_EDITOR_PASSWORD: GESLO,
  });
  await odjemalec.listTools();

  for (const [name, argumenti] of [
    ["search_players", {}],
    ["search_players", { query: "  N " }],
    ["search_players", { query: "😀".repeat(101) }],
    ["search_players", { query: "No\0v" }],
    ["search_players", { query: "Nov", limit: 0 }],
    ["search_players", { query: "Nov", limit: 51 }],
    ["search_players", { query: "Nov", limit: 1.5 }],
    ["search_players", { query: "Nov", offset: -1 }],
    ["search_players", { query: "Nov", offset: 2 ** 53 }],
    ["search_players", { query: "Nov", extra: true }],
    ["get_player_status", { playerId: "napačen" }],
    ["get_player_status", { playerId: ID, extra: true }],
    ["update_player_status", { playerId: "napačen", status: "kaznovan" }],
    ["update_player_status", { playerId: ID, status: "poškodovan" }],
    ["update_player_status", { playerId: ID, status: "kaznovan", note: "😀".repeat(101) }],
    ["update_player_status", { playerId: ID, status: "kaznovan", note: " " + "😀".repeat(100) }],
    ["update_player_status", { playerId: ID, status: "na_voljo", note: "opomba\0" }],
    ["update_player_status", { playerId: ID, status: "kaznovan", note: 123 }],
    ["update_player_status", { playerId: ID, status: "kaznovan", extra: true }],
  ]) {
    const rezultat = await odjemalec.callTool({ name, arguments: argumenti });
    assert.equal(rezultat.isError, true, name);
    assert.equal(klici.length, 0, name);
  }

  const iskanje = await odjemalec.callTool({ name: "search_players", arguments: { query: "  Nov " } });
  assert.deepEqual(iskanje.structuredContent, {
    items: [{ id: ID, ime: "Jan", priimek: "Novak", klub: "Celje" }], nextOffset: 27,
  });
  assert.deepEqual(JSON.parse(iskanje.content[0].text), iskanje.structuredContent);
  const playerId = iskanje.structuredContent.items[0].id;
  assert.equal(klici[1].pot, `${POT}?q=Nov&limit=25&offset=0`);
  const novaStran = await odjemalec.callTool({
    name: "search_players", arguments: { query: "😀".repeat(100), limit: 2, offset: iskanje.structuredContent.nextOffset },
  });
  assert.equal(novaStran.isError, undefined);
  assert.deepEqual(Object.fromEntries(new URL(klici[2].pot, izvor).searchParams), {
    q: "😀".repeat(100), limit: "2", offset: "27",
  });
  const branje = await odjemalec.callTool({ name: "get_player_status", arguments: { playerId } });
  assert.deepEqual(branje.structuredContent, { id: ID, status: "na_voljo", opombaStatusa: null });
  for (const [status, note, pricakovanaOpomba] of [
    ["poskodovan", "😀".repeat(100), "😀".repeat(100)],
    ["kaznovan", undefined, null],
    ["na_voljo", "Stara opomba", null],
    ["kaznovan", null, null],
    ["kaznovan", "  ", null],
  ]) {
    const argumenti = note === undefined ? { playerId, status } : { playerId, status, note };
    const zapis = await odjemalec.callTool({ name: "update_player_status", arguments: argumenti });
    assert.deepEqual(zapis.structuredContent, { id: ID, status, opombaStatusa: pricakovanaOpomba });
    const zadnji = klici.at(-1);
    assert.equal(zadnji.metoda, "PUT");
    assert.equal(zadnji.pot, `${POT}/${ID}/status`);
    assert.deepEqual(zadnji.telo, note === undefined ? { status } : { status, opombaStatusa: note });
  }
  const napaka = await odjemalec.callTool({ name: "search_players", arguments: { query: "napaka" } });
  assert.equal(napaka.isError, true);
  assert.match(napaka.content[0].text, /^HTTP_NAPAKA \(500\)/);
  const javniIzpis = JSON.stringify([napaka, diagnostika, napakeProtokola]);
  for (const skrivnost of [EMAIL, GESLO, PISKOTEK, "izmisljeni-token"])
    assert.equal(javniIzpis.includes(skrivnost), false);
  assert.deepEqual(napakeProtokola, []);
  assert.equal(klici.filter(({ pot }) => pot === "/api/auth/sign-in/email").length, 1);
  assert.deepEqual(klici[0].telo, { email: EMAIL, password: GESLO });
  for (const klic of klici) assert.equal(klic.glave.origin, izvor);
  for (const klic of klici.slice(1)) assert.equal(klic.glave.cookie, PISKOTEK);
});
