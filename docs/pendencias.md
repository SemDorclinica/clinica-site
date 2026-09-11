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

## 3. Responsável técnico — ✅ QUASE FECHADO em 11/09/2026

A cliente confirmou: **Dr. Gustavo Lacerda · CRM-RJ 52-990914 · RQE 42252**, e
ele é também o **Diretor Técnico Médico** que responde pelo material publicado.

A linha do CFM 2.336/2023 sai agora de um lugar só (`registro_medico()`) — ela
estava escrita à mão em oito páginas, e é a linha que o conselho obriga em
toda peça.

| Ainda falta | Observação |
|---|---|
| **De qual especialidade é o RQE 42252** | Um RQE registra **uma** especialidade. A norma só permite anunciar especialidade COM registro, e um número sem dizer de quê não informa nada. Está na consulta pública do CFM |
| Formação | Graduação (instituição e ano), pós-graduações, títulos |
| Dois parágrafos sobre a prática | Escritos com o médico. Texto genérico não serve a ninguém |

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
