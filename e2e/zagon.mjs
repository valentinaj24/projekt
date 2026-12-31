import console from "node:console";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { cistoOkolje, kopirajAplikacijo, kopirajOdvisnosti, kopirajProjekt, preveriVrata, zacasno } from "../backend/e2e/izolacija.mjs";

const nacin = process.argv[2] ?? "preveri";
const ci = nacin === "ci";
const testi = ["testi", "obratno", "ci"].includes(nacin);
if (ci && (process.env.GITHUB_ACTIONS !== "true" || process.env.GITHUB_EVENT_NAME !== "pull_request" ||
    process.env.GITHUB_BASE_REF !== "main" || process.env.GITHUB_JOB !== "e2e" ||
    process.platform !== "linux" || !/^[a-f0-9]{64}$/.test(process.env.E2E_STORITEV ?? "") ||
    !process.env.RUNNER_TEMP)) throw new Error("CI");
if ((!testi && !["generiraj", "preveri", "migracije", "podatki", "gradnja", "aplikacija"].includes(nacin)) || process.argv.length > 3)
  throw new Error("Uporabi pnpm e2e z možnostjo generiraj, preveri, migracije, podatki, gradnja, aplikacija, testi ali obratno.");

const koren = realpathSync.native(process.cwd());
let faza = "Preverjanje vrat 127.0.0.1:55432";
try {
  const aplikacija = testi || ["aplikacija", "gradnja"].includes(nacin);
  if (aplikacija && nacin !== "gradnja") {
    faza = "Preverjanje vrat 127.0.0.1:3100";
    await preveriVrata(3100);
    faza = "Preverjanje vrat 127.0.0.1:55432";
  }
  if (!ci && nacin !== "generiraj" && nacin !== "gradnja") await preveriVrata();
  faza = "Izolacija";
  await zacasno(koren, cwd => {
    const backend = aplikacija ? join(cwd, "backend") : cwd;
    kopirajProjekt(koren, backend, aplikacija || nacin === "podatki");
    if (aplikacija) kopirajAplikacijo(koren, cwd);
    kopirajOdvisnosti(koren, cwd, aplikacija || nacin === "podatki", aplikacija && !ci);
    const okolje = { ...cistoOkolje(process.env), TMP: cwd, TEMP: cwd, TMPDIR: cwd };
    function zazeni(args, env) {
      const izid = spawnSync(process.execPath, args, { cwd, env, stdio: "inherit" });
      if (izid.status !== 0) throw new Error("PODPROCES");
    }
    faza = "Generiranje začasnega odjemalca";
    zazeni([join(cwd, "node_modules/prisma/build/index.js"), "generate",
      "--config", join(backend, "e2e/prisma.config.ts")], { ...okolje, E2E_GENERATE: "1" });
    if (nacin === "generiraj") return;
    if (ci) {
      faza = "Pregled standalone artefakta";
      const arhiv = spawnSync("python3", ["-I", join(koren, "e2e/arhiv.py"), join(koren, "artifact/prvihxi-build.tar.gz")],
        { cwd, env: okolje, stdio: "inherit" });
      if (arhiv.status !== 0) throw new Error("ARHIV");
      okolje.E2E_STORITEV = process.env.E2E_STORITEV;
      okolje.E2E_KORAKI = join(process.env.RUNNER_TEMP, "koraki-e2e");
    } else if (aplikacija) {
      faza = "Izolirana gradnja Next.js";
      const izid = spawnSync(process.execPath, [join(cwd, "node_modules/next/dist/bin/next"), "build", "--webpack"], {
        cwd: join(cwd, "frontend"), env: { ...okolje, NEXT_TELEMETRY_DISABLED: "1",
          NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:3100",
          BETTER_AUTH_SECRET: randomBytes(32).toString("hex"), BETTER_AUTH_TELEMETRY: "0",
          DATABASE_URL: "postgresql://127.0.0.1:1/brez_povezave" },
        stdio: "inherit", timeout: 300000,
      });
      if (izid.status !== 0) throw new Error("GRADNJA");
      if (nacin === "gradnja") return;
    }
    faza = testi ? "Izvedba E2E" : "Preverjanje PostgreSQL";
    zazeni([join(cwd, "node_modules/tsx/dist/cli.mjs"), join(backend, "e2e/zagon.ts"), nacin, ...(testi ? [koren] : [])], okolje);
  });
} catch (napaka) {
  console.error(faza, napaka.code ?? (/^[A-Z_]+$/.test(napaka.message) ? napaka.message : "NAPAKA"));
  process.exitCode = 1;
}
