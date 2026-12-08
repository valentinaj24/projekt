import { revalidatePath } from "next/cache";
import { preveriStatusNogometasa } from "backend";
import { preberiStatusNogometasa, shraniStatusNogometasa } from "backend/nogometasi-baza";
import { json, napakaVnosa, zaUrednika } from "../../odzivi";

type Kontekst = { params: Promise<{ id: string }> };
const pravilenId = (id: string) => id.length > 0 && id.length <= 128 && /^[A-Za-z0-9_-]+$/.test(id);

function pravilenIzvor(zahteva: Request) {
  const naslov = process.env.BETTER_AUTH_URL;
  if (!naslov || !URL.canParse(naslov))
    return false;
  const url = new URL(naslov);
  return (url.protocol === "https:" || url.protocol === "http:") && zahteva.headers.get("origin") === url.origin;
}

export function GET(zahteva: Request, { params }: Kontekst) {
  return zaUrednika(zahteva, async () => {
    const { id } = await params;
    if (!pravilenId(id))
      return napakaVnosa("Identifikator nogometaša mora vsebovati od 1 do 128 varnih znakov.", "id");

    const status = await preberiStatusNogometasa(id);
    return status
      ? json(status)
      : json({ koda: "NOGOMETAS_NE_OBSTAJA", napaka: "Nogometaš ne obstaja." }, 404);
  });
}

export function PUT(zahteva: Request, { params }: Kontekst) {
  return zaUrednika(zahteva, async () => {
    if (!pravilenIzvor(zahteva))
      return json({ koda: "NI_DOSTOPA", napaka: "Izvor zahtevka ni dovoljen." }, 403);

    const { id } = await params;
    if (!pravilenId(id))
      return napakaVnosa("Identifikator nogometaša mora vsebovati od 1 do 128 varnih znakov.", "id");

    const tip = zahteva.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (tip !== "application/json")
      return napakaVnosa("Zahtevek mora vsebovati telo JSON.");

    let telo: unknown;
    try {
      telo = await zahteva.json();
    } catch {
      return napakaVnosa("Telo zahtevka ni veljaven JSON.");
    }
    if (!telo || typeof telo !== "object" || Array.isArray(telo) ||
      Object.keys(telo).some((polje) => polje !== "status" && polje !== "opombaStatusa"))
      return napakaVnosa("Telo zahtevka mora biti objekt z dovoljenimi polji.");

    const { status, opombaStatusa } = telo as Record<string, unknown>;
    const vnos = preveriStatusNogometasa(status, opombaStatusa);
    if (!vnos.ok)
      return napakaVnosa(vnos.napaka, vnos.polje);

    const rezultat = await shraniStatusNogometasa(id, vnos.status, vnos.opombaStatusa);
    if (!rezultat.ok) {
      switch (rezultat.koda) {
        case "NEVELJAVEN_VNOS":
          return napakaVnosa(rezultat.napaka, rezultat.polje);
        case "NOGOMETAS_NE_OBSTAJA":
          return json({ koda: rezultat.koda, napaka: rezultat.napaka }, 404);
        case "NAPAKA_SHRANJEVANJA":
          return json({ koda: rezultat.koda, napaka: rezultat.napaka }, 500);
      }
    }

    revalidatePath("/urednik/nogometasi");
    revalidatePath("/nogometasi");
    revalidatePath("/postava");
    return json({ id: rezultat.id, status: rezultat.status, opombaStatusa: rezultat.opombaStatusa });
  });
}
