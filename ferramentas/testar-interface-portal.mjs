// Teste de interface com contrato simulado; o percurso real está em testar-portal.mjs.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const tipos={'/':'text/html','/portal.css':'text/css','/portal.js':'text/javascript','/marca/logo.png':'image/png','/marca/plex-sans-400.woff2':'font/woff2','/marca/plex-sans-600.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
  if(!tipos[req.url]){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',tipos[req.url]);
  res.end(await readFile(path.join('portal',req.url==='/'?'index.html':req.url.slice(1))));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true});
let modo='entrada',enviada=false,submissao;
const paciente={id:1,nome:'Paciente de teste <texto>',nascimento:'1980-01-15',modelos:[{id:1,nome:'TCLE',diario:false,coberto:false}],documentos:[]};
const documento={documentoId:1,nome:paciente.nome,nascimento:paciente.nascimento,numero:'TESTE/1',titulo:'TCLE fictício',corpo:'Texto fictício <script> não executável.',itens:[{ordem:1,descricao:'Você tem alguma alergia conhecida?',codigo:'ALERGIAS_TABLET',detalhe:'Responda Sim ou Não.'}]};
const erros=[];page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url());let json={};
  if(url.pathname==='/api/sessao')json={csrf:'teste',modo,demo:true};
  else if(url.pathname==='/api/entrar')modo='equipe';
  else if(url.pathname==='/api/dia')json={data:'2026-09-15',pacientes:[{...paciente,pacienteId:1,horario:'2026-09-15T09:00:00'}]};
  else if(url.pathname==='/api/pacientes/1')json=paciente;
  else if(url.pathname==='/api/preparar')modo='paciente';
  else if(url.pathname==='/api/coletas')json=[{id:'00000000-0000-0000-0000-000000000001',estado:enviada?'arquivado':'preparado',conteudoHash:'hash-teste',expiraEm:Date.now()+240000,documento}];
  else if(url.pathname.endsWith('/assinar')){submissao=route.request().postDataJSON();enviada=true;}
  await route.fulfill({json});
});
async function largura(){for(const width of [320,820,1280]){await page.setViewportSize({width,height:1000});await page.evaluate(()=>document.documentElement.style.fontSize='200%');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Conteúdo cabe em '+width+'px com fonte 200%');await page.evaluate(()=>document.documentElement.style.fontSize='');}await page.setViewportSize({width:820,height:1180});}
try {
  await page.goto(`http://127.0.0.1:${server.address().port}`);await page.locator('#login').waitFor();await largura();
  await page.getByLabel('Usuário',{exact:true}).fill('demo');await page.getByLabel('Senha',{exact:true}).fill('ficticia');await page.getByRole('button',{name:'Entrar com segurança'}).click();
  await page.locator('[data-paciente]').waitFor();await largura();await page.locator('[data-paciente]').click();await page.locator('#preparar').waitFor();await largura();
  await page.getByLabel('Data de nascimento confirmada pelo paciente').fill('1980-01-15');await page.getByLabel('Documento conferido presencialmente').fill('Conferido');await page.locator('[name=modelos]').check();await page.getByRole('button',{name:'Entregar tablet ao paciente'}).click();
  await page.locator('#canvas').waitFor();await largura();
  assert.equal(await page.locator('#canvas').getAttribute('aria-disabled'),'true');
  await page.getByLabel('Não',{exact:true}).check();assert.equal(await page.locator('#canvas').getAttribute('aria-disabled'),'false');
  const canvas=page.locator('#canvas');await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();
  await page.mouse.move(box.x+30,box.y+30);await page.mouse.down();await page.mouse.move(box.x+180,box.y+80,{steps:15});await page.mouse.up();
  const imagem=await canvas.evaluate(c=>c.toDataURL());await page.setViewportSize({width:1180,height:820});assert.equal(await canvas.evaluate(c=>c.toDataURL()),imagem);
  await page.locator('[name=confirmo]').check();assert.equal(await page.locator('#enviar').isDisabled(),false);
  await page.getByLabel('Sim',{exact:true}).check();assert.equal(await page.locator('#enviar').isDisabled(),true,'Mudar resposta apaga rubrica e aceite');
  await canvas.scrollIntoViewIfNeeded();const box2=await canvas.boundingBox();await page.mouse.move(box2.x+30,box2.y+30);await page.mouse.down();await page.mouse.move(box2.x+180,box2.y+80,{steps:15});await page.mouse.up();
  await page.locator('[name=confirmo]').check();await page.locator('#enviar').click();await page.getByRole('heading',{name:'Assinado e arquivado'}).waitFor();
  assert.equal(submissao.respostas['1'],'Sim');assert.equal(submissao.confirmo,true);assert.ok(submissao.tracoPng.length>100);
  await page.getByRole('button',{name:'Retornar à equipe'}).click();await page.locator('#login').waitFor();
  assert.deepEqual(erros,[]);assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  console.log('APROVADO: interface, alergias, nova rubrica após edição, rotação, reentrada, texto escapado e fonte 200% em 3 larguras. Contrato simulado.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
