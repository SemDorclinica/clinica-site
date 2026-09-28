#!/usr/bin/env python3
"""Gera HTML/CSS estáticos com Python da biblioteca padrão.

Use python construir.py --limpar para reconstruir publico/.
O servidor de produção entrega somente os arquivos gerados.
"""

from __future__ import annotations

import html
import hashlib
import json
import re
import shutil
import sys
import unicodedata
import analytics
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
sys.path.insert(0, str(RAIZ))

from dados import clinica as c  # noqa: E402

SAIDA = RAIZ / "publico"
CONTEUDO = RAIZ / "conteudo"
MODELOS = RAIZ / "modelos"
ESTATICO = RAIZ / "estatico"


# ─────────────────────────────────────────────────────────────────────────────
# Leitura do conteúdo
# ─────────────────────────────────────────────────────────────────────────────

class Pagina:
    """Uma página do site: metadados no topo do arquivo, corpo em HTML abaixo."""

    def __init__(self, arquivo: Path, meta: dict, corpo: str):
        self.arquivo = arquivo
        self.meta = meta
        self.corpo = corpo
        self.slug = meta.get("slug", arquivo.stem)
        self.titulo = meta.get("titulo", "")
        self.descricao = meta.get("descricao", "")
        self.tipo = meta.get("tipo", "institucional")
        self.menu = meta.get("menu", "")
        self.rotulo = meta.get("rotulo", self.titulo.split(" | ")[0])
        self.pai = meta.get("pai", "")
        self.ordem = int(meta.get("ordem", "999"))
        self.prioridade = meta.get("prioridade", "0.7")
        # Data editorial explícita: nunca usar a data do build como atualização.
        self.atualizacao = meta.get("atualizacao", "")
        if self.atualizacao:
            quando = date.fromisoformat(self.atualizacao)
            if quando.isoformat() != self.atualizacao or quando > date.today():
                raise ValueError(f"{arquivo.name}: atualização editorial inválida")

    @property
    def caminho(self) -> str:
        """O caminho na URL. A raiz é '/', o resto é '/slug/' com barra final."""
        if self.slug == "inicio":
            return "/"
        if self.slug == "404":
            return "/404.html"   # o nginx a serve como error_page, sem barra
        return f"/{self.slug}/"

    @property
    def url(self) -> str:
        return c.BASE + self.caminho

    @property
    def destino(self) -> Path:
        if self.slug == "inicio":
            return SAIDA / "index.html"
        if self.slug == "404":
            return SAIDA / "404.html"
        return SAIDA / f"{self.slug}/index.html"

    @property
    def no_sitemap(self) -> bool:
        """A 404 fica FORA do sitemap: submeter uma página de erro para
        indexação é pedir que o buscador a mostre a alguém."""
        return self.slug != "404"

    @property
    def clinica(self) -> bool:
        """Página de conteúdo médico — exige a linha de revisão do CFM."""
        return self.tipo == "clinica"


def ler_paginas() -> list[Pagina]:
    paginas = []
    for arquivo in sorted(CONTEUDO.rglob("*.html")):
        texto = arquivo.read_text(encoding="utf-8")
        if "\n---\n" not in texto:
            raise SystemExit(f"{arquivo}: falta o separador '---' entre metadados e corpo")
        cabecalho, corpo = texto.split("\n---\n", 1)
        meta = {}
        for linha in cabecalho.splitlines():
            linha = linha.strip()
            if not linha or linha.startswith("#"):
                continue
            if ":" not in linha:
                raise SystemExit(f"{arquivo}: metadado sem ':' → {linha!r}")
            chave, valor = linha.split(":", 1)
            meta[chave.strip()] = valor.strip()
        paginas.append(Pagina(arquivo, meta, corpo.strip()))

    vistos = {}
    for p in paginas:
        if p.slug in vistos:
            raise SystemExit(f"slug repetido {p.slug!r}: {p.arquivo} e {vistos[p.slug]}")
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", p.slug):
            raise SystemExit(f"slug inválido: {p.slug!r}")
        vistos[p.slug] = p.arquivo
    for p in paginas:
        if p.pai and (p.pai not in vistos or p.pai == p.slug):
            raise SystemExit(f"{p.slug}: página pai inválida")
    return paginas


# ─────────────────────────────────────────────────────────────────────────────
# Substituição no modelo
#
# `{{ chave }}` troca pelo valor. Não há laço nem condicional de propósito: no
# dia em que o modelo precisar de lógica, a lógica vem para cá, onde ela é
# Python de verdade e dá para ler.
# ─────────────────────────────────────────────────────────────────────────────

def render(modelo: str, valores: dict) -> str:
    def troca(m):
        chave = m.group(1).strip()
        if chave not in valores:
            raise SystemExit(f"modelo usa {{{{ {chave} }}}} e o gerador não define essa chave")
        return str(valores[chave])

    resultado = re.sub(r"\{\{([^}]+)\}\}", troca, modelo)
    sobrou = re.findall(r"\{\{[^}]*\}\}", resultado)
    if sobrou:
        raise SystemExit(f"sobrou marcador no HTML gerado: {sobrou}")
    return resultado


def T(texto) -> str:
    """Escapa para HTML. Todo texto que vem de `dados/` passa por aqui.

    Mesmo argumento do `Paginas.T` do Clinica.Web: nome de uma letra porque
    aparece em toda interpolação, e a regra é não ter exceção.
    """
    return html.escape(str(texto), quote=True)


# ─────────────────────────────────────────────────────────────────────────────
# Dados derivados
# ─────────────────────────────────────────────────────────────────────────────

def endereco_linha() -> str:
    e = c.ENDERECO
    partes = [str(e["logradouro"])]
    if e["complemento"]:
        partes.append(str(e["complemento"]))
    partes += [str(e["bairro"]), f"{e['cidade']}/{e['uf']}"]
    return " · ".join(partes)


_DIA_PT = {"Monday": "segunda", "Tuesday": "terça", "Wednesday": "quarta",
           "Thursday": "quinta", "Friday": "sexta", "Saturday": "sábado",
           "Sunday": "domingo"}


def _hora_br(hhmm: str) -> str:
    """08:00 → "8h";  08:30 → "8h30". É como se lê horário em português."""
    h, m = hhmm.split(":")
    return f"{int(h)}h" if m == "00" else f"{int(h)}h{m}"


def horario_texto() -> str:
    """A frase do horário, derivada do que o JSON-LD também usa.

    Escrita à mão ao lado da estrutura, ela diria uma coisa para a pessoa e
    outra para o buscador no dia em que o horário mudasse — e o horário é o
    dado que mais muda numa clínica.
    """
    s = c.HORARIO_SEMANA
    dias = [_DIA_PT[d] for d in s["dias"]]
    faixa = (f"{dias[0].capitalize()} a {dias[-1]}" if len(dias) > 2
             else " e ".join(d.capitalize() for d in dias))
    frase = f'{faixa}, {_hora_br(s["abre"])} às {_hora_br(s["fecha"])}'
    return f'{frase} · {c.HORARIO_RESSALVA}' if c.HORARIO_RESSALVA else frase


def link_whatsapp(mensagem: str = "") -> str:
    # Pendente sai inteiro: mutilar o marcador ("[[PENDENTE:WhatsAppem55...]]")
    # faria a mesma pendência aparecer com dois nomes na lista de verificação, e
    # lista com a mesma coisa escrita de dois jeitos manda procurar duas.
    if isinstance(c.WHATSAPP["e164"], c.Pendente):
        return str(c.WHATSAPP["e164"])
    numero = str(c.WHATSAPP["e164"]).replace("+", "").replace(" ", "")
    if mensagem:
        from urllib.parse import quote
        return f"https://wa.me/{numero}?text={quote(mensagem)}"
    return f"https://wa.me/{numero}"


def telefone_link() -> str:
    if isinstance(c.TELEFONE["e164"], c.Pendente):
        return str(c.TELEFONE["e164"])
    return str(c.TELEFONE["e164"]).replace(" ", "")


def _area(nome: str, resumo: str, pagina: str = "") -> str:
    """Uma linha da lista de duas colunas (nome | o que é).

    A mesma `.area` que a página de especialidades já usava — antes de desenhar
    lista, procure a irmã dela. Duas listas da mesma suíte com caras diferentes
    fazem o leitor procurar a diferença que não existe.
    """
    # O caminho passa por T() como todo o resto: a regra do arquivo é "todo
    # texto que vem de dados/ escapa", e regra com exceção é regra que a
    # próxima linha esquece.
    titulo = f'<a href="{T(pagina)}">{T(nome)}</a>' if pagina else T(nome)
    return (f'      <article class="area">\n'
            f'        <h3>{titulo}</h3>\n'
            f'        <div><p>{T(resumo)}</p></div>\n'
            f'      </article>')


def blocos_especialidades() -> str:
    return "\n".join(_area(e["nome"], e["resumo"], e["pagina"]) for e in c.ESPECIALIDADES)


def blocos_servicos() -> str:
    # O conselho de cada um NÃO sai por linha: dois dos quatro diriam "CREFITO",
    # e crachá igual em quase toda linha não distingue nada. Quem responde por
    # cada serviço é assunto do texto da seção, uma vez.
    return "\n".join(_area(s["nome"], s["resumo"]) for s in c.SERVICOS)


def lista_convenios() -> str:
    """Os planos, num lugar só.

    A lista aparece na página de convênios e no início. Escrita à mão nos dois,
    divergiria na primeira mudança de contrato — e o paciente leria um plano no
    início e não o acharia na página que existe para responder isso. É o
    argumento do NAP aplicado à lista de convênios, e a checagem 15 o cobra.
    """
    linhas = []
    for plano in c.CONVENIOS:
        nota = (f' <span class="nota">{T(plano["observacao"])}</span>'
                if plano["observacao"] else "")
        linhas.append(f'      <li><span class="plano">{T(plano["nome"])}</span>{nota}</li>')
    return '    <ul class="planos lista-limpa">\n' + "\n".join(linhas) + "\n    </ul>"


def frase_convenios() -> str:
    """Os mesmos planos, no meio de uma frase.

    A home cita os convênios em prosa e a página de convênios os lista. Escrever
    a prosa à mão seria a SEGUNDA definição da lista — e a que ficaria para trás
    no dia em que um contrato mudasse, deixando a home anunciando um plano que a
    página ao lado não tem. As duas saem daqui.

    "Particular" entra em minúscula: não é marca, é forma de pagar, e com
    maiúscula no meio da frase ele se lê como o nome de mais uma operadora.
    """
    nomes = [p["nome"] if p["nome"] != "Particular" else "particular"
             for p in c.CONVENIOS]
    if len(nomes) == 1:
        return nomes[0]
    return ", ".join(nomes[:-1]) + " e " + nomes[-1]


def foto(nome: str, largura: int, altura: int, alt: str,
         *, prioridade: bool = False, pendencia: str = "") -> str:
    """`<picture>` quando os derivados existem; o placeholder enquanto não.

    É o que faz soltar os arquivos em `marca/fotos/` e rodar
    `ferramentas/gerar-fotos.sh` ser o ÚNICO passo: nenhum HTML precisa ser
    editado, e a pendência some do portão sozinha. O contrário — markup escrito
    à mão apontando para arquivo que não existe — quebraria a checagem 4 e
    obrigaria a editar as páginas duas vezes, uma agora e outra quando as fotos
    chegassem.

    AVIF e WebP entram só se o arquivo estiver lá. O `<img>` com o JPEG é o
    último filho e não é opcional: é ele que todo navegador entende, e é dele
    que saem `alt`, `width` e `height`, que a checagem 7 exige.
    """
    img = ESTATICO / "img"
    if not (img / f"{nome}.jpg").exists() and (img / f"{nome}.webp").exists():
        carga = 'fetchpriority="high"' if prioridade else 'loading="lazy"'
        return (f'<img src="/estatico/img/{nome}.webp" width="896" height="1152" '
                f'alt="{T(alt)}" decoding="async" {carga}>')
    if not (img / f"{nome}.jpg").exists():
        marcador = pendencia or "fotografia real"
        return (f'<img src="/estatico/img/consultorio.svg" width="{largura}" '
                f'height="{altura}" alt="[[PENDENTE: {marcador}]]">')

    def conjunto(ext: str) -> str:
        um = f"/estatico/img/{nome}.{ext}"
        dois = img / f"{nome}@2x.{ext}"
        return f"{um} 1x, /estatico/img/{nome}@2x.{ext} 2x" if dois.exists() else um

    fontes = "".join(
        f'\n      <source type="image/{ext}" srcset="{conjunto(ext)}">'
        for ext in ("avif", "webp") if (img / f"{nome}.{ext}").exists()
    )
    # A foto da abertura é o LCP da página: sem `lazy`, e com prioridade alta.
    # As de baixo da dobra carregam preguiçosamente — é o inverso, e trocar os
    # dois atrasa justamente a imagem que a pessoa vê primeiro.
    carga = ('decoding="async" fetchpriority="high"' if prioridade
             else 'decoding="async" loading="lazy"')
    return (f'<picture>{fontes}\n      '
            f'<img src="/estatico/img/{nome}.jpg" srcset="{conjunto("jpg")}" '
            f'width="{largura}" height="{altura}" alt="{T(alt)}" {carga}>\n    </picture>')


def imagem_social() -> str:
    """O `og:image` — o JPEG recortado da foto quando ele existe, senão a arte.

    Mesmo auto-troca do `foto()`, e pela mesma razão: `gerar-fotos.sh` escreve
    `compartilhamento.jpg` e o modelo apontava, fixo, para o `.png` de marca —
    o arquivo era gerado e NENHUMA página o lia. Dado gravado sem leitor, na
    variante em que o defeito não falha em lugar nenhum: o link no WhatsApp
    continua abrindo com a arte, e ninguém descobre que a foto nunca chegou lá.
    """
    if (ESTATICO / "img" / "compartilhamento.jpg").exists():
        return f"{c.BASE}/estatico/img/compartilhamento.jpg"
    return f"{c.BASE}/estatico/img/compartilhamento.png"


def nome_medico() -> str:
    """Como o nome é LIDO: com o tratamento na frente."""
    m = c.MEDICO
    return f'{m["tratamento"]} {m["nome"]}'


def nome_registro_medico() -> str:
    """Nome completo do cadastro, usado na identificação formal."""
    return f'{c.MEDICO["tratamento"]} {c.MEDICO["nome_registro"]}'


def registro_medico() -> str:
    """CRM e RQE derivados da fonte única de dados."""
    m = c.MEDICO
    registro = f'Médico · {T(m["crm"])}'
    if m['especialidades'] and m['rqe']:
        return f'{registro} · {T(m["especialidades"])} · {T(m["rqe"])}'
    return registro


def especialista_medico() -> str:
    """Apresenta somente o par de qualificação completo anunciado."""
    m = c.MEDICO
    if not m['rqe'] or not m['especialidades']:
        return ''
    return f'{T(m["rqe"])} — {T(m["especialidades"])}'


def credenciais_medico() -> str:
    """Apresenta registros, formação confirmada e áreas de atendimento sem equiparar cursos a especialidades."""
    m = c.MEDICO
    linhas = [
        ("Nome no registro", T(m["nome_registro"])),
        ("Registro profissional", T(m["crm"])),
    ]
    if qualificacao := especialista_medico():
        linhas.append(("Registro de especialista", qualificacao))
    for f in m["formacao"]:
        # Manter pós-graduações no cadastro até conferir enquadramento e RQE.
        if f["o_que"].startswith("Pós-graduação"):
            continue
        linhas.append(("Formação", f'{T(f["o_que"])} — {T(f["onde"])}'))
    for titulo in m["titulos"]:
        linhas.append(("Título", T(titulo)))
    # Áreas pessoais só são anunciadas como qualificação quando o registro
    # correspondente estiver confirmado. Serviços da clínica têm página própria.

    # O rótulo repetido some a partir da segunda linha do mesmo assunto: três
    # <dt> dizendo "Formação" em sequência é a mesma palavra ocupando espaço
    # três vezes sem distinguir nada — e a checagem 11 acusa rótulo repetido,
    # com razão, porque foi assim que o site anterior publicou "Fibromialgia"
    # cinco vezes.
    saida, anterior = [], None
    for rotulo, valor in linhas:
        dt = "" if rotulo == anterior else T(rotulo)
        saida.append(f'      <div><dt>{dt}</dt><dd>{valor}</dd></div>')
        anterior = rotulo
    return "\n".join(saida)


def assinatura_medica() -> str:
    """Identificação profissional compartilhada pelas páginas clínicas."""
    return (
        f'<p class="assinatura-medica">{T(c.MEDICO["titulo"])}: '
        f'<strong>{T(nome_registro_medico())}</strong> — {registro_medico()}</p>'
    )


def revisao(pagina: Pagina) -> str:
    if not pagina.clinica:
        return ""
    # Uma data de build não é revisão médica. A aprovação tem fonte e hash.
    from publicacao import aprovacao_pagina
    registro = aprovacao_pagina(pagina.arquivo)
    if not registro:
        return (f'<aside class="revisao"><p>Responsável técnico: {T(nome_registro_medico())} — '
            f'{registro_medico()}. Informação de caráter educativo; não substitui consulta.</p></aside>')
    quando = registro['data']
    return (f'<aside class="revisao"><p>Responsável técnico: '
            f'{T(nome_registro_medico())} — {registro_medico()}. '
            f'Validação informada em <time datetime="{T(quando)}">{T(_data_br(quando))}</time>.'
            '</p></aside>')



def _data_br(iso: str) -> str:
    try:
        a, m, d = iso.split("-")
        return f"{d}/{m}/{a}"
    except ValueError:
        return iso


# ─────────────────────────────────────────────────────────────────────────────
# JSON-LD
#
# Entidades da clínica e das páginas. Estruturas derivadas dos fatos confirmados;
# a marcação não garante painel, indexação ou apresentação especial na busca.
# ─────────────────────────────────────────────────────────────────────────────

def jsonld_clinica() -> dict:
    e = c.ENDERECO
    dado = {
        "@context": "https://schema.org",
        "@type": "MedicalClinic",
        "@id": f"{c.BASE}/#clinica",
        "name": c.NOME,
        "legalName": c.RAZAO_SOCIAL,
        "alternateName": c.NOMES_ALTERNATIVOS,
        "taxID": c.CNPJ,
        "url": c.BASE + "/",
        "logo": c.BASE + "/estatico/img/logo.png",
        "image": imagem_social(),
        "hasMap": c.MAPS,
        "address": {
            "@type": "PostalAddress",
            # Preservar complemento e endereço iguais aos apresentados ao paciente.
            "streetAddress": (f'{e["logradouro"]}, {e["complemento"]}'
                              if e["complemento"] else str(e["logradouro"])),
            "addressLocality": e["cidade"],
            "addressRegion": e["uf"],
            "postalCode": str(e["cep"]),
            "addressCountry": "BR",
        },
        "telephone": str(c.TELEFONE["e164"]),
        "email": str(c.EMAIL),
        # ⚠️ `medicalSpecialty` leva SÓ as especialidades médicas. Fisioterapia,
        # psicologia e reabilitação são profissões próprias, com conselho
        # próprio: declará-las como especialidade da clínica é afirmar, para o
        # buscador, um registro que elas não têm — a mesma regra da CFM
        # 2.336/2023 que divide a página em duas seções.
        "medicalSpecialty": [e["nome"] for e in c.ESPECIALIDADES],
        "availableService": [
            {"@type": "MedicalTherapy", "name": s["nome"]} for s in c.SERVICOS
        ],
        "areaServed": {"@type": "City", "name": "Macaé"},
        # ⚠️ SÓ a semana. "Sábado sob agendamento" não é horário de
        # funcionamento, e declará-lo aqui faria o mapa do Google anunciar a
        # clínica aberta num dia em que não há ninguém — o paciente com dor vai
        # até lá, encontra a porta fechada, e não volta. A ressalva é texto na
        # página, para gente ler.
        "openingHoursSpecification": [{
            "@type": "OpeningHoursSpecification",
            "dayOfWeek": c.HORARIO_SEMANA["dias"],
            "opens": c.HORARIO_SEMANA["abre"],
            "closes": c.HORARIO_SEMANA["fecha"],
        }],
    }
    if c.ENDERECO["latitude"] and c.ENDERECO["longitude"]:
        dado["geo"] = {
            "@type": "GeoCoordinates",
            "latitude": e["latitude"],
            "longitude": e["longitude"],
        }
    redes = [url for url in c.REDES.values() if isinstance(url, str) and url.startswith('https://')]
    if redes:
        dado["sameAs"] = redes
    return dado


def jsonld_medico() -> dict:
    m = c.MEDICO
    dado = {
        "@context": "https://schema.org",
        "@type": "Person",
        "@id": f"{c.BASE}/#medico",
        # Tratamento e nome são propriedades distintas no schema Person.
        "name": m['nome_registro'],
        "alternateName": m['nome'],
        "honorificPrefix": str(m["tratamento"]),
        # A especialidade AQUI é a DELE, não a da clínica — e ela ainda não foi
        # confirmada. A propriedade fica de fora enquanto isso: JSON-LD é lido
        # por máquina, e um marcador de pendência ali seria afirmar ao buscador
        # um texto que não é especialidade nenhuma. Quem segura a publicação é o
        # marcador na PÁGINA do médico, que é onde uma pessoa o lê.
        "worksFor": {"@id": f"{c.BASE}/#clinica"},
        "url": f"{c.BASE}/dr-gustavo-lacerda/",
        "image": f"{c.BASE}/estatico/img/medico-ficha-20260928.webp",
        "identifier": {"@type": "PropertyValue", "name": "CRM", "value": str(m["crm"])},
    }
    perfis = [url for url in m.get("perfis", {}).values()
              if isinstance(url, str) and url.startswith("https://")]
    if perfis:
        dado["sameAs"] = perfis
    return dado


def jsonld_migalhas(pagina: Pagina, titulo: str, paginas=None) -> dict | None:
    """Gera a mesma trilha usada na navegação visível, com rótulos já resolvidos."""
    if pagina.slug in ("inicio", "404"):
        return None
    itens = [{"@type": "ListItem", "position": 1, "name": "Início", "item": c.BASE + "/"}]
    pai = next((p for p in (paginas or []) if p.slug == pagina.pai), None)
    if pai:
        itens.append({"@type": "ListItem", "position": 2, "name": pai.rotulo, "item": pai.url})
    itens.append({"@type": "ListItem", "position": len(itens)+1, "name": titulo, "item": pagina.url})
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "@id": pagina.url + "#migalhas",
        "itemListElement": itens,
    }


def jsonld_pagina(pagina, titulo, descricao):
    tipos = {"a-clinica": "AboutPage", "contato": "ContactPage",
             "especialidades": "CollectionPage", "para-pacientes": "CollectionPage",
             "mapa-do-site": "CollectionPage", "dr-gustavo-lacerda": "ProfilePage"}
    dado = {"@context": "https://schema.org",
            "@type": tipos.get(pagina.slug, "MedicalWebPage" if pagina.clinica else "WebPage"),
            "@id": pagina.url + "#pagina", "url": pagina.url,
            "name": titulo, "description": descricao, "inLanguage": "pt-BR",
            "isPartOf": {"@id": c.BASE + "/#website"},
            "about": {"@id": c.BASE + "/#clinica"},
            "publisher": {"@id": c.BASE + "/#clinica"}}
    if pagina.slug != "inicio":
        dado["breadcrumb"] = {"@id": pagina.url + "#migalhas"}
    # ProfilePage exige DateTime no Google. Temos apenas o dia editorial:
    # mantê-lo no sitemap e não inventar hora para um campo opcional.
    if pagina.atualizacao and dado["@type"] != "ProfilePage":
        dado["dateModified"] = pagina.atualizacao
    if pagina.slug in ("inicio", "a-clinica", "contato", "dr-gustavo-lacerda"):
        dado["mainEntity"] = {"@id": c.BASE + ("/#medico" if pagina.slug == "dr-gustavo-lacerda" else "/#clinica")}
    if pagina.slug == "dr-gustavo-lacerda":
        dado["about"] = {"@id": c.BASE + "/#medico"}
    return dado


def indice_conteudo(corpo):
    """IDs e índice derivados dos títulos realmente visíveis."""
    itens, usados = [], set(re.findall(r'\bid="([^"]+)"', corpo))
    def titulo(match):
        atributos, texto = match.groups()
        id_existente = re.search(r'\bid="([^"]+)"', atributos)
        if id_existente:
            ancora = id_existente.group(1)
        else:
            base = unicodedata.normalize('NFKD', texto_puro(texto)).encode('ascii', 'ignore').decode().lower()
            base = re.sub(r'[^a-z0-9]+', '-', base).strip('-') or 'secao'
            ancora, numero = base, 2
            while ancora in usados:
                ancora = f'{base}-{numero}'; numero += 1
            usados.add(ancora)
            atributos += f' id="{ancora}"'
        itens.append(f'<li><a href="#{ancora}">{T(texto_puro(texto))}</a></li>')
        return f'<h2{atributos}>{texto}</h2>'
    corpo = re.sub(r'<h2([^>]*)>(.*?)</h2>', titulo, corpo, flags=re.S)
    indice = '<nav class="indice-pagina" aria-label="Nesta página"><p>Nesta página</p><ul>' + ''.join(itens) + '</ul></nav>'
    return corpo, indice if len(itens) > 1 else ''


GRUPOS = {
    "A clínica": ["inicio", "a-clinica", "dr-gustavo-lacerda"],
    "Especialidades e serviços": ["especialidades", "clinica-da-dor", "fibromialgia", "acupuntura", "psiquiatria", "geriatria", "endocrinologia", "ginecologia", "bloqueio-simpatico-venoso"],
    "Para pacientes": ["para-pacientes", "atendimento", "primeira-consulta", "convenios", "contato"],
    "Informações do site": ["acessibilidade", "politica-de-privacidade", "mapa-do-site"],
}


def mapa_html(paginas):
    por_slug = {p.slug: p for p in paginas}
    blocos = []
    for nome, slugs in GRUPOS.items():
        links = ''.join(f'<li><a href="{por_slug[s].caminho}">{T(por_slug[s].rotulo)}</a></li>' for s in slugs)
        blocos.append(f'<div><h2>{T(nome)}</h2><ul>{links}</ul></div>')
    return '<div class="mapa-site">' + ''.join(blocos) + '</div>'


def caminhos_relacionados(pagina, paginas):
    if pagina.slug in ("inicio", "404", "mapa-do-site"):
        return ''
    if pagina.slug in ("a-clinica", "dr-gustavo-lacerda"):
        slugs = ["a-clinica", "dr-gustavo-lacerda", "especialidades", "contato"]
    elif pagina.slug == "fibromialgia":
        slugs = ["clinica-da-dor", "especialidades", "primeira-consulta", "contato"]
    elif pagina.slug in GRUPOS["Especialidades e serviços"]:
        slugs = ["especialidades", "convenios", "primeira-consulta", "contato"]
    else:
        slugs = ["atendimento", "primeira-consulta", "convenios", "contato"]
    por_slug = {p.slug: p for p in paginas}
    links = ''.join(f'<li><a href="{por_slug[s].caminho}">{T(por_slug[s].rotulo)} <span aria-hidden="true">→</span></a></li>' for s in slugs if s != pagina.slug)
    return '<nav class="relacionados faixa" aria-label="Continue navegando"><p class="chapeu">Continue navegando</p><ul>' + links + '</ul></nav>'


def jsonld_faq(corpo: str) -> dict | None:
    """FAQPage derivado das perguntas e respostas visíveis. Perguntas com dados pendentes são omitidas. O schema não garante resultados destacados."""
    perguntas = []
    for bruto in re.findall(r"<details>(.*?)</details>", corpo, re.S):
        titulo = re.search(r"<summary>(.*?)</summary>", bruto, re.S)
        resposta = re.search(r'<div class="resposta">(.*?)</div>', bruto, re.S)
        if not (titulo and resposta):
            continue
        q, a = texto_puro(titulo.group(1)), texto_puro(resposta.group(1))
        if not q or not a or "[[PENDENTE" in q or "[[PENDENTE" in a:
            continue
        perguntas.append({
            "@type": "Question",
            "name": q,
            "acceptedAnswer": {"@type": "Answer", "text": a},
        })
    if not perguntas:
        return None
    return {"@context": "https://schema.org", "@type": "FAQPage",
            "mainEntity": perguntas}


def texto_puro(marcacao: str) -> str:
    """O texto que a PESSOA lê: sem tag, sem entidade e sem espaço sobrando.

    O `text` do schema.org é texto, não marcação — deixar `<a href=...>` ali
    faria o buscador exibir a tag crua na resposta destacada.
    """
    # ⚠️ O parâmetro NÃO se chama `html`: o módulo `html` é o que traz o
    #    `unescape`, e a variável local o apagaria dentro da função.
    limpo = re.sub(r"<[^>]+>", "", marcacao)
    return " ".join(html.unescape(limpo).split())


def bloco_jsonld(dados: list) -> str:
    saida = []
    for d in dados:
        if d is None:
            continue
        texto = json.dumps(d, ensure_ascii=False, indent=2)
        # `</script>` dentro de JSON fecharia a tag no parser do navegador.
        texto = texto.replace("</", "<\\/")
        saida.append(f'<script type="application/ld+json">{texto}</script>')
    return "\n".join(saida)


# ─────────────────────────────────────────────────────────────────────────────
# Montagem
# ─────────────────────────────────────────────────────────────────────────────

def menu(paginas: list[Pagina], atual: Pagina) -> str:
    itens = sorted((p for p in paginas if p.menu), key=lambda p: p.ordem)
    linhas = []
    for p in itens:
        marca = ' aria-current="page"' if p.slug == atual.slug else (' class="secao-atual"' if p.slug == atual.pai else "")
        linhas.append(f'<li><a href="{p.caminho}"{marca}>{T(p.menu)}</a></li>')
    linhas.append(f'<li><a class="portal-paciente" href="{T(c.PORTAL_PACIENTE)}">Portal do paciente</a></li>')
    return "\n".join(linhas)


def construir(limpar: bool = False) -> int:
    if limpar and SAIDA.exists():
        shutil.rmtree(SAIDA)
    SAIDA.mkdir(exist_ok=True)

    paginas = ler_paginas()
    base = (MODELOS / "base.html").read_text(encoding="utf-8")
    rodape = (MODELOS / "rodape.html").read_text(encoding="utf-8")

    comuns = {
        "nome": T(c.NOME),
        "cnpj": T(c.CNPJ),
        "registro_clinica": T(c.REGISTRO_CRM_PJ),
        "dominio": c.DOMINIO,
        "base": c.BASE,
        "portal_paciente": T(c.PORTAL_PACIENTE),
        "endereco": T(endereco_linha()),
        "cep": T(c.ENDERECO["cep"]),
        "telefone": T(c.TELEFONE["exibicao"]),
        "telefone_link": T(telefone_link()),
        "whatsapp": T(c.WHATSAPP["exibicao"]),
        "whatsapp_link": T(link_whatsapp()),
        "email": T(c.EMAIL),
        "redes_links": ''.join(
            f'<li><a href="{T(url)}" rel="me noopener">{T(nome.capitalize())} da clínica</a></li>'
            for nome, url in c.REDES.items()
            if isinstance(url, str) and url.startswith('https://')
        ),
        "encarregado": T(c.ENCARREGADO["nome"]),
        "email_privacidade": T(c.ENCARREGADO["email"]),
        "maps": T(c.MAPS),
        "estacionamento": T(c.ESTACIONAMENTO),
        "acessibilidade": T(c.ACESSIBILIDADE),
        "css_versao": hashlib.sha256((ESTATICO / "css/site.css").read_bytes()).hexdigest()[:12],
        "marca_versao": hashlib.sha256((ESTATICO / "css/marca.css").read_bytes()).hexdigest()[:12],
        "google_analytics": analytics.HTML,
        "horario": T(horario_texto()),
        "medico_nome": T(nome_medico()),
        "medico_nome_registro": T(nome_registro_medico()),
        "razao_social": T(c.RAZAO_SOCIAL),
        "medico_titulo": T(c.MEDICO["titulo"]),
        "medico_perfis": ''.join(
            f'<li><a href="{T(url)}" rel="me noopener">{T(nome)}</a></li>'
            for nome, url in c.MEDICO.get("perfis", {}).items()
            if isinstance(url, str) and url.startswith("https://")
        ),
        "medico_crm": T(c.MEDICO["crm"]),
        # ⚠️ `medico_rqe` NÃO é exposto de propósito. Era com ele que as oito
        #    páginas remontavam "CRM x · RQE y" à mão; sem a metade, quem
        #    tentar refazer a frase leva SystemExit do `render` em vez de
        #    publicar uma linha que diverge da do rodapé.
        "medico_registro": registro_medico(),
        "medico_especialista": especialista_medico(),
        "credenciais_medico": credenciais_medico(),
        "foto_home": foto(
            "medico-home-20260928", 720, 810,
            f"{nome_medico()} no consultório da Clínica SemDor, em Macaé",
            pendencia="fotografia real do consultório ou do médico"),
        "foto_medico": foto(
            "medico-ficha-20260928", 480, 600,
            f"Retrato de {nome_medico()}, diretor técnico da Clínica SemDor",
            prioridade=True, pendencia="retrato do médico para a página dele"),
        "imagem_social": imagem_social(),
        "assinatura_medica": assinatura_medica(),
        "convenios": lista_convenios(),
        "convenios_frase": T(frase_convenios()),
        "especialidades": blocos_especialidades(),
        "servicos": blocos_servicos(),
        "ano": str(date.today().year),
        "mapa_site": mapa_html(paginas),
    }

    for p in paginas:
        # Metadados também interpolam: o título da página do responsável técnico
        # é o nome dele, e ele mora em dados/clinica.py como todo o resto.
        titulo = render(p.titulo, comuns) if "{{" in p.titulo else p.titulo
        descricao = render(p.descricao, comuns) if "{{" in p.descricao else p.descricao
        corpo = render(p.corpo, comuns) if "{{" in p.corpo else p.corpo
        rotulo = render(p.rotulo, comuns) if "{{" in p.rotulo else p.rotulo
        migalhas = jsonld_migalhas(p, rotulo, paginas)
        jsonld = [] if p.slug == "404" else [jsonld_clinica(), migalhas, jsonld_pagina(p, titulo, descricao)]
        if p.slug == "inicio":
            jsonld.append({"@context": "https://schema.org", "@type": "WebSite", "@id": c.BASE + "/#website", "url": c.BASE + "/", "name": c.NOME, "alternateName": c.NOMES_ALTERNATIVOS, "inLanguage": "pt-BR", "publisher": {"@id": c.BASE + "/#clinica"}})
        jsonld.append(jsonld_faq(corpo))
        if p.slug == "dr-gustavo-lacerda":
            jsonld.append(jsonld_medico())

        indice = ''
        if p.slug not in ("inicio", "404", "mapa-do-site", "para-pacientes"):
            corpo, indice = indice_conteudo(corpo)
        if indice:
            primeira = re.match(r'(.*?</section>)(.*)', corpo, re.S)
            abertura, restante = primeira.groups() if primeira else ('', corpo)
            corpo = abertura + '<div class="layout-leitura faixa"><aside class="lateral-leitura">' + indice + '<a class="botao botao-principal" href="/atendimento/">Agendar consulta</a></aside><div class="texto-pagina">' + restante + '</div></div>'
        trilha = ''
        if migalhas:
            links = []
            for item in migalhas['itemListElement'][:-1]:
                links.append(f'<a href="{T(item["item"].removeprefix(c.BASE))}">{T(item["name"])}</a><span aria-hidden="true">/</span>')
            trilha = '<nav class="migalhas faixa" aria-label="Você está aqui">' + ''.join(links) + '<span aria-current="page">' + T(rotulo) + '</span></nav>'

        pagina_html = render(base, {
            **comuns,
            "titulo": T(titulo),
            "descricao": T(descricao),
            "canonical": p.url,
            "menu": menu(paginas, p),
            "corpo": corpo,
            "revisao": revisao(p),
            "relacionados": caminhos_relacionados(p, paginas),
            "rodape": render(rodape, comuns),
            "jsonld": bloco_jsonld(jsonld),
            "classe_pagina": f"pagina-{p.slug}",
            "robots": "noindex, follow" if p.slug == "404" else "index, follow, max-image-preview:large",
            "migalhas": trilha,
        })

        p.destino.parent.mkdir(parents=True, exist_ok=True)
        p.destino.write_text(pagina_html, encoding="utf-8")

    escrever_sitemap(paginas)
    escrever_robots()
    copiar_estatico()
    from publicacao import escrever_manifesto
    escrever_manifesto(SAIDA)

    print(f"{len(paginas)} páginas em {SAIDA}")
    return 0


def escrever_sitemap(paginas: list[Pagina]) -> None:
    linhas = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for p in sorted((p for p in paginas if p.no_sitemap), key=lambda p: p.ordem):
        linhas += ["  <url>",
                   f"    <loc>{p.url}</loc>"]
        if p.atualizacao:
            linhas.append(f"    <lastmod>{p.atualizacao}</lastmod>")
        linhas.append("  </url>")
    linhas.append("</urlset>")
    (SAIDA / "sitemap.xml").write_text("\n".join(linhas) + "\n", encoding="utf-8")


def escrever_robots() -> None:
    # Ambiente público: permitir rastreamento e indicar o sitemap canônico.
    (SAIDA / "robots.txt").write_text(
        "User-agent: *\n"
        "Allow: /\n\n"
        f"Sitemap: {c.BASE}/sitemap.xml\n",
        encoding="utf-8",
    )


# O que NUNCA vai ao ar, mesmo que alguém deixe em `estatico/`.
#
# ⚠️ Até 11/09/2026 o site publicado servia `reduzir-png.py`, `gerar-png.py`,
#    `gerar-icones.py` e um `__pycache__/*.pyc` — ferramenta de build numa URL
#    pública. Não é buraco de segurança (são scripts inofensivos), mas conta ao
#    visitante a pilha que roda aqui, pesa à toa, e o `.pyc` varia por máquina,
#    o que faria o branch `publicado` mudar sozinho a cada build.
#    As ferramentas foram para `ferramentas/`, que é onde o `acessibilidade.mjs`
#    já morava — `estatico/` passou a significar, por construção, "o que vai ao
#    ar". Este filtro é a segunda barreira: a ferramenta que alguém largar aqui
#    por engano amanhã não é publicada.
EXTENSOES_ESTATICAS = {'.css', '.png', '.svg', '.webp', '.jpg', '.jpeg', '.avif', '.woff2', '.txt', '.ico'}


def copiar_estatico() -> None:
    destino = SAIDA / "estatico"
    if destino.exists():
        shutil.rmtree(destino)
    shutil.copytree(
        ESTATICO, destino,
        ignore=lambda pasta, nomes: [
            n for n in nomes
            if n.startswith('.') or n == '__pycache__' or (Path(pasta) / n).is_symlink()
            or ((Path(pasta) / n).is_file() and Path(n).suffix.lower() not in EXTENSOES_ESTATICAS)
        ],
    )


if __name__ == "__main__":
    raise SystemExit(construir(limpar="--limpar" in sys.argv))
