# Continuidade do atendimento

Esta interface requer a API com `ResumoAtendimentoTablet`, `EdicaoFichaTablet`,
`RascunhosTablet`, `RegistrosFichaTablet`, `AnexosFichaTablet` e `PendenciasPostoTablet`
do repositório Clinica. Interface e API devem ser promovidas no mesmo pacote.

O atendimento mostra o protocolo, os avisos de convênio e carteirinha e a situação
operacional da recepção; a situação das guias é do Faturamento e não aparece aqui
(dez/2026). Salvar evolução continua disponível com convênio a definir; concluir
exige o cadastro definido. Conclusão clínica e recebimento são estados diferentes. A cobrança e a movimentação financeira ficam no sistema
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
aceite dos titulares A1 são camadas distintas; não inferir produção homologada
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


## Estoque clínico — adoção gradual (22/09/2026)

PR [clinica-site #20](https://github.com/lucaszaous-creator/clinica-site/pull/20), branch `codex/materiais-procedimentos`, com API da [Clinica #200](https://github.com/lucaszaous-creator/Clinica/pull/200).

**Salvar sessão** segue direto para `/salvar`, sem consultar estoque, perguntar por consumo ou declarar automaticamente ausência de materiais. O servidor expõe `materiaisHabilitados` somente para atendimento concluído abrangido pela ativação e quando a gerência libera o consultório. Sem essa capacidade, nenhum botão é exibido.

O botão opcional **Registrar materiais** abre GET `/api/clinico/atendimentos/{id}/materiais`. O POST no mesmo caminho envia `{idempotencia, consumo}`. Saldo insuficiente pode resultar em relato registrado com baixa pendente: o diálogo recarrega as quantidades persistidas, mostra o motivo e permite **Tentar baixa novamente**. Uma tentativa nova após regularizar o saldo usa nova chave; reenvio após resposta perdida conserva chave e conteúdo. Quantidades e lotes permanecem ao filtrar. Fechar sem registrar não declara ausência de consumo.

A validação de interface cobre conclusão com recurso desativado, liberação posterior, abandono, reenvio, recarga de pendência, baixa sem repetir conclusão, 320–1180 px, fonte 200% e WCAG. Captura do portal com tema real em `artifacts/materiais-baixa-pendente.png` (dados fictícios). `npm ci`, preparação de marca/PDF, testes de posto/modelos e empacotamento continuam aplicáveis.

Pendente na PR completa: registro complementar pela enfermagem, correção/estorno auditado e homologação integrada contra API isolada. Publicar em conjunto com a API correspondente. Não houve merge nem publicação nesta revisão. Continuidade detalhada: `docs/estoque-clinico-contas-em-andamento.md` no repositório Clinica.
