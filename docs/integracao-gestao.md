# Integração com a gestão da clínica

O sistema administrativo fica no repositório
[Clinica](https://github.com/lucaszaous-creator/Clinica), com cinco executáveis:
Gerente, Recepção, Clínico, Faturamento e Financeiro. O fluxo está descrito no
[manual de gestão consolidada](https://github.com/lucaszaous-creator/Clinica/blob/main/docs/gestao-consolidada.md).

| Componente | Responsabilidade | Integração |
| --- | --- | --- |
| Site institucional | Informações públicas, contato e orientação ao paciente | Arquivos estáticos, sem credenciais do banco administrativo |
| Portal presencial | Fluxos de documentos e assinaturas já implementados | API própria do repositório Clinica, conforme os contratos do portal |
| Recepção desktop | Agenda, cobranças do paciente, pagamentos e recibos | Serviços e lançamentos financeiros compartilhados com o Financeiro |
| Financeiro desktop | Caixa, contas, recebíveis, conciliação e estoque | Origem dos registros financeiros e da conferência de depósitos |
| Gerente desktop | Acompanhamento consolidado e resolução de pendências | Indicadores dos serviços responsáveis, com navegação e permissões por função |

## Fluxo operacional

O contato recebido pelo site segue para o atendimento da clínica. A equipe
identifica ou cadastra o paciente na Recepção e vincula a cobrança à sessão ou ao
pacote. A tela de pagamentos registra a forma e a data efetivas; o Financeiro
confere caixa e banco; o Gerente acompanha resultado e pendências.

O site não deve informar que uma cobrança está paga apenas porque o paciente
abriu uma página, clicou em um link Pix ou enviou um comprovante. Links de contato
e assinaturas do portal não equivalem à baixa de uma cobrança.

Esta consolidação não acrescenta checkout público nem consulta de saldos no
site. Uma futura cobrança on-line precisa de contrato próprio: identificação da
cobrança, autorização por paciente, confirmação verificável do provedor,
idempotência, valor e moeda conferidos, auditoria e tratamento de estornos. Sua
integração deve atualizar os mesmos lançamentos do sistema administrativo.

## Publicação e verificação

As alterações da gestão desktop não exigem acesso do Nginx ao PostgreSQL nem
mudança no contrato do portal. Os pacotes de site, portal e executáveis continuam
separados. Atualizar uma parte não comprova que as demais foram implantadas.

Para conferir o institucional a partir de um checkout limpo:

```powershell
python ferramentas/baixar-fontes.py
python construir.py
python verificar.py --autoteste
python verificar.py
python seo.py
python -m unittest discover -s tests -v
```

Os testes dependem da pasta `publico` gerada pelo build. O portal conserva seu
workflow próprio. As verificações locais não alteram a VPS nem publicam conteúdo.
