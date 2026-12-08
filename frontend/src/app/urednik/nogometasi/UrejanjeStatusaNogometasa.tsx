"use client";

import { useActionState, useState } from "react";
import { NAJVEC_ZNAKOV_OPOMBE_STATUSA, STATUSI_NOGOMETASA, type StatusNogometasa } from "backend";
import type { poisciNogometaseZaUrednika } from "backend/nogometasi-baza";
import Gumb from "../../../components/Gumb";
import Napaka from "../../../components/Napaka";
import { spremeniStatusNogometasa } from "./actions";

type Nogometas = Awaited<ReturnType<typeof poisciNogometaseZaUrednika>>[number];
type Rezultat = Awaited<ReturnType<typeof spremeniStatusNogometasa>>;

const IMENA_STATUSOV: Record<StatusNogometasa, string> = {
  na_voljo: "Na voljo",
  poskodovan: "Poškodovan",
  kaznovan: "Kaznovan",
};
const SLOG_POLJA = "mt-1.5 block w-full rounded-md border border-rob bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-trava disabled:opacity-60";

export default function UrejanjeStatusaNogometasa({ nogometasi }: { nogometasi: Nogometas[] }) {
  const [izbraniId, nastaviIzbranega] = useState(nogometasi[0]?.id ?? "");
  const [shranjuje, nastaviShranjevanje] = useState(false);
  const izbrani = nogometasi.find(({ id }) => id === izbraniId) ?? nogometasi[0];
  if (!izbrani) return null;

  return (
    <section className="mt-6 max-w-xl space-y-5 rounded-md border border-rob bg-white p-4 sm:p-6">
      <div>
        <label htmlFor="izbrani-nogometas" className="block text-sm font-medium">Nogometaš</label>
        <select id="izbrani-nogometas" value={izbrani.id} disabled={shranjuje}
          onChange={(dogodek) => nastaviIzbranega(dogodek.target.value)} className={SLOG_POLJA}>
          {nogometasi.map(({ id, ime, priimek, klub }) => (
            <option key={id} value={id}>{`${ime} ${priimek} (${klub.naziv})`}</option>
          ))}
        </select>
      </div>
      <ObrazecStatusa key={izbrani.id} nogometas={izbrani} nastaviShranjevanje={nastaviShranjevanje} />
    </section>
  );
}

function ObrazecStatusa({ nogometas, nastaviShranjevanje }: {
  nogometas: Nogometas;
  nastaviShranjevanje: (shranjuje: boolean) => void;
}) {
  const [status, nastaviStatus] = useState(nogometas.status);
  const [opomba, nastaviOpombo] = useState(nogometas.opombaStatusa ?? "");
  const [rezultat, oddaj, shranjuje] = useActionState<Rezultat | null, FormData>(async (_prejsnji, vnos) => {
    nastaviShranjevanje(true);
    try {
      const odgovor = await spremeniStatusNogometasa(vnos);
      if (odgovor.ok) {
        nastaviStatus(odgovor.status);
        nastaviOpombo(odgovor.opombaStatusa ?? "");
      }
      return odgovor;
    } finally {
      nastaviShranjevanje(false);
    }
  }, null);
  const steviloZnakov = [...opomba].length;
  const predolga = status !== "na_voljo" && steviloZnakov > NAJVEC_ZNAKOV_OPOMBE_STATUSA;
  const napaka = rezultat && !rezultat.ok ? rezultat : null;
  const polje = napaka && "polje" in napaka ? napaka.polje : undefined;

  return (
    <form action={oddaj} aria-label="Urejanje statusa" aria-busy={shranjuje} className="space-y-4">
      <input type="hidden" name="nogometasId" value={nogometas.id} />
      {napaka && <div id="napaka-statusa"><Napaka besedilo={napaka.napaka} /></div>}
      <fieldset disabled={shranjuje} className="min-w-0 space-y-4">
        <div>
          <label htmlFor="status" className="block text-sm font-medium">Status</label>
          <select id="status" name="status" value={status} className={SLOG_POLJA}
            aria-invalid={polje === "status"} aria-describedby={polje === "status" ? "napaka-statusa" : undefined}
            onChange={(dogodek) => nastaviStatus(dogodek.target.value as StatusNogometasa)}>
            {STATUSI_NOGOMETASA.map((vrednost) => <option key={vrednost} value={vrednost}>{IMENA_STATUSOV[vrednost]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="opombaStatusa" className="block text-sm font-medium">Opomba (neobvezno)</label>
          <textarea id="opombaStatusa" name="opombaStatusa" rows={3} value={opomba} className={SLOG_POLJA}
            disabled={status === "na_voljo"} aria-invalid={predolga || polje === "opombaStatusa"}
            aria-describedby={polje === "opombaStatusa" ? "opomba-namig napaka-statusa" : "opomba-namig"}
            onChange={(dogodek) => nastaviOpombo(dogodek.target.value)} />
          <p id="opomba-namig" className="mt-1.5 text-sm text-siva">
            {status === "na_voljo" ? "Ob shranjevanju statusa Na voljo se opomba počisti." : (
              <>{steviloZnakov}/{NAJVEC_ZNAKOV_OPOMBE_STATUSA} znakov{predolga && ". Skrajšaj opombo pred shranjevanjem."}</>
            )}
          </p>
        </div>
        <Gumb disabled={shranjuje || predolga}>{shranjuje ? "Shranjevanje …" : "Shrani status"}</Gumb>
      </fieldset>
      <p role="status" className="text-sm font-medium text-trava">
        {rezultat?.ok && "Status nogometaša je shranjen."}
      </p>
    </form>
  );
}
