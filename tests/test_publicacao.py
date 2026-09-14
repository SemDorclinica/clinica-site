import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch
import publicacao
import construir
import verificar

spec=importlib.util.spec_from_file_location('atualizar',Path(__file__).resolve().parents[1]/'infra/atualizar.py')
atualizar=importlib.util.module_from_spec(spec); spec.loader.exec_module(atualizar)

def pacote(extra=None, adulterar=False):
    files={'publico/'+p:b'teste' for p in ['index.html','404.html','robots.txt','sitemap.xml']}
    manifest={p.removeprefix('publico/'):hashlib.sha256(b).hexdigest() for p,b in files.items()}
    files['manifesto-site.json']=json.dumps({'arquivos':manifest}).encode()
    if adulterar: files['publico/index.html']=b'alterado'
    stream=io.BytesIO()
    with tarfile.open(fileobj=stream,mode='w') as tar:
        for name,data in files.items():
            info=tarfile.TarInfo(name); info.size=len(data); tar.addfile(info,io.BytesIO(data))
        if extra: tar.addfile(extra,io.BytesIO(b''))
    return stream.getvalue()

class PublicacaoTests(unittest.TestCase):
    def test_site_real_tem_seo_consistente(self):
        self.assertEqual([],publicacao.checar_seo(construir.SAIDA))

    def test_dado_nao_renderizado_tambem_bloqueia(self):
        with patch.object(publicacao.c,'EMAIL',publicacao.c.Pendente('e-mail oculto')):
            self.assertTrue(any('e-mail oculto' in x for x in publicacao.bloqueios()))

    def test_email_invalido_bloqueia(self):
        with patch.object(publicacao.c,'EMAIL','invalido'):
            self.assertIn('E-mail inválido',publicacao.bloqueios())

    def test_registro_pj_obrigatorio_independente_do_crm_medico(self):
        with patch.object(publicacao.c,'REGISTRO_CRM_PJ',publicacao.c.Pendente('CRM da clínica')):
            self.assertTrue(any('CRM da clínica' in x for x in publicacao.bloqueios()))

    def test_identificacao_vazia_bloqueia(self):
        for campo in ('REGISTRO_CRM_PJ', 'NOME', 'CNPJ'):
            with self.subTest(campo=campo), patch.object(publicacao.c, campo, '  '):
                self.assertIn('Identificação obrigatória vazia ou inválida', publicacao.bloqueios())
        with patch.dict(publicacao.c.MEDICO, especialidades='  '):
            self.assertIn('Identificação obrigatória vazia ou inválida', publicacao.bloqueios())

    def test_especialidade_confirmada_acompanha_rqe(self):
        with patch.dict(publicacao.c.MEDICO, especialidades='Especialidade de teste', rqe='RQE 12345'):
            linha=construir.registro_medico()
            self.assertIn('Médico', linha)
            self.assertIn('Especialidade de teste · '+publicacao.c.MEDICO['rqe'], linha)

    def test_sem_qualificacao_anunciada_preserva_crm_sem_rotulo_vazio(self):
        with patch.dict(publicacao.c.MEDICO, especialidades=None, rqe=None):
            self.assertEqual([], publicacao.bloqueios())
            self.assertEqual('Médico · '+publicacao.c.MEDICO['crm'], construir.registro_medico())
            self.assertNotIn('Registro de especialista', construir.credenciais_medico())
            for arquivo in construir.SAIDA.rglob('*.html'):
                texto=arquivo.read_text(encoding='utf-8')
                self.assertNotIn('42252', texto)
                self.assertNotIn('especialidade em confirmação', texto)

    def test_qualificacao_parcial_nao_pode_ser_publicada(self):
        for rqe, especialidade in [('RQE 12345', None), (None, 'Especialidade de teste'),
                                  ('', ''), ('RQE 12345', publicacao.c.Pendente('especialidade'))]:
            with self.subTest(rqe=rqe), patch.dict(publicacao.c.MEDICO, rqe=rqe, especialidades=especialidade):
                self.assertTrue(publicacao.bloqueios())

    def test_referencia_bibliografica_nao_autoriza_recursos_remotos(self):
        url='https://www.nccih.nih.gov/health/acupuncture-effectiveness-and-safety'
        leitor=verificar.Leitor(); leitor.feed(f'<a href="{url}">Referência</a>')
        self.assertEqual([], verificar.checar_destinos(leitor))
        for tag in (f'<img src="{url}">', f'<source srcset="{url} 1x">',
                    f'<link rel="stylesheet" href="{url}">', f'<script src="{url}"></script>'):
            with self.subTest(tag=tag):
                leitor=verificar.Leitor(); leitor.feed(tag)
                self.assertTrue(verificar.checar_destinos(leitor))

    def test_prefixo_de_dominio_nao_autoriza_destino_diferente(self):
        for url in ('https://maps.google.com.exemplo.org/', publicacao.c.BASE+'.exemplo.org/',
                    'https://www.google.com/maps-malicioso', 'https://maps.google.com@exemplo.org/'):
            with self.subTest(url=url):
                leitor=verificar.Leitor(); leitor.feed(f'<a href="{url}">Abrir</a>')
                self.assertTrue(verificar.checar_destinos(leitor))

    def test_pacote_integro(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); atualizar.preparar(pacote(),root)
            self.assertEqual(b'teste',(root/'index.html').read_bytes())

    def test_conteudo_adulterado_nao_escreve_nada(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            with self.assertRaises(ValueError): atualizar.preparar(pacote(adulterar=True),root)
            self.assertEqual([],list(root.iterdir()))

    def test_traversal_e_arquivos_executaveis(self):
        for name in ['../fora','/absoluto','publico/../../fora','publico/.env','publico/script.py']:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temp:
                with self.assertRaises(ValueError): atualizar.preparar(pacote(tarfile.TarInfo(name)),Path(temp))

    def test_symlink_recusado(self):
        info=tarfile.TarInfo('publico/atalho'); info.type=tarfile.SYMTYPE; info.linkname='/etc/passwd'
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaises(ValueError): atualizar.preparar(pacote(info),Path(temp))

    def test_data_de_build_nao_vira_revisao(self):
        page=construir.Pagina(Path('arquivo-nao-aprovado'),{'tipo':'clinica'},'')
        resultado=construir.revisao(page)
        self.assertNotIn('revisado em',resultado)
        self.assertNotIn('Validação informada',resultado)

    def test_revisao_modificada_perde_validacao(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp)/'acupuntura-medica.html';p.write_text('versão alterada')
            self.assertIsNone(publicacao.aprovacao_pagina(p))

    def test_person_medico_nao_estabelecimento(self):
        self.assertEqual('Person',construir.jsonld_medico()['@type'])

    def test_sem_coordenadas_inventadas(self):
        self.assertNotIn('geo',construir.jsonld_clinica())

if __name__ == '__main__': unittest.main()
