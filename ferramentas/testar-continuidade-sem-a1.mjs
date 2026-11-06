// Dados inteiramente fictícios. O backend testa as mesmas transições com persistência.
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),f=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
  if(!/^\/(profissional\/|marca\/)[\w/.-]+$/.test(f)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(f)]||'application/octet-stream');res.end(await readFile(f==='/marca/logo.png'?'estatico/img/logo.png':path.join('portal',f)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:1280,height:1000}}),page=await context.newPage();
let enfermagem=false,modo='entrada',liberacoes=0,checagens=0,conclusoes=0;const erros=[];
const p={id:7,numero:'DEMONSTRAÇÃO/7',data:'2026-10-02',pacienteId:1,paciente:'Paciente de demonstração',nascimento:'1980-03-12',situacao:'Rascunho',versao:'v1',proprio:true,alergias:[],execucaoCompleta:false,exigeAssinaturaEletronicaDaExecucao:true,execucaoAssinadaEletronicamente:false,modoSemAssinatura:false,responsavelMedico:{nome:'Médico fictício',conselho:'CRM-SP 123456',cpf:'11111111111'},responsaveisEnfermagem:[],itens:[{id:10,descricao:'Item de demonstração — sem valor assistencial',via:'Endovenosa',dose:'Conforme prescrição fictícia',situacao:'Pendente'}]};
p.itens=[{...p.itens[0],grupoInfusao:1,diluente:'SF 0,9%',volume:'250 mL'},{...p.itens[0],id:11,descricao:'Outro item demonstrativo',grupoInfusao:1,diluente:'SF 0,9%',volume:'250 mL'},{...p.itens[0],id:12,descricao:'Item da segunda infusão',grupoInfusao:2,diluente:'Diluente demonstrativo',volume:'100 mL'}];
page.on('pageerror',e=>erros.push(e.message));
await page.route('**/api/**',async route=>{
 const req=route.request(),u=new URL(req.url()),r=u.pathname,b=req.method()==='POST'?req.postDataJSON():null;let json={};
 if(b)assert.equal(req.headers()['x-csrf-token'],'ficticio');
 if(r==='/api/sessao')json={csrf:'ficticio',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:false};
 else if(r==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
 else if(r==='/api/sair')modo='entrada';
 else if(r==='/api/clinico/atividade'){}
 else if(r==='/api/clinico/acesso')json={nome:enfermagem?'Enfermeira fictícia':'Médico fictício',atender:!enfermagem,prescrever:!enfermagem,enfermagem,continuidadeSemAssinatura:true};
 else if(r==='/api/clinico/a1')json={habilitado:false,cadastrado:false};
 else if(r==='/api/clinico/safeid')json={habilitado:false};
 else if(r==='/api/clinico/dia')json={profissional:'Médico fictício',horarios:[]};
 else if(r==='/api/posto/pendencias')json={itens:[],total:0};
 else if(r==='/api/posto/infusoes')json={itens:p.situacao==='Encerrada'?[]:[{...p,acaoPendente:'executar'}],total:p.situacao==='Encerrada'?0:1,resumo:{execucaoEnfermagem:p.situacao==='Liberada'?1:0}};
 else if(r==='/api/posto/infusoes/7')json={...p,podeExecutar:enfermagem};
 else if(r.endsWith('/liberacao'))json={id:7,numero:p.numero,paciente:p.paciente,versao:p.versao,alertas:[],exigeConfirmacao:false};
 else if(r.endsWith('/liberar')){assert.equal(b.versao,'v1');assert.equal(b.confirmouAlergia,true);assert.ok(b.idempotencia);liberacoes++;Object.assign(p,{situacao:'Liberada',versao:'v2',modoSemAssinatura:true,liberadaSemAssinaturaEm:'2026-10-02T10:00:00',exigeAssinaturaEletronicaDaExecucao:false});}
 else if(r.endsWith('/checar')){assert.equal(b.versao,p.versao);assert.equal(b.confirmouAlergia,true);checagens++;Object.assign(p,{versao:'v'+(2+checagens),execucaoCompleta:checagens===3,responsaveisEnfermagem:[{nome:'Enfermeira fictícia',conselho:'COREN-SP 123456',cpf:'22222222222'}]});Object.assign(p.itens.find(i=>i.id===b.itemId),{situacao:'Realizado',checagem:{data:b.data,hora:b.hora,executanteNome:'Enfermeira fictícia',executanteConselho:'COREN-SP 123456'}});}
 else if(r.endsWith('/encerrar')){assert.equal(b.versao,'v5');conclusoes++;p.situacao='Encerrada';p.versao='v4';}
 else throw new Error('Rota inesperada: '+r);
 await route.fulfill({json});
});
async function abrir(){await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);if(modo==='entrada'){await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticia');await page.getByRole('button',{name:'Entrar',exact:true}).click();}await page.locator('#nav-infusoes').click();await page.locator('[data-posto="infusao"]').first().click();}
try{
 await mkdir('artifacts/sem-a1',{recursive:true});await abrir();
 await page.getByRole('heading',{name:'Infusão 1',exact:true}).waitFor();assert.equal(await page.getByRole('heading',{name:'Infusão 1',exact:true}).count(),1);assert.equal(await page.getByRole('heading',{name:'Infusão 2',exact:true}).count(),1);assert.equal(await page.getByText('SF 0,9% · Volume total: 250 mL',{exact:true}).count(),1);
 await page.locator('[data-continuidade="liberar"]').click();await page.locator('#continuidade-revisada').check();
 await page.screenshot({path:'artifacts/sem-a1/01-medico-libera.png',fullPage:true});
 await page.locator('#continuidade-confirmar').click();await page.locator('#dialogo').waitFor({state:'hidden'});assert.equal(liberacoes,1);
 enfermagem=true;await abrir();await page.locator('#direta-conferida').check();await page.locator('[data-hora-item="10"]').fill('10:00');
 await page.screenshot({path:'artifacts/sem-a1/02-enfermagem-executa.png',fullPage:true});
 for(const id of [10,11,12]){await page.locator('#direta-conferida').check();await page.locator(`[data-hora-item="${id}"]`).fill('10:00');await page.locator(`[data-direta="${id}"][value="0"]`).click();await page.getByRole('button',{name:'Retificar registro',exact:true}).nth(id-10).waitFor();}await page.locator('[data-posto="encerrar-infusao"]').click();
 await page.locator('#dialogo').getByRole('button',{name:'Salvar execução',exact:true}).click();
 await page.getByText('Registro salvo sem assinatura digital · impressão disponível',{exact:true}).waitFor();
 assert.equal(checagens,3);assert.equal(conclusoes,1);assert.equal(await page.locator('[data-acao="assinar"]').count(),0);assert.equal(await page.locator('[data-posto="checar"]').count(),0);
 for(const width of [1280,820,320]){await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>({html:n.html,summary:n.failureSummary}))})),[]);await page.screenshot({path:`artifacts/sem-a1/03-infusao-salva-${width}.png`,fullPage:true});}
 await page.setViewportSize({width:1280,height:1000});await page.locator('#nav-infusoes').click();assert.equal(await page.locator('[data-posto="infusao"]').count(),0);assert.deepEqual(erros,[]);
 console.log('Sem A1: liberação, execução, conclusão sem impressão, identificação, saída da fila, WCAG e 320–1280 px aprovados.');
}finally{await browser.close();server.close();}

