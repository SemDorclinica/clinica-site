# Publicar na VPS do Clinica

Este roteiro substitui a instalação anterior. A VPS já tem um banco em produção.
Não executar scripts de migração do banco, reiniciar PostgreSQL, trocar pg_hba,
certificados, regras de acesso dos clientes ou registros de outros serviços.

## 1. Inventário e ponto de retorno

Conferir em leitura: `ss -lntp`, `free -h`, `df -h`, `ufw status numbered`,
`docker network ls`, unidades systemd e backups. Verificar que 8080 está disponível,
que a bridge `br-clinica-site` não existe para outro serviço e que os limites do
site cabem na máquina. Se Docker ainda não existe, planejar sua instalação:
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
arquivos 644. Instalar os três arquivos `site-*.service/timer` em
`/etc/systemd/system/`. Não consumir infraestrutura do branch publicado: ele contém
apenas `publico/` e `manifesto-site.json`. Mudanças de infraestrutura são explícitas.

## 3. Isolamento antes do container

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now site-isolamento.service
sudo iptables -C INPUT -i br-clinica-site -m conntrack --ctstate NEW -j REJECT
sudo ip6tables -C INPUT -i br-clinica-site -m conntrack --ctstate NEW -j REJECT
cd /etc/clinica-site
sudo docker compose config
sudo docker compose up -d
```

A bridge interna não permite saída externa, mas pode alcançar o host: por isso
há a regra INPUT específica da interface. Ela não limpa firewall nem altera a porta
45432 dos clientes clínicos. Não montar backups, /var/run/docker.sock, Git ou SSH.
Conferir a regra depois de qualquer reload do UFW; a unidade é idempotente e pode
ser reiniciada para reaplicá-la. O cloudflared roda no host e acessa 127.0.0.1:8080.
O site recebe 128 MiB, 0,5 CPU e 64 processos. O túnel também deve ser monitorado.

## 4. Primeira publicação e atualização

O branch publicado só existirá quando o portão de conteúdo passar. Não remover a
trava para contornar dado faltante. O container pode ficar unhealthy antes da primeira
versão; assim que o artefato estiver disponível:

```sh
sudo systemctl start site-atualizar.service
sudo docker exec clinica-site nginx -t
curl -fsSI http://127.0.0.1:8080/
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

De dentro de clinica-site, tentativas TCP para 45432 no gateway da bridge e no IP
real da VPS devem falhar. Confirmar que há listener na porta antes do teste; conexão
falhando por ausência de programa não demonstra isolamento. Também testar saída
externa e verificar montagens/permissões. Um teste de 127.0.0.1 no container sozinho
não prova nada sobre o banco no host. Conferir funcionamento normal dos apps clínicos.

O CI faz essa prova com listener descartável e testa HTTP real, duas publicações,
falha de uma publicação e rollback; isso não substitui a conferência na VPS.

## 6. Túnel e DNS

Instalar cloudflared conforme documentação oficial da Cloudflare e registrar túnel
na conta da clínica; usar `cloudflared.yml.example`, com UUID/credencial verdadeiros.
Instalar o serviço apontando explicitamente para `/etc/cloudflared/config.yml`.
Criar rotas para apex e www. Nenhuma nova porta pública 80/443 é necessária.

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
