# Busca orgânica e lançamento

## Diagnóstico medido em 14/09/2026

O domínio sem www redireciona para www. A página responde 200 com o título
“My Framer Site”. O robots atual permite rastreamento; o sitemap atual contém
somente a home. Nesta consulta não foi encontrado `noindex` nem `X-Robots-Tag`
bloqueante na home. A evidência está em `diagnostico-dominio-2026-09-14.json`.
O relato histórico de noindex não comprova a causa de uma ausência atual no Google.
Os links internos encontrados na home antiga apontam para `./`; não foi encontrado
um blog navegável. O domínio `clinicacdm.com.br` não resolveu neste ambiente.

## Implementação entregue

- HTML sem depender de JavaScript para conteúdo ou navegação.
- `<title>` único (o chamado “meta title” é este elemento), meta description,
  canonical absoluta, idioma pt-BR, viewport e um H1 por página.
- `robots.txt` (este é o nome correto) permitindo os recursos e apontando sitemap.
- Sitemap XML com exatamente as quinze páginas públicas; 404 excluída. Sem datas
  de modificação artificiais. `lastmod` só deve voltar com uma data editorial real.
- 404 real, `noindex` nela e proteção contra soft 404 no teste do Nginx.
- Favicons originais em PNG, inclusive 96×96 com URL estável e apple-touch-icon.
- Open Graph e Twitter Card, imagem de compartilhamento, dimensões e texto alternativo.
- Schema `MedicalClinic`, `WebSite`, `Person` para o médico, `BreadcrumbList` e FAQ
  derivado do conteúdo visível. Sem notas, avaliações ou coordenadas inventadas.
- Nome/endereço/telefone da fonte única, link Maps confirmado, navegação interna,
  imagens locais WebP, fontes locais e cache com revalidação.
- Redirects de www/secundário para canonical, preservando caminho/query;
  normalização de `/index.html` e barra final. Não redirecionar todas as 404 à home.
- Testes de SEO local, HTTP real, browser e bloqueios de publicação.
- Home com nome da clínica no H1, title e WebSite; páginas institucionais, guia do
  paciente, índice de leitura e mapa HTML. Entidades de página ligadas à clínica.
- Testes de links contextuais e profundidade, divergência de identidade, hierarquia
  de títulos, mapa HTML, HTML até 80 KB e CSS até 25 KB.

Não há necessidade de `meta keywords`, conteúdo em massa, páginas artificiais
para cada bairro, estrelas próprias ou repetição forçada de palavras-chave.
Não prometemos posição, indexação ou rich results: são decisões do Google.

## Antes do DNS

1. Confirmar acesso administrativo à VPS, DNS e Search Console da clínica.
2. Exportar a zona DNS inteira: A/AAAA/CNAME, MX/TXT, verificações, DKIM, SPF,
   DMARC, CAA, DS e todos os subdomínios. Preservar os serviços do `Clinica`.
3. Exportar páginas conhecidas pelo Search Console e links relevantes; completar
   o mapa de redirects se forem encontradas URLs antigas além da home.
4. Ensaiar o container, atualizar/reverter e conferir isolamento e recursos.
5. Confirmar a especialidade correspondente ao RQE 42252, ainda não informada.
   O registro PJ no CREMERJ 1206893-RJ foi confirmado pelo solicitante e aparece
   separado do CRM do diretor. Conferir a identificação com o certificado atual
   do estabelecimento na revisão de lançamento; não houve validação independente
   pelo cadastro público, cuja busca exigiu CAPTCHA.
6. Conferir a entrega no e-mail `contato@clinicasemdor.com.br`: ele foi informado
   pelo solicitante e tem domínio diferente do site. Não o “corrigir” por suposição.
7. Conferir política revisada e infraestrutura realmente configurada. Não afirmar
   localização de todo tratamento apenas pela localização do banco principal.

## Virada

Configurar domínio canônico `clinicasemdormacae.com.br` e www na mesma virada:
o site antigo redireciona no sentido contrário; deixar uma ponta antiga cria loop.
Somente depois do teste local na VPS, apontar ambos para o túnel. Redirecionar o
domínio secundário somente se sua titularidade e configuração forem confirmadas.
Nunca trocar registros de banco, Worker, documentos, e-mail ou autenticação por
uma regra genérica de site. Restaurar os registros anteriores em caso de falha.

## Search Console e presença local

- Verificar propriedade de domínio via TXT; registrar também o host canônico quando útil.
- Enviar `https://clinicasemdormacae.com.br/sitemap.xml`.
- Inspecionar URL ao vivo: HTTP 200, renderização, canonical declarada e escolhida,
  recursos acessíveis e indexação permitida. Solicitar indexação da home e páginas principais.
- Examinar relatório de indexação, ações manuais, segurança e estatísticas de rastreamento.
- Validar dados estruturados no Rich Results Test e Schema Markup Validator.
- Conferir propriedade do Google Business Profile já indicado pelo link Maps;
  atualizar a ficha existente, sem criar duplicata. Usar dados consistentes e reais.
- Submeter o sitemap ao Bing Webmaster Tools após verificar a propriedade.
- Após a virada: conferir no dia seguinte; revisar indexação em 7/14/30 dias e
  consultas, impressões, cliques e CTR em 30/60/90 dias. Prazos são de acompanhamento,
  não promessas de que o Google indexará nesse intervalo. Nenhuma automação foi criada.

Essas etapas exigem contas verificadas; não estão concluídas apenas por haver código.

## Referências oficiais

- [Google: guia para desenvolvedores](https://developers.google.com/search/docs/fundamentals/get-started-developers)
- [Google: conteúdo útil e confiável](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [Google: favicon](https://developers.google.com/search/docs/appearance/favicon-in-search)
- [Google: sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
