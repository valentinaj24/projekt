import type { Metadata } from "next";
import { naloziNogometase } from "backend/nogometasi-baza";
import Glava from "../../components/Glava";
import NiDostopa from "../../components/NiDostopa";
import { zahtevajUporabnika } from "../../lib/seja";
import SeznamNogometasev from "./SeznamNogometasev";

export const metadata: Metadata = { title: "Nogometaši | PrvihXI" };

export default async function NogometasiStran({
  searchParams,
}: {
  searchParams: Promise<Parameters<typeof naloziNogometase>[0]>;
}) {
  const uporabnik = await zahtevajUporabnika();
  const podatki = uporabnik.vloga === "menedzer" ? await naloziNogometase(await searchParams) : null;

  return (
    <>
      <Glava ime={uporabnik.name} vloga={uporabnik.vloga} aktivna="/nogometasi" />
      <main className="mx-auto max-w-6xl px-6 py-10 md:px-12">
        {podatki ? (
          <>
            <h1 className="font-display text-5xl leading-none font-bold">Nogometaši</h1>
            <SeznamNogometasev podatki={podatki} />
          </>
        ) : <NiDostopa />}
      </main>
    </>
  );
}
