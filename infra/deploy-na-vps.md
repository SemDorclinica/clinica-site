# Publicar na VPS do Clinica

Este roteiro substitui a instalação anterior. A VPS já tem um banco em produção.
Não executar scripts de migração do banco, reiniciar PostgreSQL, trocar pg_hba,
certificados, regras de acesso dos clientes ou registros de outros serviços.

## 1. Inventário e ponto de retorno

Na VPS `vps69933`, o acesso SSH administrativo é feito como `clinica-admin`.
O console do provedor permite uma sessão `root`, mas isso não significa que o
SSH permita o mesmo usuário: a configuração efetiva conferida em 14/09/2026
tem `PermitRootLogin no` e `PasswordAuthentication no`. Preservar ambas.
Não cadastrar uma chave em `/root/.ssh` como solução para esse bloqueio.

Testar a chave já autorizada de uma máquina administrativa conhecida, com
verificação estrita da identidade do servidor:

```sh
ssh -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -i CAMINHO_DA_CHAVE clinica-admin@177.153.66.251
```

O Fail2ban está ativo e aplica bloqueios temporários após falhas. Conferir os
logs pelo console antes de repetir tentativas; não desligar o serviço para
contornar um usuário incorreto. A instalação usa `sudo` ou o console root
autenticado do provedor, sem ampliar permanentemente permissões de acesso.

Conferir em leitura: `ss -lntp`, `free -h`, `df -h`, `ufw status numbered`,
`docker network ls`, unidades systemd e backups. Verificar que os limites do site cabem na máquina e que o caminho do socket está reservado ao site. Nenhuma porta TCP do host será publicada pelo container. Se Docker ainda não existe, planejar sua instalação:
ele altera regras de rede, o que merece ensaio antes de tocar no host do banco.

Documentar o último backup e comprovar restauração numa base descartável. O script
versionado de backup no Clinica produz dump PostgreSQL no formato custom (-Fc).
Para cifrá-lo, o procedimento deve preservar esse formato e restaurar com
`pg_restore`, com chave privada fora da VPS. Não substituir por um exemplo genérico
com `psql`, nem reduzir retenção/apagar cópias antigas durante esta implantação.
A cifragem e cópia externa devem ser verificadas no ambiente; este repo não as altera.

## 2. Separação de diretórios e credenciais

```sh
sudo useradd --system --home-dir /var/lib/clinica-site --create-home --shell /usr/sbin/nologin site
sudo install -d -o root -g root -m 755 /etc/clinica-site
sudo install -d -o site -g site -m 755 /srv/clinica-site/www
sudo install -d -o 101 -g 101 -m 755 /var/lib/clinica-site/socket
sudo install -d -o site -g site -m 700 /var/lib/clinica-site/.ssh
sudo -u site ssh-keygen -t ed25519 -N '' -f /var/lib/clinica-site/.ssh/id_ed25519
```

Cadastrar apenas a chave pública como deploy key SOMENTE LEITURA no clinica-site.
Validar a chave de host do GitHub contra os fingerprints oficiais antes de gravar
known_hosts; não desabilitar a verificação SSH. Manter arquivos SSH com dono site,
600. A chave privada não entra no container, no pacote publicado ou no GitHub.

```sh
sudo -u site env HOME=/var/lib/clinica-site git clone --no-checkout git@github.com:lucaszaous-creator/clinica-site.git /var/lib/clinica-site/repo
```

Instalar estes arquivos a partir de um commit revisado da branch principal:
`nginx.conf`, `compose.yml`, `atualizar.py` em `/etc/clinica-site/`, dono root,
arquivos 644. Instalar os dois arquivos `site-atualizar.service/timer` em
`/etc/systemd/system/`. Não consumir infraestrutura do branch publicado: ele contém
apenas `publico/` e `manifesto-site.json`. Mudanças de infraestrutura são explícitas.

## 3. Container sem rede

Imagem fixada em Nginx 1.30.4 Alpine, com digest do índice oficial multi-arquitetura
registrado no Compose. A versão substitui 1.28 antes da instalação: os
[avisos oficiais de segurança](https://nginx.org/en/security_advisories.html)
indicam correções em 1.30.4. Conferência em 14/09/2026 no
[registro oficial da imagem](https://hub.docker.com/v2/repositories/library/nginx/tags/1.30.4-alpine).
Atualizações futuras precisam de novo digest e dos testes de Nginx/HTTP/isolamento;
não voltar a uma tag flutuante. O pin não dispensa revisar avisos de segurança.

```sh
sudo systemctl daemon-reload
cd /etc/clinica-site
sudo docker compose config
sudo docker compose up -d
sudo docker inspect clinica-site --format '{{.HostConfig.NetworkMode}}'
```

O modo deve ser `none`. Não há bridge, gateway, porta publicada nem nova regra de
firewall para este container. Ele recebe um socket Unix em
`/var/lib/clinica-site/socket/nginx.sock`; cloudflared e o updater acessam esse socket
no host. Dentro do container, o diretório equivalente é `/run/site`.

A porta 8080 só escuta no loopback PRIVADO do container para healthcheck; não é a
porta 8080 da VPS. Não montar backups, Docker socket, Git ou chaves SSH. O único
bind mount gravável é a pasta do socket, sem dados clínicos. Ela pertence ao UID/GID
101 da imagem; o caminho deve ser atravessável pelo usuário do túnel e pelo updater.
O Nginx recebe 128 MiB, 0,5 CPU e 64 processos. Monitorar também o cloudflared no host.

## 4. Primeira publicação e atualização

O branch publicado só existirá quando o portão de conteúdo passar. Não remover a
trava para contornar dado faltante. O container pode ficar unhealthy antes da primeira
versão; assim que o artefato estiver disponível:

```sh
sudo systemctl start site-atualizar.service
sudo docker exec clinica-site nginx -t
curl --unix-socket /var/lib/clinica-site/socket/nginx.sock -fsSI http://localhost/
sudo systemctl enable --now site-atualizar.timer
```

O updater busca o SHA, confere manifesto/hashes, recusa symlinks/traversal/código,
prepara `www/releases/SHA` e troca `www/current` atomicamente. Se HTTP/CSP falharem,
retorna à versão anterior. Sem force push nem `git pull` no conteúdo servido.
Conferir logs: `journalctl -u site-atualizar.service` e status do timer. Retenção das
versões é manual nesta primeira entrega: monitorar disco e manter pelo menos as duas
últimas versões boas; nunca remover a ativa. Nenhuma exclusão automática ampla.

Rollback (suspender o timer para não republicar a versão ruim cinco minutos depois):

```sh
sudo systemctl stop site-atualizar.timer
sudo -u site env HOME=/var/lib/clinica-site python3 /etc/clinica-site/atualizar.py --rollback SHA_COMPLETO_DA_VERSAO_BOA
```

Corrigir/reverter na branch principal e aguardar novo pacote aprovado antes de
reativar o timer. Nunca usar `git reset --hard` no sistema Clinica.

## 5. Provar separação no servidor

Conferir `NetworkMode=none`, interfaces e montagens. De dentro do container, tentar
TCP para o IP real da VPS na porta 45432 deve falhar, assim como saída à internet.
Não usar 127.0.0.1 como única prova: ele é o próprio container. Conferir que nenhum
certificado, backup, `.git` ou Docker socket está montado. Verificar os apps clínicos
antes/depois, sem reiniciar o banco. O teste em CI usa um listener descartável e
comprova a ausência de rota, além de ensaiar publicação e rollback reais.

## 6. Túnel e DNS

Na VPS já existe um túnel **gerenciado remotamente**, conectado e sem rotas em
14/09/2026. Não instalar um segundo serviço. Estado, evidências e pendências em
`docs/hospedagem-estado-2026-09-14.md`; unidade instalada em `cloudflared-remoto/`.
O arquivo `cloudflared.yml.example` descreve a alternativa gerenciada localmente,
não usada nessa instalação. Não misturar o JSON de credenciais dessa alternativa
com o token do serviço remoto.

Após a liberação do conteúdo e a revisão de DNS/DNSSEC, criar rotas remotas para
apex e www com `service: unix:/var/lib/clinica-site/socket/nginx.sock` e fallback
404. Nenhuma nova porta pública 80/443 é necessária. Testar a configuração antes
da virada e preservar o filtro de IP e as restrições do conector.
Referência: https://developers.cloudflare.com/tunnel/concepts/routing/

O domínio atual redireciona apex para www. Trocar ambos de forma coordenada para não
criar loop. Preservar MX/TXT, outros subdomínios e serviços do Clinica. Para o domínio
secundário, confirmar controle e DNS antes de criar redirects. Não aplicar wildcard
que intercepte Worker, documentos, autenticação ou banco.

Leia `docs/seo-e-lancamento.md` para Search Console, mapa de URLs e evidências.
Testar HTTP/HTTPS externo, canonical, sitemap, robots, favicon, CSP, 404 e redirects
com caminho/query. Confirmar que a Cloudflare não injeta scripts, analytics, cookies
ou desafios que impeçam os robôs e visitantes de carregar conteúdo público.

## 7. Operação

Logs de acesso desligados na origem. Logs críticos do Nginx usam o driver Docker
local, limitado a dois arquivos de 5 MB; não há a antiga retenção fictícia por dias.
Logs da Cloudflare são independentes e precisam ser considerados na política.
Não habilitar HSTS preload/includeSubDomains antes de inventariar todos os serviços.
A configuração inicial usa max-age de um dia. Atualizar a imagem Nginx com teste e
janela operacional. Compartilhar o host mantém risco de kernel/recursos; não afirmar
que um container torna comprometimento impossível.
