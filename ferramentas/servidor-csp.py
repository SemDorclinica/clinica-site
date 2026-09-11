"""Serve `publico/` com os MESMOS headers de `infra/nginx.conf`.

    python3 ferramentas/servidor-csp.py 8098

⚠️ Existe por causa de um defeito real: 20 atributos `style=` inline
   atravessaram 17 checagens, o axe-core e toda conferência visual, porque o
   `http.server` não manda CSP nenhuma — local eles aplicavam, e em produção
   (`style-src 'self'`, sem `unsafe-inline`) o navegador os bloquearia em
   SILÊNCIO: a página carrega, só o espaçamento some.

   A CSP é LIDA do nginx.conf, nunca copiada: duas cópias divergem na primeira
   correção, e a que ficasse para trás faria esta conferência atestar uma
   política que o servidor não aplica.

   A checagem 18 já recusa o atributo de volta; este servidor é o que pega a
   próxima família de defeito que a CSP bloqueia e nenhuma regra prevê.
"""
import http.server, re, pathlib, sys
CSP = re.search(r'Content-Security-Policy "([^"]+)"',
                pathlib.Path("infra/nginx.conf").read_text()).group(1)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a, directory="publico", **k)
    def end_headers(s):
        s.send_header("Content-Security-Policy", CSP)
        super().end_headers()
    def log_message(s,*a): pass
http.server.HTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
