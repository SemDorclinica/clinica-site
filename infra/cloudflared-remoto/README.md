# Conector instalado em 14/09/2026

Snapshot da unidade e do probe efetivamente executados na VPS `vps69933`.
Não é instalador automático. O serviço está ativo/habilitado, sem rotas.
Os arquivos não contêm credenciais; o token fica somente no servidor.

- `cloudflared-site.service` → `/etc/systemd/system/cloudflared-site.service`.
- `probe.py` → `/etc/cloudflared-site/probe.py`, root:root 644.
- Diretório `/etc/cloudflared-site`: root:root 755; `token`: root:root 600.
- `resolv.conf` desse diretório contém `nameserver 1.1.1.1` e
  `nameserver 1.0.0.1`, root:root 644, montado apenas no namespace do serviço.
- Binário, hash, relatório e teste de controle positivo estão documentados em
  `docs/hospedagem-estado-2026-09-14.md`.

O probe roda antes de cada início. Na conferência inicial havia um listener vivo
temporário na porta 45433 para provar o bloqueio, encerrado ao final. Nos próximos
inícios, timeouts/negação verificam o comportamento esperado, mas não repetem por
si sós aquele controle positivo. Nenhuma autenticação no banco é tentada.

O filtro permite os IPs oficiais de borda/DNS registrados naquela data. Revisar
mudanças de infraestrutura da Cloudflare se houver falha futura, preservando o
bloqueio de acesso à produção. Não remover o filtro para contornar falhas.
O probe também exige que o Nginx privado esteja respondendo 200 antes da conexão.

Conferência operacional, com administração autorizada quando necessário:

```sh
systemctl is-active cloudflared-site.service
systemctl is-enabled cloudflared-site.service
systemctl show cloudflared-site.service -p NRestarts -p MemoryCurrent
journalctl -u cloudflared-site.service -n 40 --no-pager
```

Confirmar também a saúde no painel Cloudflare. Tratar logs como privados.
O filtro da unidade também limita o acesso TCP ao endpoint local de métricas;
não abrir portas para acessá-lo. Para suspender somente o conector, usar
`systemctl stop cloudflared-site.service`; isso não reinicia site ou banco.
