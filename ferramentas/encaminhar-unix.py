"""TCP loopback -> socket Unix do Nginx, só no CI (no lugar do socat, que pedia `apt`).

Encaminha bytes sem interpretar nada: o que o teste vê em 127.0.0.1:8080 é exatamente o que o
Nginx responde no socket. Não é instalado na VPS.
"""
import argparse
import asyncio

parser = argparse.ArgumentParser()
parser.add_argument('--socket', required=True)
parser.add_argument('--porta', type=int, default=8080)
args = parser.parse_args()


async def copiar(origem, destino):
    try:
        while dados := await origem.read(65536):
            destino.write(dados)
            await destino.drain()
    except (ConnectionError, asyncio.IncompleteReadError):
        pass
    finally:
        destino.close()


async def atender(cliente_r, cliente_w):
    try:
        nginx_r, nginx_w = await asyncio.open_unix_connection(args.socket)
    except OSError:
        cliente_w.close()
        return
    await asyncio.gather(copiar(cliente_r, nginx_w), copiar(nginx_r, cliente_w))


async def principal():
    servidor = await asyncio.start_server(atender, '127.0.0.1', args.porta)
    async with servidor:
        await servidor.serve_forever()


asyncio.run(principal())
