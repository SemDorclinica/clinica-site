"""Build the catalog from verified media. Never marks unrendered lessons ready."""
import hashlib,json,shutil,sys
from pathlib import Path
root=Path(__file__).parent
target=root.parents[1]/'portal/profissional/treinamento/desktop'
(target/'videos').mkdir(parents=True,exist_ok=True)
catalog=[]
for a in json.loads((root/'lessons.json').read_text(encoding='utf8')):
    movie=root/'videos'/(a['id']+'.mp4')
    stamp=movie.with_suffix('.mp4.sha256')
    if not stamp.exists():continue
    digest=hashlib.sha256(movie.read_bytes()).hexdigest()
    assert stamp.read_text()==digest
    shutil.copy2(movie,target/'videos'/(digest+'.mp4'))
    catalog.append({'Id':a['id'],'Titulo':a['title'],'Categoria':a['category'],'Descricao':a['chapters'][0]['Texto'].split('. ',1)[1].split('. ')[0]+'.','Telas':[a['id']],'Funcoes':a['functions'],'Capitulos':a['chapters'],'Duracao':a['duration'],'Sha256':digest})
text=json.dumps(catalog,ensure_ascii=False,indent=2)
(target/'catalogo.json').write_text(text,encoding='utf8')
if len(sys.argv)>1:
    (Path(sys.argv[1])/'src/Clinica.Desktop.Shell/Treinamento/catalogo.json').write_text(text,encoding='utf8')
print(f'{len(catalog)} aulas exportadas. Executar o gate --completo antes de publicar.')
