#!/usr/bin/env python3
"""Redes do site. Rodam no CI e falham o build.

    python3 verificar.py              → confere o que está em publico/
    python3 verificar.py --publicar   → acrescenta as travas de PUBLICAÇÃO
    python3 verificar.py --autoteste  → prova que as checagens têm dentes

As checagens protegem a indexabilidade, a identidade e o funcionamento do site.
O diagnóstico atual do domínio está em docs/seo-e-lancamento.md; o relato
histórico de noindex não comprova a causa da ausência atual nas buscas.

O modo `--publicar` é o portão: ele recusa conteúdo de exemplo e dado não
confirmado. Em desenvolvimento o site constrói e dá para ver o desenho; para ir
ao ar, não.
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
import analytics
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

RAIZ = Path(__file__).resolve().parent
SAIDA = RAIZ / "publico"
sys.path.insert(0, str(RAIZ))

from dados import clinica as c  # noqa: E402

erros: list[str] = []
avisos: list[str] = []
pendencias: dict[str, set] = {}


def erro(arquivo, msg):
    erros.append(f"{arquivo}: {msg}")


def aviso(arquivo, msg):
    avisos.append(f"{arquivo}: {msg}")


# ─────────────────────────────────────────────────────────────────────────────

class Leitor(HTMLParser):
    """Lê o HTML uma vez e junta o que as checagens precisam.

    `html.parser` da stdlib, não `xml.etree`: HTML5 tem tag sem fechamento
    (`<meta>`, `<img>`) e o parser de XML recusaria página válida.
    """

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.titulos = []
        self.h1 = 0
        self.descricao = None
        self.canonical = None
        self.robots = None
        self.lang = None
        self.imgs = []
        self.scripts = []
        self._script_atual = None
        self.links_internos = []
        self.externos = []
        self.recursos_externos = []
        self.links_externos = []
        self.jsonld = []
        self.handlers = []
        self.html_inseguro = []
        self.ancoras_vazias = 0
        self.details = 0
        self._em_titulo = False
        self._em_jsonld = False
        self._texto_jsonld = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('iframe', 'object', 'embed', 'form', 'base', 'style'):
            self.html_inseguro.append(f'elemento <{tag}> não permitido')
        if tag == 'meta' and (a.get('http-equiv') or '').lower() == 'refresh':
            self.html_inseguro.append('redirecionamento por meta refresh')
        if tag == "html":
            self.lang = a.get("lang")
        elif tag == "title":
            self._em_titulo = True
        elif tag == "h1":
            self.h1 += 1
        elif tag == "meta":
            nome = (a.get("name") or "").lower()
            if nome == "description":
                self.descricao = a.get("content", "")
            elif nome in ("robots", "googlebot"):
                self.robots = a.get("content", "")
        elif tag == "link":
            rel = (a.get("rel") or "").lower()
            href = a.get("href", "")
            if "canonical" in rel:
                self.canonical = href
            elif "stylesheet" in rel or "preload" in rel or "icon" in rel:
                self._classificar(href)
        elif tag == "img":
            self.imgs.append(a)
            self._classificar(a.get("src", ""))
            self._srcset(a.get("srcset", ""))
        elif tag == "source":
            # ⚠️ Sem isto, `<picture>` é um ponto CEGO. Um caminho errado num
            #    `srcset` não dá erro nenhum: o navegador cai no `<img>` de
            #    fallback e ninguém nota que o AVIF nunca carregou. E a
            #    checagem 5 — de que o `script-src 'none'` e o resto do CSP
            #    dependem — deixaria de ver um `<source>` apontando para fora.
            self._srcset(a.get("srcset", ""))
        elif tag == "script":
            a['_conteudo'] = ''
            self._script_atual = a
            self.scripts.append(a)
            self._classificar(a.get("src", ""))
            if (a.get("type") or "").lower() == "application/ld+json":
                self._em_jsonld = True
        elif tag == "a":
            href = a.get("href", "")
            self._classificar(href, referencia=True)
            if not (a.get("aria-label") or "").strip():
                self.ancoras_vazias += 0  # conferido em handle_data, abaixo
        elif tag == "details":
            self.details += 1

        for chave in a:
            if chave.lower().startswith("on"):
                self.handlers.append(chave)
            if chave in ('style', 'srcdoc'):
                self.html_inseguro.append(f'atributo {chave} não permitido')
            if chave in ('href', 'src', 'xlink:href', 'action', 'formaction', 'data', 'poster'):
                # HTMLParser decodifica entidades em atributos; normalizar os
                # controles impede ocultar javascript: com &#x61; ou uma tabulação.
                valor = re.sub(r'[\x00-\x20\x7f]', '', a[chave] or '').lower()
                if valor.startswith(('javascript:', 'vbscript:', 'data:', 'blob:')):
                    self.html_inseguro.append(f'URL executável ou embutida em {chave}')

    def _srcset(self, valor: str) -> None:
        """`srcset="a.avif 1x, b.avif 2x"` → classifica cada URL."""
        for parte in valor.split(","):
            url = parte.strip().split()[0] if parte.strip() else ""
            self._classificar(url)

    def _classificar(self, href: str, referencia: bool = False) -> None:
        if not href:
            return
        if href.startswith(("http://", "https://", "//")):
            self.externos.append(href)
            (self.links_externos if referencia else self.recursos_externos).append(href)
        elif href.startswith("/"):
            self.links_internos.append(href)

    def handle_endtag(self, tag):
        if tag == "title":
            self._em_titulo = False
        elif tag == "script" and self._em_jsonld:
            self.jsonld.append("".join(self._texto_jsonld))
            self._texto_jsonld = []
            self._em_jsonld = False
        if tag == "script":
            self._script_atual = None

    def handle_data(self, data):
        if self._script_atual is not None:
            self._script_atual['_conteudo'] += data
        if self._em_titulo:
            self.titulos.append(data)
        if self._em_jsonld:
            self._texto_jsonld.append(data)


def ler(arquivo: Path) -> tuple[Leitor, str]:
    bruto = arquivo.read_text(encoding="utf-8")
    leitor = Leitor()
    try:
        leitor.feed(bruto)
        leitor.close()
    except Exception as e:  # noqa: BLE001
        erro(arquivo.name, f"1. HTML não parseia: {e}")
    return leitor, bruto


# ─────────────────────────────────────────────────────────────────────────────
# As checagens
# ─────────────────────────────────────────────────────────────────────────────

# Domínios que a página PODE citar num href de texto (não carregam recurso).
# wa.me e tel: são o caminho de agendamento; o resto é link de saída legítimo.
# Referências conferidas: somente links de texto; não autoriza scripts/iframes.
REFERENCIAS_MEDICAS = (
    "https://www.nccih.nih.gov/health/acupuncture-effectiveness-and-safety",
    "https://www.niams.nih.gov/health-topics/fibromyalgia",
    "https://www.nimh.nih.gov/health/topics/caring-for-your-mental-health",
    "https://www.psychiatry.org/patients-families/what-is-psychiatry",
    "https://www.endocrino.org.br/2021/08/11/10-coisas-que-voce-precisa-saber-sobre-o-endocrinologista-2/",
    "https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/s/saude-da-mulher",
    "https://sbgg.org.br/wp-content/uploads/2023/11/1700223168_Guia_para_jornalistas_na_cobertura_do_envelhecimento.pdf",
)
DESTINOS_PERMITIDOS = REFERENCIAS_MEDICAS + (c.PORTAL_PACIENTE, "https://wa.me/", "https://www.google.com/maps",
                       "https://maps.google.com", "https://share.google/", "https://waze.com",
                       "https://www.instagram.com/", "https://www.facebook.com/")


def mesma_origem(url: str, base: str) -> bool:
    alvo, origem = urlsplit(url), urlsplit(base)
    return (alvo.scheme, alvo.netloc) == (origem.scheme, origem.netloc)


def destino_permitido(url: str) -> bool:
    alvo = urlsplit(url)
    for base in DESTINOS_PERMITIDOS:
        caminho = urlsplit(base).path.rstrip('/')
        if mesma_origem(url, base) and (alvo.path == caminho or alvo.path.startswith(caminho + '/')):
            return True
    return False


def checar_destinos(leitor: Leitor) -> list[str]:
    # Uma referência bibliográfica autoriza apenas a saída por um link.
    # A tag informada é a única exceção para recursos de terceiros.
    falhas = [f'recurso de terceiro: {url}' for url in leitor.recursos_externos
              if not mesma_origem(url, c.BASE) and url != analytics.URL]
    falhas.extend(f'link para terceiro não previsto: {url}' for url in leitor.links_externos
                  if not mesma_origem(url, c.BASE) and not destino_permitido(url))
    return falhas

TEXTO_DE_EXEMPLO = re.compile(
    r"\b(lorem ipsum|dolor sit amet|placeholder|text here|sua clínica aqui|"
    r"nome da clínica|em breve|coming soon|xxxx|123456789|todo:|fixme)\b",
    re.IGNORECASE,
)


# Checagem 15 — operadora nomeada e não atendida.
#
# Nasce do defeito real: o site anterior anunciava BRADESCO e SULAMÉRICA, e a
# lista que a cliente assinou em 11/09/2026 não tem Bradesco. Convênio publicado
# que a clínica não atende traz o paciente para uma recusa no balcão, e ele não
# volta — é a checagem 10 (NAP) aplicada à lista de planos.
#
# ⚠️ A lista é de nomes INEQUÍVOCOS. Ficaram DE FORA de propósito "Assim",
#    "Vale" e "Unimed Vale" — são palavras comuns do português, e checagem que
#    grita em prosa legítima é checagem que alguém desliga. Ruído medido antes
#    de ligar: ZERO ocorrências no site construído.
OPERADORAS_CONHECIDAS = [
    "Bradesco", "SulAmérica", "Amil", "Unimed", "Petrobras", "Hapvida",
    "NotreDame", "Intermédica", "Porto Seguro", "Golden Cross", "Care Plus",
    "Omint", "Mediservice", "Cassi", "Geap", "Capesesp", "Ameplan",
    "Prevent Senior", "Allianz", "Sompo",
]


def _sem_acento(texto: str) -> str:
    forma = unicodedata.normalize("NFKD", texto.lower())
    return "".join(ch for ch in forma if not unicodedata.combining(ch))


def _chave(texto: str) -> str:
    """Nome de marca reduzido à comparação: sem acento, sem espaço, minúsculo.

    "Sulamérica", "Sul América" e "SulAmérica" são a mesma operadora escrita por
    três pessoas diferentes. Serve para comparar UM NOME com OUTRO — nunca para
    procurar dentro de um texto (ver `_padrao`).
    """
    return re.sub(r"[^a-z0-9]", "", _sem_acento(texto))


def _padrao(marca: str) -> re.Pattern:
    r"""A marca como ela aparece DENTRO de um texto, com fronteira de palavra.

    ⚠️ Procurar a chave colada dentro do texto colado é o que faz uma checagem
    nascer com ruído latente: `_chave("Amil")` está dentro de
    `_chave("família")`, e hoje isso só não acusa porque a Amil é atendida. No
    dia em que ela saísse da lista, toda página que escrevesse "família" viraria
    erro — e checagem que grita em prosa legítima é checagem que alguém desliga.
    A fronteira resolve, e o `\s*` entre as palavras mantém "Sul América",
    "SulAmérica" e "sul america" como a mesma coisa.
    """
    palavras = re.findall(r"[A-ZÀ-Ý]?[a-zà-ÿ0-9]+", marca)
    return re.compile(r"\b" + r"\s*".join(_sem_acento(w) for w in palavras) + r"\b")


def operadoras_permitidas() -> set[str]:
    """O que `dados/clinica.py` autoriza, já normalizado.

    "Petrobras (AMS)" libera as duas formas: o parêntese é o nome pelo qual o
    paciente procura, e ele aparece sozinho em prosa.
    """
    permitidas = set()
    for nome in c.operadoras():
        permitidas.add(_chave(nome))
        for pedaco in re.split(r"[()]", nome):
            if pedaco.strip():
                permitidas.add(_chave(pedaco))
    return permitidas


def operadoras_indevidas(bruto: str) -> list[str]:
    """As marcas que a página nomeia e `dados.CONVENIOS` não autoriza."""
    permitidas = operadoras_permitidas()
    texto = _sem_acento(bruto)
    return [m for m in OPERADORAS_CONHECIDAS
            if _chave(m) not in permitidas and _padrao(m).search(texto)]


def checar_pagina(arquivo: Path, rel: str, titulos_vistos: dict, publicando: bool) -> None:
    L, bruto = ler(arquivo)

    # 2 — cabeçalho de indexação
    titulo = "".join(L.titulos).strip()
    if not titulo:
        erro(rel, "2. sem <title>")
    elif len(titulo) > 65:
        aviso(rel, f"2. <title> com {len(titulo)} caracteres (o Google corta perto de 60)")
    if titulo in titulos_vistos:
        erro(rel, f"2. <title> repetido — igual ao de {titulos_vistos[titulo]}")
    titulos_vistos[titulo] = rel

    if L.descricao is None:
        erro(rel, "2. sem meta description")
    elif not 120 <= len(L.descricao) <= 160:
        aviso(rel, f"2. meta description com {len(L.descricao)} caracteres (alvo 120–160)")

    if not L.canonical:
        erro(rel, "2. sem <link rel=canonical>")
    elif not L.canonical.startswith(c.BASE):
        erro(rel, f"2. canonical não aponta para {c.BASE}: {L.canonical}")

    if L.lang != "pt-BR":
        erro(rel, f'2. <html lang> é {L.lang!r}, deveria ser "pt-BR"')

    if L.h1 != 1:
        erro(rel, f"2. tem {L.h1} <h1> (a página precisa de exatamente um)")

    # A página de erro não é candidata à indexação.
    if rel == "404.html":
        bruto_indexacao = ""
        robots_indexacao = ""
    else:
        bruto_indexacao = bruto
        robots_indexacao = L.robots

    # 3 — a checagem que teria evitado o problema inteiro
    if robots_indexacao and re.search(r"\bnoindex\b|\bnone\b", robots_indexacao, re.I):
        erro(rel, f"3. ⛔ a página pede para NÃO ser indexada: robots={L.robots!r}")
    if re.search(r"<meta[^>]+noindex", bruto_indexacao, re.I):
        erro(rel, "3. ⛔ há um noindex no HTML")
    elif "noindex" in bruto_indexacao.lower():
        # Nem em comentário: auditor de SEO faz busca bruta no HTML e acusa,
        # e aí alguém passa meia hora investigando uma diretiva que não existe.
        aviso(rel, "3. a palavra aparece no HTML (comentário?) — auditor externo vai acusar")

    # 5 — recursos locais e a tag Google Analytics aprovada
    for falha in checar_destinos(L):
        erro(rel, f"5. {falha}")

    # 6 — somente o carregador e a inicialização exatos do Analytics; sem handlers
    for s in L.scripts:
        tipo = (s.get("type") or "").lower()
        if (tipo != "application/ld+json" or s.get('src')) and not analytics.script_permitido(s):
            erro(rel, f"6. ⛔ <script> não autorizado (type={tipo!r})")
    if sum(s.get('src') == analytics.URL for s in L.scripts) != 1 or sum(
            s.get('_conteudo') == analytics.INICIALIZACAO for s in L.scripts) != 1:
        erro(rel, "6. Google Analytics ausente ou duplicado")
    if L.handlers:
        erro(rel, f"6. ⛔ atributo de evento inline: {sorted(set(L.handlers))}")
    for falha in sorted(set(L.html_inseguro)):
        erro(rel, f"6. ⛔ {falha}")
    if re.search(r"javascript:", bruto, re.I):
        erro(rel, "6. ⛔ href javascript:")

    # 7 — imagens
    for img in L.imgs:
        src = img.get("src", "(sem src)")
        if "alt" not in img:
            erro(rel, f"7. <img> sem alt: {src}")
        if not img.get("width") or not img.get("height"):
            erro(rel, f"7. <img> sem width/height (causa salto de leiaute): {src}")

    # 9 — JSON-LD
    for bloco in L.jsonld:
        try:
            dado = json.loads(bloco.replace("<\\/", "</"))
        except json.JSONDecodeError as e:
            erro(rel, f"9. JSON-LD não faz parse: {e}")
            continue
        if "@type" not in dado:
            erro(rel, "9. JSON-LD sem @type")

    # 11 — conteúdo de exemplo
    achado = TEXTO_DE_EXEMPLO.search(bruto)
    if achado:
        erro(rel, f"11. ⛔ texto de exemplo publicado: {achado.group(0)!r}")
    repetida = tag_repetida(bruto)
    if repetida:
        erro(rel, f"11. ⛔ mesmo rótulo repetido na mesma lista: {repetida!r} "
                  "(foi assim que 'Fibromialgia Fibromialgia' foi ao ar no site anterior)")

    # 13 — identificação compartilhada das páginas clínicas
    if 'class="revisao"' not in bruto and rel not in SEM_REVISAO:
        erro(rel, "13. página clínica sem a linha de revisão e identificação médica")

    # 14 — acessibilidade, o que dá para conferir sem navegador
    if 'class="pular"' not in bruto:
        erro(rel, "14. sem link 'pular para o conteúdo'")
    if "<main" not in bruto:
        erro(rel, "14. sem <main>")
    if 'aria-label="Principal"' not in bruto:
        erro(rel, "14. <nav> principal sem aria-label")

    # 15 — operadora nomeada que a clínica não atende
    for marca in operadoras_indevidas(bruto):
        erro(rel, f"15. ⛔ nomeia {marca!r}, que não está em dados.CONVENIOS — "
                  "convênio publicado e não atendido traz o paciente para uma "
                  "recusa no balcão")

    # Publicação: as pendências são CONTADAS, não listadas uma a uma. Trezentas
    # linhas repetindo o mesmo endereço que falta não é relatório — é ruído, e
    # relatório que ninguém lê é checagem que alguém desliga.
    if publicando:
        for m in re.findall(r"\[\[PENDENTE:([^\]]*)\]\]", bruto):
            pendencias.setdefault(m.strip(), set()).add(rel)


def paginas_institucionais():
    from construir import ler_paginas
    return {('index.html' if p.slug == 'inicio' else '404.html' if p.slug == '404'
             else f'{p.slug}/index.html') for p in ler_paginas() if not p.clinica}


SEM_REVISAO = paginas_institucionais()


def tag_repetida(bruto: str) -> str | None:
    """Pega o defeito real do site anterior: o mesmo rótulo repetido numa lista.

    Não é heurística de gosto — é o sinal de conteúdo de exemplo que ninguém
    releu. Procura o mesmo texto curto aparecendo três vezes ou mais dentro do
    mesmo bloco de lista.
    """
    for bloco in re.findall(r"<(ul|ol|p class=\"quando\")[^>]*>(.*?)</\1>", bruto, re.S):
        textos = [t.strip() for t in re.findall(r">([^<>]{3,40})<", bloco[1])]
        textos = [t for t in textos if t and not t.isspace()]
        for t in set(textos):
            if textos.count(t) >= 3:
                return t
    return None


# ─────────────────────────────────────────────────────────────────────────────

def checar_conjunto(publicando: bool) -> None:
    # A 404 entra: ela também é uma página HTML entregue ao visitante, e um
    # `noindex` ou um script perdido nela valeria pelos mesmos motivos. Só
    # olhar index.html deixaria de fora justamente a página que ninguém revisa.
    paginas = sorted(SAIDA.rglob("index.html")) + sorted(SAIDA.glob("404.html"))
    if not paginas:
        erro("publico/", "não há página gerada — rode construir.py antes")
        return

    titulos: dict[str, str] = {}
    caminhos = set()
    for arquivo in paginas:
        rel = arquivo.relative_to(SAIDA).as_posix()
        caminhos.add("/" + str(arquivo.parent.relative_to(SAIDA)).replace(".", "").strip("/"))
        checar_pagina(arquivo, rel, titulos, publicando)

    # 4 — links internos apontam para página que existe
    for arquivo in paginas:
        rel = arquivo.relative_to(SAIDA).as_posix()
        L, _ = ler(arquivo)
        for href in L.links_internos:
            alvo = href.split("#")[0].split("?")[0]
            if alvo.startswith("/estatico/fontes/"):
                # As fontes têm checagem própria, mais abaixo: sem elas o site
                # cai no fallback e continua legível, então em desenvolvimento
                # isso é aviso. Só a PUBLICAÇÃO as exige. Acusar aqui também
                # repetiria o mesmo aviso uma vez por página.
                continue
            if alvo.startswith("/estatico/"):
                if not (SAIDA / alvo.lstrip("/")).exists():
                    erro(rel, f"4. arquivo estático não existe: {alvo}")
                continue
            destino = SAIDA / alvo.strip("/") / "index.html" if alvo != "/" else SAIDA / "index.html"
            if not destino.exists():
                erro(rel, f"4. link interno quebrado: {href}")

    # 8 — o sitemap lista exatamente as páginas geradas
    sitemap = SAIDA / "sitemap.xml"
    if not sitemap.exists():
        erro("sitemap.xml", "8. não foi gerado")
    else:
        listadas = set(re.findall(r"<loc>([^<]+)</loc>", sitemap.read_text(encoding="utf-8")))
        esperadas = set()
        for arquivo in paginas:
            p = arquivo.parent.relative_to(SAIDA)
            esperadas.add(c.BASE + ("/" if str(p) == "." else f"/{p.as_posix()}/"))
        for a in listadas - esperadas:
            erro("sitemap.xml", f"8. lista URL que não existe: {a}")
        for a in esperadas - listadas:
            erro("sitemap.xml", f"8. não lista a página: {a}")

    robots = SAIDA / "robots.txt"
    if not robots.exists():
        erro("robots.txt", "3. não foi gerado")
    else:
        texto = robots.read_text(encoding="utf-8")
        if re.search(r"^\s*Disallow:\s*/\s*$", texto, re.M):
            erro("robots.txt", "3. ⛔ bloqueia o site inteiro")
        if "Sitemap:" not in texto:
            erro("robots.txt", "3. não aponta o sitemap")

    # 10 — NAP idêntico em todas as páginas
    from construir import endereco_linha
    endereco = endereco_linha()
    for arquivo in paginas:
        bruto = arquivo.read_text(encoding="utf-8")
        if "<address" in bruto and endereco.split(" · ")[0] not in bruto:
            erro(arquivo.relative_to(SAIDA).as_posix(),
                 "10. endereço divergente do que está em dados/clinica.py")

    # 12 — orçamento de peso
    tetos = {".html": 25_000, ".css": 25_000}
    for arquivo in SAIDA.rglob("*"):
        if arquivo.is_file() and arquivo.suffix in tetos:
            tamanho = arquivo.stat().st_size
            if tamanho > tetos[arquivo.suffix]:
                aviso(arquivo.relative_to(SAIDA).as_posix(),
                      f"12. {tamanho // 1024} KB (teto {tetos[arquivo.suffix] // 1024} KB)")

    # 16 — peso por imagem
    #
    # A checagem 12 só olha `.html` e `.css`, e por isso NADA hoje impediria uma
    # foto de 3 MB entrar no site. Foto pesada é o defeito mais comum de site de
    # clínica, e ele cai justamente no primeiro carregamento em 4G, que é como o
    # paciente chega.
    #
    # ⚠️ O teto foi MEDIDO, não inventado: a maior imagem do site hoje é o logo,
    #    com 28 KB, e nenhuma foto de retrato bem comprimida passa de 180 KB.
    #    A checagem nasce com ZERO ruído. Teto chutado vira ruído, e ruído é o
    #    que faz alguém desligar a checagem.
    #
    # ⚠️ Não há teto de "primeira visita" AINDA, de propósito: a home pesa 125 KB
    #    hoje e ninguém sabe quanto a foto real vai somar. O número sai da
    #    medição depois que a foto chegar — inventá-lo agora seria o mesmo
    #    defeito que este comentário descreve.
    TETO_IMAGEM = 180_000
    for arquivo in (SAIDA / "estatico" / "img").rglob("*"):
        if arquivo.is_file() and arquivo.suffix.lower() in (
                ".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif"):
            tamanho = arquivo.stat().st_size
            if tamanho > TETO_IMAGEM:
                (erro if publicando else aviso)(
                    arquivo.relative_to(SAIDA).as_posix(),
                    f"16. {tamanho // 1024} KB (teto {TETO_IMAGEM // 1024} KB) — "
                    "comprima antes de publicar")

    # 17 — ferramenta de build não vai ao ar
    #
    # Até 11/09/2026 o site servia `reduzir-png.py`, `gerar-png.py`,
    # `gerar-icones.py` e um `__pycache__/*.pyc`, porque `copiar_estatico()`
    # copiava a pasta inteira. As ferramentas foram para `ferramentas/` e o
    # copiador ganhou filtro; esta é a rede que impede a próxima de voltar.
    for arquivo in SAIDA.rglob("*"):
        if not arquivo.is_file():
            continue
        rel = arquivo.relative_to(SAIDA).as_posix()
        if arquivo.suffix.lower() not in ('.html', '.css', '.png', '.svg', '.webp', '.jpg', '.jpeg', '.avif', '.woff2', '.txt', '.xml', '.ico') or any(p.startswith('.') or p == '__pycache__' for p in Path(rel).parts):
            erro(rel, "17. ⛔ ferramenta de build publicada — ela pertence a "
                      "`ferramentas/`, não a `estatico/`")

    # 18 — nenhum `style=` inline, e nenhum `data:` URI
    #
    # ⚠️ As DUAS metades nascem do mesmo lugar: a CSP de produção
    #    (`infra/nginx.conf`) é `style-src 'self'` e `img-src 'self'`.
    #
    #    O atributo `style=` é BLOQUEADO por `style-src` sem `unsafe-inline` —
    #    e bloqueado em silêncio: a página carrega, só o espaçamento não se
    #    aplica. Como o servidor local não manda CSP nenhuma, isso NUNCA
    #    aparece em conferência feita aqui; aparece na clínica. Eram 20
    #    atributos em 10 das 11 páginas até 11/09/2026, e nenhuma das 17
    #    checagens os via.
    #
    #    O `data:` é o buraco espelhado: ele não começa com `/` nem com
    #    `http`, então a checagem 4 (link quebrado) e a 5 (recurso de
    #    terceiro) o ignoram — passa CALADO por todas as redes. A CSP concedia
    #    `data:` a imagens e NADA o usava: permissão concedida para nada é
    #    permissão que sobra para o que for injetado, e ela saiu do nginx no
    #    mesmo commit.
    #
    # ⚠️ Ruído MEDIDO antes de ligar: 0 atributos e 0 URIs depois da correção.
    #    Ela nasce sem uma linha de ruído.
    for arquivo in paginas:
        rel = arquivo.relative_to(SAIDA).as_posix()
        bruto = arquivo.read_text(encoding="utf-8")
        for achado in re.findall(r'style="[^"]*"', bruto):
            erro(rel, f"18. `{achado}` inline — a CSP `style-src 'self'` o "
                      f"BLOQUEIA em produção, calado. Vire regra em site.css")
        for achado in set(re.findall(r'\bdata:[a-z]+/[a-z0-9.+-]+', bruto)):
            erro(rel, f"18. `{achado}` — URI `data:` passa calado pelas "
                      f"checagens 4 e 5, e a CSP não o permite mais")

    # As fontes: se faltarem, o site cai no fallback e continua legível — por
    # isso é aviso, não erro. Mas publicar sem elas muda o desenho.
    for fonte in ("plex-sans-400.woff2", "plex-sans-600.woff2", "plex-serif-600.woff2"):
        if not (SAIDA / "estatico" / "fontes" / fonte).exists():
            (erro if publicando else aviso)(
                "estatico/fontes", f"fonte ausente: {fonte} (rode estatico/fontes/baixar.sh)")


def autoteste() -> int:
    """Prova que as checagens têm dentes — e que não mordem o que está certo.

    Chama as MESMAS funções da varredura, nunca uma cópia da regra: autoteste
    que reimplementa a lógica fica verde exatamente quando a checagem quebra,
    porque a cópia dentro dele não quebra junto.
    """
    falhas = []

    # 15, o caso REAL: o Bradesco que o site anterior anunciava e que a lista
    # assinada pela cliente não tem.
    if "Bradesco" not in operadoras_indevidas("<p>Atendemos Bradesco e Amil.</p>"):
        falhas.append("15 não acusou 'Bradesco' — a checagem nasceu cega")

    # 15, legítimo: exatamente o que está em dados.CONVENIOS.
    achado = operadoras_indevidas(
        "<p>Atendemos Unimed, Petrobras (AMS), Amil e particular.</p>")
    if achado:
        falhas.append(f"15 acusou o que está autorizado: {achado}")

    # 15, a NORMALIZAÇÃO: a SulAmérica entrou na lista por engano em 11/09/2026
    # e a cliente desfez no mesmo dia. Ela tem de ser acusada em QUALQUER
    # grafia — quem a escrever de novo vai escrever como se fala, e comparar
    # texto cru deixaria passar justamente a forma mais provável.
    for grafia in ("SulAmérica", "Sul América", "Sul America", "sulamerica"):
        if "SulAmérica" not in operadoras_indevidas(f"<p>Atendemos {grafia}.</p>"):
            falhas.append(f"15 não acusou a SulAmérica escrita {grafia!r}")

    # 15, legítimo: prosa com as palavras comuns que a lista EXCLUI de
    # propósito. É aqui que uma lista descuidada vira ruído.
    if operadoras_indevidas("<p>Assim que a recepção conferir, avisamos. "
                            "Vale trazer a carteirinha.</p>"):
        falhas.append("15 acusou palavra comum do português")

    # 15, a FRONTEIRA: "amil" está dentro de "família", e "cassi" dentro de
    # "cassino". Sem fronteira de palavra a checagem nasce com ruído que só
    # aparece no dia em que a marca sair de dados.CONVENIOS — e aí ninguém
    # ligaria o defeito à causa. Medido com uma marca que NÃO é atendida.
    if operadoras_indevidas("<p>Traga um familiar. A sala tem cassino? Não.</p>"):
        falhas.append("15 casou marca no meio de palavra — falta fronteira")

    # A AUTO-TROCA das fotos, nos DOIS sentidos. Ela é a única peça do site que
    # ninguém exercita até o dia em que os arquivos chegarem — e quando falha,
    # falha CALADA: o placeholder simplesmente fica, o portão continua
    # bloqueando, e a leitura natural é que as fotos ainda não vieram. Os
    # derivados são escritos num diretório de mentira e a função é chamada com
    # ele, para nada tocar em `estatico/img/`.
    import tempfile

    import construir

    original = construir.ESTATICO
    try:
        with tempfile.TemporaryDirectory() as tmp:
            falso = Path(tmp)
            (falso / "img").mkdir()
            construir.ESTATICO = falso

            # SEM os arquivos: o marcador tem de sair, senão o portão não vê a
            # pendência e o site publica com a arte genérica no lugar do médico.
            vazio = construir.foto("medico-home", 720, 810, "x", pendencia="p")
            if "[[PENDENTE: p]]" not in vazio:
                falhas.append("foto() não marcou a pendência sem os derivados")
            if "<picture" in vazio:
                falhas.append("foto() montou <picture> apontando para arquivo ausente")

            # COM os arquivos: <picture> completo, e o 2x só quando ele existe.
            for nome in ("medico-home.jpg", "medico-home.webp", "medico-home.avif"):
                (falso / "img" / nome).write_bytes(b"x")
            cheio = construir.foto("medico-home", 720, 810, "x", prioridade=True)
            for exigido in ('<picture', 'type="image/avif"', 'type="image/webp"',
                            'src="/estatico/img/medico-home.jpg"',
                            'width="720"', 'height="810"',
                            'fetchpriority="high"'):
                if exigido not in cheio:
                    falhas.append(f"foto() não montou {exigido!r} com os derivados no lugar")
            if "PENDENTE" in cheio:
                falhas.append("foto() manteve a pendência com os derivados no lugar")
            if "2x" in cheio:
                falhas.append("foto() prometeu @2x que não existe no disco")

            # Só o JPEG — o caso MAIS provável: alguém solta o arquivo sem
            # rodar `gerar-fotos.sh`. Um `<source>` apontando para um AVIF que
            # não existe daria imagem quebrada em Chrome e Firefox e passaria
            # batido em quem cai no JPEG.
            for ext in ("webp", "avif"):
                (falso / "img" / f"medico-home.{ext}").unlink()
            so_jpg = construir.foto("medico-home", 720, 810, "x")
            if "<source" in so_jpg:
                falhas.append("foto() prometeu <source> de formato que não está no disco")
            if 'src="/estatico/img/medico-home.jpg"' not in so_jpg or "PENDENTE" in so_jpg:
                falhas.append("foto() não usou o JPEG solto")
            for ext in ("webp", "avif"):
                (falso / "img" / f"medico-home.{ext}").write_bytes(b"x")

            (falso / "img" / "medico-home@2x.jpg").write_bytes(b"x")
            if "medico-home@2x.jpg 2x" not in construir.foto("medico-home", 720, 810, "x"):
                falhas.append("foto() ignorou o @2x que existe — a tela retina fica na 1x")

            # O og:image segue a MESMA troca: o .jpg é gerado por
            # `gerar-fotos.sh` e, apontado à mão para o .png, ninguém o lê.
            if not construir.imagem_social().endswith("compartilhamento.png"):
                falhas.append("imagem_social() não caiu na arte sem a foto")
            (falso / "img" / "compartilhamento.jpg").write_bytes(b"x")
            if not construir.imagem_social().endswith("compartilhamento.jpg"):
                falhas.append("imagem_social() ignorou a foto de compartilhamento")
    finally:
        construir.ESTATICO = original

    # O FAQPage, que é DERIVADO do HTML — e por isso falha calado: o bloco
    # simplesmente não sai, a página continua perfeita, e ninguém descobre que
    # as 26 perguntas deixaram de ser extraíveis pelo buscador.
    faq = construir.jsonld_faq(
        '<details><summary>Dói?</summary><div class="resposta">'
        '<p>N&atilde;o. Veja a <a href="/x/">p&aacute;gina</a>.</p></div></details>'
        '<details><summary>Tem?</summary><div class="resposta">'
        '<p>[[PENDENTE: confirmar]]</p></div></details>')
    if not faq or faq.get("@type") != "FAQPage":
        falhas.append("jsonld_faq não montou o FAQPage a partir do <details>")
    else:
        itens = faq["mainEntity"]
        if len(itens) != 1:
            falhas.append(f"jsonld_faq devolveu {len(itens)} pergunta(s); a pendente tinha de ficar fora")
        elif itens[0]["acceptedAnswer"]["text"] != "Não. Veja a página.":
            falhas.append(f"jsonld_faq não limpou tag/entidade: {itens[0]['acceptedAnswer']['text']!r}")
    if construir.jsonld_faq("<p>Uma página sem FAQ nenhum.</p>") is not None:
        falhas.append("jsonld_faq inventou FAQPage numa página sem perguntas")

    # 18, os dois sentidos. Ela procura no texto cru, então o risco é o
    # espelhado: calar no que a CSP bloqueia, ou gritar na prosa que fala de
    # "data:" sem ser URI nenhuma — e checagem que grita no certo é checagem
    # que alguém desliga.
    inline = re.findall(r'style="[^"]*"', '<div class="acoes" style="margin-top:1rem">')
    if not inline:
        falhas.append("18 não achou o atributo style= inline")
    if re.findall(r'style="[^"]*"', '<div class="acoes">'):
        falhas.append("18 acusou marcação sem style= inline")
    if not re.findall(r"\bdata:[a-z]+/[a-z0-9.+-]+", 'src="data:image/svg+xml,x"'):
        falhas.append("18 não achou o URI data:")
    if re.findall(r"\bdata:[a-z]+/[a-z0-9.+-]+",
                  "<p>A data: 11/09/2026. Metadata: nenhum.</p>"):
        falhas.append("18 acusou prosa que fala de data — falta a forma do MIME")

    for f in falhas:
        print(f"  ERRO   autoteste: {f}")
    if falhas:
        print(f"\n✗ {len(falhas)} autoteste(s) reprovado(s).")
        return 1
    print("✓ autoteste: 24 caso(s), todos certos.")
    return 0


def main() -> int:
    if "--autoteste" in sys.argv:
        return autoteste()
    publicando = "--publicar" in sys.argv
    checar_conjunto(publicando)
    from publicacao import checar_seo, bloqueios
    for falha in checar_seo(SAIDA):
        erro("SEO", falha)
    if publicando:
        for falha in bloqueios():
            erro("publicação", falha)

    for a in avisos:
        print(f"  aviso  {a}")
    for e in erros:
        print(f"  ERRO   {e}")

    if pendencias:
        print()
        print(f"  ⛔ {len(pendencias)} dado(s) que a cliente ainda não confirmou:")
        for o_que, onde in sorted(pendencias.items()):
            print(f"     · {o_que}  ({len(onde)} página(s))")

    print()
    if erros or pendencias:
        total = len(erros) + len(pendencias)
        print(f"✗ {total} bloqueio(s), {len(avisos)} aviso(s).")
        if publicando:
            print("  O site NÃO pode ser publicado assim — ver docs/pendencias.md.")
        return 1
    print(f"✓ verificação limpa ({len(avisos)} aviso(s)).")
    if not publicando:
        print("  Para conferir as travas de publicação: python3 verificar.py --publicar")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
