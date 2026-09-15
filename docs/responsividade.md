# Responsividade e cobertura de navegador

## Correções

- Textos longos podem quebrar dentro da largura disponível. Colunas flex/grid
  não impõem sua largura mínima ao conteúdo ampliado.
- Botões respeitam a largura do contêiner e permitem rótulos em mais de uma linha.
- Cabeçalho e índice acompanham o fluxo da página. Um cabeçalho mais alto devido
  à ampliação do texto não encobre o destino dos links internos ou o foco.

Na reprodução visual anterior, uma área útil de 305 px chegava a 432 px de
conteúdo ao ampliar a fonte raiz para 200%. Depois da correção, ambas mediram
305 px. Outro caso reproduzido: texto em 200%, tela de 1280 × 600, cabeçalho fixo
com 188 px e título do índice na posição 128 px, parcialmente encoberto.

## Bateria obrigatória no CI

`ferramentas/responsividade.mjs` usa o Nginx e os arquivos do pacote que será
publicado. Qualquer falha impede a publicação na branch `publicado`.

- 16 rotas: as 15 páginas públicas e a página 404 real.
- Chromium, Firefox e WebKit fornecidos pelo Playwright fixado no lockfile.
- 32 dimensões, com larguras de 320 a 2560 CSS px, retrato e paisagem.
- Testes antes, no ponto e depois dos breakpoints de 544, 896 e 1152 px.
- Em 320, 768 e 1280 px: texto calculado em 200%, fonte raiz em 200% e
  espaçamento ampliado (linha 1,5; letras 0,12 em; palavras 0,16 em;
  espaçamento entre parágrafos 2 em).
- Emulação adicional de iPhone 13, Pixel 7 e iPad de 7ª geração, incluindo
  orientações paisagem do iPhone e iPad, nos motores Chromium e WebKit.
- Verificação de documento, elementos e fragmentos de texto fora da tela;
  texto escondido em contêineres; imagens; viewport que permite zoom;
  respostas de FAQ abertas; erros de JavaScript.
- Fluxos com teclado, toque, JavaScript desativado e texto ampliado:
  pular para conteúdo, navegação, agendamento, mapa, abrir/fechar perguntas
  e alcançar os títulos pelos índices. Links externos são verificados sem
  iniciar conversas ou chamadas.

São **2.128 combinações de página/cenário** e **55 verificações de fluxo**.
A auditoria de acessibilidade existente também permanece obrigatória, assim
como movimento reduzido, CSP, HTTP, SEO, regressões, implantação e reversão.

## Reproduzir

Depois de construir o site e iniciar o Nginx e o proxy TLS descartável conforme
o workflow:

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
BASE=https://127.0.0.1:8443 TEST_TLS=1 node ferramentas/responsividade.mjs
```

`ENGINE=chromium`, `ENGINE=firefox` ou `ENGINE=webkit` restringe o motor para
investigação. O CI sempre executa os três.

O proxy TLS só escuta em loopback no runner e preserva os arquivos e cabeçalhos
do Nginx, incluindo CSP. Seu certificado efêmero é validado por `curl --cacert`;
os contextos Playwright aceitam esse certificado de teste exclusivamente no
endereço fixo `https://127.0.0.1:8443`. Isso não é validação do certificado público.
Não se remove `upgrade-insecure-requests`: WebKit também o aplica ao HTTP local,
como documentado no [bug 250776](https://www2.webkit.org/show_bug.cgi?id=250776).
A VPS não recebe esse proxy nem qualquer alteração de TLS por causa do teste.

Resultados em `artifacts/auditoria-responsividade.json`; imagens em
`artifacts/responsividade/`. O resumo também sai no log para sobreviver à
indisponibilidade da cota opcional de artefatos do GitHub.

## Limite da afirmação

Aprovação significa ausência de falhas detectadas nessa matriz e nos fluxos
descritos. Emulação não substitui aparelhos físicos, versões antigas ou testes
com todas as tecnologias assistivas. WebKit de teste não é uma execução do
Safari comercial. Não existe evidência aqui de uma certificação universal.

Referências: [emulação do Playwright](https://playwright.dev/docs/emulation),
[motores disponíveis](https://playwright.dev/docs/browsers),
[refluxo de conteúdo](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html),
[ampliação de texto](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).
