import { odlocitev, poskus, uspesenCI, PREVERJANJA, COPILOT } from "./pravila.mjs";

const poizvedba = `query($owner:String!, $repo:String!, $number:Int!) {
  repository(owner:$owner,name:$repo) {
    pullRequest(number:$number) {
      headRefOid
      closingIssuesReferences(first:2) { totalCount nodes { number repository { nameWithOwner } } }
      reviewThreads(first:100) { pageInfo { hasNextPage } nodes { isResolved } }
    }
  }
}`;

export function shramba(github, cilj, pr, razlog, bot = "github-actions[bot]") {
  const repo = { owner: cilj.owner, repo: cilj.repo };
  const { git, issues } = github.rest;
  const ime = i => `prvihxi-ai/${cilj.issue_number}/${i}`;
  return {
    async preberi(i) {
      let ref;
      try {
        ref = (await git.getRef({ ...repo, ref: "tags/" + ime(i) })).data;
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
      const { data } = await git.getTag({ ...repo, tag_sha: ref.object.sha });
      const cas = Date.parse(data.tagger.date);
      if (!Number.isFinite(cas) || data.object.type !== "commit" || data.tag !== ime(i))
        throw Error("Neveljavna rezervacija");
      return { sha: data.object.sha, cas };
    },
    async rezerviraj(i, sha) {
      const tag = ime(i);
      const { data } = await git.createTag({ ...repo, tag, message: tag, object: sha, type: "commit" });
      await git.createRef({ ...repo, ref: "refs/tags/" + tag, sha: data.sha });
    },
    async sprozi(i, sha) {
      await issues.createComment({ ...cilj, body:
        `@pullfrog Popravi zahteve iz neodvisnega pregleda [popravi] za ${sha} v tem PR-ju. ` +
        `Poskus ${i}/3. Če se je SHA spremenil, ustavi delo. Ne odobri in ne združi PR-ja.` });
    },
    async predaj() {
      if (!pr.labels.some(l => l.name === "needs-human"))
        await issues.addLabels({ ...cilj, labels: ["needs-human"] });
      const oznaka = "<!-- prvihxi-ai-limit -->";
      const komentarji = await github.paginate(issues.listComments, { ...cilj, per_page: 100 });
      if (!komentarji.some(k => k.user.login === bot && k.body.startsWith(oznaka)))
        await issues.createComment({ ...cilj, body:
          `${oznaka}\nIzčrpani so trije poskusi. Samodejni popravki so ustavljeni. ` +
          `Za ${pr.head.sha} manjka dokaz uspeha. ${razlog}\n` +
          `[Pregledi in razprave](${pr.html_url}/files) · [Preverjanja](${pr.html_url}/checks)` });
    }
  };
}

export async function preberi(github, repo, number, zaupni, ai) {
  const { pulls, issues, actions, repos } = github.rest;
  const cilj = { ...repo, pull_number: number };
  const { data: pr } = await pulls.get(cilj);
  const sha = pr.head.sha;
  const podatki = (await github.graphql(poizvedba, { ...repo, number })).repository.pullRequest;
  const povezave = podatki.closingIssuesReferences;
  const niti = podatki.reviewThreads;
  const povezava = povezave.nodes[0];
  if (podatki.headRefOid !== sha || povezave.totalCount !== 1 ||
      povezava.repository.nameWithOwner !== repo.owner + "/" + repo.repo ||
      niti.pageInfo.hasNextPage) throw Error("Nepopolni podatki");
  const { data: issue } = await issues.get({ ...repo, issue_number: povezava.number });
  const datoteke = await github.paginate(pulls.listFiles, { ...cilj, per_page: 100 });
  const pregledi = await github.paginate(pulls.listReviews, { ...cilj, per_page: 100 });
  const { data: main } = await repos.getBranch({ ...repo, branch: "main" });
  if (!main.protected) throw Error("Manjka zaščita veje");
  const { data: primerjava } = await repos.compareCommitsWithBasehead({
    ...repo, basehead: main.commit.sha + "..." + sha, per_page: 1
  });
  const { data } = await actions.listWorkflowRuns({
    ...repo, workflow_id: "ci-cd.yml", head_sha: sha, event: "pull_request", per_page: 100
  });
  if (data.total_count !== data.workflow_runs.length) throw Error("Nepopoln seznam CI");
  const run = data.workflow_runs.filter(r => r.pull_requests.some(p =>
    p.number === number && p.head.sha === sha && p.base.sha === main.commit.sha))
    .sort((a,b) => b.id - a.id)[0];
  const jobs = run ? await github.paginate(actions.listJobsForWorkflowRun,
    { ...repo, run_id: run.id, filter: "latest", per_page: 100 }) : [];
  const ci = uspesenCI(run, jobs, sha);
  const dovoljeni = [];
  for (const username of new Set(pregledi.map(p => p.user.login).filter(u => zaupni.includes(u)))) {
    const dostop = await repos.getCollaboratorPermissionLevel({ ...repo, username });
    if (["admin", "write"].includes(dostop.data.permission)) dovoljeni.push(username);
  }
  const stanje = primerjava.behind_by !== 0 || primerjava.status !== "ahead" ? "počakaj" :
    odlocitev({ ai, pr, issue, datoteke, pregledi, zaupni: dovoljeni,
    niti: niti.nodes, ci, main: main.commit.sha });
  const manjka = jobs.filter(j => j.conclusion !== "success" &&
    PREVERJANJA.includes(j.name)).map(j => j.name);
  const zahteve = pregledi.filter(p => p.state === "CHANGES_REQUESTED" && p.commit_id === sha)
    .map(p => `[pregled #${p.id}](${pr.html_url}#pullrequestreview-${p.id})`);
  const razlog = `Odprte niti: ${niti.nodes.filter(n => !n.isResolved).length}. ` +
    `CI: ${ci ? "uspešen" : manjka.join(", ") || "nepotrjen"}. Odločitev: ${stanje}. ` +
    zahteve.slice(-5).join(", ");
  const pregled = pregledi.findLast(p => p.user.login === COPILOT && p.commit_id === sha);
  return { stanje, sha, pregled: pregled?.id, base: main.commit.sha, issue: issue.number, razlog, pr };
}

export async function obdelaj(a, beri, api, zdruzi, popravki) {
  const tretji = popravki && await api.preberi(3);
  if (!["združi", "potrjeno ročno", "AI potrjeno"].includes(a.stanje) && tretji) {
    if (Date.now() - tretji.cas >= 3600000 ||
        (a.sha !== tretji.sha && a.stanje === "popravi")) await api.predaj();
    return;
  }
  if (!(a.stanje === "združi" && zdruzi || a.stanje === "popravi" && popravki)) return;
  const b = await beri();
  if (api.overi) await api.overi(b);
  if (["stanje", "sha", "base", "issue", "pregled"].some(k => a[k] !== b[k])) return;
  if (b.stanje === "popravi") await poskus(api, b.sha);
  else await api.zdruzi(b.sha);
}

const IME = "prvihxi/pregled";

export async function objavi(github, repo, appId, number, sha, stanje, pregled) {
  const { checks } = github.rest;
  const rezultat = await github.paginate(checks.listForRef, {
    ...repo, ref: sha, app_id: appId, check_name: IME, filter: "latest", per_page: 100
  });
  const lastni = rezultat.filter(r => r.app?.id === appId && r.name === IME);
  if (lastni.length > 1) throw Error("Dvoumno preverjanje");
  const prejsnji = lastni[0];
  const conclusion = ["združi", "AI potrjeno", "potrjeno ročno"].includes(stanje) ? "success" : "failure";
  const external_id = [number, sha, stanje, pregled ?? "-"].join("/");
  if (prejsnji?.external_id === external_id && prejsnji.conclusion === conclusion) return;
  const podatki = { ...repo, name: IME, status: "completed", conclusion, external_id,
    output: { title: "PR #" + number + " – " + stanje,
      summary: "SHA " + sha + " · Copilot review ID " + (pregled ?? "–") } };
  const { data } = prejsnji
    ? await checks.update({ ...podatki, check_run_id: prejsnji.id })
    : await checks.create({ ...podatki, head_sha: sha });
  if (data.app?.id !== appId || data.head_sha !== sha || data.conclusion !== conclusion)
    throw Error("Nepotrjena objava preverjanja");
}

export async function zagon(github, repo, core, nastavitve = process.env) {
  const { pulls } = github.rest;
  const { BOT, POPRAVKI, ZDRUZI, PREGLEDOVALCI } = nastavitve;
  const ai = { copilot: Number(nastavitve.COPILOT_ID), pullfrog: Number(nastavitve.PULLFROG_ID) };
  const appId = Number(nastavitve.APP_ID);
  const preveri = nastavitve.VRATA === "true";
  if (ZDRUZI === "true" && !preveri) throw Error("Manjka obvezno preverjanje");
  if (preveri && (!Number.isSafeInteger(appId) || appId <= 0 || !nastavitve.GITHUB_SHA))
    throw Error("Neveljavna identiteta preverjanja");
  const zaupni = (PREGLEDOVALCI || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!zaupni.length) throw Error("Manjka seznam pregledovalcev");
  const seznam = await github.paginate(pulls.list, { ...repo, state: "open", base: "main",
    sort: "created", direction: "asc", per_page: 100 });
  for (const pr of seznam) {
    const number = pr.number;
    const objava = (stanje, pregled) => objavi(github, repo, appId, number, pr.head.sha, stanje, pregled);
    if (seznam.some(drugi => drugi.number !== number && drugi.head.sha === pr.head.sha) ||
        pr.head.repo?.id !== pr.base.repo.id || pr.draft) {
      if (preveri) await objava("počakaj");
      continue;
    }
    const cilj = { ...repo, issue_number: number };
    try {
      const beri = async () => {
        const rezultat = await preberi(github, repo, number, zaupni, ai);
        if (rezultat.sha !== pr.head.sha ||
            ((preveri || POPRAVKI === "true") && rezultat.base !== nastavitve.GITHUB_SHA))
          throw Error("Spremenjena glava ali različica pravil");
        return rezultat;
      };
      const overi = async rezultat => {
        if (preveri) await objava(rezultat.stanje, rezultat.pregled);
      };
      const prvi = await beri();
      const kandidat = prvi.stanje === "združi" && ZDRUZI === "true";
      if (!kandidat) await overi(prvi);
      let zdruzen = false;
      core.info(`PR #${number} ${prvi.sha} ${prvi.razlog}`);
      await obdelaj(prvi, beri, {
        overi,
        ...shramba(github, cilj, prvi.pr, prvi.razlog, BOT),
        async zdruzi(sha) {
          const rezultat = await pulls.merge({ ...repo, pull_number: number, sha, merge_method: "squash" });
          if (!rezultat.data.merged) throw Error("Združitev zavrnjena");
          zdruzen = true;
        }
      }, ZDRUZI === "true", POPRAVKI === "true");
      // Po premiku main novi zagon uporabi pravila iz novega commita.
      if (zdruzen) return;
    } catch (e) {
      core.setFailed(`PR #${number} – avtomatizacija ustavljena (${e.status ?? "napaka preverjanja"}).`);
      if (preveri) await objava("napaka preverjanja");
      if (POPRAVKI === "true") {
        const api = shramba(github, cilj, pr, "Preverjanje stanja ni uspelo.", BOT);
        const tretji = await api.preberi(3);
        if (tretji && Date.now() - tretji.cas >= 3600000) await api.predaj();
      }
    }
  }
}
