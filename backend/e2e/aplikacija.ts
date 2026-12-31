import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { setTimeout as pocakaj } from "node:timers/promises";
import { preveriOkolje, zahtevaj } from "./baza";
import { cistoOkolje, preveriVrata } from "./izolacija.mjs";
import type { Namen as NamenPodatkov } from "./podatki";

type Namen = NamenPodatkov | "registracija";
export const IZVOR = "http://127.0.0.1:3100";

// Poverilnice ostanejo v pomnilniku starša. Bodoči delavec dobi le zahtevani račun
// prek namenskega kanala IPC, brez argumentov ukazne vrstice ali okolja strežnika.
export class TestniRacuni {
  #racuni = new Map<Namen, { email: string; geslo: string }>();

  dodaj(namen: Namen, email: string) {
    zahtevaj(!this.#racuni.has(namen) && email.endsWith("@example.test"), "RACUN");
    const geslo = randomBytes(24).toString("hex");
    this.#racuni.set(namen, { email, geslo });
    return geslo;
  }

  posreduj(namen: Namen, delavec: { connected: boolean; send: (podatki: object) => void }) {
    const racun = this.#racuni.get(namen);
    zahtevaj(racun && delavec.connected, "NI_RACUNA_ALI_IPC");
    delavec.send({ namen, ...racun });
  }

  async preveriPrijavi(predZapisom: () => Promise<void>, zahteva = fetch, igralecId?: string) {
    for (const namen of ["mostvo", "urednik"] as const) {
      const racun = this.#racuni.get(namen);
      zahtevaj(racun, "RACUN");
      const vloga = namen === "mostvo" ? "menedzer" : "urednik";
      await preveriPrijavo(racun, vloga, predZapisom, zahteva, igralecId);
    }
  }

  zapri() {
    this.#racuni.clear();
  }
}

async function preveriPrijavo(racun: { email: string; geslo: string }, vloga: "menedzer" | "urednik",
  predZapisom: () => Promise<void>, zahteva: typeof fetch, igralecId?: string) {
  const api = "/api/v1/urednik/nogometasi?q=Brezar";
  const seja = "/api/auth/get-session";
  let piskotek = "";
  let korak = "PRIJAVA";
  const sporocilo = () => new Error(vloga.toUpperCase() + "_" + korak);

  async function poslji(pot: string, telo?: object) {
    const glave = new Headers({ Origin: IZVOR });
    if (piskotek) glave.set("Cookie", piskotek);
    if (telo) {
      await predZapisom();
      glave.set("Content-Type", "application/json");
    }
    return zahteva(IZVOR + pot, {
      method: telo ? "POST" : "GET", headers: glave, redirect: "manual",
      body: telo ? JSON.stringify(telo) : undefined, signal: AbortSignal.timeout(10000),
    });
  }

  async function stran(pot: string, naslov: string) {
    const odziv = await poslji(pot);
    zahtevaj(odziv.status === 200 && odziv.headers.get("content-type")?.includes("text/html") &&
      (await odziv.text()).includes(">" + naslov + "</h1>"), "STRAN");
  }

  try {
    const prijava = await poslji("/api/auth/sign-in/email", { email: racun.email, password: racun.geslo });
    const pari = prijava.headers.getSetCookie().map(v => v.split(";", 1)[0])
      .filter(v => /^(?:__Secure-)?better-auth\.session_token=.+$/.test(v));
    await prijava.body?.cancel();
    zahtevaj(prijava.status === 200 && pari.length === 1, "PRIJAVA");
    piskotek = pari[0];
    try {
      korak = "SEJA";
      const odziv = await poslji(seja);
      const podatki = await odziv.json();
      zahtevaj(odziv.status === 200 && podatki?.user?.email === racun.email &&
        podatki.user.vloga === vloga && podatki.user.jeBlokiran === false &&
        podatki.user.id && podatki.session?.userId === podatki.user.id &&
        Date.parse(podatki.session.expiresAt) > Date.now(), "SEJA");

      korak = "DOSTOP";
      if (vloga === "menedzer") await stran("/mostvo", "Sestavi moštvo");
      await stran("/urednik/nogometasi", vloga === "urednik" ? "Statusi nogometašev" : "Ni dostopa");
      const seznam = await poslji(api);
      const rezultat = await seznam.json();
      if (vloga === "menedzer") {
        zahtevaj(seznam.status === 403 && rezultat.koda === "NI_DOSTOPA", "PREPOVED");
      } else {
        zahtevaj(seznam.status === 200 && Array.isArray(rezultat.items) &&
          rezultat.items.some((i: { priimek: string; id: string }) => i.priimek === "Brezar" && (!igralecId || i.id === igralecId)), "UREDNIŠKI_API");
      }
    } finally {
      const prejsnjiKorak = korak;
      korak = "ODJAVA";
      const odjava = await poslji("/api/auth/sign-out", {});
      zahtevaj(odjava.status === 200 && (await odjava.json()).success === true, "ODJAVA");
      // Namenoma pošljemo prvotni piškotek tudi po odjavi.
      korak = "PREKLIC";
      const stara = await poslji(seja);
      zahtevaj(stara.status === 200 && await stara.json() === null, "PREKLIC");
      const zavrnitev = await poslji(api);
      zahtevaj(zavrnitev.status === 401 && (await zavrnitev.json()).koda === "NEVELJAVNA_SEJA", "PREKLIC");
      korak = prejsnjiKorak;
    }
  } catch {
    // Izjema odjemalca lahko vsebuje glave ali telo zahteve.
    throw sporocilo();
  } finally {
    piskotek = "";
  }
}

type CiljAplikacije = {
  sistem: string; naslov: string; klub: string; dokaz: string;
};

export function strezniskoOkolje(okolje: NodeJS.ProcessEnv, cilj: CiljAplikacije, skrivnost: string) {
  const povezava = preveriOkolje(okolje);
  zahtevaj(/^[a-f0-9]{64}$/.test(skrivnost) && /^[a-f0-9]{32}$/.test(cilj.dokaz), "NASTAVITVE");
  return {
    ...cistoOkolje(okolje), NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1",
    HOSTNAME: "127.0.0.1", PORT: "3100", DATABASE_URL: povezava,
    BETTER_AUTH_URL: IZVOR, BETTER_AUTH_SECRET: skrivnost, BETTER_AUTH_TELEMETRY: "0",
    E2E_SISTEM: cilj.sistem, E2E_NASLOV: cilj.naslov, E2E_KLUB: cilj.klub, E2E_DOKAZ: cilj.dokaz,
  };
}

export async function pocakajNaPrijavo(dokaz: string | null, deluje: () => boolean,
  omejitev = 60_000, zahteva = fetch) {
  const konec = performance.now() + omejitev;
  let premor = 40;
  while (performance.now() < konec) {
    zahtevaj(deluje(), "STREZNIK_USTAVLJEN");
    const preostanek = Math.max(1, Math.ceil(konec - performance.now()));
    let odgovor: Response | undefined;
    let html = "";
    try {
      odgovor = await zahteva(IZVOR + "/prijava", {
        redirect: "manual", headers: { "x-prvihxi-preverjanje": "1" },
        signal: AbortSignal.timeout(Math.min(preostanek, 5000)),
      });
      html = await odgovor.text();
    } catch {
      odgovor = undefined;
    }
    if (odgovor) {
      zahtevaj(odgovor.status === 200 && odgovor.headers.get("content-type")?.includes("text/html"), "HTTP_PRIJAVA");
      zahtevaj(html.includes('name="email"') && html.includes('name="geslo"') &&
        (dokaz === null || html.includes('data-e2e="' + dokaz + '"')), "NI_DOKAZA");
      zahtevaj(deluje() && performance.now() <= konec, "STREZNIK_USTAVLJEN");
      return;
    }
    await pocakaj(Math.max(0, Math.min(premor, konec - performance.now())));
    premor = Math.min(1000, premor * 2);
  }
  throw new Error("CAS_PRIJAVE");
}

export async function preveriAplikacijo(okolje: NodeJS.ProcessEnv, skrivnost: string,
  racuni: TestniRacuni, preveriBazo: () => Promise<Omit<CiljAplikacije, "dokaz">>, testi?: () => Promise<void>, igralecId?: string) {
  const koren = process.cwd();
  const dokaz = randomBytes(16).toString("hex");
  const cilj = await preveriBazo();
  const env = strezniskoOkolje(okolje, { ...cilj, dokaz }, skrivnost);
  await preveriVrata(3100);
  const standalone = Boolean(okolje.E2E_STORITEV);
  const frontend = standalone ? join(koren, "runtime/frontend") : join(koren, "frontend");
  const otrok = spawn(process.execPath, standalone ? [join(frontend, "server.js")] : [join(koren, "node_modules/next/dist/bin/next"),
    "start", "--hostname", env.HOSTNAME, "--port", env.PORT], {
    cwd: frontend, env, stdio: "ignore", windowsHide: true,
  });
  let ustavljen = false;
  const konec = new Promise<void>(koncano => {
    const koncaj = () => { ustavljen = true; koncano(); };
    otrok.once("error", koncaj);
    otrok.once("exit", koncaj);
  });
  try {
    await pocakajNaPrijavo(standalone ? null : dokaz, () => !ustavljen);
    if (!standalone) console.log("Prijava na " + IZVOR + "/prijava je pripravljena. Izvor, baza in klub zagona so potrjeni.");
    const preveri = async () => {
      await preveriBazo();
      zahtevaj(!ustavljen, "STREZNIK_USTAVLJEN");
    };
    if (testi) {
      await preveri();
      await testi();
      zahtevaj(!ustavljen, "STREZNIK_USTAVLJEN");
    } else {
      await racuni.preveriPrijavi(preveri, fetch, igralecId);
      console.log("Prijavi in vlogi potrjeni. Uredniški dostop menedžerju zavrnjen. Obe seji po odjavi neveljavni.");
    }
  } finally {
    if (!ustavljen) {
      otrok.kill();
      const meja = setTimeout(() => { if (!ustavljen) otrok.kill("SIGKILL"); }, 5000);
      await konec;
      clearTimeout(meja);
    }
  }
}
