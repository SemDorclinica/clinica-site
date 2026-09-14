# SemDor — sistema visual do site

O site usa a marca existente com uma composição institucional própria. A abertura
em fundo claro identifica a clínica e reúne os canais de agendamento. Os serviços
formam um diretório, e a fotografia do médico aparece na seção de direção técnica.
As páginas internas usam cabeçalhos claros, tipografia sem serifa e índice lateral.
A fonte de implementação é `estatico/css/site.css`; todos os modelos a compartilham.

## Tokens

| Papel | Valor |
|---|---|
| Ação em grafite | `--acao: #343B37` |
| Ação em hover | `--acao-hover: #202622` |
| Texto principal | `--texto: #252824` |
| Texto de leitura | `--texto-2: #4A4D47` |
| Texto secundário | `--texto-3: #62655F` |
| Fundo de abertura | `--papel: #F8F7F3` |
| Fundo alternativo | `--fundo: #F6F5F1` |
| Contato e rodapé | `--superficie-suave: #F2F1EB` |
| Tipografia de leitura | IBM Plex Sans, 400/600 |
| H1 e destaques institucionais | IBM Plex Sans, 600 |
| H2, H3 e controles | IBM Plex Sans, 600 |
| Conteúdo | máximo 1240 px; leitura em 68 caracteres |
| Espaçamento lateral | 20–48 px, fluido |
| Ritmo entre seções | 48–80 px, fluido |
| Botão | altura mínima 48 px; raio 5 px |

As fontes ficam no próprio domínio, com licença OFL e hashes verificáveis. Não usar
fontes externas em produção. Cores claras são superfícies, não texto sobre branco.
O azul fica restrito à marca original e aos seus ícones. As superfícies, ações,
links e estados de interação usam a paleta neutra. Não reintroduzir a faixa
utilitária acima do cabeçalho nem grandes áreas azuis. Contato e rodapé usam o
mesmo fundo, separados por um fio discreto, conforme revisão solicitada em 14/09/2026.

## Componentes

- Cabeçalho: logo original, navegação visível e agendamento; permanece disponível
  durante a rolagem no desktop. No celular, o agendamento fica junto da marca e
  a navegação ocupa a linha seguinte. Sem JavaScript ou menu escondido.
- Abertura da home: marca, contexto de atendimento e painel funcional de recepção.
  O retrato fica na seção própria de direção técnica, com carregamento sob demanda.
- Aberturas internas: fundo claro, hierarquia de títulos e informações específicas.
  Retrato na página do médico com enquadramento por CSS; sem imagens fictícias.
- Botões: principal grafite; secundário contornado. Texto descreve o destino.
- Áreas: diretório com nome do atendimento, resumo e link, separado por fios.
- FAQ: `details/summary` nativos, operáveis com teclado.
- Localização: endereço textual e link fornecido pela clínica. Não desenhar pino
  presumido, mapa fictício nem alegar comodidades não confirmadas.
- Rodapé: fundo neutro claro, endereço e contatos. Nome completo do médico,
  razão social e registro PJ separados, com texto de 15 px e contraste de leitura.
- Migalhas: navegação visível nas páginas internas, acompanhando a hierarquia.
- Índice das páginas longas: navegação lateral no desktop e lista de links após
  a introdução no celular. Títulos e âncoras são derivados do conteúdo.
- Guia do paciente: quatro entradas para agenda, documentos, planos e localização.
- Links relacionados: próximos assuntos relevantes no final da página.
- Mapa HTML: agrupamento institucional, serviços, pacientes e informações do site.

O H1 da home identifica a marca. Nas demais páginas, identifica o assunto. O
mesmo componente deve manter estrutura, foco e espaçamento em todas as rotas.
Não usar blocos vazios, títulos genéricos nem textos sobre a implementação na
interface do paciente. Cada acréscimo precisa observar a política de SEO do README.

## Acessibilidade e ética

Preservar zoom, foco visível, link para pular conteúdo, alvos confortáveis, redução
de movimento e reflow em 320 px. Não usar sliders automáticos, contadores de vagas,
“atendendo agora” calculado por suposição, estrelas ou depoimentos inventados.

Não prometer cura, resultado, superioridade ou diagnóstico infalível. Não converter
formação acadêmica em especialidade. Pós-graduações permanecem no cadastro editorial
até conferir seu enquadramento e publicidade com o CRM; não foram apagadas da fonte.
A identificação e a apresentação de qualificações seguem o
[manual atual de publicidade médica do CFM](https://publicidademedica.cfm.org.br/manual/aplicacao-pratica/capitulo-2).

`dados/validacoes.json` registra o que o solicitante informou; não é assinatura médica.
Uma alteração do arquivo deixa de exibir a validação antiga. Nunca substituir data de
revisão pela data de cada build. A identificação do responsável continua visível.

## Conferência

### Movimento

Os efeitos ficam em CSS local e não dependem de JavaScript ou bibliotecas.
Tokens: `--tempo-curto` 160 ms, `--tempo-medio` 260 ms e `--tempo-entrada` 560 ms;
a entrada do retrato dura 700 ms. Movimento de entrada único de até 12 px,
aplicado a títulos e retrato, mantendo botões e links de entrada estáveis;
sem animações contínuas, parallax, flashes, zoom do retrato ou atraso de conteúdo.

Botões respondem com cor, sombra e deslocamento discreto; setas acompanham os
links; o traço da navegação e o indicador da FAQ mudam de estado suavemente.
O foco de teclado continua explícito. Efeitos de mouse ficam limitados a
dispositivos com ponteiro preciso. O paciente não precisa esperar uma animação
para ler o texto ou usar um controle.

`prefers-reduced-motion: reduce` desliga animações, transições e rolagem suave.
A impressão também desliga os movimentos. Não usar `opacity: 0` para esconder
títulos ou texto enquanto se espera rolagem: isso prejudica leitura, SEO e LCP.
Toda adição de efeitos deve preservar esses critérios e a política de SEO.

`ferramentas/acessibilidade.mjs`: axe em 390 e 1366 px, reflow adicional em 320 px,
imagens, requisições externas, foco, FAQ e navegação. Evidências em `artifacts/`.
Auditoria automática não substitui avaliação visual nem certifica conformidade integral.

`ferramentas/movimento-seguranca.mjs` confere entrada visível, interação, preferência
de movimento reduzido, impressão e bloqueio de tentativas controladas de script.
