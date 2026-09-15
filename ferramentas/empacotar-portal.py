"""Artefato do portal, separado dos arquivos institucionais de publico/."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

raiz = Path(__file__).resolve().parents[1]
destino = raiz / "artifacts" / "portal-release"
destino.mkdir(parents=True, exist_ok=True)
arquivos = ["index.html", "portal.css", "portal.js"]
hashes = {}
for nome in arquivos:
    origem = raiz / "portal" / nome
    shutil.copyfile(origem, destino / nome)
    hashes[nome] = hashlib.sha256(origem.read_bytes()).hexdigest()
manifesto = {
    "contrato": 1,
    "repositorio": "lucaszaous-creator/clinica-site",
    "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=raiz, text=True).strip(),
    "alteracoes_locais": bool(subprocess.check_output(["git", "status", "--porcelain", "--", "portal"], cwd=raiz, text=True).strip()),
    "arquivos": hashes,
}
(destino / "manifesto.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=2), encoding="utf-8")
print("Portal empacotado em", destino)
