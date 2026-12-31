"""Varna razširitev obstoječega artefakta v svežo delovno kopijo."""
from pathlib import Path, PurePosixPath
import sys
import tarfile


def preveri(ime, povezava=False):
    pot = PurePosixPath(ime)
    if pot.is_absolute() or "\\" in ime or (not povezava and ".." in pot.parts):
        raise ValueError("POT")
    for delcek in pot.parts:
        delcek = delcek.lower()
        if (delcek in {".env", ".git", ".npmrc", ".pgpass", "secrets.json"}
                or delcek.startswith(".env.") or delcek.endswith((".key", ".pem", ".pfx", ".bak"))):
            raise ValueError("NEDOVOLJENA_DATOTEKA")


def razsiri(arhiv, cilj):
    cilj.mkdir(mode=0o700)
    with tarfile.open(arhiv, "r:gz") as tar:
        datoteke = tar.getmembers()
        for zapis in datoteke:
            preveri(zapis.name)
            if zapis.issym() or zapis.islnk():
                preveri(zapis.linkname, zapis.issym())
            if not (zapis.isfile() or zapis.isdir() or zapis.islnk() or zapis.issym()):
                raise ValueError("VRSTA")
            tarfile.data_filter(zapis, cilj)
        # Ponovno preveri razrešene cilje po nastanku vsake povezave pnpm.
        tar.extractall(cilj, members=datoteke, filter="data")
    frontend = cilj / "frontend"
    if not (frontend / "server.js").is_file() or not (frontend / ".next/static").is_dir():
        raise ValueError("STANDALONE")


if __name__ == "__main__":
    try:
        razsiri(sys.argv[1], Path.cwd() / "runtime")
    except (OSError, ValueError, tarfile.TarError):
        sys.exit("Pregled ali razširitev artefakta ni uspela.")
