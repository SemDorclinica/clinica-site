"""Dependências visuais locais, versões fixas; sem pip/npm no site."""
from pathlib import Path
from urllib.request import urlopen
import hashlib
import json

RAIZ = Path(__file__).resolve().parents[1]
DESTINO = RAIZ / 'estatico/fontes'

def main():
    manifesto = json.loads((DESTINO / 'manifesto.json').read_text(encoding='utf-8'))
    for nome, item in manifesto.items():
        destino = DESTINO / nome
        dados = destino.read_bytes() if destino.exists() else urlopen(item['url'], timeout=30).read()
        if hashlib.sha256(dados).hexdigest() != item['sha256']:
            raise SystemExit(f'Integridade da fonte falhou: {nome}')
        destino.write_bytes(dados)
        print(f'{nome}: {len(dados)} bytes, SHA-256 conferido')

if __name__ == '__main__':
    main()
