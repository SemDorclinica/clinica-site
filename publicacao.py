"""Regras de publicação e SEO, compartilhadas pelo build, CI e testes."""
from pathlib import Path
from datetime import date
import hashlib
import json
import re
import struct
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET
from dados import clinica as c

RAIZ = Path(__file__).resolve().parent

def aprovacao_pagina(arquivo):
    registros = json.loads((RAIZ / 'dados/validacoes.json').read_text(encoding='utf-8'))
    item = registros['paginas'].get(arquivo.name)
    if item and item['sha256'] == hashlib.sha256(arquivo.read_bytes().replace(b'\r\n', b'\n')).hexdigest():
        return {'data': registros['data'], **item}
    return None

def bloqueios():
    # Obrigatórios independem de sua presença no HTML. Redes sociais, CNES e
    # coordenadas opcionais não são inventados para satisfazer um robô.
    obrigatorios = [c.NOME, c.CNPJ, c.REGISTRO_CRM_PJ, c.EMAIL, c.MEDICO['nome'], c.MEDICO['crm'],
                   c.ENCARREGADO['nome'], c.ENCARREGADO['email'], c.MAPS]
    # None nos dois campos representa omissão editorial explícita. Se qualquer
    # qualificação for cadastrada para anúncio, exigir o par completo.
    qualificacoes = [c.MEDICO['rqe'], c.MEDICO['especialidades']]
    if any(valor is not None for valor in qualificacoes):
        obrigatorios.extend(qualificacoes)
    erros = [str(p) for p in c.pendentes(obrigatorios)]
    for valor in obrigatorios:
        if not isinstance(valor, c.Pendente) and (not isinstance(valor, str) or not valor.strip()):
            erros.append('Identificação obrigatória vazia ou inválida')
    for email in (c.EMAIL, c.ENCARREGADO['email']):
        if not isinstance(email, c.Pendente) and not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
            erros.append('E-mail inválido')
    return erros

def checar_seo(saida):
    from verificar import Leitor
    erros, descricoes, urls = [], set(), set()
    for arquivo in sorted(saida.rglob('*.html')):
        rel = arquivo.relative_to(saida).as_posix()
        texto = arquivo.read_text(encoding='utf-8')
        leitor = Leitor(); leitor.feed(texto)
        caminho = '/' if rel == 'index.html' else '/' + rel.removesuffix('index.html')
        if rel == '404.html':
            if leitor.robots != 'noindex, follow': erros.append('404 precisa de noindex')
            continue
        canonical = c.BASE + caminho
        if leitor.canonical != canonical: erros.append(f'{rel}: canonical incorreta')
        urls.add(canonical)
        if leitor.descricao in descricoes: erros.append(f'{rel}: descrição duplicada')
        descricoes.add(leitor.descricao)
        for propriedade in ('og:title','og:description','og:url','og:image','og:image:alt'):
            if not re.search(r'<meta property="'+propriedade+r'" content="[^"]+"',texto):
                erros.append(f'{rel}: falta {propriedade}')
        if len(re.findall(r'<title>',texto)) != 1: erros.append(f'{rel}: title ausente/duplicado')
        if not leitor.robots or 'index' not in leitor.robots: erros.append(f'{rel}: robots ausente')
        for href in re.findall(r'(?:href|src)="([^"]+)"',texto):
            if '#' in href and href.startswith(('/', '#')):
                url=urlsplit(href); alvo=saida/url.path.lstrip('/') if url.path else arquivo
                if alvo.is_dir(): alvo=alvo/'index.html'
                if alvo.is_file() and url.fragment and f'id="{url.fragment}"' not in alvo.read_text(encoding='utf-8'):
                    erros.append(f'{rel}: âncora ausente {href}')
    try:
        root=ET.parse(saida/'sitemap.xml')
        locs=[n.text for n in root.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
        if set(locs)!=urls or len(locs)!=len(urls): erros.append('Sitemap deve conter exatamente as URLs canônicas públicas')
        for n in root.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}lastmod'):
            if date.fromisoformat(n.text)>date.today(): erros.append('Sitemap: data futura')
    except (ET.ParseError, OSError, ValueError): erros.append('Sitemap inválido')
    icone=saida/'estatico/img/icone-96.png'
    if not icone.exists() or struct.unpack('>II',icone.read_bytes()[16:24])!=(96,96):
        erros.append('Favicon quadrado 96×96 ausente/inválido')
    from seo import auditar
    erros.extend(auditar(saida)['erros'])
    return erros

def escrever_manifesto(saida):
    # Fora do document root; usado para validar o pacote antes de ativá-lo.
    itens={p.relative_to(saida).as_posix():hashlib.sha256(p.read_bytes()).hexdigest()
           for p in sorted(saida.rglob('*')) if p.is_file()}
    (RAIZ/'manifesto-site.json').write_text(json.dumps({'arquivos':itens},indent=2)+'\n',encoding='utf-8')
