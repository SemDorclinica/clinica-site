// Homologação de 11/12/2026, rodada 2 — os papéis que saem do posto. Somente dados fictícios e API simulada:
// não assina, não chama o provedor e não envia nada.
// R2-A3/R6-D1: o diálogo de emissão diz "Novo documento" (não "Nova prescrição") e o atestado leva CID,
//              autorização do paciente e início do afastamento.
// R8-D7:       receita de paciente sem endereço avisa ANTES de emitir.
// R6-D6:       os sinais vitais saem com unidade, o fora da faixa destacado, e o papel de enfermagem tem linha de assinatura.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)&&!['/portal.js','/portal.css'].includes(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),page=await (await browser.newContext({viewport:{width:1366,height:900}})).newPage();
page.setDefaultTimeout(15000);
let modo='entrada';const erros=[],emitidos=[],imprevistas=[];
const enfermagem=[{id:7,data:'2026-12-11',hora:'09:10',autorNome:'Enfermeira fictícia',autorConselho:'COREN-RJ 000000',texto:'Registro fictício',
  pressaoSistolica:120,pressaoDiastolica:80,frequenciaCardiaca:300,saturacaoOxigenio:50,temperatura:36.5,foraDaFaixa:['frequenciaCardiaca','saturacaoOxigenio']}];
const ficha={paciente:{id:1,nome:'Paciente fictício',dataNascimento:'1980-03-12',convenioNome:'Particular',endereco:null},podeAtender:true,podePrescrever:true,podeExecutar:false,pagina:0,mais:false,
  sessoes:[],documentos:[],infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem,evolucoes:[],correcoes:[]};
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,body=req.method()==='POST'?req.postDataJSON():null;let json={};
  if(p==='/api/sessao')json={csrf:'teste',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:true};
  else if(p==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictício',atender:true,prescrever:true,enfermagem:false,modalidades:[{codigo:0,nome:'Acupuntura'}]};
  else if(p==='/api/clinico/dia')json={profissional:'Profissional fictício',horarios:[]};
  else if(p==='/api/clinico/a1'||p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/clinico/receituario-controle-especial/termos')json={termos:[]};
  else if(p==='/api/posto/modelos-documento'||p==='/api/posto/modelos-evolucao')json=[];
  else if(p==='/api/posto/pacientes/buscar')json=[{id:1,nome:ficha.paciente.nome,nascimento:'1980-03-12'}];
  else if(p==='/api/posto/pacientes/1/documentos'&&body){emitidos.push(body);json={id:80,classe:'documento',numero:'TESTE/80'};}
  else if(p==='/api/posto/pacientes/1')json=ficha;
  else imprevistas.push(p);
  await route.fulfill({json});
});
try{
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticio');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('heading',{name:'Meu dia',exact:true}).waitFor();
  await page.locator('#nav-pacientes').click();
  await page.getByLabel('Nome ou documento do paciente').fill('Paciente');
  await page.getByRole('button',{name:'Buscar paciente'}).click();
  await page.getByRole('button',{name:'Abrir ficha'}).first().click();
  await page.getByRole('heading',{name:ficha.paciente.nome,exact:true}).waitFor();

  // R6-D6 — unidade e destaque do que está fora da faixa (a faixa vem da API).
  await page.getByRole('tab',{name:'Enfermagem'}).click();
  const fc=page.locator('.fora-da-faixa',{hasText:'Frequência cardíaca'});
  await fc.waitFor();
  assert.match(await fc.innerText(),/300 bpm · fora da faixa/);
  assert.equal(await page.locator('.fora-da-faixa').count(),2,'só a FC e a saturação estão fora');
  assert.match(await page.locator('dd',{hasText:'120 mmHg'}).first().innerText(),/^120 mmHg$/,'o normal sai com unidade e sem destaque');
  assert.notEqual(await fc.locator('dd').evaluate(e=>getComputedStyle(e).color),await page.locator('dd',{hasText:'120 mmHg'}).first().evaluate(e=>getComputedStyle(e).color),'o fora da faixa tem outra cor');

  // R2-A3 — o diálogo de emissão é "Novo documento".
  await page.getByRole('button',{name:'Emitir documento',exact:true}).first().click();
  await page.locator('#dialogo[open]').waitFor();
  assert.ok(await page.locator('#dialogo').getByText('Novo documento',{exact:true}).count()>0,'o título diz Novo documento');
  assert.equal(await page.locator('#dialogo').getByText('Nova prescrição',{exact:true}).count(),0,'o título não diz Nova prescrição');

  // R8-D7 — paciente sem endereço: a receita avisa; o atestado não.
  const aviso=page.locator('#aviso-endereco');
  await page.locator('#tipo-documento').selectOption('receita');
  assert.equal(await aviso.isVisible(),true,'a receita avisa da falta de endereço');
  assert.match(await aviso.innerText(),/sem endereço/);
  await page.locator('#tipo-documento').selectOption('controle-especial');
  assert.equal(await aviso.isVisible(),true,'o controle especial também avisa');
  await page.locator('#tipo-documento').selectOption('atestado');
  assert.equal(await aviso.isVisible(),false,'o atestado não precisa de endereço');

  // R6-D1 — o atestado manda CID, autorização e início.
  await page.locator('#dias').fill('3');
  await page.locator('#inicio-afastamento').fill('2026-12-12');
  await page.locator('#cid-atestado').fill('m54.5');
  await page.locator('#cid-autorizado').check();
  const editor=page.locator('#texto-documento-editor');
  if(await editor.count())await editor.fill('Texto fictício do atestado');else await page.locator('#texto-documento').fill('Texto fictício do atestado');
  await page.locator('#emitir-documento').click();
  await page.waitForFunction(()=>true);
  for(let i=0;i<50&&!emitidos.length;i++)await page.waitForTimeout(100);
  assert.equal(emitidos.length,1,'emitiu uma vez');
  assert.equal(emitidos[0].tipo,'atestado');
  assert.equal(emitidos[0].diasAfastamento,3);
  assert.equal(emitidos[0].cid,'m54.5','o servidor normaliza (maiúsculas)');
  assert.equal(emitidos[0].cidAutorizado,true);
  assert.equal(emitidos[0].inicioAfastamento,'2026-12-12');
  assert.deepEqual(erros,[]);
  console.log('Posto, rodada 2: Novo documento, aviso de endereço, atestado com CID/início e sinais vitais com unidade e destaque passaram.',imprevistas.length?'Rotas não simuladas (responderam {}): '+[...new Set(imprevistas)].join(', '):'');
}finally{await browser.close();await new Promise(r=>server.close(r));}
