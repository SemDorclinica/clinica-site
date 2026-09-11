# Instalar o site na VPS

O site roda na mesma VPS do banco, por decisão da direção — o dado fica no
Brasil e sob controle da clínica. Este roteiro é o que torna essa escolha
segura: cada passo existe para responder *"se alguém entrar pelo site, até
onde vai?"*

⚠️ **O passo 1 não é opcional.** A VPS guarda dumps do prontuário em
`/var/backups/clinica`. Sem cifrá-los, um comprometimento do servidor web vira
vazamento de prontuário completo — e isso é incidente de comunicação à ANPD
(LGPD, art. 48), não é susto.

---

## 1. Cifrar os backups — ANTES de subir qualquer coisa

```bash
# A chave é gerada FORA da VPS e a privada NUNCA entra nela: a VPS só precisa
# da pública para cifrar. Quem consegue ler a VPS não consegue abrir o backup.
age-keygen -o clinica-backup.key            # na máquina de quem administra
grep 'public key' clinica-backup.key        # anotar a pública
```

Na VPS, `tools/vps/backup-clinica.sh` passa a cifrar antes de gravar:

```bash
pg_dump ... | age -r age1XXXXXXXX... > /var/backups/clinica/$(date +%F).sql.age
```

E a retenção local encolhe — a cópia externa no R2 é a que sustenta a
restauração:

```bash
find /var/backups/clinica -name '*.sql.age' -mtime +3 -delete
```

⚠️ **Testar a restauração agora**, não no dia do incidente: `age -d -i
clinica-backup.key arquivo.sql.age | psql ...` numa base descartável. Backup
que ninguém sabe abrir é backup que não existe.

---

## 2. O diretório do site

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin site
sudo mkdir -p /srv/site
sudo chown -R site:site /srv/site
sudo chmod 755 /srv/site
```

Usuário **sem shell**: se alguém conseguir as credenciais dele, não ganha
sessão interativa.

---

## 3. Puxar o site — pull, nunca push

A VPS **busca**. Nada de fora escreve nela.

```bash
sudo -u site git clone --branch publicado --depth 1 \
     git@github.com:<org>/clinica-site.git /srv/site/.repo
sudo -u site ln -s /srv/site/.repo/publico /srv/site/atual
```

A chave é uma **deploy key somente leitura** do GitHub, gerada NA VPS e com a
pública cadastrada lá. Assim **nenhuma credencial de escrita na VPS existe fora
dela** — não há chave no GitHub Actions com acesso à máquina do banco.

Atualização periódica:

```ini
# /etc/systemd/system/site-atualizar.service
[Unit]
Description=Atualiza o site a partir do branch publicado
[Service]
Type=oneshot
User=site
WorkingDirectory=/srv/site/.repo
ExecStart=/usr/bin/git pull --ff-only
```
```ini
# /etc/systemd/system/site-atualizar.timer
[Unit]
Description=Busca a versão publicada do site
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
```
```bash
sudo systemctl enable --now site-atualizar.timer
```

`--ff-only`: se o histórico divergir, ele **para** em vez de resolver sozinho.

**Reverter uma publicação ruim** é apontar o branch para o commit anterior e
esperar cinco minutos — nada a recompilar, nada a reinstalar.

---

## 4. Subir o container

```bash
cd /srv/site/.repo/infra
sudo docker compose up -d
curl -sI http://127.0.0.1:8080/robots.txt | head -1     # espera-se 200
```

O `compose.yml` já traz: somente leitura, usuário sem privilégio, `cap_drop:
ALL`, `no-new-privileges`, tmpfs para o que precisa ser escrito e porta apenas
em `127.0.0.1`.

### A conferência que prova o isolamento

```bash
# O container NÃO pode alcançar o banco. Este comando tem de FALHAR.
sudo docker exec clinica-site nc -zv 127.0.0.1 45432   ; echo "saída: $?"
sudo docker exec clinica-site nc -zv <ip-da-vps> 45432 ; echo "saída: $?"

# E não pode haver rede compartilhada entre o site e o PostgreSQL:
sudo docker network inspect infra_borda | grep -i postgres   # tem de vir vazio
```

Se algum desses comandos conectar, **pare** e corrija antes de expor o site.

---

## 5. Expor à internet — sem abrir porta

**Cloudflare Tunnel.** O túnel é uma conexão de **saída** da VPS para o
Cloudflare: não há porta de entrada, o `ufw default deny incoming` continua
valendo por inteiro, e o IP da VPS nunca é público.

```bash
curl -fsSL https://pkg.cloudflare.com/install.sh | sudo bash
sudo apt install cloudflared
cloudflared tunnel login
cloudflared tunnel create clinica-site
```
```yaml
# /etc/cloudflared/config.yml
tunnel: <id>
credentials-file: /etc/cloudflared/<id>.json
ingress:
  - hostname: clinicasemdormacae.com.br
    service: http://127.0.0.1:8080
  - hostname: www.clinicasemdormacae.com.br
    service: http://127.0.0.1:8080
  - service: http_status:404
```
```bash
cloudflared tunnel route dns clinica-site clinicasemdormacae.com.br
sudo systemctl enable --now cloudflared
```

### Alternativa, se a direção preferir porta direta

Abrir 443 **apenas para as faixas da Cloudflare** — nunca para o mundo:

```bash
for faixa in $(curl -s https://www.cloudflare.com/ips-v4); do
  sudo ufw allow from "$faixa" to any port 443 proto tcp comment 'cloudflare'
done
sudo ufw status numbered
```

É mais trabalho (certificado para renovar, faixas para atualizar quando a
Cloudflare mudar) e mais exposto que o túnel. O túnel é a recomendação.

---

## 6. Log — sem IP, com prazo

O `nginx.conf` já trunca o IP antes de gravar: IP é dado pessoal, e anonimizar
depois não adianta porque o dado já foi ao disco.

```bash
sudo tee /etc/logrotate.d/clinica-site <<'EOF'
/var/lib/docker/containers/*/clinica-site*.log {
    rotate 4
    weekly
    compress
    missingok
    notifempty
}
EOF
```

Quatro semanas atendem investigação de abuso sem virar um arquivo de
comportamento de visitante. **Definir o prazo por escrito** na política de
privacidade — é o que ela afirma ao paciente.

Métricas, quando quiserem: `goaccess` sobre esse log, na própria VPS. Nenhum
script no navegador do visitante, nenhum dado saindo, nenhum cookie — e
portanto nenhum banner de cookie a exibir.

---

## 7. Conferência final

```bash
curl -sI https://clinicasemdormacae.com.br/ | grep -iE \
  'content-security|strict-transport|x-content-type|referrer-policy|permissions-policy'

curl -s -o /dev/null -w '%{http_code}\n' -X POST https://clinicasemdormacae.com.br/   # 405
curl -s -o /dev/null -w '%{http_code}\n' https://clinicasemdormacae.com.br/nao-existe # 404
curl -sI https://clinicacdm.com.br/convenios/ | head -3                               # 301
```

Depois, no navegador: <https://securityheaders.com> e
<https://www.ssllabs.com/ssltest/> — o alvo é A+ nos dois. Abaixo disso, algum
cabeçalho não está saindo.

---

## 8. Rotina

| Quando | O quê |
|---|---|
| A cada publicação | O timer puxa em até 5 min; conferir a página que mudou |
| Semanal | `docker compose pull && docker compose up -d` (imagem do nginx) |
| Mensal | Conferir que a restauração do backup cifrado funciona |
| Trimestral | Rever headers e faixas da Cloudflare; reconferir o isolamento do passo 4 |
| Sempre | Alerta de expiração de domínio e de certificado |
