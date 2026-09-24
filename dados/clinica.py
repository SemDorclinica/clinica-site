"""Fonte única de identidade, endereço, contatos e serviços da clínica.

Pendente representa um valor ainda não informado. publicacao.bloqueios()
separa os dados obrigatórios dos opcionais; nenhum deles deve ser inventado.
O diagnóstico medido do domínio está em docs/seo-e-lancamento.md.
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
# O solicitante confirmou em 17/09/2026 que são nomes da MESMA unidade,
# na R. Dr. Luiz Bellegard, 407. Não são filiais nem outra empresa.
# Complemento corrigido pela cliente em 24/09/2026: sala 703.
NOMES_ALTERNATIVOS = [
    "Clínica SemDor Macaé",
    "Clínica da Dor Macaé",
    "Clínica da Dor Macaé - CDM",
    "CDM Macaé",
    "CDM",
]
# Imagem do cadastro PJ fornecida pelo solicitante em 14/09/2026.
RAZAO_SOCIAL = "CLINICA DE DOR MACAE LTDA"
# ✅ Confirmado pela cliente em 11/09/2026. Dígitos verificadores conferidos.
CNPJ = "30.384.806/0001-91"
CNES = Pendente("CNES", "cadastro do estabelecimento")
# Informado e identificado pelo solicitante como registro PJ em 14/09/2026.
# Não substitui o CRM individual do diretor técnico.
REGISTRO_CRM_PJ = "1206893-RJ"

# O domínio canônico. O outro (clinicacdm.com.br) redireciona 301 para cá e
# NUNCA serve conteúdo: dois domínios respondendo 200 com o mesmo conteúdo é
# duplicidade, e o buscador escolhe um dos dois sem nos consultar.
DOMINIO = "clinicasemdormacae.com.br"
BASE = f"https://{DOMINIO}"
PORTAL_PACIENTE = f"https://portal.{DOMINIO}/"
DOMINIOS_REDIRECIONADOS = ["clinicacdm.com.br", "www.clinicacdm.com.br", f"www.{DOMINIO}"]


# ─────────────────────────────────────────────────────────────────────────────
# ONDE E QUANDO
# ─────────────────────────────────────────────────────────────────────────────

# O endereço foi confirmado pela cliente em 11/09/2026, e ele BATE com o que as
# fontes externas (perfil da Unimed via agendaconvenio, Associação Médica de
# Macaé) já indicavam. O indício estava certo — e continuou sendo tratado como
# indício até alguém confirmar, porque endereço errado no site e no Google
# Business Profile manda paciente ao lugar errado e quebra o NAP.
ENDERECO = {
    # ✅ Confirmado pela cliente em 11/09/2026 — e bate com o que as fontes
    #    externas (Unimed/agendaconvenio, Associação Médica de Macaé) indicavam.
    "logradouro": "R. Dr. Luiz Bellegard, 407",
    # Correção expressa da cliente em 24/09/2026.
    "complemento": "Sala 703",
    "bairro": "Imbetiba",
    "cidade": "Macaé",
    "uf": "RJ",
    "cep": "27913-260",
    # Coordenadas para o JSON-LD (LocalBusiness.geo) e para o link do mapa.
    # ⚠️ Estas NÃO se deduzem do endereço: um geocodificador erra o prédio com
    #    frequência, e pino errado manda o paciente com dor para a calçada
    #    errada. Sai do Google Maps, arrastando o pino até a porta.
    "latitude": Pendente("latitude", "pino exato no Google Maps"),
    "longitude": Pendente("longitude", "pino exato no Google Maps"),
}

# WhatsApp e chamadas no mesmo número. O solicitante confirmou os itens
# existentes em 14/09/2026. Preservar E.164 e grafia pública.
_NUMERO = {"exibicao": "(22) 99957-7446", "e164": "+5522999577446"}

TELEFONE = dict(_NUMERO)
WHATSAPP = dict(_NUMERO)

EMAIL = "contato@clinicasemdor.com.br"

# ✅ Confirmado em 11/09/2026: segunda a sexta, 8h às 18h; sábados sob
#    agendamento.
#
# ⚠️ São DOIS campos porque são duas coisas, e a diferença importa: o
#    `openingHoursSpecification` do JSON-LD é lido por MÁQUINA e diz ao Google
#    quando a clínica está aberta. "Sábado sob agendamento" NÃO é horário de
#    funcionamento — declará-lo como 8h-18h de sábado faria o mapa anunciar
#    aberto um dia em que não há ninguém, e paciente com dor que vai até lá no
#    sábado não volta. A estrutura leva só a semana; a ressalva é texto, para
#    gente ler.
#
# ⚠️ E a frase da tela é DERIVADA destes dois, nunca escrita à mão ao lado —
#    senão o dia em que o horário mudar teria duas verdades sobre quando a
#    clínica abre. Quem monta é `horario_texto()`.
HORARIO_SEMANA = {
    "dias": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    "abre": "08:00",
    "fecha": "18:00",
}
HORARIO_RESSALVA = "sábados sob agendamento"

REDES = {
    # Conferido no Perfil da Empresa administrado pela clínica em 17/09/2026.
    "instagram": "https://www.instagram.com/clinicadadormacae/",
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

# ⚠️ `crm` e `rqe` guardam a linha COMO ELA DEVE APARECER, com o rótulo dentro.
#    Antes o rótulo era escrito à mão no HTML ("CRM {{ medico_crm }} · RQE
#    {{ medico_rqe }}") em OITO lugares — rodapé, home, página do médico e a
#    linha de revisão de cada página clínica. A Resolução CFM 2.336/2023 obriga
#    essa linha em toda peça, e oito cópias divergem na primeira correção. Quem
#    monta é `registro_medico()`, e o gerador NÃO expõe mais as duas metades
#    separadas de propósito: sem `medico_rqe`, uma página que tentasse remontar
#    a frase à mão quebra o build em vez de divergir em silêncio.
#    Guardar o rótulo dentro do dado também resolve o dia em que houver um
#    segundo RQE — a string cresce, e nenhum modelo precisa ser tocado.
MEDICO = {
    "tratamento": "Dr.",
    "nome": "Gustavo Lacerda",
    "nome_registro": "Gustavo Henrique Fabris Lacerda",
    "crm": "CRM-RJ 52-990914",
    # Retirada da divulgação solicitada em 14/09/2026. None significa não anunciar;
    # não declara ausência de registro nem confirmação de especialidade.
    "rqe": None,
    # ⚠️ "Diretor técnico" e não "responsável técnico": é o termo da Resolução
    #    CFM 2.336/2023, que é a norma que obriga esta linha em toda peça do
    #    ESTABELECIMENTO. A cliente escreveu "Responsável Técnico" ao confirmar,
    #    e é a mesma pessoa e o mesmo papel — o que muda é usar a palavra pela
    #    qual o conselho procura. Dois nomes para um papel fariam o leitor
    #    procurar a diferença que não existe.
    "titulo": "Diretor técnico",
    # Perfis públicos conferidos em 17/09/2026: bio do médico ligada à CDM;
    # Maps com o mesmo nome e telefone. O complemento atual está em ENDERECO.
    "perfis": {
        "Instagram do Dr. Gustavo Lacerda": "https://www.instagram.com/drgustavolacerda/",
        "Consultório do Dr. Gustavo no Google Maps": "https://www.google.com/maps/place/Dr.+Gustavo+Lacerda+%7C+CDM+-+Clinica+da+Dor+Maca%C3%A9/data=!4m2!3m1!1s0x0:0x2c8f51503eb360d9",
    },
    # ✅ Confirmado pela cliente em 11/09/2026.
    #
    # ⚠️ PÓS-GRADUAÇÃO NÃO É ESPECIALIDADE, e a distinção não é de estilo — é o
    #    que a Resolução CFM 2.336/2023 regula. Só se anuncia como
    #    ESPECIALISTA o que tem RQE; pós-graduação é FORMAÇÃO, e sai listada
    #    como formação, com a instituição. Escrever "especialista em Clínica da
    #    Dor pela USP" sobre um curso de pós é a infração clássica da norma, e
    #    é exatamente o que o texto que a clínica mandou dizia.
    "formacao": [
        {"o_que": "Medicina", "onde": "Universidade Gama Filho"},
        {"o_que": "Pós-graduação em Clínica da Dor", "onde": "USP"},
        {"o_que": "Pós-graduação em Geriatria", "onde": "UERJ"},
    ],
    "titulos": ["Membro Titular do Colégio Médico Brasileiro de Acupuntura"],
    # ⚠️ ATUAÇÃO é a palavra segura para "as áreas em que ele trabalha" quando
    #    elas não têm RQE. Dizer em que se atua é permitido; chamar de
    #    especialidade o que não é registrado, não. É a mesma lista do texto da
    #    clínica, com o verbo trocado — e o verbo é a diferença entre informar
    #    e infringir.
    "atuacao": ["Clínica da dor", "Acupuntura médica", "Geriatria"],
    # Nenhuma especialidade individual anunciada nesta versão, por solicitação.
    # Se voltar a anunciar, o par especialidade/RQE precisa estar completo.
    "especialidades": None,
    # ⚠️ A clínica mandou um parágrafo e ele NÃO pode ir como veio, por dois
    #    motivos — a proposta corrigida está em docs/pendencias.md §3, pronta
    #    para o médico aprovar:
    #    (a) "especialista em Clínica da Dor, Acupuntura Médica e Geriatria"
    #        anuncia TRÊS especialidades sobre UM RQE;
    #    (b) "diagnóstico preciso" promete resultado, que a 2.336/2023 proíbe
    #        junto com a autopromoção. É também a regra de escrita deste
    #        projeto: adjetivo sai, fato verificável fica.
    "resumo": Pendente(
        "dois parágrafos sobre a prática clínica",
        "há uma proposta em docs/pendencias.md §3 — falta o médico aprovar",
    ),
}

# ✅ Confirmado em 11/09/2026: o diretor técnico é o próprio Dr. Gustavo
#    Lacerda. NÃO existe uma constante separada para ele de propósito — seria
#    dado gravado sem leitor, e o segundo nome na mesma linha do rodapé seria a
#    mesma pessoa escrita duas vezes. Quem responde é `MEDICO`, e o papel é
#    `MEDICO["titulo"]`.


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
        "pagina": "/acupuntura/",
        "resumo": "Acupuntura e eletroacupuntura conforme avaliação médica. "
                  "A cobertura deve ser conferida com o seu plano.",
    },
    {
        "nome": "Psiquiatria",
        "pagina": "/psiquiatria/",
        "resumo": "Avaliação e acompanhamento em saúde mental, considerando sintomas, "
                  "história e necessidades de cada pessoa.",
    },
    {
        "nome": "Geriatria",
        "pagina": "/geriatria/",
        "resumo": "Atenção à pessoa idosa, com foco em autonomia, revisão de medicamentos "
                  "e prevenção de quedas.",
    },
    {
        "nome": "Endocrinologia",
        "pagina": "/endocrinologia/",
        "resumo": "Diagnóstico e acompanhamento de condições hormonais e metabólicas.",
    },
    {
        "nome": "Ginecologia",
        "pagina": "/ginecologia/",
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
        "resumo": "Acompanhamento psicológico para questões emocionais e seus efeitos "
                  "na vida cotidiana, inclusive durante o cuidado com a dor.",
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
# ✅ Confirmado pela cliente em 11/09/2026, e CORRIGIDO por ela no mesmo dia:
#    Unimed, Petrobras (AMS), Amil e particular. A SULAMÉRICA SAIU — ela entrou
#    na primeira resposta por engano e a cliente desfez.
#
# ⚠️ BRADESCO e SULAMÉRICA ficam de fora, e é a mesma regra: o site anterior
#    anunciava os dois, e convênio publicado que a clínica não atende traz o
#    paciente para uma recusa no balcão — ele não volta, e é publicidade
#    enganosa antes de ser problema de conselho. A checagem 15 recusa qualquer
#    página que nomeie operadora ausente desta lista.
#
# ✅ E a lista BATE com o sistema, o que não era verdade na primeira resposta.
#    A migration 20260718130000_ConveniosDinamicos semeia Unimed Costa do Sol
#    (Padrão), Unimed Costa do Sol Intercâmbio, Amil e Petrobras; o particular
#    é garantido no catálogo desde set/2026. Sem a SulAmérica, não há convênio
#    anunciado que o faturamento não saiba emitir — não há cadastro a fazer.
# ─────────────────────────────────────────────────────────────────────────────

CONVENIOS = [
    {"nome": "Unimed", "observacao": "Costa do Sol e intercâmbio"},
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
    "nome": "Dr. Gustavo Lacerda",
    "email": EMAIL,
}

# Confirmado pelo solicitante em 14/09/2026.
MAPS = "https://share.google/917RfsL9sAeewtNC8"
ESTACIONAMENTO = "A clínica dispõe de estacionamento. Consulte a recepção sobre o acesso e a disponibilidade de vagas."
ACESSIBILIDADE = "O local dispõe de acessibilidade. Se precisar de apoio para chegar à sala, avise a recepção ao agendar."
