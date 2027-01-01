import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Izvajamo samo fiksni skripti pregledanega workflowa nad izmišljenim API.
const yaml = readFileSync(".github/workflows/agent-security-pr-comment.yml","utf8");
const skripti = yaml.replaceAll("\r\n","\n").split("          script: |\n").slice(1)
  .map(del => del.split(/\n(?= {2}\w+:)/)[0]);
const oznaka = "<!-- prvihxi-agent-security -->";

function primer() {
  const run = {id: 14, run_number: 7, run_attempt: 2, workflow_id: 6, status:"completed",
    event:"pull_request", repository:{id:1}, head_repository:{id:2,owner:{login:"fork"}},
    head_branch:"sprememba", head_sha:"a".repeat(40), pull_requests:[]};
  const pr = {number:3,state:"open",base:{repo:{id:1},ref:"main"},
    head:{repo:{id:2},ref:run.head_branch,sha:run.head_sha}};
  const job = {name:"agent-security",conclusion:"success",steps:
    ["Priprava","Codex","Skills","MCP","agnix","Skupni izid"].map(name => ({name,conclusion:"success"}))};
  const zapisi = [], komentarji = [], kandidati = [pr], zagoni = [{...run}];
  const workflow = {id:6,path:".github/workflows/agent-security.yml"};
  const api = {
    actions:{getWorkflow:()=>({data:workflow}), listWorkflowRuns:zagoni, getWorkflowRun:()=>({data:zagoni[0]})},
    pulls:{get:()=>({data:pr}),list:kandidati},
    issues:{listComments:komentarji,createComment:x=>zapisi.push(x),updateComment:x=>zapisi.push(x)}
  };
  const github = {rest:api,paginate:(klic, param)=>{
    if(typeof klic !== "string") return klic;
    assert.equal(param.attempt_number,run.run_attempt);
    return [job];
  }};
  const context = {repo:{owner:"projekt",repo:"test"},payload:{workflow_run:run,repository:{id:1}}};
  async function izvedi() {
    let PR = "";
    for (const koda of skripti) {
      PR = await new Function("context","github","process","return (async()=>{\n"+koda+"\n})()")(
        context,github,{env:{PR}});
      if (!PR) break;
    }
    return zapisi;
  }
  return {run,pr,job,komentarji,kandidati,zagoni,workflow,izvedi};
}

test("fork dobi izid kršitve brez izpisa podatkov iz PR", async () => {
  const p = primer();
  p.job.steps[2].conclusion = p.job.conclusion = "failure";
  p.job.steps.push({name:"@vsiljen",conclusion:"success"});
  const [zapis] = await p.izvedi();
  assert.equal(zapis.issue_number,3);
  assert.match(zapis.body,/Skills \| ❌/);
  assert.match(zapis.body,/MCP \| ✅/);
  assert.match(zapis.body,/runs\/14\/attempts\/2/);
  assert.ok(!zapis.body.includes("@vsiljen"));
});

test("ponovni uspeh posodobi samo komentar bota", async () => {
  const p = primer();
  p.run.head_repository.id = p.pr.head.repo.id = 1;
  p.run.pull_requests = [{number:3}];
  p.komentarji.push({id:1,user:{type:"User",login:"fork"},body:oznaka},
    {id:2,user:{type:"Bot",login:"github-actions[bot]"},body:oznaka+" ❌"});
  const zapisi = await p.izvedi();
  assert.equal(zapisi.length,1);
  assert.equal(zapisi[0].comment_id,2);
  assert.ok(!zapisi[0].body.includes("❌"));
});

test("neuspešna priprava ne prikazuje lažnega uspeha", async () => {
  const p = primer();
  p.job.conclusion = p.job.steps[0].conclusion = "failure";
  for(const s of p.job.steps.slice(1)) s.conclusion="skipped";
  const [zapis] = await p.izvedi();
  assert.equal(zapis.body.match(/Neizvedeno/g).length,4);
});

for(const [ime,spremeni] of Object.entries({
  SHA:p=>p.pr.head.sha="b".repeat(40),
  fork:p=>p.pr.head.repo.id++,
  veja:p=>p.pr.base.ref="druga",
  zaprt:p=>p.pr.state="closed",
  dvoumnost:p=>p.kandidati.push({...p.pr,number:4}),
  workflow:p=>p.workflow.id++,
  poskus:p=>p.zagoni[0].run_attempt++,
  zagon:p=>p.zagoni.push({...p.run,id:15,run_number:8}),
  cilj:p=>p.run.repository.id++,
  dogodek:p=>p.run.event="push"
})) test("zavrnitev objave – "+ime,async()=>{
  const p=primer();
  spremeni(p);
  assert.deepEqual(await p.izvedi(),[]);
});
