// Dados inteiramente fictícios. D255 (homologação 23/12/2026): a gestão gravou a mesma sessão antes do posto. A recusa
// do Salvar mostra o texto gravado ao lado do texto da pessoa, à vista a 1366, com copiar e juntar antes de sair.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {juntarTexto,juntarEvolucoes} from '../portal/profissional/conflito-evolucao.js';

assert.equal(juntarTexto('A','A','A meu'),'A meu','só a pessoa mudou: vale o texto dela');
assert.equal(juntarTexto('A','A gestão','A'),'A gestão','só a gestão mudou: vale o gravado');
assert.equal(juntarTexto('A','A gestão','A meu'),'A gestão\n\nmeu','os dois mudaram: nada se perde e o começo não se repete');
assert.equal(juntarTexto('','gestão','meu'),'gestão\n\nmeu');
{
  const r=[['textoEvolucao','Evolução'],['cidSessao','CID'],['evaAntes','Dor antes'],['evaDepois','Dor depois']];
  const ponto=(x,nome)=>({face:0,x,y:.5,nome,tecnica:'Agulha',observacao:null});
  const {junta,conferir}=juntarEvolucoes(r,{id:0,versao:'',textoEvolucao:'',evaAntes:null,evaDepois:null,cidSessao:null,mapa:null},
    {id:9,versao:'v2',textoEvolucao:'g',evaAntes:7,evaDepois:null,cidSessao:null,mapa:{pontos:[ponto(.1,'A')],observacoes:''}},
    {id:0,versao:'',textoEvolucao:'m',evaAntes:5,evaDepois:2,cidSessao:null,mapa:{pontos:[ponto(.1,'A'),ponto(.2,'B')],observacoes:''}});
  assert.deepEqual([junta.id,junta.versao,junta.textoEvolucao,junta.evaAntes,junta.evaDepois,junta.mapa.pontos.length,conferir],[9,'v2','g\n\nm',7,2,2,true]);
}

const modelo=JSON.parse(await readFile('ferramentas/fixtures/atendimento-clinico.json','utf8'));
const meu='Paciente refere melhora da dor lombar depois da última sessão. Dorme melhor e voltou a caminhar.';
const daGestao='Dor lombar em melhora. Mantido o plano de duas sessões por semana.';
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),f=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(f)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(f)]||'application/octet-stream');res.end(await readFile(f==='/marca/logo.png'?'estatico/img/logo.png':path.join('portal',f)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
await mkdir('artifacts/conflito',{recursive:true});

/** Uma sessão fictícia no posto. `mandaVersao`: a API nova manda `versaoAtual`; sem ela o posto lê a sessão de novo. */
async function abrirSessao({width,height,concluida,mandaVersao,copia=true}){
  const contexto=await browser.newContext({viewport:{width,height},...(copia?{permissions:['clipboard-read','clipboard-write']}:{})});
  const page=await contexto.newPage(),registro=structuredClone(modelo),erros=[],salvos=[];
  if(!copia)await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  registro.agendamento.finalizado=false;registro.evolucao={...registro.evolucao,id:0,versao:'',textoEvolucao:'',conduta:null};
  const gestaoGrava=()=>{registro.evolucao={...registro.evolucao,id:41,versao:'gestao-1',textoEvolucao:daGestao,conduta:'Alongamento em casa.'};registro.agendamento.finalizado=concluida;};
  let modo='entrada';page.on('pageerror',e=>erros.push(e.message));
  await page.route('**/api/**',async route=>{
    const req=route.request(),r=new URL(req.url()).pathname,b=req.method()==='POST'?req.postDataJSON():null;let json={};
    if(r==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:false,destinos:['posto','gestao']};
    else if(r==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto','gestao']};}
    else if(r==='/api/clinico/acesso')json={nome:'Médico fictício',atender:true,prescrever:true};
    else if(r==='/api/clinico/a1')json={habilitado:false,cadastrado:false};
    else if(r==='/api/clinico/safeid')json={habilitado:false};
    else if(r==='/api/posto/modelos-documento')json=[];
    else if(r==='/api/clinico/dia')json={data:'2026-09-16',profissional:registro.profissional,horarios:[{id:registro.agendamento.id,nome:registro.paciente.nome,dataHora:registro.agendamento.dataHora,nascimento:registro.paciente.nascimento,modalidade:'AcupunturaSimples',finalizado:registro.agendamento.finalizado}]};
    else if(r.endsWith('/salvar')){
      salvos.push(b.evolucao);
      const erro=registro.agendamento.finalizado?'Este atendimento já foi concluído. Confira o histórico.':b.evolucao.versao!==registro.evolucao.versao?'O atendimento mudou em outro acesso. Seu texto continua na tela; confira a versão atual antes de salvar.':null;
      if(erro){await route.fulfill({status:409,json:{erro,...(mandaVersao?{versaoAtual:registro.evolucao}:{})}});return;}
      registro.evolucao={...b.evolucao,id:41,versao:'posto-2'};registro.agendamento.finalizado=true;json={evolucaoId:41,versao:'posto-2',finalizado:true,guias:0,avisos:[]};
    }
    else if(r.includes('/atendimentos/'))json=registro;
    await route.fulfill({json});
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/?posto`);
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticia');await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('button',{name:'Atender'}).first().click();await page.locator('[data-campo="textoEvolucao"]').waitFor();
  return {page,contexto,registro,gestaoGrava,salvos,erros};
}
const naTela=(page,seletor)=>page.locator(seletor).evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;});
const dialogo=page=>page.locator('#dialogo');

try{
  for(const [width,height]of [[1366,768],[768,1024],[390,844]])for(const concluida of [true,false])for(const mandaVersao of [true,false]){
    const caso=`${concluida?'concluida':'aberta'}-${width}`,{page,contexto,gestaoGrava,salvos,erros}=await abrirSessao({width,height,concluida,mandaVersao});
    await page.locator('[data-campo="textoEvolucao"]').fill(meu);gestaoGrava();
    await page.locator('[data-acao="salvar"]').click();
    await dialogo(page).getByRole('heading',{name:concluida?'Esta sessão já foi concluída':'Esta sessão mudou em outro acesso'}).waitFor();
    // Os dois textos e os botões aparecem sem rolar nada.
    for(const s of ['#titulo-dialogo','.comparacao section:first-child','#copiar-meu-texto'])assert.ok(await naTela(page,s),`${caso}: ${s} à vista`);
    assert.deepEqual(await page.locator('.comparacao section:first-child .texto').allTextContents(),[daGestao,meu],caso);
    assert.equal(await page.locator('.comparacao section').count(),2,`${caso}: só os campos diferentes`);
    const lados=await page.locator('.comparacao section:first-child .grade>div').evaluateAll(l=>l.map(e=>e.getBoundingClientRect()).map(r=>[Math.round(r.left),Math.round(r.top)]));
    assert.equal(lados[0][1]===lados[1][1],width>600,`${caso}: lado a lado, e um embaixo do outro no celular`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${caso}: nada rola para o lado`);
    if(mandaVersao)await page.screenshot({path:`artifacts/conflito/${caso}-janela.png`});
    await page.locator('#copiar-meu-texto').click();await page.getByRole('button',{name:'Texto copiado'}).waitFor();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),meu,`${caso}: copia só o texto da pessoa`);
    // Fechar não perde nada: o texto continua na tela, com o aviso e o caminho de volta junto do botão.
    await dialogo(page).getByRole('button',{name:'Fechar'}).click();
    assert.equal(await page.locator('[data-campo="textoEvolucao"]').inputValue(),meu);
    assert.match(await page.locator('#erro').textContent(),/ainda não foi gravado/);
    await page.waitForFunction(()=>document.activeElement?.dataset?.acao==='ver-conflito');
    for(const s of ['#erro','[data-acao="ver-conflito"]'])assert.ok(await naTela(page,s),`${caso}: ${s} à vista sem rolar`);
    if(mandaVersao)await page.screenshot({path:`artifacts/conflito/${caso}-tela.png`});
    // Sair pergunta com os dois textos à mão, nunca só "Sair sem salvar".
    await page.locator('[data-acao="voltar"]').click();await page.locator('#sair-sem-texto').waitFor();
    if(mandaVersao)await page.screenshot({path:`artifacts/conflito/${caso}-sair.png`});
    if(concluida){
      assert.equal(await page.locator('#juntar-textos').count(),0,'sessão concluída não se altera pelo posto');
      await page.locator('#sair-sem-texto').click();await page.getByRole('heading',{name:'Meu dia'}).waitFor();
      assert.equal(await dialogo(page).evaluate(d=>d.open),false);
    }else{
      await page.locator('#juntar-textos').click();
      assert.equal(await page.locator('[data-campo="textoEvolucao"]').inputValue(),daGestao+'\n\n'+meu);
      assert.equal(await page.locator('[data-campo="conduta"]').inputValue(),'Alongamento em casa.','o campo que só a gestão escreveu fica');
      if(mandaVersao)await page.screenshot({path:`artifacts/conflito/${caso}-junto.png`});
      await page.locator('[data-acao="salvar"]').click();await page.getByText('Sessão salva e concluída').waitFor();
      assert.equal(salvos.at(-1).versao,'gestao-1','salva por cima da versão que a pessoa acabou de ver');
    }
    assert.deepEqual(erros,[],caso);await contexto.close();
  }
  { // Quem não escreveu nada só passa a ver o que está gravado.
    const {page,contexto,gestaoGrava}=await abrirSessao({width:1366,height:768,concluida:true,mandaVersao:true});
    gestaoGrava();await page.locator('[data-acao="salvar"]').click();await page.getByText('Este é o registro gravado').waitFor();
    assert.equal(await page.locator('[data-campo="textoEvolucao"]').inputValue(),daGestao);assert.equal(await dialogo(page).evaluate(d=>d.open),false);await contexto.close();
  }
  { // O sistema concluiu a sessão sem evolução: não há outro texto gravado, então o posto não fala em dois textos.
    const {page,contexto,registro,salvos}=await abrirSessao({width:1366,height:768,concluida:true,mandaVersao:false});
    await page.locator('[data-campo="textoEvolucao"]').fill(meu);registro.agendamento.finalizado=true;registro.agendamento.evolucaoQueFalta=true;
    await page.locator('[data-acao="salvar"]').click();await page.locator('#erro').filter({hasText:'já foi concluído'}).waitFor();
    assert.equal(salvos.length,1);assert.equal(await dialogo(page).evaluate(d=>d.open),false);assert.equal(await page.locator('[data-acao="ver-conflito"]').count(),0);
    assert.equal(await page.locator('[data-campo="textoEvolucao"]').inputValue(),meu);await contexto.close();
  }
  { // Sem área de transferência: o texto da pessoa fica selecionado e a janela diz o que fazer.
    const {page,contexto,gestaoGrava}=await abrirSessao({width:390,height:844,concluida:true,mandaVersao:true,copia:false});
    await page.locator('[data-campo="textoEvolucao"]').fill(meu);gestaoGrava();await page.locator('[data-acao="salvar"]').click();await page.locator('#copiar-meu-texto').click();
    await page.getByText('Não foi possível copiar daqui').waitFor();assert.equal(await page.evaluate(()=>getSelection().toString().trim()),meu);await contexto.close();
  }
  console.log('Conflito no posto: os dois textos à vista a 390, 768 e 1366, com a sessão concluída e aberta; copiar, juntar e sair sem perder o texto.');
}finally{await browser.close();server.close();}
