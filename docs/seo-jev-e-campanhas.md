# SEO local com Jev e preparação de anúncios

## Escopo confirmado em 21/09/2026

A clínica oferece psiquiatria, geriatria, endocrinologia e ginecologia, além dos serviços já publicados. A divulgação desejada inclui Macaé e cidades próximas. Existe uma única unidade em Imbetiba; os nomes Clínica SemDor, Clínica da Dor Macaé e CDM Macaé identificam essa unidade.

## Uso seguro do Jev

O Jev classifica qual página corresponde a uma busca e avalia se o texto aborda a intenção da busca. Não gera os textos, não mede posições no Google e não prevê tráfego ou vendas. As probabilidades servem para revisão editorial, não representam uma nota de SEO. A existência de páginas é conferida pelo código.

A ferramenta envia somente trechos das páginas institucionais permitidas explicitamente no código e buscas públicas predefinidas. O modo profundo usa o texto principal completo dessas páginas e seus metadados. Não lê prontuários, portal autenticado, listas de pacientes ou arquivos arbitrários. Não altera páginas ou campanhas automaticamente.

Chave local no Windows: `%LOCALAPPDATA%\Clinica\segredos\typesafe.env`, com `TYPESAFE_API_KEY=` preenchida pelo responsável. O arquivo deve permanecer fora dos repositórios, com acesso restrito ao usuário e SYSTEM. A variável de ambiente homônima também é aceita. Nunca incluir a chave no frontend, Git, capturas de tela ou relatórios.

Na raiz do repositório:

```powershell
python -X utf8 construir.py
# Prévia pública: não usa a API nem exige chave.
python -X utf8 ferramentas/seo_jev.py
# Uma chamada real, cobrável; sem repetição automática.
python -X utf8 ferramentas/seo_jev.py --executar
# Diagnóstico profundo: escopo, identidade, localização, descrições, decisões,
# intenção de busca e sobreposição editorial. Sem a flag, só prepara o pedido.
python -X utf8 ferramentas/seo_jev_profundo.py --executar
```

Modelo fixado: `jev-1.13.0`. Endpoint oficial: `https://api.typesafe.ai/v1/systemone`. Antes de atualizar o contrato/modelo, consultar a documentação atual da TypeSafe. Os relatórios ficam em `artifacts/seo-jev/`, ignorados pelo Git; contêm somente campos permitidos e validados. O site funciona sem a API, sem chave e sem JavaScript para exibir esse conteúdo.

## Resultado observado, não previsão

Duas chamadas reais foram concluídas em 21/09/2026, com 11 buscas em cada. A primeira usou 9.639 tokens de entrada e 1.063 de saída; a segunda, 13.933 e 1.506. Esses valores não substituem a cobrança informada pelo fornecedor.

| Busca/tema | Antes | Após inclusão das páginas locais |
| --- | --- | --- |
| Acupuntura, incluindo erro de digitação | Acupuntura médica | Acupuntura médica |
| Dor crônica / clínica da dor Macaé | Clínica da dor | Clínica da dor |
| CDM Macaé | Início | Início |
| Psiquiatria, incluindo erro de digitação | Especialidades | Psiquiatria |
| Geriatria | Especialidades | Geriatria |
| Endocrinologia | Especialidades | Endocrinologia |
| Ginecologia | Especialidades | Ginecologia |
| Clínica da dor perto de mim | Contato; escolha incerta | Clínica da dor; escolha ainda incerta |

As quatro novas páginas foram selecionadas com confiança declarada de 1,0 pelo modelo nessa amostra. Isso não prova eficácia em buscas reais. Nessas duas chamadas iniciais não havia dados novos do Search Console. A consulta posterior ao painel está descrita abaixo; nenhuma aprovação médica foi criada pelo modelo.

## Páginas de destino

| Intenção | URL canônica |
| --- | --- |
| Acupuntura em Macaé | https://clinicasemdormacae.com.br/acupuntura-medica/ |
| Clínica da dor / tratamento de dor crônica | https://clinicasemdormacae.com.br/clinica-da-dor/ |
| Fibromialgia | https://clinicasemdormacae.com.br/fibromialgia/ |
| Psiquiatria | https://clinicasemdormacae.com.br/psiquiatria/ |
| Geriatria | https://clinicasemdormacae.com.br/geriatria/ |
| Endocrinologia | https://clinicasemdormacae.com.br/endocrinologia/ |
| Ginecologia | https://clinicasemdormacae.com.br/ginecologia/ |
| Marca Clínica SemDor / CDM Macaé | https://clinicasemdormacae.com.br/ |

As novas URLs só podem ser usadas em anúncios após publicação e verificação HTTP. Evitar páginas repetidas por cidade e grafias incorretas inseridas artificialmente no texto. O teste com erros de digitação verifica a compreensão da busca, não recomenda reproduzi-los na página.

## Aprofundamento com Jev em 21/09/2026

Foram feitas mais duas chamadas reais, com 54 e 61 julgamentos independentes. Usos: 23.219/2.856 e 27.055/3.203 tokens de entrada/saída. A segunda chamada inclui a nova página de fibromialgia; as perguntas sobre as páginas anteriores mantêm o mesmo significado. O estado completo mudou, portanto diferenças de probabilidade não são um experimento causal nem prova de melhoria de ranking.

Pergunta sobre escopo: “A página explica o que esta área avalia, com exemplos específicos que ajudam a decidir qual consulta procurar, além de só documentos e agendamento?”

| Página | Probabilidade de “sim”, antes | Depois |
| --- | --- | --- |
| Clínica da dor | 0,96 | 0,96 |
| Acupuntura | 0,22 | 0,79 |
| Psiquiatria | 0,33 | 0,91 |
| Geriatria | 0,69 | 0,84 |
| Endocrinologia | 0,19 | 0,93 |
| Ginecologia | 0,10 | 0,82 |
| Fibromialgia | Página ainda inexistente | 0,82 |

São probabilidades de uma resposta editorial específica, não “notas SEO”. O diagnóstico indicou lacunas de explicação e dados de equipe. Acrescentamos conteúdo educativo com fontes oficiais, referências visíveis, dúvidas práticas e links pertinentes. O solicitante confirmou que os dados públicos dos profissionais das quatro novas especialidades ainda não estão disponíveis; nenhum nome, CRM, RQE ou autoria foi inventado. O registro histórico de aprovações médicas não foi alterado.

O Jev selecionou `/fibromialgia/` para “tratamento fibromialgia Macaé” na segunda chamada; antes escolhia `/clinica-da-dor/`. A probabilidade de sobreposição editorial redundante entre essas duas páginas foi 0,15. Isso é somente leitura do conteúdo: não mede canibalização real no buscador. A pergunta de prioridade editorial apresentou baixa confiança em algumas páginas; não foi usada como ordem automática de publicação.

Melhorias verificáveis em código: links diretos da página inicial às quatro especialidades e fibromialgia (um clique), breadcrumb de fibromialgia sob clínica da dor, mapa HTML/XML atualizado, descrições alinhadas ao escopo e autorização apenas de links bibliográficos, sem carregar recursos desses domínios. Fibromialgia é uma condição abordada pela clínica, não foi adicionada como especialidade médica.

### Auditoria do site publicado

Em 21/09/2026, as 15 URLs do sitemap publicado responderam HTTP 200, com canonical correspondente e sem bloqueio `noindex`. A página inicial, robots.txt e sitemap.xml também retornaram 200. HTTP e o host `www` redirecionam por 301 para HTTPS no domínio principal; são redirecionamentos intencionais.

As páginas novas ainda não estavam publicadas: `/psiquiatria/` respondeu 404. A versão local ampliada contém 20 URLs indexáveis e a página 404. O sitemap público não será considerado atualizado até uma publicação efetiva. Não havia sessão autenticada do Search Console no navegador conectado; este diagnóstico não contém dados novos de impressões, cliques, posições, indexação por URL ou Core Web Vitals de campo.

### Fontes do conteúdo acrescentado

- [NCCIH: acupuntura, eficácia e segurança](https://www.nccih.nih.gov/health/acupuncture-effectiveness-and-safety).
- [NIAMS: fibromialgia](https://www.niams.nih.gov/health-topics/fibromyalgia) e [diagnóstico e tratamento](https://www.niams.nih.gov/health-topics/fibromyalgia/diagnosis-treatment-and-steps-to-take).
- [NIMH: saúde mental e procura de ajuda](https://www.nimh.nih.gov/health/topics/caring-for-your-mental-health).
- [SBEM: o endocrinologista](https://www.endocrino.org.br/2021/08/11/10-coisas-que-voce-precisa-saber-sobre-o-endocrinologista-2/).
- [Ministério da Saúde: saúde da mulher](https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/s/saude-da-mulher).
- [SBGG: guia sobre envelhecimento, definição de geriatria](https://sbgg.org.br/wp-content/uploads/2023/11/1700223168_Guia_para_jornalistas_na_cobertura_do_envelhecimento.pdf).

Próximas ações externas: publicar e verificar as novas URLs; inspecioná-las no Search Console; completar os dados públicos dos profissionais quando disponíveis; conferir o Perfil da Empresa e o link do Instagram com o responsável. Não tratar essas etapas como concluídas pelos testes locais.

## Revisão editorial aprofundada antes da publicação

Em 21/09/2026, uma rodada adicional comparou as sete páginas de atendimento individualmente: 14 propostas de conteúdo, 21 alternativas de títulos (incluindo os atuais), 14 descrições (incluindo as atuais), clareza do contato e lacunas de intenção. Foram **84 julgamentos em sete chamadas**, mais **dois julgamentos de apoio às fontes após a revisão humana dos textos escolhidos**. Total desta rodada: 31.478 tokens de entrada e 2.523 de saída, em oito chamadas sem repetição automática. Não são previsões de posição ou cliques.

### O que foi aplicado e por quê

| Área | Decisão editorial revisada |
| --- | --- |
| Sete páginas de atendimento | Contato pelo WhatsApp e endereço junto à apresentação, além do botão global do cabeçalho. Facilita o próximo passo para quem já decidiu consultar; não é tratado como fator comprovado de ranking. |
| Psiquiatria | Substituir a explicação vaga de que psiquiatria e psicologia são diferentes por uma distinção concreta e breve, com referência à APA. A primeira avaliação do modelo sobre apoio factual foi incerta; a fonte foi conferida diretamente antes da redação final. |
| Geriatria | Título explicita consulta; resposta sobre cuidado preventivo explica que não é preciso esperar adoecer. Conferência direta do guia da SBGG, verbete Geriatria, página impressa 15. |
| Acupuntura | Descrição passa a mencionar eletroacupuntura, já explicada no conteúdo. Título preservado. Não duplicar explicações de dor lombar e técnica em novas seções. |
| Endocrinologia | Descrição explicita diabetes e tireoide, já presentes no texto com fonte da SBEM. Sem campanha de emagrecimento ou promessa de tratamento específico. |
| Ginecologia | Descrição distingue consulta e informa localização. Não anunciar coleta de preventivo: esse serviço não foi confirmado. |
| Dor e fibromialgia | Manter páginas complementares e links existentes; descartar novas seções que repetiriam avaliação, sintomas e acompanhamento. |

Foram aproveitados dois aprofundamentos das 14 propostas de conteúdo. Os demais não justificaram ampliar as páginas. As preferências de títulos e descrições tiveram confiança variável; a decisão final considerou fidelidade, clareza e utilidade, sem tentar maximizar uma pontuação do modelo. Dados dos profissionais das novas especialidades continuam pendentes; não atribuir atendimento, especialidade ou revisão clínica ao diretor técnico sem confirmação.

A referência nova é [What is Psychiatry?, da American Psychiatric Association](https://www.psychiatry.org/patients-families/what-is-psychiatry). Utiliza-se apenas a distinção geral entre áreas, sem transportar regras de formação dos Estados Unidos para o Brasil. Títulos e descrições seguem as orientações do Google sobre [títulos descritivos](https://developers.google.com/search/docs/appearance/title-link) e [resumos específicos por página](https://developers.google.com/search/docs/appearance/snippet).

### Search Console e limites da evidência

O painel autenticado foi consultado em 21/09/2026. As consultas observadas reforçam a pertinência de acupuntura e ginecologia, mas a amostra é pequena. Métricas e capturas permanecem em relatório local, fora do Git. O modelo recebeu somente textos institucionais e termos de busca agregados; não recebeu credenciais, identificação da conta nem dados de pacientes.

A análise anterior das consultas pelo Jev também produziu associações equivocadas: associou “rede sem dor” à marca da clínica e indicou acupuntura para “safety”. Ambas foram rejeitadas na revisão humana e não orientaram alterações no site.

O sitemap publicado respondeu HTTP 200 com 15 URLs. O painel ainda exibia falha HTTP 530 na leitura de 17/09; o reenvio de 21/09 foi recebido, mas uma nova leitura bem-sucedida ainda não estava confirmada. A versão desta PR contém 20 URLs indexáveis. Não confundir o sitemap gerado localmente com o que já está publicado. O `noindex` do portal e o redirecionamento HTTP para HTTPS são intencionais.

Relatórios locais desta rodada: `artifacts/seo-jev-editorial/20260921-165340/`. Pedidos e respostas sanitizadas ficam separados, para revisão; não há aplicação automática das escolhas do modelo. O diagnóstico do Search Console fica em `artifacts/diagnostico-search-console-20260921.md`.

## Após publicação

1. Verificar HTTP 200, canonical, indexabilidade e sitemap das novas páginas no domínio público.
2. Inspecionar as novas URLs e reenviar o sitemap no Search Console. Solicitar indexação quando disponível; a solicitação não garante prazo ou inclusão.
3. Conferir no Perfil da Empresa endereço, telefone, site, horários, serviços e categorias correspondentes à atividade real. Não criar unidades inexistentes nem inserir palavras-chave artificiais no nome comercial.
4. Acompanhar por página e consulta impressões, cliques e CTR, comparando períodos equivalentes. Separar resultados orgânicos dos anúncios.

Referências: [ranking local do Google](https://support.google.com/business/answer/7091?hl=pt-BR) e [funcionamento da Pesquisa](https://developers.google.com/search/docs/fundamentals/how-search-works). Relevância, distância e destaque influenciam a busca local; publicidade não compra posicionamento orgânico.

## Google Ads — rascunho, sem campanha ativada

Proposta: campanha de Pesquisa com grupos separados por serviço e marca, usando as páginas acima. Começar com correspondências de frase/exata e revisar os termos de pesquisa antes de ampliar. A prioridade e a distribuição dependem do orçamento aprovado; não há estimativa validada de CPC ou quantidade de agendamentos.

Localização: Macaé, com a opção de presença física ou habitual. Rio das Ostras, Carapebus e Quissamã são sugestões de municípios próximos para confirmação, não locais já ativados. A clínica continua apresentada como uma unidade em Macaé. [Opções de localização do Google Ads](https://support.google.com/google-ads/answer/1722038?hl=pt-BR).

### Exemplos de textos para revisão

| Grupo | Título | Descrição |
| --- | --- | --- |
| Acupuntura | Acupuntura em Macaé | Atendimento na Clínica SemDor, em Imbetiba. Consulte horários com a recepção. |
| Dor | Clínica da Dor em Macaé | Conheça o atendimento da Clínica SemDor. Agende uma avaliação com a recepção. |
| Psiquiatria | Psiquiatria em Macaé | Consulte a agenda de psiquiatria na Clínica SemDor. Atendimento em Imbetiba. |
| Geriatria | Geriatria em Macaé | Confira horários para consulta de geriatria. Fale com a recepção da Clínica SemDor. |
| Endocrinologia | Endocrinologia em Macaé | Agende sua consulta na Clínica SemDor. Confirme horários e cobertura com a recepção. |
| Ginecologia | Ginecologia em Macaé | Atendimento em ginecologia em Imbetiba. Consulte horários com a Clínica SemDor. |

Extensões sugeridas: localização, telefone, especialidades e como chegar. Revisar termos como curso, emprego e faculdade como possíveis negativas conforme os termos efetivamente recebidos. Não excluir automaticamente “convênio”, pois pode representar procura válida.

Mensuração: cliques no WhatsApp/telefone são contatos, não consultas confirmadas. Não transmitir dados clínicos, nomes de pacientes, diagnósticos ou textos livres para Analytics/Ads. Não criar listas de pacientes ou públicos de remarketing por condição de saúde. Observar [publicidade personalizada em saúde](https://support.google.com/adspolicy/answer/16701855?hl=pt-BR) e [política de saúde e medicamentos](https://support.google.com/adspolicy/answer/176031?hl=en).

Para ativar: confirmar conta Ads e cobrança, orçamento diário, municípios, prioridades e textos finais. Nenhum gasto foi autorizado ou campanha criada nesta implementação. O uso pago autorizado até aqui é a análise local com a API Jev.
