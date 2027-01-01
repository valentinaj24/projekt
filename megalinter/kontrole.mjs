// Ločen, izrecen zagon z Dockerjem. Primerov kode in paketov nikoli ne izvajamo.
import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { digest, preglej, zacasno } from "./zagon.mjs";
import { pripravi } from "./vhod.mjs";

const id = digest();
console.log(id);
const dnevniki = mkdtempSync(join(tmpdir(), "prvihxi-megalinter-"));
console.log("Dnevniki kontrol:", dnevniki);

test("različice iz polne slike", () => {
  for (const [ime, verzija] of Object.entries({
    eslint:"10.3.0", jscpd:"4.1.1", semgrep:"1.163.0", trivy:"0.70.0"
  })) {
    const izpis = execFileSync("docker", ["run","--rm","--network=none","--entrypoint",ime,id,"--version"],
      {encoding:"utf8"});
    assert.ok(izpis.includes(verzija), ime + " " + izpis);
  }
});

function koda(ime, datoteke, uspeh) {
  return zacasno(mapa => {
    for (const [pot, niz] of Object.entries(datoteke)) {
      mkdirSync(dirname(join(mapa,pot)),{recursive:true});
      writeFileSync(join(mapa,pot),niz);
    }
    const izid = preglej(id,ime,mapa,Object.keys(datoteke),false,dnevniki);
    assert.equal(izid.uspeh,uspeh);
    assert.equal(izid.status,uspeh ? 0 : 1);
    return izid.podatki;
  });
}

test("MegaLinter posreduje TS in TSX projektnemu profilu", () => {
  koda("TYPESCRIPT_ES",{"frontend/a.tsx":"export const a = <p/>;", "backend/b.ts":"export const b = 1;"},true);
  const rezultat = koda("TYPESCRIPT_ES",{"frontend/a.tsx":"it.only();","backend/b.ts":"test.skip();"},false);
  assert.ok(rezultat.every(d => d.messages.some(m => m.ruleId === "no-restricted-syntax")));
});

test("JSCPD en vir brez kopije in dva podvojena vira", () => {
  const blok = Array.from({length:24},(_,i) =>
    "export const vrednost" + i + " = stevila.map(x => x * " + i + " + 7);").join("\n");
  const a = {"backend/a.ts":blok};
  const en = koda("COPYPASTE_JSCPD",a,true);
  assert.equal(en.statistics.total.percentage,0);
  const dva = koda("COPYPASTE_JSCPD",{...a,"frontend/b.ts":blok},false);
  assert.ok(dva.statistics.total.percentage > 5);
});

test("Semgrep zazna vsa štiri pravila tudi v testu in TSX", () => {
  const primeri = [
    ["ts-eval","backend/a.test.ts","JSON.parse(vnos)","eval(vnos)"],
    ["react-html","frontend/a.tsx","const a = <p>{vnos}</p>","const a = <p dangerouslySetInnerHTML={{__html:vnos}} />"],
    ["next-preusmeritev","frontend/actions.ts",'redirect("/domov")','redirect(formData.get("cilj"))'],
    ["node-ukaz","backend/b.ts",'execFile("node", [ime])','exec("echo " + req.query.ime)']
  ];
  const vhod = i => Object.fromEntries(primeri.map(p => [p[1],p[i]]));
  koda("REPOSITORY_SEMGREP",vhod(2),true);
  const podatki = koda("REPOSITORY_SEMGREP",vhod(3),false);
  assert.equal(podatki.errors.length,0);
  for (const [ime] of primeri) assert.ok(podatki.results.some(r => r.check_id.endsWith("prvihxi-" + ime)));
});

test("Trivy pri praznem diffu in pri ranljivih razvojnih odvisnostih", () => {
  zacasno(mapa => {
    const sha = execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
    assert.deepEqual(pripravi(sha,sha,mapa),[]);
    const vir = join(mapa,"odvisnosti");
    const zagon = (brezOmrezja = false) => preglej(id,"REPOSITORY_TRIVY",vir,[],brezOmrezja,dnevniki);
    // Svež vsebnik brez omrežja in brez priklopljenega predpomnilnika.
    assert.throws(() => zagon(true), /poročilo|pokritja/);
    const izhodisce = zagon();
    console.log("Trivy, obstoječi graf",izhodisce.status);
    for (const r of izhodisce.podatki.Results) {
      for (const v of r.Vulnerabilities ?? []) {
        if (["HIGH","CRITICAL"].includes(v.Severity)) {
          console.log("Trivy", v.Severity, v.VulnerabilityID, v.PkgName,
            v.InstalledVersion, "popravek", v.FixedVersion || "ni naveden");
        }
      }
    }
    const pot = join(vir,"pnpm-lock.yaml");
    const manifest = join(vir,"backend/package.json");
    const json = JSON.parse(readFileSync(manifest,"utf8"));
    let zaklep = readFileSync(pot,"utf8");
    const kontrola = {lodash:"4.17.10", minimist:"0.0.8"};
    for (const [ime,v] of Object.entries(kontrola)) {
      json.devDependencies[ime] = v;
      zaklep = zaklep.replace(/(\n  backend:\r?\n[\s\S]*?\n    devDependencies:)/,
        "$1\n      " + ime + ":\n        specifier: " + v + "\n        version: " + v)
        .replace("\npackages:", "\npackages:\n\n  " + ime + "@" + v + ": {}")
        .replace("\nsnapshots:", "\nsnapshots:\n\n  " + ime + "@" + v + ": {}");
    }
    writeFileSync(manifest,JSON.stringify(json));
    writeFileSync(pot,zaklep);
    const rezultat = zagon();
    assert.equal(rezultat.status,1);
    assert.equal(rezultat.uspeh,false);
    const zadetki = rezultat.podatki.Results.flatMap(r => r.Vulnerabilities ?? [])
      .filter(v => kontrola[v.PkgName] === v.InstalledVersion);
    for (const s of ["HIGH","CRITICAL"]) assert.ok(zadetki.some(v => v.Severity === s));
    assert.ok(izhodisce.veljavno,"Obstoječi graf vsebuje ranljivosti HIGH ali CRITICAL.");
    assert.equal(izhodisce.status,0,"MegaLinter/Trivy je vrnil napako brez najdb HIGH ali CRITICAL v poročilu ranljivosti.");
  });
});
