#!/usr/bin/env python3
"""Gera os PNG que o site precisa e que não dá para escrever à mão.

Python puro (zlib + struct), sem Pillow e sem ImageMagick — pela mesma razão de
todo o resto aqui: nenhuma dependência que se atualize sozinha.

São PLACEHOLDERS da cor da marca. Substituir pela arte real assim que a cliente
entregar as fotos — a lista de pendências cobra isso.
"""
import struct
import zlib
from pathlib import Path

AQUI = Path(__file__).resolve().parent.parent / "estatico" / "img"
AZUL = (0x12, 0x3A, 0x9E)
NAVY = (0x07, 0x32, 0x9A)


def png(caminho: Path, largura: int, altura: int, topo, base) -> None:
    """PNG de cor sólida com leve variação vertical entre `topo` e `base`."""
    linhas = bytearray()
    for y in range(altura):
        t = y / max(altura - 1, 1)
        cor = bytes(round(topo[i] + (base[i] - topo[i]) * t) for i in range(3))
        linhas.append(0)              # filtro "None" por linha
        linhas.extend(cor * largura)

    def bloco(tipo: bytes, dados: bytes) -> bytes:
        return (struct.pack(">I", len(dados)) + tipo + dados
                + struct.pack(">I", zlib.crc32(tipo + dados) & 0xFFFFFFFF))

    cabecalho = struct.pack(">IIBBBBB", largura, altura, 8, 2, 0, 0, 0)
    caminho.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + bloco(b"IHDR", cabecalho)
        + bloco(b"IDAT", zlib.compress(bytes(linhas), 9))
        + bloco(b"IEND", b"")
    )
    print(f"{caminho.name}: {largura}×{altura}, {caminho.stat().st_size // 1024} KB")


if __name__ == "__main__":
    # Cartão de compartilhamento (og:image). 1200×630 é a medida que as redes
    # recortam sem cortar nada.
    png(AQUI / "compartilhamento.png", 1200, 630, AZUL, NAVY)
    # Ícone do iOS quando alguém salva o site na tela inicial.
    png(AQUI / "icone-180.png", 180, 180, AZUL, NAVY)
