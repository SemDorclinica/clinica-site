import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';

const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)&&!['/portal.js','/portal.css'].includes(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:1180,height:900}}),page=await context.newPage();
const erros=[],envios=[],pedidos=[];let falhaPeriodo=false,perderResposta=true,testarEscape=true,umSo=false;
const dia=new Date(Date.now()+172800000).toISOString().slice(0,10);
const somar=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
let periodo;
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,body=req.method()==='POST'?req.postDataJSON():null;let json={};
  if(p==='/api/sessao')json={csrf:'teste',modo:'equipe',contexto:'sintetico',demo:true,atendimento:true};
  else if(p==='/api/clinico/acesso')json={nome:'Enfermagem fictícia',enfermagem:true,sessoesEnfermagem:true,atender:false,prescrever:false,modalidades:[]};
  else if(p==='/api/clinico/atividade')json={};
  else if(p==='/api/clinico/a1')json={habilitado:false};
  else if(p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/posto/infusoes')json={itens:[],total:0,mais:false,resumo:{}};
  else if(p==='/api/posto/enfermagem/sessoes/buscar')json={itens:[],mais:false};
  else if(p==='/api/posto/enfermagem/planejamento/semana')json=Array.from({length:7},(_,i)=>{const total=somar(body.inicio,i)===dia?(umSo?1:6):[14,12,9,4,8,0,0][i];return {dia:somar(body.inicio,i),total,bsv:Math.max(0,total-2),bsvAcupuntura:total?1:0,bloqueios:0};});
  else if(p==='/api/posto/enfermagem/planejamento/periodo'){
    if(falhaPeriodo){await route.fulfill({status:503,json:{erro:'Falha simulada'}});return;}
    periodo={...body,total:6,bsv:4,bsvAcupuntura:1,outrasModalidades:1,referencia:'referencia-sintetica',atualizadoEm:new Date().toISOString().slice(0,19),
      horarios:['Ana Luiza Ferreira','Carlos Eduardo Souza','Beatriz Almeida','Marcos Paulo Lima','Helena Costa','Rafael Oliveira'].map((nome,i)=>({id:i+1,paciente:testarEscape&&i===0?'Paciente fictício <script>alert(1)</script>':nome,
        inicio:body.inicio.slice(0,10)+`T${String(8+i).padStart(2,'0')}:00:00`,fim:body.inicio.slice(0,10)+`T${String(8+i).padStart(2,'0')}:30:00`,modalidade:i===4?'BSV + acupuntura':i===5?'Consulta':'BSV',medico:'Dra. Mariana · demonstração',sala:'Sala 1',situacao:'Agendado'})),bloqueios:[],mais:false};
    if(umSo)periodo={...periodo,total:1,bsv:0,bsvAcupuntura:0,horarios:periodo.horarios.slice(5)};
    json=periodo;
  }
  else if(p==='/api/posto/enfermagem/planejamento/pedidos'&&req.method()==='GET')json=pedidos;
  else if(p==='/api/posto/enfermagem/planejamento/pedidos'){
    envios.push(body);assert.equal(body.quantidade,4);assert.equal(body.modalidade,3);assert.ok(body.idempotencia);
    if(perderResposta){perderResposta=false;await route.abort();return;}
    assert.deepEqual(body,envios[0],'reenvio deve preservar o mesmo recibo e conteúdo');
    pedidos.push({...body,id:1,modalidade:'BSV',autora:'Técnica fictícia',situacao:'Novo',podeRetirar:true,totalReferencia:6,versao:'v1'});json={id:1};
  }
  else if(p==='/api/posto/enfermagem/planejamento/pedidos/1')json={pedido:pedidos[0],periodo,agendaAlterada:true,historico:[{em:periodo.inicio,autor:'Técnica fictícia',acao:'Pedido enviado',observacao:pedidos[0].observacao}]};
  else if(p==='/api/posto/enfermagem/planejamento/pedidos/1/retirar'){assert.equal(body.acao,'retirar');pedidos[0].situacao='Retirado';pedidos[0].podeRetirar=false;json={retirado:true};}
  else throw new Error('Rota inesperada: '+p);
  await route.fulfill({json});
});
async function validar(nome){
  for(const width of [320,820,1180]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Sem vazamento a '+width);
    await page.evaluate(()=>document.documentElement.style.fontSize='');
  }
  const violacoes=(await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations;
  assert.deepEqual(violacoes.map(v=>({id:v.id,alvos:v.nodes.map(n=>n.target)})),[]);
  await page.screenshot({path:`artifacts/planejamento-${nome}.png`,fullPage:true});
}
try{
  await mkdir('artifacts',{recursive:true});
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.locator('#nav-planejamento').click();
  await page.getByRole('heading',{name:'Planejamento',exact:true}).waitFor();
  // Abrir o Planejamento carrega a semana e o dia com a tela ocupada, e a página ignora a troca
  // de dia nesse intervalo (executar sai calado). Repete a escolha até ela ser aceita.
  const escolhido=page.locator(`[data-en-dia="${dia}"][aria-pressed=true]`);
  for(let i=0;i<40&&!await escolhido.count();i++){
    await page.getByLabel('Ir para o dia',{exact:true}).fill('');
    await page.getByLabel('Ir para o dia',{exact:true}).fill(dia);
    await page.waitForTimeout(250);
  }
  await escolhido.waitFor();
  await page.getByText('Paciente fictício <script>alert(1)</script>',{exact:true}).waitFor();
  testarEscape=false;
  await page.getByRole('button',{name:'Atualizar agenda e avisos'}).click();
  await page.getByRole('heading',{name:'Ana Luiza Ferreira',exact:true}).waitFor();
  assert.equal(await page.locator('#en-pedido').count(),0,'Agenda vem antes do formulário');
  assert.equal(await page.locator('[data-en-dia]').count(),7);
  // Com um paciente só, a contagem sai no singular na semana, no resumo do dia e no pedido;
  // com mais de um, no plural (o mesmo dia, antes e depois).
  const contagens=async()=>({semana:(await escolhido.locator('.en-dia-total').innerText()).replace(/\s+/g,' ').trim(),
    lida:(await escolhido.getAttribute('aria-label')).split(', ').pop(),
    dia:await page.locator('.en-dia-resumo strong').innerText(),outras:(await page.locator('.en-dia-resumo span').innerText()).split(' · ').pop()});
  assert.deepEqual(await contagens(),{semana:'6 agendados',lida:'6 agendados',dia:'6 agendados',outras:'1 outra modalidade'});
  umSo=true;
  await page.getByRole('button',{name:'Atualizar agenda e avisos'}).click();
  await page.locator('.en-dia-resumo strong').filter({hasText:/^1 /}).waitFor();
  assert.deepEqual(await contagens(),{semana:'1 agendado',lida:'1 agendado',dia:'1 agendado',outras:'1 outra modalidade'});
  await validar('um-paciente');
  await page.getByRole('button',{name:'Solicitar à recepção',exact:true}).click();
  await page.locator('#en-enviar:not([disabled])').waitFor();
  assert.match(await page.locator('#en-contexto-pedido').innerText(),/^1 já agendado nesse período/);
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  umSo=false;
  await page.getByRole('button',{name:'Atualizar agenda e avisos'}).click();
  await page.locator('.en-dia-resumo strong').filter({hasText:/^6 /}).waitFor();
  await validar('consulta');
  await page.getByRole('button',{name:'Solicitar à recepção',exact:true}).click();
  await page.locator('#en-enviar:not([disabled])').waitFor();
  await validar('solicitar');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  assert.equal(envios.length,0,'Cancelar não envia nada');
  await page.getByRole('button',{name:'Solicitar à recepção',exact:true}).click();
  await page.locator('#en-enviar:not([disabled])').waitFor();
  await page.getByLabel('Observação para a recepção (opcional)').fill('Distribuir ao longo do período.');
  await page.getByRole('button',{name:'Enviar solicitação'}).click();
  await page.locator('#erro-dialogo').filter({hasText:/./}).waitFor();
  assert.equal(await page.getByLabel('Observação para a recepção (opcional)').inputValue(),'Distribuir ao longo do período.');
  await page.getByRole('button',{name:'Enviar solicitação'}).click();
  await page.getByText('Enviado à recepção',{exact:true}).waitFor();
  assert.equal(envios.length,2);assert.equal(pedidos.length,1);
  await validar('enviado');
  await page.getByRole('button',{name:'Ver aviso',exact:true}).click();
  await page.getByText('A agenda mudou desde o envio. A recepção precisa conferir o período atual.').waitFor();
  await validar('detalhe');
  await page.getByRole('button',{name:'Retirar pedido'}).click();
  await page.getByText('Retirado',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:/Agendar|Editar agendamento|Assumir/}).count(),0);
  falhaPeriodo=true;
  await page.getByRole('button',{name:'Atualizar agenda e avisos'}).click();
  await page.getByText('Agenda indisponível. Atualize para tentar novamente.').waitFor();
  assert.equal(await page.locator('#en-solicitar').isDisabled(),true);
  assert.equal(await page.locator('.en-dia-resumo').count(),0);
  assert.deepEqual(erros,[]);
  console.log('APROVADO: consulta, envio, retry, retirada, falha, acesso de leitura, três larguras e WCAG AA. Dados sintéticos.');
}finally{await browser.close();server.close();}
