# SafeID no portal — aplicação em produção em 16/09/2026

Horários de Brasília (UTC−3). Branch de trabalho: `codex/atendimento-tablet`.

O responsável confirmou a assinatura na homologação. A via de prescrição interna
de paciente fictício foi aberta no visualizador, identificada como assinada pela
Safeweb RFB v5 às 19h52. Não foi realizado ensaio adicional de validação externa
do PDF. A interface permanece no commit `55d0727d86b8dfc6c4a27dada108c6e924ea3b56`.

Após autorização, o mesmo pacote de autoridades públicas foi aplicado ao perfil
`clinica-tablet` na VPS. O serviço de produção reconheceu a cadeia ICP-Brasil v5 /
RFB v4 / Safeweb RFB v5 e foi reiniciado às 20h03min31s, retornando saudável.
O pacote adicionou três certificados públicos; não alterou o código do assinador,
a confiança global do Linux, os dados clínicos nem as credenciais.

O release de produção continuou `tablet-release-970b553cb536-55d0727d86b8`.
Banco, homologação, túnel, proxies SafeID, SSH e Fail2ban mantiveram os mesmos
processos. Relatório na VPS: `/home/clinica-admin/tablet-stage/cadeia-producao.json`.

## Conferência após a instalação

| Verificação às 20h04 | Resultado |
| --- | --- |
| Saúde e consultório de produção | HTTP 200, HTTPS válido |
| Agenda e fila de infusões sem autenticação | HTTP 401 |
| Saúde da homologação e site institucional | HTTP 200 |
| Cache e proteção da interface clínica | no-store, CSP, HSTS, frame-ancestors none |
| Cadeia no perfil do serviço | Reconhecida; segunda conferência não adicionou certificados |

A instalação está concluída. **Ainda falta conferir uma assinatura real em
produção com o titular**. A assinatura aprovada nesta sessão foi feita no
ambiente de homologação; não foram criados documentos fictícios em produção.

Detalhes técnicos e hash do pacote no
[registro do backend](https://github.com/lucaszaous-creator/Clinica/blob/codex/atendimento-tablet/deploy/tablet/cadeia/README.md).

Portal: https://portal.clinicasemdormacae.com.br/profissional/
