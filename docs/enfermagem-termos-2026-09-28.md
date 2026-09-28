# Portal da enfermagem

- Navegação em três áreas: Agenda, Execução de enfermagem e Pacientes.
- Termos disponíveis dentro da evolução BSV, na mesma página. O preenchimento da evolução é preservado ao retornar.
- Coleta conduzida pela enfermagem com assinatura do paciente; acesso da profissional preservado.
- TCLE identificado como assinatura única na clínica; alergia reaproveitada para conferência entre termos do mesmo paciente.
- Execução com Sim, Não e Não executável, justificativa para opções negativas e horário único replicado.
- Diluição total no cabeçalho das novas infusões, Observações e pressão arterial em dois campos.
- Foto do Dr. Gustavo substituída pela imagem fornecida e e-mail atualizado para contato@semdorclinica.com.br.

As imagens produzidas pelos testes usam somente dados fictícios. O teste `testar-posto-clinico.mjs` verifica as três áreas, coleta interna sem abrir aba e preservação do formulário. `testar-execucao-direta.mjs` verifica horário, confirmação por item, justificativa e cancelamento.
