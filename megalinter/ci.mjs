import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pripravi } from "./vhod.mjs";
import { preglej } from "./zagon.mjs";

// Preverjena polna slika GHCR v9.5.0.
const slika = "ghcr.io/oxsecurity/megalinter@sha256:00830d91da662d05221c1c0005f9010416030bd1da89afbcb55a9c52945ebd48";
const ime = process.argv[2];
if (ime === "slika") {
  console.log(slika);
} else {
  const mapa = join(process.env.RUNNER_TEMP, "prvihxi-megalinter");
  const seznam = join(mapa, "poti.json");
  if (ime === "izbor") {
    mkdirSync(mapa);
    const poti = pripravi(process.env.BASE_SHA, process.env.HEAD_SHA, mapa);
    writeFileSync(seznam, JSON.stringify(poti));
    appendFileSync(process.env.GITHUB_OUTPUT, "koda=" + (poti.length > 0) + "\n");
    console.log("Spremenjenih virov:", poti.length);
  } else {
    const poti = JSON.parse(readFileSync(seznam, "utf8"));
    const vir = join(mapa, ime === "REPOSITORY_TRIVY" ? "odvisnosti" : "koda");
    const izid = preglej(slika, ime, vir, poti);
    if (ime === "REPOSITORY_TRIVY") {
      for (const rezultat of izid.podatki.Results) {
        for (const v of rezultat.Vulnerabilities ?? []) {
          console.log("Trivy", v.Severity, v.VulnerabilityID, v.PkgName, v.InstalledVersion, v.FixedVersion);
        }
      }
    }
    if (!izid.uspeh) process.exitCode = 1;
  }
}
