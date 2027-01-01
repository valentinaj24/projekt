import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Posnemamo oba koraka github-script neposredno iz definicije, brez GitHuba ali žetona.
const yaml = readFileSync(resolve(__dirname, "../../.github/workflows/e2e-pr-comment.yml"), "utf8");
const skripti = yaml.replaceAll("\r\n", "\n").split("          script: |\n").slice(1)
  .map(del => del.split(/\n(?= {2}\w+:)/)[0]);
const oznaka = "<!-- prvihxi-e2e-results -->";

function primer() {
  const run = {
    id: 123, run_number: 10, run_attempt: 2, workflow_id: 5, event: "pull_request", status: "completed",
    repository: { id: 1 }, head_repository: { id: 2, owner: { login: "fork" } },
    head_sha: "a".repeat(40), head_branch: "test", pull_requests: [] as { number: number }[],
  };
  const pr = { number: 7, state: "open", base: { repo: { id: 1 }, ref: "main" },
    head: { repo: { id: 2 }, ref: "test", sha: run.head_sha } };
  const job = { name: "e2e", conclusion: "success", steps: [
    "Priprava E2E", "E2E-01", "E2E-02", "E2E-03", "E2E-04", "E2E-05", "Povrnitev E2E",
  ].map(name => ({ name, conclusion: "success" })) };
  const opravila = [job];
  const video = { name: "e2e-videos-123-2", id: 99, size_in_bytes: 400, expired: false };
  const objavi = vi.fn();
  const posodobi = vi.fn();
  const komentarji: { id: number; user: { login: string; type: string }; body: string }[] = [];
  const zagon = { ...run };
  const zagoni = [zagon];
  const kandidati = [pr];
  const github = {
    rest: {
      actions: { getWorkflow: () => ({ data: { id: 5, path: ".github/workflows/ci-cd.yml" } }),
        getWorkflowRun: () => ({ data: zagon }), listWorkflowRuns: zagoni, listWorkflowRunArtifacts: [video] },
      pulls: { get: () => ({ data: pr }), list: kandidati },
      issues: { listComments: komentarji, createComment: objavi, updateComment: posodobi },
    },
    paginate: (klic: unknown) => typeof klic === "string" ? opravila : klic,
  };
  const context = { repo: { owner: "test", repo: "prvihxi" }, payload: { workflow_run: run, repository: { id: 1 } } };
  const korak = (i: number, PR = "") =>
    new Function("github", "context", "process", "return (async () => {\n" + skripti[i] + "\n})()")(
      github, context, { env: { PR } });
  async function izvedi() {
    const cilj = await korak(0);
    if (cilj) await korak(1, cilj);
    return objavi.mock.calls[0]?.[0].body ?? posodobi.mock.calls[0]?.[0].body ?? "";
  }
  return { run, pr, job, opravila, video, komentarji, objavi, posodobi, kandidati, zagoni, zagon, izvedi };
}

describe("Varno komentiranje metapodatkov E2E", () => {
  it("brez povezave na dogodek najde enoličen PR iz forka in izpiše 5/5", async () => {
    const p = primer();
    const telo = await p.izvedi();
    expect(telo).toContain("5/5");
    expect(telo).not.toContain("/artifacts/");
    expect(p.objavi).toHaveBeenCalledWith(expect.objectContaining({ issue_number: 7 }));
  });

  it("pri 4/5 posodobi samo lastni komentar in poveže video pravega poskusa", async () => {
    const p = primer();
    p.run.pull_requests.push({ number: 7 });
    p.job.steps[3].conclusion = "failure";
    p.komentarji.push({ id: 3, user: { login: "drug", type: "User" }, body: oznaka },
      { id: 4, user: { login: "github-actions[bot]", type: "Bot" }, body: oznaka });
    const telo = await p.izvedi();
    expect(telo).toContain("4/5");
    expect(telo).toContain("/runs/123/artifacts/99) · hramba 90 dni");
    expect(p.posodobi).toHaveBeenCalledWith(expect.objectContaining({ comment_id: 4 }));
    expect(p.objavi).not.toHaveBeenCalled();
  });

  it("ponovni uspeh odstrani staro povezavo iz istega komentarja", async () => {
    const p = primer();
    p.komentarji.push({ id: 8, user: { login: "github-actions[bot]", type: "Bot" }, body: oznaka + " /artifacts/12" });
    const telo = await p.izvedi();
    expect(telo).toContain("5/5");
    expect(telo).not.toContain("/artifacts/");
    expect(p.posodobi).toHaveBeenCalledOnce();
    expect(p.objavi).not.toHaveBeenCalled();
  });

  it("ne objavi povezave do videa starega poskusa", async () => {
    const p = primer();
    p.job.steps[1].conclusion = "failure";
    p.video.name = "e2e-videos-123-1";
    expect(await p.izvedi()).toContain("Videoposnetek ni na voljo");
  });

  it("ločeno prikaže pet neizvedenih testov po napaki priprave", async () => {
    const p = primer();
    p.job.steps[0].conclusion = "failure";
    const telo = await p.izvedi();
    expect(telo.match(/Neizvedeno/g)).toHaveLength(5);
    expect(telo).toContain("priprava okolja");
  });

  it.each(["SHA", "PR", "veja", "fork", "več PR", "workflow", "poskus", "zagon"])("ne piše ob neskladju – %s", async razlog => {
    const p = primer();
    if (razlog === "PR") p.run.pull_requests.push({ number: 99 });
    if (razlog === "SHA") p.pr.head.sha = "b".repeat(40);
    if (razlog === "veja") p.pr.base.ref = "druga";
    if (razlog === "fork") p.pr.head.repo.id = 3;
    if (razlog === "več PR") p.kandidati.push({ ...p.pr, number: 8 });
    if (razlog === "workflow") p.run.workflow_id++;
    if (razlog === "poskus") p.zagon.run_attempt++;
    if (razlog === "zagon") p.zagoni.push({ ...p.zagon, id: 124, run_number: 11 });
    expect(await p.izvedi()).toBe("");
  });
});


describe("Ločen komentar MegaLinter", () => {
  const znak = "<!-- prvihxi-megalinter-results -->";
  function analiza() {
    const p = primer();
    p.job.name = "megalinter";
    p.job.steps = ["Priprava MegaLinter", "Izbor kode", "Brez sprememb kode",
      "TYPESCRIPT_ES", "COPYPASTE_JSCPD", "REPOSITORY_SEMGREP", "REPOSITORY_TRIVY"]
      .map((name, i) => ({ name, conclusion: i === 2 ? "skipped" : "success" }));
    return p;
  }

  it("objavi napako prvega orodja in preostale izide za fork brez E2E", async () => {
    const p = analiza();
    p.job.conclusion = p.job.steps[3].conclusion = "failure";
    const telo = await p.izvedi();
    expect(telo).toContain(znak);
    expect(telo).toContain("TYPESCRIPT_ES | ❌");
    expect(telo).toContain("REPOSITORY_TRIVY | ✅");
    expect(telo).toContain("/runs/123/attempts/2");
    expect(p.objavi).toHaveBeenCalledOnce();
  });

  it("ob ponovnem uspehu v istem repozitoriju posodobi pravi komentar", async () => {
    const p = analiza();
    p.run.head_repository.id = p.pr.head.repo.id = 1;
    p.run.pull_requests.push({ number: 7 });
    const user = { login: "github-actions[bot]", type: "Bot" };
    p.komentarji.push({ id: 1, user, body: oznaka }, { id: 2, user, body: znak + " ❌" });
    expect(await p.izvedi()).not.toContain("❌");
    expect(p.posodobi).toHaveBeenCalledWith(expect.objectContaining({ comment_id: 2 }));
    expect(p.objavi).not.toHaveBeenCalled();
  });

  it("objavi oba komentarja, če sta prisotni obe opravili", async () => {
    const p = analiza();
    p.opravila.push(primer().job);
    await p.izvedi();
    expect(p.objavi.mock.calls.map(([c]) => c.body.split("\n")[0])).toEqual([oznaka, znak]);
  });

  it("razlikuje prazen izbor od neuspešne priprave", async () => {
    const p = analiza();
    p.job.steps[2].conclusion = "success";
    for (const s of p.job.steps.slice(3, 6)) s.conclusion = "skipped";
    expect((await p.izvedi()).match(/Brez sprememb kode/g)).toHaveLength(3);
    const q = analiza();
    q.job.conclusion = q.job.steps[0].conclusion = "failure";
    for (const s of q.job.steps.slice(1)) s.conclusion = "skipped";
    expect((await q.izvedi()).match(/Neizvedeno/g)).toHaveLength(4);
  });

  it("zavrne zastarel poskus tudi za MegaLinter", async () => {
    const p = analiza();
    p.zagon.run_attempt++;
    expect(await p.izvedi()).toBe("");
  });
});
