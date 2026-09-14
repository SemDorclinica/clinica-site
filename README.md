# Clínica SemDor — site institucional

Site estático em HTML/CSS, com Python da biblioteca padrão para gerar arquivos.
O Nginx serve arquivos; não há aplicação, upload ou conexão ao banco no site.

## Desenvolvimento

```sh
python ferramentas/baixar-fontes.py
python construir.py --limpar
python verificar.py --autoteste
python verificar.py
python -m unittest discover -s tests -v
python verificar.py --publicar
python ferramentas/servidor-csp.py 8099
```

Para a auditoria de navegador (ferramentas de desenvolvimento, não publicadas):

```sh
npm ci
npx playwright install chromium
node ferramentas/acessibilidade.mjs
```

## O que está implementado

Onze páginas, metadados únicos, canonical, sitemap XML, robots.txt, favicons da
marca, dados estruturados, navegação acessível, fotos reais locais e fonte com
versão/hash fixos. Nenhuma promessa de indexação ou posição no Google.

- `dados/clinica.py`: dados confirmados e campos ainda desconhecidos.
- `dados/validacoes.json`: confirmação recebida do solicitante, com versão do texto;
  não é uma assinatura médica. Não se atribui revisão nova automaticamente.
- `publicacao.py`: validações de SEO, dados e manifesto de arquivos.
- `conteudo/`, `modelos/`, `estatico/`: conteúdo e sistema visual.
- `infra/`: Nginx, Compose, updater e unidades systemd instalados separadamente.
- `docs/design-system.md`: padrões visuais e editoriais.
- `docs/seo-e-lancamento.md`: diagnóstico atual e roteiro de busca/migração.
- `docs/pendencias.md`: valores e acessos que faltam.

## Produção na mesma VPS do Clinica

O deploy não deve alterar o PostgreSQL, certificados, portas ou aplicações do
`Clinica`. Container só lê o diretório público e tem limites de recursos. Usa `network_mode: none`: nenhuma interface externa ou porta publicada. O túnel no host se comunica com o Nginx por socket Unix.
Essas medidas reduzem riscos; compartilhar o kernel exige manutenção do host.

O CI verifica HTML, SEO, acessibilidade e o Nginx real, ensaia atualização e
rollback e prova o bloqueio ao host em ambiente descartável. Publica somente o
artefato testado, preservando o histórico do branch `publicado`. A VPS busca esse
branch com deploy key de leitura e ativa versões atomicamente; reverte em falha.

Um CI verde pode ter o portão de conteúdo bloqueado: confira o resumo do run.
Nenhum código deste repositório configura a VPS ou troca DNS automaticamente.
Roteiro: `infra/deploy-na-vps.md`.

## Diagnóstico do site anterior

Em 14/09/2026 a home respondeu 200 com título “My Framer Site”. Robots e sitemap
já estavam disponíveis, com uma URL. Não foi encontrado noindex nessa consulta.
Não confundir o relato histórico com uma prova da causa atual de não indexação.
Evidência: `docs/diagnostico-dominio-2026-09-14.json`.
