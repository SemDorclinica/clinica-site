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
