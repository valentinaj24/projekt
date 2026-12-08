"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { StatusNogometasa } from "backend";

const OZNAKE = {
  poskodovan: { naziv: "Poškodovan", kratica: "P", slog: "bg-napaka/10 text-napaka" },
  kaznovan: { naziv: "Kaznovan", kratica: "K", slog: "bg-amber-100 text-amber-950" },
};

export default function OznakaStatusaNogometasa({ status, opombaStatusa, kompaktna = false }: {
  status: StatusNogometasa;
  opombaStatusa: string | null;
  kompaktna?: boolean;
}) {
  const id = useId();
  const gumb = useRef<HTMLButtonElement>(null);
  const [prikaz, nastaviPrikaz] = useState<"zaprt" | "predogled" | "odprt">("zaprt");
  const odprta = prikaz !== "zaprt" && status !== "na_voljo" && Boolean(opombaStatusa);

  useEffect(() => {
    if (!odprta) return;
    function zapriObEscape(dogodek: KeyboardEvent) {
      if (dogodek.key === "Escape")
        nastaviPrikaz("zaprt");
    }
    document.addEventListener("keydown", zapriObEscape);
    return () => document.removeEventListener("keydown", zapriObEscape);
  }, [odprta]);

  if (status === "na_voljo") return null;

  const { naziv, kratica, slog } = OZNAKE[status];
  const oblika = `inline-flex items-center justify-center rounded px-2 py-1 text-xs font-semibold ${slog}`;
  const oznaka = kompaktna ? <><span aria-hidden="true">{kratica}</span><span className="sr-only">{naziv}</span></> : naziv;
  if (!opombaStatusa) return <span className={oblika}>{oznaka}</span>;

  function pokaziPredogled() {
    nastaviPrikaz((stanje) => stanje === "odprt" ? stanje : "predogled");
  }

  return (
    <span className="inline-flex max-w-full flex-col items-start align-middle"
      onPointerEnter={(dogodek) => {
        if (dogodek.pointerType === "mouse") pokaziPredogled();
      }}
      onPointerLeave={() => {
        if (document.activeElement !== gumb.current)
          nastaviPrikaz((stanje) => stanje === "predogled" ? "zaprt" : stanje);
      }}>
      <button ref={gumb} type="button" aria-expanded={odprta} aria-controls={id}
        aria-label={`${naziv}, opomba`}
        className={`${oblika} min-h-8 min-w-8 underline decoration-dotted underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2`}
        onFocus={pokaziPredogled}
        onBlur={() => nastaviPrikaz("zaprt")}
        onClick={() => nastaviPrikaz((stanje) => stanje === "odprt" ? "zaprt" : "odprt")}>
        {oznaka}
      </button>
      <span id={id} hidden={!odprta}
        className="max-w-[min(100%,14rem)] rounded border border-rob bg-white px-2 py-1.5 text-xs font-normal whitespace-pre-wrap [overflow-wrap:anywhere]">
        {opombaStatusa}
      </span>
    </span>
  );
}
