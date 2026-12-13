// Dados inteiramente fictícios. Rodada 3 (12/12/2026): o modelo com CID preenchia o complemento
// FECHADO e o "Confira o CID" do servidor apontava para um campo que a pessoa não via.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
registro.agendamento.finalizado=false;
registro.modelos=[...registro.modelos,{id:2,nome:'Modelo fictício com CID',textoEvolucao:'Texto fictício do modelo.',queixaPrincipal:null,historiaDoencaAtual:null,exameFisico:null,hipoteseDiagnostica:null,conduta:'Conduta fictícia do modelo.',orientacoes:null,planoTerapeutico:null,cidSessao:'ZZZ.99'}];
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),f=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(f)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(f)]||'application/octet-stream');res.end(await readFile(f==='/marca/logo.png'?'estatico/img/logo.png':path.join('portal',f)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),page=await (await browser.newContext({viewport:{width:1366,height:768}})).newPage();
let modo='entrada',salvos=0;const erros=[];page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),r=u.pathname,b=req.method()==='POST'?req.postDataJSON():null;let json={};
  if(r==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:false};
  else if(r==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
  else if(r==='/api/sair')modo='entrada';
  else if(r==='/api/clinico/atividade'){}
  else if(r==='/api/clinico/acesso')json={nome:'Médico fictício',atender:true,prescrever:true};
  else if(r==='/api/clinico/a1')json={habilitado:false,cadastrado:false};
  else if(r==='/api/clinico/safeid')json={habilitado:false};
  else if(r==='/api/posto/modelos-documento')json=[];
  else if(r==='/api/clinico/dia')json={data:'2026-09-16',profissional:registro.profissional,horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples',finalizado:false}]};
  else if(r.endsWith('/salvar')){salvos++;if(b.evolucao.cidSessao==='ZZZ.99'){await route.fulfill({status:400,json:{erro:'Confira o CID da sessão: ZZZ.99 não é um código válido.'}});return;}json={evolucaoId:8,versao:'salva',finalizado:true,guias:1,avisos:[]};registro.agendamento.finalizado=true;registro.evolucao={...b.evolucao,id:8,versao:'salva'};}
  else if(r.includes('/atendimentos/'))json=registro;
  else json={};
  await route.fulfill({json});
});
const detalhes=()=>page.locator('details.detalhes');
try{
  await mkdir('artifacts/complemento',{recursive:true});
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticia');await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('button',{name:'Atender'}).first().click();
  await page.locator('#modelo-evolucao').waitFor();
  assert.equal(await detalhes().evaluate(d=>d.open),false,'complemento vazio começa fechado');
  // A pessoa abre e fecha à mão: a escolha sobrevive à próxima renderização.
  await page.locator('details.detalhes > summary').click();assert.equal(await detalhes().evaluate(d=>d.open),true);
  await page.locator('details.detalhes > summary').click();assert.equal(await detalhes().evaluate(d=>d.open),false);
  await page.locator('#modelo-evolucao').selectOption('2');
  const confirmar=page.locator('#confirmar');if(await confirmar.isVisible().catch(()=>false))await confirmar.click();
  await page.locator('[data-campo="cidSessao"]').waitFor({state:'visible'});
  assert.equal(await detalhes().evaluate(d=>d.open),true,'modelo que preenche o complemento o deixa à vista');
  assert.equal(await page.locator('[data-campo="cidSessao"]').inputValue(),'ZZZ.99');
  // A pessoa fecha de novo e salva: o erro do CID reabre e põe o cursor no campo.
  await page.locator('details.detalhes > summary').click();assert.equal(await detalhes().evaluate(d=>d.open),false);
  await page.locator('[data-acao="salvar"]').click();
  await page.getByText(/Confira o CID/).first().waitFor();
  assert.equal(await detalhes().evaluate(d=>d.open),true,'erro de CID mostra o campo');
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset?.campo),'cidSessao','erro de CID põe o foco no campo');
  await page.screenshot({path:'artifacts/complemento/erro-cid-visivel-1366.png',fullPage:true});
  await page.locator('[data-campo="cidSessao"]').fill('');
  await page.locator('[data-acao="salvar"]').click();
  await page.waitForFunction(()=>!document.querySelector('[data-acao="salvar"]')||document.body.innerText.includes('salva'));
  assert.equal(salvos,2);assert.deepEqual(erros,[]);
  console.log('Complemento: começa fechado, guarda a escolha, abre com o modelo e com o erro de CID (foco no campo).');
}finally{await browser.close();server.close();}
