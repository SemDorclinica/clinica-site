# Clínica SemDor — site institucional

Site estático em HTML/CSS, com Python da biblioteca padrão para gerar arquivos.
O Nginx serve arquivos; não há aplicação, upload ou conexão ao banco no site.

A relação com os cinco módulos administrativos, os pagamentos da recepção e o
Gerente está em [Integração com a gestão](docs/integracao-gestao.md).

O [portal presencial de assinaturas TCLE/BSV](docs/portal-assinaturas.md) tem
interface em `portal/` e serviço próprio no repositório Clinica. Seu pacote e CI
são separados do institucional; a integração está preparada para homologação.

A matriz de testes e as correções de layout estão em
[`docs/responsividade.md`](docs/responsividade.md). O CI exige a auditoria nos
três motores antes de liberar o pacote para publicação.

## Retomar a hospedagem — última conferência em 14/09/2026, 22h33

Todos os horários deste registro são de **Brasília (UTC−3)**. São evidências
da sessão, não monitoramento contínuo nem declaração sobre um estado futuro.

| Componente | Último estado confirmado |
| --- | --- |
| Site na VPS | Versão responsiva instalada às 22h03min55s; 34 arquivos conferidos contra o pacote do CI |
| Responsividade | 2.128 cenários e 55 fluxos aprovados, sem falhas, em três motores |
| Túnel Cloudflare | `clinica-site` saudável, conectado à VPS, com rotas para domínio e `www` |
| Registro.br / DNS | Transição encerrada; Google e Cloudflare já retornavam os novos nameservers por volta das 22h31 |
| Zona Cloudflare | Ativada; painel confirmou que o domínio estava protegido pela Cloudflare |
| HTTPS público | **Ainda pendente às 22h33:** Universal SSL em `Pending Validation (TXT) (Managed)` |
| Atualização automática na VPS | Pelo deploy automático do Clinica (`deploy-portal.yml`): a cada 15 min, o branch `publicado` novo vai para a VPS com `infra/atualizar.py --pacote` |

O conteúdo foi instalado e conferido na VPS, mas **o acesso HTTPS público completo
ainda não foi comprovado nesta sessão**. O certificado é a próxima dependência;
o painel informou que a Cloudflare fará sua validação sem ação do usuário.

Este README consolida os acontecimentos posteriores aos registros históricos
[`docs/hospedagem-estado-2026-09-14.md`](docs/hospedagem-estado-2026-09-14.md)
e [`docs/publicacao-2026-09-14.md`](docs/publicacao-2026-09-14.md). Nesses documentos,
"sem rotas", "DNS não alterado" e "aguardando delegação" descrevem etapas anteriores.

## Registro do trabalho e aprendizados

### Linha do tempo

| Horário em 14/09/2026 | Ação e resultado |
| --- | --- |
| Preparação inicial | Inventário da VPS, acesso por chave, instalação do site estático isolado e prévia privada via túnel SSH |
| 19h54 | Ensaio de restauração de conteúdo concluído em PostgreSQL 16 descartável: 77 tabelas; produção e backup original preservados |
| 20h16 | Túnel Cloudflare conectado, inicialmente sem rotas, conforme autorização de preparar antes da virada |
| Cerca de 20h29 | Após autorização de publicar e revisão da zona enviada pelo usuário, novos nameservers salvos no Registro.br; começou a transição de aproximadamente duas horas |
| Cerca de 20h30–20h31 | Versão sem RQE ativada na VPS, bloqueio global de indexação retirado e rotas públicas do túnel configuradas |
| 22h03min55s | Versão com correções de responsividade instalada; troca atômica dos arquivos, sem reiniciar o Nginx |
| 22h05 | Todos os 34 arquivos servidos pela VPS corresponderam ao manifesto; testes HTTP aprovados |
| Cerca de 22h31 | Novos NS vistos no DNS público e zona Cloudflare ativada; certificado entrou em validação |
| 22h33 | Cache DNS local limpo; computador passou a resolver os IPs Cloudflare. HTTPS ainda aguardava o certificado |

### 1. Hospedagem, acesso e preservação da produção

- VPS Locaweb `vps69933`, IP `177.153.66.251`; acesso SSH por chave como
  `clinica-admin`. Root via SSH permaneceu bloqueado. Como `sudo` exige senha,
  as operações administrativas usaram o console root autenticado da Locaweb.
  Não foi criado `NOPASSWD` nem concedido acesso ao grupo Docker.
- Docker foi instalado para servir o site em Nginx. O contêiner `clinica-site`
  executa como UID 101, com raiz somente leitura, rede `none`, sem portas
  publicadas, limite de 128 MiB, 0,5 CPU e 64 processos.
- O conector `cloudflared-site.service` fica no host e alcança apenas o socket
  do site: `/var/lib/clinica-site/socket/nginx.sock`. A conexão à borda usa QUIC.
  O serviço tem restrições próprias de rede, recursos e acesso ao sistema de arquivos.
- O site não recebe acesso ao banco, backups, chaves SSH ou socket Docker.
  As comparações antes/depois preservaram PostgreSQL, pgweb, SSH, Fail2ban,
  configurações protegidas, UFW e encaminhamento IP.
- A prévia `http://127.0.0.1:18100/` usa encaminhamento SSH ao socket da VPS;
  só funciona no computador com esse túnel aberto. Não é o domínio público.
- Não reinstalar a infraestrutura nem repetir os scripts de preparação inicial.
  Os relatórios administrativos permanecem em `/root/site-hospedagem-20260914/`.
  Nenhuma chave privada, senha, token ou conteúdo de pacientes foi incluído no README.

**Aprendizado do backup:** o servidor era PostgreSQL 16.15, mas o dump havia sido
gerado com `pg_dump` 18.4. O `pg_restore` 16 recusou o formato 1.16 do arquivo.
O ensaio usou o `pg_restore` 18.4 já instalado e restaurou o SQL em PostgreSQL 16
descartável, retirando somente do SQL temporário o `SET transaction_timeout = 0`
incompatível. O backup original não foi alterado. O ensaio usou
`--no-owner --no-privileges`: comprovou restauração de conteúdo, índices e
restrições, mas não de papéis, proprietários, permissões ou toda a infraestrutura.
Versão do cliente instalado não comprova a versão do banco; existência de backup
não comprova recuperabilidade. Detalhes e hashes estão no registro de hospedagem.

### 2. Conteúdo liberado e responsividade

Por solicitação expressa, o **RQE 42252 e a especialidade individual foram omitidos**
para publicar sem inventar a especialidade desconhecida. Foram mantidos o nome
Dr. Gustavo Henrique Fabris Lacerda, a identificação Médico, CRM-RJ 52-990914 e
registro PJ no CREMERJ 1206893-RJ. O validador exige o par completo se RQE ou
especialidade individual voltarem a ser anunciados. Isso não registra nova
aprovação médica ou de conselho.

Na revisão de responsividade, foram corrigidos problemas reais:

- Textos, botões e filhos de flex/grid podiam impor largura maior que a tela
  com fontes ampliadas; passaram a quebrar dentro da largura disponível.
- Cabeçalho e índice fixos podiam encobrir os títulos alcançados pelos links
  internos; passaram a acompanhar o fluxo da página.
- Em uma reprodução com área útil de 305 px e fonte raiz em 200%, a largura
  do conteúdo caiu de 432 para 305 px após a correção.

O resultado final cobre 16 rotas, 32 dimensões entre 320 e 2560 CSS px, limites
dos breakpoints, retrato/paisagem, texto e fonte raiz em 200%, espaçamento ampliado
e emulação adicional de iPhone, Pixel e iPad. Foram **2.128 cenários e 55 fluxos,
zero falhas**, em Chromium 153.0.8010.12, Firefox 155.0 e WebKit 26.6. Os fluxos
incluem teclado, toque, JavaScript desativado, navegação, FAQ, índice e
disponibilidade dos links de agendamento e mapa, sem iniciar conversas externas.

Houve também inspeção visual de telas estreitas, tablet, paisagem e texto ampliado.
Os testes existentes de conteúdo, SEO, acessibilidade, movimento reduzido, CSP,
HTTP, isolamento, implantação e reversão passaram. **Isso é aprovação da matriz
testada, não certificação de todos os aparelhos físicos ou versões de navegador.**
Cobertura e reprodução: [`docs/responsividade.md`](docs/responsividade.md).

### 3. Versão efetivamente implantada

| Evidência | Valor |
| --- | --- |
| PR da versão responsiva | [#3, integrada](https://github.com/lucaszaous-creator/clinica-site/pull/3) |
| CI final aprovado | [34915135484](https://github.com/lucaszaous-creator/clinica-site/actions/runs/34915135484) |
| Commit fonte | `d76ebbdf1cae30a0e7bd48a862cc44d0906e9318` |
| Commit do pacote `publicado` | `e74550481d695d41a0076e09b2870341db44d0fa` |
| Alvo de `/srv/clinica-site/www/current` | `releases/e74550481d695d41a0076e09b2870341db44d0fa-responsivo` |
| Versão pública anterior preservada | `releases/d9336de2ae989fb845c585e777b1d2f0410f9216-publico` |
| SHA-256 do pacote tar | `14c5633935653bb1f8637ab8c789c8d94e79776bef1ccc75190844d5b6470d2c` |
| Relatório de instalação na VPS | `/home/clinica-admin/responsive-stage/resultado.json` |

O pacote foi extraído do branch `publicado`, conferido pelo atualizador,
transferido com verificação de hash e ativado pela troca atômica de `current`.
Na conferência posterior, os 34 arquivos servidos tinham os mesmos hashes do
manifesto aprovado. Páginas, cabeçalhos, métodos, redirects, favicon, sitemap
e erros também passaram contra o Nginx real na VPS. A versão responsiva não
exigiu reinicialização do Nginx e preservou o estado protegido do servidor.

**Falhas de implantação que viraram regras de operação:**

1. No Windows, a conversão LF/CRLF alterou o primeiro pacote e invalidou os hashes.
   Usar `git -c core.autocrlf=false archive` e validar o manifesto antes do envio.
2. A umask 077 de root criou subdiretórios inacessíveis ao UID 101. Na nova versão
   pública, todos os diretórios precisam de travessia, com modo 755, e arquivos 644.
   O ajuste se aplica à árvore do site, não a pastas sensíveis da VPS.
3. As tentativas recusadas preservaram ou restauraram a versão anterior.
   Diferenciar relatório de tentativa do relatório final bem-sucedido; não
   repetir cegamente scripts de ativação única que exigem destinos inexistentes.
4. A instalação desta sessão foi conduzida manualmente com verificações. O código
   do atualizador existe, mas a automação de atualização na VPS ainda falta.

### 4. Registro.br, Cloudflare, DNS e HTTPS: etapas diferentes

O domínio continua registrado no **Registro.br**; não foi transferido para a
Cloudflare. A Cloudflare recebeu a gestão do DNS e a entrada HTTPS do site, e a
VPS continua hospedando os arquivos.

Antes da troca, a zona completa visível enviada pelo usuário continha dois
registros A (`31.43.160.6`, `31.43.161.6`) e `www` como CNAME de `sites.framer.app`.
O e-mail informado usa **outro domínio**, `clinicasemdor.com.br`, que foi preservado.
O acesso autenticado ao Registro.br ficou no Chrome do usuário; a mudança foi
feita por ele, acompanhada por capturas de tela.

Configuração confirmada:

- Zona `clinicasemdormacae.com.br`, plano Free, configuração DNS Full.
- NS: `dimitris.ns.cloudflare.com` e `mallory.ns.cloudflare.com`.
- CNAME do domínio principal e de `www`, ambos com proxy ativo, para
  `9d0eb19c-ce64-46b7-a2a6-3609e2022a7d.cfargotunnel.com`.
- As duas rotas do túnel levam a `unix:/var/lib/clinica-site/socket/nginx.sock`;
  fallback `http_status:404`, sem rotas privadas ou novas portas públicas da VPS.
- Always Use HTTPS e Universal SSL habilitados. O DS antigo deixou de aparecer
  na consulta pública; DNSSEC ainda precisa ser reativado com os dados novos.

A sequência observada foi:

1. **Transição no Registro.br:** o contador de aproximadamente duas horas indicava
   a espera antes da delegação externa. Durante esse período, o DNS público ainda
   retornava `b.sec.dns.br` e `c.sec.dns.br` e os endereços do site anterior.
2. **Delegação e ativação:** por volta das 22h31, Google e Cloudflare retornaram
   os novos NS. A zona passou de pendente para ativa automaticamente durante a
   conferência. Não foi necessário reenviar a troca de servidores.
3. **Caches:** o computador ainda retornava os IPs anteriores. Após executar
   `Clear-DnsClientCache` uma vez, passou a retornar `104.21.5.45` e
   `172.67.132.245`. Esses são os IPs observados naquele momento, não valores a
   fixar manualmente no DNS; a configuração permanece por CNAME do túnel.
4. **Certificado HTTPS:** o painel mostrou
   `Pending Validation (TXT) (Managed)`, com a mensagem de que a Cloudflare
   validará o certificado por conta própria e nenhuma ação é necessária.
   O acesso HTTP à borda retornou 301 para HTTPS, mas a conexão HTTPS falhou.
   O Firefox exibiu `SSL_ERROR_NO_CYPHER_OVERLAP`, compatível com o certificado
   ainda não provisionado. A mensagem genérica de "software antigo" não
   comprovava que a VPS estivesse desatualizada.

**Aprendizado:** término do contador do Registro.br, atualização de caches,
ativação da zona e emissão do certificado são marcos distintos. O horário
estimado da delegação não é promessa de abertura do site por HTTPS. A Cloudflare
informa de 15 minutos a 24 horas **após a ativação da zona** para Universal SSL
em configuração Full; esse prazo não começa ao editar o Registro.br.
Não desabilitar HTTPS, a verificação de certificado ou outras proteções para
transformar uma falha em resultado aprovado.

Referências: [estados da zona Cloudflare](https://developers.cloudflare.com/dns/zone-setups/reference/domain-status/),
[ativação do Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/)
e [erro de conexão segura e certificado pendente](https://developers.cloudflare.com/ssl/troubleshooting/version-cipher-mismatch/).

### 5. Aprendizados sobre testes, tempo e custo

O trabalho de responsividade consumiu mais tempo e recursos do que deveria.
A matriz foi ampliada antes de estabilizar a infraestrutura do teste, e rodadas
completas foram repetidas por falhas da própria automação. Houve também execução
duplicada por eventos de push e pull request; uma execução redundante foi cancelada.
Essas falhas não devem ser apresentadas como se todas fossem defeitos do site.
Não foi apurado um valor monetário para esse consumo.

Problemas técnicos encontrados e soluções adotadas:

- WebKit aplicou `upgrade-insecure-requests` ao HTTP local. O CI passou a usar
  proxy TLS descartável em loopback, preservando a CSP de produção. O certificado
  de teste é aceito apenas no endereço fixo do ensaio; isso não valida HTTPS público.
- Uma preconexão TLS ociosa bloqueava o atendimento. O handshake foi movido para
  o processamento individual de cada conexão; o CI verifica esse caso.
- A espera por fontes pôde ficar presa. Foi adotado limite explícito de tempo
  e registro da etapa em andamento para distinguir travamento de falha visual.
- O ensaio de clique de um link externo no WebKit sem JavaScript apresentou
  comportamento indesejado. A verificação passou a conferir destino, visibilidade
  e ponto clicável sem emitir o clique externo; navegação interna continua testada.
- A cota de artefatos do GitHub ficou indisponível. Os resumos foram mantidos nos
  logs, e o processo passou a aguardar sua gravação completa antes de encerrar.
  Upload opcional indisponível não substitui nem dispensa os testes obrigatórios.

Para trabalhos futuros: reproduzir primeiro o defeito no menor cenário relevante;
validar a correção de forma dirigida; executar a matriz completa nos marcos
necessários para integração/publicação. Ampliar ou repetir testes somente com
mudança relevante, falha nova ou dúvida concreta. Dimensionar verificações ao
tipo de alteração e evitar a bateria de navegador para documentação isolada.
Rever separadamente os gatilhos duplicados do CI; eles **não foram corrigidos**
nesta atualização do README. Comunicar causa, próximo passo e limites com clareza,
sem prometer "100% de todos os aparelhos" nem ocultar os custos de repetição.

### Pendências para a próxima retomada

1. Confirmar certificado Universal SSL **Active** e acesso público HTTPS válido
   ao domínio e ao `www`, sem ignorar erros de certificado.
2. Conferir pela URL pública a versão implantada, HTTP→HTTPS, www→domínio principal
   preservando caminho/query, canonical, robots, sitemap, favicon e página 404.
3. Reativar DNSSEC com os novos dados fornecidos pela Cloudflare no Registro.br e
   conferir a cadeia; não reutilizar o DS do provedor anterior.
4. Preparar a atualização automática da VPS, incluindo tratamento da umask,
   verificação do pacote e teste de reversão. Não confundir o branch `publicado`
   atualizado no GitHub com uma atualização automática já instalada no servidor.
5. Tratar Search Console, sitemap, ficha comercial e indexação; revisar a rotina
   de backup e sua recuperação completa; reduzir execuções duplicadas do CI.

Nenhuma automação de acompanhamento periódico foi criada nesta sessão. O portal
do paciente permanece como trabalho futuro, separado do site institucional.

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
artefato testado, preservando o histórico do branch `publicado`. O atualizador
versionado prevê busca desse branch com deploy key de leitura, ativação atômica
e reversão em falha. A instalação dessa automação na VPS ainda está pendente;
as implantações relatadas acima foram conduzidas manualmente com verificações.

O GitHub apresenta dois checks: **Qualidade técnica** e **Prontidão para publicação**.
O segundo falha enquanto houver identificação obrigatória ausente ou falha técnica;
um teste técnico aprovado não equivale a implantação concluída. Por solicitação
expressa, esta versão omite o RQE e a especialidade individual. Se qualquer um
voltar a ser anunciado, o validador exige o par completo. O registro PJ no CREMERJ
1206893-RJ foi informado pelo solicitante e está separado do CRM do médico.
Ambos os checks devem estar aprovados antes de liberar uma versão publicável.
A integração da preparação na `main`, solicitada para continuar em outro computador,
não remove o portão: o CI só produz o branch `publicado` quando os testes e a
identificação anunciada passam. A preparação privada usava `X-Robots-Tag: noindex`;
o cabeçalho global foi retirado na ativação pública das 20h30. A página 404 mantém
seu próprio meta de não indexação. Liberar indexação no servidor não comprova
que o certificado externo foi emitido ou que o Google indexou o site.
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

## Portal da equipe (não há portal de paciente)

Decisão da direção (nov/2026): **não haverá portal de paciente**. `portal.clinicasemdormacae.com.br`
é o portal da EQUIPE: a raiz abre a entrada (`/profissional/`). Os termos de consentimento são
colhidos pela enfermagem durante o atendimento, de dentro do posto (`/profissional/termos.html`),
e o paciente só assina no tablet que a equipe preparou. O site institucional não tem link para o
portal. A proposta antiga de um portal de paciente fica em
[`docs/portal-do-paciente.md`](docs/portal-do-paciente.md) apenas como histórico.

## Diagnóstico do site anterior

Em 14/09/2026 a home respondeu 200 com título “My Framer Site”. Robots e sitemap
já estavam disponíveis, com uma URL. Não foi encontrado noindex nessa consulta.
Não confundir o relato histórico com uma prova da causa atual de não indexação.
Evidência: `docs/diagnostico-dominio-2026-09-14.json`.
