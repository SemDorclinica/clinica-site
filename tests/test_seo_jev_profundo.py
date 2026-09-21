import json
from pathlib import Path
import tempfile
import unittest
from ferramentas import seo_jev_profundo as profundo
import verificar


class JevProfundoTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.raiz = Path(self.temp.name)
        site = self.raiz / 'publico'
        (site / 'endocrinologia').mkdir(parents=True)
        (site / 'index.html').write_text('<main>Clínica</main>', encoding='utf-8')
        (site / 'endocrinologia/index.html').write_text(
            '<title>Endocrinologia</title><meta name="description" content="Hormônios">'
            '<main>' + 'Texto público. ' * 400 + '<p>FINAL_COMPLETO</p>'
            '<a href="/contato/">Contato</a><script>NAO_ENVIAR</script></main>', encoding='utf-8')
        (site / 'portal.html').write_text('PACIENTE_NAO_ENVIAR', encoding='utf-8')
        self.pedido = profundo.preparar(self.raiz)

    def resposta(self):
        return {'usage': {'input_tokens': 1, 'output_tokens': 2}, 'answers': {
            id: {'type': 'noul', 'noul': .4} if p['type'] == 'noul' else
            {'type': 'choice', 'choice': next(iter(p['criteria'])), 'confidence': .6}
            for id, p in self.pedido['questions'].items()}}

    def test_texto_completo_e_metadados_sem_portal_ou_scripts(self):
        pagina = self.pedido['state']['paginas']['endocrinologia']
        self.assertIn('FINAL_COMPLETO', pagina['texto'])
        self.assertFalse(pagina['trecho_truncado'])
        self.assertEqual('Hormônios', pagina['descricao'])
        self.assertEqual(['/contato/'], pagina['links_internos'])
        self.assertNotIn('NAO_ENVIAR', json.dumps(self.pedido))
        self.assertNotIn('psiquiatria:escopo', self.pedido['questions'])

    def test_nao_grava_campos_arbitrarios_e_recusa_resposta_incompleta(self):
        resposta = self.resposta()
        resposta['segredo'] = 'NAO_GRAVAR'
        self.assertNotIn('NAO_GRAVAR', json.dumps(profundo.resumir(self.pedido, resposta)))
        resposta['answers'].pop(next(iter(resposta['answers'])))
        with self.assertRaises(ValueError): profundo.resumir(self.pedido, resposta)

    def test_recusa_probabilidade_invalida_e_escolha_injetada(self):
        for alterar in ('noul', 'choice'):
            resposta = self.resposta()
            alvo = next(v for v in resposta['answers'].values() if v['type'] == alterar)
            alvo[alterar] = float('nan') if alterar == 'noul' else 'INJETADO'
            with self.assertRaises(ValueError): profundo.resumir(self.pedido, resposta)

    def test_referencia_autorizada_nao_libera_outro_site_ou_recurso(self):
        for url in verificar.REFERENCIAS_MEDICAS:
            self.assertTrue(verificar.destino_permitido(url))
        self.assertFalse(verificar.destino_permitido('https://www.niams.nih.gov.evil.example/health-topics/fibromyalgia'))
        leitor = verificar.Leitor()
        leitor.feed('<script src="https://www.niams.nih.gov/health-topics/fibromyalgia"></script>')
        self.assertTrue(any('recurso de terceiro' in e for e in verificar.checar_destinos(leitor)))


if __name__ == '__main__': unittest.main()
