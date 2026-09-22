# Continuidade do atendimento

Esta interface requer a API com `ResumoAtendimentoTablet`, `EdicaoFichaTablet`,
`RascunhosTablet`, `RegistrosFichaTablet`, `AnexosFichaTablet` e `PendenciasPostoTablet`
do repositório Clinica. Interface e API devem ser promovidas no mesmo pacote.

O atendimento mostra protocolo e guias persistidos, avisos de convênio e situação
operacional da recepção. Salvar evolução continua disponível com convênio a definir;
concluir exige o cadastro definido. Conclusão clínica, baixa de guia e recebimento
são estados diferentes. A cobrança e a movimentação financeira ficam no sistema
Clínica, conforme o perfil de acesso.

A ficha permite anamnese e histórico, medidas, problemas/alergias, exames,
registros de enfermagem e anexos. Documentos admitem modelos e substituição ou
cancelamento justificado de rascunhos próprios. As permissões são verificadas
pela API em cada requisição. Nunca se altera uma via já assinada.

Na infusão, a prescrição arquivada recebe as assinaturas do médico e da enfermagem
lado a lado; a folha de checagens é separada. A tela identifica as duas pessoas e
indica quando a assinatura da folha de checagens ainda não foi arquivada.

`testar-interface-portal.mjs`, `testar-interface-clinico.mjs` e
`testar-posto-clinico.mjs` validam contratos simulados, reenvio, perfis, fonte 200%,
responsividade e acessibilidade. Testes reais do backend, homologação do pacote e
aceite dos titulares SafeID são camadas distintas; não inferir produção homologada
apenas a partir dos testes da interface.

## Modelos e formatação — setembro de 2026

Busca por parte do nome, sem distinguir acentos, com setas, Enter e prévia.
Salvar novo e atualizar selecionado são ações separadas. Após gravar, a interface
consulta a lista novamente e seleciona o registro devolvido pelo banco.
Infusões guardam os blocos e os parâmetros de preparo em `ConfiguracaoInfusao`.
Texto continua em campos simples; JSON com trechos de negrito/itálico acompanha
o conteúdo. Não se persiste HTML nem se usa armazenamento do navegador.

Requer a migration `20260921194019_ModelosClinicosFormatados` do Clinica e o
script administrativo `deploy/tablet/modelos-documento-permissoes.sql`.
API e portal precisam ser publicados juntos. Esta mudança não foi promovida
a produção durante a implementação. O PDF é gerado pelo backend atualizado.

`node ferramentas/testar-modelos-formatados.mjs` cobre busca além de 200 modelos,
teclado, salvar/reabrir/atualizar, negrito/itálico e linhas em branco. A imagem de
referência visual é `artifacts/modelos-portal-integrado.png`, capturada no portal
completo, com dados fictícios e o tema carregado.


## Estoque clínico — PR de continuação (22/09/2026)

Branch `codex/materiais-procedimentos`, vinculada à API da PR [Clinica #200](https://github.com/lucaszaous-creator/Clinica/pull/200). O usuário pediu salvar em PR ao chegar a 5% de uso disponível e continuar no dia seguinte; esta etapa não foi publicada na VPS.

O botão Salvar sessão pergunta pelos materiais usados, permite quantidade fracionada e múltiplos lotes, preserva os valores ao filtrar e exige declaração explícita quando não há consumo. O reenvio de uma gravação com resposta perdida conserva o pedido e a chave de idempotência. Requer GET `/api/clinico/atendimentos/{id}/materiais` e o campo `consumo` no salvamento da API de #200.

Validados: teste de valores/declaração/lotes; interface completa do consultório com reenvio, conclusão, 320–1180 px, fonte 200% e WCAG. `npm ci` e `python ferramentas/preparar-pdf-portal.py` preparam as dependências locais dos testes. O empacotamento inclui automaticamente `materiais.js`.

Pendente: registro complementar e estorno de materiais da enfermagem posterior à conclusão, conferência de todos os caminhos automáticos/legados e homologação integrada contra uma API isolada com banco descartável. Não fazer merge/publicar este portal sem a API correspondente. A continuidade geral está em `docs/estoque-clinico-contas-em-andamento.md` no repositório Clinica.
