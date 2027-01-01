import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { izberi, manifesti, pripravi, preveriZaklep } from "./vhod.mjs";
import { zacasno, oceni, preveriPravila, shraniDnevnike, vrniLastnistvo } from "./zagon.mjs";

test("lastništvo na Linuxu vrnemo samo za izhod, Windows ne kliče chown", t => {
  const docker = t.mock.fn(() => ({status: 0}));
  vrniLastnistvo("slika", "/izhod", {platform:"win32"}, docker);
  assert.equal(docker.mock.callCount(), 0);
  vrniLastnistvo("slika", "/izhod", {platform:"linux", getuid:() => 1001, getgid:() => 121}, docker);
  const [ukaz, args] = docker.mock.calls[0].arguments;
  assert.equal(ukaz, "docker");
  assert.ok(args.includes("--network=none"));
  assert.deepEqual(args.slice(args.indexOf("-v")), [
    "-v", "/izhod:/tmp/porocila", "--entrypoint", "chown", "slika", "-hR", "1001:121", "/tmp/porocila"
  ]);
});

test("EACCES med čiščenjem ohrani uspeh, kršitev in prvotno napako poročila", t => {
  const opozorilo = t.mock.method(console, "warn", () => {});
  const zavrni = (mapa, nastavitve) => {
    rmSync(mapa, nastavitve);
    throw Object.assign(new Error("čiščenje"), {code:"EACCES"});
  };
  for (const uspeh of [true, false]) {
    assert.equal(zacasno(() => ({uspeh}), zavrni).uspeh, uspeh);
  }
  assert.throws(() => zacasno(() => JSON.parse("{"), zavrni), SyntaxError);
  assert.equal(opozorilo.mock.callCount(), 3);
  assert.ok(opozorilo.mock.calls.every(klic => klic.arguments.includes("EACCES")));
});

test("celoten dnevnik ostane tudi po napaki in čiščenju, vhod in JSON se ne arhivirata", () => {
  zacasno(arhiv => {
    const ime = "REPOSITORY_SEMGREP-ERROR.log";
    const vsebina = "začetek\r\n" + "vrstica\n".repeat(20000) + "konec";
    assert.throws(() => zacasno(vir => {
      mkdirSync(join(vir,"linters"));
      writeFileSync(join(vir,"linters",ime),vsebina);
      writeFileSync(join(vir,"semgrep.json"),"{}");
      writeFileSync(join(vir,"primer.ts"),"");
      shraniDnevnike(vir,arhiv);
      throw Error("napaka kontrole");
    }), /napaka kontrole/);
    assert.deepEqual(readdirSync(arhiv),["linters"]);
    assert.equal(readFileSync(join(arhiv,"linters",ime),"utf8"),vsebina);
  });
});

const blob = "100644 blob " + "a".repeat(40);
const vir = "frontend/src/app/(prijava)/[id]/moja stran.tsx";
const sha = ref => execFileSync("git", ["rev-parse", ref], {encoding:"utf8"}).trim();

test("izbor cilja preimenovanja brez stare poti, izbrisa, nespremenjenih kopij in izhodov", () => {
  const poti = [vir, "backend/a.test.ts", "playwright.config.ts", "e2e/a.spec.ts"];
  const odvec = ["mcp-server/src/a.ts", "frontend/next-env.d.ts", "frontend/.env.ts",
    ...("node_modules generated .next dist build out coverage test-results e2e-results " +
      "playwright-report blob-report megalinter-reports .playwright-mcp").split(" ")
      .map(ime => "backend/src/" + ime + "/kopija.ts")];
  const drevo = new Map([...poti, "frontend/stalna.ts"].map(p => [p, blob]));
  assert.deepEqual(izberi([...poti, ...odvec], drevo), poti);
  assert.deepEqual(izberi([vir], drevo), [vir]);
  assert.deepEqual(izberi([], drevo), []);
});

test("nevarna pot, povezava, podmodul in manjkajoči vnos", () => {
  for (const pot of ["backend/../x.ts", "backend/a\\x.ts", "frontend/C:/x.ts"]) {
    assert.throws(() => izberi([pot], new Map([[pot, blob]])));
  }
  for (const vnos of [undefined, blob.replace("100644", "120000"), blob.replace("100644 blob","160000 commit")]) {
    assert.throws(() => izberi([vir], new Map([[vir,vnos]])));
  }
});

test("Git zavrne neznan SHA in možnost ukaza", () => {
  for (const ref of ["--help", "0".repeat(40)]) {
    zacasno(mapa => assert.throws(() => pripravi(ref, sha("HEAD"), mapa)));
  }
});

test("prazna razlika HEAD ohrani vseh šest vhodov brez lokalnih datotek", () => {
  zacasno(mapa => {
    const glava = sha("HEAD");
    assert.deepEqual(pripravi(glava, glava, mapa), []);
    assert.equal(existsSync(join(mapa,"koda")),false);
    const imenik = join(mapa,"odvisnosti");
    for (const pot of manifesti) assert.ok(readFileSync(join(imenik,pot)).length);
    assert.equal(readdirSync(imenik,{recursive:true}).length,9);
  });
});

test("neveljaven zaklep ali manjkajoč uvoznik", () => {
  const zaklep = readFileSync("pnpm-lock.yaml","utf8");
  for (const niz of ["", zaklep.replace("  backend:", "  drug:"), zaklep.replace("  frontend:", "  drug:")]) {
    assert.throws(() => preveriZaklep(niz));
  }
});

test("simulirana poročila JSCPD pod, na in nad mejo ter manjkajoči vir", () => {
  const preveri = (percentage,sources=1) => oceni("COPYPASTE_JSCPD",{statistics:{total:{percentage,sources}}},[vir]);
  assert.ok(preveri(4.99));
  assert.equal(preveri(5),false);
  assert.equal(preveri(5.01),false);
  assert.throws(() => preveri(0,0));
});

test("simulirana poročila Trivy zahtevajo pnpm in zavrnejo HIGH in CRITICAL", () => {
  const preveri = (Severity, imena) => oceni("REPOSITORY_TRIVY", {Results:[{
    Target:"pnpm-lock.yaml", Type:"pnpm", Vulnerabilities:[{Severity}],
    Packages:imena.map(Name => ({Name}))
  }]},[]);
  const vse = ["next","@prisma/adapter-pg","vitest","playwright-core"];
  assert.ok(preveri("MEDIUM",vse));
  for (const stopnja of ["HIGH","CRITICAL"]) assert.equal(preveri(stopnja,vse),false);
  for (const ime of vse) assert.throws(() => preveri("LOW",vse.filter(p => p !== ime)));
  assert.throws(() => oceni("REPOSITORY_TRIVY",{Results:[]},[]));
});

test("izpuščeno orodje, manjkajoča pot ali napaka Semgrep niso uspeh", () => {
  assert.throws(() => oceni("neznan",{},[]));
  assert.throws(() => oceni("TYPESCRIPT_ES",[],[vir]));
  const vhod = {paths:{scanned:[vir]},errors:[],results:[]};
  assert.ok(oceni("REPOSITORY_SEMGREP",vhod,[vir]));
  assert.equal(oceni("REPOSITORY_SEMGREP",{...vhod,errors:[{}]},[vir]),false);
  assert.equal(oceni("REPOSITORY_SEMGREP",{...vhod,results:[{}]},[vir]),false);
});


test("Semgrep zahteva vsako od štirih lokalnih pravil", () => {
  const yaml = readFileSync(".github/linters/prvihxi-semgrep.yml","utf8");
  preveriPravila(yaml);
  for (const vrstica of yaml.match(/^  - id: .+$/gm)) {
    assert.throws(() => preveriPravila(yaml.replace(vrstica,"")));
  }
});
