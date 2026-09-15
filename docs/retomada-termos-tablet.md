# Retomada — portal de rubrica BSV/TCLE no tablet

Branch dos dois repositórios: `codex/termos-tablet`.
Checkpoint solicitado para preservar o trabalho em caso de queda de energia.

## Onde está cada parte

- [Backend e registro detalhado da retomada no Clinica](https://github.com/lucaszaous-creator/Clinica/blob/codex/termos-tablet/docs/retomada-termos-tablet.md).
- [Plano completo aceito pelo usuário](plano-assinatura-bsv-tcle-tablet.md).
- A interface será construída em `portal/`, separada de `publico/` e do build do
  institucional. **Ainda não foi implementada neste checkpoint.**

## Requisitos confirmados

- Enfermeira vê pacientes do dia, seleciona o paciente, confere identidade e entrega
  o tablet. O modo paciente oculta e bloqueia funções da equipe também no servidor.
- Paciente lê e faz uma rubrica com dedo ou caneta em cada documento.
- A via assinada pertence ao documento e fica no prontuário; vínculo com sessão ou
  agendamento é opcional.
- Pergunta sobre alergias obrigatória e sem resposta preselecionada. Ausência de
  resposta impede rubricar/enviar; API também valida. Alergia informada gera alerta.
- Somente o paciente assina. A enfermeira é identificada como operadora da coleta.
- Mostrar conclusão somente depois do arquivamento da via final. Reenvio não duplica
  a assinatura. Voltar à equipe exige autenticação.

## Próxima entrega da interface

Criar entrada, agenda reduzida/busca, conferência da identidade, seleção de termos
pendentes, leitura e declarações, canvas de rubrica, confirmação, finalização e
consulta da via assinada pela equipe. A API do Clinica servirá estes arquivos e
`/api` na mesma origem, sem servidor Node adicional na VPS.

Contratos atuais estão em `Clinica.Application/Tablet/ContratoTablet.cs` e as rotas
em `Clinica.Assinaturas.Api/Program.cs`, na branch do Clinica. Antes de consumir,
conferir a revisão do backend indicada no registro de retomada.

No backend, a compilação inicial passou sem avisos/erros. Ainda faltam testes do
fluxo, migration, revisão de segurança, interface e homologação. Não houve
implantação deste recurso nem alteração do banco clínico ou dos serviços da VPS.

Manter testes focados e CI por componente. O checkpoint usa `[skip ci]` para não
disparar a bateria institucional em trabalho incompleto.
