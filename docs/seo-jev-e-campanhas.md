# SEO local com Jev e preparação de anúncios

## Escopo confirmado em 21/09/2026

A clínica oferece psiquiatria, geriatria, endocrinologia e ginecologia, além dos serviços já publicados. A divulgação desejada inclui Macaé e cidades próximas. Existe uma única unidade em Imbetiba; os nomes Clínica SemDor, Clínica da Dor Macaé e CDM Macaé identificam essa unidade.

## Uso seguro do Jev

O Jev classifica qual página corresponde a uma busca e avalia se o texto aborda a intenção da busca. Não gera os textos, não mede posições no Google e não prevê tráfego ou vendas. As probabilidades servem para revisão editorial, não representam uma nota de SEO. A existência de páginas é conferida pelo código.

A ferramenta envia somente trechos das páginas institucionais permitidas explicitamente no código e buscas públicas predefinidas. Não lê prontuários, portal autenticado, listas de pacientes ou arquivos arbitrários. Não altera páginas ou campanhas automaticamente.

Chave local no Windows: `%LOCALAPPDATA%\Clinica\segredos\typesafe.env`, com `TYPESAFE_API_KEY=` preenchida pelo responsável. O arquivo deve permanecer fora dos repositórios, com acesso restrito ao usuário e SYSTEM. A variável de ambiente homônima também é aceita. Nunca incluir a chave no frontend, Git, capturas de tela ou relatórios.

Na raiz do repositório:

```powershell
python -X utf8 construir.py
# Prévia pública: não usa a API nem exige chave.
python -X utf8 ferramentas/seo_jev.py
# Uma chamada real, cobrável; sem repetição automática.
python -X utf8 ferramentas/seo_jev.py --executar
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

As quatro novas páginas foram selecionadas com confiança declarada de 1,0 pelo modelo nessa amostra. Isso não prova eficácia em buscas reais. Não foram coletados dados novos de posição, impressão, cliques, volume ou concorrentes. O conteúdo deve ser revisado por pessoas; nenhuma aprovação médica foi criada pelo modelo.

## Páginas de destino

| Intenção | URL canônica |
| --- | --- |
| Acupuntura em Macaé | https://clinicasemdormacae.com.br/acupuntura-medica/ |
| Clínica da dor / tratamento de dor crônica | https://clinicasemdormacae.com.br/clinica-da-dor/ |
| Psiquiatria | https://clinicasemdormacae.com.br/psiquiatria/ |
| Geriatria | https://clinicasemdormacae.com.br/geriatria/ |
| Endocrinologia | https://clinicasemdormacae.com.br/endocrinologia/ |
| Ginecologia | https://clinicasemdormacae.com.br/ginecologia/ |
| Marca Clínica SemDor / CDM Macaé | https://clinicasemdormacae.com.br/ |

As novas URLs só podem ser usadas em anúncios após publicação e verificação HTTP. Evitar páginas repetidas por cidade e grafias incorretas inseridas artificialmente no texto. O teste com erros de digitação verifica a compreensão da busca, não recomenda reproduzi-los na página.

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
