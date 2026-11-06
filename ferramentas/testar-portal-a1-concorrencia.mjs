// O contrato abaixo é fictício. Testes HTTP do Clinica verificam criptografia e assinatura real do PDF.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
const documento={id:501,classe:'documento',numero:'FICTICIO/501',tipo:'RelatorioEvolucao',data:'2026-10-01',agendamentoId:registro.agendamento.id,proprio:true,corpo:'Relatório fictício para teste.',itens:[]};
registro.documentos=[documento,{...documento,id:502,numero:"FICTICIO/502",corpo:"Outro documento para revisão."}];registro.podePrescrever=true;
let modo='entrada',cadastrado=true,assinaturas=0,preparos=0,cadastros=0,remocoes=0;
let liberar, receber; const atraso=new Promise(r=>liberar=r), recebido=new Promise(r=>receber=r); let alvoPreparado; const erros=[];
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');const arquivo=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(arquivo)){res.writeHead(404).end();return;}
  try {res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(arquivo)]||'application/octet-stream');res.end(await readFile(path.join('portal',arquivo)));}
  catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1280,height:900}});const page=await context.newPage();
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,b=req.method()==='POST'?req.postDataJSON():null;
  let json={};
  if(b)assert.equal(req.headers()['x-csrf-token'],'ficticio');
  if(p==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:false};
  else if(p==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
  else if(p==='/api/sair')modo='entrada';
  else if(p==='/api/clinico/atividade'){}
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictícia',prescrever:true,atender:true};
  else if(p==='/api/clinico/a1')json={habilitado:true,cadastrado,titular:'Nome fictício <img src=x onerror=alert(1)>',validoAte:'2027-01-01'};
  else if(p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/clinico/a1/cadastrar'){assert.equal(b.senha,'senha-ficticia');assert.equal(b.consentiu,true);assert.equal(Buffer.from(b.arquivo,'base64').toString(),'arquivo-ficticio');cadastrado=true;cadastros++;}
  else if(p==='/api/clinico/a1/remover'){cadastrado=false;remocoes++;}
  else if(p==='/api/clinico/dia')json={data:'2026-10-01',profissional:'Profissional fictícia',horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples'}]};
  else if(p==='/api/posto/infusoes')json={total:0,itens:[],resumo:{}};
  else if(p.endsWith('/assinatura/endereco'))json={precisaEndereco:false};
  else if(p.endsWith('/a1')&&b){assert.equal(b.confirmouAlergia,true);preparos++;alvoPreparado=Number(p.split('/').at(-2));receber();await atraso;json={id:'autorizacao-ficticia',titular:'Profissional fictícia',documento:'Documento nº FICTICIO/'+alvoPreparado};}
  else if(p.endsWith('/a1/autorizacao-ficticia/assinar')){assert.equal(b.senha,'senha-ficticia');assinaturas++;documento.assinadoEm='2026-10-01T12:00:00';json={estado:'concluido'};}
  else if(p.includes('/atendimentos/')){if(assinaturas){await route.fulfill({status:503,json:{erro:'Falha fictícia na atualização'}});return;}json=registro;}
  else throw new Error('Rota inesperada: '+p);
  await route.fulfill({json});
});
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.getByLabel('Usuário',{exact:true}).fill('ficticia');await page.getByLabel('Senha',{exact:true}).fill('ficticia');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('button',{name:'Atender'}).click();await page.locator('[data-aba="documentos"]').click();
  await page.locator('[data-acao="assinar"][data-id="501"]').click();
  await page.locator('#confirmar-prescricao').check();await page.locator('#autorizar-a1').click();await recebido;
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#dialogo').waitFor({state:'hidden'});
  await page.locator('[data-acao="assinar"][data-id="502"]').click();
  await page.locator('#confirmar-prescricao').waitFor();
  const respostaAntiga=page.waitForResponse(r=>r.url().endsWith('/documento/501/a1'));
  liberar();await respostaAntiga;
  // O próximo clique aguarda o fim da operação anterior sem depender de tempo fixo.
  await page.waitForFunction(()=>!document.querySelector('#a1-senha-assinar')&&document.querySelector('#confirmar-prescricao'));
  assert.equal(await page.locator('#a1-senha-assinar').count(),0);
  await page.locator('#confirmar-prescricao').check();await page.locator('#autorizar-a1').click();
  await page.locator('#a1-senha-assinar').waitFor();
  assert.match(await page.locator('#dialogo').innerText(),/Documento nº FICTICIO\/502/);
  await page.locator('#a1-senha-assinar').fill('senha-ficticia');await page.locator('#a1-confirmar').click();
  await page.locator('#dialogo').waitFor({state:'hidden'});
  await page.locator('#mensagem').filter({hasText:'Documento assinado com A1 e arquivado. Não foi possível atualizar a tela'}).waitFor();
  assert.equal(alvoPreparado,502);assert.equal(assinaturas,1);assert.deepEqual(erros,[]);
  console.log('A1: resposta antiga descartada, alvo 502 identificado e assinado uma vez; falha de atualização preserva confirmação de assinatura.');
} finally {liberar();await browser.close();server.close();}
