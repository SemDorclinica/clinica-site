import errno, os, socket
for address, port in (('127.0.0.1', 45433), ('127.0.0.1', 45432), ('177.153.66.251', 45432)):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as connection:
        connection.settimeout(3)
        try:
            connection.connect((address, port))
        except TimeoutError:
            pass  # cgroup packet filter drops denied packets
        except OSError as error:
            assert error.errno in (errno.EPERM, errno.EACCES), 'Network denial not proven'
        else:
            raise RuntimeError('Production TCP reachable; refusing to start')
with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
    connection.settimeout(5)
    connection.connect('/var/lib/clinica-site/socket/nginx.sock')
    connection.sendall(b'HEAD / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n')
    assert connection.recv(8192).startswith(b'HTTP/1.1 200')
for path in ('/var/backups/clinica', '/etc/postgresql/16', '/run/postgresql/.s.PGSQL.45432'):
    assert not os.access(path, os.R_OK), 'Protected path readable'
print('PROTECTION_TEST_OK: production TCP denied; private site socket responds')
