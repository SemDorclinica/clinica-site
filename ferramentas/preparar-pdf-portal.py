"""PDF.js local, versão travada no package-lock; sem CDN nem serviço externo."""
from pathlib import Path
import shutil

raiz = Path(__file__).resolve().parents[1]
origem = raiz / 'node_modules/pdfjs-dist'
if not (origem / 'build/pdf.min.mjs').is_file():
    raise SystemExit('Execute npm ci antes de preparar o visualizador de PDF do portal.')
destino = raiz / 'portal/profissional/pdfjs'
destino.mkdir(parents=True, exist_ok=True)
for nome in ('pdf.min.mjs', 'pdf.worker.min.mjs'):
    shutil.copyfile(origem / 'build' / nome, destino / nome)
for pasta in ('cmaps', 'standard_fonts'):
    shutil.copytree(origem / pasta, destino / pasta, dirs_exist_ok=True)
shutil.copyfile(origem / 'LICENSE', destino / 'LICENSE')
print('Visualizador PDF preparado localmente.')
