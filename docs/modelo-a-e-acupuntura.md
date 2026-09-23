# Modelo A e rota de acupuntura

## Escopo aprovado

O solicitante escolheu o Modelo A para o site público e os portais do paciente e do profissional: branco, azuis da marca e texto escuro. Vermelho e âmbar continuam disponíveis para erros e alertas clínicos. Tokens do aplicativo Windows não foram alterados.

A paleta comum fica em `estatico/css/marca.css` e é copiada para `portal/marca/cores.css` pelo empacotamento. O Jev revisou as descrições das propostas e favoreceu o Modelo A; esse julgamento não substitui testes de contraste e de interface.

## Migração de URL

- Nova URL canônica: `https://clinicasemdormacae.com.br/acupuntura/`.
- Redirecionamento HTTP 301 de `/acupuntura-medica`, `/acupuntura-medica/` e `/acupuntura-medica/index.html`, preservando parâmetros.
- Links internos, dados estruturados e sitemap passam a usar a nova URL.
- O nome do arquivo editorial permanece `conteudo/acupuntura-medica.html`; o slug define a URL. Conteúdo clínico e registros de validação médica não foram reescritos.
- A mudança do endereço não é garantia de melhora de posição no Google.

## Publicação

O Nginx da VPS precisa receber a regra de redirecionamento antes ou junto da ativação do novo conteúdo. Publicar somente os HTMLs deixa links antigos sem destino. Preservar a configuração anterior e o release anterior para rollback. O arquivo Nginx é bind-mounted pelo Docker; preservar seu inode ao atualizá-lo, testar `nginx -t` e recarregar.

Publicar os arquivos estáticos do portal separadamente, preservando a API atual. Conferir os hashes dos arquivos servidos e a exigência de autenticação. A aprovação do CI não comprova a implantação na VPS.

## Verificação

Build, auditoria SEO e portão de publicação locais sem erros; 49 testes Python aprovados. A suíte HTTP testa GET/HEAD nas três formas antigas, com e sem parâmetros. O CI exercita Nginx, acessibilidade, responsividade e os contratos simulados do portal. O aceite com dados simulados não equivale a atendimento clínico real.
