import { existsSync, linkSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { describe, expect, it } from "vitest";
import { cistoOkolje, kopirajOdvisnosti, kopirajProjekt, preveriVrata, zacasno } from "./izolacija.mjs";

const koren = process.cwd();
const povezava = process.platform === "win32" ? "junction" : "dir";

describe("izolacija začasne delovne kopije E2E", () => {
  it("odstrani podedovane nastavitve povezave in prednalaganja", () => {
    const imena = ["DATABASE_URL", "E2E_DATABASE_URL", "PGHOST", "PGSERVICE", "PGDATABASE",
      "NODE_OPTIONS", "DOTENV_CONFIG_PATH", "BETTER_AUTH_URL", "E2E_RUN_ID", "NODE_PATH"];
    const vir = Object.fromEntries(imena.map(ime => [ime, "izmisljeno"]));
    expect(cistoOkolje(vir)).toEqual({ TZ: "UTC", CHECKPOINT_DISABLE: "1", PRISMA_GENERATE_SKIP_AUTOINSTALL: "true" });
  });

  it("kopira le dovoljeno kodo, shemo in migracije ter sprosti imenik", async () => {
    let pot = "";
    await zacasno(koren, (cilj: string) => {
      pot = cilj;
      kopirajProjekt(join(__dirname, "../.."), cilj);
      expect(readdirSync(cilj).sort()).toEqual(["e2e", "prisma"]);
      expect(readdirSync(join(cilj, "prisma")).sort()).toEqual(["migrations", "schema.prisma"]);
      expect(readdirSync(join(cilj, "e2e")).sort()).toEqual(["baza.ts", "prisma.config.ts", "zagon.ts"]);
      expect(readdirSync(join(cilj, "prisma/migrations"))).toHaveLength(7);
    });
    expect(existsSync(pot)).toBe(false);
  });

  it("za podatke doda samo pripravo, katalog in zahtevane strežniške module", async () => {
    await zacasno(koren, (cilj: string) => {
      kopirajProjekt(join(__dirname, "../.."), cilj, true);
      expect(readdirSync(join(cilj, "src")).sort()).toEqual(["auth.ts", "db.ts", "krog.ts"]);
      expect(readdirSync(join(cilj, "e2e")).sort()).toEqual([
        "baza.ts", "podatki.ts", "povrnitev.ts", "priprava.ts", "prisma.config.ts", "zagon.ts",
      ]);
      expect(readdirSync(join(cilj, "prisma")).sort()).toEqual(["migrations", "schema.prisma"]);
    });
  });

  it("zavrne preusmerjen nadrejeni imenik in po napaki ohrani zunanji cilj", async () => {
    await zacasno(koren, async (zunanji: string) => {
      const dokaz = join(zunanji, "dokaz.txt");
      writeFileSync(dokaz, "ohrani");
      let pot = "";
      await expect(zacasno(koren, (vir: string) => {
        pot = vir;
        symlinkSync(zunanji, join(vir, "backend"), povezava);
        kopirajProjekt(vir, join(vir, "kopija"));
      })).rejects.toThrow("POVEZAVA");
      expect(existsSync(pot)).toBe(false);
      expect(existsSync(dokaz)).toBe(true);
    });
  });

  it("zavrne trdo povezavo na dovoljenem mestu", async () => {
    await zacasno(koren, (vir: string) => {
      kopirajProjekt(join(__dirname, "../.."), join(vir, "backend"));
      linkSync(join(vir, "backend/e2e/baza.ts"), join(vir, "druga.ts"));
      expect(() => kopirajProjekt(vir, join(vir, "kopija"))).toThrow("TRDA_POVEZAVA");
    });
  });

  it("zavrne paket, ki kaže izven shrambe pnpm", async () => {
    await zacasno(koren, (vir: string) => {
      mkdirSync(join(vir, "node_modules/.pnpm"), { recursive: true });
      mkdirSync(join(vir, "backend/node_modules"), { recursive: true });
      mkdirSync(join(vir, "tuj"));
      symlinkSync(join(vir, "tuj"), join(vir, "backend/node_modules/prisma"), povezava);
      expect(() => kopirajOdvisnosti(vir, join(vir, "kopija"))).toThrow("ZUNAJ_KORENA");
    });
  });

  it("zavrne zasedena vrata brez povezave s poslušalcem in jih po sprostitvi sprejme", async () => {
    let povezav = 0;
    const poslusalec = createServer(vtic => { povezav++; vtic.destroy(); });
    poslusalec.listen(0, "127.0.0.1");
    await once(poslusalec, "listening");
    const naslov = poslusalec.address();
    if (!naslov || typeof naslov === "string") throw new Error("Ni vrat");
    try {
      await expect(preveriVrata(naslov.port)).rejects.toMatchObject({ code: "EADDRINUSE" });
      expect(poslusalec.listening).toBe(true);
    } finally {
      await new Promise<void>(konec => poslusalec.close(() => konec()));
    }
    expect(povezav).toBe(0);
    await preveriVrata(naslov.port);
  });
});
