"""TLS loopback for CI browsers; forward the unmodified Nginx site and CSP.

WebKit upgrades even loopback HTTP subresources with upgrade-insecure-requests.
Production terminates TLS at Cloudflare. This disposable proxy fills that role
only in CI; it is not installed on the VPS.
"""
import argparse
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import socket
import ssl

parser = argparse.ArgumentParser()
parser.add_argument('--socket', required=True)
parser.add_argument('--certificate', required=True)
parser.add_argument('--key', required=True)
args = parser.parse_args()

class Origin(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(15)
        self.sock.connect(args.socket)

class Proxy(BaseHTTPRequestHandler):
    def setup(self):
        # TLS negotiation belongs to this connection's worker. A browser may
        # preconnect and leave another socket idle while requesting the CSS.
        self.request.do_handshake()
        super().setup()

    def do_GET(self):
        self.forward()

    def do_HEAD(self):
        self.forward()

    def forward(self):
        origin = Origin('localhost', timeout=15)
        try:
            headers = {k:v for k,v in self.headers.items() if k.lower() not in {'connection','proxy-connection'}}
            headers['Connection'] = 'close'
            origin.request(self.command, self.path, headers=headers)
            response = origin.getresponse()
            body = response.read()
            self.send_response_only(response.status, response.reason)
            for name, value in response.getheaders():
                if name.lower() not in {'connection','keep-alive','transfer-encoding','content-length'}:
                    self.send_header(name, value)
            length = response.getheader('Content-Length') if self.command == 'HEAD' else str(len(body))
            if length is not None:
                self.send_header('Content-Length', length)
            self.send_header('Connection', 'close')
            self.end_headers()
            if self.command != 'HEAD': self.wfile.write(body)
        finally:
            origin.close()

    def log_message(self, *_):
        pass

tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
tls.load_cert_chain(args.certificate, args.key)

class TLSServer(ThreadingHTTPServer):
    def get_request(self):
        connection, address = super().get_request()
        connection.settimeout(15)
        return tls.wrap_socket(connection, server_side=True, do_handshake_on_connect=False), address

server = TLSServer(('127.0.0.1', 8443), Proxy)
server.serve_forever()
