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
# ✅ Confirmado pela cliente em 11/09/2026, por escrito.
#
# ⚠️ ESPECIALIDADE e SERVIÇO são coisas diferentes aqui, e a diferença é a
#    Resolução CFM 2.336/2023: só se anuncia como ESPECIALIDADE o que tem RQE,
#    e toda peça leva nome + CRM. Fisioterapia (CREFITO), Psicologia (CRP) e
#    reabilitação são profissões próprias — anunciá-las como "especialidade da
#    clínica" é afirmar um registro que elas não têm. Por isso a página sai em
#    duas seções, e o JSON-LD segue o mesmo corte (`medicalSpecialty` só com as
#    médicas; o resto em `availableService`).
# ─────────────────────────────────────────────────────────────────────────────

ESPECIALIDADES = [
    {
        "nome": "Clínica da Dor",
        "pagina": "/clinica-da-dor/",
        "resumo": "Avaliação e condução do quadro doloroso persistente.",
    },
    {
        "nome": "Acupuntura",
        "pagina": "/acupuntura-medica/",
        "resumo": "Acupuntura e eletroacupuntura aplicadas por médico, com cobertura de convênio.",
    },
    {
        "nome": "Psiquiatria",
        "pagina": "",
        "resumo": "Acompanhamento em saúde mental, frequentemente necessário quando a dor "
                  "já alterou sono, humor e rotina.",
    },
    {
        "nome": "Geriatria",
        "pagina": "",
        "resumo": "Atenção à pessoa idosa, com foco em autonomia, revisão de medicamentos "
                  "e prevenção de quedas.",
    },
    {
        "nome": "Endocrinologia",
        "pagina": "",
        "resumo": "Diagnóstico e acompanhamento de condições hormonais e metabólicas.",
    },
    {
        "nome": "Ginecologia",
        "pagina": "",
        "resumo": "Acompanhamento da saúde da mulher.",
    },
]

# ⚠️ SOROTERAPIA — a redação é deliberada e não pode ser "melhorada" sem o
#    Diretor Técnico. A 2.336/2023 proíbe PROMETER RESULTADO e divulgar método
#    não reconhecido: "soro da imunidade", "soro da disposição" e lista de
#    benefícios caem ali. O que a clínica faz, e o que o sistema comprova
#    (folha de infusão, checagem de enfermagem com COREN, retificação com
#    motivo), é terapia infusional SOB PRESCRIÇÃO, com indicação individual —
#    e é assim, sem lista de benefícios, que ela vai ao site. É a mesma forma
#    da página do BSV, que carrega a frase do TCLE do advogado.
SERVICOS = [
    {
        "nome": "Fisioterapia",
        "resumo": "Reabilitação do movimento e da função, com plano individual definido "
                  "após avaliação.",
        "conselho": "CREFITO",
    },
    {
        "nome": "Psicologia",
        "resumo": "Acompanhamento psicológico, indicado quando a dor persistente já alterou "
                  "sono, humor e rotina.",
        "conselho": "CRP",
    },
    {
        "nome": "Reabilitação cardiopulmonar",
        "resumo": "Programa de condicionamento acompanhado, conduzido a partir da avaliação "
                  "e da indicação clínica.",
        "conselho": "CREFITO",
    },
    {
        "nome": "Terapia infusional (soroterapia)",
        "resumo": "Infusão feita na clínica, sempre sob prescrição médica e com indicação "
                  "individual. A sala tem acompanhamento de enfermagem do início ao fim, "
                  "com registro item a item do que foi administrado.",
        "conselho": "prescrição pelo médico; execução pela enfermagem (COREN)",
    },
]

# O que o sistema SEMEIA na migration 20260721120000. O catálogo é aberto, e a
# clínica presta mais do que ele conhece — o que está aqui existe para a
# divergência ficar VISÍVEL, não para limitar o site.
#
# ⚠️ DIVERGÊNCIA MEDIDA: nenhum dos quatro itens de SERVICOS está no enum
#    `Especialidade` nem no catálogo. Isso não impede o atendimento (eles não
#    geram guia por especialidade), e não impede o site — mas é o que explica
#    por que a varredura do repositório não os achava.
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


# ─────────────────────────────────────────────────────────────────────────────
# CONVÊNIOS
#
# ✅ Confirmado pela cliente em 11/09/2026: Unimed, SulAmérica, Petrobras,
#    Amil e particular.
#
# ⚠️ BRADESCO SAIU. O site anterior o anunciava e ele NÃO está na lista da
#    cliente. Convênio publicado que a clínica não atende traz o paciente para
#    uma recusa no balcão — e ele não volta.
#
# ⚠️ DIVERGÊNCIA MEDIDA, e esta tem consequência no faturamento: a migration
#    20260718130000_ConveniosDinamicos semeia EXATAMENTE Unimed Costa do Sol
#    (Padrão), Unimed Costa do Sol Intercâmbio, Amil e Petrobras. A SULAMÉRICA
#    NÃO ESTÁ LÁ. Sem um ConvenioCadastro para ela, o paciente é atendido e a
#    guia não nasce certa: o lançamento cai na recusa da parcela 92 ou a ficha
#    fica em "a definir", e o lote TISS sai com o registro ANS global.
#    O cadastro é em Configurações → Convênios, clicando em ADICIONAR —
#    nunca renomeando a linha "Personalizado", que foi o gesto que fez oito
#    pacientes da Sul América faturarem como "Porto Saúde" (parcela 68).
#    Está escrito em docs/pendencias.md §8.
# ─────────────────────────────────────────────────────────────────────────────

CONVENIOS = [
    {"nome": "Unimed", "observacao": "Costa do Sol e intercâmbio"},
    {"nome": "SulAmérica", "observacao": ""},
    {"nome": "Petrobras (AMS)", "observacao": ""},
    {"nome": "Amil", "observacao": ""},
    {"nome": "Particular", "observacao": "com recibo para reembolso"},
]

# Só os planos. "Particular" não é operadora, e a checagem 15 compara nomes de
# operadora — deixá-lo aqui faria a palavra "particular", que aparece em prosa
# no site inteiro, virar nome de plano.
def operadoras() -> list[str]:
    return [c["nome"] for c in CONVENIOS if c["nome"] != "Particular"]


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
