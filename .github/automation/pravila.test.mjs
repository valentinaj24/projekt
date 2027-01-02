import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { odlocitev, poskus, PREVERJANJA, uspesenCI } from "./pravila.mjs";
import { objavi, obdelaj, preberi, shramba, zagon } from "./izvedba.mjs";

const clovek = { state: "APPROVED", commit_id: "a", user: { type: "User", login: "ana" } };
function vzorec() {
  return {
    pr: { state: "open", draft: false, changed_files: 1, labels: [], user: { type: "Bot", login: "pullfrog[bot]", id: 226033991 },
      head: { sha: "a", ref: "feature/1", repo: { id: 1 } },
      base: { sha: "b", ref: "main", repo: { id: 1 } },
      mergeable: true, mergeable_state: "clean", auto_merge: null },
    issue: { number: 1, state: "open", labels: [{ name: "size:small" }], type: { name: "Bug" } },
    zaupni: ["ana"], datoteke: [{ filename: "frontend/src/components/Gumb.tsx", status: "modified" }],
    ai: { copilot: 175728472, pullfrog: 226033991 },
    pregledi: [{ state: "APPROVED", commit_id: "a", id: 5, submitted_at: "2026-01-01T10:00:00Z",
      user: { type: "Bot", login: "Copilot", id: 175728472 } }],
    ci: true, niti: [], main: "b"
  };
}

for (const name of ["Bug", "Task"]) test("Dovoljena majhna naloga " + name, () => {
  const v = vzorec();
  v.issue.type.name = name;
  assert.equal(odlocitev(v), "združi");
});

for (const [ime, spremeni] of Object.entries({
  "brez tipa": v => delete v.issue.type,
  "nova funkcionalnost": v => v.issue.type.name = "Feature",
  "brez velikosti": v => v.issue.labels = [],
  "velika naloga": v => v.issue.labels[0].name = "size:large",
  "dve velikosti": v => v.issue.labels.push({ name: "size:large" }),
  "ročna obravnava": v => v.pr.labels.push({ name: "needs-human" }),
  "odprta nit": v => v.niti.push({ isResolved: false }),
  "zastarel pregled": v => v.pregledi[0].commit_id = "x",
  "lastna odobritev": v => v.pr.user = v.pregledi[0].user,
  "človek brez AI": v => v.pregledi = [clovek],
  "isti agent": v => v.ai.copilot = v.ai.pullfrog,
  "manjkajoč ID": v => delete v.ai.copilot,
  "napačen login Pullfrog": v => v.pr.user.login = "drug[bot]",
  "napačen ID Pullfrog": v => v.pr.user.id = 33,
  "ime za zahtevo pregleda namesto avtorja": v => v.pregledi[0].user.login = "copilot-pull-request-reviewer[bot]",
  "ponarejen bot": v => v.pregledi[0].user.id = 33,
  "ime drugega bota": v => v.pregledi[0].user.login = "pullfrog[bot]",
  "zgolj komentar": v => v.pregledi[0].state = "COMMENTED",
  "novejše pripombe": v => v.pregledi.push({ ...v.pregledi[0], state: "COMMENTED" }),
  "lažen uporabnik": v => v.pregledi[0].user.type = "User",
  "umik odobritve": v => v.pregledi.push({ ...v.pregledi[0], state: "DISMISSED" }),
  "neuspeh CI": v => v.ci = false,
  "zastarela podlaga": v => v.main = "c",
  "nepopoln seznam": v => v.pr.changed_files++,
  "preimenovanje": v => v.datoteke[0].previous_filename = ".env",
  "tuji fork": v => v.pr.head.repo.id = 2,
  "nejasna združljivost": v => v.pr.mergeable = null
})) test("Zavrnitev – " + ime, () => {
  const v = vzorec();
  spremeni(v);
  assert.notEqual(odlocitev(v), "združi");
});

test("Občutljive datoteke zahtevajo ročno obravnavo", () => {
  for (const pot of [".github/workflows/x.yml", "AGENTS.md", ".codex/config.toml", "backend/src/auth.ts",
    "frontend/src/lib/seja.ts", "backend/prisma/migrations/1.sql", ".env", "neznano"]) {
    const v = vzorec();
    v.datoteke[0].filename = pot;
    assert.equal(odlocitev(v), "ročno");
  }
});

test("Občutljiv PR potrebuje aktualno odobritev človeka in se nikoli ne združi sam", () => {
  for (const spremeni of [
    v => v.issue.type.name = "Feature",
    v => v.issue.labels[0].name = "size:large",
    v => v.issue.labels.push({ name: "needs-human" }),
    v => v.datoteke.push({ filename: ".github/automation/pravila.mjs", status: "modified" }),
    v => v.datoteke[0].filename = ".github/workflows/ai-issue.yml",
    v => v.datoteke[0].filename = ".github/copilot-instructions.md",
    v => v.datoteke[0].filename = ".github/CODEOWNERS"
  ]) {
    const v = vzorec();
    spremeni(v);
    v.pr.changed_files = v.datoteke.length;
    assert.equal(odlocitev(v), "ročno");
    v.pregledi.push({ ...clovek, commit_id: "star" });
    assert.equal(odlocitev(v), "ročno");
    v.pregledi.push(clovek);
    assert.equal(odlocitev(v), "potrjeno ročno");
    v.pregledi.push({ ...clovek, state: "DISMISSED" });
    assert.equal(odlocitev(v), "ročno");
  }
});

test("Zaupanja vredna aplikacija prezre tuj rezultat in prekliče zastareli uspeh", async () => {
  const objave = [];
  const github = { paginate: () => [{ app: { id: 99 }, name: "prvihxi/pregled" }, ...objave],
    rest: { checks: {
      create: p => {
        objave.push({ ...p, app: { id: 1 }, id: 2 });
        return { data: objave[0] };
      },
      update: p => ({ data: Object.assign(objave[0], p) })
    } } };
  const preveri = stanje => objavi(github, {}, 1, 3, "sha", stanje, 9);
  await preveri("AI potrjeno");
  assert.equal(objave[0].conclusion, "success");
  assert.equal(objave[0].head_sha, "sha");
  await preveri("ročno");
  assert.equal(objave[0].conclusion, "failure");
  assert.equal(objave[0].check_run_id, 2);
});

const run = { event: "pull_request", status: "completed", conclusion: "success", head_sha: "a",
  pull_requests: [{ number: 2, head: { sha: "a" }, base: { sha: "b" } }] };
const jobs = PREVERJANJA.map(name => ({ ...run, name }));

test("CI zahteva vseh pet uspešnih opravil za isti SHA", () => {
  assert.ok(uspesenCI(run, jobs, "a"));
  for (const napaka of [{ conclusion: "failure" }, { conclusion: "skipped" }, { head_sha: "c" }])
    assert.ok(!uspesenCI(run, jobs.map(j => j.name === "test" ? { ...j, ...napaka } : j), "a"));
  assert.ok(!uspesenCI(run, jobs.slice(1), "a"));
  assert.ok(!uspesenCI(run, jobs.concat(jobs), "a"));
});

test("Simuliran GitHub preveri povezavo, pravice in izvor dokazov", async () => {
  const v = vzorec();
  const odgovor = data => () => ({ data });
  const povezave = { totalCount: 1, nodes: [{ number: 1, repository: { nameWithOwner: "o/r" } }] };
  const github = {
    graphql: () => ({ repository: { pullRequest: { headRefOid: "a", closingIssuesReferences: povezave,
      reviewThreads: { pageInfo: { hasNextPage: false }, nodes: [] } } } }),
    paginate: fn => fn(),
    rest: {
      checks: { listForRef: () => [], create: p => ({ data: { ...p, app: { id: 9 } } }) },
      pulls: { get: odgovor(v.pr), listFiles: () => v.datoteke, listReviews: () => v.pregledi },
      issues: { get: odgovor(v.issue) },
      repos: { getBranch: odgovor({ protected: true, commit: { sha: "b" } }),
        compareCommitsWithBasehead: odgovor({ status: "ahead", behind_by: 0 }),
        getCollaboratorPermissionLevel: odgovor({ permission: "write" }) },
      actions: { listWorkflowRuns: odgovor({ total_count: 1, workflow_runs: [run] }),
        listJobsForWorkflowRun: () => jobs }
    }
  };
  const beri = () => preberi(github, { owner: "o", repo: "r" }, 2, ["ana"], v.ai);
  assert.equal((await beri()).stanje, "združi");
  const zdruzitve = [], napake = [];
  github.rest.pulls.list = () => [{ ...v.pr, number: 2 }];
  github.rest.pulls.merge = p => {
    zdruzitve.push(p.sha);
    return { data: { merged: true } };
  };
  const obdelava = ZDRUZI => zagon(github, { owner: "o", repo: "r" },
    { info() {}, setFailed: e => napake.push(e) }, { PREGLEDOVALCI: "ana", ZDRUZI, VRATA: "true",
      GITHUB_SHA: "b", APP_ID: "9", COPILOT_ID: "175728472", PULLFROG_ID: "226033991" });
  await obdelava("false");
  assert.deepEqual(zdruzitve, []);
  await obdelava("true");
  assert.deepEqual(zdruzitve, ["a"]);
  github.rest.repos.compareCommitsWithBasehead = odgovor({ status: "diverged", behind_by: 1 });
  await obdelava("true");
  assert.deepEqual(zdruzitve, ["a"]);
  github.rest.repos.compareCommitsWithBasehead = odgovor({ status: "ahead", behind_by: 0 });
  v.pregledi = [{ ...clovek, state: "CHANGES_REQUESTED" }];
  v.pregledi[0].body = "[popravi]\nManjka test";
  assert.equal((await beri()).stanje, "popravi");
  povezave.totalCount = 2;
  await assert.rejects(beri);
  await obdelava("true");
  assert.equal(napake.length, 1);
  assert.deepEqual(zdruzitve, ["a"]);
});

test("Ob izteku tretjega poskusa se sproži predaja tudi brez novega pregleda", async () => {
  let predaje = 0;
  const api = { preberi: () => ({ sha: "a", cas: 0 }), predaj: () => predaje++ };
  await obdelaj({ stanje: "počakaj", sha: "a" }, assert.fail, api, true, true);
  assert.equal(predaje, 1);
});

test("Ponovni pregled pred združitvijo prepreči zastarele zapise", async () => {
  const a = { stanje: "združi", sha: "a", base: "b", issue: 1 };
  const zapisi = [];
  for (const delta of [{ sha: "x" }, { base: "y" }, { stanje: "ročno" }, { issue: 2 }, {}])
    await obdelaj(a, () => ({ ...a, ...delta }), { zdruzi: sha => zapisi.push(sha) }, true, false);
  assert.deepEqual(zapisi, ["a"]);
});

test("Sočasne rezervacije, ponovitve in omejitev treh poskusov čez več zagonov", async () => {
  const refs = new Map(), komentarji = [], labels = [];
  const git = {
    getRef({ ref }) {
      if (!refs.has(ref)) throw Object.assign(Error(), { status: 404 });
      return { data: { object: { sha: refs.get(ref) } } };
    },
    getTag: ({ tag_sha }) => ({ data: tag_sha }),
    createTag: ({ tag, object }) => ({ data: { sha: { tag, object: { type: "commit", sha: object },
      tagger: { date: "2020-01-01" } } } }),
    createRef({ ref, sha }) {
      const key = ref.slice(5);
      if (refs.has(key)) throw Error("Konflikt");
      refs.set(key, sha);
    }
  };
  const issues = {
    addLabels: p => labels.push(...p.labels),
    createComment: p => komentarji.push({ body: p.body, user: { login: "github-actions[bot]" } })
  };
  const nov = () => shramba({ rest: { git, issues }, paginate: () => komentarji },
    { issue_number: 9 }, vzorec().pr, "Neuspešen CI");
  for (const sha of ["a", "b", "c"]) {
    const izidi = await Promise.allSettled(Array.from({ length: 8 }, () => poskus(nov(), sha)));
    assert.equal(izidi.filter(i => i.status === "fulfilled").length, 1);
    await poskus(nov(), sha);
  }
  await poskus(nov(), "d");
  assert.equal(refs.size, 3);
  assert.equal(komentarji.filter(k => k.body.includes("@pullfrog")).length, 3);
  assert.equal(komentarji.length, 4);
  assert.ok(labels.includes("needs-human"));
});

test("Nejasen izid zapisa porabi mesto in prepreči ponovitev", async () => {
  let zapis, klici = 0;
  const api = { preberi: i => i === 1 && zapis, rezerviraj: (_, sha) => zapis = { sha },
    sprozi() { klici++; throw Error("Prekinitev"); } };
  await assert.rejects(poskus(api, "a"));
  await poskus(api, "a");
  assert.equal(klici, 1);
});

test("Skupinski CI ima lastna SHA in ne objavlja komentarjev ali deploymenta", () => {
  const workflow = ime => readFileSync(new URL("../workflows/" + ime + ".yml", import.meta.url), "utf8");
  const ci = workflow("ci-cd");
  for (const del of ["checks_requested", "merge_group.base_sha", "merge_group.head_sha",
    "github.event_name == 'push' && github.ref == 'refs/heads/main'"]) assert.ok(ci.includes(del));
  assert.equal(ci.match(/github.event_name == 'merge_group'/g).length, 3);
  for (const ime of ["agent-security-pr-comment", "e2e-pr-comment"])
    assert.ok(workflow(ime).includes("github.event.workflow_run.event == 'pull_request'"));
});

test("Obvezno preverjanje lahko odblokira PR, združitev pa počaka na clean", () => {
  const v = vzorec();
  v.pr.mergeable_state = "blocked";
  assert.equal(odlocitev(v), "AI potrjeno");
  v.pr.mergeable = null;
  assert.equal(odlocitev(v), "počakaj");
});

test("Združitev je izključena brez namenskega preverjanja", async () => {
  await assert.rejects(zagon({ rest: {} }, {}, {}, { ZDRUZI: "true" }), /obvezno preverjanje/);
});

test("Zaupanja vredni potek izvaja samo pripeta pravila iz main", () => {
  const yaml = readFileSync(new URL("../workflows/ai-issue.yml", import.meta.url), "utf8");
  assert.match(yaml, /github.ref == 'refs\/heads\/main'/);
  assert.ok(yaml.includes("ref: $" + "{{ github.sha }}"));
  assert.match(yaml, /environment: ai-automation/);
  assert.doesNotMatch(yaml, /pull_request|workflow_dispatch|head_ref/);
});

test("Drug izdajatelj rezultata ustavi postopek", async () => {
  const github = { paginate: () => [], rest: { checks: {
    create: p => ({ data: { ...p, app: { id: 5 } } })
  } } };
  await assert.rejects(objavi(github, {}, 1, 2, "a", "združi", 3), /Nepotrjena/);
});
