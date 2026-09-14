"""Regressões que impedem perder nome, rastreabilidade ou consistência local."""
import json
from pathlib import Path
import shutil
import tempfile
import unittest
import construir
import seo


class SeoTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)/'site'
        shutil.copytree(construir.SAIDA, self.root)

    def alterar(self, caminho, antigo, novo):
        path=self.root/caminho
        text=path.read_text(encoding='utf-8')
        self.assertIn(antigo, text)
        path.write_text(text.replace(antigo,novo),encoding='utf-8')

    def erros(self): return seo.auditar(self.root)['erros']

    def test_titulo_generico_e_marca_removida_falham(self):
        self.alterar('index.html','<h1>Clínica SemDor</h1>','<h1>Bem-vindo</h1>')
        self.assertTrue(any('nome deve coincidir' in e for e in self.erros()))

    def test_contato_estruturado_divergente_falha(self):
        self.alterar('contato/index.html','"telephone": "+5522999577446"','"telephone": "+5500000000000"')
        self.assertTrue(any('identidade' in e for e in self.erros()))

    def test_bloqueio_acidental_de_indexacao_falha(self):
        self.alterar('index.html','index, follow, max-image-preview:large','noindex, follow')
        self.assertTrue(any('indexação pública' in e for e in self.erros()))

    def test_pagina_so_no_rodape_nao_satisfaz_link_contextual(self):
        for path in self.root.rglob('*.html'):
            if path.parent.name=='mapa-do-site': continue
            text=path.read_text(encoding='utf-8')
            inicio, main=text.split('<main',1)
            body,fim=main.split('</main>',1)
            path.write_text(inicio+'<main'+body.replace('href="/acessibilidade/"','href="/contato/"')+'</main>'+fim,encoding='utf-8')
        self.assertTrue(any('/acessibilidade/: falta link contextual' in e for e in self.erros()))

    def test_pagina_nova_fora_do_mapa_html_falha(self):
        self.alterar('mapa-do-site/index.html','href="/acupuntura-medica/"','href="/clinica-da-dor/"')
        self.assertTrue(any('/acupuntura-medica/: ausente do mapa' in e for e in self.erros()))

    def test_ids_duplicados_falham(self):
        self.alterar('index.html','<h1>','<h1 id="conteudo">')
        self.assertTrue(any('IDs duplicados' in e for e in self.erros()))

    def test_entidade_da_pagina_incorreta_falha(self):
        self.alterar('contato/index.html','"@id": "https://clinicasemdormacae.com.br/contato/#pagina"','"@id": "https://example.com/#pagina"')
        self.assertTrue(any('entidade canônica' in e for e in self.erros()))

    def test_indice_e_breadcrumb_representam_conteudo(self):
        corpo, indice = construir.indice_conteudo('<h1>Página</h1><h2>Orientações</h2><h2>Orientações</h2>')
        self.assertIn('id="orientacoes-2"',corpo)
        self.assertIn('href="#orientacoes-2"',indice)
        paginas=construir.ler_paginas()
        p=next(p for p in paginas if p.slug=='primeira-consulta')
        dados=construir.jsonld_migalhas(p,p.rotulo,paginas)['itemListElement']
        self.assertEqual(['Início','Para pacientes','Primeira consulta'],[x['name'] for x in dados])


if __name__=='__main__': unittest.main()
