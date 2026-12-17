// Homologação de 11/12/2026, área clínica — reproduz dois achados no posto:
// R9-A1: o 2º "Atender agora" do mesmo paciente reenviava a MESMA chave de idempotência
//        e o servidor devolvia o atendimento anterior (já concluído) em vez de um novo.
// R1-A3: "Arquivar" um modelo de evolução fechava a pergunta e não mandava nada ao servidor.
// R1-A2: EVA 5.5 mostrava "Não foi possível concluir. Tente novamente." (tentar de novo nunca resolve).
// R9-A6: "Mais antigos" no fim de um histórico longo deixava a tela lá embaixo, no fim da página nova.
// R6-B1: evolução de sessão concluída corrigida pelo autor aparece no histórico com a marca
//        "Corrigida · corrigida por … em …" (o PDF tem a mesma marca, testada no Clinica).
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
const atendimento=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
const browser=await chromium.launch(),page=await (await browser.newContext({viewport:{width:1366,height:900}})).newPage();
page.setDefaultTimeout(15000);
let modo='entrada';const chaves=[],erros=[],modelosGravados=[],salvos=[];
let modelosEvolucao=[{id:3,nome:'Modelo fictício',textoEvolucao:'Texto fictício',compartilhado:false,versao:'v1'}];
const ficha={paciente:{id:1,nome:'Paciente fictício',dataNascimento:'1980-03-12',convenioNome:'Particular'},podeAtender:true,podePrescrever:false,podeExecutar:false,pagina:0,mais:false,sessoes:[],documentos:[],infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem:[],
  evolucoes:[{id:41,data:'2026-12-10',profissional:'Médica fictícia',textoEvolucao:'Texto corrigido fictício',evaAntes:7,evaDepois:3},{id:42,data:'2026-12-09',profissional:'Médica fictícia',textoEvolucao:'Sem correção',evaAntes:5,evaDepois:2},...Array.from({length:23},(_,i)=>({id:60+i,data:'2026-12-01',profissional:'Médica fictícia',textoEvolucao:'Linha fictícia\n'.repeat(40)}))],
  correcoes:[{evolucaoId:41,quantas:1,texto:'corrigida por hml.medica em 11/12/2026 08:30'}]};
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,body=req.method()==='POST'?req.postDataJSON():null;let json={};
  if(p==='/api/sessao')json={csrf:'teste',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:true};
  else if(p==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictício',atender:true,prescrever:false,enfermagem:false,modalidades:[{codigo:0,nome:'Acupuntura'}]};
  else if(p==='/api/clinico/dia')json={profissional:'Profissional fictício',horarios:[]};
  else if(p==='/api/clinico/a1'||p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/posto/modelos-evolucao'&&req.method()==='GET')json=modelosEvolucao;
  else if(p==='/api/posto/modelos-evolucao'){modelosGravados.push(body);if(body.ativo===false)modelosEvolucao=[];json={id:3,versao:'v2'};}
  else if(p==='/api/posto/pacientes/buscar')json=[{id:1,nome:ficha.paciente.nome,nascimento:'1980-03-12'}];
  else if(p==='/api/posto/pacientes/1'){const pagina=Number(new URL(req.url()).searchParams.get('pagina')||0);json=pagina===0?{...ficha,mais:true}:{...ficha,pagina,mais:false,correcoes:[],evolucoes:Array.from({length:25},(_,i)=>({id:100+i,data:'2026-11-01',profissional:'Médica fictícia',textoEvolucao:'Linha fictícia\n'.repeat(40)}))};}
  else if(p==='/api/posto/pacientes/1/atender'){assert.ok(body.idempotencia,'o atendimento leva chave de idempotência');chaves.push(body.idempotencia);json={agendamentoId:3,existente:false};}
  else if(/^\/api\/clinico\/atendimentos\/3$/.test(p))json=atendimento;
  else if(p==='/api/clinico/atendimentos/3/salvar'){salvos.push(body);await route.fulfill({status:400,json:{}});return;}
  await route.fulfill({json});
});
async function abrirFicha(){
  await page.locator('#nav-pacientes').click();
  const sair=page.getByRole('button',{name:'Sair sem salvar',exact:true});
  if(await sair.waitFor({timeout:1500}).then(()=>true,()=>false))await sair.click();
  await page.getByLabel('Nome ou documento do paciente').fill('Paciente');
  await page.getByRole('button',{name:'Buscar paciente'}).click();
  await page.getByRole('button',{name:'Abrir ficha'}).first().click();
  await page.getByRole('heading',{name:ficha.paciente.nome,exact:true}).waitFor();
}
async function atenderAgora(){
  await page.getByRole('button',{name:'Atender agora',exact:true}).click();
  await page.getByRole('button',{name:'Iniciar atendimento',exact:true}).click();
}
try{
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticio');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('heading',{name:'Meu dia',exact:true}).waitFor();

  // R6-B1 — a marca de correção aparece só na evolução corrigida
  await abrirFicha();
  await page.getByRole('tab',{name:'Histórico clínico'}).click();
  const itens=page.locator('.historico-item');
  await itens.first().waitFor();
  assert.match(await itens.nth(0).locator('.aviso-correcao').innerText(),/Corrigida · corrigida por hml\.medica em 11\/12\/2026 08:30/);
  assert.equal(await itens.nth(1).locator('.aviso-correcao').count(),0,'evolução sem correção não leva a marca');
  // R9-A6 — trocar de página leva ao começo da página nova
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
  assert.ok(await page.evaluate(()=>scrollY>innerHeight*2),'quem lê chega ao fim da página antes de trocar');
  await page.getByRole('button',{name:'Mais antigos'}).click();
  await page.getByText('Página 2',{exact:false}).waitFor();
  assert.ok(await page.locator('.abas[aria-label="Ficha do paciente"]').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;}),'as abas da ficha ficam à vista na página nova');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight*3),'a página 2 é longa o bastante para o teste valer');
  await page.getByRole('button',{name:'Mais antigos'}).scrollIntoViewIfNeeded();
  await page.getByRole('button',{name:'Mais recentes'}).click();
  await page.locator('.aviso-correcao').first().waitFor();

  // R9-A1 — dois "Atender agora" seguidos são dois pedidos distintos
  await atenderAgora();
  await page.waitForFunction(()=>!document.querySelector('#dialogo')?.open);
  assert.equal(chaves.length,1);
  // R1-A2 — EVA fracionada é recusada na tela, dizendo o que corrigir, sem ir ao servidor
  await page.getByLabel('EVA antes, de zero a dez').fill('5.5');
  await page.getByRole('button',{name:'Salvar e concluir atendimento'}).click();
  await page.getByText('Dor (EVA) antes: use um número inteiro de 0 a 10.').waitFor();
  assert.equal(salvos.length,0,'a EVA inválida não vai ao servidor');
  await page.getByLabel('EVA antes, de zero a dez').fill('5');
  await abrirFicha();
  await atenderAgora();
  await page.waitForFunction(()=>!document.querySelector('#dialogo')?.open);
  assert.equal(chaves.length,2);
  assert.notEqual(chaves[0],chaves[1],'o 2º "Atender agora" não pode reenviar a chave do 1º');
  // R1-A3 — arquivar o modelo de evolução chega ao servidor e tira o modelo da lista
  await page.locator('#nav-modelos').click();await page.getByRole('heading',{name:'Modelos',exact:true}).waitFor();
  await page.getByRole('button',{name:'Editar',exact:true}).click();
  await page.getByRole('button',{name:'Arquivar',exact:true}).click();
  await page.locator('#confirmar').click();
  await page.getByText('Modelo arquivado.').waitFor();
  assert.equal(modelosGravados.length,1,'o Arquivar manda o pedido');
  assert.equal(modelosGravados[0].ativo,false);
  assert.equal(await page.getByRole('button',{name:'Editar',exact:true}).count(),0,'o modelo sai da lista');
  // QA #63 — data vazia na agenda diz o que fazer (e mantém a data), em vez de "Não foi possível concluir"
  await page.locator('#meu-dia').click();await page.locator('#data-agenda').waitFor();
  const dataAntes=await page.locator('#data-agenda').inputValue();
  await page.locator('#data-agenda').fill('');
  await page.getByText('Escolha uma data para ver a agenda.').waitFor();
  assert.equal(await page.locator('#data-agenda').inputValue(),dataAntes,'a data anterior volta ao campo');
  assert.equal(await page.getByText('Não foi possível concluir. Tente novamente.').count(),0);
  // QA #63 — Sair pede confirmação, como na Gestão, e só sai ao confirmar
  await page.locator('#sair').click();
  await page.getByText('Sua sessão no portal será encerrada.').waitFor();
  await page.getByRole('button',{name:'Voltar',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#dialogo')?.open);
  assert.equal(await page.locator('#sair').isVisible(),true,'Voltar mantém a sessão');
  assert.deepEqual(erros,[]);
  console.log('Posto: R6-B1, R9-A1, R9-A6, R1-A2, R1-A3, data vazia e Sair conferidos.');
}finally{await browser.close();server.close();}
