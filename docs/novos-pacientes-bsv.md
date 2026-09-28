# Indicação de novos pacientes BSV

O portal profissional exibe **Novo paciente de BSV** durante a consulta do profissional configurado pela gestão. O botão registra a indicação pela API, mantém o rascunho clínico e fica desabilitado após a confirmação para evitar repetições.

A fila compartilhada, os filtros e o recall ficam nos aplicativos de Recepção, Faturamento e Gerente do repositório Clinica. Uma sessão BSV ou BSV + acupuntura agendada retira o paciente dos pendentes; cancelamento ou falta o devolve quando não há outra sessão válida nem realização posterior. Não é necessário escrever evolução.

Publicar este portal junto da API que contém `/api/clinico/atendimentos/{id}/novo-bsv` e da migration `20260928123100_AcompanhamentoPacientesBsvRecall`. Seguir `docs/acompanhamento-bsv-recall.md` no Clinica. Com API antiga, o botão permanece oculto.

Validação: `node ferramentas/testar-interface-clinico.mjs` exercita indicação, preservação do rascunho e regressões do atendimento nas larguras de celular/tablet.
