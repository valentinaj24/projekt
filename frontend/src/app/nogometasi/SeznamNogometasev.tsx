import Link from "next/link";
import { IMENA_POZICIJ, zapisiMio } from "backend";
import type { naloziNogometase } from "backend/nogometasi-baza";
import OznakaStatusaNogometasa from "../../components/OznakaStatusaNogometasa";

type Podatki = Awaited<ReturnType<typeof naloziNogometase>>;
type Parametri = Podatki["parametri"];

const STOLPCI = [
  { kljuc: "cena", oznaka: "Cena" },
  { kljuc: "skupneTocke", oznaka: "Skupne točke" },
  { kljuc: "forma", oznaka: "Forma" },
] as const;
const ZAPIS_FORME = new Intl.NumberFormat("sl-SI", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SLOG_POLJA = "mt-1 block h-11 w-full rounded-md border border-rob bg-white px-3 text-base focus:border-trava focus:outline-2 focus:outline-trava";
const SLOG_POVEZAVE = "rounded text-trava underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4";

function povezava(parametri: Partial<Parametri>) {
  const poizvedba = new URLSearchParams();
  for (const [ime, vrednost] of Object.entries(parametri)) {
    if (vrednost !== undefined && vrednost !== "")
      poizvedba.set(ime, String(vrednost));
  }
  return poizvedba.size > 0 ? `/nogometasi?${poizvedba}` : "/nogometasi";
}

export default function SeznamNogometasev({ podatki }: { podatki: Podatki }) {
  const { parametri, klubi, vrstice, stran, steviloStrani } = podatki;
  const { razvrsti, smer } = parametri;
  const pocisti = povezava({ razvrsti, smer });

  return (
    <div className="mt-8">
      <form key={povezava(parametri)} action="/nogometasi" method="get" className="rounded-md border border-rob bg-white p-4">
        <input type="hidden" name="razvrsti" value={razvrsti} />
        <input type="hidden" name="smer" value={smer} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-medium">
            Priimek
            <input className={SLOG_POLJA} name="q" type="search" defaultValue={parametri.q} />
          </label>
          <label className="text-sm font-medium">
            Pozicija
            <select className={SLOG_POLJA} name="pozicija" defaultValue={parametri.pozicija ?? ""}>
              <option value="">Vse pozicije</option>
              {Object.entries(IMENA_POZICIJ).map(([oznaka, naziv]) => (
                <option key={oznaka} value={oznaka}>{naziv}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Klub
            <select className={SLOG_POLJA} name="klub" defaultValue={parametri.klub ?? ""}>
              <option value="">Vsi klubi</option>
              {klubi.map(({ id, naziv }) => <option key={id} value={id}>{naziv}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            Najvišja cena (mio)
            <input
              className={SLOG_POLJA}
              name="najvisjaCena"
              inputMode="decimal"
              defaultValue={parametri.najvisjaCena === undefined ? "" : zapisiMio(parametri.najvisjaCena)}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="submit" className="rounded-md bg-trava px-4 py-2 font-medium text-kreda focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-trava">
            Uporabi filtre
          </button>
          <Link href={pocisti} className={SLOG_POVEZAVE}>Počisti filtre</Link>
        </div>
      </form>

      {vrstice.length === 0 ? (
        <p className="mt-6 text-siva">Ni zadetkov</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-md border border-rob bg-white" tabIndex={0} role="region" aria-label="Seznam nogometašev">
          <table className="w-full min-w-[38rem] text-left text-sm">
            <thead className="border-b border-rob">
              <tr>
                <th scope="col" className="px-4 py-3">Ime in priimek</th>
                <th scope="col" className="px-4 py-3">Klub</th>
                <th scope="col" className="px-4 py-3">Pozicija</th>
                {STOLPCI.map(({ kljuc, oznaka }) => {
                  const aktiven = razvrsti === kljuc;
                  const naslednjaSmer = aktiven ? (smer === "asc" ? "desc" : "asc") : undefined;
                  const stanje = smer === "asc" ? "ascending" : "descending";

                  return (
                    <th key={kljuc} scope="col" aria-sort={aktiven ? stanje : undefined} className="px-4 py-3 text-right">
                      <Link
                        href={povezava({ ...parametri, razvrsti: kljuc, smer: naslednjaSmer, stran: undefined })}
                        className={SLOG_POVEZAVE}
                      >
                        {oznaka}{aktiven && <span aria-hidden="true">{smer === "asc" ? " ↑" : " ↓"}</span>}
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-rob">
              {vrstice.map((nogometas) => (
                <tr key={nogometas.id}>
                  <th scope="row" className="px-4 py-3 font-medium">
                    <div className="flex flex-wrap items-start gap-2">
                      <span>{nogometas.ime} {nogometas.priimek}</span>
                      <OznakaStatusaNogometasa status={nogometas.status} opombaStatusa={nogometas.opombaStatusa} />
                    </div>
                  </th>
                  <td className="px-4 py-3">{nogometas.klub}</td>
                  <td className="px-4 py-3">{nogometas.pozicija}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{zapisiMio(nogometas.cena)} mio</td>
                  <td className="px-4 py-3 text-right tabular-nums">{nogometas.skupneTocke}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{ZAPIS_FORME.format(nogometas.forma)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {steviloStrani > 1 && (
        <nav aria-label="Strani seznama" className="mt-5 flex flex-wrap items-center gap-5 text-sm">
          {stran > 1 && <Link className={SLOG_POVEZAVE} href={povezava({ ...parametri, stran: stran - 1 })}>Prejšnja stran</Link>}
          <span>Stran {stran} od {steviloStrani}</span>
          {stran < steviloStrani && <Link className={SLOG_POVEZAVE} href={povezava({ ...parametri, stran: stran + 1 })}>Naslednja stran</Link>}
        </nav>
      )}
    </div>
  );
}
