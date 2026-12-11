// O fluxo do Receituário de Controle Especial em TODOS os documentos (nov/2026). Somente dados fictícios e API simulada:
// não chama o provedor nem assina. Cobre: emitir sem assinar abre o PDF sozinho (o "Imprimir" fica DENTRO do
// visualizador, nunca como passo); a receita sem endereço pede o dado no diálogo de assinatura, pela MESMA regra do
// desktop (faltasPaciente), e o mesmo "Continuar assinatura" grava na ficha, assina e abre o PDF assinado.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
registro.documentos=[{id:91,numero:'TESTE/91',data:'2026-11-25',tipo:'Receita',proprio:true,agendamentoId:registro.agendamento.id,corpo:'Medicamento fictício',assinadoEm:null}];
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),page=await (await browser.newContext({viewport:{width:1280,height:900}})).newPage();
const erros=[],pdfs=[],pacientes=[],emitidos=[];let endereco=null,assinaturas=0;
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,body=req.method()==='POST'?req.postDataJSON():null;
  let json={};
  if(p==='/api/sessao')json={csrf:'ficticio',modo:'equipe',contexto:'teste',demo:true,atendimento:true,coleta:false};
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictícia',atender:true,prescrever:true};
  else if(p==='/api/clinico/atividade')json={};
  else if(p==='/api/clinico/a1')json={habilitado:true,cadastrado:true,titular:'Profissional fictícia',validoAte:'2027-01-01'};
  else if(p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/clinico/receituario-controle-especial/termos')json={termos:[]};
  else if(p==='/api/posto/modelos-documento')json=[];
  else if(p==='/api/posto/pendencias')json={sessoes:[],documentos:[],recepcao:[]};
  else if(p==='/api/posto/infusoes')json={pagina:0,mais:false,total:0,itens:[]};
  else if(p==='/api/clinico/dia')json={data:'2026-11-25',profissional:registro.profissional,horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples',finalizado:false}]};
  else if(p.endsWith('/assinatura/endereco'))json={precisaEndereco:!endereco,controleEspecial:false,faltasComprador:[],faltasPaciente:endereco?[]:[{chave:'endereco',rotulo:'Endereço completo'}],motivoPaciente:'A receita sai com o endereço residencial do paciente. Complete na ficha:',ufs:['RJ','SP']};
  else if(p.endsWith('/assinatura/paciente')){pacientes.push(body);endereco=body.endereco;await route.fulfill({status:204});return;}
  else if(p.endsWith('/a1')&&body)json={id:'autorizacao-ficticia',titular:'Profissional fictícia',documento:'Receita nº TESTE/91'};
  else if(p.endsWith('/a1/autorizacao-ficticia/assinar')){assinaturas++;registro.documentos[0].assinadoEm='2026-11-25T10:00:00';json={estado:'concluido'};}
  else if(/\/documento\/\d+\/pdf$/.test(p)){pdfs.push(p);await route.fulfill({contentType:'application/pdf',body:await readFile('ferramentas/fixtures/infusao-ficticia.pdf')});return;}
  else if(p.endsWith('/documentos')&&body){emitidos.push(body);registro.documentos.unshift({id:92,numero:'TESTE/92',data:'2026-11-25',tipo:'Atestado',proprio:true,agendamentoId:registro.agendamento.id,corpo:body.texto,assinadoEm:null});json={id:92,tipo:'documento',numero:'TESTE/92'};}
  else if(p.includes('/atendimentos/'))json=registro;
  else throw new Error('Rota fictícia não prevista: '+p);
  await route.fulfill({json});
});
const visualizadorAberto=async()=>{await page.locator('#pdf-paginas').waitFor();await page.getByRole('button',{name:'Imprimir PDF'}).waitFor();};
try{
  await mkdir('artifacts',{recursive:true});
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.getByRole('button',{name:'Atender',exact:true}).click();
  await page.getByRole('tab',{name:'Prescrições e documentos'}).click();

  // 1. Emitir SEM assinar (atestado): o PDF abre sozinho — imprimir é opção dentro dele.
  await page.getByRole('button',{name:'Nova prescrição'}).click();
  await page.locator('#tipo-documento').selectOption('atestado');
  // R1-D7: o editor do atestado não se chama "Prescrição em texto livre".
  assert.equal(await page.locator('#texto-documento-editor').getAttribute('aria-label'),'Texto do atestado');
  assert.equal(await page.locator('#rotulo-texto-documento').innerText(),'Texto do atestado');
  await page.locator('#texto-documento-editor').fill('Atesto, para os devidos fins, comparecimento fictício.');
  await page.locator('#emitir-documento').click();
  await visualizadorAberto();
  assert.deepEqual(pdfs,[`/api/clinico/atendimentos/${registro.agendamento.id}/documento/92/pdf`],'emitiu, pediu a via e abriu');
  await page.screenshot({path:'artifacts/pdf-abre-ao-emitir.png'});
  await page.locator('#dialogo [data-fechar]').first().click();

  // 2. Receita sem endereço: o diálogo de assinatura pede o dado (a mesma regra do desktop) e o MESMO botão grava e assina.
  await page.locator('[data-acao="assinar"][data-id="91"]').click();
  await page.getByLabel('Endereço completo',{exact:true}).waitFor();
  await page.getByText(/A receita sai com o endereço residencial do paciente/).waitFor();
  await page.locator('#confirmar-prescricao').check();
  await page.locator('#autorizar-a1').click();
  await page.getByText('Preencha os dados do paciente que faltam.',{exact:true}).waitFor();
  assert.equal(pacientes.length,0);
  await page.getByLabel('Endereço completo',{exact:true}).fill('Rua Fictícia, 10, Centro');
  await page.locator('#autorizar-a1').click();
  await page.locator('#a1-senha-assinar').fill('senha-ficticia');
  await page.locator('#a1-confirmar').click();

  // 3. Assinou: o PDF assinado abre sozinho.
  await visualizadorAberto();
  assert.deepEqual(pacientes,[{endereco:'Rua Fictícia, 10, Centro'}],'gravou só o endereço, pela rota de todos os papéis');
  assert.equal(assinaturas,1);
  assert.ok(pdfs.at(-1).endsWith('/documento/91/pdf'),'o PDF que abriu é o do documento assinado');
  await page.screenshot({path:'artifacts/pdf-abre-ao-assinar.png'});
  assert.deepEqual(erros,[]);
  console.log('PDF abre sozinho: ao emitir sem assinar e ao assinar; dados do paciente pela regra de todos os papéis, num botão só.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
