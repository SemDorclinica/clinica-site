#!/usr/bin/env bash
#
# Gera os derivados das FOTOGRAFIAS a partir dos originais em `marca/fotos/`.
#
#     bash ferramentas/gerar-fotos.sh
#
# ⚠️ POR QUE ESTA É A ÚNICA FERRAMENTA QUE NÃO É PYTHON PURO.
#    Todo o resto de `ferramentas/` usa só a biblioteca padrão, e isso é uma
#    decisão do projeto: nada que se atualize sozinho. Mas a stdlib do Python
#    NÃO TEM codificador JPEG — e uma foto de 720×810 em PNG passa de 1 MB, o
#    que é inaceitável num site que o paciente abre no 4G.
#
#    A decisão de arquitetura que isto poderia contrariar protege o SERVIDOR:
#    não há interpretador rodando na VPS. Ela continua intacta — o que vai ao
#    ar é um JPEG. ImageMagick e avifenc são ferramenta de BUILD, como o npm do
#    axe-core já era. O preço é que refazer os derivados exige tê-los
#    instalados, e é por isso que está escrito aqui e em `marca/LEIA-ME.md`.
#
#     apt-get install -y imagemagick libavif-bin
#
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
ORIGINAIS="$RAIZ/marca/fotos"
DESTINO="$RAIZ/estatico/img"

# ⚠️ `-strip` NÃO é otimização de peso: é privacidade. Foto de celular carrega
#    EXIF com COORDENADAS DE GPS, modelo do aparelho e horário. Publicar o JPEG
#    cru poria no ar onde a foto foi tirada — que numa foto do médico pode ser
#    a casa dele. Sai antes de qualquer coisa.
COMUM=(-auto-orient -strip -colorspace sRGB)

achar_original() {
    local base="$1"
    for ext in jpg jpeg JPG JPEG png PNG heic HEIC webp WEBP tif tiff; do
        if [ -f "$ORIGINAIS/$base.$ext" ]; then echo "$ORIGINAIS/$base.$ext"; return 0; fi
    done
    return 1
}

derivar() {
    local origem="$1" nome="$2" larg="$3" alt="$4" gravidade="$5"

    for escala in 1 2; do
        local w=$((larg * escala)) h=$((alt * escala))
        local sufixo=""; [ "$escala" = 2 ] && sufixo="@2x"
        local base="$DESTINO/$nome$sufixo"

        # Recorte que PREENCHE a medida (^ + crop), nunca deforma. A gravidade
        # decide o que sobrevive ao corte — num retrato é o alto, senão o
        # enquadramento come a cabeça.
        convert "$origem" "${COMUM[@]}" \
            -resize "${w}x${h}^" -gravity "$gravidade" -extent "${w}x${h}" \
            -quality 82 -interlace Plane "$base.jpg"

        convert "$base.jpg" -quality 80 -define webp:method=6 "$base.webp"

        # avifenc lê o JPEG já recortado — assim os três formatos mostram
        # exatamente o mesmo recorte. Gerar cada um do original faria o AVIF
        # sair um pixel diferente dos outros, e isso aparece na troca de
        # formato entre navegadores.
        avifenc --min 0 --max 40 --speed 4 "$base.jpg" "$base.avif" >/dev/null

        printf '  %-26s %5s KB jpg · %5s KB webp · %5s KB avif\n' \
            "$(basename "$base")" \
            "$(( $(stat -c%s "$base.jpg") / 1024 ))" \
            "$(( $(stat -c%s "$base.webp") / 1024 ))" \
            "$(( $(stat -c%s "$base.avif") / 1024 ))"
    done
}

faltando=0
for base in medico-home medico-ficha; do
    if ! achar_original "$base" >/dev/null; then
        echo "⛔ falta $ORIGINAIS/$base.(jpg|png|heic|…)" >&2
        faltando=1
    fi
done
if [ "$faltando" = 1 ]; then
    cat >&2 <<'FIM'

Ponha os originais em marca/fotos/ com estes nomes:

  medico-home.jpg    o retrato mais aberto — vai na abertura da home
  medico-ficha.jpg   o retrato mais fechado — vai na página do médico

Quanto maiores, melhor: os derivados saem deles, e não se recupera
detalhe que não veio. Qualquer extensão comum serve, HEIC de iPhone
inclusive.
FIM
    exit 1
fi

echo "Gerando derivados…"
derivar "$(achar_original medico-home)"  medico-home        720 810 north
derivar "$(achar_original medico-ficha)" medico-ficha       480 600 north

# A imagem de compartilhamento é PAISAGEM (1200×630) recortada de um retrato:
# é o que aparece quando o link vai por WhatsApp. Só 1×, porque nenhum
# previsualizador pede 2×.
echo "Imagem de compartilhamento…"
convert "$(achar_original medico-home)" "${COMUM[@]}" \
    -resize "1200x630^" -gravity north -extent "1200x630" \
    -quality 82 -interlace Plane "$DESTINO/compartilhamento.jpg"
printf '  %-26s %5s KB\n' compartilhamento.jpg \
    "$(( $(stat -c%s "$DESTINO/compartilhamento.jpg") / 1024 ))"

echo
echo "Pronto. Agora:  python3 construir.py --limpar && python3 verificar.py"
echo "O gerador troca o placeholder pela foto sozinho — nenhum HTML a editar."
