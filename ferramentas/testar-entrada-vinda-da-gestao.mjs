// Homologação 11/12/2026 (Rodada 2): a entrada que vem da GESTÃO web (Clinica, RaizDaGestao).
// D25: Sair da gestão caía num login escrito "Consultório". D45: a aba derrubada trocava de tela calada.
// G2-D2: a recepção passava por um login com o nome do Consultório. G1-D7: quem atende abria /gestao/
// e caía no posto sem saber por quê. Contrato fictício; o servidor é simulado.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');const arquivo=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(arquivo)){res.writeHead(404).end();return;}
  try{const c=await readFile(path.join('portal',arquivo));res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(arquivo)]||'application/octet-stream');res.end(c);}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();
const erros=[];

async function abrir(endereco,{sessao={modo:'entrada'},destinosAoEntrar=['posto']}={}){
  const page=await (await browser.newContext({viewport:{width:1366,height:768}})).newPage();
  page.on('pageerror',e=>erros.push(e.message));
  const ida=[];
  await page.route('**/gestao/**',r=>{ida.push(r.request().url());r.fulfill({contentType:'text/html',body:'<title>gestão</title>'});});
  let s={csrf:'ficticio',demo:true,...sessao};
  await page.route('**/api/**',async r=>{
    const u=new URL(r.request().url());let json={};
    if(u.pathname==='/api/sessao')json=s;
    else if(u.pathname==='/api/entrar'){s={csrf:'ficticio',modo:'equipe',destinos:destinosAoEntrar,atendimento:destinosAoEntrar.includes('posto'),demo:true};json={modo:'equipe',destinos:destinosAoEntrar};}
    else if(u.pathname==='/api/clinico/acesso')json={nome:'Profissional fictícia',atender:true};
    else if(u.pathname==='/api/clinico/a1')json={habilitado:false,cadastrado:false};
    else if(u.pathname==='/api/clinico/safeid')json={habilitado:false};
    else if(u.pathname==='/api/clinico/dia')json={data:'2026-12-11',profissional:'Profissional fictícia',horarios:[]};
    await r.fulfill({contentType:'application/json',body:JSON.stringify(json)});
  });
  await page.goto(base+endereco);
  return {page,ida};
}
const produto=p=>p.locator('.topbar .produto').textContent();

// 1. Sair da gestão nesta aba: marca da gestão, aviso neutro, parâmetro fora da barra.
{
  const {page}=await abrir('/profissional/?gestao=saiu');
  await page.locator('#usuario').waitFor();
  assert.equal(await produto(page),'Gestão');
  assert.match(await page.title(),/^Gestão · Clínica SemDor$/);
  await page.getByText('Você saiu da gestão. Para voltar, entre de novo.').waitFor();
  assert.ok(!page.url().includes('gestao='),'o parâmetro sai da barra (F5 não repete o aviso)');
}
// 2. Sessão derrubada por outra aba: o porquê, como alerta.
{
  const {page}=await abrir('/profissional/?gestao=encerrada');
  await page.locator('#usuario').waitFor();
  assert.equal(await produto(page),'Gestão');
  assert.match(await page.locator('#erro').textContent(),/Sua sessão foi encerrada/);
}
// 3. Login comum: nem "Consultório" nem "Gestão" antes de entrar (G2-D2).
{
  const {page}=await abrir('/profissional/');
  await page.locator('#usuario').waitFor();
  assert.equal(await produto(page),'Acesso da equipe');
  assert.match(await page.title(),/^Acesso da equipe/);
}
// 4. Veio da gestão e entrou com quem tem posto E gestão: volta à gestão, não ao posto.
{
  const {page,ida}=await abrir('/profissional/?gestao=entrar',{destinosAoEntrar:['posto','gestao']});
  await page.locator('#usuario').fill('hml.ficticio');await page.locator('#senha').fill('senha-ficticia');
  await page.locator('#login button[type=submit]').click();
  await page.waitForURL(/\/gestao\//);
  assert.ok(ida.length>0);
}
// 5. Quem só atende abriu /gestao/ (G1-D7): cai no posto, com o porquê; o topo vira "Consultório".
{
  const {page}=await abrir('/profissional/?gestao=entrar',{sessao:{modo:'equipe',destinos:['posto'],atendimento:true}});
  await page.getByText('Seu acesso não inclui a gestão. Abrimos o seu dia no Consultório.').waitFor();
  assert.equal(await produto(page),'Consultório');
}
await browser.close();server.close();
assert.deepEqual(erros,[]);
console.log('Entrada vinda da gestão: marca, avisos de saída/encerramento, volta à gestão e recusa explicada passaram.');
