# Site da Clínica SemDor — Macaé/RJ

Site institucional. **HTML e CSS gerados antes de subir; o servidor só entrega
arquivo.** Sem React, sem framework, sem `node_modules`, sem banco, sem
interpretador rodando — e é essa ausência que é a decisão de segurança, não uma
economia.

```bash
python3 construir.py --limpar     # gera publico/
python3 verificar.py --autoteste  # prova que as redes têm dentes
python3 verificar.py              # as redes
python3 verificar.py --publicar   # + as travas de publicação
python3 -m http.server 8099 --directory publico   # ver no navegador
```

Sem dependência a instalar: Python 3 e a biblioteca padrão.

---

## Por que assim

O site anterior, feito no Framer, **nunca foi indexado pelo Google**. A causa
está documentada e é de configuração, não de conteúdo: ele foi publicado com o
`noindex` do ambiente de desenvolvimento ainda ligado, com o título padrão
`My Framer Site` na aba, sem sitemap e sem Search Console. Também foi ao ar com
conteúdo de exemplo visível — a mesma tag "Fibromialgia" repetida cinco vezes
numa lista.

Daí duas decisões que atravessam o projeto:

1. **`verificar.py` recusa o build que reintroduza qualquer um desses defeitos.**
   A checagem 3 procura `noindex`; a 11 procura texto de exemplo e rótulo
   repetido. Elas existem porque o defeito aconteceu, não por precaução.
2. **Nada vai ao ar com dado que a cliente não confirmou.** O que falta está em
   `dados/clinica.py` como `Pendente(...)`, sai visível na página como
   `[[PENDENTE: ...]]`, e o modo `--publicar` bloqueia. Ver `docs/pendencias.md`.

## Segurança, em uma frase por trava

O site fica na **mesma VPS do banco de dados**, por decisão da direção — o dado
permanece no Brasil e sob controle da clínica. O que torna isso seguro:

- **Nenhum interpretador.** Não existe execução remota de código onde não há
  código executando. O nginx entrega arquivo e responde só `GET` e `HEAD`.
- **`script-src 'none'`.** O site não tem JavaScript, então o navegador fica
  proibido de executar script na página: injeção de script não tem para onde ir.
  `verificar.py` recusa o build que introduza um `<script>` ou um `on*`.
- **Container somente leitura**, usuário sem privilégio, `cap_drop: ALL`,
  `no-new-privileges`, **sem rota de rede para a porta do PostgreSQL**.
- **Cloudflare Tunnel**: conexão de saída da VPS. Nenhuma porta de entrada é
  aberta; o `ufw default deny incoming` continua intacto.
- **Backups cifrados** em repouso — a trava que separa "servidor web
  comprometido" de "vazamento de prontuário". Ver `infra/deploy-na-vps.md` §1.
- **Nenhum recurso de terceiro**: fonte própria, sem CDN, sem analytics externo,
  sem pixel, sem mapa embutido. Sem cookie — logo, sem banner de cookie.
- **Log sem IP**: o endereço é truncado antes de ser gravado. IP é dado pessoal.

## Estrutura

| Caminho | O quê |
|---|---|
| `dados/clinica.py` | **Fonte única**: endereço, telefone, horário, médico, convênios |
| `conteudo/*.html` | Uma página por arquivo: metadados no topo, corpo abaixo, separados por `---` |
| `modelos/` | `base.html` e `rodape.html` |
| `estatico/` | CSS, fontes, imagens, ícones |
| `construir.py` | Gera as páginas, o `sitemap.xml`, o `robots.txt` e o JSON-LD |
| `verificar.py` | As redes; falham o build |
| `infra/` | nginx, container, DNS e o roteiro de instalação |
| `juridico/` | Política de privacidade e aprovações do responsável técnico |

## Regras que o projeto não negocia

- **Nada de dependência.** Nem `pip install`, nem `npm`. Se aparecer uma no CI,
  o desenho foi perdido.
- **Nada de JavaScript.** Menu é navegação visível; FAQ é `<details>` nativo;
  mapa é imagem com link. É o que sustenta o `script-src 'none'`.
- **Nada de terceiro.** Fonte do Google entregaria o IP de cada visitante a um
  servidor fora do Brasil — o art. 33 da LGPD que a clínica fechou ao trazer o
  banco para cá.
- **Nada inventado.** Especialidade, convênio, CRM e endereço saem de
  `dados/clinica.py`, e o que não foi confirmado fica `Pendente`. O site
  anterior anunciava quatro especialidades que não existem no sistema da
  clínica.
- **Toda página clínica leva a linha de revisão** com nome, CRM e RQE —
  Resolução CFM 2.336/2023. `verificar.py` recusa a que não tiver.

## Publicar

`main` → o CI constrói, verifica e **só então** escreve o resultado no branch
`publicado`. **A VPS busca esse branch** (timer de 5 min): nenhuma credencial de
escrita na máquina do prontuário existe fora dela. Reverter é apontar o branch
para o commit anterior.

⚠️ **Enquanto houver pendência de conteúdo, o branch `publicado` não é
escrito** — o CI fica verde (o *site* está certo) e o job de publicação
registra por que não publicou. É o portão: o site não vai ao ar com dado que a
cliente não confirmou, e o sinal do CI continua servindo para apontar defeito de
verdade em vez de viver vermelho.

Roteiro completo: `infra/deploy-na-vps.md`. DNS e blindagem do domínio:
`infra/dns.md`.
