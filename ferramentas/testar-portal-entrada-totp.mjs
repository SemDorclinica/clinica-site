// Entrada da equipe com autenticador (TOTP) e "confiar neste dispositivo", com contrato simulado:
// senha → código → posto; primeiro acesso com código de liberação, QR, chave e códigos de recuperação; senha e código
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
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/gestao/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="pt-BR"><title>Gestão</title><h1>Gestão fictícia</h1></html>');return;}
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
let modo='entrada',destinosSessao=null,roteiro={};
const fila=nome=>{const lista=roteiro[nome];return Array.isArray(lista)?lista.shift():lista;};
await page.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,corpo=req.method()==='POST'?req.postDataJSON():null;
  if(corpo!==null){corpos.push({p,corpo});assert.equal(req.headers()['x-csrf-token'],'ficticio','POST leva o CSRF');}
  let json={},status=200;
  if(p==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:true,...(modo==='equipe'&&destinosSessao?{destinos:destinosSessao}:{})};
  else if(['/api/entrar','/api/entrar/codigo','/api/entrar/cadastro','/api/entrar/recuperacao','/api/entrar/liberacao'].includes(p)){
    const r=fila(p)||{status:200,json:{}};status=r.status||200;json=r.json??{};
    if(status===200&&json.modo==='equipe'){modo='equipe';destinosSessao=json.destinos;}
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
  modo='entrada';destinosSessao=null;roteiro={};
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

  // 6. Primeiro acesso: código de liberação da direção (a senha sozinha não cadastra celular),
  // depois QR limpo, chave, ativação e códigos de recuperação mostrados uma vez.
  const semQr=async rotulo=>{
    assert.equal(await page.locator('#entrada-qr, #entrada-chave, #conteudo svg[role=img]').count(),0,rotulo+': sem QR nem chave');
    assert.ok(!(await page.textContent('#conteudo')).includes('JBSW'),rotulo+': chave ausente');
  };
  await abrir();
  roteiro={'/api/entrar':[{json:{etapa:'liberacao'}}],'/api/entrar/liberacao':[{status:410,json:{}}]};
  await senha();await passo('Digite o código de liberação.');
  await page.getByLabel('Código de liberação',{exact:true}).fill('k3m7q-x2zpa');await page.getByRole('button',{name:'Continuar',exact:true}).click();
  await passo('Entre para trabalhar.');await alerta('O tempo para concluir a entrada acabou.');
  await abrir();
  roteiro={'/api/entrar':[{json:{etapa:'liberacao'}}],
    '/api/entrar/liberacao':[{status:401,json:{erro:'Código de liberação não confere ou venceu. Peça um novo à direção da clínica.'}},{json:{etapa:'cadastro',conta:'Clínica SemDor (ana) '+ataque,chave:'JBSW Y3DP EHPK 3PXP',qrSvg:qrMalicioso}}],
    '/api/entrar/cadastro':[{status:401,json:{}},{json:{modo:'equipe',destinos:['posto'],recuperacao}}]};
  await senha();
  await passo('Digite o código de liberação.');
  assert.equal(await focado(),'codigo-verificacao','Foco no código de liberação');
  assert.ok((await page.textContent('#conteudo')).includes('Para proteger sua conta, o primeiro acesso ao portal precisa do código que a direção da clínica entrega pessoalmente. Ele vale uma vez.'));
  const liberacao=page.getByLabel('Código de liberação',{exact:true});
  assert.equal(await liberacao.getAttribute('autocomplete'),'off');
  assert.ok(Number(await liberacao.getAttribute('maxlength'))>=20);
  assert.equal(await page.getByLabel('Confiar neste dispositivo por 30 dias').count(),0);
  await semQr('Liberação');await cabe('Liberação');await wcag('Liberação');
  await liberacao.fill('aaaaa-bbbbb');await page.getByRole('button',{name:'Continuar',exact:true}).click();
  await alerta('Código de liberação não confere ou venceu.');
  assert.equal(await liberacao.inputValue(),'','Código de liberação apagado após a falha');
  assert.equal(await liberacao.getAttribute('aria-invalid'),'true');
  assert.equal(await focado(),'codigo-verificacao');
  await semQr('Liberação recusada');
  await liberacao.fill(' K3M7Q X2ZPA ');await page.getByRole('button',{name:'Continuar',exact:true}).click();
  await passo('Proteja sua conta em 1 minuto.');
  const corposLiberacao=corpos.filter(c=>c.p==='/api/entrar/liberacao').slice(-2).map(c=>c.corpo);
  assert.deepEqual(corposLiberacao[0],{codigo:'aaaaa-bbbbb',confiar:false});
  assert.equal(corposLiberacao[1].confiar,false);
  assert.equal(corposLiberacao[1].codigo.replace(/[^a-z0-9]/g,''),'k3m7qx2zpa','Liberação vai aparada e em minúsculas');
  assert.equal(await focado(),'entrada-titulo','Foco no título do primeiro acesso');
  const texto=await page.textContent('#conteudo');
  assert.ok(texto.includes('Isso substitui o antigo código do tablet.'));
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
  await cabe('Primeiro acesso');await wcag('Primeiro acesso');
  await page.getByLabel('Código de 6 números do aplicativo').fill('444444');await page.getByRole('button',{name:'Ativar e entrar'}).click();
  await alerta('Código não confere');
  assert.equal(await page.getByLabel('Código de 6 números do aplicativo').inputValue(),'');
  await page.getByLabel('Código de 6 números do aplicativo').fill('555 555');await page.getByRole('button',{name:'Ativar e entrar'}).click();
  await passo('Guarde seus códigos de recuperação.');
  assert.equal(await focado(),'entrada-titulo');
  assert.deepEqual(await page.locator('#codigos-recuperacao code').allInnerTexts(),recuperacao);
  assert.deepEqual(corpos.filter(c=>c.p==='/api/entrar/cadastro').slice(-1)[0].corpo,{codigo:'555555',confiar:false});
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
  modo='entrada';destinosSessao=null;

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

  // 9. Portal de termos (raiz): sem código do tablet e com o mesmo segundo fator.
  await abrir('/');
  assert.equal(await page.locator('input[name=codigo]').count(),0);
  await passo('Portal do paciente');
  await cabe('Portal de termos');
  roteiro={'/api/entrar':[{json:{etapa:'codigo'}}],'/api/entrar/codigo':[{status:401,json:{erro:'Código não confere.'}},{json:{modo:'equipe',destinos:['posto']}}]};
  await senha('Entrar com segurança');
  await passo('Digite o código do seu autenticador.');
  await cabe('Portal de termos, passo 2');
  await page.getByLabel('Código de 6 números').fill('777777');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await alerta('Código não confere.');
  await passo('Digite o código do seu autenticador.');
  await page.getByLabel('Código de 6 números').fill('888888');await page.getByRole('button',{name:'Confirmar e entrar'}).click();
  await passo('Termos de hoje');

  // 10. Nada do antigo código do tablet, e nenhum segredo em URL.
  assert.ok(corpos.length>10);
  for(const {p,corpo} of corpos)assert.ok(!('codigoTablet' in corpo),'Corpo sem codigoTablet: '+p);
  for(const u of urls)assert.ok(!/senha|codigo=|\d{6}|k3m7q/i.test(new URL(u).search+new URL(u).hash),'Sem segredo na URL: '+u);
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0,'Nada no armazenamento do navegador');
  assert.deepEqual(erros,[],'Sem erro de página');
  console.log('Entrada com autenticador: código, primeiro acesso, recuperação, falhas, 410, destinos, QR limpo, 320–820 px com fonte 200% e WCAG passaram.');
}finally{await browser.close();server.close();}
