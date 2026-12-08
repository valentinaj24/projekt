"use server";

import { revalidatePath } from "next/cache";
import { shraniStatusNogometasa } from "backend/nogometasi-baza";
import { zahtevajUporabnika } from "../../../lib/seja";

export async function spremeniStatusNogometasa(vnos: unknown) {
  const uporabnik = await zahtevajUporabnika();
  if (uporabnik.vloga !== "urednik")
    return { ok: false as const, napaka: "Ni dostopa." };

  if (!(vnos instanceof FormData))
    return { ok: false as const, napaka: "Napačni podatki." };

  const nogometasId = vnos.get("nogometasId");
  const status = vnos.get("status");
  const opombaStatusa = vnos.get("opombaStatusa");

  if (typeof nogometasId !== "string" || nogometasId.trim() === "")
    return { ok: false as const, polje: "nogometasId" as const, napaka: "Izberi nogometaša." };
  if (typeof status !== "string")
    return { ok: false as const, polje: "status" as const, napaka: "Izberi veljaven status nogometaša." };
  if (opombaStatusa !== null && typeof opombaStatusa !== "string")
    return { ok: false as const, polje: "opombaStatusa" as const, napaka: "Opomba mora biti besedilo." };

  const rezultat = await shraniStatusNogometasa(nogometasId.trim(), status, opombaStatusa);
  if (!rezultat.ok)
    return rezultat;

  revalidatePath("/urednik/nogometasi");
  revalidatePath("/nogometasi");
  revalidatePath("/postava");
  return rezultat;
}
