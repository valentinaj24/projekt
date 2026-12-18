class NapakaSeeda extends Error {}

export function preveriOkolje(naslov?: string, okolje?: string, geslo?: string): string {
  if (okolje !== undefined && okolje !== "development")
    throw new NapakaSeeda("Seed je dovoljen samo v razvojnem okolju.");

  const napacenCilj = new NapakaSeeda("Preveri lokalni naslov razvojne baze prvihxi.");
  if (!naslov || /[\s#]/.test(naslov)) throw napacenCilj;
  let url: URL;
  try {
    url = new URL(naslov);
  } catch {
    throw napacenCilj;
  }
  // Gonilnik pg lahko s parametri poizvedbe prepiše gostitelja.
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !["5432", "5433"].includes(url.port) ||
    url.pathname !== "/prvihxi" ||
    (url.search !== "" && url.search !== "?schema=public")
  ) throw napacenCilj;

  if (!geslo?.trim() || geslo.length < 8)
    throw new NapakaSeeda("SEED_PASSWORD mora imeti vsaj 8 znakov in ne sme biti samo iz presledkov.");
  return geslo;
}

export function preveriBazo(cilj?: { baza: string; shema: string | null }) {
  if (cilj?.baza !== "prvihxi" || cilj.shema !== "public")
    throw new NapakaSeeda("Strežnik ni potrdil baze prvihxi in sheme public.");
}

export async function pripraviRacun(
  obstojeci: { vloga: string } | null,
  vloga: string,
  registriraj: () => Promise<string>,
  dodeliVlogo: (id: string) => Promise<void>,
) {
  if (obstojeci) {
    if (obstojeci.vloga !== vloga)
      throw new NapakaSeeda("Obstoječi račun ima drugačno vlogo. Račun je ostal nespremenjen.");
    return;
  }
  const id = await registriraj();
  await dodeliVlogo(id);
}

export function varnoSporocilo(faza: string, napaka: unknown): string {
  if (napaka instanceof NapakaSeeda) return faza + " | " + napaka.message;
  const koda = napaka instanceof Error && "code" in napaka &&
    typeof napaka.code === "string" && /^P[0-9]{4}$/.test(napaka.code) ? napaka.code : "brez";
  const vrsta = napaka instanceof Error ? "Error" : "neznana napaka";
  return faza + " | vrsta=" + vrsta + " | koda=" + koda;
}
