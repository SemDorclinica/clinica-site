# Biblioteca de treinamento do desktop

75 roteiros de telas distintas. Um mesmo identificador é reutilizado nos módulos
que realmente disponibilizam aquela tela. Não é uma cópia da interface: as imagens
vêm do host WPF real em `Clinica/tools/treinamento/captura`, com SQLite em memória.

## Primeira publicação

24 aulas com Bella concluídas e autorizadas para publicação. As narrações 25–75
aguardam saldo no DaVinci. O catálogo apresenta somente as aulas prontas.
O desktop baixa os arquivos da release pública `treinamento-desktop-20260928`
do repositório Clinica, sem login e sem depender da VPS. Manter o catálogo
incorporado em Clinica idêntico a este JSON.

## Reprodução da produção de mídia

1. Capturar as telas: executar o projeto de captura do repositório Clinica com
   argumentos `<diretório de saída> todas`. Copiar PNGs e `capturas.json` para
   `capturas/`. Esse host não inicia a aplicação de produção nem envia mensagens.
2. Instalar as dependências do `package.json`. Em ambiente Python instalar
   `av==18.1.0`, `numpy==2.5.3`, `faster-whisper==1.2.1`.
3. No DaVinci usar Bella, Portuguese, ElevenLabs TTS V3. Cada lote contém seis
   linhas de `roteiros.txt`, sem o identificador e substituindo `||` por espaço.
   Separar com “Fim desta aula. Próxima aula.” e terminar com “Fim desta aula.”.
   Guardar em `audio/batch01.mp3` até `batch13.mp3` (último lote tem três aulas).
   Não enviar dados de pacientes. Não substituir por outra voz sem nova escolha.
4. `python transcribe.py` produz tempos das palavras. `python prepare.py` exige
   um delimitador por aula, corta os delimitadores e alinha as legendas ao roteiro.
5. `npm run render` gera os quadros no Remotion e os codifica em H.264/AAC,
   1920×1080, 24 fps. Como as cenas são capturas estáticas, só os quadros que
   mudam são renderizados; todos os quadros e o áudio são preservados no MP4.
   `PYTHON` pode apontar ao interpretador; `FFMPEG` ao binário de outra plataforma.
6. `python verify.py` decodifica todos os quadros e o áudio, verifica duração,
   resolução, sinal de áudio e SHA-256. Revisar também o conteúdo e a sincronia.
7. `python catalog.py <caminho-do-repositorio-Clinica>` exporta o catálogo e copia
   vídeos com nome `<sha256>.mp4` para o acervo público. Manter versões
   anteriores porque clientes antigos possuem o catálogo de sua versão.
8. `python ferramentas/verificar-treinamento-desktop.py --completo` é obrigatório
   antes de declarar o conjunto completo. Para a primeira publicação parcial,
   executar sem essa opção. Publicar os MP4 como assets da release acima, com
   seus nomes SHA-256, antes do desktop e validar os URLs HTTPS sem credenciais.
   O catálogo local só deve referenciar arquivos publicados.

Os diretórios de áudio, capturas e quadros são ignorados no Git. O repositório
guarda os roteiros, gerador e os MP4 finais com dados exclusivamente fictícios.
