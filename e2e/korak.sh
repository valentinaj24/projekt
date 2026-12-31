#!/usr/bin/env bash
# Med koraki ostane živ en zaganjalnik, ki edini hrani račune.
set -euo pipefail
mapa="$RUNNER_TEMP/koraki-e2e"
case "$1" in
  priprava)
    [[ ! -e test-results && ! -L test-results ]] || exit 1
    mkdir -m 700 "$mapa"
    (
      koda=0
      node e2e/zagon.mjs ci || koda=$?
      touch "$mapa/konec-$koda"
    ) </dev/null >"$mapa/izpis" 2>&1 &
    cilj=pripravljeno
    ;;
  0[1-5])
    touch "$mapa/$1.zahteva"
    cilj="$1.uspeh"
    ;;
  povrnitev)
    touch "$mapa/konec"
    cilj=konec-0
    ;;
  *) exit 1 ;;
esac

while [[ ! -f "$mapa/$cilj" ]]; do
  if [[ -f "$mapa/$1.napaka" ]] || compgen -G "$mapa/konec-*" >/dev/null; then
    [[ -f "$mapa/$cilj" ]] && break
    if [[ -f "$mapa/vzrok" ]]; then cat "$mapa/vzrok"; fi
    echo "Neuspešen korak $1."
    exit 1
  fi
  if (( SECONDS >= 240 )); then
    echo "Čas za korak $1 je potekel."
    touch "$mapa/konec"
    exit 1
  fi
  sleep 0.2
done
