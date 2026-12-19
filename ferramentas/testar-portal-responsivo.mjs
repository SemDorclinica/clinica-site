// Responsividade do Consultório (/profissional) no celular — nov/2026, pedido do dono ("responsividade profissional").
// Somente dados fictícios e API simulada (a mesma base do testar-portal-controle-especial). Em 360, 390 e 430 px, no
// WebKit (o motor do iPhone) e no Chromium (Android), abre cada área do menu, o atendimento com as quatro abas e os
// diálogos de nova prescrição, e reprova se a PÁGINA ou um DIÁLOGO rolar para o lado, ou se algo passar da borda
// fora de uma faixa que rola sozinha. Fotos das falhas em artifacts/responsivo-portal/.
import {webkit,chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const MOTORES=(process.env.MOTORES??'webkit,chromium').split(','),LARGURAS=(process.env.LARGURAS??'360,390,430').split(',').map(Number);
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
registro.documentos=[
  {id:78,numero:'TESTE/78',data:'2026-11-25',tipo:'ReceituarioControleEspecial',proprio:true,agendamentoId:registro.agendamento.id,corpo:'Medicamento fictício 500 mg',assinadoEm:null},
  {id:79,numero:'TESTE/79',data:'2026-11-25',tipo:'Receita',proprio:true,agendamentoId:registro.agendamento.id,corpo:'Medicamento fictício 250 mg',assinadoEm:'2026-11-25T10:00:00'}];
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file.slice(1))));}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const BASE=`http://127.0.0.1:${server.address().port}`;
const dia={data:'2026-11-25',profissional:registro.profissional,horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSessao',situacao:'Agendado'}]};
const api=async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;let json={};
  if(p==='/api/sessao')json={csrf:'ficticio',modo:'equipe',contexto:'teste',demo:true,atendimento:true,coleta:false};
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictício',atender:true,prescrever:true,enfermagem:true,gestao:true};
  else if(p==='/api/clinico/a1')json={habilitado:true,cadastrado:false};
  else if(p==='/api/clinico/safeid')json={habilitado:true};
  else if(p==='/api/clinico/receituario-controle-especial/termos')json={termos:['amoxicilina']};
  else if(p==='/api/posto/pendencias')json={sessoes:[],documentos:[],recepcao:[]};
  else if(p==='/api/posto/infusoes')json={pagina:0,mais:false,total:0,itens:[]};
  else if(p==='/api/clinico/dia')json=dia;
  else if(p.includes('/atendimentos/')&&!p.endsWith('/pdf'))json=registro;
  else if(p.endsWith('/pdf')){await route.fulfill({contentType:'application/pdf',body:await readFile('ferramentas/fixtures/infusao-ficticia.pdf')});return;}
  else if(/modelos|pacientes|documentos|termos|infus|planejamento|enfermagem/.test(p))json=[];
  await route.fulfill({json});
};
const medir=()=>{
  const W=document.documentElement.clientWidth;
  const contido=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){if(getComputedStyle(a).overflowX!=='visible')return true;}return false;};
  const fora=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>0&&r.height>0&&r.right>W+1&&cs.position!=='fixed'&&cs.visibility!=='hidden'&&!contido(e);});
  const nome=e=>(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'')).slice(0,60);
  const d=document.querySelector('dialog[open]');
  return {lado:document.documentElement.scrollWidth-W,dialogo:d?d.scrollWidth-d.clientWidth:0,fora:[...new Set(fora.filter(e=>!fora.includes(e.parentElement)).map(e=>nome(e)+` (+${Math.round(e.getBoundingClientRect().right-W)}px)`))].slice(0,4)};
};
const areas=['meu-dia','nav-enfermagem','nav-planejamento','nav-infusoes','nav-semana','nav-pendencias','nav-numeros','nav-pacientes','nav-prontuarios','nav-exames','nav-medicamentos','nav-documentos','nav-modelos','portal-termos','nav-gestao','nav-segundo-fator','meu-certificado','nav-treinamento'];
const falhas=[],visitas=new Set();await mkdir('artifacts/responsivo-portal',{recursive:true});
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
for(const motor of MOTORES){
  const browser=await (motor==='webkit'?webkit:chromium).launch(motor==='chromium'&&process.env.CHROME?{executablePath:process.env.CHROME}:{});
  for(const w of LARGURAS){
    const ctx=await browser.newContext({viewport:{width:w,height:800},isMobile:true,hasTouch:true,locale:'pt-BR'}),page=await ctx.newPage();
    await page.route('**/api/**',api);
    const conferir=async onde=>{visitas.add(onde);const m=await page.evaluate(medir);if(m.lado>0||m.dialogo>0||m.fora.length){falhas.push({motor,largura:w,onde,...m});await page.screenshot({path:`artifacts/responsivo-portal/${motor}-${w}-${onde.replace(/[^\w-]+/g,'_')}.png`}).catch(()=>{});}};
    await page.goto(BASE+'/profissional/');await pausa(1500);
    // O atendimento: as abas e a nova prescrição.
    if(await page.getByRole('button',{name:'Atender',exact:true}).count()){
      await page.getByRole('button',{name:'Atender',exact:true}).first().click();await pausa(1200);await conferir('atendimento');
      for(const aba of ['Evolução','Histórico','Prescrições e documentos','Mapa corporal']){const t=page.getByRole('tab',{name:aba});if(await t.count()){await t.click();await pausa(700);await conferir('atendimento-'+aba);}}
      await page.getByRole('tab',{name:'Prescrições e documentos'}).click().catch(()=>{});await pausa(700);
      for(const [rotulo,onde] of [[/Nova prescrição/,'dialogo-nova-prescricao'],[/^Assinar documento$/,'dialogo-assinar']]){
        const b=page.getByRole('button',{name:rotulo});
        if(await b.count()){await b.first().click().catch(()=>{});await pausa(1200);if(await page.locator('dialog[open]').count()){await conferir(onde);await page.keyboard.press('Escape');await pausa(400);}}
      }
    }
    await page.goto(BASE+'/profissional/');await pausa(1200);
    for(const a of areas){
      const alvo=page.locator('#'+a);if(!(await alvo.count()))continue;
      if(!(await alvo.isVisible())){const menu=page.locator('#menu-areas');if(await menu.count()&&await menu.isVisible())await menu.click().catch(()=>{});await pausa(300);}
      if(!(await alvo.isVisible()))continue;
      await alvo.click().catch(()=>{});await pausa(900);await conferir(a);
    }
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(`Consultório: ${MOTORES.join('+')} × ${LARGURAS.join('/')} px, ${visitas.size} lugares (${[...visitas].join(', ')}) — ${falhas.length} falha(s)`);
if(visitas.size<8){console.log('  ✗ visitou poucos lugares: o roteiro não alcançou o portal');process.exitCode=1;}
for(const f of falhas)console.log('  ✗',JSON.stringify(f));
if(falhas.length)process.exitCode=1;
