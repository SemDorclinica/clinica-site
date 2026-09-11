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

## 4. O que a clínica faz — o item mais sério

⚠️ **O site anterior anunciava serviços que não existem no sistema da clínica.**

| Anunciado antes | No sistema |
|---|---|
| Acupuntura, Clínica da Dor, BSV, Psiquiatria, Endocrinologia, Geriatria, Ginecologia | ✅ Existem |
| **Fisioterapia** | ⚠️ Não é especialidade; existe só como perfil de usuário |
| **Psicologia** | ❌ Zero ocorrências no repositório inteiro |
| **Soroterapia** | ❌ Zero ocorrências. Existe "sala de infusão", que é outra coisa |
| **Reabilitação Cardiopulmonar** | ❌ Zero ocorrências |

E os convênios: o site antigo listava **Sulamérica** e **Bradesco**, e nenhum
dos dois está no sistema, que semeia Unimed Costa do Sol (Padrão), Unimed Costa
do Sol Intercâmbio, Amil e Petrobras.

O catálogo do sistema é aberto — a clínica pode oferecer e não ter cadastrado.
Mas **a lista publicada tem de ser a lista real**: anunciar serviço não prestado
traz o paciente para uma recusa no balcão, e é publicidade enganosa (CDC art.
37) antes de ser problema de conselho.

**Precisa:** lista assinada de especialidades (com o RQE de cada uma) e de
convênios.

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

## 7. Identidade visual

- **Vetorizar o logo.** Hoje só existe PNG 1400×435 no sistema. SVG é nítido em
  qualquer tela e pesa uma fração.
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
