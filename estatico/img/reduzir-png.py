#!/usr/bin/env python3
"""Reduz um PNG. Python puro: zlib e struct, nada mais.

Por que existe: a marca oficial da clínica é um PNG de 1400×435 (170 KB) e o
site a mostra a 44 px de altura. Servir os 170 KB em TODA página, para desenhar
141 px, é o maior peso do site — e ele cai em cima de quem abre no celular com
rede ruim, que é parte do público.

A solução definitiva é vetorizar a marca (ver docs/pendencias.md §7): um SVG
pesaria ~4 KB e seria nítido em qualquer tela. Enquanto isso não acontece, este
script entrega o mesmo desenho num arquivo 20× menor.

    python3 reduzir-png.py logo.png logo-420.png 420

Suporta PNG de 8 bits, RGB ou RGBA, sem entrelaçamento — que é o que o
exportador da marca produz. Qualquer outra coisa ele RECUSA em vez de tentar
adivinhar: imagem calada e errada é pior que erro.
"""
import struct
import sys
import zlib
from pathlib import Path


def ler_png(caminho: Path):
    dados = caminho.read_bytes()
    if dados[:8] != b"\x89PNG\r\n\x1a\n":
        raise SystemExit(f"{caminho}: não é PNG")

    pos, idat, cabecalho = 8, bytearray(), None
    while pos < len(dados):
        (tamanho,) = struct.unpack(">I", dados[pos:pos + 4])
        tipo = dados[pos + 4:pos + 8]
        corpo = dados[pos + 8:pos + 8 + tamanho]
        if tipo == b"IHDR":
            cabecalho = struct.unpack(">IIBBBBB", corpo)
        elif tipo == b"IDAT":
            idat += corpo
        elif tipo == b"IEND":
            break
        pos += 12 + tamanho

    largura, altura, bits, cor, comp, filtro, entrelace = cabecalho
    if bits != 8 or cor not in (2, 6) or entrelace != 0:
        raise SystemExit(
            f"{caminho}: só 8 bits, RGB ou RGBA, sem entrelaçamento "
            f"(este tem bits={bits} cor={cor} entrelace={entrelace})")

    canais = 3 if cor == 2 else 4
    cru = zlib.decompress(bytes(idat))
    return largura, altura, canais, desfiltrar(cru, largura, altura, canais)


def desfiltrar(cru: bytes, largura: int, altura: int, canais: int) -> bytearray:
    """Desfaz os cinco filtros por linha que o PNG usa para comprimir melhor."""
    passo = largura * canais
    saida = bytearray(altura * passo)
    pos = 0
    for y in range(altura):
        tipo = cru[pos]; pos += 1
        linha = bytearray(cru[pos:pos + passo]); pos += passo
        base = y * passo
        anterior = saida[base - passo:base] if y else bytearray(passo)

        if tipo == 1:      # Sub
            for i in range(canais, passo):
                linha[i] = (linha[i] + linha[i - canais]) & 0xFF
        elif tipo == 2:    # Up
            for i in range(passo):
                linha[i] = (linha[i] + anterior[i]) & 0xFF
        elif tipo == 3:    # Average
            for i in range(passo):
                esq = linha[i - canais] if i >= canais else 0
                linha[i] = (linha[i] + ((esq + anterior[i]) >> 1)) & 0xFF
        elif tipo == 4:    # Paeth
            for i in range(passo):
                a = linha[i - canais] if i >= canais else 0
                b = anterior[i]
                c = anterior[i - canais] if i >= canais else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                linha[i] = (linha[i] + pr) & 0xFF
        elif tipo != 0:
            raise SystemExit(f"filtro PNG desconhecido: {tipo}")

        saida[base:base + passo] = linha
    return saida


def reamostrar(pixels, largura, altura, canais, nova_largura):
    """Média de área. Para reduzir, é o que não serrilha a borda da letra —
    pegar o pixel mais próximo deixaria o wordmark picotado."""
    nova_altura = max(1, round(altura * nova_largura / largura))
    passo, novo_passo = largura * canais, nova_largura * canais
    saida = bytearray(nova_altura * novo_passo)

    for ny in range(nova_altura):
        y0, y1 = ny * altura // nova_altura, max(ny * altura // nova_altura + 1,
                                                 (ny + 1) * altura // nova_altura)
        for nx in range(nova_largura):
            x0, x1 = nx * largura // nova_largura, max(nx * largura // nova_largura + 1,
                                                       (nx + 1) * largura // nova_largura)
            somas = [0] * canais
            n = 0
            for y in range(y0, y1):
                linha = y * passo
                for x in range(x0, x1):
                    p = linha + x * canais
                    for ch in range(canais):
                        somas[ch] += pixels[p + ch]
                    n += 1
            destino = ny * novo_passo + nx * canais
            for ch in range(canais):
                saida[destino + ch] = somas[ch] // n
    return saida, nova_largura, nova_altura


def gravar_png(caminho: Path, pixels, largura, altura, canais):
    passo = largura * canais
    corpo = bytearray()
    for y in range(altura):
        corpo.append(0)                       # filtro None
        corpo += pixels[y * passo:(y + 1) * passo]

    def bloco(tipo, dados):
        return (struct.pack(">I", len(dados)) + tipo + dados
                + struct.pack(">I", zlib.crc32(tipo + dados) & 0xFFFFFFFF))

    cor = 2 if canais == 3 else 6
    caminho.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + bloco(b"IHDR", struct.pack(">IIBBBBB", largura, altura, 8, cor, 0, 0, 0))
        + bloco(b"IDAT", zlib.compress(bytes(corpo), 9))
        + bloco(b"IEND", b"")
    )


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    origem, destino, alvo = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])

    largura, altura, canais, pixels = ler_png(origem)
    novos, nl, na = reamostrar(pixels, largura, altura, canais, alvo)
    gravar_png(destino, novos, nl, na, canais)

    antes, depois = origem.stat().st_size, destino.stat().st_size
    print(f"{origem.name} {largura}×{altura} ({antes // 1024} KB)"
          f"  →  {destino.name} {nl}×{na} ({depois // 1024} KB)"
          f"   −{100 - depois * 100 // antes}%")
