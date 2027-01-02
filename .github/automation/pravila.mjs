export const PREVERJANJA = ["build", "lint", "test", "e2e", "megalinter"];

export function uspesenCI(run, jobs, sha) {
  return run?.event === "pull_request" && run.head_sha === sha &&
    run.status === "completed" && run.conclusion === "success" &&
    PREVERJANJA.every(name => {
      const izbor = jobs.filter(job => job.name === name);
      return izbor.length === 1 && izbor[0].head_sha === sha &&
        izbor[0].conclusion === "success" && izbor[0].status === "completed";
    });
}

// Nepoznane poti, vključno z novo konfiguracijo, vedno zahtevajo ročni postopek.
function dovoljena(pot) {
  return /^(frontend\/src\/(app\/globals\.css|components\/(Gumb|Igrisce|Odstevanje|Polje)\.tsx)|docs\/wireframes\/[\w-]+\.png)$/.test(pot);
}

export const COPILOT = "Copilot";

export function odlocitev({ pr, issue, datoteke, pregledi, zaupni, niti, ci, main, ai }) {
  const oznake = issue.labels.map(l => l.name);
  const velikost = oznake.filter(l => l.startsWith("size:"));
  const prOznake = pr.labels.map(l => l.name);
  if (issue.state !== "open" || issue.pull_request || !["Bug", "Task", "Feature"].includes(issue.type?.name) ||
      velikost.length !== 1 || !["size:small", "size:large"].includes(velikost[0]) ||
      prOznake.some(l => l.startsWith("size:") && l !== velikost[0]) ||
      pr.state !== "open" || pr.draft !== false || pr.base.ref !== "main" ||
      pr.base.sha !== main || pr.head.repo?.id !== pr.base.repo.id ||
      !datoteke.length || pr.changed_files !== datoteke.length || pr.auto_merge !== null) return "počakaj";

  const majhen = issue.type.name !== "Feature" && velikost[0] === "size:small" &&
    ![...oznake, ...prOznake].includes("needs-human") &&
    /^(feature|fix|bugfix|task)\/[\w./-]+$/.test(pr.head.ref) &&
    datoteke.every(f => dovoljena(f.filename) && !f.previous_filename &&
      ["modified", "added"].includes(f.status));

  const zadnji = new Map();
  let copilot;
  for (const p of pregledi) {
    if (p.user.login === COPILOT && p.commit_id === pr.head.sha) copilot = p;
    if (p.state === "PENDING") return "počakaj";
    if (p.state !== "COMMENTED") zadnji.set(p.user.login, p);
    if (majhen && p.state === "COMMENTED" && p.commit_id === pr.head.sha &&
        p.user.login !== COPILOT && p.body?.trim()) return "počakaj";
  }
  const veljavni = [...zadnji.values()].filter(p =>
    p.commit_id === pr.head.sha && p.user.type === "User" &&
    p.user.login !== pr.user.login && zaupni.includes(p.user.login));
  if (majhen && veljavni.some(p => p.state === "CHANGES_REQUESTED" &&
      /^\[popravi\]\r?\n\s*\S/.test(p.body))) return "popravi";
  if ([...zadnji.values()].some(p => p.state === "CHANGES_REQUESTED") ||
      !niti.every(n => n.isResolved === true) || ci !== true) return "počakaj";

  // Obvezni Check Run lahko sam povzroča stanje blocked do objave odločitve.
  if (!majhen) return veljavni.some(p => p.state === "APPROVED")
    ? "potrjeno ročno" : "ročno";

  if (!Number.isSafeInteger(ai?.copilot) || ai.copilot <= 0 ||
      !Number.isSafeInteger(ai.pullfrog) || ai.pullfrog <= 0 || ai.copilot === ai.pullfrog ||
      pr.user.type !== "Bot" || pr.user.login !== "pullfrog[bot]" || pr.user.id !== ai.pullfrog ||
      copilot?.user.type !== "Bot" || copilot.user.id !== ai.copilot ||
      copilot.state !== "APPROVED" || !copilot.submitted_at || !copilot.id)
    return "počakaj";
  if (pr.mergeable !== true) return "počakaj";
  if (pr.mergeable_state === "blocked") return "AI potrjeno";
  return pr.mergeable_state === "clean" ? "združi" : "počakaj";
}

export async function poskus(api, sha, zdaj = Date.now()) {
  const zapisi = [];
  for (let i = 1; i <= 3; i++) {
    const zapis = await api.preberi(i);
    if (!zapis) break;
    zapisi.push(zapis);
  }
  const zadnji = zapisi.at(-1);
  if (zapisi.length === 3) {
    if (zadnji.sha !== sha || zdaj - zadnji.cas >= 3600000) await api.predaj();
    return;
  }
  if (zapisi.some(z => z.sha === sha)) return;
  const st = zapisi.length + 1;
  // Ob konfliktu ali nedoločenem izidu ne poskušaj rezervirati naslednjega mesta.
  await api.rezerviraj(st, sha);
  await api.sprozi(st, sha);
}
