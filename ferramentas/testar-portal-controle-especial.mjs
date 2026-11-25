// Receituário de Controle Especial no Consultório (nov/2026). Somente dados fictícios e API simulada: não chama
// o provedor, não assina e não envia WhatsApp. Cobre: a sugestão (antimicrobiano numa receita comum), o tipo novo
// no "Nova prescrição", os dados do COMPRADOR que faltam antes de assinar, e os botões do documento assinado
// ("Salvar em PDF" com o nome que a farmácia vê e "Enviar ao paciente pelo WhatsApp"), em 390 e 1366 px.
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
registro.documentos=[
  {id:78,numero:'TESTE/78',data:'2026-11-25',tipo:'ReceituarioControleEspecial',proprio:true,agendamentoId:registro.agendamento.id,corpo:'Medicamento fictício 500 mg',assinadoEm:null},
  {id:79,numero:'TESTE/79',data:'2026-11-25',tipo:'ReceituarioControleEspecial',proprio:true,agendamentoId:registro.agendamento.id,corpo:'Medicamento fictício 250 mg',assinadoEm:'2026-11-25T10:00:00'}
];
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:1366,height:900},acceptDownloads:true}),page=await context.newPage();
const erros=[],compradores=[],envios=[];let comprador=null,emitidos=[],autorizacoes=0;
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,body=req.method()==='POST'?req.postDataJSON():null;
  let json={};
  if(p==='/api/sessao')json={csrf:'ficticio',modo:'equipe',contexto:'teste',demo:true,atendimento:true,coleta:false};
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictício',atender:true,prescrever:true};
  else if(p==='/api/clinico/atividade')json={};
  else if(p==='/api/clinico/a1')json={habilitado:true,cadastrado:true};
  else if(p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/clinico/receituario-controle-especial/termos')json={termos:['amoxicilina','claritromicina','sertralina']};
  else if(p==='/api/posto/modelos-documento')json=[];
  else if(p==='/api/posto/pendencias')json={sessoes:[],documentos:[],recepcao:[]};
  else if(p==='/api/posto/infusoes')json={pagina:0,mais:false,total:0,itens:[]};
  else if(p==='/api/clinico/dia')json={data:'2026-11-25',profissional:registro.profissional,horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples',finalizado:false}]};
  else if(p.endsWith('/assinatura/endereco'))json={precisaEndereco:false,controleEspecial:true,faltasComprador:comprador?[]:[{chave:'rg',rotulo:'RG'},{chave:'orgao',rotulo:'Órgão emissor'},{chave:'uf',rotulo:'UF'}],ufs:['RJ','SP']};
  else if(p.endsWith('/assinatura/comprador')){compradores.push(body);comprador=body;await route.fulfill({status:204});return;}
  else if(p.endsWith('/enviar-whatsapp')){envios.push(p);json={frase:'Receituário de Controle Especial TESTE/79 na fila do CRM para o WhatsApp (22) 90000-0000.'};}
  else if(p.endsWith('/a1')&&body){autorizacoes++;await route.fulfill({status:400,json:{erro:'Teste: pedido de autorização recebido, sem chamar o provedor.'}});return;}
  else if(p.endsWith('/pdf')){await route.fulfill({contentType:'application/pdf',body:await readFile('ferramentas/fixtures/infusao-ficticia.pdf')});return;}
  else if(p.endsWith('/documentos')&&body){emitidos.push(body);json={id:80,classe:'documento',numero:'TESTE/80'};}
  else if(p.includes('/atendimentos/'))json=registro;
  else throw new Error('Rota fictícia não prevista: '+p);
  await route.fulfill({json});
});
const semEstouro=async()=>{
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'a página não pode estourar na horizontal');
  if(await page.locator('#dialogo[open]').count())assert.ok(await page.locator('#dialogo').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'o diálogo não pode estourar');
};
try{
  await mkdir('artifacts',{recursive:true});
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.getByRole('button',{name:'Atender',exact:true}).click();
  await page.getByRole('tab',{name:'Prescrições e documentos'}).click();

  // 1. Lista: o tipo com o nome por extenso e, no assinado, os dois botões.
  await page.getByText('Receituário de Controle Especial · TESTE/79').waitFor();
  assert.equal(await page.locator('[data-acao="enviar-whatsapp"]').count(),1,'só o assinado envia');
  assert.equal(await page.locator('[data-acao="salvar-pdf"]').count(),1,'só o assinado se salva como PDF');
  for(const width of [390,1366]){await page.setViewportSize({width,height:900});await semEstouro();await page.screenshot({path:`artifacts/rce-lista-${width}.png`,fullPage:true});}

  // 2. Salvar em PDF: o arquivo assinado com o nome que a farmácia vê.
  const [baixado]=await Promise.all([page.waitForEvent('download'),page.locator('[data-acao="salvar-pdf"][data-id="79"]').click()]);
  assert.equal(baixado.suggestedFilename(),'Receituario-Controle-Especial-TESTE-79.pdf');

  // 3. Enviar pelo WhatsApp: pergunta (com o custo) e só então chama a API; o aviso vem com o diálogo já fechado.
  await page.locator('[data-acao="enviar-whatsapp"][data-id="79"]').click();
  await page.getByText(/Cada envio é cobrado pela Meta/).waitFor();assert.equal(envios.length,0);
  await page.locator('#confirmar').click();
  await page.getByText(/na fila do CRM/).first().waitFor();
  assert.deepEqual(envios,['/api/clinico/documentos/79/enviar-whatsapp']);
  assert.equal(await page.locator('#dialogo[open]').count(),0,'o aviso não pode cobrir o diálogo');
  const fundo=await page.locator('#mensagem').evaluate(e=>getComputedStyle(e).backgroundColor);
  assert.equal(fundo,'rgb(255, 255, 255)','aviso claro, como no CRM (QA de design)');

  // 4. Assinar o receituário sem os dados do comprador: os campos aparecem no diálogo e o MESMO botão que assina
  //    grava na ficha antes — um botão só (QA de design).
  await page.locator('[data-acao="assinar"][data-id="78"]').click();
  await page.getByLabel('RG',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Salvar no cadastro'}).count(),0,'sem botão à parte');
  for(const width of [390,1366]){
    await page.setViewportSize({width,height:844});await semEstouro();
    const caixa=await page.locator('#autorizar-a1').boundingBox(),altura=page.viewportSize().height;
    assert.ok(caixa&&caixa.y>=0&&caixa.y+caixa.height<=altura,`"Continuar assinatura" à vista em ${width} px`);
    await page.screenshot({path:`artifacts/rce-comprador-${width}.png`});
  }
  const axe=await new AxeBuilder({page}).include('#dialogo').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  assert.deepEqual(axe.violations.map(v=>v.id),[]);
  await page.locator('#confirmar-prescricao').check();
  await page.locator('#autorizar-a1').click();
  await page.getByText('Preencha todos os campos do comprador.',{exact:true}).waitFor();
  assert.equal(compradores.length,0);assert.equal(autorizacoes,0,'sem comprador não assina');
  await page.getByLabel('RG',{exact:true}).fill('00.000.000-0');
  await page.getByLabel('Órgão emissor',{exact:true}).fill('DETRAN-RJ');
  await page.getByLabel('UF',{exact:true}).selectOption('RJ');
  await page.locator('#autorizar-a1').click();
  await page.getByText('Teste: pedido de autorização recebido, sem chamar o provedor.',{exact:true}).waitFor();
  assert.deepEqual(compradores,[{rg:'00.000.000-0',orgaoEmissor:'DETRAN-RJ',uf:'RJ'}],'gravou na ficha no mesmo clique');
  assert.equal(autorizacoes,1,'e seguiu para a assinatura');
  await page.locator('#dialogo [data-fechar]').first().click();

  // 5. A sugestão: antimicrobiano numa receita comum oferece o receituário; o clique troca o tipo.
  await page.getByRole('button',{name:'Nova prescrição'}).click();
  await page.locator('#tipo-documento').selectOption('receita');
  const sugestao=page.locator('#sugestao-controle-especial');
  assert.equal(await sugestao.isHidden(),true);
  await page.locator('#texto-documento-editor').fill('Amoxicilina 500 mg — 1 cápsula de 8/8 h por 7 dias');
  await sugestao.getByText('Esta receita tem amoxicilina: a farmácia exige o Receituário de Controle Especial.').waitFor();
  for(const width of [390,1366]){await page.setViewportSize({width,height:900});await semEstouro();await page.screenshot({path:`artifacts/rce-sugestao-${width}.png`,fullPage:true});}
  await page.getByRole('button',{name:'Emitir como Receituário de Controle Especial'}).click();
  assert.equal(await page.locator('#tipo-documento').inputValue(),'controle-especial');
  assert.equal(await sugestao.isHidden(),true,'no receituário a sugestão some');
  // "amoxicilinas" ou "xamoxicilina" não são o termo: palavra inteira.
  await page.locator('#tipo-documento').selectOption('receita');
  await page.locator('#texto-documento-editor').fill('Texto fictício com xamoxicilinax');
  assert.equal(await sugestao.isHidden(),true);
  assert.deepEqual(erros,[]);
  console.log('Controle especial: lista, Salvar em PDF, envio pelo WhatsApp, comprador antes de assinar, sugestão, 390/1366 px e acessibilidade passaram.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
