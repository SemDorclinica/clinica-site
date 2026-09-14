#!/usr/bin/env python3
"""Atualizador local: recebe somente arquivos, ativa atomicamente e reverte falhas.

Instalado pelo administrador, fora do Git consumido pela VPS. NÃ£o executa cÃ³digo
do branch publicado. Python Ã© ferramenta administrativa, nunca servidor web.
"""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tarfile
import tempfile
from urllib.request import urlopen

EXTENSOES = {'.html', '.css', '.png', '.svg', '.webp', '.jpg', '.jpeg', '.avif', '.woff2', '.txt', '.xml', '.ico'}

def preparar(pacote: bytes, destino: Path):
    if len(pacote) > 50_000_000:
        raise ValueError('Pacote acima de 50 MB')
    arquivos = {}
    with tarfile.open(fileobj=io.BytesIO(pacote)) as tar:
        for item in tar.getmembers():
            if len(arquivos)>1000: raise ValueError('Arquivos demais')
            if item.isdir(): continue
            caminho = PurePosixPath(item.name)
            if '\\' in item.name or not item.isfile() or caminho.is_absolute() or any(p in ('.', '..') or p.startswith('.') for p in caminho.parts):
                raise ValueError('Entrada insegura no pacote')
            if item.size > 5_000_000: raise ValueError('Arquivo acima de 5 MB')
            if item.name in arquivos: raise ValueError('Entrada duplicada')
            if item.name != 'manifesto-site.json' and (not item.name.startswith('publico/') or caminho.suffix not in EXTENSOES):
                raise ValueError('Arquivo fora da lista permitida')
            arquivos[item.name] = tar.extractfile(item).read()
    manifesto = json.loads(arquivos.pop('manifesto-site.json'))['arquivos']
    if set(arquivos) != {'publico/'+p for p in manifesto}:
        raise ValueError('Manifesto nÃ£o corresponde ao pacote')
    for nome, sha in manifesto.items():
        dados = arquivos['publico/'+nome]
        if hashlib.sha256(dados).hexdigest() != sha: raise ValueError('SHA-256 divergente')
    for obrigatorio in ('index.html', '404.html', 'robots.txt', 'sitemap.xml'):
        if obrigatorio not in manifesto: raise ValueError('Arquivo obrigatÃ³rio ausente')
    # Verificar antes de qualquer escrita. Nunca extractall em pacote remoto.
    for nome, dados in arquivos.items():
        alvo = destino / nome.removeprefix('publico/')
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_bytes(dados); alvo.chmod(0o644)

def trocar(www, alvo):
    temporario = www / 'current.next'
    temporario.unlink(missing_ok=True)
    temporario.symlink_to(alvo, target_is_directory=True)
    os.replace(temporario, www / 'current')

def conferir(base):
    for caminho in ('/', '/robots.txt', '/sitemap.xml', '/contato/'):
        with urlopen(base + caminho, timeout=8) as resposta:
            if resposta.status != 200 or not resposta.headers.get('Content-Security-Policy'):
                raise ValueError('VersÃ£o nÃ£o passou no teste HTTP/CSP')

def main():
    import fcntl  # VPS Linux; testes de preparar() tambÃ©m rodam no Windows.
    p=argparse.ArgumentParser()
    p.add_argument('--repo',type=Path,default=Path('/var/lib/clinica-site/repo'))
    p.add_argument('--www',type=Path,default=Path('/srv/clinica-site/www'))
    p.add_argument('--base',default='http://127.0.0.1:8080')
    p.add_argument('--rollback',help='SHA completo de uma versÃ£o local jÃ¡ conferida')
    a=p.parse_args(); a.www.mkdir(parents=True,exist_ok=True)
    with (a.www/'.atualizar.lock').open('w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if a.rollback:
            sha=a.rollback
        else:
            subprocess.run(['git','-C',str(a.repo),'fetch','origin','+refs/heads/publicado:refs/remotes/origin/publicado'],check=True,timeout=120)
            sha=subprocess.check_output(['git','-C',str(a.repo),'rev-parse','origin/publicado'],text=True).strip()
        if len(sha)!=40 or any(c not in '0123456789abcdef' for c in sha): raise ValueError('SHA invÃ¡lido')
        destino=a.www/'releases'/sha
        if not destino.exists():
            if a.rollback: raise ValueError('Rollback exige versÃ£o local existente')
            pacote=subprocess.check_output(['git','-C',str(a.repo),'archive',sha],timeout=60)
            destino.parent.mkdir(parents=True,exist_ok=True)
            stage=Path(tempfile.mkdtemp(prefix='.stage-',dir=destino.parent))
            try:
                preparar(pacote,stage)
                # mkdtemp cria 0700; o nginx UID 101 precisa atravessar a pasta.
                stage.chmod(0o755)
                stage.rename(destino)
            finally:
                if stage.exists(): shutil.rmtree(stage)
        atual=a.www/'current'
        anterior=os.readlink(atual) if atual.is_symlink() else None
        novo='releases/'+sha
        if anterior == novo:
            conferir(a.base); print('VersÃ£o atual jÃ¡ conferida:',sha); return
        trocar(a.www,novo)
        try:
            conferir(a.base)
        except Exception:
            if anterior: trocar(a.www,anterior)
            else: atual.unlink(missing_ok=True)
            raise
        print('VersÃ£o ativa:',sha)

if __name__ == '__main__': main()
