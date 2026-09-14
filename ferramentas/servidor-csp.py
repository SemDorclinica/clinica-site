"""Preview local. A evidência de produção vem dos testes Docker/Nginx no CI."""
import http.server
import re
import pathlib
import sys
from urllib.parse import urlsplit
RAIZ=pathlib.Path(__file__).resolve().parents[1]
CONFIG=(RAIZ/'infra/nginx.conf').read_text(encoding='utf-8')
HEADERS=re.findall(r'add_header ([\w-]+) "([^"]+)" always;',CONFIG)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**k): super().__init__(*a,directory=str(RAIZ/'publico'),**k)
    def end_headers(self):
        for name,value in HEADERS: self.send_header(name,value)
        super().end_headers()
    def send_error(self,code,message=None,explain=None):
        if code==404:
            body=(RAIZ/'publico/404.html').read_bytes()
            self.send_response(404);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.end_headers()
            if self.command!='HEAD': self.wfile.write(body)
        else: super().send_error(code,message,explain)
    def do_GET(self):
        if urlsplit(self.path).path=='/404.html': self.send_error(404)
        else: super().do_GET()
    def log_message(self,*a): pass
# Navegadores podem manter conexões abertas antes de enviar uma requisição.
# Atender em threads evita que uma aba ociosa bloqueie as demais abas/auditorias.
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),H).serve_forever()
