import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:820,height:1180},hasTouch:true}),page=await context.newPage();
let enfermagem=false,modo='entrada',perder=true;const erros=[],emissoes=[],checagens=[];
const ficha={paciente:{id:1,nome:'Paciente fictício <script>teste</script>',dataNascimento:'1980-03-12',convenioNome:'Convênio fictício'},podeAtender:true,podePrescrever:true,podeExecutar:false,pagina:0,mais:false,sessoes:[],evolucoes:[],documentos:[],infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem:[]};
const infusao={id:7,numero:'FICTICIO/7',data:'2026-09-16',pacienteId:1,paciente:'Paciente fictício',nascimento:'1980-03-12',situacao:'Assinada',versao:'original',execucaoCompleta:false,exigeAssinaturaEletronicaDaExecucao:true,execucaoAssinadaEletronicamente:false,alergias:[],itens:[{id:10,descricao:'Item fictício sem valor assistencial',via:'Endovenosa',diluente:'SF 0,9%',tempoInfusao:'1h',situacao:'Pendente'}]};
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,body=req.method()==='POST'?req.postDataJSON():null;let json={};
  if(p==='/api/sessao')json={csrf:'teste',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:false};
  else if(p==='/api/entrar')modo='equipe';
  else if(p==='/api/sair')modo='entrada';
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictício',atender:!enfermagem,prescrever:!enfermagem,enfermagem,modalidades:[{codigo:0,nome:'Acupuntura'}]};
  else if(p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/clinico/dia')json={profissional:'Profissional fictício',horarios:[]};
  else if(p==='/api/posto/pacientes/buscar'){assert.equal(u.search,'');assert.equal(body.busca,'Paciente');json=[{id:1,nome:ficha.paciente.nome,nascimento:'1980-03-12'}];}
  else if(p==='/api/posto/pacientes/1')json={...ficha,podeAtender:!enfermagem,podePrescrever:!enfermagem,podeExecutar:enfermagem};
  else if(p==='/api/posto/pacientes/1/documentos'){
    emissoes.push(body);if(perder){perder=false;await route.abort();return;}
    ficha.documentos=[{id:8,numero:'FICTICIO/8',tipo:'Receita',corpo:body.texto,data:'2026-09-16',proprio:true,itens:[]}];json={id:8,tipo:'documento'};
  }
  else if(p==='/api/posto/infusoes')json={pagina:0,mais:false,itens:[{...infusao,pendentes:1}]};
  else if(p==='/api/posto/infusoes/7')json=infusao;
  else if(p==='/api/posto/infusoes/7/checar'){
    checagens.push(body);infusao.versao='checado';infusao.execucaoCompleta=true;infusao.itens[0].checagem={situacao:'Realizado',hora:body.hora,executanteNome:'Enfermeira fictícia',executanteConselho:'COREN fictício'};infusao.itens[0].situacao='Realizado';
  }
  else if(p==='/api/posto/infusoes/7/encerrar'){assert.equal(body.versao,'checado');infusao.situacao='Encerrada';}
  else throw new Error('Rota inesperada '+p);
  await route.fulfill({json});
});
async function validar(){
  for(const width of [320,820,1180]){
    await page.setViewportSize({width,height:1180});await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Largura '+width);
    await page.evaluate(()=>document.documentElement.style.fontSize='');
  }
  await page.setViewportSize({width:820,height:1180});
  assert.deepEqual((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
}
async function entrar(){await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticio');await page.getByRole('button',{name:'Entrar no consultório'}).click();}
try{
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);await entrar();
  await page.locator('#nav-pacientes').click();await page.getByLabel('Nome ou documento do paciente').fill('Paciente');await page.getByRole('button',{name:'Buscar paciente'}).click();
  await page.getByRole('button',{name:'Abrir ficha'}).click();await page.getByRole('heading',{name:ficha.paciente.nome,exact:true}).waitFor();await validar();
  assert.equal(await page.locator('#conteudo script').count(),0);
  await page.getByRole('button',{name:'Emitir documento',exact:true}).click();await page.locator('#texto-documento').fill('Receituário fictício\nTexto livre completo');
  await page.locator('#dialogo').getByRole('button',{name:'Emitir documento',exact:true}).click();await page.getByText(/Não foi possível confirmar o envio/).waitFor();
  await page.locator('#dialogo').getByRole('button',{name:'Emitir documento',exact:true}).click();await page.getByRole('button',{name:'Abrir PDF'}).waitFor();
  assert.equal(emissoes[0].idempotencia,emissoes[1].idempotencia);assert.equal(emissoes[1].texto,'Receituário fictício\nTexto livre completo');await validar();
  await page.locator('#sair').click();await page.locator('#login').waitFor();enfermagem=true;await entrar();
  await page.getByRole('heading',{name:'Infusões pendentes',exact:true}).waitFor();await validar();await page.getByRole('button',{name:'Abrir infusão'}).click();
  await page.getByRole('button',{name:'Registrar execução',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Encerrar execução',exact:true}).isDisabled(),true);await validar();
  await page.getByRole('button',{name:'Registrar execução',exact:true}).click();
  assert.equal(await page.getByLabel('Situação',{exact:true}).inputValue(),'');assert.equal(await page.getByLabel('Horário em que ocorreu').inputValue(),'');
  await page.getByRole('button',{name:'Salvar registro'}).click();assert.equal(checagens.length,0);
  await page.getByLabel('Situação',{exact:true}).selectOption('0');await page.getByLabel('Horário em que ocorreu').fill('10:15');
  await page.getByLabel('Conferi paciente, prescrição e alergias').check();await validar();await page.getByRole('button',{name:'Salvar registro'}).click();
  await page.getByRole('button',{name:'Retificar registro'}).waitFor();assert.equal(checagens[0].hora,'10:15:00');assert.equal(checagens[0].confirmouAlergia,true);
  await page.getByRole('button',{name:'Encerrar execução',exact:true}).click();await page.locator('#dialogo').getByRole('button',{name:'Encerrar execução',exact:true}).click();
  await page.getByRole('button',{name:'Assinar execução com SafeID'}).waitFor();assert.equal(await page.getByRole('button',{name:'Assinar execução com SafeID'}).isDisabled(),true);
  await page.getByRole('button',{name:'Ficha completa'}).click();await page.getByRole('heading',{name:ficha.paciente.nome,exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Atender agora',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Emitir documento',exact:true}).count(),0);
  assert.deepEqual(erros,[]);console.log('Posto: ficha, receita avulsa, envio repetido, enfermagem, responsividade e acessibilidade aprovados.');
}catch(e){console.error({erros,tela:await page.locator('#dialogo').innerText()});throw e;}finally{await browser.close();server.close();}
