// Entrada da equipe com autenticador (TOTP) e "confiar neste dispositivo", com contrato simulado:
// senha → código → posto; convite ao segundo fator opcional e ativação com QR, chave e códigos de recuperação; senha e código
// errados; entrada vencida (410); código de recuperação; destinos em ordem de prioridade (gestão
// primeiro navega para /gestao/, posto + gestão mostra o item Gestão); nenhum corpo leva o antigo
// código do tablet; o QR do servidor entra limpo; e cada passo cabe em 320/390/820 px com fonte 200%.
// O percurso contra a API real fica nos testes HTTP do Clinica.
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const tipos={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'};
let gestaoRecusa=false;
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  // A gestão fictícia apaga a marca da ida automática, como o gestao-web.js da gestão real; com
  // gestaoRecusa, ela devolve ao portal como a porta da gestão faz com quem ela não aceita.
  if(u.pathname==='/gestao/'){if(gestaoRecusa){res.writeHead(302,{Location:'/profissional/'}).end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="pt-BR"><title>Gestão</title><h1>Gestão fictícia</h1><script>sessionStorage.removeItem("portal-ida-gestao")</script></html>');return;}
  let arquivo=u.pathname==='/'?'/index.html':u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(arquivo)&&!['/index.html','/portal.js','/portal.css'].includes(arquivo)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',tipos[path.extname(arquivo)]||'application/octet-stream');res.end(await readFile(path.join('portal',arquivo)));}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const ataque='<img src=x onerror="window.__injecao=1">';
const qrMalicioso=`<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="29" height="29" onload="window.__qr=1" style="background:red"><script>window.__qr=2</script><foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml"><img src="x" onerror="window.__qr=3"/></div></foreignObject><a xlink:href="javascript:window.__qr=4"><rect width="29" height="29"/></a><rect x="0" y="0" width="29" height="29" fill="#ffffff"/><path d="M1 1h7v7H1z" fill="#000000" onclick="window.__qr=5"/><rect x="21" y="1" width="7" height="7" fill="url(javascript:alert(1))"/><image href="/marca/logo.png" width="5" height="5"/></svg>`;
const recuperacao=['k3m7q-x2zpa','b4n6r-t7ycd','e2f5g-h3jkm','p6q2r-s7tuv','w3x4y-z5abc','d6e7f-g2hij','k4l5m-n6opq','r7s2t-u3vwx','y4z5a-b6cde','f7g2h-i3jkl'];

const browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
const page=await context.newPage();
const erros=[],corpos=[],urls=[];
page.on('pageerror',e=>erros.push(e.message));
page.on('request',r=>urls.push(r.url()));

// Estado do contrato simulado; cada cenário ajusta `roteiro`.
let modo='entrada',destinosSessao=null,roteiro={},ativo=true;
const fila=nome=>{const lista=roteiro[nome];return Array.isArray(lista)?lista.shift():lista;};
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,corpo=req.method()==='POST'?req.postDataJSON():null;
  if(corpo!==null){corpos.push({p,corpo});assert.equal(req.headers()['x-csrf-token'],'ficticio','POST leva o CSRF');}
  let json={},status=200;
  if(p==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:true,...(modo==='equipe'?{segundoFatorAtivo:ativo}:{}),...(modo==='equipe'&&destinosSessao?{destinos:destinosSessao}:{})};
  else if(['/api/entrar/liberacao','/api/entrar/cadastro'].includes(p))throw new Error('Rota que não existe mais: '+p);
  else if(['/api/entrar','/api/entrar/codigo','/api/entrar/recuperacao','/api/conta/segundo-fator/iniciar','/api/conta/segundo-fator/ativar'].includes(p)){
    if(p.startsWith('/api/conta/'))assert.equal(modo,'equipe','Ativação só dentro da sessão');
    const r=fila(p)||{status:200,json:{}};status=r.status||200;json=r.json??{};
    if(status===200&&json.modo==='equipe'){modo='equipe';destinosSessao=json.destinos;}
    if(status===200&&p==='/api/conta/segundo-fator/ativar')ativo=true;
  }
  else if(p==='/api/sair'){modo='entrada';destinosSessao=null;}
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictícia',atender:true,prescrever:false};
  else if(p==='/api/clinico/a1')json={habilitado:false,cadastrado:false};
  else if(p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/clinico/dia')json={data:'2026-10-01',profissional:'Profissional fictícia',horarios:[]};
  else if(p==='/api/posto/infusoes')json={total:0,itens:[],resumo:{}};
  else if(p==='/api/dia')json={data:'2026-10-01',pacientes:[]};
  await route.fulfill({status,json});
});

const passo=nome=>page.getByRole('heading',{name:nome,exact:true}).waitFor();
const alerta=texto=>page.getByRole('alert').filter({hasText:texto}).waitFor();
async function abrir(caminho='/profissional/'){
  modo='entrada';destinosSessao=null;roteiro={};ativo=true;
  await page.goto(base+caminho);await page.locator('#login').waitFor();
}
async function senha(botao='Entrar'){
  await page.getByLabel('Usuário',{exact:true}).fill('ana.ficticia');
  await page.getByLabel('Senha',{exact:true}).fill('senha-ficticia');
  await page.getByRole('button',{name:botao,exact:true}).click();
}
async function cabe(rotulo){
  for(const width of [320,390,820]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${rotulo}: cabe em ${width}px com fonte 200%`);
    await page.evaluate(()=>document.documentElement.style.fontSize='');
  }
  await page.setViewportSize({width:390,height:844});
}
async function wcag(rotulo){
  const v=(await new AxeBuilder({page}).include('#conteudo').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations.map(x=>({id:x.id,alvos:x.nodes.map(n=>n.target)}));
  assert.deepEqual(v,[],rotulo+' sem violação WCAG AA');
}
const focado=()=>page.evaluate(()=>document.activeElement?.id);

try{
  // 1. Senha → código → posto, com o texto aprovado e foco no campo.
  await abrir();
  assert.equal(await page.locator('text=Código de cadastro do tablet').count(),0,'Sem o código do tablet');
  await passo('Entre para trabalhar.');
  assert.ok((await page.textContent('#conteudo')).includes('Médicos, enfermagem e gestão usam o mesmo acesso. Cada perfil abre nas suas funções.'));
  assert.ok((await page.textContent('#conteudo')).includes('Conexão protegida. Cada acesso fica registrado com data, hora e local.'));
  await cabe('Passo 1');await wcag('Passo 1');
  await page.getByRole('button',{name:'Esqueci minha senha'}).click();
  await page.getByText('Peça à direção da clínica para redefinir sua senha.').waitFor();
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/codigo':[{json:{modo:'equipe',destinos:['posto']}}]};
  await senha();
  await passo('Digite o código do seu autenticador.');
  assert.equal(await focado(),'codigo-verificacao','Foco no campo do código');
  const campo=page.getByLabel('Código de 6 números');
  assert.equal(await campo.getAttribute('inputmode'),'numeric');
  assert.equal(await campo.getAttribute('autocomplete'),'one-time-code');
  assert.equal(await campo.getAttribute('maxlength'),'7');
  assert.ok((await page.textContent('#conteudo')).includes('Não marque em computador compartilhado ou de uso público.'));
  await cabe('Passo 2');await wcag('Passo 2');
  await campo.fill('12345');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await alerta('Digite os 6 números');
  assert.equal(await campo.getAttribute('aria-invalid'),'true');
  assert.equal(corpos.filter(c=>c.p==='/api/entrar/codigo').length,0,'Código incompleto não sai da tela');
  await campo.fill('123 456');
  await page.getByLabel('Confiar neste dispositivo por 30 dias').check();
  await page.keyboard.press('Enter');
  await passo('Meu dia');
  assert.deepEqual(corpos.find(c=>c.p==='/api/entrar').corpo,{login:'ana.ficticia',senha:'senha-ficticia'});
  assert.deepEqual(corpos.find(c=>c.p==='/api/entrar/codigo').corpo,{codigo:'123456',confiar:true});
  assert.equal(await page.locator('#nav-gestao').isVisible(),false,'Só posto: sem item Gestão');

  // 2. Senha errada: alerta, campos inválidos e senha apagada; 429 sem texto do servidor.
  await abrir();
  roteiro={'/api/entrar':[{status:401,json:{erro:'Usuário ou senha não conferem.'}},{status:429,json:{}}]};
  await senha();
  await alerta('Usuário ou senha não conferem.');
  assert.equal(await page.getByLabel('Usuário',{exact:true}).getAttribute('aria-invalid'),'true');
  assert.equal(await page.getByLabel('Senha',{exact:true}).getAttribute('aria-invalid'),'true');
  assert.equal(await page.getByLabel('Senha',{exact:true}).inputValue(),'','Senha apagada após a falha');
  await cabe('Senha errada');
  await senha();
  await alerta('Muitas tentativas');

  // 3. Código errado e depois certo, sem voltar ao passo 1.
  await abrir();
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/codigo':[{status:401,json:{erro:'Código não confere '+ataque}},{json:{modo:'equipe',destinos:['posto']}}]};
  await senha();await passo('Digite o código do seu autenticador.');
  await page.getByLabel('Código de 6 números').fill('111111');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await alerta('Código não confere');
  assert.ok((await page.getByRole('alert').innerText()).includes('<img'),'Texto do servidor como texto');
  assert.equal(await page.getByLabel('Código de 6 números').inputValue(),'','Código apagado após a falha');
  assert.equal(await page.getByLabel('Código de 6 números').getAttribute('aria-invalid'),'true');
  assert.equal(await focado(),'codigo-verificacao');
  await page.getByLabel('Código de 6 números').fill('222222');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await passo('Meu dia');
  assert.deepEqual(corpos.filter(c=>c.p==='/api/entrar/codigo').slice(-1)[0].corpo,{codigo:'222222',confiar:false});

  // 4. Entrada vencida (410): volta para usuário e senha com o aviso.
  await abrir();
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/codigo':[{status:410,json:{erro:'O tempo para concluir a entrada acabou. Entre novamente.'}}]};
  await senha();await passo('Digite o código do seu autenticador.');
  await page.getByLabel('Código de 6 números').fill('333333');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await passo('Entre para trabalhar.');await alerta('O tempo para concluir a entrada acabou.');
  assert.equal(await page.getByLabel('Senha',{exact:true}).inputValue(),'');
  // Voltar também leva ao passo 1.
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}]};
  await senha();await passo('Digite o código do seu autenticador.');
  await page.getByRole('button',{name:'Voltar'}).click();await passo('Entre para trabalhar.');

  // 5. Código de recuperação, normalizado.
  await abrir();
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/recuperacao':[{json:{modo:'equipe',destinos:['posto']}}]};
  await senha();await passo('Digite o código do seu autenticador.');
  await page.getByRole('button',{name:'Perdi o celular: usar código de recuperação'}).click();
  await passo('Use um código de recuperação.');
  assert.equal(await focado(),'codigo-verificacao');
  await cabe('Recuperação');await wcag('Recuperação');
  assert.ok(Number(await page.getByLabel('Código de recuperação',{exact:true}).getAttribute('maxlength'))>=20,'Cabe o código com hífen e espaços');
  await page.getByLabel('Código de recuperação',{exact:true}).fill(' K3M7Q X2ZPA ');
  await page.getByLabel('Confiar neste dispositivo por 30 dias').check();
  await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await passo('Meu dia');
  const enviado=corpos.find(c=>c.p==='/api/entrar/recuperacao').corpo;
  assert.equal(enviado.confiar,true);
  assert.equal(enviado.codigo.replace(/[^a-z0-9]/gi,''),'k3m7qx2zpa','Normaliza como o servidor (só letras e números)');
  assert.equal(enviado.codigo,enviado.codigo.toLowerCase(),'Minúsculas');
  assert.ok(!enviado.codigo.includes('-'),'Sem hífen inventado pela tela');

  // 6. Segundo fator opcional: quem não ativou entra só com a senha e recebe o convite em TODA entrada.
  const semQr=async rotulo=>{
    assert.equal(await page.locator('#entrada-qr, #entrada-chave, #conteudo svg[role=img]').count(),0,rotulo+': sem QR nem chave');
    assert.ok(!(await page.textContent('body')).includes('JBSW'),rotulo+': chave ausente');
  };
  const convite=page.getByRole('dialog',{name:'Proteja sua conta'});
  const semFator={json:{modo:'equipe',destinos:['posto'],convidarSegundoFator:true}};
  const dadosQr={json:{conta:'Clínica SemDor (ana) '+ataque,chave:'JBSW Y3DP EHPK 3PXP',qrSvg:qrMalicioso}};
  const itemAtivar=page.getByRole('button',{name:'Ativar verificação em duas etapas'});
  async function verItemConta(visivel,rotulo){
    await page.setViewportSize({width:1280,height:900});
    assert.equal(await itemAtivar.isVisible(),visivel,rotulo);
    if(visivel)assert.equal(await page.getByRole('group',{name:'Conta'}).isVisible(),true,'Item em grupo próprio "Conta"');
    await page.setViewportSize({width:390,height:844});
  }
  await abrir();ativo=false;
  roteiro={'/api/entrar':[semFator]};
  await senha();
  await convite.waitFor();
  assert.ok((await convite.innerText()).includes('Ative a verificação em duas etapas: além da senha, o portal vai pedir um código de 6 números do seu celular. Leva cerca de um minuto.'));
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'convite-ativar','Foco em "Ativar agora"');
  assert.equal(await page.evaluate(()=>document.querySelector('#convite-2fa').matches(':modal')),true,'Convite modal (foco preso)');
  await semQr('Convite');
  const violacoesConvite=(await new AxeBuilder({page}).include('#convite-2fa').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations.map(v=>v.id);
  assert.deepEqual(violacoesConvite,[],'Convite sem violação WCAG AA');
  await cabe('Convite');
  await page.getByRole('button',{name:'Agora não'}).click();
  await passo('Meu dia');
  assert.equal(await convite.count(),0);
  await verItemConta(true,'Sem segundo fator: item de ativação no menu');
  assert.equal(corpos.filter(c=>c.p.startsWith('/api/conta/')).length,0,'"Agora não" não chama a ativação');

  // 6b. Nova entrada: o convite volta; "Ativar agora" → QR limpo → código errado → certo → códigos → posto.
  await abrir();ativo=false;
  roteiro={'/api/entrar':[semFator],'/api/conta/segundo-fator/iniciar':[dadosQr],
    '/api/conta/segundo-fator/ativar':[{status:401,json:{erro:'Código não confere.'}},{json:{recuperacao}}]};
  await senha();
  await convite.waitFor();await semQr('Convite repetido');
  await page.getByRole('button',{name:'Ativar agora'}).click();
  await passo('Proteja sua conta em 1 minuto.');
  assert.deepEqual(corpos.filter(c=>c.p==='/api/conta/segundo-fator/iniciar').slice(-1)[0].corpo,{});
  assert.equal(await focado(),'entrada-titulo','Foco no título da ativação');
  const texto=await page.textContent('#conteudo');
  assert.ok(texto.includes('Não consegue ler? Digite a chave:'));
  assert.equal(await page.locator('#entrada-chave').innerText(),'JBSW Y3DP EHPK 3PXP');
  assert.ok(texto.includes('<img'),'Conta do servidor como texto');
  const qr=page.locator('#entrada-qr > svg');
  assert.equal(await qr.count(),1,'QR desenhado como SVG');
  assert.equal(await qr.getAttribute('role'),'img');
  assert.ok(await qr.getAttribute('aria-label'));
  const limpo=await qr.evaluate(svg=>({
    proibidos:svg.querySelectorAll('script,foreignObject,a,image,use,style').length,
    eventos:[svg,...svg.querySelectorAll('*')].flatMap(el=>[...el.attributes].map(a=>a.name)).filter(n=>/^on|style|href/i.test(n)),
    urls:[...svg.querySelectorAll('*')].some(el=>/url\(/i.test(el.getAttribute('fill')||'')),
    desenhos:svg.querySelectorAll('rect,path').length,viewBox:svg.getAttribute('viewBox')}));
  assert.deepEqual(limpo,{proibidos:0,eventos:[],urls:false,desenhos:3,viewBox:'0 0 29 29'},'Só desenho sobrevive no QR');
  assert.equal(await page.evaluate(()=>window.__qr||window.__injecao),undefined,'Nada do QR executou');
  await cabe('Ativação');await wcag('Ativação');
  // Sair para o autenticador e voltar não troca a tela.
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#entrada-chave').count(),1,'Voltar do autenticador mantém a ativação');
  await page.getByLabel('Código de 6 números do aplicativo').fill('444444');await page.getByRole('button',{name:'Ativar verificação',exact:true}).click();
  await alerta('Código não confere');
  assert.equal(await page.getByLabel('Código de 6 números do aplicativo').inputValue(),'');
  assert.equal(await page.getByLabel('Código de 6 números do aplicativo').getAttribute('aria-invalid'),'true');
  await page.getByLabel('Código de 6 números do aplicativo').fill('555 555');
  await page.getByLabel('Confiar neste dispositivo por 30 dias').check();
  await page.getByRole('button',{name:'Ativar verificação',exact:true}).click();
  await passo('Guarde seus códigos de recuperação.');
  assert.equal(await focado(),'entrada-titulo');
  assert.deepEqual(await page.locator('#codigos-recuperacao code').allInnerTexts(),recuperacao);
  assert.deepEqual(corpos.filter(c=>c.p==='/api/conta/segundo-fator/ativar').slice(-1)[0].corpo,{codigo:'555555',confiar:true});
  await cabe('Códigos de recuperação');await wcag('Códigos de recuperação');
  await page.getByRole('button',{name:'Copiar códigos'}).click();
  await page.getByText('Códigos copiados.').waitFor();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),recuperacao.join('\n'));
  // Sem a área de transferência, os códigos ficam selecionados para copiar à mão.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
  await page.getByRole('button',{name:'Copiar códigos'}).click();
  await page.getByText('Os códigos estão selecionados.').waitFor();
  assert.equal(await page.evaluate(()=>getSelection().toString().replace(/\s+/g,' ').trim()),recuperacao.join(' '));
  await page.getByRole('button',{name:'Já guardei, continuar'}).click();
  await passo('Meu dia');
  assert.equal(await page.locator('#codigos-recuperacao').count(),0,'Códigos somem ao continuar');
  await verItemConta(false,'Segundo fator ativo: item de ativação some');

  // 6c. /iniciar 409 (já ativo): avisa e segue para o destino.
  await abrir();ativo=false;
  roteiro={'/api/entrar':[semFator],'/api/conta/segundo-fator/iniciar':[{status:409,json:{erro:'A verificação em duas etapas já está ativa.'}}]};
  await senha();await convite.waitFor();
  await page.getByRole('button',{name:'Ativar agora'}).click();
  await passo('Meu dia');
  await page.getByText('A verificação em duas etapas já está ativa.').waitFor();
  await semQr('Depois do 409');

  // 6d. /ativar 410: volta ao convite com o aviso; "Voltar" na ativação também volta ao convite.
  await abrir();ativo=false;
  roteiro={'/api/entrar':[semFator],'/api/conta/segundo-fator/iniciar':[dadosQr,dadosQr],'/api/conta/segundo-fator/ativar':[{status:410,json:{}}]};
  await senha();await convite.waitFor();
  await page.getByRole('button',{name:'Ativar agora'}).click();await passo('Proteja sua conta em 1 minuto.');
  await page.getByLabel('Código de 6 números do aplicativo').fill('666666');await page.getByRole('button',{name:'Ativar verificação',exact:true}).click();
  await convite.waitFor();
  await page.locator('#convite-2fa').getByRole('alert').filter({hasText:'O tempo para ativar acabou.'}).waitFor();
  await semQr('Convite após 410');
  await page.getByRole('button',{name:'Ativar agora'}).click();await passo('Proteja sua conta em 1 minuto.');
  await page.getByRole('button',{name:'Voltar'}).click();await convite.waitFor();
  await page.keyboard.press('Escape');
  await passo('Meu dia');

  // 6e. Item do menu: a mesma ativação dentro do posto.
  await verItemConta(true,'Ainda sem segundo fator');
  roteiro={'/api/conta/segundo-fator/iniciar':[dadosQr],'/api/conta/segundo-fator/ativar':[{json:{recuperacao}}]};
  await page.setViewportSize({width:1280,height:900});
  await itemAtivar.click();
  await passo('Proteja sua conta em 1 minuto.');
  await page.getByLabel('Código de 6 números do aplicativo').fill('777777');await page.getByRole('button',{name:'Ativar verificação',exact:true}).click();
  await passo('Guarde seus códigos de recuperação.');
  await page.getByRole('button',{name:'Já guardei, continuar'}).click();
  await passo('Meu dia');
  await page.setViewportSize({width:390,height:844});
  await verItemConta(false,'Ativado pelo menu: item some');
  await page.reload();await passo('Meu dia');
  await verItemConta(false,'Depois de recarregar, /api/sessao manda');

  // 6f. Destino gestão continua indo para /gestao/ depois do convite (Esc = "Agora não").
  await abrir();ativo=false;
  roteiro={'/api/entrar':[{json:{modo:'equipe',destinos:['gestao','posto'],convidarSegundoFator:true}}]};
  await senha();await convite.waitFor();
  await Promise.all([page.waitForURL(base+'/gestao/'),page.keyboard.press('Escape')]);
  await passo('Gestão fictícia');

  // 7. Destino prioritário gestão: navega direto, também para quem tem os dois.
  for(const destinos of [['gestao'],['gestao','posto']]){
    await abrir();
    roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/codigo':[{json:{modo:'equipe',destinos}}]};
    await senha();await passo('Digite o código do seu autenticador.');
    await page.getByLabel('Código de 6 números').fill('666666');
    await Promise.all([page.waitForURL(base+'/gestao/'),page.getByRole('button',{name:'Confirmar e entrar'}).click()]);
    await passo('Gestão fictícia');
  }
  // Dispositivo já confiável: /api/entrar responde direto com os destinos.
  await abrir();
  roteiro={'/api/entrar':[{json:{modo:'equipe',destinos:['gestao']}}]};
  await Promise.all([page.waitForURL(base+'/gestao/'),senha()]);

  // 7b. Só gestão abrindo /profissional/ com a sessão já aberta: vai para /gestao/, sem o aviso de vínculo.
  modo='equipe';destinosSessao=['gestao'];roteiro={};
  await Promise.all([page.waitForURL(base+'/gestao/'),page.goto(base+'/profissional/')]);
  await passo('Gestão fictícia');

  // 7c. Gestão primeiro e também posto (o gerente que atende), sessão já aberta: reabrir o portal
  // segue a ordem do login (/gestao/); a porta "Meu dia" da gestão (?posto) abre o posto, que fica
  // nesta aba ao recarregar; o item Gestão devolve à gestão, e reabrir volta a seguir a ordem.
  // goto com waitUntil:'commit' quando a página sai sozinha (location.replace): o "load" dela é
  // abortado pela ida seguinte, e o goto falhava com net::ERR_ABORTED no CI. E about:blank antes:
  // já estando em /gestao/, o waitForURL responderia na hora, com a ida ainda em curso.
  destinosSessao=['gestao','posto'];
  await page.goto('about:blank');await Promise.all([page.waitForURL(base+'/gestao/'),page.goto(base+'/profissional/',{waitUntil:'commit'})]);
  await passo('Gestão fictícia');
  await page.goto('about:blank');await Promise.all([page.waitForURL(base+'/gestao/'),page.goto(base+'/',{waitUntil:'commit'})]);
  await passo('Gestão fictícia');
  await page.goto(base+'/profissional/?posto');await passo('Meu dia');
  assert.equal(new URL(page.url()).search,'','O pedido sai da barra de endereço');
  await page.reload();await passo('Meu dia');
  const itemGestao=page.getByRole('link',{name:'Gestão',exact:true});
  if(!await itemGestao.isVisible())await page.getByRole('button',{name:/Áreas/}).click();
  await Promise.all([page.waitForURL(base+'/gestao/'),itemGestao.click()]);
  await page.goto('about:blank');await Promise.all([page.waitForURL(base+'/gestao/'),page.goto(base+'/profissional/',{waitUntil:'commit'})]);
  await passo('Gestão fictícia');
  // 7d. A gestão recusa (ex.: exige o segundo fator) e devolve ao portal: sem laço. Quem tem posto
  // fica no Meu dia; quem só tem gestão vê a entrada com o aviso.
  await page.evaluate(()=>sessionStorage.clear());
  gestaoRecusa=true;
  await page.goto(base+'/profissional/',{waitUntil:'commit'});await passo('Meu dia');
  await page.evaluate(()=>sessionStorage.clear());
  destinosSessao=['gestao'];
  await page.goto(base+'/profissional/',{waitUntil:'commit'});
  await page.getByText('A gestão não abriu para o seu acesso agora.').first().waitFor();
  assert.equal(new URL(page.url()).pathname,'/profissional/');
  gestaoRecusa=false;
  modo='entrada';destinosSessao=null;
  await page.evaluate(()=>sessionStorage.clear());

  // 8. Posto primeiro e gestão em seguida: o item Gestão aparece e sobrevive ao recarregar.
  await abrir();
  roteiro={'/api/entrar':[{json:{modo:'equipe',destinos:['posto','gestao']}}]};
  await senha();await passo('Meu dia');
  await page.setViewportSize({width:1280,height:900});
  const gestao=page.getByRole('link',{name:'Gestão',exact:true});
  assert.equal(await gestao.isVisible(),true,'Item Gestão visível');
  assert.equal(await gestao.getAttribute('href'),'/gestao/');
  assert.equal(await page.getByRole('group',{name:'Gestão'}).isVisible(),true,'Gestão em grupo próprio');
  await page.reload();await passo('Meu dia');
  assert.equal(await gestao.isVisible(),true,'Recarregar mantém o item pela sessão');
  destinosSessao=['posto'];await page.reload();await passo('Meu dia');
  assert.equal(await gestao.isVisible(),false,'A sessão é a fonte da verdade');
  await page.setViewportSize({width:390,height:844});

  // 9. A raiz é a entrada da EQUIPE (nov/2026: não há portal de paciente).
  await Promise.all([page.waitForURL(base+'/profissional/'),page.goto(base+'/')]);
  // 9a. Termos do paciente (dentro do posto): sem código do tablet e com o mesmo segundo fator.
  await abrir('/profissional/termos.html');
  assert.equal(await page.locator('input[name=codigo]').count(),0);
  await passo('Termos do paciente');
  await cabe('Termos do paciente');
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/codigo':[{status:401,json:{erro:'Código não confere.'}},{json:{modo:'equipe',destinos:['posto']}}]};
  await senha('Entrar com segurança');
  await passo('Digite o código do seu autenticador.');
  await cabe('Termos do paciente, passo 2');
  await page.getByLabel('Código de 6 números').fill('777777');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await alerta('Código não confere.');
  await passo('Digite o código do seu autenticador.');
  await page.getByLabel('Código de 6 números').fill('888888');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await passo('Termos de hoje');

  // 9b. Portal de termos: convite também aparece; voltar do autenticador não troca a tela de ativação.
  await abrir('/profissional/termos.html');ativo=false;
  roteiro={'/api/entrar':[{json:{modo:'equipe',destinos:['posto'],convidarSegundoFator:true}}],'/api/conta/segundo-fator/iniciar':[dadosQr]};
  await senha('Entrar com segurança');await convite.waitFor();
  await page.getByRole('button',{name:'Ativar agora'}).click();await passo('Proteja sua conta em 1 minuto.');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#entrada-chave').count(),1,'Termos do paciente mantém a ativação ao voltar do autenticador');
  await cabe('Termos do paciente, ativação');
  await page.getByRole('button',{name:'Voltar'}).click();await convite.waitFor();
  await page.getByRole('button',{name:'Agora não'}).click();
  await passo('Termos de hoje');

  // 10. Nada do antigo código do tablet, e nenhum segredo em URL.
  assert.ok(corpos.length>10);
  for(const {p,corpo} of corpos)assert.ok(!('codigoTablet' in corpo),'Corpo sem codigoTablet: '+p);
  assert.ok(!urls.some(u=>/\/api\/entrar\/(liberacao|cadastro)/.test(u)),'Nenhuma chamada a liberação ou cadastro');
  for(const u of urls)assert.ok(!/senha|codigo=|\d{6}|k3m7q/i.test(new URL(u).search+new URL(u).hash),'Sem segredo na URL: '+u);
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0,'Nada no armazenamento do navegador');
  assert.deepEqual(erros,[],'Sem erro de página');
  console.log('Entrada com autenticador: código, convite opcional, ativação, recuperação, falhas, 409/410, destinos, QR limpo, 320–820 px com fonte 200% e WCAG passaram.');
}finally{await browser.close();server.close();}
