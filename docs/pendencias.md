# O que falta para o site ir ao ar

Gerado a partir do que `verificar.py --publicar` bloqueia. **Nada aqui é
opcional**: enquanto houver um item aberto, o site constrói para ser visto, mas
não publica.

Esta é a pauta da reunião com a cliente — imprimir e percorrer.

---

## 1. Identidade da clínica

| Dado | Para quê | Onde arrumar |
|---|---|---|
| Razão social | Rodapé e política de privacidade | Contrato social |
| ~~CNPJ~~ ✅ `30.384.806/0001-91` | Já no rodapé e na política de privacidade | — |
| CNES | Dados estruturados de estabelecimento de saúde | Cadastro do estabelecimento |

## 2. Onde e quando — ✅ QUASE FECHADO em 11/09/2026

**R. Dr. Luiz Bellegard, 407 · Sala 702 · Imbetiba · Macaé/RJ · CEP 27913-260**
**(22) 99957-7446 · segunda a sexta, 8h às 18h · sábados sob agendamento**

Nome, endereço e telefone precisam ser **idênticos, caractere por caractere**,
no site, no Google Business Profile, na Doctoralia e na AMMacaé — inclusive a
sala. Divergência faz o Google deixar de ter certeza de que as fichas são o
mesmo lugar, e o mapa é a maior fonte de paciente para clínica.

| Ainda falta | Por quê |
|---|---|
| **Latitude e longitude** | O pino exato, arrastado até a porta no Google Maps. **Não se deduz do endereço**: geocodificador erra o prédio com frequência, e pino errado manda quem está com dor para a calçada errada |
| **E-mail de contato** | Aparece nas 11 páginas |
| Links do Google Maps e do Waze, e a captura do mapa | Página de contato |
| Estacionamento e acessibilidade do prédio | Perguntas reais de quem tem dor e limitação de movimento |
| O **nome do edifício** | A cliente escreveu "Sl 702 Ed" — o nome do prédio parece ter sido cortado, e é por ele que muita gente acha o lugar |
| **O (22) 99957-7446 atende chamada de voz?** | Só o WhatsApp foi informado. Como é celular, presumi que toca e o botão "Ligar" usa o mesmo número. **Se for linha só de WhatsApp, o botão sai do site** — mandar o paciente para uma chamada que ninguém atende é pior do que não oferecer |

## 3. Responsável técnico — ✅ QUASE FECHADO em 11/09/2026

**Dr. Gustavo Lacerda · CRM-RJ 52-990914 · RQE 42252**, também o **diretor
técnico** que responde pelo material publicado. Formação e títulos já estão na
página.

### ⚠️ O texto enviado NÃO pode ir como veio

A clínica mandou:

> *"Dr. Gustavo Lacerda — **especialista em** Clínica da Dor (USP), Acupuntura
> Médica e Geriatria — oferece **diagnóstico preciso** e tratamento integrado
> para cada caso."*

Dois problemas, os dois na Resolução CFM 2.336/2023:

1. **Três especialidades anunciadas sobre UM RQE.** Só se anuncia como
   *especialista* o que tem registro, e o RQE 42252 é um só. **Pós-graduação
   não é especialidade** — "especialista em Clínica da Dor pela USP" sobre um
   curso de pós é a infração clássica da norma. Por isso, no site, as
   pós-graduações entraram como **formação** e as áreas como **atuação**: o
   conteúdo é o mesmo, o verbo é que muda — e o verbo é a diferença entre
   informar e infringir.
2. **"Diagnóstico preciso" promete resultado**, o que a norma proíbe junto com
   a autopromoção. É também a regra de escrita deste projeto: adjetivo sai,
   fato verificável fica.

**Proposta, para o médico aprovar** (é o mesmo conteúdo, sem os dois problemas):

> Dr. Gustavo Lacerda atende em clínica da dor, acupuntura médica e geriatria.
> Formou-se em Medicina pela Universidade Gama Filho, é pós-graduado em Clínica
> da Dor pela USP e em Geriatria pela UERJ, e é Membro Titular do Colégio
> Médico Brasileiro de Acupuntura. A consulta começa por uma avaliação —
> história, exame e revisão do que já foi tentado —, e é ela que define o
> tratamento.

Falta o **segundo parágrafo**, que só ele pode escrever: que tipo de caso chega
ao consultório e o que o paciente pode esperar da condução do tratamento.

| Ainda falta | Observação |
|---|---|
| **De qual especialidade é o RQE 42252** | Um RQE registra **uma** coisa. Está na consulta pública do CFM. É o que decide o que a página pode escrever ao lado do número |
| Aprovar a proposta acima | E escrever o segundo parágrafo |

## 4. O que a clínica faz — ✅ RESPONDIDO em 11/09/2026

A cliente confirmou, por escrito: **presta todos os serviços listados**, e
atende **Unimed, Petrobras (AMS), Amil e particular**.

⚠️ **A SulAmérica entrou por engano na primeira resposta e a cliente desfez no
mesmo dia.** Ela e o Bradesco ficam de fora, pela mesma razão.

Está em `dados/clinica.py` (`ESPECIALIDADES`, `SERVICOS`, `CONVENIOS`), e daí
sai para as páginas — a lista existe num lugar só.

A **checagem 15** recusa qualquer página que nomeie operadora fora de
`dados.CONVENIOS`, e o autoteste dela cobra a SulAmérica em **quatro grafias** —
quem a escrever de novo vai escrever como se fala.

### O que a resposta abriu, e ainda falta

**(a) Quatro serviços não são especialidades médicas.** A Resolução CFM
2.336/2023 só permite anunciar como *especialidade* o que tem **RQE**. Por isso
a página saiu em duas seções, e falta o **responsável e o registro no conselho**
de cada um:

| Serviço | Conselho | Falta |
|---|---|---|
| Fisioterapia | CREFITO | nome e registro do responsável |
| Psicologia | CRP | nome e registro do responsável |
| Reabilitação cardiopulmonar | conforme quem conduz | nome e registro do responsável |
| Terapia infusional (soroterapia) | CRM prescreve, COREN executa | quem prescreve e quem responde pela sala |

**Não bloqueia a publicação** — a lista publicada já é verdadeira. Nomear o
profissional é melhoria (e é o que o Google cobra como autoridade em saúde),
não requisito de veracidade.

**(b) A redação da terapia infusional precisa do aval do Diretor Técnico.** A
2.336/2023 proíbe **prometer resultado** e **divulgar método não reconhecido**:
"soro da imunidade", "soro da disposição" e lista de benefícios caem ali. O
texto que está no site descreve o que a clínica faz e o que o sistema comprova
— infusão **sob prescrição**, com indicação individual e acompanhamento de
enfermagem — **sem lista de benefícios**. É a mesma forma da página do BSV, que
carrega a frase do TCLE do advogado. Está em §6, com as demais aprovações.

**(c) ⚠️ O FAQ do site anterior anuncia "Cuidados Paliativos" — e ele NÃO
está na lista que a clínica confirmou.** A resposta a *"a clínica atende
pacientes idosos?"* diz, com todas as letras, que *"Geriatria e Cuidados
Paliativos é uma das especialidades da clínica"*. São duas declarações escritas
da própria clínica se contradizendo, e a mais específica e mais recente — a
lista de serviços de 11/09/2026 — é a que vale. **Não foi para o site**, pela
mesma razão do Bradesco: anunciar serviço não confirmado traz o paciente para
uma recusa no balcão, e cuidado paliativo é o assunto em que essa recusa dói
mais.

A **pergunta** ("a clínica atende pacientes idosos?") é legítima e entrou no
site — respondida só pela **geriatria**, que está confirmada. O que ficou de
fora foi a metade não confirmada da resposta antiga.

| Pergunta | Resposta esperada |
|---|---|
| A clínica presta **cuidados paliativos**? | Se sim, entra na lista, ganha página e a resposta do FAQ cresce — é busca de alta intenção e quase ninguém a disputa em Macaé. Se não, o texto antigo sai de circulação em todo lugar onde ainda esteja |

**(d) O mesmo FAQ nomeia Sulamérica e Bradesco.** É exatamente o texto que a
**checagem 15** existe para recusar, e ela foi medida contra ele: acusa os dois.
A rede não é teórica — ela pega o conteúdo real que a clínica tinha no ar.

**(e) Confirmar a Unimed.** O site escreve "Unimed · Costa do Sol e
intercâmbio", e o FAQ responde a pergunta de quem veio de fora com o plano da
cidade de origem — pergunta real numa cidade de petróleo. O sistema semeia as
duas linhas; confirmar que o intercâmbio é de fato atendido.

## 5. Fotografia

**Os retratos do Dr. Gustavo Lacerda foram confirmados pela clínica e VÃO ao
site.** Falta chegarem como **arquivo** — as imagens enviadas em 11/09/2026
vieram renderizadas na conversa, e não em disco, então não há bytes para
redimensionar e publicar.

**Como mandar:** dentro de um **`.zip`** (foi assim que o PDF do manual chegou
em disco), ou colocando os arquivos direto em `marca/fotos/` no repositório.
Quanto maiores os originais, melhor — os derivados saem deles, e não se
recupera detalhe que não veio.

O site já está preparado: `ferramentas/gerar-fotos.sh` produz AVIF, WebP e
JPEG a partir de `marca/fotos/`, e o gerador troca o placeholder pela foto
sozinho assim que os derivados existirem. Nenhum HTML precisa ser editado.

### O que o site usa

| Onde | Qual foto | Medida |
|---|---|---|
| Abertura da home | retrato mais aberto | 720×810 (e 2× para tela retina) |
| Página do médico | retrato mais fechado | 480×600 — **hoje ela não tem foto nenhuma**, e é a página que existe para dizer quem ele é |
| Compartilhamento (og:image) | recorte da mesma | 1200×630 — é o que aparece quando o link vai por WhatsApp |

### O que ainda falta fotografar

- Fachada e recepção
- Consultório
- Sala onde o procedimento é feito, se for adequado mostrar
- **Captura do mapa** com o pino, e os links do Google Maps e do Waze

## 6. Jurídico

| Item | Quem |
|---|---|
| **Revisão da política de privacidade** | Advogado da clínica |
| **Nome e e-mail do Encarregado (DPO)** | Clínica — LGPD art. 41, §1º |
| Procedimento de resposta a incidente | Clínica, com nosso apoio |
| **Aprovação do conteúdo clínico** | Diretor Técnico Médico, por escrito |
| **Aval da redação da terapia infusional** | Diretor Técnico — ver §4 (b). É o texto de maior risco do site perante a CFM 2.336/2023 |

## 7. Identidade visual

- **Pedir o VETOR à agência que assinou o manual de marca.** Todo manual nasce
  de um arquivo vetorial (AI, EPS ou SVG) — é um pedido de uma linha, e resolve
  melhor do que qualquer trabalho nosso. ⚠️ Traçar por cima do PNG dá uma cópia
  "quase certa", e quase certo numa marca é o que o dono percebe de imediato.
- ✅ **O favicon foi corrigido.** Até 11/09/2026 ele era uma **gota inventada**
  por quem escreveu o site — o repositório do sistema só tinha o logo completo,
  e o símbolo isolado só apareceu com o manual. Agora sai de
  `marca/simbolo-cor-original.png`, que é a marca de verdade.
- Confirmar que a arte atual é a definitiva.

## 8. Infraestrutura (nossa, não da cliente)

- [ ] Levantar onde o DNS está hoje e para onde o domínio aponta — `infra/dns.md` §1
- [ ] **Cifrar os backups do prontuário** — `infra/deploy-na-vps.md` §1. Bloqueante
- [ ] Baixar as fontes — `estatico/fontes/baixar.sh`
- [ ] Criar Google Business Profile e casar o NAP
- [ ] Search Console e Bing Webmaster Tools

---

## Como conferir o que ainda falta

```bash
python3 construir.py --limpar && python3 verificar.py --publicar
```

A saída lista cada pendência e em quantas páginas ela aparece. Quando ela
fechar, o site pode ir ao ar.

### E antes de publicar, com a CSP de verdade ligada

```bash
python3 ferramentas/servidor-csp.py 8098 &
CHROMIUM=... node ferramentas/acessibilidade.mjs      # BASE=http://127.0.0.1:8098
```

⚠️ O `python3 -m http.server` **não manda CSP nenhuma**, e foi assim que 20
atributos `style=` inline atravessaram 17 checagens, o axe-core e toda a
conferência visual: local eles aplicavam, e em produção o navegador os
bloquearia **em silêncio** — a página carrega, só o espaçamento some. Estão
corrigidos, a checagem 18 recusa o atributo de volta, e este servidor é o que
pega a próxima família que a CSP bloqueia e nenhuma regra prevê.
