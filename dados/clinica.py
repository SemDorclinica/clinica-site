"""Fonte ÚNICA dos dados da clínica.

Endereço, telefone e horário aparecem no cabeçalho, no rodapé, na página de
contato, no sitemap e em três blocos de JSON-LD. Escritos à mão em cada lugar,
divergiriam na primeira correção — e NAP (nome, endereço, telefone) que diverge
entre o site e o Google Business Profile é o erro que mais custa em SEO local,
porque o buscador deixa de ter certeza de que as duas fichas são o mesmo lugar.

⚠️ TUDO o que estiver como Pendente(...) precisa vir da cliente POR ESCRITO.
   `verificar.py` RECUSA a publicação enquanto houver um só pendente — o site
   constrói (para se ver o desenho), mas não sai. É deliberado: o defeito que
   tirou o site anterior do ar foi justamente conteúdo de exemplo publicado sem
   ninguém ler ("Fibromialgia Fibromialgia Fibromialgia" nas tags, e o título
   "My Framer Site" na aba).
"""


class Pendente:
    """Dado que a cliente ainda não confirmou.

    Renderiza visível na página, para ninguém publicar sem ver; e é contado por
    `verificar.py`, que falha o build da publicação.
    """

    __slots__ = ("o_que", "onde_conseguir")

    def __init__(self, o_que: str, onde_conseguir: str = ""):
        self.o_que = o_que
        self.onde_conseguir = onde_conseguir

    def __str__(self) -> str:
        return f"[[PENDENTE: {self.o_que}]]"

    def __bool__(self) -> bool:
        # Falso, para `if dados.x:` pular o bloco em vez de imprimir o marcador
        # num lugar onde ele ficaria feio. Quem PRECISA do dado usa `exigir`.
        return False


def pendentes(*valores) -> list:
    """Devolve os Pendente que aparecem numa árvore de dados (lista/dict/objeto)."""
    achados = []
    pilha = list(valores)
    while pilha:
        v = pilha.pop()
        if isinstance(v, Pendente):
            achados.append(v)
        elif isinstance(v, dict):
            pilha.extend(v.values())
        elif isinstance(v, (list, tuple, set)):
            pilha.extend(v)
    return achados


# ─────────────────────────────────────────────────────────────────────────────
# IDENTIDADE
# ─────────────────────────────────────────────────────────────────────────────

NOME = "Clínica SemDor"
NOME_COMPLETO = "Clínica SemDor — Macaé/RJ"
RAZAO_SOCIAL = Pendente("razão social", "contrato social")
CNPJ = Pendente("CNPJ", "contrato social")
CNES = Pendente("CNES", "cadastro do estabelecimento")

# O domínio canônico. O outro (clinicacdm.com.br) redireciona 301 para cá e
# NUNCA serve conteúdo: dois domínios respondendo 200 com o mesmo conteúdo é
# duplicidade, e o buscador escolhe um dos dois sem nos consultar.
DOMINIO = "clinicasemdormacae.com.br"
BASE = f"https://{DOMINIO}"
DOMINIOS_REDIRECIONADOS = ["clinicacdm.com.br", "www.clinicacdm.com.br", f"www.{DOMINIO}"]


# ─────────────────────────────────────────────────────────────────────────────
# ONDE E QUANDO
# ─────────────────────────────────────────────────────────────────────────────

# ⚠️ Fontes externas (perfil da Unimed via agendaconvenio e a Associação Médica
#    de Macaé) indicam "R. Dr. Luiz Bellegard, 407 — Imbetiba, Macaé/RJ".
#    Indício NÃO é confirmação: endereço errado no site e no Google Business
#    Profile manda paciente ao lugar errado e quebra o NAP.
ENDERECO = {
    "logradouro": Pendente("logradouro e número", "confirmar com a clínica"),
    "bairro": Pendente("bairro"),
    "cidade": "Macaé",
    "uf": "RJ",
    "cep": Pendente("CEP"),
    "complemento": "",
    # Coordenadas para o JSON-LD (LocalBusiness.geo) e para o link do mapa.
    "latitude": Pendente("latitude", "pino exato no Google Maps"),
    "longitude": Pendente("longitude", "pino exato no Google Maps"),
}

# Formato E.164 (sem espaço, com +55) para os links; o texto é só exibição.
TELEFONE = {
    "exibicao": Pendente("telefone fixo"),
    "e164": Pendente("telefone fixo em +55DDNNNNNNNNN"),
}

# O print do site anterior trazia (22) 9 9957-7446. Confirmar: é o número que a
# clínica de fato atende? O sistema abre wa.me com o telefone DO PACIENTE, nunca
# com um número da clínica — então este dado não existe no repositório do app.
WHATSAPP = {
    "exibicao": Pendente("WhatsApp"),
    "e164": Pendente("WhatsApp em +55DDNNNNNNNNN"),
}

EMAIL = Pendente("e-mail de contato")

# Uma linha por faixa contínua. O sistema só guarda jornada POR PROFISSIONAL
# (denominador da taxa de ocupação) — isso não é horário de atendimento ao
# público e não serve aqui.
HORARIO = Pendente("horário de funcionamento, dia a dia")

REDES = {
    "instagram": Pendente("perfil do Instagram"),
    "facebook": Pendente("página do Facebook"),
}


# ─────────────────────────────────────────────────────────────────────────────
# RESPONSÁVEL TÉCNICO
#
# A Resolução CFM 2.336/2023 exige nome, CRM e especialidade em toda peça
# publicitária, e responsabiliza o Diretor Técnico Médico pelo material do
# estabelecimento. Nada disso existe no repositório do sistema — o único
# "Gustavo" lá é nome de fixture de teste.
# ─────────────────────────────────────────────────────────────────────────────

MEDICO = {
    "nome": Pendente("nome completo do responsável técnico"),
    "crm": Pendente("CRM (UF e número, como sai na carteira)"),
    "rqe": Pendente("RQE por especialidade registrada"),
    "titulo": "Responsável técnico",
    "formacao": Pendente("formação: graduação, pós-graduações, títulos"),
    "especialidades": Pendente("especialidades COM registro (RQE)"),
    "resumo": Pendente("dois parágrafos sobre a prática clínica"),
}

DIRETOR_TECNICO = Pendente("quem responde pelo material publicado (CFM 2.336/2023)")


# ─────────────────────────────────────────────────────────────────────────────
# O QUE A CLÍNICA FAZ
#
# ⚠️ As seis abaixo são as que o sistema SEMEIA (migration
# 20260721120000_ModalidadesEspecialidadesDinamicas). O catálogo é aberto: a
# clínica pode oferecer mais e não ter cadastrado. O site antigo anunciava
# Fisioterapia, Psicologia, Soroterapia e Reabilitação Cardiopulmonar —
# nenhuma existe no sistema, e as três últimas não aparecem uma única vez em
# todo o repositório. Anunciar serviço não prestado é publicidade enganosa
# (CDC art. 37) antes de ser problema de conselho.
# ─────────────────────────────────────────────────────────────────────────────

ESPECIALIDADES_CONFIRMADAS = Pendente(
    "lista assinada do que a clínica atende hoje",
    "conferir contra o catálogo do sistema e contra o RQE de cada profissional",
)

# O que o sistema semeia, para a conversa com a cliente partir de algo.
ESPECIALIDADES_NO_SISTEMA = [
    "Acupuntura",
    "Clínica da Dor",
    "Psiquiatria",
    "Geriatria",
    "Ginecologia",
    "Endocrinologia",
]

MODALIDADES_NO_SISTEMA = [
    "Acupuntura (apenas)",
    "Acupuntura + eletroacupuntura",
    "BSV (apenas)",
    "BSV + acupuntura",
    "Consulta",
]

# ⚠️ O print do site anterior listava Sulamérica e Bradesco. Nenhum dos dois
#    está no sistema. Publicar convênio que a clínica não atende faz o paciente
#    vir, ser recusado no balcão e não voltar.
CONVENIOS_CONFIRMADOS = Pendente(
    "lista assinada dos convênios aceitos",
    "conferir contra Configurações → Convênios no Gerente",
)

CONVENIOS_NO_SISTEMA = [
    "Unimed Costa do Sol (Padrão)",
    "Unimed Costa do Sol Intercâmbio",
    "Amil",
    "Petrobras",
]


# ─────────────────────────────────────────────────────────────────────────────
# LGPD
# ─────────────────────────────────────────────────────────────────────────────

# Papéis conforme docs/conformidade-lgpd.md do sistema: a clínica é a
# CONTROLADORA; o fornecedor do software é OPERADOR; a Locaweb, SUBOPERADORA.
ENCARREGADO = {
    "nome": Pendente("nome do Encarregado (DPO) — LGPD art. 41, §1º"),
    "email": Pendente("e-mail do Encarregado"),
}
