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
