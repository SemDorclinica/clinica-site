# Portal presencial de TCLE e BSV

Implementação em `portal/`, consumida pelo serviço `Clinica.Assinaturas.Api` do
[Clinica](https://github.com/lucaszaous-creator/Clinica/tree/codex/termos-tablet).
Não incluir estes arquivos em `publico/`, no pacote institucional ou no Nginx do
site. A API serve a interface e os endpoints na mesma origem HTTPS.

O menu, o rodapé e o guia do paciente do site institucional levam ao endereço
**https://portal.clinicasemdormacae.com.br/**. O portal reutiliza logo, cores e
fontes originais. A equipe entra com as contas autorizadas do sistema Clinica;
o paciente rubrica os termos preparados, sem criar conta ou senha própria.

## Percurso da enfermeira e do paciente

1. A enfermeira entra com sua conta autorizada e o código de 6 números do seu
   aplicativo autenticador (segundo fator pessoal, que substituiu o antigo código
   de cadastro do tablet). Pode marcar "Confiar neste dispositivo por 30 dias".
2. A agenda e a busca mostram a situação de cada termo (pendente, recebido,
   assinado ou arquivado), considerando a validade diária do BSV. Seleciona o
   paciente, confere se a ficha corresponde ao atendimento, escolhe os termos
   pendentes e entrega o tablet. Na evolução, utiliza o paciente da sessão.
   Não é necessário solicitar ou redigitar CPF, documento ou data de nascimento
   para preparar a coleta; a identificação visual usa os dados já cadastrados.
3. O paciente lê o texto completo, responde todas as declarações, incluindo
   alergias, e faz uma rubrica própria para cada documento. Alterar respostas ou
   relato de alergias apaga a rubrica e exige nova confirmação.
4. O portal distingue recebimento da rubrica e arquivamento. Só mostra
   **Assinado e arquivado** depois da confirmação do servidor.
5. A enfermeira entra novamente para recuperar o tablet. No histórico do paciente,
   abre a via arquivada ou retoma uma falha de arquivamento sem pedir nova rubrica.

Alergia positiva fica registrada e exige avaliação da equipe. A coleta não
confirma atendimento, libera procedimento, fecha sessão ou gera faturamento.
Só o paciente assina; a enfermeira fica identificada como operadora.

## Demonstração e verificação

No checkout do Clinica, executar `tools/iniciar-demo-tablet.ps1 -Site <checkout>`.
A demonstração usa apenas pacientes fictícios e banco SQLite próprio, na porta
local 18120. Credencial fictícia: `demo` / `TabletDemo#2026`.

Neste repositório:

```sh
npm ci
npx playwright install chromium
node --check portal/portal.js
node ferramentas/testar-interface-portal.mjs
node ferramentas/testar-portal.mjs
python ferramentas/empacotar-portal.py
```

- `testar-interface-portal.mjs`: contrato **simulado**, executável sozinho e no CI.
  Cobre coleta direta e dentro da evolução sem redigitar dados cadastrais,
  seleção obrigatória de termos, respostas obrigatórias, nova rubrica após edição, rotação, reentrada,
  texto escapado e fontes em 200% nas larguras 320, 820 e 1280.
- `testar-portal.mjs`: exige **API de demonstração real** em banco novo. Confirma
  `demo=true` e endereço local antes de agir. Assina TCLE/BSV do paciente fictício 2,
  verifica bloqueio das rotas de equipe, arquivamento e downloads idênticos.
  PDFs, telas e resultado ficam em `artifacts/portal/`, ignorado pelo Git.
- O empacotador inclui os arquivos do portal, logo/fontes locais com licença e um manifesto
  com commit e hashes. Saída: `artifacts/portal-release/`.

O CI próprio do portal não executa a matriz de 2.128 cenários do institucional.
Alterações no institucional continuam verificadas no PR e no push da main.
Mudanças no workflow institucional também passam por essa verificação.

## Contrato e instalação

Contrato atual: **1**, anunciado por `/health`. Todas as mutações exigem o token
de `/api/sessao` no cabeçalho `X-CSRF-TOKEN`. Cookies de sessão e dispositivo são
HttpOnly, Secure e SameSite Strict em produção. A API restringe a sessão inteira
ao paciente após a entrega do tablet; ocultar botões não é o controle de acesso.

A interface não usa CDN, analytics, armazenamento local, service worker ou modo
offline. Ao alternar abas ou aplicativos, oculta o conteúdo e confere a sessão
no retorno, preservando busca, campos, respostas, rubrica e rolagem quando o
acesso continua igual. Troca de acesso ou expiração descarta o conteúdo anterior.
Uma falha de rede no retorno protege a tela e permite tentar novamente sem
apagar o preenchimento. Recarregar, fechar a página ou o Android descarregar a
aba ainda pode perder uma rubrica não enviada: ela existe somente na memória
da página. Uma rubrica já recebida continua preservada no servidor.

Endpoints, estados, configuração, permissões, backup e reversão estão no
[roteiro de operação do backend](https://github.com/lucaszaous-creator/Clinica/blob/codex/termos-tablet/docs/operacao-termos-tablet.md).

## Evidência de 15/09/2026

O teste contra API real passou com dois termos fictícios e zero erros de página.
Os dois PDFs foram reabertos byte a byte e suas seis páginas foram conferidas
visualmente. A emulação de toque/rotação e fontes ampliadas passou; ainda falta
homologação no tablet Android físico da clínica, escolhido pelo responsável.
O percurso automatizado usa emulação Galaxy Tab S9/Chromium.

O portal foi instalado na VPS em 15/09/2026 e responde em
https://portal.clinicasemdormacae.com.br/ pela rota Unix privada do túnel existente.
Backend `488f8c4`, interface `7d413ad`; banco real com modelos existentes 3 e 4.
A instalação foi precedida de backup e restauração PostgreSQL 16, seguida de
percurso HTTP com privilégios restritos na cópia privada. Os dois PDFs fictícios
foram arquivados e reabertos idênticos; não foram criados fictícios em produção.
HTTPS público retorna `no-store`, cache `DYNAMIC` e 401 para dados/PDFs sem sessão.
O menu, o rodapé e o guia do paciente estão publicados na VPS pelo pacote
`a6357054c986cfe9e4aad7fa7c49f5da7924f3ca`, do CI `34965408372`. A navegação pelo
botão e o login real foram conferidos, com abertura da agenda da enfermagem.
Confirmar Android físico e versão dos leitores desktop antes do piloto assistencial.
O antigo código de cadastro do tablet foi retirado (nov/2026): cada pessoa ativa
o próprio autenticador no primeiro acesso e guarda seus códigos de recuperação.

Ao transportar o branch `publicado` pelo Git no Windows, usar
`git -c core.autocrlf=false archive ...` e conferir os hashes antes de enviar.
Conversão de LF para CRLF altera os bytes e deve ser recusada pelo atualizador;
nunca refazer o manifesto para aceitar essa divergência.

## Confirmação e continuidade — 15/09/2026

Publicado na VPS: interface `c4ab81a`, backend `7ff2107`. A agenda e a busca
mostram a situação de cada termo. A ficha destaca a confirmação, data da
assinatura e a via arquivada. O retorno de outra aba revalida a sessão sem
recriar os formulários; perda de rede permite retomar o preenchimento na mesma
página. Troca de sessão continua descartando o conteúdo anterior.

Verificado: testes de interface (incluindo rubrica, rolagem, campos e busca após
alternância), percurso de dois termos contra API de demonstração, 2.549 testes
do Clinica, fronteira HTTP e CI Linux/PostgreSQL. As consultas novas e os PDFs
foram comparados na cópia PostgreSQL da VPS em transação somente de leitura.
A agenda autenticada em produção exibiu os novos estados sem erros de página;
o JavaScript público é idêntico ao pacote por SHA-256. Atualização sem migration
ou reinício do PostgreSQL; versão anterior preservada para reversão.
