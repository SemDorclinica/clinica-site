# DNS do site

O plano operacional está em `docs/seo-e-lancamento.md` e `infra/deploy-na-vps.md`.
Este documento não substitui a exportação da zona existente.

Conferência em 14/09/2026: os NS públicos são `b.sec.dns.br` e `c.sec.dns.br`;
o apex aponta para `31.43.160.6`/`31.43.161.6`, e `www` é CNAME para
`sites.framer.app`. Portanto, o roteiro de Tunnel abaixo ainda depende de configurar
a zona na conta correta e coordenar a migração do DNS. Não supor que o domínio já
está na Cloudflare nem substituir os nameservers sem inventariar a zona e DNSSEC.
O site antigo permanece no ar enquanto o novo servidor é preparado e conferido.

- Canônico previsto: `clinicasemdormacae.com.br`.
- `www` redireciona 301 para o canônico, preservando caminho e query.
- O domínio secundário `clinicacdm.com.br` só deve ser configurado após confirmar
  controle, registro e DNS. Ele não resolveu na consulta de 14/09/2026.
- Apex/www usam o Cloudflare Tunnel. Manter DNS e configuração do host coerentes.
- Preservar MX, SPF, DKIM, DMARC, TXT de verificação, CAA e todos os subdomínios
  existentes, inclusive os utilizados pelo Clinica. Não aplicar redirect wildcard.
- Antes de trocar nameservers, conferir DNSSEC/DS no registrador para evitar SERVFAIL.
- CAA precisa corresponder às autoridades usadas pelos certificados realmente
  contratados; não copiar uma lista presumida ou proibir wildcard sem inventário.
- SPF/DKIM/DMARC dependem do provedor de e-mail; não usar política de rejeição antes
  de validar todos os emissores legítimos. O e-mail confirmado usa outro domínio:
  `contato@semdorclinica.com.br`.
- HSTS começa com um dia; preload/includeSubDomains não são ativados nesta entrega.

Após a mudança, testar resolução externa, HTTPS, redirecionamento sem loop, entrega
de e-mail e integridade dos serviços antigos. Não alterar o DNS do banco.
