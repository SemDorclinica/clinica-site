# Segurança do site e código no navegador

## O que é público

HTML, CSS, imagens, fontes e os dados estruturados necessários ao SEO são enviados
ao navegador. O visitante pode inspecionar e salvar esses arquivos. Desabilitar
atalhos, menu de contexto ou seleção não altera essa condição, prejudica o uso e
exigiria scripts que este site não utiliza. Minificação não é controle de acesso.

O código do gerador, configurações, histórico Git, testes, credenciais e arquivos
administrativos não pertencem à pasta publicada. A VPS serve apenas o resultado
estático. Nunca incluir segredos em HTML, CSS, imagens, comentários ou metadados.

## Barreiras implementadas

- Build com lista de extensões estáticas permitidas, excluindo arquivos ocultos
  e links simbólicos. Scripts, source maps, chaves e arquivos de configuração não
  são copiados. O verificador também recusa tipos inesperados na saída.
- CSP com `script-src`, `script-src-elem` e `script-src-attr` definidos como
  `'none'`. Sem `unsafe-inline`, `unsafe-eval`, CDNs ou bibliotecas de animação.
  JSON-LD local permanece como dado não executável para os buscadores.
- Verificação do HTML recusa scripts executáveis, handlers, `javascript:` inclusive
  codificado em entidades, dados embutidos, iframe, object, embed, form, base,
  style inline e meta refresh. Esta verificação é um bloqueio editorial de build,
  não um sanitizador para receber HTML arbitrário de usuários.
- Nginx recusa arquivos ocultos, caminhos administrativos, código de ferramentas,
  mapas, configurações, chaves e backups; não oferece listagem de diretórios.
  Somente GET e HEAD são aceitos. `nosniff` impede inferência de tipos de conteúdo.
- Conteúdo servido em modo somente leitura, container sem rede, acesso por socket
  Unix e publicação validada por manifesto. O sistema Clinica permanece separado.

Os controles reduzem a superfície de ataque e bloqueiam os casos verificados.
Não prometem impedir extensões do navegador, alterações locais em DevTools,
comprometimento do host ou das contas administrativas. A manutenção da VPS,
dependências, DNS e permissões continua necessária.

## Evidências reproduzíveis

1. `python construir.py --limpar` e `python verificar.py`: saída estática e SEO.
2. `python -m unittest discover -s tests -v`: código malicioso rejeitado, inclusive
   esquemas codificados, cópia sem arquivos internos e dados estruturados preservados.
3. `node ferramentas/movimento-seguranca.mjs`: navegador recebe a CSP e bloqueia
   quatro tentativas locais: script inline, arquivo de script, handler de clique
   e link `javascript:`. Nenhum servidor externo é usado. O teste mede execução,
   eventos de bloqueio e ausência da requisição do arquivo de script.
4. `python ferramentas/testar-http.py`, no CI: 404 por GET/HEAD para arquivos
   internos e CSP restritiva em respostas de sucesso, erro e redirecionamento.
   O CI cria sentinelas somente na instalação descartável para provar que o
   bloqueio funciona mesmo com esses arquivos presentes. Não entram no pacote.
5. `node ferramentas/acessibilidade.mjs`: navegação e conteúdo funcionam com a
   mesma proteção, sem JavaScript da aplicação, em celular e desktop.

Os testes automatizados não equivalem a auditoria de segurança irrestrita ou
certificação. O relatório de movimento e segurança é salvo em
`artifacts/auditoria-movimento-seguranca.json` e no resumo do CI.

## Fontes técnicas

- [MDN: Content-Security-Policy e script-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src).
- [MDN: preferência por movimento reduzido](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion).
