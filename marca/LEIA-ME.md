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

---

## O manual de marca (11/09/2026)

A cliente enviou o **manual de marca** em PDF (`Apt_SemDor.pdf`, 16 páginas).
Ele não está versionado aqui — são 4,2 MB de mockups que o site não usa —, mas
é a referência, e três coisas dele importam:

1. **A grade de construção** (página 3) mostra a geometria do símbolo: duas
   formas em "D" que se sobrepõem, uma com a haste à direita e outra à
   esquerda. É o que torna a vetorização possível de fazer **certo**.
2. **A versão negativa** (branca sobre azul) existe e o site ainda não a usa.
   Vai fazer falta no dia em que a marca aparecer sobre fundo escuro.
3. **O símbolo isolado** confirmou que `simbolo-cor-original.png` é a marca de
   verdade — e foi assim que se descobriu que o favicon do site era uma GOTA
   inventada por quem escreveu o site, e não o símbolo da clínica.

⚠️ **O SVG deve ser PEDIDO a quem fez o manual, não traçado por nós.** Todo
manual de marca nasce de um arquivo vetorial (AI, EPS ou SVG); traçar por cima
do raster dá uma cópia "quase certa", e quase certo numa marca é exatamente o
que o dono dela percebe de imediato. É um pedido de uma linha à agência que
assinou o manual, e resolve melhor do que qualquer trabalho nosso aqui.

## Os ícones do site

```bash
python3 estatico/img/gerar-icones.py      # 32 e 180, do símbolo real
```
