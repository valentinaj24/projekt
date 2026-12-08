import { poisciNogometaseZaUrednika } from "backend/nogometasi-baza";
import { json, napakaVnosa, zaUrednika } from "./odzivi";

function celoStevilo(vrednost: string | null, privzeto: number) {
  if (vrednost === null)
    return privzeto;
  return /^\d+$/.test(vrednost) ? Number(vrednost) : NaN;
}

export function GET(zahteva: Request) {
  return zaUrednika(zahteva, async () => {
    const parametri = new URL(zahteva.url).searchParams;
    for (const ime of Array.from(parametri.keys())) {
      if (!["q", "limit", "offset"].includes(ime) || parametri.getAll(ime).length !== 1)
        return napakaVnosa("Iskanje vsebuje neznan ali ponovljen parameter.");
    }

    const q = parametri.get("q")?.trim() ?? "";
    const dolzina = Array.from(q).length;
    if (dolzina < 2 || dolzina > 100 || q.includes("\0"))
      return napakaVnosa("Iskalni niz mora imeti od 2 do 100 dovoljenih znakov.", "q");

    const limit = celoStevilo(parametri.get("limit"), 25);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50)
      return napakaVnosa("Velikost strani mora biti celo število od 1 do 50.", "limit");

    const offset = celoStevilo(parametri.get("offset"), 0);
    if (!Number.isSafeInteger(offset))
      return napakaVnosa("Odmik mora biti nenegativno varno celo število.", "offset");

    const { items, nextOffset } = await poisciNogometaseZaUrednika(q, { limit, offset });
    return json({
      items: items.map(({ id, ime, priimek, klub }) => ({ id, ime, priimek, klub: klub.naziv })),
      nextOffset,
    });
  });
}
