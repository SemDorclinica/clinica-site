#!/usr/bin/env python3
"""Gera os ícones do site a partir do SÍMBOLO REAL da marca.

    python3 ferramentas/gerar-icones.py

⚠️ Por que este arquivo existe: até 11/09/2026 o favicon do site era uma GOTA
   desenhada à mão por quem escreveu o site, porque o repositório do sistema só
   tinha o logo completo em PNG e ninguém tinha o símbolo isolado. O manual de
   marca que a cliente enviou mostrou o símbolo de verdade — duas formas em "D"
   que se sobrepõem —, e `marca/simbolo-cor-original.png` já o trazia. Marca
   inventada no favicon é o site dizendo ser de outra clínica no único lugar em
   que o navegador a mostra sem legenda.

⚠️ Isto NÃO substitui o vetor. O SVG tem de vir de quem fez o manual, com as
   curvas originais — traçar por cima do raster dá uma cópia "quase certa", e
   quase certo numa marca é o que o dono percebe de imediato.

Python puro, como o resto de `tools/`: nada a instalar para reproduzir.
"""

import importlib.util
from pathlib import Path

AQUI = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("reduzir", AQUI / "reduzir-png.py")
_red = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_red)

ORIGEM = AQUI.parent / "marca" / "simbolo-cor-original.png"

# O símbolo é mais alto que largo (512×651). O ícone é QUADRADO, então quem
# manda é a ALTURA, e sobra margem nos lados. 90% deixa o ar que todo favicon
# precisa para não encostar na borda do círculo que o sistema operacional
# desenha por cima dele.
OCUPACAO = 0.90


def quadrado(px, larg, alt, canais, lado: int):
    alvo_alt = round(lado * OCUPACAO)
    nova_larg = max(1, round(larg * alvo_alt / alt))
    menor, nova_larg, nova_alt = _red.reamostrar(px, larg, alt, canais, nova_larg)

    tela = bytearray(lado * lado * canais)          # transparente
    dx = (lado - nova_larg) // 2
    dy = (lado - nova_alt) // 2
    for y in range(nova_alt):
        origem = y * nova_larg * canais
        destino = ((y + dy) * lado + dx) * canais
        tela[destino:destino + nova_larg * canais] = \
            menor[origem:origem + nova_larg * canais]
    return tela


def main() -> int:
    larg, alt, canais, px = _red.ler_png(ORIGEM)
    if canais != 4:
        raise SystemExit(f"{ORIGEM}: esperava RGBA, veio {canais} canais")
    for lado in (32, 96, 180, 192):
        tela = quadrado(px, larg, alt, canais, lado)
        destino = AQUI.parent / "estatico" / "img" / f"icone-{lado}.png"
        _red.gravar_png(destino, tela, lado, lado, canais)
        print(f"{destino.name}: {lado}×{lado}, {destino.stat().st_size / 1024:.1f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
