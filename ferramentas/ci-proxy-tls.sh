#!/usr/bin/env bash
# CI: o proxy TLS loopback em 127.0.0.1:8443 na frente do mesmo socket do Nginx (o WebKit exige
# HTTPS por causa do upgrade-insecure-requests). Com CONFERIR=1, prova também que ele não bloqueia
# com uma preconexão ociosa e que corpo e CSP são os da origem em 8080.
set -euo pipefail
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout "$RUNNER_TEMP/site-test.key" -out "$RUNNER_TEMP/site-test.crt" 2>/dev/null
nohup python ferramentas/proxy-https-teste.py --socket "$SITE_SOCKET_DIR/nginx.sock" --certificate "$RUNNER_TEMP/site-test.crt" --key "$RUNNER_TEMP/site-test.key" > /tmp/site-test-tls.log 2>&1 &
for i in $(seq 10); do curl --cacert "$RUNNER_TEMP/site-test.crt" -fsS https://127.0.0.1:8443/robots.txt -o /dev/null && break; sleep 1; done
curl --cacert "$RUNNER_TEMP/site-test.crt" -fsS https://127.0.0.1:8443/robots.txt
if [ "${CONFERIR:-0}" = 1 ]; then
TEST_CERT="$RUNNER_TEMP/site-test.crt" python - <<'PY'
import os, socket, ssl
from urllib.request import urlopen
# An idle preconnection must not block another browser request.
with socket.create_connection(('127.0.0.1', 8443), timeout=3) as idle:
    context = ssl.create_default_context(cafile=os.environ['TEST_CERT'])
    with urlopen('https://127.0.0.1:8443/robots.txt', context=context, timeout=3) as secured:
        with urlopen('http://127.0.0.1:8080/robots.txt', timeout=3) as origin:
            assert secured.read() == origin.read()
            assert secured.headers['Content-Security-Policy'] == origin.headers['Content-Security-Policy']
print('TLS: preconexão ociosa não bloqueia; certificado, corpo e CSP conferidos')
PY
fi
