# Hospedagem — ponto de retomada em 14/09/2026

## Situação

Site instalado e respondendo na VPS em preparação privada. O domínio público
continua no Framer. Não houve mudança de DNS, instalação de túnel público,
liberação de portas HTTP/HTTPS ou implementação do portal do paciente.

**Atualização às 19h54 (UTC−3):** ensaio de restauração de conteúdo concluído
em PostgreSQL 16 descartável, com 77 tabelas. Backup original e estado protegido
do servidor preservados. A especialidade do RQE 42252 continua pendente, conforme
confirmado novamente pelo solicitante. HTTPS/túnel, atualização automática e
migração de DNS ainda não foram configurados.

Conteúdo instalado: commit `f82c035cb44429b61719ab5c80133c991fc49e38`, 34 arquivos
estáticos, quinze páginas e uma 404. Pacote de preparação com SHA256
`41e64571fd548f0a2ae7a72f45b60e7a8bda2ec63972f603599a7f43eb003f20`.
As alterações de documentação posteriores não mudam esse conteúdo.

## Acesso de casa

- VPS Locaweb: `vps69933`, IP `177.153.66.251`.
- Usuário SSH correto: **`clinica-admin`**. `root` funciona no console da Locaweb,
  mas está bloqueado no SSH por `PermitRootLogin no`. Preservar essa proteção.
- Autenticação por chave. O `authorized_keys` de `clinica-admin` já continha a
  chave deste computador; o teste SSH autenticado foi concluído com sucesso.
- `sudo` exige senha. As operações administrativas desta preparação foram feitas
  no console root autenticado do provedor. Não foi criado `NOPASSWD` nem adicionado
  usuário ao grupo Docker.
- Em outro computador, usar uma chave já autorizada ou cadastrar a chave pública
  desse computador via console. **Nunca versionar nem enviar chave privada, senha
  ou token.** A chave usada no computador atual não surge automaticamente em casa.
- O Fail2ban bloqueia temporariamente após falhas. As tentativas como root causaram
  um bloqueio de 600 segundos; ele expirou normalmente. Não foi desativado.

Impressão da chave de host observada e validada pelo `known_hosts` atual:
`SHA256:1hv8xfh8/rVWjBSsyWfQELzo/+FyLh5jGTUj5yMoI7U` (ED25519).
Em um computador novo, conferir pelo console confiável antes de aceitar uma chave.
Não usar `StrictHostKeyChecking=no`.

## O que existe no servidor

| Item | Caminho ou estado |
| --- | --- |
| Configuração Nginx, Compose e updater | `/etc/clinica-site/` |
| Marcador de preparação privada | `/etc/clinica-site/PREPARACAO-PRIVADA.txt` |
| Conteúdo instalado | `/srv/clinica-site/www/releases/preparacao-f82c035/` |
| Link ativo | `/srv/clinica-site/www/current` |
| Socket HTTP privado | `/var/lib/clinica-site/socket/nginx.sock` |
| Contêiner | `clinica-site`, saudável no teste |
| Auditoria administrativa, somente root | `/root/site-hospedagem-20260914/` |
| Pacotes e logs da preparação | `/home/clinica-admin/site-stage.2kPIP3/` |
| Scripts administrativos executados | `/root/site-bootstrap.py`, `/root/site-conferir.py` |

Não executar novamente os scripts de preparação: foram feitos para uma instalação
inicial com caminhos inexistentes. O relatório inicial é `preparacao.log`. O ensaio
de backup está em `conferencia.log`; sua falha está descrita abaixo e não deve ser
apresentada como restauração aprovada.

Foram instalados apenas estes quatro pacotes dos repositórios Ubuntu configurados
na VPS, sem atualizar nem remover pacotes existentes:

- `docker.io=29.1.3-0ubuntu3~24.04.2`
- `docker-compose-v2=2.40.3+ds1-0ubuntu1~24.04.1`
- `containerd=2.2.1-0ubuntu1~24.04.3`
- `runc=1.3.4-0ubuntu1~24.04.1`

A versão Docker corresponde à correção publicada no
[aviso Ubuntu USN-8230-1](https://ubuntu.com/security/notices/USN-8230-1).
Novas atualizações exigem revisão de avisos e teste; essa conferência não garante
ausência de vulnerabilidades futuras.

Como não havia Docker na VPS, `/etc/docker/daemon.json` foi criado com bridge
desabilitada e sem gerenciamento de iptables, ip6tables, encaminhamento ou NAT.
Essa configuração é dedicada ao contêiner sem rede. Não criar contêineres com
bridge ou publicar portas supondo que o Docker configurará seu firewall.
Referência: [configuração do daemon Docker](https://docs.docker.com/reference/cli/dockerd/).

O site usa a imagem Nginx e os limites definidos em `infra/compose.yml`: rede `none`,
UID 101, raiz somente leitura, nenhuma capacidade, 128 MiB, 0,5 CPU e 64 processos.
Não monta banco, backups, certificados, chave SSH, repositório Git ou socket Docker.

**Diferença intencional da configuração instalada:** todas as respostas têm
`X-Robots-Tag: noindex, nofollow, noarchive`. A configuração versionada em
`infra/nginx.conf` é a candidata pública e não contém esse bloqueio. Não copiar
essa candidata sobre a configuração privada antes de cumprir a liberação abaixo.

## Conferências concluídas

- SSH autenticado como `clinica-admin` e inventário de recursos/serviços.
- Nginx válido, resposta HTTP 200 e healthcheck do contêiner saudável.
- Páginas, sitemap, favicon, cabeçalhos, métodos, redirects e erros HTTP verificados
  contra a VPS. O teste da preparação exigiu `noindex` em todas as respostas.
- Navegador: 16 páginas, larguras 320/390/1366 px, sem falhas detectadas.
- Movimento reduzido respeitado; quatro tentativas controladas de script
  bloqueadas, nenhuma executada.
- A conexão do contêiner do site ao IP da VPS na porta 45432 e à internet falhou,
  conforme o isolamento esperado. Nenhuma autenticação no banco foi tentada.
- PIDs e horários de início de PostgreSQL, pgweb, SSH e Fail2ban permaneceram iguais
  após instalar o site. Hashes de configurações protegidas, regras UFW e valores
  de encaminhamento IPv4/IPv6 também permaneceram iguais nessa comparação.

O banco em produção é **PostgreSQL 16**, cluster `main`, porta 45432. Não concluir
que a versão do servidor é 18 apenas por haver ferramentas cliente 18 instaladas.

## Ensaio de backup — falha inicial e resultado comprovado

Há backups locais diários, incluindo `clinica-2026-09-14.dump` às 02h30,
13.846.798 bytes. A leitura de nomes, tamanho e data não comprova restauração.

O ensaio em um contêiner PostgreSQL 16 temporário não passou. A verificação direta
confirmou que o `pg_restore` 16.15 instalado responde:

```text
unsupported version (1.16) in file header
```

### Retomada concluída em 14/09/2026 às 19h54 (UTC−3)

O cabeçalho confirmou que o banco de origem é PostgreSQL 16.15, mas o arquivo
foi gerado com `pg_dump` 18.4. O segundo ensaio usou o `pg_restore` 18.4 já
instalado para decodificar o arquivo e um servidor PostgreSQL 16 descartável.
Não houve atualização de programas nem alteração da rotina de backup.

O SQL gerado foi adaptado exclusivamente no preâmbulo: retirada a linha
`SET transaction_timeout = 0;`, parâmetro indisponível no PostgreSQL 16. O arquivo
custom original não foi editado. A importação com `psql`, `ON_ERROR_STOP=1` e
transação única terminou sem erros, incluindo dados, índices e restrições do
conteúdo exportado; foram identificadas **77 tabelas** na base restaurada.

O contêiner executou como UID/GID 70, sem rede ou portas publicadas, raiz somente
leitura, nenhuma capacidade adicional, limite de 512 MiB e 0,5 CPU. Recebeu
somente o SQL de restauração em montagem somente leitura. O contêiner, seus dados
temporários e os SQLs gerados foram removidos ao final. Diagnósticos privados
permanecem no diretório root de auditoria.

O relatório confirmou `RESTORE_OK`, hash do backup original inalterado e igualdade
do estado protegido antes/depois: PIDs e horários de início de PostgreSQL, pgweb,
SSH e Fail2ban; hashes de configurações protegidas; UFW e encaminhamento IP.
O site continuou respondendo HTTP 200 com `noindex`.

- Relatório na VPS: `/home/clinica-admin/site-stage.2kPIP3/restore-v2-f54a48c10492.json`.
- Backup: `clinica-2026-09-14.dump`.
- SHA256 do backup: `b5c10599750c1d860f16bc6078130b2806d66f7dc397ce005b8b8774638382fc`.
- Script usado: `/home/clinica-admin/ensaio-v2.py`.
- SHA256 do script: `2384d44b2e442805896f022b808f30cd15a1e6849f09353603159f56e5fbae77`.
- Imagem: `postgres:16-alpine@sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685`.

**Limites do resultado:** o ensaio usou `--no-owner --no-privileges`; não comprova
reconstrução de papéis, proprietários, permissões, certificados ou configuração
completa de produção, nem cópia externa, cifragem ou recuperação de outros backups.
Não houve comparação linha a linha com o banco em produção ou teste funcional do
aplicativo. A rotina atual usa ferramenta de versão principal superior à origem;
revisar separadamente essa escolha e testar backups futuros. A documentação do
[PostgreSQL](https://www.postgresql.org/docs/18/app-pgdump.html) não garante que
a saída de uma ferramenta mais nova seja carregável em servidor de versão anterior.

## Ver a preparação pela conexão SSH

Após autenticar com a chave correta, conferir diretamente na VPS:

```sh
curl --unix-socket /var/lib/clinica-site/socket/nginx.sock -fsSI http://localhost/
```

Para visualizar no navegador do próprio computador, abrir um túnel SSH local:

```sh
ssh -N -T -o ExitOnForwardFailure=yes -o StrictHostKeyChecking=yes -i CAMINHO_DA_CHAVE -L 127.0.0.1:18100:/var/lib/clinica-site/socket/nginx.sock clinica-admin@177.153.66.251
```

Manter esse processo aberto e acessar `http://127.0.0.1:18100/`. O endereço só
funciona no computador com o túnel aberto; não é o endereço público da clínica.

## Para concluir a publicação

1. **Concluído:** ensaio de restauração do conteúdo do backup de 14/09 em
   PostgreSQL 16 descartável, preservando produção e cópia original. Os limites
   do ensaio estão registrados acima; não o apresentar como recuperação integral
   de toda a infraestrutura.
2. Resolver a identificação publicada: falta a especialidade vinculada ao RQE
   42252. O solicitante informou que ainda não dispõe desse dado. Não inventar
   especialidade, remover a validação ou marcar aprovação inexistente. O comando
   `python verificar.py --publicar` continua reprovando por essa única pendência.
3. Aguardar os dois checks aprovados e o artefato `publicado`. Ainda não foram
   instalados deploy key GitHub, repositório de atualização ou timer na VPS.
4. Preparar HTTPS e a entrada pública. O roteiro prevê túnel Cloudflare, mas a
   conta, credencial, serviço e rotas ainda não foram configurados. Se escolher
   outra entrada HTTPS, revisar explicitamente esse plano e testar o isolamento.
5. O solicitante confirmou acesso ao Registro.br. Exportar e revisar a zona completa
   antes de qualquer alteração. O snapshot anterior tinha DNSSEC/DS; não mudar
   nameservers sem coordenar DNSSEC. Apex e www devem mudar de forma consistente.
6. Retirar o `noindex` da preparação somente na liberação pública; conferir HTTPS,
   redirects, canonical, robots, sitemap e favicon externamente.
7. Verificar domínio no Search Console, enviar sitemap e inspecionar a home. Ter
   arquivos SEO não equivale a estar indexado. Seguir `docs/seo-e-lancamento.md`.

O domínio canônico é `clinicasemdormacae.com.br`. O e-mail confirmado usa outro
domínio (`contato@clinicasemdor.com.br`); não alterar por suposição. O portal do
paciente foi adiado e o repositório `Clinica` não recebeu alterações neste trabalho.
