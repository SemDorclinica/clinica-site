# DNS e blindagem do domínio

Dois domínios, **um** com conteúdo. Mais o que impede alguém de forjar o nome
da clínica — que é a parte que quase ninguém faz e que protege o paciente, não
o site.

---

## 1. Antes de tocar em qualquer coisa

O site atual está no ar. **Trocar o DNS antes de o novo estar pronto derruba o
que existe.** Levantar primeiro:

```bash
dig NS   clinicasemdormacae.com.br +short     # onde o DNS é gerenciado hoje
dig A    clinicasemdormacae.com.br +short     # para onde aponta (Framer?)
dig TXT  clinicasemdormacae.com.br +short     # verificações já existentes
dig NS   clinicacdm.com.br +short
```

Guardar a saída. Se houver TXT de verificação (Search Console, Google Business,
e-mail), **eles têm de ser recriados na zona nova** — perder um deles desverifica
a propriedade e o Business Profile.

**Ordem segura:** montar a zona no Cloudflare com os registros atuais
replicados → conferir → só então trocar os nameservers no Registro.br → baixar
o TTL antes, subir depois.

---

## 2. Os dois domínios

| Domínio | Papel |
|---|---|
| `clinicasemdormacae.com.br` | **Canônico.** Todo o conteúdo |
| `www.clinicasemdormacae.com.br` | 301 → apex |
| `clinicacdm.com.br` | 301 → apex do canônico, preservando o caminho |
| `www.clinicacdm.com.br` | 301 → apex do canônico |

Os três redirecionamentos são **Redirect Rules no Cloudflare**, não chegam à
VPS: funcionam mesmo com o servidor fora do ar, e não gastam recurso.

```
Se hostname eq "clinicacdm.com.br" or hostname eq "www.clinicacdm.com.br"
   or hostname eq "www.clinicasemdormacae.com.br"
Então → Dynamic redirect
   concat("https://clinicasemdormacae.com.br", http.request.uri.path)
   Status 301 · Preserve query string: sim
```

⚠️ **301, não 302.** O 302 é temporário e o buscador não transfere sinal por
ele — o domínio secundário continuaria competindo com o principal.

⚠️ **Nunca servir o mesmo conteúdo nos dois.** Dois endereços respondendo 200
com a mesma página é duplicidade: o Google escolhe um sem consultar ninguém, e
pode escolher o errado.

---

## 3. Registros

```
; Site — via Cloudflare Tunnel (o próprio túnel cria o CNAME)
clinicasemdormacae.com.br.        CNAME  <id-do-tunel>.cfargotunnel.com.   ; proxy ON
www.clinicasemdormacae.com.br.    CNAME  clinicasemdormacae.com.br.        ; proxy ON

; Segundo domínio — só existe para redirecionar; aponta para qualquer coisa
; proxiada, porque a Redirect Rule responde antes de chegar na origem.
clinicacdm.com.br.                CNAME  clinicasemdormacae.com.br.        ; proxy ON
www.clinicacdm.com.br.            CNAME  clinicasemdormacae.com.br.        ; proxy ON
```

⚠️ **Proxy LIGADO (nuvem laranja) em tudo.** Com ele desligado, o IP real da
VPS — a máquina que guarda o banco — fica público em qualquer consulta de DNS.

---

## 4. CAA — quem pode emitir certificado

Sem CAA, qualquer autoridade certificadora do mundo pode emitir um certificado
válido para o domínio da clínica. Com CAA, só as listadas.

```
clinicasemdormacae.com.br.  CAA  0 issue "pki.goog"
clinicasemdormacae.com.br.  CAA  0 issue "letsencrypt.org"
clinicasemdormacae.com.br.  CAA  0 issuewild ";"
clinicasemdormacae.com.br.  CAA  0 iodef "mailto:SEGURANCA@DOMINIO"
```

`pki.goog` é a autoridade que o Cloudflare usa hoje nos certificados
gerenciados; conferir antes de publicar, porque um CAA errado impede a
renovação e o site sai do ar quando o certificado vencer. `issuewild ";"`
proíbe curinga, que não usamos. O mesmo conjunto no segundo domínio.

---

## 5. E-mail — a parte que protege o paciente

Golpe em nome de clínica é comum: mensagem pedindo confirmação de consulta,
pagamento ou dado pessoal, vinda de um endereço que *parece* ser do domínio.
Sem os três registros abaixo, **qualquer pessoa no mundo consegue enviar
e-mail como se fosse a clínica**, e o servidor do paciente aceita.

### Se o domínio ENVIA e-mail

```
; SPF — só estes servidores podem enviar. `-all` REJEITA o resto.
clinicasemdormacae.com.br.  TXT  "v=spf1 include:<provedor> -all"

; DKIM — a chave vem do provedor de e-mail
<seletor>._domainkey.clinicasemdormacae.com.br.  TXT  "v=DKIM1; k=rsa; p=<chave>"

; DMARC — o que fazer com quem falhar nos dois acima
_dmarc.clinicasemdormacae.com.br.  TXT  "v=DMARC1; p=reject; adkim=s; aspf=s; pct=100; rua=mailto:RELATORIOS@DOMINIO"
```

⚠️ **Subir direto em `p=reject` derruba e-mail legítimo** se algum sistema que
envia em nome da clínica ficou de fora do SPF. O caminho é: publicar com
`p=none` e `rua`, **ler os relatórios por duas semanas**, confirmar que só os
servidores esperados aparecem, e só então virar para `reject`.

### Se o domínio NÃO envia e-mail

Ainda mais restritivo, e vale para o segundo domínio:

```
clinicacdm.com.br.         TXT  "v=spf1 -all"
_dmarc.clinicacdm.com.br.  TXT  "v=DMARC1; p=reject; rua=mailto:RELATORIOS@DOMINIO"
clinicacdm.com.br.         MX   0 "."
```

### MTA-STS (obriga TLS na entrega)

```
_mta-sts.clinicasemdormacae.com.br.  TXT  "v=STSv1; id=20260911000000"
_smtp._tls.clinicasemdormacae.com.br. TXT "v=TLSRPTv1; rua=mailto:RELATORIOS@DOMINIO"
```
mais o arquivo `https://mta-sts.clinicasemdormacae.com.br/.well-known/mta-sts.txt`.

---

## 6. DNSSEC

No Cloudflare: **DNS → Settings → DNSSEC → Enable**. Ele gera o registro DS,
que precisa ser cadastrado **no Registro.br**, no painel do domínio.

Sem DNSSEC, uma resposta de DNS forjada consegue apontar o domínio da clínica
para outro servidor, e o visitante não tem como perceber.

⚠️ Ativar no Cloudflare e **não** cadastrar o DS no Registro.br não protege
nada — é a metade que fica de fora.

---

## 7. HSTS preload

Só depois de tudo funcionando em HTTPS por algumas semanas:

1. O cabeçalho já sai do nginx com `max-age=63072000; includeSubDomains; preload`
2. Submeter em <https://hstspreload.org>

⚠️ **É difícil de desfazer.** Entrar na lista significa que o navegador nunca
tentará HTTP naquele domínio **nem em subdomínio nenhum** — inclusive um
subdomínio interno futuro que ainda não tenha certificado. Sair da lista leva
meses. Fazer por último, com o mapa de subdomínios fechado.

---

## 8. Conferência

```bash
dig clinicasemdormacae.com.br CAA +short
dig _dmarc.clinicasemdormacae.com.br TXT +short
dig clinicasemdormacae.com.br DS +short           # DNSSEC ativo no registro
curl -sI https://clinicacdm.com.br/convenios/ | head -3   # tem de ser 301 preservando o caminho
```

Mais, no navegador: <https://securityheaders.com>, <https://www.ssllabs.com/ssltest/>,
<https://dnsviz.net>, <https://mxtoolbox.com/dmarc.aspx>.

**Monitorar:** expiração do domínio no Registro.br e do certificado. Domínio de
clínica que vence no fim de semana é o site fora do ar e o e-mail parando junto.
