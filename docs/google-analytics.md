# Google Analytics do site institucional

Tag informada pela clínica: **G-J1MTJLNVRS**, incluída uma vez no cabeçalho comum
das páginas geradas. O código de inicialização e o endereço do carregador estão
em `analytics.py`. O portal de assinaturas tem outro build e não recebe a tag.

O Nginx permite o carregador `gtag/js`, a inicialização pelo seu hash SHA-256 e
as conexões de medição. Scripts locais arbitrários, eventos inline e `eval`
continuam bloqueados. A configuração segue a
[documentação de CSP do Google](https://developers.google.com/tag-platform/security/guides/csp#google_analytics).
Alterações na inicialização exigem atualizar o hash de `infra/nginx.conf`; o
teste de segurança detecta divergências.

## Publicação

O CI gera o pacote do branch `publicado` após as verificações. O atualizador
de conteúdo da VPS instala somente arquivos estáticos: **não troca a
configuração do Nginx**. Para ativar esta primeira integração, o administrador
deve aplicar também `infra/nginx.conf` à configuração montada no contêiner,
conferir `nginx -t` e recarregar o Nginx. Preservar uma cópia da configuração
anterior para reversão. Publicar apenas o HTML deixa a tag bloqueada pela CSP
antiga (`script-src 'none'`).

Depois, conferir no domínio público o script com o ID informado e o cabeçalho
`Content-Security-Policy`, além de validar a coleta no Google Analytics/Tag
Assistant. O acesso aos relatórios depende da conta Google da clínica.

## Verificação

O verificador exige exatamente uma inicialização e um carregador da tag por
página e continua rejeitando outros scripts. A suíte de navegador intercepta
o Google Analytics para não enviar as visitas de teste à propriedade real.
O teste sobre Nginx confere o hash, a execução da inicialização, o carregamento
simulado, a conexão de coleta simulada e o bloqueio dos scripts não autorizados.

```text
python ferramentas/baixar-fontes.py
python construir.py --limpar
python verificar.py --autoteste
python verificar.py --publicar
python seo.py
python -m unittest discover -s tests -v
```

Os testes HTTP e de navegador continuam no CI existente, usando Nginx real.
