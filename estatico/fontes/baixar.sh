#!/usr/bin/env bash
# Baixa as fontes do site. Rode uma vez, e depois só quando trocar de fonte.
#
# POR QUE AS FONTES SÃO NOSSAS, e não do Google Fonts:
#   servida pelo Google, a fonte entrega o IP de cada visitante a um terceiro
#   fora do Brasil. É o art. 33 da LGPD que a clínica fechou ao trazer o banco
#   para cá, e não vamos reabri-lo por tipografia. Servida daqui, ninguém fora
#   do nosso servidor sabe quem visitou o site.
#
# A licença permite: IBM Plex é SIL Open Font License 1.1 — pode ser
# redistribuída e servida do nosso domínio, inclusive em uso comercial.
#
# Os três pesos são os únicos que o site usa (site.css). Cada um a mais é peso
# que todo visitante baixa para nada.
set -euo pipefail
cd "$(dirname "$0")"

VERSAO="@ibm/plex-sans@1.1.0"     # via unpkg/jsdelivr; conferir a versão atual
BASE_SANS="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans/files"
BASE_SERIF="https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-serif/files"

baixar () {  # $1 = url   $2 = destino
  echo "  $2"
  curl -fsSL "$1" -o "$2"
}

# `latin` (não `latin-ext`): o português cabe no subconjunto latino básico, e
# o arquivo fica ~40% menor.
baixar "$BASE_SANS/ibm-plex-sans-latin-400-normal.woff2"  plex-sans-400.woff2
baixar "$BASE_SANS/ibm-plex-sans-latin-600-normal.woff2"  plex-sans-600.woff2
baixar "$BASE_SERIF/ibm-plex-serif-latin-600-normal.woff2" plex-serif-600.woff2

echo
echo "Pesos baixados:"
ls -la *.woff2

# Orçamento: 72 KB para as três. O número foi MEDIDO, não estimado — o subset
# latino do IBM Plex dá 22, 24 e 20 KB (65 KB no total), e o teto é isso mais
# uma folga para a fonte crescer numa versão futura. O primeiro teto aqui foi
# 60 KB, chutado, e reprovou o CI numa distribuição que estava correta: teto
# inventado transforma checagem em ruído, e ruído é o que faz alguém desligá-la.
#
# Se passar de 72, a pergunta certa é se o subset ainda é `latin` — `latin-ext`
# acrescenta glifos que o português não usa e engorda ~40%.
TOTAL=$(du -cb *.woff2 | tail -1 | cut -f1)
echo "Total: $((TOTAL / 1024)) KB"
if [ "$TOTAL" -gt 73728 ]; then
  echo "⚠️  passou do orçamento de 72 KB — conferir se o subconjunto ainda é latin"
  exit 1
fi
