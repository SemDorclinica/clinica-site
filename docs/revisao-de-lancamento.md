# Revisão de lançamento — 14/09/2026

## Resultado e limite da entrega

O projeto contém quinze páginas públicas e uma página 404, com identidade visual
compartilhada, navegação institucional e conteúdo específico para organizar o
atendimento. O solicitante autorizou publicar sem anunciar RQE ou especialidade
individual. Essa omissão foi aplicada sem inventar a qualificação; o estado exato
dos testes está nos checks do commit.

**Qualidade técnica** verifica o site e o ambiente de entrega. **Prontidão para
publicação** exige esse resultado e os dados obrigatórios completos. Nenhum dos
dois certifica aprovação do CFM, parecer jurídico, implantação na VPS ou indexação.

## Correções desta revisão

- Identificação: palavra “Médico” e CRM individual em uma linha compartilhada;
  RQE e especialidade individual omitidos por solicitação. Registro PJ da clínica em
  campo independente, com legibilidade maior no rodapé. O solicitante confirmou
  1206893-RJ como registro da pessoa jurídica; não houve alteração do CRM do médico.
- Credenciais: áreas de atendimento da clínica não são apresentadas como títulos
  individuais do diretor. Cursos de pós-graduação não viram especialidades.
- Acupuntura: descrição das sessões, resposta variável, limitações e riscos sem
  promessas. Referência educativa do NCCIH/NIH visível, sem alegar revisão clínica
  da página por essa instituição.
- BSV: preparo dependente das instruções individuais, com perguntas práticas
  sobre alimentação, líquidos, acompanhante, medicamentos e cuidados. Removidos
  horários genéricos de jejum e orientações de pele que poderiam divergir da prescrição.
- Convênios: cobertura, autorizações e reembolso dependem do plano. Nenhum texto
  promete aprovação automática ou cobertura de todos os serviços.
- Atendimento: instruções diretas para a primeira visita; informações de saúde
  ficam com a equipe assistencial. Contato de privacidade e política com linguagem
  mais clara, sem afirmar localização nacional de todo o tratamento de dados.
- Referências externas: links bibliográficos não autorizam imagens, fontes ou
  scripts de terceiros. Validação compara a origem completa, sem aceitar domínios
  parecidos por coincidência de prefixo.

## Critérios técnicos reproduzíveis

1. Build, verificador, auditoria de SEO e testes de regressão sem falhas.
2. Sitemap correspondente às páginas públicas, canonical, identidade e links
   coerentes; 404 fora do sitemap; nenhum bloqueio de indexação nas páginas públicas.
3. Navegador nas rotas do sitemap, axe em 390/1366 px e reflow em 320 px, sem imagens
   quebradas ou recursos externos. Fluxos de contato, guia, índice e FAQ com teclado.
4. Nginx real no CI: respostas HTTP, redirects, headers, atualização e reversão;
   container sem rede e sem alcance ao host ou à internet.
5. Identificação obrigatória completa antes de publicar o artefato já testado.

As verificações não medem todo uso com tecnologias assistivas, a experiência na
VPS real ou a resposta dos buscadores. Esses limites devem acompanhar a entrega.

## Conteúdo e aparência

A revisão prioriza informação útil, escrita natural e uma composição baseada na
marca da clínica. Não utiliza depoimentos, credenciais, resultados ou fotografias
de pacientes inventados. A origem das fotografias está em `marca/fotos/ORIGEM.md`.
Não há certificação de “ausência de IA” nem garantia sobre detectores. O trabalho
editorial deve ser avaliado por precisão, utilidade e apresentação, com revisão
dos responsáveis quando necessária; a data de build não representa aprovação.

## Publicação e descoberta

Seguir `seo-e-lancamento.md`, `pendencias.md` e `../infra/deploy-na-vps.md`.
O domínio atual ainda precisa ser substituído pela entrega, com verificação da
configuração real da VPS e dos redirects. Depois, validar a propriedade no Search
Console, enviar sitemap e conferir a ficha existente do Google Business Profile.
**Cada acréscimo deve cumprir a política de SEO do README**, incluindo conteúdo
útil, ligação contextual, identidade consistente e testes de indexabilidade.

## Fontes consultadas

- [CFM: identificação na publicidade médica](https://publicidademedica.cfm.org.br/manual/aplicacao-pratica/capitulo-2).
- [CREMERJ: busca específica de estabelecimentos de saúde](https://portal.cremerj.org.br/busca-por-estabelecimentos-de-saude/).
  A consulta pelo CNPJ exigiu CAPTCHA; não foi obtida comprovação independente.
- [NCCIH/NIH: acupuntura, eficácia e segurança](https://www.nccih.nih.gov/health/acupuncture-effectiveness-and-safety).
- [Google: conteúdo útil e confiável](https://developers.google.com/search/docs/fundamentals/creating-helpful-content).
- [Google: uso de IA generativa em conteúdo](https://developers.google.com/search/docs/fundamentals/using-gen-ai-content).
