"""Ensaio em CI: publicar duas versões, falhar uma e fazer rollback real."""
from pathlib import Path
import os, subprocess, tempfile, shutil, json, hashlib

RAIZ=Path(__file__).resolve().parents[1]
WWW=Path(os.environ['SITE_WWW'])
def run(args,cwd=None,ok=True):
    p=subprocess.run(args,cwd=cwd,text=True,capture_output=True)
    if ok and p.returncode: raise RuntimeError(p.stderr+p.stdout)
    return p

with tempfile.TemporaryDirectory() as temp:
    temp=Path(temp); origin=temp/'origin'; origin.mkdir()
    run(['git','init','-b','publicado'],origin)
    run(['git','config','user.email','ci@example.invalid'],origin)
    run(['git','config','user.name','CI'],origin)
    shutil.copytree(RAIZ/'publico',origin/'publico')
    def commit(label):
        manifest={'arquivos':{p.relative_to(origin/'publico').as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in (origin/'publico').rglob('*') if p.is_file()}}
        (origin/'manifesto-site.json').write_text(json.dumps(manifest))
        run(['git','add','.'],origin);run(['git','commit','-m',label],origin)
        return run(['git','rev-parse','HEAD'],origin).stdout.strip()
    first=commit('versao 1')
    client=temp/'client';run(['git','clone',str(origin),str(client)])
    cmd=['python3',str(RAIZ/'infra/atualizar.py'),'--repo',str(client),'--www',str(WWW),
         '--socket',str(Path(os.environ['SITE_SOCKET_DIR'])/'nginx.sock')]
    run(cmd);assert os.readlink(WWW/'current')=='releases/'+first
    contato=origin/'publico/contato/index.html';saved=contato.read_bytes();contato.unlink()
    commit('versao defeituosa: contato ausente')
    assert run(cmd,ok=False).returncode!=0
    assert os.readlink(WWW/'current')=='releases/'+first
    contato.write_bytes(saved)
    home=origin/'publico/index.html';home.write_bytes(home.read_bytes()+b'\n<!-- segunda versao -->\n')
    second=commit('versao 2');run(cmd)
    assert os.readlink(WWW/'current')=='releases/'+second
    run(cmd+['--rollback',first]);assert os.readlink(WWW/'current')=='releases/'+first
    # Deploy automático: o pacote chega pronto (git archive feito no GitHub), sem Git na VPS.
    home.write_bytes(home.read_bytes()+b'\n<!-- terceira versao -->\n');third=commit('versao 3')
    pacote=temp/'publicado.tar';run(['git','archive','-o',str(pacote),third],origin)
    semgit=[c for c in cmd if c not in ('--repo',str(client))]
    run(semgit+['--pacote',str(pacote),'--sha',third]);assert os.readlink(WWW/'current')=='releases/'+third
    assert run(semgit+['--pacote',str(pacote),'--sha','x'*40],ok=False).returncode!=0
    assert os.readlink(WWW/'current')=='releases/'+third
    print('Deploy: primeira publicação, atualização, rollback automático e manual e pacote do deploy automático OK')
