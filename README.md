# Clínica SemDor — site institucional

Site estático em HTML/CSS, com Python da biblioteca padrão para gerar arquivos.
O Nginx serve arquivos; não há aplicação, upload ou conexão ao banco no site.

A matriz de testes e as correções de layout estão em
[`docs/responsividade.md`](docs/responsividade.md). O CI exige a auditoria nos
três motores antes de liberar o pacote para publicação.

## Retomar a hospedagem

**Atualização:** a versão sem RQE já está ativa na VPS; rotas e CNAMEs Cloudflare
configurados. Registro.br confirmou a troca de servidores e iniciou transição
de cerca de duas horas. HTTPS externo ainda aguarda delegação/certificado.
Leia primeiro [`docs/publicacao-2026-09-14.md`](docs/publicacao-2026-09-14.md).
Os parágrafos seguintes registram a preparação anterior.

O site foi instalado na VPS em **preparação privada** em 14/09/2026. O acesso SSH
funciona com `clinica-admin`; o Nginx está saudável e as 16 páginas passaram nos
testes de navegador. **O domínio público ainda aponta para o site anterior.**
O túnel Cloudflare está saudável, sem rotas, com serviço habilitado na VPS.
A zona Free foi preparada; o DNS do Registro.br ainda não foi alterado.

Leia primeiro [`docs/hospedagem-estado-2026-09-14.md`](docs/hospedagem-estado-2026-09-14.md):
contém os caminhos da instalação, acesso de outro computador, testes realizados,
restauração de conteúdo do backup comprovada e etapas de DNS/HTTPS/SEO. O ensaio
de 14/09 às 19h54 restaurou 77 tabelas em PostgreSQL 16 descartável; não validou
papéis, proprietários nem permissões do ambiente de produção. Não reinstalar o
Docker nem executar novamente a preparação inicial. Nenhuma chave privada ou
credencial faz parte do repositório.

## Desenvolvimento

```sh
python ferramentas/baixar-fontes.py
python construir.py --limpar
python verificar.py --autoteste
python verificar.py
python seo.py
python -m unittest discover -s tests -v
python verificar.py --publicar
python ferramentas/servidor-csp.py 8099
```

Para a auditoria de navegador (ferramentas de desenvolvimento, não publicadas):

```sh
npm ci
npx playwright install chromium
node ferramentas/acessibilidade.mjs
node ferramentas/movimento-seguranca.mjs
```

## O que está implementado

Quinze páginas públicas e uma 404 real. A clínica, o médico, os serviços e as
orientações ao paciente têm páginas próprias, com navegação institucional,
índices de conteúdo, links relacionados e mapa HTML. A home identifica a
**Clínica SemDor em Macaé** e organiza o acesso aos atendimentos.

O design system usa a marca e as fotografias reais, tipografia local, cores e
espaçamentos compartilhados, leitura adaptada ao celular e controles nativos.
Movimentos e efeitos são feitos em CSS: entrada discreta, resposta dos botões,
links, navegação e FAQ. Respeitam movimento reduzido e impressão; o conteúdo fica
visível desde o primeiro quadro, preservando leitura e SEO.
SEO inclui metadados únicos, canonical, sitemap XML, robots.txt, favicons,
WebSite, MedicalClinic, Person, entidades de página e breadcrumbs coerentes.
Nenhuma promessa de indexação ou posição no Google.

- `dados/clinica.py`: dados confirmados e campos ainda desconhecidos.
- `dados/validacoes.json`: confirmação recebida do solicitante, com versão do texto;
  não é uma assinatura médica. Não se atribui revisão nova automaticamente.
- `publicacao.py`: validações de SEO, dados e manifesto de arquivos.
- `seo.py`: identidade da marca, links contextuais, profundidade, mapa HTML,
  entidades canônicas, hierarquia de títulos e orçamento de HTML/CSS.
- `conteudo/`, `modelos/`, `estatico/`: conteúdo e sistema visual.
- `infra/`: Nginx, Compose, updater e unidades systemd instalados separadamente.
- `docs/design-system.md`: padrões visuais e editoriais.
- `docs/seo-e-lancamento.md`: diagnóstico atual e roteiro de busca/migração.
- `docs/arquitetura-e-seo.md`: intenção de cada página e critérios de descoberta.
- `docs/pendencias.md`: valores e acessos que faltam.
- `docs/revisao-de-lancamento.md`: critérios, correções editoriais e limites da entrega.
- `docs/seguranca-do-site.md`: proteções verificadas e limites do código no navegador.

## SEO é requisito de toda alteração

**Cada acréscimo, página, componente, texto ou mudança visual deve preservar e
avaliar o SEO.** Uma entrega que prejudica a descoberta da clínica, a compreensão
do conteúdo ou a leitura no celular está incompleta, mesmo que pareça boa na tela.
Este critério também faz parte do modelo de pull request.

Antes de acrescentar algo:

1. Definir qual dúvida real do paciente será respondida e qual página atende
   essa intenção. Atualizar uma página existente quando já responde ao assunto.
   Não criar páginas quase iguais por cidade, bairro, convênio ou palavra-chave.
2. Manter **Clínica SemDor** no title e a identidade exata na home, cabeçalho,
   rodapé, Open Graph e schema. Endereço, telefone, e-mail e horários vêm de
   `dados/clinica.py`; não copiar versões independentes em componentes.
3. Usar URL descritiva estável, `titulo`, `descricao`, `rotulo`, `tipo`, `ordem`
   e, quando houver, `pai`. Title e descrição devem ser próprios da página;
   o H1 identifica o assunto. Não adicionar meta keywords nem repetir termos
   artificialmente. O chamado “meta title” é o elemento `<title>`.
4. Ligar a página no conteúdo de pelo menos outra página relevante, além dos
   menus. Incluir seu slug em `GRUPOS` no gerador para o mapa HTML. O sitemap
   XML é gerado automaticamente. A página deve ficar a até três cliques da home.
5. Garantir que os dados estruturados representem apenas o conteúdo visível e
   confirmado. Não inventar especialidades, autores, datas de revisão, avaliações,
   coordenadas ou disponibilidade. Uma edição não renova aprovação médica.
6. Preservar o HTML legível sem JavaScript, nomes de links descritivos, títulos
   hierárquicos, imagens com dimensões/alt, navegação por teclado e leitura em
   320 px. Imagens de pessoas e instalações devem corresponder à clínica real.
7. Manter resposta 200 nas páginas públicas, 404 nas ausentes, canonical absoluta,
   redirects sem ciclos, robots liberado e sitemap sem URLs de erro. Ao remover
   ou mudar uma URL, definir e testar o destino equivalente; não jogar tudo na home.
8. Rodar build, verificadores, regressões e navegador antes de entregar. Orçamentos
   atuais: HTML até 80 KB por página e CSS até 25 KB, sem compressão. Rever estes
   limites só com motivo e medições, não para esconder uma regressão.

`python seo.py` salva `artifacts/auditoria-seo.json`, com title, tamanho, links,
profundidade e erros por URL. `python verificar.py` também executa essas regras.
O navegador descobre as rotas pelo sitemap: páginas novas entram na auditoria
automaticamente. O CI publica os resultados no resumo mesmo quando a cota de
armazenamento de artefatos do GitHub está indisponível.

Ao abrir um PR, explicar a intenção atendida, as URLs afetadas, o impacto no SEO
e as verificações. Para toda adição, consultar também
[`docs/arquitetura-e-seo.md`](docs/arquitetura-e-seo.md).

## Fazer a clínica aparecer pela busca do nome

O código entrega os sinais técnicos e o conteúdo; a implantação e as contas de
busca completam o trabalho. Após a virada, verificar o domínio no Search Console,
enviar o sitemap, inspecionar a home e conferir canonical selecionada, indexação,
segurança e ações manuais. Conferir também a ficha existente no Google Business
Profile: nome real, site canônico, endereço, telefone e horários.

O link Maps fornecido resolve hoje para uma ficha com referência a “CDM - Clínica
da Dor Macaé” e Dr. Gustavo Lacerda. Essa diferença deve ser reconciliada pelo
administrador da ficha com a identidade real da clínica, sem criar duplicatas
ou acrescentar palavras-chave ao nome comercial. Não afirmar que essa diferença
é a causa da ausência na busca sem dados do Search Console.

Plano operacional e acompanhamento em [`docs/seo-e-lancamento.md`](docs/seo-e-lancamento.md).
Indexação é decidida pelo Google; nenhum arquivo isolado garante que aconteça.

## Produção na mesma VPS do Clinica

O deploy não deve alterar o PostgreSQL, certificados, portas ou aplicações do
`Clinica`. Container só lê o diretório público e tem limites de recursos. Usa `network_mode: none`: nenhuma interface externa ou porta publicada. O túnel no host se comunica com o Nginx por socket Unix.
Essas medidas reduzem riscos; compartilhar o kernel exige manutenção do host.

O CI verifica HTML, SEO, acessibilidade e o Nginx real, ensaia atualização e
rollback e prova o bloqueio ao host em ambiente descartável. Publica somente o
artefato testado, preservando o histórico do branch `publicado`. A VPS busca esse
branch com deploy key de leitura e ativa versões atomicamente; reverte em falha.

O GitHub apresenta dois checks: **Qualidade técnica** e **Prontidão para publicação**.
O segundo falha enquanto houver identificação obrigatória ausente ou falha técnica;
um teste técnico aprovado não equivale a implantação concluída. Por solicitação
expressa, esta versão omite o RQE e a especialidade individual. Se qualquer um
voltar a ser anunciado, o validador exige o par completo. O registro PJ no CREMERJ
1206893-RJ foi informado pelo solicitante e está separado do CRM do médico.
Ambos os checks devem estar aprovados antes de liberar uma versão publicável.
A integração da preparação na `main`, solicitada para continuar em outro computador,
não remove o portão: o CI só produz o branch `publicado` quando os testes e a
identificação anunciada passam. A prévia na VPS tem `X-Robots-Tag: noindex`;
retirá-lo só faz parte da virada pública, junto da validação de HTTPS e SEO.
Nenhum código deste repositório configura a VPS ou troca DNS automaticamente.
Roteiro: `infra/deploy-na-vps.md`.

## Código público e segurança

HTML, CSS, imagens e dados estruturados entregues ao navegador são inspecionáveis.
Bloquear F12, copiar texto ou clicar com o botão direito não protege o site. Não
adicionar essas restrições nem ofuscar o conteúdo que pacientes e buscadores leem.

O build copia somente recursos estáticos permitidos; scripts, source maps,
configurações e arquivos ocultos ficam fora da entrega. A CSP bloqueia scripts,
handlers e incorporações. O Nginx recusa caminhos internos mesmo quando arquivos
de teste existem na pasta servida. Nenhum segredo deve estar em recurso público.
Essas barreiras não impedem que alguém controle o próprio navegador ou copie o
conteúdo público; não representam garantia de invulnerabilidade.

## Próxima etapa: portal do paciente

A análise do código do repositório `Clinica` e a proposta de integração estão em
[`docs/portal-do-paciente.md`](docs/portal-do-paciente.md). O portal ainda não foi
implementado. Terá identidade exclusiva de paciente, autorização por documento
e integração privada; não reutilizar o login da equipe nem publicar prontuários
no site estático. Preservar o SEO institucional em cada acréscimo e manter páginas
autenticadas e documentos clínicos fora dos sitemaps e da indexação pública.

## Diagnóstico do site anterior

Em 14/09/2026 a home respondeu 200 com título “My Framer Site”. Robots e sitemap
já estavam disponíveis, com uma URL. Não foi encontrado noindex nessa consulta.
Não confundir o relato histórico com uma prova da causa atual de não indexação.
Evidência: `docs/diagnostico-dominio-2026-09-14.json`.
