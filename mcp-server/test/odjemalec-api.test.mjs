import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setTimeout as pocakaj } from "node:timers/promises";
import { OdjemalecPrvihXI } from "../dist/odjemalec-api.js";

const { Headers, Response } = globalThis;
const IZVOR = "https://prvihxi.example";
const OKOLJE = {
  PRVIHXI_API_URL: IZVOR,
  PRVIHXI_EDITOR_EMAIL: "urednik@example.test",
  PRVIHXI_EDITOR_PASSWORD: "testno-geslo",
};
const ID = "550e8400-e29b-41d4-a716-446655440000";
const ID_US09 = `us09-11-${"a".repeat(32)}-1`;
const STATUS = { id: ID, status: "kaznovan", opombaStatusa: "En krog" };
const SEZNAM = { items: [{ id: ID, ime: "Jan", priimek: "Novak", klub: "Celje" }], nextOffset: 3 };
const IME = "__Secure-better-auth.session_token";
const piskotek = (vrednost, atributi = "") => `${IME}=${vrednost}; Path=/; HttpOnly; Secure${atributi}`;
const prijava = (vrednost) => Response.json({ redirect: false, token: "testni-token" }, {
  headers: { "Set-Cookie": piskotek(vrednost) },
});
const brezTelesa = (status) => new Response(null, { status });

function nadzorovano(...odzivi) {
  const klici = [];
  const poslji = async (url, zahteva) => {
    klici.push({ url, ...zahteva });
    const odziv = odzivi.shift();
    assert.ok(odziv, "nepričakovan HTTP zahtevek");
    return typeof odziv === "function" ? odziv(url, zahteva) : odziv;
  };
  return { klici, poslji, odjemalec: new OdjemalecPrvihXI(OKOLJE, poslji) };
}

describe("HTTP odjemalec PrvihXI", () => {
  it("sprejme obstoječe ID-je začasnih igralcev US-09 pri iskanju in statusu", async () => {
    const seznam = { items: [{ id: ID_US09, ime: "Preizkus", priimek: "US09 1", klub: "Celje" }], nextOffset: null };
    const status = { id: ID_US09, status: "na_voljo", opombaStatusa: null };
    const { odjemalec } = nadzorovano(prijava("seja"), Response.json(seznam), Response.json(status));
    assert.deepEqual(await odjemalec.poisciNogometase({ query: "US09" }), seznam);
    assert.deepEqual(await odjemalec.preberiStatus(ID_US09), status);
  });

  it("sprejme nize modela, ki niso UUID, če so dolžine in varnih znakov", async () => {
    const id = "player_test-42";
    const seznam = { items: [{ id, ime: "Test", priimek: "Nogometaš", klub: "Celje" }], nextOffset: null };
    const status = { id, status: "na_voljo", opombaStatusa: null };
    const { odjemalec } = nadzorovano(prijava("seja"), Response.json(seznam), Response.json(status));
    assert.deepEqual(await odjemalec.poisciNogometase({ query: "Test" }), seznam);
    assert.deepEqual(await odjemalec.preberiStatus(id), status);
  });

  it("odkloni konfiguracijo zunaj dovoljenih izvorov ali brez veljavnih poverilnic", () => {
    for (const naslov of [
      "", "neveljaven", "//prvihxi.example", "ftp://prvihxi.example", "http://prvihxi.example",
      "http://localhost.evil.example", "https://urednik:geslo@prvihxi.example",
      "https://prvihxi.example/pot", "https://prvihxi.example?x=1", "https://prvihxi.example/#x",
    ]) {
      assert.throws(() => new OdjemalecPrvihXI({ ...OKOLJE, PRVIHXI_API_URL: naslov }), { koda: "KONFIGURACIJA" });
    }
    for (const nastavitve of [
      {}, { ...OKOLJE, PRVIHXI_EDITOR_EMAIL: "napačen" }, { ...OKOLJE, PRVIHXI_EDITOR_PASSWORD: " " },
    ]) {
      assert.throws(() => new OdjemalecPrvihXI(nastavitve), { koda: "KONFIGURACIJA" });
    }
    for (const naslov of ["http://localhost:3000", "http://127.0.0.1:3000/", "http://[::1]:3000", IZVOR]) {
      assert.doesNotThrow(() => new OdjemalecPrvihXI({ ...OKOLJE, PRVIHXI_API_URL: naslov }));
    }
  });

  it("po prijavi izvede vse tri operacije in pošlje piškotek le istemu izvoru", async () => {
    const { klici, odjemalec } = nadzorovano(
      prijava("prvi"), Response.json(SEZNAM), Response.json(STATUS), Response.json(STATUS),
    );
    assert.deepEqual(await odjemalec.poisciNogometase({ query: "Č & +", limit: 1, offset: 2 }), SEZNAM);
    assert.deepEqual(await odjemalec.preberiStatus(ID), STATUS);
    assert.deepEqual(await odjemalec.spremeniStatus({ playerId: ID, status: "kaznovan", note: "En krog" }), STATUS);
    assert.deepEqual(klici.map(({ url, method }) => [url.pathname, method ?? "GET"]), [
      ["/api/auth/sign-in/email", "POST"],
      ["/api/v1/urednik/nogometasi", "GET"],
      [`/api/v1/urednik/nogometasi/${ID}/status`, "GET"],
      [`/api/v1/urednik/nogometasi/${ID}/status`, "PUT"],
    ]);
    assert.deepEqual(Object.fromEntries(klici[1].url.searchParams), { q: "Č & +", limit: "1", offset: "2" });
    assert.deepEqual(JSON.parse(klici[0].body), { email: OKOLJE.PRVIHXI_EDITOR_EMAIL, password: OKOLJE.PRVIHXI_EDITOR_PASSWORD });
    assert.deepEqual(JSON.parse(klici[3].body), { status: "kaznovan", opombaStatusa: "En krog" });
    assert.equal(klici[3].headers.get("content-type"), "application/json");
    assert.equal(klici[0].headers.get("cookie"), null);
    assert.deepEqual(klici.slice(1).map(({ headers }) => headers.get("cookie")), Array(3).fill(`${IME}=prvi`));
    for (const klic of klici) {
      assert.equal(klic.url.origin, IZVOR);
      assert.equal(klic.headers.get("origin"), IZVOR);
      assert.equal(klic.redirect, "manual");
    }
  });

  it("sprejme lokalni sejni piškotek na HTTP", async () => {
    const { klici, poslji } = nadzorovano(
      Response.json({ redirect: false, token: "test" }, {
        headers: { "Set-Cookie": "better-auth.session_token=lokalni; Path=/; HttpOnly" },
      }),
      Response.json(STATUS),
    );
    const odjemalec = new OdjemalecPrvihXI({ ...OKOLJE, PRVIHXI_API_URL: "http://localhost:3000" }, poslji);
    await odjemalec.preberiStatus(ID);
    assert.equal(klici[1].headers.get("cookie"), "better-auth.session_token=lokalni");
    assert.equal(klici[0].headers.get("origin"), "http://localhost:3000");
  });

  it("posodobi in izbriše sejni piškotek ter prezre druge piškotke", async () => {
    const glave = new Headers();
    glave.append("Set-Cookie", piskotek("drugi", "; Expires=Wed, 01 Jan 2042 00:00:00 GMT"));
    glave.append("Set-Cookie", piskotek("druga-domena", "; Domain=evil.example"));
    glave.append("Set-Cookie", "drug=podatki; Path=/");
    const { klici, odjemalec } = nadzorovano(
      prijava("prvi"), Response.json(STATUS, { headers: glave }),
      Response.json(STATUS, { headers: { "Set-Cookie": piskotek("drugi", "; Max-Age=0") } }),
      prijava("tretji"), Response.json(STATUS),
    );
    await odjemalec.preberiStatus(ID);
    await odjemalec.preberiStatus(ID);
    await odjemalec.preberiStatus(ID);
    assert.deepEqual(klici.map(({ headers }) => headers.get("cookie")), [
      null, `${IME}=prvi`, `${IME}=drugi`, null, `${IME}=tretji`,
    ]);
  });

  it("združi sočasni prvi prijavi in obnovi sejo samo enkrat za dva odgovora 401", async () => {
    const { klici, odjemalec } = nadzorovano(
      prijava("potekla"), brezTelesa(401), brezTelesa(401), prijava("nova"), Response.json(STATUS), Response.json(STATUS),
    );
    assert.deepEqual(await Promise.all([odjemalec.preberiStatus(ID), odjemalec.preberiStatus(ID)]), [STATUS, STATUS]);
    assert.deepEqual(klici.map(({ headers }) => headers.get("cookie")), [
      null, `${IME}=potekla`, `${IME}=potekla`, null, `${IME}=nova`, `${IME}=nova`,
    ]);
  });

  it("po izrecnem 401 enkrat ponovi isti PUT, po ponovnem 401 pa konča", async () => {
    const { klici, odjemalec } = nadzorovano(prijava("prvi"), brezTelesa(401), prijava("drugi"), brezTelesa(401));
    await assert.rejects(odjemalec.spremeniStatus({ playerId: ID, status: "na_voljo", note: null }), {
      koda: "NEVELJAVNA_SEJA", status: 401,
    });
    assert.equal(klici.length, 4);
    assert.equal(klici[1].method, "PUT");
    assert.equal(klici[3].method, "PUT");
    assert.equal(klici[1].body, klici[3].body);
    assert.deepEqual(JSON.parse(klici[3].body), { status: "na_voljo", opombaStatusa: null });
  });

  it("zavrne preusmeritev tako pri prijavi kot pri zapisu", async () => {
    const preusmeritev = () => new Response(null, { status: 307, headers: { Location: "https://drug.example/skrivnost" } });
    const prvi = nadzorovano(preusmeritev());
    await assert.rejects(prvi.odjemalec.preberiStatus(ID), { koda: "PREUSMERITEV", status: 307 });
    assert.equal(prvi.klici.length, 1);
    const drugi = nadzorovano(prijava("seja"), preusmeritev());
    await assert.rejects(drugi.odjemalec.spremeniStatus({ playerId: ID, status: "kaznovan" }), { koda: "PREUSMERITEV" });
    assert.equal(drugi.klici.length, 2);
  });

  it("prekine zahtevek ob časovni omejitvi in ne ponovi zapisa", async () => {
    const { klici, poslji } = nadzorovano(prijava("seja"), async (_url, { signal }) => {
      await pocakaj(1000, undefined, { signal });
      return Response.json(STATUS);
    });
    const odjemalec = new OdjemalecPrvihXI(OKOLJE, poslji, 50);
    await assert.rejects(odjemalec.spremeniStatus({ playerId: ID, status: "kaznovan" }), { koda: "CASOVNA_OMEJITEV" });
    assert.equal(klici.length, 2);
    assert.equal(klici[1].signal.aborted, true);
  });

  it("pri 403, 404, napaki 500 ali odpovedi povezave vrne očiščeno napako brez ponovitve", async () => {
    for (const [odziv, koda, status] of [
      [new Response("sejni-piskotek-test", { status: 403 }), "NI_DOSTOPA", 403],
      [brezTelesa(404), "NOGOMETAS_NE_OBSTAJA", 404],
      [new Response("sejni-piskotek-test", { status: 500 }), "HTTP_NAPAKA", 500],
      [() => { throw new Error(OKOLJE.PRVIHXI_EDITOR_PASSWORD); }, "POVEZAVA", undefined],
    ]) {
      const { klici, odjemalec } = nadzorovano(prijava("sejni-piskotek-test"), odziv);
      await assert.rejects(odjemalec.spremeniStatus({ playerId: ID, status: "kaznovan" }), (napaka) => {
        assert.equal(napaka.koda, koda);
        assert.equal(napaka.status, status);
        assert.equal(napaka.cause, undefined);
        assert.doesNotMatch(String(napaka) + JSON.stringify(napaka), /sejni-piskotek-test|testno-geslo/);
        return true;
      });
      assert.equal(klici.length, 2);
    }
  });

  it("zavrne napačno obliko uspešnega odziva, HTML in neveljaven JSON", async () => {
    for (const odziv of [
      Response.json({ ...STATUS, status: "neveljaven" }),
      new Response("<html>testno-geslo</html>", { headers: { "Content-Type": "text/html" } }),
      new Response("testno-geslo", { headers: { "Content-Type": "application/json" } }),
    ]) {
      const { klici, odjemalec } = nadzorovano(prijava("seja"), odziv);
      await assert.rejects(odjemalec.spremeniStatus({ playerId: ID, status: "kaznovan" }), { koda: "NEPRICAKOVAN_ODGOVOR" });
      assert.equal(klici.length, 2);
    }
  });

  it("zavrne napačno prijavo ali uspešno prijavo brez veljavnega sejnega piškotka", async () => {
    for (const [odziv, status] of [
      [new Response("testno-geslo", { status: 403 }), 403],
      [Response.json({ redirect: false, token: "test" }), undefined],
      [Response.json({ redirect: false, token: "test" }, {
        headers: { "Set-Cookie": `${IME}=vrednost; Path=/api/auth; Secure` },
      }), undefined],
    ]) {
      const { klici, odjemalec } = nadzorovano(odziv);
      await assert.rejects(odjemalec.preberiStatus(ID), { koda: "PRIJAVA", status });
      assert.equal(klici.length, 1);
    }
  });

  it("zavrne neveljaven identifikator pred pošiljanjem poverilnic", async () => {
    const { klici, odjemalec } = nadzorovano();
    await assert.rejects(odjemalec.preberiStatus("../../auth"), { koda: "NEVELJAVEN_VNOS" });
    assert.equal(klici.length, 0);
  });
});
