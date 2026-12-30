import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { join } from "node:path";
import type { TestniRacuni } from "./aplikacija";
import { zahtevaj } from "./baza";
import { cistoOkolje } from "./izolacija.mjs";

const dovoljeni = {
  "01": ["registracija"], "02": ["mostvo"], "03": ["iskanje"],
  "04": ["prestop", "mesto"], "05": ["status", "urednik"],
} as const;

type Oznaka = keyof typeof dovoljeni;

export async function zazeniTest(koren: string, oznaka: Oznaka, racuni: TestniRacuni, mesto: () => Promise<number | null>) {
  const kanal = process.platform === "win32" ? "\\\\.\\pipe\\prvihxi-" + randomUUID() : join(process.cwd(), randomUUID() + ".sock");
  const kljuc = randomUUID();
  const streznik = createServer(tok => {
    tok.on("error", () => tok.destroy());
    tok.setTimeout(10000, () => tok.destroy());
    let vhod = "";
    const sprejmi = async (del: Buffer) => {
      vhod += del;
      if (vhod.length > 80) return tok.destroy();
      if (!vhod.endsWith("\n")) return;
      tok.off("data", sprejmi);
      try {
        const namen = dovoljeni[oznaka].find(ime => vhod === kljuc + ":" + ime + "\n");
        zahtevaj(namen, "KANAL");
        if (namen === "mesto") tok.end(JSON.stringify(await mesto()));
        else racuni.posreduj(namen, {
          connected: tok.writable, send: podatki => tok.end(JSON.stringify(podatki)),
        });
      } catch {
        tok.destroy();
      }
    };
    tok.on("data", sprejmi);
  });
  await new Promise<void>((uspeh, napaka) => {
    streznik.once("error", napaka);
    streznik.listen(kanal, uspeh);
  });
  try {
    const otrok = spawn(process.execPath, [join(koren, "node_modules/@playwright/test/cli.js"), "test", "--grep", "E2E-" + oznaka + " ",
      "--config", join(koren, "playwright.config.ts"), "--output", join(koren, "test-results", "E2E-" + oznaka + "-" + randomUUID())],
    { env: { ...cistoOkolje(process.env), E2E_OZNAKA: oznaka, E2E_KANAL: kanal, E2E_KLJUC: kljuc }, stdio: "inherit" });
    const koda = await new Promise<number | null>((uspeh, napaka) => {
      otrok.once("error", napaka);
      otrok.once("exit", uspeh);
    });
    return koda === 0;
  } finally {
    await new Promise<void>(konec => streznik.close(() => konec()));
  }
}
