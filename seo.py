"""Auditoria do HTML entregue ao buscador: identidade, descoberta e estrutura."""
from collections import deque
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
from dados import clinica as c


class Documento(HTMLParser):
    def __init__(self, texto):
        super().__init__(convert_charrefs=True)
        self.links = set()
        self.links_conteudo = set()
        self.ids = []
        self.titulos = []
        self.textos = []
        self._principal = False
        self._nav = 0
        self._script = 0
        self.feed(texto)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'main': self._principal = True
        if tag == 'nav': self._nav += 1
        if tag == 'script': self._script += 1
        if 'id' in a: self.ids.append(a['id'])
        if self._principal and re.fullmatch(r'h[1-6]', tag): self.titulos.append(int(tag[1]))
        if tag == 'a':
            href = a.get('href', '')
            url = urlsplit(href)
            if url.path.startswith('/') and not url.netloc:
                self.links.add(url.path)
                if self._principal and not self._nav:
                    self.links_conteudo.add(url.path)

    def handle_endtag(self, tag):
        if tag == 'main': self._principal = False
        if tag == 'nav': self._nav -= 1
        if tag == 'script': self._script -= 1

    def handle_data(self, data):
        if self._principal and not self._script: self.textos.append(data)


def auditar(saida: Path):
    erros, paginas = [], {}
    for arquivo in sorted(saida.rglob('*.html')):
        if arquivo.name == '404.html': continue
        rel = arquivo.relative_to(saida).as_posix()
        caminho = '/' if rel == 'index.html' else '/' + rel.removesuffix('index.html')
        texto = arquivo.read_text(encoding='utf-8')
        doc = Documento(texto)
        try:
            blocos = [json.loads(x) for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', texto, re.S)]
        except json.JSONDecodeError:
            erros.append(f'{caminho}: JSON-LD inválido')
            blocos = []
        if any(not isinstance(b, dict) for b in blocos):
            erros.append(f'{caminho}: formato de JSON-LD inesperado')
            blocos = [b for b in blocos if isinstance(b, dict)]
        canonical = c.BASE + caminho
        clinic = [b for b in blocos if b.get('@id') == c.BASE + '/#clinica']
        if len(clinic) != 1 or any(clinic[0].get(k) != v for k, v in {
            'name': c.NOME, 'telephone': c.TELEFONE['e164'], 'email': c.EMAIL,
            'hasMap': c.MAPS, 'url': c.BASE+'/'}.items()):
            erros.append(f'{caminho}: identidade da clínica divergente')
        elif clinic[0].get('address', {}).get('postalCode') != c.ENDERECO['cep']:
            erros.append(f'{caminho}: endereço estruturado divergente')
        nodes = [b for b in blocos if b.get('@id') == canonical+'#pagina']
        if len(nodes) != 1 or nodes[0].get('url') != canonical or nodes[0].get('isPartOf', {}).get('@id') != c.BASE+'/#website':
            erros.append(f'{caminho}: página sem entidade canônica ligada ao site')
        if len(doc.ids) != len(set(doc.ids)): erros.append(f'{caminho}: IDs duplicados')
        if not doc.titulos or doc.titulos[0] != 1 or doc.titulos.count(1) != 1:
            erros.append(f'{caminho}: hierarquia deve começar por um único H1')
        if any(b > a+1 for a, b in zip(doc.titulos, doc.titulos[1:])):
            erros.append(f'{caminho}: salto na hierarquia de títulos')
        title = re.search(r'<title>(.*?)</title>', texto, re.S)
        if not title or c.NOME not in title.group(1): erros.append(f'{caminho}: marca ausente do title')
        if not re.search(r'<meta name="robots" content="index, follow, max-image-preview:large">', texto):
            erros.append(f'{caminho}: indexação pública não está liberada')
        if len(arquivo.read_bytes()) > 80000: erros.append(f'{caminho}: HTML ultrapassa orçamento de 80 KB')
        if caminho == '/':
            h1 = re.search(r'<h1[^>]*>(.*?)</h1>', texto, re.S)
            site = [b for b in blocos if b.get('@type') == 'WebSite']
            if not h1 or h1.group(1) != c.NOME or len(site) != 1 or site[0].get('name') != c.NOME:
                erros.append('Home: nome deve coincidir no H1 e WebSite')
        paginas[caminho] = {'title': title.group(1) if title else '', 'bytes': arquivo.stat().st_size,
                            'links': sorted(doc.links), 'links_conteudo': sorted(doc.links_conteudo)}
    distancias, fila = {'/': 0}, deque(['/'])
    while fila:
        caminho = fila.popleft()
        for alvo in paginas.get(caminho, {}).get('links', []):
            if alvo in paginas and alvo not in distancias:
                distancias[alvo] = distancias[caminho] + 1
                fila.append(alvo)
    mapa = set(paginas.get('/mapa-do-site/', {}).get('links_conteudo', []))
    for caminho, pagina in paginas.items():
        pagina['cliques_desde_inicio'] = distancias.get(caminho)
        if caminho not in distancias: erros.append(f'{caminho}: página órfã')
        elif distancias[caminho] > 3: erros.append(f'{caminho}: mais de três cliques desde a home')
        if caminho not in mapa: erros.append(f'{caminho}: ausente do mapa HTML')
        if caminho not in ('/', '/mapa-do-site/') and not any(caminho in p['links_conteudo'] for origem,p in paginas.items() if origem not in (caminho, '/mapa-do-site/')):
            erros.append(f'{caminho}: falta link contextual em outra página')
    css = saida / 'estatico/css/site.css'
    if css.stat().st_size > 25000: erros.append('CSS ultrapassa orçamento de 25 KB')
    return {'paginas': paginas, 'erros': erros}


if __name__ == '__main__':
    raiz = Path(__file__).resolve().parent
    resultado = auditar(raiz / 'publico')
    pasta = raiz / 'artifacts'; pasta.mkdir(exist_ok=True)
    (pasta / 'auditoria-seo.json').write_text(json.dumps(resultado, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f"SEO: {len(resultado['paginas'])} páginas, {len(resultado['erros'])} erro(s).")
    for erro in resultado['erros']: print(erro)
    raise SystemExit(bool(resultado['erros']))
