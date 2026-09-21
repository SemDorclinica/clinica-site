import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import urllib.error
import urllib.request

from ferramentas import seo_jev as jev


class JevTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.raiz = Path(self.temp.name) / 'repo'
        (self.raiz / 'publico').mkdir(parents=True)
        (self.raiz / 'publico/index.html').write_text(
            '<header>MENU</header><main>Clínica pública<script>SEGREDO_SCRIPT</script></main>', encoding='utf-8')

    def test_envia_so_paginas_institucionais_permitidas(self):
        (self.raiz / 'publico/prontuario.html').write_text('PACIENTE_PRIVADO', encoding='utf-8')
        pedido = jev.preparar(self.raiz)
        texto = json.dumps(pedido)
        self.assertNotIn('PACIENTE_PRIVADO', texto)
        self.assertNotIn('SEGREDO_SCRIPT', texto)
        self.assertNotIn('MENU', texto)
        self.assertEqual(['inicio'], list(pedido['state']['paginas']))
        self.assertNotIn('cobertura_5', pedido['questions'])

    def test_chave_dentro_do_repositorio_e_recusada(self):
        with self.assertRaisesRegex(ValueError, 'fora do repositório'):
            jev.ler_chave(self.raiz / 'typesafe.env', self.raiz)

    def test_carrega_chave_externa_sem_executar_conteudo_do_env(self):
        arquivo = Path(self.temp.name) / 'typesafe.env'
        arquivo.write_text('OUTRA=ignorar\nTYPESAFE_API_KEY="chave-ficticia"\n', encoding='utf-8')
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual('chave-ficticia', jev.ler_chave(arquivo, self.raiz))

    def test_sem_chave_mensagem_nao_inclui_conteudo(self):
        arquivo = Path(self.temp.name) / 'typesafe.env'
        arquivo.write_text('TYPESAFE_API_KEY=nao e valida', encoding='utf-8')
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(ValueError) as erro: jev.ler_chave(arquivo, self.raiz)
        self.assertNotIn('nao e valida', str(erro.exception))

    def test_redirect_nao_encaminha_bearer(self):
        req = urllib.request.Request(jev.ENDPOINT, headers={'Authorization': 'Bearer segredo'})
        with self.assertRaisesRegex(ValueError, 'redirecionar'):
            jev.SemRedirecionamento().redirect_request(req, None, 302, '', {}, 'https://outra.example')

    def test_erro_http_nao_expoe_credencial_nem_faz_retry(self):
        with patch('urllib.request.build_opener') as construir:
            construir.return_value.open.side_effect = urllib.error.HTTPError(jev.ENDPOINT, 401, 'segredo', {}, None)
            with self.assertRaises(ValueError) as erro: jev.chamar({'state': 'publico'}, 'segredo')
            self.assertEqual(1, construir.return_value.open.call_count)
        self.assertNotIn('segredo', str(erro.exception))
        self.assertIn('401', str(erro.exception))

    def test_resposta_incompleta_ou_nao_tipificada_e_recusada(self):
        for resposta in (None, [], {'answers': {}}, {'answers': [], 'usage': {}},
                         {'answers': {'pagina_0': None}, 'usage': {}}):
            with self.subTest(resposta=resposta), self.assertRaisesRegex(ValueError, 'incompleta'):
                jev.resumir(jev.preparar(self.raiz), resposta)
        for valor in (float('nan'), float('inf'), -1, 2, True, '0.5'):
            with self.subTest(valor=valor), self.assertRaises(ValueError): jev.numero(valor)

    def test_nao_salva_campos_arbitrarios_da_api(self):
        pedido = jev.preparar(self.raiz)
        respostas = {}
        for id, pergunta in pedido['questions'].items():
            respostas[id] = ({'type': 'choice', 'choice': 'inicio', 'confidence': .6}
                            if pergunta['type'] == 'choice' else {'type': 'noul', 'noul': .8})
        resumo = jev.resumir(pedido, {'answers': respostas, 'secret': 'NAO_GRAVAR',
                                    'usage': {'input_tokens': 10, 'output_tokens': 3, 'extra': 'NAO_GRAVAR'}})
        self.assertNotIn('NAO_GRAVAR', json.dumps(resumo))
        self.assertIsNone(resumo['consultas'][5]['cobertura_pagina_planejada'])
        respostas['pagina_0']['choice'] = 'https://url-nao-fornecida.example'
        with self.assertRaisesRegex(ValueError, 'não fornecida'): jev.resumir(pedido, {'answers': respostas, 'usage': {}})


if __name__ == '__main__': unittest.main()
