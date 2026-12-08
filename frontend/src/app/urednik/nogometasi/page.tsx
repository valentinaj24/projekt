import { poisciNogometaseZaUrednika } from "backend/nogometasi-baza";
import Glava from "../../../components/Glava";
import NiDostopa from "../../../components/NiDostopa";
import { zahtevajUporabnika } from "../../../lib/seja";
import Gumb from "../../../components/Gumb";
import UrejanjeStatusaNogometasa from "./UrejanjeStatusaNogometasa";

export default async function NogometasiUrednikStran({ searchParams }: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const uporabnik = await zahtevajUporabnika();
  const { q } = await searchParams;
  const iskanje = typeof q === "string" ? q.trim() : "";
  const nogometasi = uporabnik.vloga === "urednik" ? await poisciNogometaseZaUrednika(iskanje) : null;

  return (
    <>
      <Glava ime={uporabnik.name} vloga={uporabnik.vloga} aktivna="/urednik/nogometasi" />
      <main className="mx-auto max-w-6xl px-6 py-10 md:px-12">
        {nogometasi === null ? <NiDostopa /> : (
          <>
            <h1 className="font-display text-4xl leading-none font-bold sm:text-5xl">Statusi nogometašev</h1>
            <form action="/urednik/nogometasi" method="get" className="mt-8 flex max-w-xl flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1 basis-52">
                <label htmlFor="iskanje" className="block text-sm font-medium">Ime ali priimek</label>
                <input id="iskanje" name="q" type="search" defaultValue={iskanje}
                  className="mt-1.5 block h-11 w-full rounded-md border border-rob bg-white px-3 focus-visible:outline-2 focus-visible:outline-trava" />
              </div>
              <div className="w-full sm:w-24"><Gumb>Išči</Gumb></div>
            </form>
            {nogometasi.length === 0 ? (
              <p className="mt-6 text-siva">{iskanje ? "Ni zadetkov." : "Ni nogometašev."}</p>
            ) : <UrejanjeStatusaNogometasa key={iskanje} nogometasi={nogometasi} />}
          </>
        )}
      </main>
    </>
  );
}
