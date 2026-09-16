"""Tag do site institucional; o portal de assinaturas tem build separado."""
import base64
import hashlib

ID = "G-J1MTJLNVRS"
URL = f"https://www.googletagmanager.com/gtag/js?id={ID}"
INICIALIZACAO = """
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-J1MTJLNVRS');
"""
HASH_CSP = "sha256-" + base64.b64encode(hashlib.sha256(INICIALIZACAO.encode()).digest()).decode()
HTML = f'<!-- Google tag (gtag.js) -->\n<script async src="{URL}"></script>\n<script>{INICIALIZACAO}</script>'


def script_permitido(script):
    atributos = {k: v for k, v in script.items() if k != "_conteudo"}
    return (atributos == {"async": None, "src": URL} and not script.get("_conteudo")) or (
        not atributos and script.get("_conteudo") == INICIALIZACAO)
