// Dados inteiramente fictícios. D275 (homologação 23/12/2026): na evolução de enfermagem, a recusa do Salvar nascia no
// fim do formulário, fora da tela. Ela aparece no rodapé, ao lado do botão, à vista sem rolar, e some ao corrigir.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';

const recusa='A chegada (14:00) não pode ser depois do registro após a aplicação (11:30). Confira a hora.';
const paciente={id:1,nome:'Paciente fictício',dataNascimento:'1980-03-12',convenioNome:'Convênio fictício'};
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),f=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(f)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(f)]||'application/octet-stream');res.end(await readFile(f==='/marca/logo.png'?'estatico/img/logo.png':path.join('portal',f)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
await mkdir('artifacts/recusa-enfermagem',{recursive:true});

/** A sessão fictícia com o após aplicação das 11:30 já salvo: falta registrar a chegada. */
async function abrirChegada({width,height}){
  const contexto=await browser.newContext({viewport:{width,height}}),page=await contexto.newPage(),erros=[],envios=[];page.setDefaultTimeout(15000);
  let modo='entrada';page.on('pageerror',e=>erros.push(e.message));
  await page.route('**/api/**',async route=>{
    const req=route.request(),r=new URL(req.url()).pathname,b=req.method()==='POST'?req.postDataJSON():null;let json={};
    if(r==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:false,destinos:['posto']};
    else if(r==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
    else if(r==='/api/clinico/acesso')json={nome:'Enfermeira fictícia',atender:false,prescrever:false,enfermagem:true,sessoesEnfermagem:true,modalidades:[{codigo:0,nome:'Acupuntura'}]};
    else if(r==='/api/clinico/a1')json={habilitado:false,cadastrado:false};
    else if(r==='/api/clinico/safeid')json={habilitado:false};
    else if(r==='/api/posto/modelos-enfermagem')json=[];
    else if(r==='/api/posto/enfermagem/sessoes/buscar')json={itens:[{id:101,pacienteId:1,paciente:paciente.nome,dataHora:'2026-09-16T10:00:00',medico:'Médico fictício',modalidadeTexto:'BSV + acupuntura',situacao:'Chegada pendente',atendimento:'Concluído',etiqueta:'',avisos:[],registrada:false,chegadaRegistrada:false,concluida:true}],mais:false};
    else if(r==='/api/posto/pacientes/1')json={paciente,podeExecutar:true,podeRegistrarEnfermagem:true,pagina:0,mais:false,sessoes:[],evolucoes:[],documentos:[],infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem:[],versaoAnamnese:'vazia',tiposMedida:[]};
    else if(r==='/api/posto/pacientes/1/enfermagem/contexto')json={sessoes:[{id:101,dataHora:'2026-09-16T10:00:00',profissionalId:2,profissional:'Médico fictício',fimAtendimentoEm:'2026-09-16T11:00:00',permiteEvolucaoEnfermagem:true,chegadaHora:null,aposAplicacaoHora:'11:30:00'}],medicos:[{id:2,nome:'Médico fictício'}]};
    else if(r==='/api/posto/pacientes/1/enfermagem/edicao')json={liberada:!!b.liberar,expiraEm:Date.now()+120000};
    else if(r==='/api/posto/pacientes/1/enfermagem/observacoes'){
      envios.push(b);
      if(b.observacoes[0].hora>'11:30:00'){await route.fulfill({status:400,json:{erro:recusa}});return;}
      json={ids:[22]};
    }
    await route.fulfill({json});
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/?posto`);
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticia');await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('button',{name:'Registrar chegada',exact:true}).click();await page.locator('#en-sessao option[value="101"]').waitFor({state:'attached'});
  await page.waitForFunction(()=>document.querySelector('#en-sessao')?.value==='101'&&!document.querySelector('#en-salvar')?.disabled);
  return {page,contexto,envios,erros};
}
const caixa=(page,seletor)=>page.locator(seletor).evaluate(e=>{const r=e.getBoundingClientRect();return {topo:r.top,base:r.bottom,esquerda:r.left,direita:r.right,alto:innerHeight,largo:innerWidth};});
const aVista=c=>c.topo>=0&&c.base<=c.alto&&c.esquerda>=0&&c.direita<=c.largo;

try{
  for(const [width,height]of [[1280,800],[768,1024],[390,844]]){
    const {page,contexto,envios,erros}=await abrirChegada({width,height});
    await page.locator('#en-texto').fill('Chega caminhando, sem queixas.');await page.locator('[name="en-alergia-resposta"][value="nao"]').check();
    await page.locator('#en-hora').fill('14:00');
    // Da linha da hora a pessoa salva pelo Enter: a página fica onde está, longe do fim.
    await page.locator('#en-hora').press('Enter');
    await page.locator('#erro').filter({hasText:recusa}).waitFor();
    await page.locator('#en-hora').evaluate(e=>{e.blur();scrollTo(0,0);});
    const frase=await caixa(page,'#erro'),botao=await caixa(page,'#en-salvar'),rodape=await caixa(page,'.enfermagem-editor .rodape-editor');
    await page.screenshot({path:`artifacts/recusa-enfermagem/recusa-${width}.png`});
    assert.ok(aVista(frase),`${width}: a recusa à vista com a página no topo (${JSON.stringify(frase)})`);
    assert.ok(aVista(botao),`${width}: o botão à vista junto dela`);
    assert.ok(frase.esquerda-rodape.esquerda>=12,`${width}: a frase com o recuo do rodapé`);
    assert.ok(botao.topo-frase.base<=64,`${width}: a frase junto do botão`);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${width}: sem rolagem de lado`);
    assert.equal(await page.locator('#erro').getAttribute('role'),'alert');

    // Corrigir a hora tira a frase e solta o rodapé; salvar certo sai da tela.
    await page.locator('#en-hora').fill('10:20');
    assert.equal(await page.locator('#erro').textContent(),'');
    await page.locator('#en-hora').evaluate(e=>e.blur());
    assert.equal(await page.locator('.enfermagem-editor .rodape-editor').evaluate(e=>getComputedStyle(e).position),'static',`${width}: sem recusa, o rodapé volta ao fim do formulário`);
    await page.locator('#en-salvar').click();
    await page.getByText('Chegada salva.').first().waitFor();
    assert.equal(envios.length,2);assert.deepEqual(erros,[]);
    await contexto.close();
  }
  console.log('recusa da enfermagem: à vista, junto do botão, a 1280, 768 e 390');
}finally{await browser.close();server.close();}
