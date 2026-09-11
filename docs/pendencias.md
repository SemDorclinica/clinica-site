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

**(c) Confirmar a Unimed.** O site escreve "Unimed · Costa do Sol e
intercâmbio", e o FAQ responde a pergunta de quem veio de fora com o plano da
cidade de origem — pergunta real numa cidade de petróleo. O sistema semeia as
duas linhas; confirmar que o intercâmbio é de fato atendido.

## 5. Fotografia — ⛔ o que chegou em 11/09/2026 não pode ir ao site

Chegaram dois retratos do médico. **Os dois têm marcas de imagem gerada por
IA**, e as marcas são concretas:

- o nome bordado no jaleco (“Dr. Gustavo Lacerda”) sai com as letras
  **derretidas**, no padrão típico de texto sintetizado;
- o brasão na manga é **rabisco ilegível** onde deveria haver texto;
- o relógio muda de mostrador entre as duas fotos, e o estetoscópio tem tubo e
  olivas mal formados;
- as duas são a **mesma pose, mesma luz, mesmo fundo**, mudando só detalhes do
  jaleco — a assinatura de variações geradas a partir de uma imagem.

Três razões para não publicar, e a primeira é a do cliente:

1. **“Não queremos traços de IA no site”** foi a instrução que abriu este
   projeto. Retrato sintético do responsável técnico é o traço mais visível
   possível, na página que existe para dizer quem ele é.
2. **CFM 2.336/2023**: publicidade médica não pode ser falsa. Um retrato que
   não é o médico é afirmação falsa sobre a pessoa que responde pela clínica.
3. É a **garantia aparente** que este projeto recusa desde sempre: parece
   prova de que existe um profissional ali, e não é.

**Precisa:** uma sessão de fotos de verdade. Celular recente com luz da janela
resolve — o que não resolve é imagem gerada nem banco de imagens.

- Fachada e recepção
- Consultório
- O médico — retrato, e não foto de crachá
- Sala onde o procedimento é feito, se for adequado mostrar
- Imagem de compartilhamento (1200×630) para quando o link for enviado por WhatsApp
- **Captura do mapa** com o pino e os links do Google Maps e do Waze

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
