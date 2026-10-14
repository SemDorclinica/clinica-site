# Planejamento da enfermagem

A aba abre a agenda da semana, com contagem por dia. Selecionar um dia mostra os pacientes e horários, sem ações de edição. **Solicitar à recepção**, com ícone, abre um diálogo curto sobre o dia selecionado: quantidade adicional, BSV ou BSV + acupuntura, período e observação opcional. A validade acompanha o início do período.

O pedido chega à caixa de notificações do aplicativo de recepção. O portal acompanha Enviado, Visto, Encerrado, Retirado e Expirado. A autora pode retirar o aviso. Nenhuma ação cria ou modifica horários; não há distribuição de responsáveis nem classificação automática dos pacientes.

Depende da API e migration `20261014192239_PedidosEnfermagem` do repositório Clinica. Rotas de planejamento sob `/api/posto/enfermagem/planejamento`: semana, período, lista/detalhe, envio e retirada. Autorização e regras de negócio estão no C#.

## Validação

1. `npm ci`
2. `python ferramentas/preparar-marca-portal.py`
3. `python ferramentas/preparar-pdf-portal.py`
4. `npx playwright install chromium`
5. `node ferramentas/testar-planejamento-enfermagem.mjs`
6. `node ferramentas/testar-posto-clinico.mjs`
7. `python ferramentas/empacotar-portal.py`
8. `python ferramentas/verificar_pacote_portal.py`

O teste novo cobre agenda antes do formulário, semana de sete dias, envio contextual, cancelamento, retry com o mesmo recibo, retirada, indisponibilidade sem mostrar zero, texto escapado, três larguras com fonte ampliada e WCAG AA. Usa dados sintéticos e contrato simulado; os testes HTTP reais vivem no backend. Capturas em `artifacts/planejamento-*.png`.

O Jev avaliou o fluxo agenda → dia → solicitação como adequado, junto da caixa compartilhada da recepção. Apontou como cuidado principal não interpretar a solicitação como vaga garantida. Não houve publicação em produção.
