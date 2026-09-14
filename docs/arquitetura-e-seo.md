# Arquitetura do site e intenção de busca

O site é organizado por necessidades do paciente. A home representa a marca;
as páginas de serviço explicam o atendimento; o guia reúne informações práticas.
Todos os caminhos mantêm a URL anterior quando já existia uma página equivalente.

| Página | Necessidade atendida | Contribuição de SEO |
|---|---|---|
| `/` | Encontrar a Clínica SemDor em Macaé | Nome no H1/title, WebSite, entidade local, acesso às áreas principais |
| `/a-clinica/` | Conhecer a clínica e a direção técnica | AboutPage ligada à mesma MedicalClinic; identidade e endereço visíveis |
| `/dr-gustavo-lacerda/` | Identificar o médico responsável | Person com CRM, URL e fotografia real, ligada ao estabelecimento |
| `/especialidades/` | Ver atendimentos disponíveis | Página de serviços com links para explicações específicas |
| `/clinica-da-dor/` | Entender a avaliação da dor | Conteúdo próprio, índice e links para tratamentos e primeira consulta |
| `/acupuntura-medica/` | Conhecer sessões e acompanhamento | Página específica com perguntas visíveis e relação com o cuidado da dor |
| `/bloqueio-simpatico-venoso/` | Entender indicação e preparo do BSV | Página de procedimento, informação educativa e orientação da equipe |
| `/para-pacientes/` | Organizar uma visita | Central de navegação para preparo, agenda, acesso e cobertura |
| `/atendimento/` | Agendar ou alterar um horário | Explica o fluxo real, os canais e a necessidade de confirmação |
| `/primeira-consulta/` | Saber o que levar | Responde uma dúvida prática com documentos e orientações |
| `/convenios/` | Conferir plano e condições | Lista confirmada, ressalvas de cobertura, ligação ao agendamento |
| `/contato/` | Encontrar endereço, telefone e mapa | ContactPage com os mesmos dados locais da home e do schema |
| `/acessibilidade/` | Solicitar apoio e usar o site | Informações verificáveis, caminhos de contato e acesso |
| `/politica-de-privacidade/` | Entender dados e canais de privacidade | Transparência e identificação do responsável |
| `/mapa-do-site/` | Encontrar todas as páginas | Mapa HTML legível, complementar ao XML, cobrado pelo verificador |

A 404 está fora dos sitemaps, responde HTTP 404 e contém `noindex, follow`.
Não é uma página de destino para indexação. Não há busca interna fictícia nem
SearchAction sem funcionalidade correspondente.

## Implementação

- Front matter: `rotulo` é o nome curto na navegação; `titulo` descreve a página
  no resultado de busca; `pai` estabelece a trilha. Não confundir os três.
- `GRUPOS` no gerador define os agrupamentos do mapa HTML. Uma página nova deve
  entrar no grupo correto e receber um link contextual em outra página.
- Os índices derivam de H2 reais. As âncoras são únicas, inclusive em títulos
  iguais. Breadcrumbs visíveis e estruturados usam a mesma lista.
- Cada página pública tem URL e ID próprios no schema, com referência ao WebSite
  e à clínica. O médico tem entidade Person, com URL para sua página profissional.
- FAQs são derivadas das respostas visíveis. Não implicam elegibilidade ou
  promessa de rich results. Identificação técnica não equivale a revisão do texto.
- `lastmod` não muda a cada build. Só usar uma data de alteração editorial real.
- O relatório `artifacts/auditoria-seo.json` permite revisar links, tamanho e
  distância da home. Um link apenas no rodapé ou no mapa não basta para a regra
  de referência contextual.

## Critério para expandir

Uma nova página precisa trazer uma resposta útil e própria, baseada no serviço
real e em fatos confirmados. Não abrir um blog vazio ou criar textos de saúde
em massa. Artigos médicos exigem escopo editorial, fontes adequadas e revisão
registrada. A melhoria de SEO deve ser descrita e verificada em cada PR.

## Referências

- [Google: nome do site](https://developers.google.com/search/docs/appearance/site-names)
- [Google: guia de SEO](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google: dados de estabelecimento local](https://developers.google.com/search/docs/appearance/structured-data/local-business)
