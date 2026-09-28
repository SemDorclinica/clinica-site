"""Validate content hashes and coverage; --completo is the production release gate."""
import hashlib,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
media=root/'portal/profissional/treinamento/desktop'
planned={line.split('|',1)[0] for line in (root/'ferramentas/treinamento-desktop/roteiros.txt').read_text(encoding='utf-8-sig').splitlines() if line.strip()}
catalog=json.loads((media/'catalogo.json').read_text(encoding='utf8'))
seen=set()
for lesson in catalog:
    key=lesson['Id'];assert key not in seen,f'Duplicate lesson: {key}';seen.add(key)
    assert key in planned and lesson['Telas']==[key]
    file=media/'videos'/f"{lesson['Sha256']}.mp4"
    assert file.is_file(),f'Missing media: {key}'
    assert hashlib.sha256(file.read_bytes()).hexdigest()==lesson['Sha256'],f'Changed media: {key}'
    assert 0<lesson['Duracao']<1800 and lesson['Capitulos']
    assert all(0<=c['Inicio']<lesson['Duracao'] for c in lesson['Capitulos'])
missing=sorted(planned-seen)
print(f'{len(seen)} aulas verificadas; {len(missing)} aguardando produção.')
if '--completo' in sys.argv:
    assert not missing,'Publicação bloqueada: faltam '+', '.join(missing)
