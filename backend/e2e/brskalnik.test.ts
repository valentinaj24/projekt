import { EventEmitter } from "node:events";
import { createConnection } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { TestniRacuni } from "./aplikacija";
import { zazeniTest } from "./brskalnik";

const proces = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ spawn: proces }));

function preberi(env: NodeJS.ProcessEnv, namen: string, kljuc = env.E2E_KLJUC) {
  return new Promise<string>((uspeh, napaka) => {
    const tok = createConnection(env.E2E_KANAL!);
    let odgovor = "";
    tok.once("connect", () => tok.write(kljuc + ":" + namen + "\n"));
    tok.on("data", del => { odgovor += del; });
    tok.once("error", napaka);
    tok.once("end", () => uspeh(odgovor));
  });
}

function nadomestiDelavca(izvedi: (env: NodeJS.ProcessEnv) => Promise<number>) {
  proces.mockImplementationOnce((_node, _ukaz, { env }) => {
    const otrok = new EventEmitter();
    izvedi(env).then(koda => otrok.emit("exit", koda), () => otrok.emit("error", new Error("DELAVEC")));
    return otrok;
  });
}

describe("Lokalni kanal izoliranega delavca Playwright", () => {
  it("posreduje račun in mesto brez povezave baze ali gesla v okolju", async () => {
    const racuni = new TestniRacuni();
    const geslo = racuni.dodaj("prestop", "prestop@example.test");
    nadomestiDelavca(async env => {
      if (env.DATABASE_URL || env.E2E_DATABASE_URL || env.BETTER_AUTH_SECRET || JSON.stringify(env).includes(geslo))
        return 1;
      const racun = JSON.parse(await preberi(env, "prestop"));
      return racun.geslo === geslo && racun.email === "prestop@example.test" && await preberi(env, "mesto") === "3" ? 0 : 1;
    });
    expect(await zazeniTest(".", "04", racuni, async () => 3)).toBe(true);
  });

  it("zavrne napačen ključ in tuj namen ter ohrani neuspeh delavca", async () => {
    const racuni = new TestniRacuni();
    racuni.dodaj("urednik", "urednik@example.test");
    const mesto = vi.fn(async () => 3);
    nadomestiDelavca(async env => {
      const tuj = await preberi(env, "urednik");
      const napacen = await preberi(env, "mesto", "neveljavno");
      return tuj || napacen ? 0 : 1;
    });
    expect(await zazeniTest(".", "04", racuni, mesto)).toBe(false);
    expect(mesto).not.toHaveBeenCalled();
  });
});
