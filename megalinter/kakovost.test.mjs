import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

function preveri(koda, pravilo, pot = "backend/src/primer.ts") {
  const rezultat = spawnSync(process.execPath, ["node_modules/eslint/bin/eslint.js",
    "--config", "eslint.megalinter.config.mjs", "--format", "json", "--stdin",
    "--stdin-filename", pot, "--max-warnings", "0", "--no-inline-config"],
    { input: koda, encoding: "utf8" });
  assert.equal(rezultat.status, pravilo ? 1 : 0, rezultat.stderr || rezultat.stdout);
  const [datoteka] = JSON.parse(rezultat.stdout);
  return datoteka.messages;
}

const veje = n => "export function f(x: number) {" +
  Array.from({length:n}, (_, i) => "if (x === " + i + ") return true;").join("") + "return false;}";
const primeri = [
  ["no-unreachable", "export function f(){return 1; return 2;}"],
  ["no-ex-assign", "try { f() } catch(e) { e = 1; g(e) }"],
  ["no-useless-catch", "try { f() } catch(e) { throw e }"],
  ["no-unsafe-finally", "export function g(){try { f() } finally { return 2 }}"],
  ["@typescript-eslint/no-unused-vars", "const neuporabljeno = 42;"],
  ["complexity", veje(15)],
  ...["try { f() } catch {}", "try { f() } catch { /* pozneje */ }",
    ...["TODO", "Not implemented", "Ni implementirano"].flatMap(s =>
      ['throw Error("' + s + '");', 'throw new Error("' + s + '");']),
    ...["it","test","describe"].flatMap(ime => ["skip","only"].flatMap(m =>
      [ime + "." + m + "();", ime + '["' + m + '"]();']))
  ].map(koda => ["no-restricted-syntax", koda])
];

test("CLI zavrne vsako kršitev v TS in TSX na pričakovani vrstici", () => {
  const koda = primeri.map(([, niz], i) => "export function primer" + i + "() { " +
    niz.replace("export ", "") + " }").join("\n");
  for (const pot of ["backend/src/vzorec.ts", "frontend/src/stran.tsx"]) {
    const sporocila = preveri(koda, true, pot);
    primeri.forEach(([pravilo], i) => assert.ok(sporocila.some(s =>
      s.ruleId === pravilo && s.line === i + 1), pravilo + " vrstica " + (i + 1)));
  }
});

test("veljaven TSX, kompleksnost 15 in besedilo v nizu ali komentarju", () => {
  preveri(veje(14) + '\n// it.only()\nexport const s = <p>{"test.skip()"}</p>;'+
    'try { f(2) } catch { throw Error("Napaka pri branju") }', false, "frontend/src/a.tsx");
});

test("US-09 ostane veljaven, dodani it.only pade", () => {
  const pot = "backend/src/nogometasi-baza.integration.test.ts";
  const koda = readFileSync(pot, "utf8");
  assert.match(koda, /it\.runIf\(/);
  preveri(koda, false, pot);
  assert.ok(preveri(koda + "\nit.only();", true, pot).some(s => s.ruleId === "no-restricted-syntax"));
});
