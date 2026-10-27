#!/usr/bin/env bash
# CI: sobe o Nginx de produção (infra/compose.yml) sem rede, servindo publico/ por socket Unix,
# e expõe 127.0.0.1:8080 para os testes. Usado pelos jobs de verificação e de navegador.
set -euo pipefail
mkdir -p "$RUNNER_TEMP/site-www/releases/seed"
cp -r publico/. "$RUNNER_TEMP/site-www/releases/seed/"
# Arquivos sentinela só no ambiente descartável, fora de publico/.
# Os testes precisam provar 404 mesmo quando o arquivo existe.
for interno in .env .git/config dados/clinica.py docs/interno.html interno.js site.css.map manifesto-site.json arquivo.zip; do
  mkdir -p "$(dirname "$RUNNER_TEMP/site-www/releases/seed/$interno")"
  printf 'ARQUIVO-INTERNO-DE-TESTE' > "$RUNNER_TEMP/site-www/releases/seed/$interno"
done
ln -s releases/seed "$RUNNER_TEMP/site-www/current"
chmod -R a+rX "$RUNNER_TEMP/site-www"
echo "SITE_WWW=$RUNNER_TEMP/site-www" >> "$GITHUB_ENV"
mkdir -p "$RUNNER_TEMP/site-socket"
sudo chown 101:101 "$RUNNER_TEMP/site-socket"
sudo chmod 755 "$RUNNER_TEMP/site-socket"
echo "SITE_SOCKET_DIR=$RUNNER_TEMP/site-socket" >> "$GITHUB_ENV"
SITE_WWW="$RUNNER_TEMP/site-www" SITE_SOCKET_DIR="$RUNNER_TEMP/site-socket" docker compose -f infra/compose.yml up -d
for i in $(seq 30); do test -S "$RUNNER_TEMP/site-socket/nginx.sock" && break; sleep 1; done
nohup python ferramentas/encaminhar-unix.py --socket "$RUNNER_TEMP/site-socket/nginx.sock" > /tmp/site-encaminhar.log 2>&1 &
for i in $(seq 30); do
  curl -fsS http://127.0.0.1:8080/robots.txt && break
  sleep 1
done
docker exec clinica-site nginx -t
curl -fsS http://127.0.0.1:8080/robots.txt
