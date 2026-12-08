import { z } from "zod";
import { ID, ODGOVOR_ISKANJA, ODGOVOR_STATUSA, STATUS } from "./sheme.js";

const API_NOGOMETASI = "/api/v1/urednik/nogometasi";
const CASOVNA_OMEJITEV_MS = 15_000;
const IMENA_SEJNIH_PISKOTKOV = new Set(["better-auth.session_token", "__Secure-better-auth.session_token"]);
const ODGOVOR_PRIJAVE = z.object({ redirect: z.literal(false), token: z.string().min(1) });

type Okolje = Readonly<Record<string, string | undefined>>;
type Nastavitve = { izvor: string; email: string; geslo: string };
type Iskanje = { query: string; limit?: number; offset?: number };
type Sprememba = { playerId: string; status: z.infer<typeof STATUS>; note?: string | null };
type Piskotek = { vrednost: string; potece: number };
type Seja = { piskotki: Map<string, Piskotek>; zadnjaPosodobitev: number };

const SPOROCILA = {
  KONFIGURACIJA: "Konfiguracija odjemalca PrvihXI ni veljavna.",
  NEVELJAVEN_VNOS: "Identifikator nogometaša ni veljaven.",
  PRIJAVA: "Prijava v PrvihXI ni uspela.",
  NEVELJAVNA_SEJA: "Seja PrvihXI ni veljavna.",
  NI_DOSTOPA: "PrvihXI je zavrnil dostop.",
  NOGOMETAS_NE_OBSTAJA: "Nogometaš ne obstaja.",
  HTTP_NAPAKA: "PrvihXI je zavrnil zahtevek.",
  PREUSMERITEV: "PrvihXI je vrnil preusmeritev.",
  NEPRICAKOVAN_ODGOVOR: "PrvihXI je vrnil nepričakovan odgovor.",
  CASOVNA_OMEJITEV: "Zahtevek do PrvihXI je presegel časovno omejitev.",
  POVEZAVA: "Zahtevka do PrvihXI ni bilo mogoče dokončati.",
} as const;

export class NapakaPrvihXI extends Error {
  constructor(readonly koda: keyof typeof SPOROCILA, readonly status?: number) {
    super(SPOROCILA[koda]);
    this.name = "NapakaPrvihXI";
  }
}

function nastavitveIzOkolja(okolje: Okolje): Nastavitve {
  const naslov = okolje.PRVIHXI_API_URL?.trim() ?? "";
  const email = okolje.PRVIHXI_EDITOR_EMAIL?.trim() ?? "";
  const geslo = okolje.PRVIHXI_EDITOR_PASSWORD ?? "";
  if (!/^https?:\/\/[^/?#\\\s]+\/?$/i.test(naslov) || !URL.canParse(naslov) ||
      !z.email().safeParse(email).success || !geslo.trim())
    throw new NapakaPrvihXI("KONFIGURACIJA");

  const url = new URL(naslov);
  const jeLokalniHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || naslov.includes("@") || (!jeLokalniHttp && url.protocol !== "https:"))
    throw new NapakaPrvihXI("KONFIGURACIJA");

  return { izvor: url.origin, email, geslo };
}

function glavaPiskotkov(seja: Seja) {
  const zdaj = Date.now();
  return Array.from(seja.piskotki)
    .filter(([, piskotek]) => piskotek.potece > zdaj)
    .map(([ime, piskotek]) => `${ime}=${piskotek.vrednost}`)
    .join("; ");
}

function posodobiPiskotke(seja: Seja, glave: string[], izvor: URL) {
  for (const glava of glave) {
    const [par, ...atributi] = glava.split(";");
    const locilo = par.indexOf("=");
    if (locilo < 0)
      continue;

    const ime = par.slice(0, locilo).trim();
    const vrednost = par.slice(locilo + 1).trim();
    if (!IMENA_SEJNIH_PISKOTKOV.has(ime) || !/^[!-~]*$/.test(vrednost) || /[,;"\\]/.test(vrednost))
      continue;

    const lastnosti = new Map(atributi.map((atribut) => {
      const [kljuc, ...deli] = atribut.trim().split("=");
      return [kljuc.toLowerCase(), deli.join("=").trim()];
    }));
    const domena = lastnosti.get("domain")?.toLowerCase().replace(/^\./, "");
    const varen = lastnosti.has("secure");
    if (lastnosti.get("path") !== "/" || (domena !== undefined && domena !== izvor.hostname) ||
        (varen && izvor.protocol !== "https:") || (ime.startsWith("__Secure-") && !varen))
      continue;

    const najvecjaStarost = lastnosti.get("max-age");
    const potece = najvecjaStarost !== undefined && /^-?\d+$/.test(najvecjaStarost)
      ? Date.now() + Number(najvecjaStarost) * 1000
      : Date.parse(lastnosti.get("expires") ?? "");
    if (!vrednost || potece <= Date.now()) {
      seja.piskotki.delete(ime);
    } else {
      seja.piskotki.set(ime, { vrednost, potece: Number.isNaN(potece) ? Infinity : potece });
    }
  }
}

function preberiOdgovor<T>(shema: z.ZodType<T>, vrednost: unknown): T {
  const rezultat = shema.safeParse(vrednost);
  if (!rezultat.success)
    throw new NapakaPrvihXI("NEPRICAKOVAN_ODGOVOR");
  return rezultat.data;
}

function potStatusa(id: string) {
  if (!ID.safeParse(id).success)
    throw new NapakaPrvihXI("NEVELJAVEN_VNOS");
  return `${API_NOGOMETASI}/${id}/status`;
}

export class OdjemalecPrvihXI {
  readonly #izvor: URL;
  readonly #nastavitve: Nastavitve;
  #seja?: Seja;
  #prijava?: Promise<Seja>;
  #stevilkaZahtevka = 0;

  constructor(
    okolje: Okolje = (globalThis as typeof globalThis & { process: { env: Okolje } }).process.env,
    private readonly poslji: typeof fetch = globalThis.fetch,
    private readonly casovnaOmejitevMs = CASOVNA_OMEJITEV_MS,
  ) {
    this.#nastavitve = nastavitveIzOkolja(okolje);
    this.#izvor = new URL(this.#nastavitve.izvor);
  }

  async poisciNogometase({ query, limit, offset }: Iskanje) {
    const parametri = new URLSearchParams({ q: query });
    if (limit !== undefined) parametri.set("limit", String(limit));
    if (offset !== undefined) parametri.set("offset", String(offset));
    return preberiOdgovor(ODGOVOR_ISKANJA, await this.#podatki(`${API_NOGOMETASI}?${parametri}`));
  }

  async preberiStatus(playerId: string) {
    return preberiOdgovor(ODGOVOR_STATUSA, await this.#podatki(potStatusa(playerId)));
  }

  async spremeniStatus({ playerId, status, note }: Sprememba) {
    return preberiOdgovor(ODGOVOR_STATUSA, await this.#podatki(potStatusa(playerId), {
      method: "PUT",
      body: JSON.stringify({ status, opombaStatusa: note }),
    }));
  }

  async #zahteva(pot: string, zahteva: RequestInit, piskotki = "") {
    const url = new URL(pot, this.#izvor);
    if (url.origin !== this.#izvor.origin)
      throw new NapakaPrvihXI("KONFIGURACIJA");

    const headers = new Headers({ Accept: "application/json", Origin: this.#izvor.origin });
    if (zahteva.body !== undefined) headers.set("Content-Type", "application/json");
    if (piskotki) headers.set("Cookie", piskotki);
    const signal = AbortSignal.timeout(this.casovnaOmejitevMs);
    try {
      const odziv = await this.poslji(url, { ...zahteva, headers, signal, redirect: "manual", cache: "no-store" });
      signal.throwIfAborted();
      if (odziv.redirected || (odziv.status >= 300 && odziv.status < 400)) {
        void odziv.body?.cancel().catch(() => undefined);
        throw new NapakaPrvihXI("PREUSMERITEV", odziv.status);
      }

      const setCookie = odziv.headers.getSetCookie();
      if (odziv.status !== 200) {
        void odziv.body?.cancel().catch(() => undefined);
        return { status: odziv.status, setCookie };
      }

      const tip = odziv.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
      if (tip !== "application/json") {
        void odziv.body?.cancel().catch(() => undefined);
        throw new NapakaPrvihXI("NEPRICAKOVAN_ODGOVOR");
      }
      const podatki: unknown = await odziv.json();
      signal.throwIfAborted();
      return { status: odziv.status, setCookie, podatki };
    } catch (napaka) {
      if (signal.aborted)
        throw new NapakaPrvihXI("CASOVNA_OMEJITEV");
      if (napaka instanceof NapakaPrvihXI)
        throw napaka;
      throw new NapakaPrvihXI(napaka instanceof SyntaxError ? "NEPRICAKOVAN_ODGOVOR" : "POVEZAVA");
    }
  }

  async #prijavi() {
    const { email, geslo } = this.#nastavitve;
    const odgovor = await this.#zahteva("/api/auth/sign-in/email", {
      method: "POST", body: JSON.stringify({ email, password: geslo }),
    });
    if (odgovor.status !== 200)
      throw new NapakaPrvihXI("PRIJAVA", odgovor.status);

    preberiOdgovor(ODGOVOR_PRIJAVE, odgovor.podatki);
    const seja: Seja = { piskotki: new Map(), zadnjaPosodobitev: 0 };
    posodobiPiskotke(seja, odgovor.setCookie, this.#izvor);
    if (!glavaPiskotkov(seja))
      throw new NapakaPrvihXI("PRIJAVA");

    this.#seja = seja;
    return seja;
  }

  #pridobiSejo() {
    if (this.#seja && glavaPiskotkov(this.#seja))
      return Promise.resolve(this.#seja);

    return this.#prijava ??= this.#prijavi().finally(() => { this.#prijava = undefined; });
  }

  async #podatki(pot: string, zahteva: RequestInit = {}) {
    for (let poskus = 0; poskus < 2; poskus++) {
      const seja = await this.#pridobiSejo();
      const piskotki = glavaPiskotkov(seja);
      const stevilka = ++this.#stevilkaZahtevka;
      const odgovor = await this.#zahteva(pot, zahteva, piskotki);
      if (odgovor.status === 401) {
        if (this.#seja === seja && glavaPiskotkov(seja) === piskotki)
          this.#seja = undefined;
        if (poskus === 0)
          continue;
        throw new NapakaPrvihXI("NEVELJAVNA_SEJA", 401);
      }

      if (this.#seja === seja && odgovor.setCookie.length > 0 && stevilka > seja.zadnjaPosodobitev) {
        posodobiPiskotke(seja, odgovor.setCookie, this.#izvor);
        seja.zadnjaPosodobitev = stevilka;
      }
      if (odgovor.status === 403)
        throw new NapakaPrvihXI("NI_DOSTOPA", 403);
      if (odgovor.status === 404)
        throw new NapakaPrvihXI("NOGOMETAS_NE_OBSTAJA", 404);
      if (odgovor.status !== 200)
        throw new NapakaPrvihXI("HTTP_NAPAKA", odgovor.status);
      return odgovor.podatki;
    }
    throw new NapakaPrvihXI("NEVELJAVNA_SEJA", 401);
  }
}
