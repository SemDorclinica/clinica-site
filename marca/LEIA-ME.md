# Arte original da marca

Os arquivos daqui **não são publicados** — são a fonte de onde saem os do site.

`logo-cor-original.png` (1400×435) é a marca oficial, a mesma que o sistema
imprime no cabeçalho dos PDFs que o paciente leva
(`src/Clinica.Application/Recursos/Marca/`).

O site serve uma redução dele, gerada por:

```bash
python3 estatico/img/reduzir-png.py marca/logo-cor-original.png estatico/img/logo.png 420
```

⚠️ **A pendência é vetorizar.** Um SVG pesaria ~4 KB no lugar de 28, seria
nítido em qualquer tela e dispensaria este passo. Ver `docs/pendencias.md` §7.
