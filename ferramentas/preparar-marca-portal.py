"""Reutiliza a marca original do site no pacote privado, sem dependências de CDN."""
from pathlib import Path
import runpy
import shutil

raiz = Path(__file__).resolve().parents[1]
runpy.run_path(str(raiz / 'ferramentas/baixar-fontes.py'), run_name='__main__')
destino = raiz / 'portal/marca'
destino.mkdir(parents=True, exist_ok=True)
shutil.copyfile(raiz / 'estatico/img/logo.png', destino / 'logo.png')
shutil.copyfile(raiz / 'estatico/css/marca.css', destino / 'cores.css')
for nome in ('plex-sans-400.woff2', 'plex-sans-600.woff2'):
    shutil.copyfile(raiz / 'estatico/fontes' / nome, destino / nome)
shutil.copyfile(raiz / 'estatico/fontes/OFL.txt', destino / 'OFL.txt')
print('Marca original e fontes conferidas preparadas para o portal.')
