// Contrato fictício do SafeID no portal (volta em 27/10/2026, ao lado do A1). Não chama a Safeweb:
// a página de autorização é simulada e nenhum documento real é assinado.
import {chromium,webkit,devices} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const registro=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
const agenda=registro.agendamento.id;
const receita={id:601,numero:'FICTICIO/601',tipo:'Receita',data:'2026-10-27',agendamentoId:agenda,proprio:true,corpo:'Receita fictícia para teste.',itens:[],assinadoEm:null};
const infusao={id:602,numero:'FICTICIO/602',data:'2026-10-27',situacao:'Rascunho',assinadaEm:null,agendamentoId:agenda,proprio:true,indicacao:'Indicação fictícia',itens:[{descricao:'Item fictício',via:'Endovenosa'}]};
const laudo={...receita,id:610,numero:'FICTICIO/610',tipo:'LaudoMedico',corpo:'Laudo médico fictício'};
const bloqueados=[
  {...laudo,id:611,numero:'FICTICIO/611',proprio:false},
  {...laudo,id:612,numero:'FICTICIO/612',tipo:'TermoProcedimento'},
  {...laudo,id:613,numero:'FICTICIO/613',tipo:'Consentimento'},
  {...laudo,id:614,numero:'FICTICIO/614',canceladoEm:'2026-10-27T12:00:00'},
  {...laudo,id:615,numero:'FICTICIO/615',canceladaEm:'2026-10-27T12:00:00'}
];
registro.documentos=[receita,laudo,...bloqueados];registro.infusoes=[infusao];registro.podePrescrever=true;
const idAutorizacao='0f5b7c1e-3a2d-4c6b-9e8f-1a2b3c4d5e6f';
let a1={habilitado:true,cadastrado:true,titular:'Profissional fictícia',validoAte:'2027-01-01'},safeid=200,situacao='autorizado',enderecoAutorizacao='https://evil.example/autorizar';
const erros=[],inesperadas=[],pedidos=[],concluidos=[],externos=[],emitidos=[];
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');const arquivo=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(arquivo)){res.writeHead(404).end();return;}
  try {res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(arquivo)]||'application/octet-stream');res.end(await readFile(path.join('portal',arquivo)));}
  catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const iphone=process.argv.includes('--iphone');
let conflito=false;
const browser=await (iphone?webkit:chromium).launch(iphone && process.env.WEBKIT_PATH ? {executablePath:process.env.WEBKIT_PATH} : {});
const context=await browser.newContext(iphone?devices['iPhone 13']:{viewport:{width:1280,height:900}});
let page=await context.newPage();
if(iphone){
  context.setDefaultTimeout(12000);
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'canShare',{value:()=>true});
    Object.defineProperty(navigator,'share',{value:async ({files})=>{window.compartilhado=files[0].type;}});
  });
  await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
}
page.on('pageerror',e=>erros.push(e.message));
await context.route('https://pscsafeweb-homologacao.safewebpss.com.br/**',async route=>{externos.push(route.request().url());await route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="pt-BR"><title>Safeweb fictícia</title><p>Autorização fictícia</p></html>'});});
await context.route('**/api/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname,b=req.method()==='POST'?req.postDataJSON():null;
  let json={};
  if(b)assert.equal(req.headers()['x-csrf-token'],'ficticio');
  if(p==='/api/sessao')json={csrf:'ficticio',modo:'equipe',contexto:'ficticio',demo:true,atendimento:true,coleta:false};
  else if(p==='/api/posto/pacientes/buscar')json=[{id:1,nome:'Paciente fictício',nascimento:'1980-03-12'}];
  else if(p==='/api/posto/pacientes/1')json={paciente:{id:1,nome:'Paciente fictício',dataNascimento:'1980-03-12'},podeAtender:true,podePrescrever:true,pagina:0,sessoes:[],evolucoes:[],documentos:registro.documentos,infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem:[]};
  else if(p==='/api/clinico/atividade'){}
  else if(p==='/api/clinico/acesso')json={nome:'Profissional fictícia',prescrever:true,atender:true};
  else if(p==='/api/clinico/a1')json=a1;
  else if(p==='/api/clinico/safeid'){if(safeid!==200){await route.fulfill({status:safeid,json:{erro:'Registro indisponível para este acesso.'}});return;}json={habilitado:true};}
  else if(p==='/api/clinico/dia')json={data:'2026-10-27',profissional:'Profissional fictícia',horarios:[{id:agenda,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples'}]};
  else if(p==='/api/posto/infusoes')json={pagina:0,mais:false,total:0,itens:[],resumo:{}};
  else if(p==='/api/posto/pendencias')json={sessoes:[],documentos:[],recepcao:[]};
  else if(p.endsWith('/assinatura/endereco'))json={precisaEndereco:false};
  else if(p==='/api/posto/modelos-documento')json=[];
  else if(p===`/api/clinico/atendimentos/${agenda}/documentos`&&b){const id=603+emitidos.length;emitidos.push(b);registro.documentos.push({id,numero:'FICTICIO/'+id,tipo:'Receita',data:'2026-10-27',agendamentoId:agenda,proprio:true,corpo:b.texto,itens:[],assinadoEm:null});json={id,tipo:b.tipo==='infusao'?'infusao':'documento',numero:'FICTICIO/'+id};}
  else if(conflito&&p.endsWith('/safeid')&&b)return route.fulfill({status:409,json:{erro:'Autorização anterior'}});
  else if(/^\/api\/clinico\/atendimentos\/\d+\/documento\/\d+\/safeid$/.test(p)&&p.startsWith(`/api/clinico/atendimentos/${agenda}/`)&&b){pedidos.push({...b,documento:Number(p.split('/')[6])});json={id:idAutorizacao,url:enderecoAutorizacao};}
  else if(p===`/api/clinico/safeid/${idAutorizacao}`&&situacao==='expirada'){await route.fulfill({status:404,json:{erro:'Registro indisponível para este acesso.'}});return;}
  else if(p===`/api/clinico/safeid/${idAutorizacao}`)json={id:idAutorizacao,agendamento:agenda,documento:601,tipo:'documento',situacao,pacienteId:registro.paciente.id};
  else if(p===`/api/clinico/safeid/${idAutorizacao}/concluir`&&b){concluidos.push(b);receita.assinadoEm='2026-10-27T12:00:00';situacao='concluido';json={estado:'concluido',documento:601,tipo:'documento'};}
  else if(p===`/api/clinico/atendimentos/${agenda}`)json=registro;
  else if(p==='/api/clinico/receituario-controle-especial/termos'){await route.fulfill({json:{termos:['amoxicilina']}});return;}
  // Assinou, o PDF abre sozinho (nov/2026): o visualizador pede a via do documento.
  else if(/^\/api\/clinico\/atendimentos\/\d+\/documento\/\d+\/pdf$/.test(p)){await route.fulfill({contentType:'application/pdf',body:await readFile('ferramentas/fixtures/infusao-ficticia.pdf')});return;}
  else {inesperadas.push(req.method()+' '+p);await route.fulfill({status:404,json:{erro:'Rota fictícia não prevista.'}});return;}
  await route.fulfill({json});
});
const abrirDocumentos=async()=>{await page.getByRole('button',{name:'Atender'}).click();await page.locator('[data-aba="documentos"]').click();};
const validar=async()=>{
  for(const width of [1280,820,320]){
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.ok(await page.locator('#dialogo').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const axe=await new AxeBuilder({page}).include('#dialogo').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>v.id),[]);
    await page.screenshot({path:`artifacts/safeid-escolha-${width}.png`,fullPage:true});
  }
  await page.setViewportSize({width:1280,height:900});
};
try {
  await mkdir('artifacts',{recursive:true});
  await page.goto(`${base}/profissional/`);await abrirDocumentos();
  if(iphone){
    const acao=nome=>page.getByRole('button',{name:nome,exact:true});
    const foto=async nome=>{
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      await page.screenshot({path:'artifacts/ios-'+nome+'.png',scale:'css',animations:'disabled'});
    };
    const iniciar=async()=>{
      await page.locator('[data-acao="assinar"][data-id="601"]').click();
      await acao('Assinar com SafeID').click();
      await page.getByText('Confirme a revisão antes de continuar.',{exact:true}).waitFor();
      await page.locator('#confirmar-prescricao').check();
      await acao('Assinar com SafeID').dblclick();
    };
    situacao='aguardando';
    enderecoAutorizacao='https://pscsafeweb-homologacao.safewebpss.com.br/autorizar';
    await iniciar();
    await page.waitForURL(/pscsafeweb-homologacao/);
    assert.equal(pedidos.length,1);
    await page.close();page=await context.newPage();
    await page.addInitScript(()=>{sessionStorage.clear();window.abaVazia=sessionStorage.length===0;});
    page.on('pageerror',e=>erros.push(e.message));
    await page.goto(base+'/profissional/');
    await acao('Verificar').waitFor();
    assert.deepEqual(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('safeid-pendente'))).sort()),['documento','em','id','numero','url']);
    await acao('Voltar').click();
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await acao('Verificar').waitFor();
    await foto('aguardando');
    assert.equal(await page.evaluate(()=>window.abaVazia),true);
    await acao('Continuar no SafeID').click();
    await page.waitForURL(enderecoAutorizacao);
    assert.equal(pedidos.length,1);
    await page.goto(base+'/profissional/');
    await acao('Continuar no SafeID').waitFor();
    await acao('Desistir').click();
    await page.locator('#dialogo').waitFor({state:'hidden'});

    assert.equal(await page.evaluate(()=>localStorage.getItem('safeid-pendente')),null);
    await iniciar();
    await page.waitForURL(/pscsafeweb-homologacao/);
    await page.goto(base+'/profissional/');
    await acao('Verificar').waitFor();
    await acao('Voltar').click();
    conflito=true;situacao='aguardando';
    await iniciar();
    await acao('Verificar').waitFor();
    await page.reload();await acao('Verificar').waitFor();
    situacao='autorizado';
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await acao('Assinar e arquivar').waitFor();
    assert.equal(concluidos.length,0);
    await foto('confirmar');
    await page.route('**/pdfjs/pdf.min.mjs',r=>r.abort());
    await acao('Assinar e arquivar').dblclick();
    const abrirPdf=page.locator('dialog[open]').getByRole('button',{name:'Abrir PDF',exact:true});
    await abrirPdf.waitFor();
    assert.equal(await page.locator('dialog[open] iframe').count(),0);
    await acao('Baixar PDF').waitFor();
    await acao('Compartilhar').click();
    assert.equal(await page.evaluate(()=>window.compartilhado),'application/pdf');
    assert.equal(concluidos.length,1);
    assert.equal(await page.evaluate(()=>localStorage.getItem('safeid-pendente')),null);
    await foto('pdf');
    await page.evaluate(()=>{window.open=(url,alvo)=>{window.aberto=[url.startsWith('blob:'),alvo];};});
    await abrirPdf.click();
    assert.deepEqual(await page.evaluate(()=>window.aberto),[true,'_blank']);
    await page.evaluate(()=>localStorage.setItem('safeid-pendente',JSON.stringify({id:'antiga',em:Date.now()-301000})));
    await page.reload();
    await page.waitForFunction(()=>!localStorage.getItem('safeid-pendente'));
    assert.deepEqual(inesperadas,[]);assert.deepEqual(erros,[]);
    console.log('iPhone WebKit: revisão, toque duplo, continuar sem sessionStorage na mesma URL, desistir, conflito, recarregar, voltar, confirmar e PDF passaram.');
  }else{
  // O laudo do emitente aparece na agenda e oferece SafeID. O de outro profissional não pode ser assinado.
  const conferirLaudo=async()=>{
    await page.getByText(/Laudo médico · FICTICIO\/610/).waitFor();
    await page.locator('[data-acao="assinar"][data-id="610"]').waitFor();
    for(const d of bloqueados)
      assert.equal(await page.locator(`[data-acao="assinar"][data-id="${d.id}"]`).count(),0,d.numero);
    assert.equal(await page.locator('[data-acao="copiar-documento"][data-id="610"],[data-editar-ficha][data-id="610"]').count(),0);
  };
  await conferirLaudo();
  await page.locator('[data-acao="assinar"][data-id="610"]').click();
  await page.locator('#autorizar-safeid:not([disabled])').waitFor();
  await page.getByRole('button',{name:'Fechar',exact:true}).click();
  await page.locator('#dialogo').waitFor({state:'hidden'});
  assert.equal(pedidos.length,0);
  await page.goto(`${base}/profissional/`);
  await page.locator('#nav-pacientes').click();
  await page.getByLabel('Nome ou documento do paciente').fill('Paciente');
  await page.getByRole('button',{name:'Buscar paciente'}).click();
  await page.getByRole('button',{name:'Abrir ficha'}).click();
  await page.getByRole('tab',{name:'Documentos',exact:true}).click();
  await conferirLaudo();
  await page.locator('[data-acao="assinar"][data-id="610"]').click();
  await page.locator('#autorizar-safeid:not([disabled])').waitFor();
  await page.getByRole('button',{name:'Fechar',exact:true}).click();
  await page.goto(`${base}/profissional/`);await abrirDocumentos();
  // Receita: A1 e SafeID lado a lado; o médico escolhe.
  await page.locator('[data-acao="assinar"][data-id="601"]').click();
  await page.locator('#autorizar-safeid:not([disabled])').waitFor();
  assert.equal(await page.locator('#autorizar-a1').innerText(),'Assinar com A1');
  assert.equal(await page.locator('#autorizar-safeid').innerText(),'Assinar com SafeID');
  await validar();
  await page.locator('#autorizar-safeid').click();
  await page.getByText('Confirme a revisão antes de continuar.',{exact:true}).waitFor();assert.equal(pedidos.length,0);
  // Endereço fora da Safeweb nunca é aberto.
  await page.locator('#confirmar-prescricao').check();await page.locator('#autorizar-safeid').click();
  await page.getByText('Endereço de autorização indisponível.',{exact:true}).waitFor();
  assert.equal(pedidos.length,1);assert.equal(pedidos[0].confirmouAlergia,true);assert.equal(pedidos[0].documento,601);assert.equal(new URL(page.url()).hostname,'127.0.0.1');
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#dialogo').waitFor({state:'hidden'});
  // "Emitir e assinar" no pop-up de emissão: emite e já abre a assinatura do documento novo.
  await page.getByRole('button',{name:'Nova prescrição'}).click();
  await page.locator('#emitir-assinar').waitFor();
  assert.equal(await page.locator('#emitir-documento').getAttribute('class'),'secundario');
  await page.locator('#texto-documento-editor').fill('Receita fictícia emitida e assinada no mesmo passo.');
  await page.locator('#emitir-assinar').click();
  await page.getByRole('heading',{name:'Assinar documento'}).waitFor();await page.locator('#autorizar-safeid:not([disabled])').waitFor();
  assert.equal(emitidos.length,1);assert.equal(emitidos[0].tipo,'receita');
  await page.locator('#confirmar-prescricao').check();await page.locator('#autorizar-safeid').click();
  await page.getByText('Endereço de autorização indisponível.',{exact:true}).waitFor();
  assert.equal(pedidos.length,2);assert.equal(pedidos[1].documento,603,'o pedido saiu para o documento recém-emitido, não para a receita antiga');
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#dialogo').waitFor({state:'hidden'});
  // Sem A1, a infusão não tem como ser assinada: o pop-up esconde "Emitir e assinar" para ela.
  a1={habilitado:false,cadastrado:false};
  await page.goto(`${base}/profissional/`);await abrirDocumentos();
  await page.getByRole('button',{name:'Nova prescrição'}).click();await page.locator('#tipo-documento').waitFor();
  assert.equal(await page.locator('#emitir-assinar').isVisible(),true);
  await page.locator('#tipo-documento').selectOption('infusao');
  assert.equal(await page.locator('#emitir-assinar').isVisible(),false);assert.equal(await page.locator('#emitir-documento').getAttribute('class'),'');
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#dialogo').waitFor({state:'hidden'});
  a1={habilitado:true,cadastrado:true,titular:'Profissional fictícia',validoAte:'2027-01-01'};
  await page.goto(`${base}/profissional/`);await abrirDocumentos();
  // Infusão continua só com A1.
  await page.locator('[data-acao="assinar"][data-id="602"]').click();
  await page.locator('#autorizar-a1').waitFor();assert.equal(await page.locator('#autorizar-safeid').count(),0);
  assert.equal(await page.locator('#autorizar-a1').innerText(),'Continuar assinatura');
  assert.match(await page.locator('#dialogo').innerText(),/certificado A1/);
  await page.getByRole('button',{name:'Fechar',exact:true}).click();await page.locator('#dialogo').waitFor({state:'hidden'});
  // Autorização na Safeweb (simulada) e retorno ao portal com confirmação explícita.
  enderecoAutorizacao='https://pscsafeweb-homologacao.safewebpss.com.br/autorizacao-ficticia?state=ficticio';
  await page.locator('[data-acao="assinar"][data-id="601"]').click();await page.locator('#autorizar-safeid:not([disabled])').waitFor();
  await page.locator('#confirmar-prescricao').check();await page.locator('#autorizar-safeid').click();
  await page.waitForURL(/pscsafeweb-homologacao/);assert.equal(externos.length,1);assert.equal(pedidos.length,3);
  await page.goto(`${base}/profissional/?assinatura=${idAutorizacao}`);
  await page.getByRole('heading',{name:'Confirmar assinatura'}).waitFor();
  assert.equal(new URL(page.url()).search,'','o identificador sai da barra de endereço');
  assert.equal(concluidos.length,0,'o retorno não assina sem confirmação');
  await page.getByRole('button',{name:'Assinar e arquivar'}).click();
  await page.locator('#mensagem').filter({hasText:'Documento assinado com SafeID e arquivado.'}).waitFor();
  assert.equal(concluidos.length,1);assert.equal(await page.locator('[data-acao="assinar"][data-id="601"]').count(),0);
  assert.equal(await page.locator('[data-aba="documentos"]').getAttribute('aria-selected'),'true');
  // Autorização recusada ou expirada: não oferece confirmação.
  receita.assinadoEm=null;situacao='recusado';
  await page.goto(`${base}/profissional/?assinatura=${idAutorizacao}`);
  await page.getByText(/A autorização do SafeID não foi concluída ou expirou/).waitFor();
  assert.equal(await page.getByRole('button',{name:'Assinar e arquivar'}).count(),0);assert.equal(concluidos.length,1);
  // Autorização que a API não reconhece (outra sessão, expirada): o profissional continua conectado.
  situacao='expirada';
  await page.goto(`${base}/profissional/?assinatura=${idAutorizacao}`);
  await page.getByRole('heading',{name:'Meu dia'}).waitFor();await page.getByText('Registro indisponível para este acesso.',{exact:true}).waitFor();
  assert.equal(await page.locator('#login').count(),0);assert.equal(new URL(page.url()).search,'');
  // Só SafeID (A1 desligado): a receita segue assinável; a infusão fica indisponível.
  a1={habilitado:false,cadastrado:false};
  await page.goto(`${base}/profissional/`);await abrirDocumentos();
  assert.equal(await page.locator('[data-acao="assinar"][data-id="602"]').isDisabled(),true);
  await page.getByText(/Receitas e documentos podem ser assinados com o SafeID/).waitFor();
  await page.locator('[data-acao="assinar"][data-id="601"]').click();await page.locator('#autorizar-safeid:not([disabled])').waitFor();
  assert.equal(await page.locator('#autorizar-a1').count(),0);await validar();
  await page.getByRole('button',{name:'Fechar',exact:true}).click();
  // API ainda sem a rota do SafeID: o portal entra normalmente e mostra só o A1.
  a1={habilitado:true,cadastrado:true,titular:'Profissional fictícia',validoAte:'2027-01-01'};safeid=404;
  await page.goto(`${base}/profissional/`);await abrirDocumentos();
  await page.locator('[data-acao="assinar"][data-id="601"]').click();await page.locator('#autorizar-a1:not([disabled])').waitFor();
  assert.equal(await page.locator('#autorizar-safeid').count(),0);assert.equal(await page.locator('#autorizar-a1').innerText(),'Continuar assinatura');
  assert.deepEqual(inesperadas,[]);assert.deepEqual(erros,[]);
  console.log('SafeID: Emitir e assinar no pop-up, escolha ao lado do A1 em receitas, infusão só com A1, endereço da Safeweb conferido, retorno com confirmação explícita, recusa, autorização desconhecida sem derrubar o acesso, só SafeID, API sem rota, 320–1280 px e WCAG passaram.');
  }
} finally {await browser.close();server.close();}
