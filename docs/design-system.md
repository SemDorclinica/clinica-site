# SemDor — sistema visual do site

O site usa a marca existente e uma composição editorial: uma superfície por seção,
hierarquia tipográfica, separadores leves e fotografias reais. A fonte de implementação
é `estatico/css/site.css`; todos os modelos compartilham essa folha.

## Tokens

| Papel | Valor |
|---|---|
| Ação / marca | `--azul: #123A9E` |
| Ação em hover | `--azul-escuro: #0A2E86` |
| Azul institucional | `--navy: #152E50` |
| Texto principal | `--texto: #172B43` |
| Texto de leitura | `--texto-2: #3E4E60` |
| Texto secundário | `--texto-3: #596879` |
| Fundo de abertura | `--papel: #FAF9F6` |
| Fundo alternativo | `--fundo: #F5F7F8` |
| Tipografia de leitura | IBM Plex Sans, 400/600 |
| H1 e destaques institucionais | IBM Plex Serif, 600 |
| H2, H3 e controles | IBM Plex Sans, 600 |
| Conteúdo | máximo 1240 px; leitura em 68 caracteres |
| Espaçamento lateral | 20–48 px, fluido |
| Ritmo entre seções | 48–80 px, fluido |
| Botão | altura mínima 48 px; raio 5 px |

As fontes ficam no próprio domínio, com licença OFL e hashes verificáveis. Não usar
fontes externas em produção. Cores claras são superfícies, não texto sobre branco.

## Componentes

- Cabeçalho: logo original, navegação visível e agendamento. Em telas estreitas,
  navegação quebra linhas; não exige JavaScript nem menu escondido.
- Abertura: localização, título legível, contexto e ação. Retrato com enquadramento
  por CSS; nenhuma imagem gerada apresentada como médico ou instalação real.
- Botões: principal azul; secundário contornado. Texto descreve o destino.
- Áreas: linhas separadas por espaço e fio, sem repetição de cartões.
- FAQ: `details/summary` nativos, operáveis com teclado.
- Localização: endereço textual e link fornecido pela clínica. Não desenhar pino
  presumido, mapa fictício nem alegar comodidades não confirmadas.
- Rodapé: endereço, contato, identificação do médico e registro PJ da clínica
  em campos separados. Identificação com texto de 15 px e contraste de leitura.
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

`ferramentas/acessibilidade.mjs`: axe em 390 e 1366 px, reflow adicional em 320 px,
imagens, requisições externas, foco, FAQ e navegação. Evidências em `artifacts/`.
Auditoria automática não substitui avaliação visual nem certifica conformidade integral.
