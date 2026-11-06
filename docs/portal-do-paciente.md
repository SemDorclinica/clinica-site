> **Arquivada (nov/2026):** a direção decidiu que não haverá portal de paciente. O portal é da equipe; os termos são colhidos pela enfermagem no posto (`/profissional/termos.html`). Ver README, "Portal da equipe".

# Portal do paciente — proposta de integração e segurança

Análise de código em 14/09/2026. Base: `lucaszaous-creator/Clinica`, branch `main`,
commit `61d5cd43fd2dcf32eb45962f69048ae99a16790f`. O checkout de trabalho da clínica
foi preservado; a versão do GitHub foi lida pelo Git. Nenhum dado de paciente,
credencial, banco ou serviço de produção foi acessado. Este documento é uma
proposta para a próxima implementação, não um portal já implementado ou uma
certificação de segurança da VPS.

## Decisão recomendada

Criar um aplicativo ASP.NET Core exclusivo para pacientes, em subdomínio próprio
(proposta: `portal.clinicasemdormacae.com.br`), com identidade, cookies e permissões
separados dos funcionários. No site institucional haverá apenas o link de entrada,
quando o serviço estiver pronto. Não colocar login, dados clínicos ou credenciais
no build estático de `clinica-site`.

A integração deve passar por uma API privada e pequena, desenvolvida no repositório
`Clinica`, com operações específicas de consulta e entrega de documentos. O portal
não recebe a conexão administrativa usada pelos desktops nem acesso genérico ao
repositório de dados. A API valida a identidade do paciente e a autorização sobre
o documento; autenticar apenas o serviço por uma chave compartilhada não basta.

```mermaid
flowchart LR
    S[Site institucional] -->|Link de entrada| P[Portal ASP.NET Core]
    U[Paciente autenticado] -->|HTTPS e sessão exclusiva| P
    P -->|Canal privado autenticado e identidade do paciente| A[API restrita no Clinica]
    A -->|Vínculo e autorização por documento| D[Consultas clínicas restritas]
    A -->|Leitura autenticada| F[Arquivos privados]
    A --> T[Registro durável de acessos]
```

Usar ASP.NET Core Identity para o ciclo de contas, senha, MFA e recuperação, evitando
criar um protocolo de autenticação próprio. O backend do portal pode renderizar
as páginas no servidor; não há necessidade de uma SPA para listar e baixar arquivos.
Recomendo .NET 10 LTS para os novos componentes. O sistema inspecionado usa .NET 8,
cujo suporte termina em 10/11/2026; .NET 10 é suportado até 14/11/2028. Compatibilidade
das bibliotecas compartilhadas e do EF Core precisa entrar no primeiro build da
integração, sem atualizar toda a suíte como efeito colateral.
[Política oficial de suporte](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core).

## O que o repositório já oferece

| Evidência no código inspecionado | Consequência para o portal |
|---|---|
| [`Clinica.Web/Program.cs`](https://github.com/lucaszaous-creator/Clinica/blob/61d5cd43fd2dcf32eb45962f69048ae99a16790f/src/Clinica.Web/Program.cs#L29) autentica `UsuarioSistema` e permite busca de pacientes/ficha por permissões de funcionário | Não conceder `VerProntuario` a pacientes nem reutilizar essas rotas como portal. Elas foram feitas para a equipe. |
| O cookie tem duas horas com renovação e uma fotografia das permissões; não há revalidação de revogação nesse fluxo | Adotar sessão revogável no servidor, limite absoluto e verificação de conta/vínculo a cada acesso protegido. A renovação atual não equivale a expiração absoluta de duas horas. |
| [`HashSenha`](https://github.com/lucaszaous-creator/Clinica/blob/61d5cd43fd2dcf32eb45962f69048ae99a16790f/src/Clinica.Domain/HashSenha.cs#L18) aceita seis caracteres; `AcessoService` distingue conta desativada e bloqueada | Não copiar a política interna para o público. Usar política própria, MFA, respostas uniformes e limitação de tentativas. |
| `DocumentoClinico`, `Evolucao` e `ResultadoExame` têm `PacienteId`; documentos têm referência ao arquivo assinado | Há vínculos para realizar a autorização e servir os bytes originais. Falta a relação entre conta do portal, paciente e disponibilização. |
| [`ResultadoExameService.ConteudoDoLaudoAsync`](https://github.com/lucaszaous-creator/Clinica/blob/61d5cd43fd2dcf32eb45962f69048ae99a16790f/src/Clinica.Application/Servicos/ResultadoExameService.cs#L152) recebe só o ID do resultado; anexos têm método semelhante | Esses métodos internos não devem ser expostos diretamente. O novo serviço deve verificar titularidade antes de acessar os bytes. |
| [`PublicacaoDocumento`](https://github.com/lucaszaous-creator/Clinica/blob/61d5cd43fd2dcf32eb45962f69048ae99a16790f/src/Clinica.Domain/PublicacaoDocumento.cs#L101) gera links com token para receitas e alguns outros documentos; exclui prontuário/evolução | QR público para terceiros e acesso privado do titular são fluxos distintos. Não estender o link público a evolução ou resultados. |
| [`ArmazenamentoS3`](https://github.com/lucaszaous-creator/Clinica/blob/61d5cd43fd2dcf32eb45962f69048ae99a16790f/src/Clinica.Infrastructure/ArmazenamentoS3.cs#L51) tem caminhos público e privado; `MidiaProntuarioService` usa o privado | Reaproveitar a abstração de leitura, com credencial limitada e armazenamento privado separado para o portal. Verificar políticas reais: ausência de ACL pública no código não comprova privacidade do bucket. |
| [`AcessoProntuarioService`](https://github.com/lucaszaous-creator/Clinica/blob/61d5cd43fd2dcf32eb45962f69048ae99a16790f/src/Clinica.Application/Servicos/AcessoProntuarioService.cs#L125) tolera falhas de auditoria e suprime repetições por 30 minutos | Para downloads externos, registrar cada entrega de forma durável. A regra proposta não altera a tolerância do atendimento interno. |

O projeto web já valida antiforgery manualmente nos POST de entrada e saída;
`DisableAntiforgery()` nesses endpoints não significa ausência dessa proteção.
Também contém cabeçalhos de cache e proteção de enquadramento. Esses controles
são aproveitáveis como referência, mas não resolvem a autorização por paciente.
Não foi executado teste de intrusão no sistema em produção.

## Identidade e primeiro acesso

1. A recepção confirma a identidade e o contato do paciente no cadastro existente.
   O convite é criado por uma ação autorizada e auditada no Clinica. Não criar
   contas automaticamente a partir de CPF, data de nascimento ou telefone informado.
2. O convite fica vinculado ao paciente e ao contato confirmado, tem uso único,
   validade limitada e token armazenado como hash. Abrir o link por GET não o consome:
   scanners de e-mail não podem concluir o cadastro. A ativação exige POST protegido.
3. A conta usa identificador próprio e vínculo explícito com `PacienteId`. CPF é
   dado de identificação, nunca senha ou prova suficiente de identidade. Duplicatas
   e cadastros em conflito exigem reconciliação pela clínica.
4. Senha longa, bloqueio de senhas comprometidas e segundo fator antes de exibir
   documentos. Proposta inicial: senha e TOTP, com recuperação assistida para quem
   perder o dispositivo. Passkeys podem ser acrescentadas com biblioteca mantida.
   Não reduzir a recuperação a perguntas pessoais ou ao conhecimento do CPF.
5. Recuperação e alteração do contato exigem verificação adicional, invalidam sessões
   anteriores e geram registro. Mensagens externas não revelam se a pessoa possui
   cadastro, atendimento ou exame. Nenhum convite foi enviado nesta análise.

Contas de responsáveis/dependentes precisam de vínculo, escopo, comprovação,
validade e revogação próprios. Não liberar acesso automaticamente por sobrenome,
telefone compartilhado ou parentesco declarado. Prever atendimento assistido
enquanto esse fluxo ainda não existir. O cadastro por convite controla identidade;
não deve transformar a liberação técnica em obstáculo ao exercício dos direitos do
titular, que continua tendo um canal de solicitação à clínica.
[Referência de autenticação e recuperação](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).

## Autorização que precisa existir no servidor

O navegador não escolhe qual paciente a sessão representa. A API recebe uma
identidade verificável, confere emissor, destinatário, validade e sessão, e resolve
o vínculo ativo no servidor. Não confiar em `X-Paciente-Id`, query string, campo
oculto ou ID enviado pelo frontend. Autenticação entre serviços protege o canal;
a identidade do paciente determina quais registros podem ser retornados.

Cada listagem, detalhe e download exige simultaneamente: conta ativa, sessão
válida, vínculo válido com o paciente do registro, tipo permitido e versão
disponibilizada. A consulta já deve incluir o filtro de titularidade; UUIDs são
apenas referências opacas e não substituem a autorização. A resposta para um
documento inexistente ou pertencente a outra pessoa deve ser equivalente.
Revogar o vínculo ou a conta deve bloquear a próxima requisição, inclusive de
uma aba já aberta. Usar a mesma regra para GET, HEAD, Range e visualização.
[Referência de autorização por requisição](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

Proposta de modelo: `ContaPaciente`, `VinculoPaciente`, `ConvitePortal`,
`SessaoPortal`, `DocumentoDisponibilizado` e `EventoAcessoPortal`. Identidade fica
separada de `UsuarioSistema`. Disponibilização referencia o registro clínico,
sua versão e hash, com data e autor; não duplica o prontuário inteiro. Unicidade,
concorrência e integridade referencial precisam de constraints e testes reais.

| Conteúdo | Entrega prevista |
|---|---|
| Prescrição | PDF original assinado, com status atual. Não regenerar, comprimir ou inserir marca d'água depois da assinatura. Conferir hash dos bytes entregues. |
| Evolução | Versão final disponibilizada ao titular, com autor, data e indicação de retificação. Rascunhos não entram automaticamente. Definir o fluxo de disponibilização com a direção clínica. |
| Exame | Resultado ou laudo anexado e disponibilizado. Distinguir pedido de exame de resultado. Validar arquivo e titularidade. |
| Cancelamentos/retificações | Preservar histórico e indicar estado atual; impedir apresentação de receita cancelada como ativa. Definir acesso histórico de forma explícita, sem apagar registros. |

O vínculo com atendimento, quando aplicável, vem do registro do Clinica. Não
condicionar acesso ao prontuário a pagamento nem dar acesso à ficha inteira por
ter encontrado um número de atendimento válido.

## Sessão, arquivos e operação

- Cookie exclusivo `__Host-PortalPaciente`, `Secure`, `HttpOnly`, `Path=/`, sem
  `Domain`, chaves de proteção próprias e persistidas com acesso restrito. Proposta:
  15 minutos de inatividade e oito horas de duração absoluta; reautenticação para
  recuperação, troca de contato e exportação completa. Revogação conferida no servidor.
  [Validação de cookies no ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/cookie?view=aspnetcore-10.0).
- Antiforgery em toda alteração por cookie, validação de origem e retorno local no
  login. Sem CORS amplo, tokens em localStorage ou compartilhamento de cookies com
  o site/equipe. Confiar em cabeçalhos de proxy somente do proxy conhecido.
- Limites por conta, IP e volume global, com contadores consistentes entre instâncias,
  para login, convites, recuperação e downloads. Mensagens neutras; alertas de abuso
  e limite de concorrência para proteger o sistema clínico de sobrecarga.
- PDF/laudo entregue por endpoint autenticado, sem URL pública permanente ou caminho
  do bucket no navegador. Arquivos fora do `wwwroot`; tamanho, assinatura de formato
  e MIME verificados. Conteúdo ativo ou desconhecido passa por quarentena; não
  renderizar HTML/SVG anexado na origem do portal. Não alterar bytes de PDF assinado.
- `Cache-Control: private, no-store`, `nosniff`, `no-referrer`, CSP restritiva e
  `frame-ancestors 'none'`. Sem analytics, pixels, service worker ou cache de CDN nas
  páginas privadas. Validar sessão também ao retomar aba/histórico; não alegar que
  cache headers apagam arquivos que o paciente já baixou.
- Registrar conta, vínculo, documento/versão, horário UTC, ação, resultado e correlação.
  Não registrar senha, token, conteúdo clínico ou corpo do PDF. Downloads exigem
  registro durável antes de liberar bytes; indisponibilidade da trilha deve produzir
  erro recuperável, nunca entrega silenciosa. Registrar também conclusão ou falha
  do transporte, sem prometer que o paciente abriu ou leu o arquivo.
- Portal e API em processos/contêineres próprios, com limites de recursos, rede mínima
  e credenciais exclusivas. API privada com acesso clínico de leitura restrita e
  escrita apenas nos registros de identidade/disponibilização/auditoria necessários.
  Sem porta pública do PostgreSQL, credencial do desktop, Docker socket ou montagem
  dos backups. Usuário de migração separado do usuário de execução.
- Bucket/prefixo privado com política verificada, criptografia e rotação de credenciais.
  Conferir links públicos já emitidos pelo fluxo de QR sem quebrá-los silenciosamente;
  o portal não converte evolução em publicação pública. Testar backup e restauração
  incluindo vínculos, sessões, chaves de proteção e documentos.

## SEO: separar descoberta pública de documentos privados

O institucional permanece indexável, com sua identidade, metadados e sitemaps.
O portal recebe `X-Robots-Tag: noindex, nofollow, noarchive`, páginas sem dados
clínicos antes do login e nenhum documento no sitemap público. `robots.txt` não é
controle de acesso: autenticação e autorização devem proteger até uma URL conhecida.
Cada acréscimo no site continua sujeito à política de SEO do README.

## Ordem de implementação e critérios de aceite

1. Criar componentes isolados no Clinica, base sintética de homologação, contratos
   restritos e migrations aditivas. Confirmar infraestrutura, recuperação de conta,
   disponibilização de versões e atendimento a responsáveis antes do piloto.
2. Implementar convite, vínculo, login/MFA, recuperação e revogação; depois, listagem
   e download por titularidade com auditoria. Não publicar uma tela de login que
   ainda encaminha o usuário a serviços internos sem essa autorização.
3. Integrar a disponibilização na rotina clínica e testar os PDFs originais. Ensaiar
   restauração, indisponibilidade do banco/storage, rotação de chaves e rollback.
4. Liberar piloto limitado após revisão de segurança, com conta sintética de cada
   perfil e monitoração. Conectar o link do site somente após a verificação completa.

Testes obrigatórios para o novo portal: paciente A não lê B por ID, URL direta,
HEAD, Range ou anexo; conta da equipe não entra como paciente; convite expirado,
reutilizado e submetido em concorrência falha; CPF conhecido não ativa conta;
revogação e troca de senha invalidam a próxima requisição; sessão não renova além
do limite absoluto; CSRF, enumeração, força bruta e recuperação indevida são
bloqueados; documento retirado/retificado não reaparece como vigente; PDF assinado
mantém hash; ausência de auditoria impede download; bucket rejeita acesso anônimo;
cache/CDN/SEO não expõem dados; reinício e rotação não perdem proteção ou histórico.

Esses são critérios propostos, ainda não executados no portal. As verificações
de design, SEO e CSP do site institucional não comprovam a segurança de uma
aplicação autenticada nem substituem esses testes.
