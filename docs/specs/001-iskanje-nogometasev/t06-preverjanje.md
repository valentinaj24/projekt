# T06 – Ročni integracijski preizkus

Preizkus uporabi obstoječe tabele v namenski bazi `prvihxi_test` na `127.0.0.1:5433`. Znotraj iste transakcije preveri `current_database()`, zaklene pet ciljnih tabel in preveri njihovo praznost pred edinim paketnim zapisom. Nato prek dejanskega izvoza `naloziNogometase()` preveri kontrolne igralce in izmeri sezonsko branje.

Testni podatki ostanejo v `prvihxi_test` po potrditvi paketa. Če se poznejša trditev izjalovi, zapisi ostanejo na voljo za pregled. Za ponovitev uporabi prazno testno bazo z enako strukturo. Skripta zavrne neprazne ciljne tabele in podatkov ne briše.

## Preverjeni zagon iz korena repozitorija

V PowerShell prilepi spodnji blok. Lokalni proces Node.js prebere `DATABASE_URL` iz korenskega `.env`, zamenja samo ime baze in povezavo prenese v okolje podprocesa. Vrednost v okolju PowerShella ostane nespremenjena. Povezava in prijavni podatki se ne izpišejo.

```powershell
@'
const { readFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { parse } = require("dotenv");

try {
  // pnpm --filter backend zažene Node.js v direktoriju backend.
  const povezava = new URL(parse(readFileSync("../.env")).DATABASE_URL);
  if (
    !["postgresql:", "postgres:"].includes(povezava.protocol) ||
    povezava.hostname !== "127.0.0.1" ||
    povezava.port !== "5433" ||
    povezava.search ||
    povezava.hash
  ) {
    console.error("DATABASE_URL ni neposredna povezava na 127.0.0.1:5433 brez dodatnih parametrov.");
    process.exitCode = 1;
  } else {
    povezava.pathname = "/prvihxi_test";
    const rezultat = spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/preveri-us08-t06.ts"],
      { env: { ...process.env, DATABASE_URL: povezava.href }, stdio: "inherit" },
    );
    if (rezultat.error || rezultat.status === null) {
      console.error("Procesa za preizkus T06 ni bilo mogoče zagnati.");
    }
    process.exitCode = rezultat.status ?? 1;
  }
} catch {
  console.error("Korenskega DATABASE_URL ni bilo mogoče prebrati ali razčleniti.");
  process.exitCode = 1;
}
'@ | pnpm --filter backend exec node -

$LASTEXITCODE
```

## Težava pri ročnem vnosu prijavnih podatkov

Prvotni postopek z zakritim ročnim vnosom je vrnil Prisma `P2010` in PostgreSQL `28P01` (neuspešna avtentikacija z geslom). Neposredna prijava prek `psql` znotraj vsebnika je uspela. Natančen vzrok neuspeha ročnega vnosa ni bil potrjen. Zgoraj opisani zagon z obstoječim povezovalnim nizom je uspel.

### Prvotni postopek

```powershell
$t06PrejsnjaPovezava = [Environment]::GetEnvironmentVariable('DATABASE_URL', 'Process')
$t06Prijava = Get-Credential -Message 'PostgreSQL za prvihxi_test na 127.0.0.1:5433'
if ($null -eq $t06Prijava) { throw 'Vnos prijave je bil preklican.' }

try {
    $t06Uporabnik = [Uri]::EscapeDataString($t06Prijava.UserName)
    $t06Geslo = [Uri]::EscapeDataString($t06Prijava.GetNetworkCredential().Password)
    $env:DATABASE_URL = 'postgresql://{0}:{1}@127.0.0.1:5433/prvihxi_test' -f $t06Uporabnik, $t06Geslo
    Remove-Variable -Name t06Geslo

    pnpm --filter backend exec tsx scripts/preveri-us08-t06.ts
    if ($LASTEXITCODE -ne 0) { throw "Preizkus T06 je vrnil kodo $LASTEXITCODE." }
} finally {
    if ($null -eq $t06PrejsnjaPovezava) {
        Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    } else {
        $env:DATABASE_URL = $t06PrejsnjaPovezava
    }
    Remove-Variable -Name t06Prijava,t06PrejsnjaPovezava,t06Uporabnik,t06Geslo -ErrorAction SilentlyContinue
}
```

## Pričakovani rezultat

- Prvi kontrolni igralec ima **33 skupnih točk**. Potrjene tekme prispevajo 20, 4, 2, −1, 5 in 3 točke. Nepotrjena tekma s 100 točkami je izločena.
- Forma prvega igralca je **2,0**. Štejejo krogi 2–6 in izračun je `(4 + 2 − 1 + 0 + 0 + 5) / 5`. Šesti krog ima `obracunan = false`, sedmi je prazen, osmi in krogi 9–36 pa so delno potrjeni.
- Drugi kontrolni igralec brez nastopov ima **0 točk in formo 0,0**. Sezonski katalog ima 112 nogometašev in 25 vrstic na prvi strani.
- Izpis meritev navede 3.792 nastopov v bazi, 3.152 nastopov, ki jih izbere branje, trajanje klica v milisekundah in velikost vseh štirih projekcij, serializiranih v JSON v bajtih. Velikost JSON je ocena obsega vrnjenih podatkov.

## Dejanski rezultat

Uporabnica je uspešno izvedla preverjeni postopek v lokalnem terminalu.

| Preverjanje | Rezultat |
| --- | --- |
| Prvi kontrolni igralec | 33 skupnih točk, forma 2,0 |
| Drugi kontrolni igralec | 0 skupnih točk, forma 0,0 |
| Čas klica (`casKlicaMs`) | 29,8 ms |
| Vsi nastopi (`steviloNastopov`) | 3.792 |
| Prebrani nastopi (`prebraniNastopi`) | 3.152 |
| Ocena velikosti prebranih podatkov v JSON (`velikostPrebranihPodatkovJsonB`) | 271.501 B |
| Končno sporočilo | T06 preverjanje uspešno. |
