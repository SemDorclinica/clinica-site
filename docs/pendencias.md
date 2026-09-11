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
| **CNPJ** | Política de privacidade, dados estruturados | Contrato social |
| CNES | Dados estruturados de estabelecimento de saúde | Cadastro do estabelecimento |

## 2. Onde e quando — o NAP

Nome, endereço e telefone precisam ser **idênticos, caractere por caractere**,
no site, no Google Business Profile, na Doctoralia e na AMMacaé. Divergência
faz o Google deixar de ter certeza de que as fichas são o mesmo lugar, e o
mapa é a maior fonte de paciente para clínica.

| Dado | Observação |
|---|---|
| **Endereço completo com CEP** | Fontes externas indicam *R. Dr. Luiz Bellegard, 407 — Imbetiba*. **Indício, não confirmação** |
| Latitude e longitude | Pino exato no Google Maps; entra nos dados estruturados |
| **Telefone** | Em `(22) 0000-0000` e em `+5522...` |
| **WhatsApp** | O print do site antigo trazia `(22) 9 9957-7446`. Confirmar |
| E-mail de contato | |
| **Horário de funcionamento** | Dia a dia. O sistema só tem jornada por profissional, que é outra coisa |
| Redes sociais | Perfis oficiais |
| Estacionamento e acessibilidade | Perguntas reais de quem tem dor e limitação de movimento |

## 3. Responsável técnico

A Resolução CFM 2.336/2023 exige nome, CRM e especialidade em toda peça, e
responsabiliza o Diretor Técnico Médico pelo material publicado. **Nada disso
existe no sistema** — o único "Gustavo" lá é nome de fixture de teste.

| Dado | Observação |
|---|---|
| **Nome completo** | Como sai na carteira do CRM |
| **CRM** | Fontes externas: `CRM 52.99091-4`; o print: `CRM-RJ 52-990914`. **Conferir na carteira** |
| **RQE, por especialidade** | O print traz `RQE 42252`. Só se anuncia especialidade com RQE |
| Formação | Graduação, pós-graduações, títulos, com instituição e ano |
| Dois parágrafos sobre a prática | Escritos com o médico. Texto genérico não serve a ninguém |
| **Quem é o Diretor Técnico Médico** | É quem responde pelo site perante o conselho |

## 4. O que a clínica faz — ✅ RESPONDIDO em 11/09/2026

A cliente confirmou, por escrito: **presta todos os serviços listados**, e
atende **Unimed, SulAmérica, Petrobras (AMS), Amil e particular**.

Está em `dados/clinica.py` (`ESPECIALIDADES`, `SERVICOS`, `CONVENIOS`), e daí
sai para as páginas — a lista existe num lugar só.

⚠️ **BRADESCO SAIU.** O site anterior o anunciava e ele não está na lista da
cliente. A **checagem 15** passou a recusar qualquer página que nomeie operadora
fora de `dados.CONVENIOS`, justamente para ele não voltar por descuido.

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

## 5. Fotografia

Fotografia real é o que mais separa um site de clínica de um site genérico.
Banco de imagens com estetoscópio é reconhecível e não constrói confiança.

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

- **Vetorizar o logo.** Hoje só existe PNG 1400×435 no sistema. SVG é nítido em
  qualquer tela e pesa uma fração.
- Confirmar que a arte atual é a definitiva.

## 8. Infraestrutura (nossa, não da cliente)

- [ ] **Cadastrar a SULAMÉRICA no sistema** — Configurações → Convênios, no
      Gerente. A migration semeia só Unimed Costa do Sol (Padrão), Unimed Costa
      do Sol Intercâmbio, Amil e Petrobras; **SulAmérica não está lá**. Sem o
      `ConvenioCadastro`, o paciente é atendido e a guia não nasce certa: o
      lançamento cai na recusa da parcela 92 ou a ficha fica em "a definir", e o
      lote TISS sai com o registro ANS global.
      ⚠️ **Clicar em "Adicionar".** Renomear a linha "Personalizado" foi o gesto
      que fez oito pacientes da Sul América faturarem como "Porto Saúde"
      (parcela 68) — o nome de uma operadora de verdade na guia de outra.
      Preencher também o **formato do número da guia** e o **registro ANS**.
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
