import { auth } from "backend/auth";

export function json(podatki: unknown, status = 200) {
  return Response.json(podatki, { status, headers: { "Cache-Control": "no-store" } });
}

export function napakaVnosa(napaka: string, polje?: string) {
  return json({ koda: "NEVELJAVEN_VNOS", napaka, polje }, 400);
}

export async function zaUrednika(zahteva: Request, izvedi: () => Promise<Response>) {
  try {
    const seja = await auth.api.getSession({ headers: zahteva.headers });
    if (!seja)
      return json({ koda: "NEVELJAVNA_SEJA", napaka: "Prijava je potrebna." }, 401);
    if (seja.user.jeBlokiran || seja.user.vloga !== "urednik")
      return json({ koda: "NI_DOSTOPA", napaka: "Ni dostopa." }, 403);

    return await izvedi();
  } catch {
    return json({ koda: "NOTRANJA_NAPAKA", napaka: "Zahteve ni bilo mogoče obdelati." }, 500);
  }
}
