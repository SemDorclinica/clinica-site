// Rodada 2 da homologação de 11/12/2026, área clínica (Atrapalha e Detalhes), com contrato simulado:
// R9-A3: o Meu dia cheio tem busca pelo nome (sem acento) e "a concluir" primeiro.
// R9-A4: a primeira tela mostra uma barra de espera (rede lenta).
// R5-D10/R4-1: janela com algo digitado pergunta antes de fechar (Voltar, ✕ e Esc).
// R1-D16: as Pendências lembram a prescrição de infusão em rascunho e levam à Fila de infusões.
// R5-D11: a fila da médica diz quantos registros externos aguardam a enfermagem.
// Dez/2026: o resumo da sessão não fala de guia (o dono: "Qualquer menção a guia não precisa"). Dados fictícios.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {resumoFaturamento} from '../portal/profissional/confirmacoes.js';
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)&&!['/portal.js','/portal.css'].includes(file)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),page=await (await browser.newContext({viewport:{width:1024,height:768}})).newPage();
page.setDefaultTimeout(15000);
let modo='entrada';const erros=[];
const nomes=['Ângela Fictícia','Bruno Fictício','Célia Fictícia','Davi Fictício','Érica Fictícia','Fábio Fictício','Gil Fictício','Hélio Fictício','Íris Fictícia','João Fictício'];
const horarios=nomes.map((nome,i)=>({id:100+i,pacienteId:200+i,nome,dataHora:`2026-12-11T${String(8+i).padStart(2,'0')}:00:00`,modalidade:0,nascimento:'1980-01-01',finalizado:i<4}));
const ficha={paciente:{id:1,nome:'Paciente fictício',dataNascimento:'1980-03-12',convenioNome:'Particular'},podeAtender:true,podePrescrever:true,podeExecutar:false,pagina:0,mais:false,sessoes:[],documentos:[],infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem:[],evolucoes:[],correcoes:[]};
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;let json={};
  if(p==='/api/sessao')json={csrf:'teste',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:true};
  else if(p==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
  else if(p==='/api/clinico/acesso')json={nome:'Médica fictícia',atender:true,prescrever:true,enfermagem:false,modalidades:[{codigo:0,nome:'Acupuntura'}]};
  else if(p==='/api/clinico/dia')json={profissional:'Médica fictícia',horarios};
  else if(p==='/api/clinico/a1'||p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/posto/pendencias')json={pagina:0,desde:'2026-09-12',ate:'2026-12-11',mais:false,maisDocumentos:false,sessoes:[],documentos:[],rascunhosInfusao:1,recepcao:[]};
  else if(p==='/api/posto/infusoes')json={pagina:0,etapa:null,mais:false,total:0,resumo:{execucaoEnfermagem:0,assinaturaEnfermagem:0,assinaturaMedica:0,devolvidasEnfermagem:0,registroPendente:0,rascunhosMedicos:0,externasAguardandoEnfermagem:2},itens:[]};
  else if(p==='/api/posto/pacientes/buscar')json=[{id:1,nome:ficha.paciente.nome,nascimento:'1980-03-12'}];
  else if(p==='/api/posto/pacientes/1')json=ficha;
  await route.fulfill({json});
});
try{
  // Dez/2026 — o resumo da sessão mostra convênio, avisos e cobrança; as guias que a API ainda manda não aparecem
  const resumo=resumoFaturamento({previa:true,convenioNome:'Convênio fictício',avisos:['Carteirinha não informada.'],guias:[{tipo:'Acupuntura',ordem:'Primeiro',situacao:'Aberto'}]},t=>String(t),d=>d,h=>h);
  assert.match(resumo,/Convênio desta sessão/);assert.match(resumo,/Carteirinha não informada/);
  assert.doesNotMatch(resumo,/guia/i,'nenhuma menção a guia no resumo da sessão');
  // R9-A4 — antes do JavaScript, a tela já mostra a barra de espera
  const html=await readFile('portal/profissional/index.html','utf8');
  assert.match(html,/class="barra-espera"/);assert.match(html,/A conexão está lenta/);
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  // R9-A4 (reteste 12/12/2026) — a barra tem COR de verdade: trilho e faixa não podem ficar transparentes
  const coresDaBarra=await page.evaluate(()=>{const b=document.createElement('span');b.className='barra-espera';document.body.append(b);
    const r={trilho:getComputedStyle(b).backgroundColor,faixa:getComputedStyle(b,'::after').backgroundColor,altura:b.getBoundingClientRect().height};b.remove();return r;});
  for(const [parte,cor] of Object.entries({trilho:coresDaBarra.trilho,faixa:coresDaBarra.faixa}))
    assert.ok(cor&&cor!=='transparent'&&!/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(cor),`barra de espera transparente na parte ${parte} (${cor})`);
  assert.notEqual(coresDaBarra.trilho,coresDaBarra.faixa,'a faixa se distingue do trilho');
  assert.ok(coresDaBarra.altura>=4,'a barra tem altura');
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticio');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('heading',{name:'Meu dia',exact:true}).waitFor();
  // R9-A3 — "a concluir" primeiro e busca sem acento
  const visiveis=()=>page.locator('ol.agenda > li:not([hidden]) h2').allInnerTexts();
  assert.equal((await visiveis())[0],'Érica Fictícia','o primeiro a concluir abre a lista');
  await page.getByLabel('Buscar paciente no dia').fill('angela');
  assert.deepEqual(await visiveis(),['Ângela Fictícia']);
  await page.getByLabel('Ordem e filtro').selectOption('concluir');
  assert.deepEqual(await visiveis(),[]);
  assert.ok(await page.locator('#agenda-sem-resultado').isVisible(),'diz que nada combina com a busca');
  await page.getByLabel('Buscar paciente no dia').fill('');
  assert.equal((await visiveis()).length,6);
  await page.getByLabel('Ordem e filtro').selectOption('horario');
  assert.equal((await visiveis())[0],'Ângela Fictícia');
  // R1-D16 — rascunho de infusão nas Pendências
  await page.locator('#nav-pendencias').click();
  await page.getByText('1 prescrição de infusão em rascunho').waitFor();
  // R5-D11 — a fila vazia diz o que está a caminho (o botão das Pendências leva até ela)
  await page.getByRole('button',{name:'Abrir a Fila de infusões'}).click();
  await page.getByText('2 registros externos da enfermagem com o seu nome aguardam a assinatura da enfermagem').waitFor();
  // R5-D10 / R4-1 — janela com texto digitado pergunta antes de fechar
  await page.locator('#nav-pacientes').click();
  await page.getByLabel('Nome ou documento do paciente').fill('Paciente');
  await page.getByRole('button',{name:'Buscar paciente'}).click();
  await page.getByRole('button',{name:'Abrir ficha'}).first().click();
  await page.getByRole('heading',{name:ficha.paciente.nome,exact:true}).waitFor();
  await page.getByRole('button',{name:'Atender agora',exact:true}).click();
  await page.getByLabel('Observação do atendimento').fill('Texto fictício que ainda não foi salvo');
  await page.locator('#dialogo').getByRole('button',{name:'Voltar',exact:true}).click();
  await page.getByText('O que você preencheu nesta janela ainda não foi salvo. Descartar?').waitFor();
  await page.getByRole('button',{name:'Continuar preenchendo'}).click();
  assert.equal(await page.getByLabel('Observação do atendimento').inputValue(),'Texto fictício que ainda não foi salvo');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Descartar',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#dialogo')?.open);
  // janela sem nada digitado fecha direto
  await page.getByRole('button',{name:'Atender agora',exact:true}).click();
  await page.locator('#dialogo').getByRole('button',{name:'Voltar',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#dialogo')?.open);
  assert.deepEqual(erros,[]);
  console.log('Posto, rodada 2: R9-A3, R9-A4, R5-D10/R4-1, R1-D16, R5-D11 e R8-D11 conferidos.');
}finally{await browser.close();server.close();}
