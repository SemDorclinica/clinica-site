# Publicação iniciada em 14/09/2026

## Estado atual

**Conteúdo público ativo na VPS às 20h30 (UTC−3). Domínio aguardando delegação.**
O solicitante autorizou retirar o RQE 42252 e publicar sem anunciar especialidade
individual. Nome, palavra Médico, CRM e registro PJ foram preservados. O par
RQE/especialidade foi omitido; os testes continuam recusando qualificação parcial.
Não há declaração de aprovação jurídica, do conselho ou de nova revisão médica.

O PR #2 foi integrado após os dois checks passarem. A execução da `main`
[34908912589](https://github.com/lucaszaous-creator/clinica-site/actions/runs/34908912589)
também concluiu com sucesso, incluindo Nginx, HTTP, isolamento e navegador.

| Evidência | Valor |
| --- | --- |
| Commit fonte | `cd3207e266e342127bd768fc2b75e43104659c45` |
| Commit publicado pelo CI | `d9336de2ae989fb845c585e777b1d2f0410f9216` |
| Diretório ativo | `/srv/clinica-site/www/releases/d9336de2ae989fb845c585e777b1d2f0410f9216-publico` |
| Versão anterior preservada | `releases/preparacao-f82c035` |
| Pacote tar SHA256 | `dfbb646a773a2dbc0a8a7ce7af72aa10cb311a3c169815fc9bf17a8113ea8e7b` |
| Configuração Nginx SHA256 | `150b17ed335010c25cde9d5bda12145f219b39e7d28b0abd293f89e6b683e913` |
| Relatório final na VPS | `/home/clinica-admin/site-stage.2kPIP3/publicacao-v3-resultado.json` |
| Auditoria root | `/root/site-hospedagem-20260914/publicacao-v3-d9336de2ae98/` |

## Testes da VPS concluídos

- Ativação usando o pacote do branch publicado, validando manifesto e hashes.
- Nginx recarregado, sem reiniciar PostgreSQL, pgweb, SSH ou Fail2ban.
- Removido o cabeçalho global `noindex`; a página 404 mantém seu meta próprio.
- `ferramentas/testar-http.py` aprovado pelo túnel SSH contra o Nginx real:
  páginas, métodos, cabeçalhos, redirects, favicon, sitemap e erros.
- Todos os **34 arquivos servidos** conferidos byte a byte por SHA256 contra o
  manifesto do pacote do CI; nenhum HTML contém o RQE retirado.
- Navegador confirmou a identificação atual na página do médico.
- Estado protegido antes/depois igual: PIDs/início dos serviços, configurações,
  UFW e encaminhamento IP. Contêiner continua sem rede.

A primeira tentativa foi recusada por conversão LF/CRLF do `git archive` no
Windows. Gerar sempre com `git -c core.autocrlf=false archive`, e conferir o
manifesto antes de enviar. A segunda retornou à preparação porque a umask 077
de root criou subdiretórios sem acesso ao Nginx. Na terceira, somente os
diretórios da nova versão pública foram ajustados para 755; arquivos são 644.
O retorno automático manteve a versão anterior nas falhas. Relatórios anteriores
permanecem como histórico, não representam o resultado final.

Não executar novamente o script de ativação única: exige destinos inexistentes.
O atualizador automático ainda não está instalado com chave/repositório/timer.
Para prepará-lo, incluir teste sob umask restritiva e garantir travessia de todos
os subdiretórios públicos antes de ativar uma versão.

## Cloudflare e Registro.br

O usuário enviou a zona completa visível no painel: dois A do apex
(`31.43.160.6`, `31.43.161.6`) e CNAME `www` para `sites.framer.app`. Não havia
outros registros na tela. O e-mail divulgado usa `clinicasemdor.com.br`, outro
domínio, que não foi alterado.

Às aproximadamente 20h29, o usuário salvou no Registro.br:

- `dimitris.ns.cloudflare.com`
- `mallory.ns.cloudflare.com`

Keytag/Digest ficaram vazios. O painel confirmou os servidores e uma transição
de aproximadamente **2 horas**, antes de delegar os servidores externos.
Isso não prova que a propagação terminou. A Cloudflare também informa que está
aguardando os nameservers. O DS antigo ainda deve ser acompanhado até expirar;
não inserir uma chave antiga para o novo provedor.

Configuração já salva na Cloudflare:

- Zona ID `76c760f992f8b2c3baa64aabfdd8c94d`, plano Free, pendente de ativação.
- Túnel `9d0eb19c-ce64-46b7-a2a6-3609e2022a7d`, conector ativo e sem reinicializações.
- Rotas apex e `www` para `unix:/var/lib/clinica-site/socket/nginx.sock`.
- Fallback `http_status:404`; `warp-routing.enabled=false`.
- Log da VPS confirmou recebimento da configuração remota versão 2 às 20h31.
- Os dois A da cópia Cloudflare foram substituídos por CNAME apex; CNAME www
  atualizado. Ambos apontam para
  `9d0eb19c-ce64-46b7-a2a6-3609e2022a7d.cfargotunnel.com`, com proxy ativo.
- **Always Use HTTPS habilitado**; Universal SSL habilitado, mas sem certificado
  emitido na última consulta, pois a zona ainda aguarda delegação.
- Nenhuma rota privada ou porta pública da VPS foi criada.

O aviso de precheck para `api.cloudflare.com:443` é compatível com o filtro de
saída restrito à borda e DNS. Não impediu a conexão QUIC nem o recebimento das
rotas. Não ampliar esse acesso sem uma necessidade comprovada.

## Conferência que falta após a transição

1. Confirmar NS novos e expiração/remoção do DS antigo em DNS público; se houver
   SERVFAIL, verificar DS na zona pai antes de mexer na aplicação.
2. Confirmar zona Active e certificado Universal SSL emitido para apex e www.
3. Verificar HTTPS externo, HTTP→HTTPS, www→apex preservando caminho/query,
   canonical, robots, sitemap, favicon e 404. Não declarar o site acessível antes
   dessa prova. Não desabilitar verificação de certificado para passar no teste.
4. Reativar DNSSEC com os dados novos da Cloudflare, cadastrados no Registro.br,
   e conferir a cadeia; a sessão Registro.br está no Chrome do usuário.
5. Tratar Search Console, ficha comercial, indexação e atualização automática
   como próximos trabalhos. Ter SEO no pacote não comprova indexação.

O estado anterior, ensaio de restauração e acesso SSH estão em
`hospedagem-estado-2026-09-14.md`; as afirmações de preparação sem rotas naquele
documento são históricas e foram substituídas por este registro.
