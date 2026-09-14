"""Testes contra o Nginx real, inclusive respostas de erro e redirects."""
import os
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from xml.etree import ElementTree as ET

BASE=os.environ.get('BASE','http://127.0.0.1:8080')
class SemRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
opener=build_opener(SemRedirect())
HEADERS=['Content-Security-Policy','Strict-Transport-Security','X-Content-Type-Options','Referrer-Policy','Permissions-Policy','X-Frame-Options']

def pedir(path,status=200,method='GET',host=None):
    try: resposta=opener.open(Request(BASE+path,method=method,headers={'Host':host} if host else {}),timeout=10)
    except HTTPError as e: resposta=e
    assert resposta.code==status,(path,method,resposta.code,status)
    for header in HEADERS: assert resposta.headers.get(header),(path,header)
    assert 'noindex' not in resposta.headers.get('X-Robots-Tag','').lower()
    return resposta

for path in ['/', '/contato/', '/robots.txt', '/sitemap.xml','/estatico/css/site.css','/estatico/img/icone-96.png']:
    pedir(path); pedir(path,method='HEAD')
for path in ['/nao-existe', '/.git/config', '/backup.sql','/404.html']:
    pedir(path,404)
for method in ['POST','PUT','DELETE','OPTIONS']:
    pedir('/',405,method=method)
assert pedir('/contato',301).headers['Location']=='/contato/'
assert pedir('/index.html',301).headers['Location']=='https://clinicasemdormacae.com.br/'
assert pedir('/contato/index.html',301).headers['Location']=='https://clinicasemdormacae.com.br/contato/'
assert pedir('/favicon.ico',301).headers['Location']=='/estatico/img/icone-96.png'
for host in ['www.clinicasemdormacae.com.br','clinicacdm.com.br','www.clinicacdm.com.br']:
    assert pedir('/contato/?origem=teste',301,host=host).headers['Location']=='https://clinicasemdormacae.com.br/contato/?origem=teste'
root=ET.fromstring(pedir('/sitemap.xml').read())
for loc in root.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
    pedir(loc.text.removeprefix('https://clinicasemdormacae.com.br'))
print('Nginx: pÃ¡ginas, headers, redirects, favicon, sitemap, erros e mÃ©todos OK')
