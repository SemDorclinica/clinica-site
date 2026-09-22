// Contrato fictício; a fronteira real e as permissões são testadas no repositório Clinica.
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');let arquivo=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(arquivo)){res.writeHead(404).end();return;}
  try{const content=await readFile(path.join('portal',arquivo));res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(arquivo)]||'application/octet-stream');res.end(content);}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();const context=await browser.newContext({viewport:{width:820,height:1180},hasTouch:true});const page=await context.newPage();
let modo='entrada',contexto='sessao-ficticia',perderResposta=true,sessaoConsultas=0,salvos=[],documentoEnviado;
const erros=[];page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),url=new URL(req.url());let json={};const body=req.method()==='POST'?req.postDataJSON():null;
  if(url.pathname==='/api/sessao'){sessaoConsultas++;json={csrf:'ficticio',modo,contexto,demo:true,atendimento:modo==='equipe',coleta:true};}
  else if(url.pathname==='/api/entrar')modo='equipe';
  else if(url.pathname==='/api/clinico/acesso')json={nome:'Profissional fictícia'};
  else if(url.pathname==='/api/clinico/safeid')json={habilitado:false};
  else if(url.pathname==='/api/posto/modelos-documento')json=[{id:1,nome:'Modelo fictício',tipo:'Receita',corpo:'Texto de modelo fictício',itens:[]}];
  else if(url.pathname==='/api/clinico/dia')json={data:'2026-09-16',profissional:registro.profissional,horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples',finalizado:registro.agendamento.finalizado}]};
  else if(url.pathname.endsWith('/pdf')){await route.fulfill({contentType:'application/pdf',body:await readFile('ferramentas/fixtures/infusao-ficticia.pdf')});return;}
  else if(url.pathname.endsWith('/materiais'))json={conferido:false,semConsumo:false,itens:[{itemId:12,nome:'Material fictício',codigoInterno:'MAT-12',unidade:'un',saldo:100,exigirLote:true}]};
  else if(url.pathname.endsWith('/salvar')){
    salvos.push(body);registro.evolucao={...body.evolucao,id:8,versao:'salva'};registro.agendamento.finalizado=body.concluirAoSalvar;
    if(perderResposta){perderResposta=false;await route.abort();return;}
    json={evolucaoId:8,versao:'salva',finalizado:body.concluirAoSalvar,guias:1,avisos:[]};
  }
  else if(url.pathname.endsWith('/modelos-mapa')){registro.protocolos.push({id:5,nome:body.nome,descricao:body.mapa.observacoes,pontos:body.mapa.pontos});json={id:5};}
  else if(url.pathname.endsWith('/documentos')){
    documentoEnviado=body;registro.infusoes.push({id:9,numero:'TESTE/9',data:'2026-09-16',tipo:'Infusão',agendamentoId:registro.agendamento.id,proprio:true,situacao:'Rascunho',itens:[{descricao:body.texto,diluente:body.diluente,tempoInfusao:body.tempoInfusao}]});json={id:9,tipo:'infusao'};
  }
  else if(url.pathname.includes('/atendimentos/'))json=registro;
  else throw new Error('Rota não prevista: '+url.pathname);
  await route.fulfill({json});
});
async function responsivo(){
  for(const width of [320,820,1180]){
    await page.setViewportSize({width,height:1000});
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Cabe em '+width+'px, fonte 200%');
    await page.evaluate(()=>document.documentElement.style.fontSize='');
  }
  await page.setViewportSize({width:820,height:1180});
}
async function acessivel(){const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);}
async function alternar(){
  const consultas=sessaoConsultas;
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.locator('#protecao').isVisible(),true);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(()=>!document.body.classList.contains('protegido'));
  assert.ok(sessaoConsultas>consultas);
}
try{
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);await page.locator('#login').waitFor();await responsivo();await acessivel();
  await page.getByLabel('Usuário',{exact:true}).fill('profissional.ficticia');await page.getByLabel('Senha',{exact:true}).fill('senha-ficticia');await page.getByRole('button',{name:'Entrar no consultório'}).click();
  await page.getByRole('button',{name:'Atender'}).waitFor();await responsivo();await acessivel();
  await page.getByRole('button',{name:'Atender'}).click();await page.getByRole('button',{name:'Copiar última evolução'}).waitFor();
  await page.getByRole('button',{name:'Copiar última evolução'}).click();
  assert.equal(await page.locator('textarea[data-campo=textoEvolucao]').inputValue(),registro.historico[0].textoEvolucao);
  await page.getByLabel('EVA antes, de zero a dez').fill('6');
  await alternar();assert.equal(await page.getByLabel('EVA antes, de zero a dez').inputValue(),'6');
  await page.getByRole('tab',{name:'Mapa corporal',exact:true}).click();await page.getByText('Adicionar ponto pelo teclado',{exact:true}).click();
  await page.getByLabel('Ponto (opcional)',{exact:true}).fill('IG4');await page.getByRole('button',{name:'Adicionar ponto',exact:true}).click();
  assert.equal(await page.locator('circle.ponto').count(),1);await responsivo();await acessivel();
  await page.getByRole('button',{name:'Guardar pontos como modelo'}).click();await page.getByLabel('Nome do modelo').fill('Modelo fictício');await page.getByRole('button',{name:'Guardar modelo',exact:true}).click();
  await page.getByText('Modelo de pontos guardado para este paciente.').waitFor();
  await page.getByRole('tab',{name:'Prescrições e documentos'}).click();
  await page.locator('[data-acao=copiar-documento][data-id="41"]').click();
  assert.equal(await page.locator('#tipo-documento').inputValue(),'receita');
  for(const texto of ['Receita fictícia','Item fictício','Posologia original','Quantidade: 2 unidades','Observação original'])assert.ok((await page.locator('#texto-documento').inputValue()).includes(texto));
  await page.getByRole('button',{name:'Voltar',exact:true}).click();
  assert.match(await page.locator('.documento-linha').filter({has:page.locator('[data-id="42"]')}).innerText(),/ · Assinado/);
  await page.locator('[data-acao=copiar-documento][data-id="42"]').click();
  assert.equal(await page.locator('#tipo-documento').inputValue(),'infusao');
  assert.equal(await page.getByLabel('Via de administração').inputValue(),'2');
  assert.equal(await page.getByLabel('Diluente',{exact:true}).inputValue(),'');
  assert.equal(await page.getByLabel('Tempo de infusão').inputValue(),'');
  assert.equal(await page.getByText(/Os itens suspensos na prescrição anterior não foram copiados/).isVisible(),true);
  assert.equal((await page.locator('#texto-documento').inputValue()).includes('Item suspenso fictício'),false);
  assert.equal(await page.locator('#dose-modelo').inputValue(),'Dose original');assert.equal(await page.locator('#hora-modelo').inputValue(),'10:30');assert.equal(await page.locator('#sn-modelo').isChecked(),true);assert.equal(await page.locator('.indicacao').inputValue(),'Indicação original');assert.equal(await page.locator('#cuidados-modelo').inputValue(),'Cuidado original');
  await page.getByRole('button',{name:'Voltar',exact:true}).click();
  await page.getByRole('button',{name:'Nova prescrição'}).click();
  await page.locator('#tipo-documento').selectOption('infusao');await page.locator('#texto-documento-editor').fill('Texto fictício\nSegunda linha');
  assert.equal(await page.getByLabel('Diluente',{exact:true}).inputValue(),'SF 0,9%');assert.equal(await page.getByLabel('Tempo de infusão').inputValue(),'1h');await responsivo();await acessivel();
  await page.getByRole('button',{name:'Emitir documento',exact:true}).click();await page.locator('[data-acao=abrir-pdf][data-tipo=infusao][data-id="9"]').waitFor();
  assert.equal(documentoEnviado.tipo,'infusao');assert.equal(documentoEnviado.via,0);assert.equal(documentoEnviado.texto,'Texto fictício\nSegunda linha');assert.equal(await page.getByRole('button',{name:'Assinar com SafeID'}).isDisabled(),true);
  await page.getByRole('button',{name:'Salvar sessão',exact:true}).click();
  await page.getByRole('heading',{name:'Quais materiais foram usados?'}).waitFor();
  await page.getByRole('button',{name:'Confirmar materiais e salvar',exact:true}).click();
  await page.getByText('Informe os materiais usados ou marque que não houve consumo.',{exact:true}).waitFor();
  await page.locator('[data-quantidade]').fill('2,125');await page.locator('[data-lote]').fill('L-1');
  await page.getByLabel('Buscar produto ou código').fill('sem resultado');
  await responsivo();
  await page.getByRole('button',{name:'Confirmar materiais e salvar',exact:true}).click();await page.getByText(/Não foi possível confirmar o envio/).waitFor();
  await page.getByRole('button',{name:'Confirmar materiais e salvar',exact:true}).click();await page.getByText('Sessão salva e concluída. 1 guia(s) aplicável(is).',{exact:true}).waitFor();
  assert.equal(salvos[0].idempotencia,salvos[1].idempotencia);assert.equal(salvos[1].evolucao.mapa.pontos.length,1);assert.equal(salvos[1].evolucao.evaAntes,6);
  assert.equal(await page.locator('[data-acao=finalizar]').count(),0);
  assert.equal(await page.getByRole('button',{name:'Salvar sessão',exact:true}).count(),0);
  assert.equal(salvos.at(-1).concluirAoSalvar,true);
  assert.deepEqual(salvos.at(-1).consumo,{materiais:[{itemId:12,quantidade:2.125,lote:'L-1'}],semConsumo:false});
  assert.equal(registro.agendamento.finalizado,true);
  await page.getByRole('tab',{name:'Prescrições e documentos'}).click();await page.locator('[data-acao=abrir-pdf][data-tipo=infusao][data-id="9"]').click();
  await page.getByText('Página 1 de 1',{exact:true}).waitFor();assert.equal(await page.locator('canvas.pdf-pagina').count(),1);assert.equal(await page.locator('iframe').count(),0);
  // A guia não espera a enfermagem; a pendência continua visível após concluir.
  registro.agendamento.finalizado=false;registro.pendenciaConclusao='Evolução de enfermagem pendente na sessão original.';
  await page.reload();await page.getByRole('button',{name:'Atender'}).click();
  await page.getByText(registro.pendenciaConclusao,{exact:true}).waitFor();
  assert.equal(await page.locator('[data-acao=finalizar]').count(),0);
  await page.getByRole('button',{name:'Salvar sessão',exact:true}).click();
  await page.getByLabel('Confirmo que não houve consumo de materiais nesta sessão').check();
  await page.getByRole('button',{name:'Confirmar materiais e salvar',exact:true}).click();
  await page.getByText('Sessão salva e concluída. 1 guia(s) aplicável(is).',{exact:true}).waitFor();
  assert.equal(salvos.at(-1).finalizar,false);
  assert.equal(salvos.at(-1).houveEnfermagem,null);assert.equal(salvos.at(-1).concluirAoSalvar,true);assert.equal(registro.agendamento.finalizado,true);await page.getByText(registro.pendenciaConclusao,{exact:true}).waitFor();
  modo='paciente';await alternar();await page.getByRole('button',{name:'Entrar no consultório'}).waitFor();
  assert.equal(await page.getByText(registro.paciente.nome,{exact:true}).count(),0);assert.equal(await page.locator('textarea').count(),0);assert.equal(await page.locator('canvas').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(erros,[]);
  console.log('Consultório: cópia, mapa, modelo, emissão, reenvio, conclusão, privacidade, 320–1180 px, fonte 200% e WCAG passaram.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
