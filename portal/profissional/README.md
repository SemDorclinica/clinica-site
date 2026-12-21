# Consultório no tablet

Entrada: `/profissional/`, no mesmo host privado do portal. Requer a API clínica
do repositório `Clinica`, com `Portal:AtendimentoHabilitado=true`. Não publicar
esta pasta junto do site institucional: ela faz parte do pacote `portal-release`.

O profissional vê sua agenda, evolução, histórico, prescrições em texto livre,
infusões e mapa corporal. Copiar traz conteúdo para revisão; salvar mantém o
registro anterior. Ao salvar a sessão médica, conclui o atendimento e a sessão passa a contar nos valores.
Modelos de pontos cadastrados aqui ficam vinculados ao paciente.

**Evolução pendente (dez/2026).** No Meu dia de hoje, o `GET /api/clinico/dia` traz
`evolucoesPendentes` (`total` e até 50 `sessoes`): dias anteriores em que o paciente chegou
e a evolução não foi salva, a mesma lista do Meu dia do Consultório. O portal mostra o aviso
"Você tem N atendimentos de dias anteriores sem evolução. Evolua para que contem no seu repasse."
com **Evoluir agora**. Salvar a evolução de um dia anterior conclui o atendimento no servidor
com a data do horário. A sessão que o sistema concluiu sem evolução (`evolucaoQueFalta` no
atendimento) continua aberta só para a evolução que faltava; o botão vira **Salvar evolução**.
Em **Minhas pendências** elas aparecem em "Concluídas pelo sistema sem evolução".

## Áreas de trabalho

Com `Portal:A1:Habilitado=true` na API, **Meu certificado** permite cadastrar,
substituir e remover o e-CPF A1 individual (.pfx/.p12, até 128 KB). O portal guarda
o arquivo cifrado e solicita a senha a cada assinatura; não usa storage do navegador
para a credencial. Remover a credencial preserva os PDFs assinados.

**SafeID (de volta em 27/10/2026).** Com `Portal:SafeId:Habilitado=true` na API
(`GET /api/clinico/safeid`), receitas e documentos clínicos podem ser assinados com o
SafeID, ao lado do A1: o médico escolhe no diálogo de assinatura. Infusão (prescrição,
folha de execução e enfermagem) continua só com A1. Somente a URL de autorização da
Safeweb (domínios `pscsafeweb` e `pscsafeweb-homologacao`) e um identificador opaco chegam
ao navegador; a volta (`/profissional/?assinatura=<id>`) exige a sessão original e a
confirmação explícita **Assinar e arquivar**. Sem a rota na API, o portal mostra só o A1.
Verificar com `node ferramentas/testar-portal-safeid.mjs` (contrato simulado, sem Safeweb).

Publicar primeiro a API com a migration `20261001140452_CertificadosA1Profissionais`.
Os requisitos de cadeia ICP-Brasil, chaveiro persistente e homologação estão no
documento `docs/assinatura-a1.md` do repositório Clinica. Verificar o fluxo com
`node ferramentas/testar-portal-a1.mjs` (contrato simulado, sem certificado real).

A navegação separa trabalho do dia (agenda, fila de infusões e pendências),
prontuário (pacientes, documentos para assinar e modelos) e termos presenciais.
A página atual é identificada também para leitores de tela. No celular, as áreas
autorizadas se organizam em linhas visíveis, com alvos de toque preservados.

“Documentos” usa os rascunhos próprios de `GET /api/posto/pendencias` e abre
diretamente a aba de documentos da ficha. Documentos já emitidos são consultados
pela ficha do paciente; a lista de pendências não se apresenta como catálogo de
todos os documentos.

A fila de infusões usa `GET /api/posto/infusoes`. O `resumo` traz as contagens
globais por etapa autorizada e `acaoPendente` identifica a próxima ação de cada
linha: execução, assinatura da enfermagem, assinatura médica, regularização do
arquivamento ou revisão de rascunho. O portal mantém a leitura de `situacao`
quando os campos aditivos ainda não estão disponíveis. Assinatura recebida com
arquivamento pendente é apresentada como conferência, sem solicitar nova assinatura.
Quando o médico devolve uma infusão externa assinada, a fila mostra o motivo à
enfermagem responsável. A revisão cria outra folha vinculada; o PDF original
continua no histórico e a nova folha exige novamente as duas assinaturas. Essa
ação depende da migration `20260926120000_DevolucaoInfusaoExterna` no backend.

## Treinamento

O menu **Ajuda → Treinamento** abre aulas em vídeo para as funções do consultório.
A busca, os filtros e a lista de aulas funcionam também no celular. Os vídeos são
renderizados com Remotion a partir de capturas da interface real em um servidor
local com API e paciente fictícios; nenhuma captura acessa dados de produção.
A aula A1 mostra cadastro, revisão e confirmação com senha em uma API fictícia;
a assinatura com certificado real não é executada na demonstração. Os comandos para recapturar, renderizar e validar estão em
`ferramentas/treinamento-remotion/README.md`.

## Enfermagem e conclusão da sessão

O médico usa “Salvar sessão”, que conclui a parte médica e faz a sessão contar.
Em BSV e BSV + acupuntura, a evolução de enfermagem ausente continua pendente e pode
ser registrada depois. “Salvar sessão” na enfermagem salva somente suas observações,
preservando a conclusão médica e as guias. O formulário tem uma data e uma sessão,
dois blocos iniciais de hora/evolução e permite adicionar ou remover blocos (até 20
por envio). Cada bloco preenchido gera uma evolução própria com autoria, sinais e
intercorrência próprios. Blocos vazios são ignorados; os preenchidos são gravados
em uma transação, com recibo de repetição segura. Retificações continuam individuais.
O campo de alergia fica visível ao lado do botão Nega, sem resposta pré-selecionada.
Nega registra “Alergia: NEGA.” no texto daquela evolução, sem cadastrar uma alergia
falsa nem remover alertas anteriores. O servidor recusa negativa e descrição de
alergia simultâneas; a escolha não substitui o preenchimento da evolução.
Publicar esta interface somente após a API oferecer POST
`/api/posto/pacientes/{id}/enfermagem/observacoes`.
Registros avulsos podem ser vinculados depois à sessão original, mesmo concluída,
com justificativa e auditoria. A seleção da sessão é explícita.

Infusão realizada com orientação médica externa é registrada pela enfermagem e
assinada na área de execução. O responsável recebe a pendência para validar e
assinar o mesmo PDF, preservando a assinatura anterior. Não há conclusão de
atendimento nessa operação. Implantar junto da API com a migration
`20260917185911_EnfermagemVinculadaEValidacaoInfusao` e o serviço de conclusão por prazo.

Design: tokens de `Clinica/tokens`, logo original do site, superfícies planas,
azul-royal, controles para toque e navegação por teclado. Ao atualizar os tokens,
copiar os três arquivos de origem e verificar o espelho no repositório Clinica.
O desenho do corpo vem da API, da mesma definição usada pelo desktop e pelo PDF.

Sem Analytics, fontes externas, service worker, cache de prontuário, localStorage
ou sessionStorage. O rascunho existe em memória até Salvar evolução. Ao voltar de outra aba, a sessão é conferida em segundo plano, preservando
o formulário, o foco e a rubrica, sem tela de bloqueio ou recarga. Uma falha de
rede informa o problema sem cobrir o preenchimento. A entrega ao paciente no
portal bloqueia o consultório, inclusive nas outras abas. Inatividade exige login.
O consultório envia `POST /api/clinico/atividade` após interação real de teclado ou
ponteiro (no máximo a cada 45 segundos) e aguarda a resposta antes de gravar dados
clínicos. Leituras e verificações automáticas não renovam o prazo. Após 15 minutos
sem interação, chama `POST /api/sair`, limpa a tela e exige nova entrada; a API
também deve expirar a atividade clínica nesse prazo para proteger o refresh quando
a rede falhar. As abas do mesmo navegador compartilham apenas o sinal de atividade,
sem transmitir dados clínicos.

PDF.js é empacotado localmente, com versão travada no package-lock e licença
Apache 2.0. `npm ci` e `python ferramentas/preparar-pdf-portal.py` preparam os
arquivos; o empacotamento também os prepara. A via é renderizada por página,
sem iframe, aba avulsa, scripts do PDF ou download automático. Fechar o diálogo
ou mudar o acesso elimina o visualizador e seus dados da interface. Texto extraído
fica disponível para leitura acessível.

A1 e SafeID: cada método fica desativado até a configuração e homologação no backend.
Nenhuma assinatura simulada é apresentada como válida. Os PDFs arquivados,
inclusive os produzidos em versões anteriores, continuam acessíveis sem
regravação ou necessidade de cadastrar outro certificado para consultá-los.

## Entrada com autenticador (nov/2026)

O código compartilhado "Código de cadastro do tablet" saiu. A verificação em duas etapas
(Google ou Microsoft Authenticator) é **opcional**: quem ainda não ativou entra só com usuário e
senha e, a cada entrada, vê o convite "Proteja sua conta" (`<dialog>` modal; "Agora não" ou Esc
seguem para o destino — nenhuma recusa é guardada). "Ativar agora" mostra o QR code e a chave,
pede o código de 6 números e exibe dez códigos de recuperação uma única vez. No consultório, o
item **Ativar verificação em duas etapas** (grupo Conta) abre o mesmo percurso enquanto
`GET /api/sessao` disser `segundoFatorAtivo:false`. Quem já ativou digita o código a cada entrada,
salvo em dispositivo marcado como confiável por 30 dias, e pode entrar com um código de
recuperação. O percurso mora em `entrada-dois-fatores.js` (estilos em `entrada.css`) e é o mesmo
no consultório e no portal de termos (`/`).

Contrato: `POST /api/entrar` `{login, senha}` responde `{etapa:"codigo"}` ou
`{modo:"equipe", destinos, convidarSegundoFator}`; `/api/entrar/codigo` e
`/api/entrar/recuperacao` recebem `{codigo, confiar}` (401 código errado; 410 volta ao usuário e
senha). Dentro da sessão: `POST /api/conta/segundo-fator/iniciar` `{}` → `{conta, chave, qrSvg}`
(409 já ativa: avisa e segue) e `POST /api/conta/segundo-fator/ativar` `{codigo, confiar}` →
`{recuperacao}` (401 fica no passo e limpa o campo; 410 volta ao convite). `destinos` vem em
ordem de prioridade: o primeiro decide (`"gestao"` navega para `/gestao/`; `"posto"` abre o
consultório) e, no consultório, `"gestao"` em qualquer posição mostra o item **Gestão** no menu.
Ao recarregar, valem `destinos` e `segundoFatorAtivo` de `GET /api/sessao`. **Reabrir com a
sessão viva segue a mesma ordem do login** (24/11/2026): com `"gestao"` primeiro, a página vai à
`/gestao/` — antes, quem também tinha o posto ficava no "Meu dia" ao abrir uma aba nova ou o
atalho do celular. O posto fica só quando foi pedido: `?posto` (a porta **Meu dia** da gestão),
a volta da Safeweb (`?assinatura=`) ou a aba que já estava no posto — a única marca guardada no
navegador é `sessionStorage['portal-area']`, que some com a aba e é apagada pelo item Gestão e
pelo Sair. A ida automática à gestão deixa por 20 s a marca `sessionStorage['portal-ida-gestao']`,
que a gestão apaga ao abrir (`gestao-web.js`); se a página voltar aqui com a marca, a gestão recusou
(ex.: `Gestao__ExigirSegundoFator`) e o portal não a manda de novo — fica no posto, ou mostra a
entrada com aviso a quem só tem a gestão. Sem isso as duas páginas entrariam em laço. Enquanto o convite ou a ativação estão na tela, a revalidação ao
voltar de outro aplicativo não troca a tela.

O QR (`qrSvg`) é SVG gerado pela API, mas entra como dado não confiável: é lido com
`DOMParser`, só sobrevivem elementos e atributos de desenho, e o nó limpo é inserido na
página. Não se usa `<img src="data:...">` porque a CSP da API tem `img-src 'self'`.
Verificar com `node ferramentas/testar-portal-entrada-totp.mjs` (contrato simulado).

## Verificação

`node ferramentas/testar-interface-clinico.mjs` usa um contrato fictício obtido da
API de demonstração: cópia, pontos, modelos, texto livre, reenvio idempotente,
conclusão, modo paciente, XSS, largura de 320–1180 px, fonte 200% e axe/WCAG.
Os testes HTTP e de banco estão no Clinica. O CI do portal executa os percursos
antigo e novo antes do empacotamento.

Para usar a demonstração real, executar `tools/iniciar-demo-tablet.ps1 -Site ...`
no Clinica e entrar em `/profissional/` com `medica.demo` / `TabletDemo#2026`.
Essas credenciais só são criadas no modo Development com banco fictício isolado.

## Documento pelo WhatsApp (@SemDor, out/2026)

`assinar.html` é a página do link de uso único que a ponte manda ao médico quando ele escreve
"atestado Maria Silva 2 dias" ao número da clínica. Requer a API com
`Portal:LinkWhatsApp:Habilitado=true` (rotas `/api/link/*`, cookie próprio, 15 minutos) e a migration
`20261022192147_DocumentoPeloWhatsApp`. O token vem depois do `#` e sai da barra de endereço; a
página revisa o texto, emite, assina com o A1 já cadastrado em **Meu certificado** (ou conclui sem
assinatura digital) e põe o PDF na fila do WhatsApp da clínica. A senha do A1 só é digitada aqui.
Verificar com `node ferramentas/testar-portal-link-whatsapp.mjs` (contrato simulado).

## Assinatura começada na gestão web (nov/2026)

A gestão (`/gestao`) assina receitas e documentos pelas mesmas rotas do Consultório; a autorização do dono está em
`Clinica/docs/safeid-congelado.md`.

A Safeweb devolve sempre a `/profissional/?assinatura=<id>`. Quando a assinatura começou na gestão, há na aba a
marca `gestao-assinatura-safeid`, válida por 30 min, e o `clinico.js` devolve a pessoa a
`/gestao/?assinatura=<id>`, onde ela confirma "Assinar e arquivar". O SafeID começado no Consultório apaga a marca
(`safeid.js`), e então a volta fica aqui.

O `?assinar=&paciente=` do PR anterior saiu: a gestão assina ela mesma.
