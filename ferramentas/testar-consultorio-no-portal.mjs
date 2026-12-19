// Issue #196: as telas do app Consultório no portal do profissional (Minha semana, Prontuários,
// Exames, Medicamentos, Meus números e, na ficha, Evolução da dor e Avaliações). API fictícia.
// Roda o que um usuário leigo faz de errado: clique duplo, campo vazio, voltar no meio do fluxo.
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),file=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  if(!/^\/(profissional\/|marca\/)[a-zA-Z0-9/._-]+$/.test(file)){res.writeHead(404).end();return;}
  try{// A mesma política da API (Program.cs): atributo style em HTML montado é barrado, como na clínica.
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; font-src 'self'; frame-src 'self'");res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(await readFile(path.join('portal',file)));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage();
page.setDefaultTimeout(15000);
const erros=[],pedidos=[];let modo='entrada',perfil='medica';
const xss='Paciente fictícia <img src=x onerror=alert(1)>';
const hoje=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const dias=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map((t,i)=>({dia:`2026-12-${String(14+i).padStart(2,'0')}`,titulo:t,subtitulo:`${14+i}/12`,ehHoje:i===3,resumo:i===3?'2 sessão(ões)':'—',bloqueios:i===5?['Clínica fechada (fictício)']:[],sessoes:i===3?[
  {agendamentoId:55,dataHora:'2026-12-17T09:00:00',pacienteId:1,paciente:xss,modalidade:'Acupuntura',sala:'Sala 1',grupo:'atendido',registroPendente:true,foraDoDia:false},
  {agendamentoId:56,dataHora:'2026-12-17T10:00:00',pacienteId:1,paciente:'Paciente fictício B',modalidade:'Consulta',sala:null,grupo:'faltou',registroPendente:false,foraDoDia:false}]:[]}));
const semana=data=>({inicio:'2026-12-14',fim:'2026-12-20',referencia:data&&data!=='9999-01-01'?data:'2026-12-17',aviso:data==='9999-01-01'?'Data fora do intervalo aceito; mostrando a semana atual.':null,anterior:'2026-12-10',proxima:data==='2026-12-24'?null:'2026-12-24',periodo:'14/12 a 20/12/2026',resumo:'2 sessões na semana',profissional:'Médica fictícia',daClinica:false,motivo:null,dias});
const prontuarios={resumo:'2 registros nos últimos 90 dias',aEscrever:1,daClinica:false,motivo:null,linhas:[
  {natureza:'Evolucao',pacienteId:1,paciente:xss,data:'2026-12-17',detalhe:'Acupuntura',tipo:'Evolução',situacao:'AEscrever',situacaoRotulo:'A escrever',tom:'aviso',evolucaoId:null,agendamentoId:55,documentoId:null,numero:null,profissional:'Médica fictícia'},
  {natureza:'Anamnese',pacienteId:1,paciente:'Paciente fictício B',data:'2026-12-10',detalhe:null,tipo:'Anamnese',situacao:'Registrada',situacaoRotulo:'Registrada',tom:'sucesso',evolucaoId:null,agendamentoId:null,documentoId:null,numero:null,profissional:'Médica fictícia'}]};
const exames={resumo:'1 pedido nos últimos 90 dias',janelaDias:90,daClinica:false,pedidos:[{documentoId:9,numero:'FICT/9',pacienteId:1,paciente:xss,data:'2026-12-16',exame:'Hemograma fictício',situacao:'Aguardando resultado',tom:'aviso',cancelado:false,profissional:'Médica fictícia'}]};
const medicamentos=[{codigo:'OFC-1',nome:'Dipirona fictícia',principioAtivo:'dipirona',apresentacao:'500 mg',fabricante:'Lab fictício',fonte:'Base oficial',ativo:true,daClinica:false},{codigo:'CLI-7',nome:'Fórmula da clínica <b>x</b>',principioAtivo:null,apresentacao:'creme',fabricante:null,fonte:'Clínica',ativo:true,daClinica:true}];
const cartao=(rotulo,valor,fracao=null,variacao=null)=>({rotulo,valor,fracao,variacao});
const numeros=periodo=>({periodo:periodo||'Mês',periodos:['Semana','Mês','Trimestre'],intervalo:'01/12 a 17/12/2026',profissional:'Médica fictícia',daClinica:false,nota:null,divida:'1 evolução a escrever.',pendentes:1,semMovimento:periodo==='Semana',leituraCompletude:'95% das sessões com evolução.',notaOcupacao:null,dicaOcupacao:null,cartoes:[cartao('Sessões atendidas','42',null,{texto:'+5',leitura:'Melhorou',rotulo:'vs. período anterior',detalhe:null}),cartao('Pacientes','18'),cartao('Faltas','3',null,{texto:'+1',leitura:'Piorou',rotulo:'vs. período anterior',detalhe:null}),cartao('Ocupação','80%',0.8),cartao('Evoluções no prazo','95%',0.95),cartao('Primeiras consultas','4'),cartao('Alívio médio','2,1'),cartao('Retornos','30')]});
const instrumentos=[{codigo:'ODI',nome:'Oswestry fictício',descricao:'Incapacidade lombar (fictício).',fonte:'Fonte fictícia',janela:'Responda pensando nos últimos 7 dias.',unidade:'%',pontuacaoMaxima:100,aceitaItemOmitido:false,itens:[{codigo:'i1',enunciado:'Intensidade da dor',opcoes:[{valor:0,rotulo:'Nenhuma'},{valor:5,rotulo:'Forte'}]},{codigo:'i2',enunciado:'Cuidados pessoais',opcoes:[{valor:0,rotulo:'Sem ajuda'},{valor:5,rotulo:'Com ajuda'}]}]},{codigo:'EVA',nome:'EVA fictícia',descricao:'Escala visual (fictício).',fonte:'Fonte fictícia',janela:'Agora.',unidade:'',pontuacaoMaxima:10,aceitaItemOmitido:true,itens:[{codigo:'e1',enunciado:'Dor agora',opcoes:[{valor:3,rotulo:'3'},{valor:7,rotulo:'7'}]}]}];
let aplicadas=[{linha:{avaliacaoId:31,data:'10/12/2026',instrumento:'Oswestry fictício',pontuacao:'40%',faixa:'Moderada',observacoes:null,temAlerta:false,alerta:null,faixaAlerta:null},versao:'v31'}];
const ficha={paciente:{id:1,nome:xss,dataNascimento:'1980-03-12',convenioNome:'Convênio fictício'},podeAtender:true,podePrescrever:true,podeExecutar:false,podeEditarFicha:true,podeAnexar:true,pagina:0,mais:false,sessoes:[],evolucoes:[],documentos:[],infusoes:[],medidas:[],anexos:[],problemas:[],enfermagem:[],exames:[{id:21,data:'2026-12-01',nome:'Hemograma fictício',valor:'Normal',unidade:null}],avaliacoes:[{id:31,data:'2026-12-10',instrumentoNome:'Oswestry fictício',pontuacao:40,pontuacaoMaxima:100,unidade:'%',respostas:[{enunciado:'Intensidade da dor',opcaoRotulo:'Forte',valor:5}]}]};
let falharDor=true;
page.on('pageerror',e=>erros.push(e.message+' @ '+String(e.stack).split('\n').slice(1,4).join(' | ')));
page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy/.test(m.text()))erros.push('CSP: '+m.text().slice(0,160));});
page.on('dialog',d=>{erros.push('alert: '+d.message());d.dismiss();});
await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,body=req.method()==='POST'?req.postDataJSON():null;let json={};
  pedidos.push({metodo:req.method(),p,q:u.search,body});
  if(p==='/api/sessao')json={csrf:'teste',modo,contexto:'ficticio',demo:true,atendimento:modo==='equipe',coleta:true};
  else if(p==='/api/entrar'){modo='equipe';json={modo:'equipe',destinos:['posto']};}
  else if(p==='/api/sair')modo='entrada';
  else if(p==='/api/clinico/acesso')json=perfil==='enfermagem'?{nome:'Enfermeira fictícia',atender:false,prescrever:false,enfermagem:true,sessoesEnfermagem:true,modalidades:[]}:{nome:'Médica fictícia',atender:true,prescrever:true,enfermagem:false,sessoesEnfermagem:false,modalidades:[{codigo:0,nome:'Acupuntura'}]};
  else if(p==='/api/clinico/dia')json={profissional:'Médica fictícia',horarios:[]};
  else if(p==='/api/clinico/a1'||p==='/api/clinico/safeid')json={habilitado:false};
  else if(p==='/api/posto/enfermagem/sessoes/buscar')json={itens:[],mais:false};
  else if(p==='/api/posto/semana')json=semana(u.searchParams.get('data'));
  else if(p==='/api/posto/prontuarios')json=prontuarios;
  else if(p==='/api/posto/exames')json=exames;
  else if(p==='/api/posto/numeros')json=numeros(u.searchParams.get('periodo'));
  else if(p==='/api/posto/medicamentos'&&req.method()==='GET'){const b=(u.searchParams.get('busca')||'').toLowerCase(),lista=medicamentos.filter(m=>!b||m.nome.toLowerCase().includes(b));json={resumo:`${lista.length} medicamento(s)`,total:medicamentos.length,encontrados:lista.length,teto:50,podeEditar:true,medicamentos:lista};}
  else if(p==='/api/posto/medicamentos'){assert.ok(body.idempotencia);if(body.codigo){const m=medicamentos.find(x=>x.codigo===body.codigo);Object.assign(m,body);}else medicamentos.push({...body,codigo:'CLI-'+(medicamentos.length+1),fonte:'Clínica',daClinica:true});json={nome:body.nome};}
  else if(p==='/api/posto/pacientes/1')json=ficha;
  else if(p==='/api/posto/pacientes/1/evolucao-dor'){if(falharDor){falharDor=false;await route.fulfill({status:503,json:{erro:'Serviço indisponível no momento. Tente de novo.'}});return;}json={dorInicial:'8',dorAtual:'3',ganhoAcumulado:'5 pontos',alivioMedio:'2,1',resumo:'4 sessões com dor registrada.',tendencia:'A dor vem caindo.',tendenciaPreocupa:false,temCurva:true,linhas:[{data:'01/12',antes:'8',depois:'6',variacao:'-2',aliviou:true},{data:'08/12',antes:'6',depois:'4',variacao:'-2',aliviou:true},{data:'15/12',antes:'5',depois:'3',variacao:'-2',aliviou:true}],curvaAntes:[{rotulo:'01/12',valor:8},{rotulo:'08/12',valor:6},{rotulo:'15/12',valor:5}],curvaDepois:[{rotulo:'01/12',valor:6},{rotulo:'08/12',valor:4},{rotulo:'15/12',valor:3}]};}
  else if(p==='/api/posto/pacientes/1/avaliacoes'&&req.method()==='GET'){const escolhido=u.searchParams.get('instrumento')||'ODI';json={ressalva:'Escalas são apoio; não substituem o exame clínico.',resumo:`${aplicadas.length} aplicação(ões)`,podeAplicar:true,todos:u.searchParams.get('todos')==='true',escolhido,instrumentos,aplicadas:aplicadas.filter(a=>instrumentos.find(i=>i.codigo===escolhido).nome===a.linha.instrumento),leitura:escolhido==='ODI'?{primeira:'40%',atual:'40%',ganho:'0',faixa:'Moderada',frase:'Uma aplicação até agora.',temCurva:false,curva:[]}:null};}
  else if(p==='/api/posto/pacientes/1/avaliacoes'){assert.ok(body.idempotencia);assert.equal(body.instrumentoCodigo,'ODI');assert.deepEqual(body.respostas,{i1:5,i2:0});assert.equal(body.data,hoje);aplicadas=[{linha:{avaliacaoId:32,data:'17/12/2026',instrumento:'Oswestry fictício',pontuacao:'50%',faixa:'Moderada',observacoes:body.observacoes,temAlerta:false,alerta:null,faixaAlerta:null},cancelada:false,versao:'v32'},...aplicadas];json={id:32,pontuacao:'50%',faixa:'Moderada',alerta:null};}
  else if(p==='/api/posto/pacientes/1/avaliacoes/31/cancelar'){assert.ok(body.idempotencia);assert.equal(body.versao,'v31');assert.equal(body.motivo,'Aplicada no paciente errado');aplicadas=aplicadas.filter(a=>a.linha.avaliacaoId!==31);}
  await route.fulfill({json});
});
const contar=(metodo,caminho)=>pedidos.filter(x=>x.metodo===metodo&&x.p===caminho).length;
const semRolagemLateral=async rotulo=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${rotulo}: nada rola para o lado`);
async function axe(rotulo){await page.mouse.move(1,1);await page.waitForTimeout(400);const v=(await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations.map(v=>({id:v.id,alvos:v.nodes.map(n=>n.target),resumo:v.nodes.map(n=>n.failureSummary)}));assert.deepEqual(v,[],`${rotulo} sem violação WCAG AA`);}
async function entrar(){await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticio');await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByRole('heading',{name:'Meu dia',exact:true}).waitFor();}
try{
  await mkdir('artifacts',{recursive:true});
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);await entrar();
  for(const nome of ['Minha semana','Meus números','Prontuários','Exames','Medicamentos'])assert.equal(await page.getByRole('button',{name:nome,exact:true}).isVisible(),true,`menu da médica mostra ${nome}`);

  // Minha semana: setas, data impossível, sessão abre a ficha e a ficha volta para a semana.
  await page.getByRole('button',{name:'Minha semana',exact:true}).click();
  await page.getByRole('heading',{name:'Minha semana',exact:true}).waitFor();
  assert.equal(await page.locator('#nav-semana').getAttribute('aria-current'),'page');
  assert.equal(await page.locator('.semana-dia').count(),7);
  assert.equal(await page.locator('.semana-dia.hoje').count(),1);
  assert.equal(await page.locator('.semana-dia.hoje .semana-hoje').innerText(),'Hoje','o dia de hoje se diz por escrito, não só pela borda');
  // Dia vazio diz "Sem sessões." uma vez só; dia com bloqueio mostra o bloqueio e não repete; o "—" da API não aparece.
  assert.equal(await page.locator('.semana-dia').nth(0).innerText().then(t=>t.split('Sem sessões').length-1),1);
  assert.equal(await page.locator('.semana-dia').nth(5).locator('.semana-livre').count(),0);
  assert.ok(!(await page.locator('.semana-grade').innerText()).includes('—'));
  assert.equal(await page.locator('.semana-sessao img').count(),0,'nome do paciente é texto, não HTML');
  assert.match(await page.locator('.semana-sessao').first().innerText(),/evolução a escrever/);
  await axe('Minha semana');await semRolagemLateral('Minha semana em 1366');
  await page.screenshot({path:'artifacts/consultorio-semana-1366.png',fullPage:true});
  const proxima=page.getByRole('button',{name:'Próxima semana'});await proxima.dblclick();
  await page.waitForFunction(()=>document.querySelector('#semana-data')?.value==='2026-12-24');
  assert.equal(pedidos.filter(x=>x.p==='/api/posto/semana'&&x.q==='?data=2026-12-24').length,1,'clique duplo na seta busca uma vez só');
  assert.equal(await page.getByRole('button',{name:'Próxima semana'}).isDisabled(),true,'sem semana seguinte, a seta fica desligada');
  await page.locator('#semana-data').fill('9999-01-01');await page.locator('#semana-data').dispatchEvent('change');
  await page.getByText('Data fora do intervalo aceito; mostrando a semana atual.').waitFor();
  await page.locator('.semana-sessao').first().click();
  await page.getByRole('tab',{name:'Dados e alertas'}).waitFor();
  await page.getByRole('button',{name:'← Minha semana'}).click();
  await page.getByRole('heading',{name:'Minha semana',exact:true}).waitFor();
  await page.setViewportSize({width:390,height:844});await semRolagemLateral('Minha semana no celular');
  await page.screenshot({path:'artifacts/consultorio-semana-390.png',fullPage:true});
  await page.setViewportSize({width:1366,height:900});

  // Prontuários: o filtro "A escrever" e o atalho para escrever a evolução.
  await page.getByRole('button',{name:'Prontuários',exact:true}).click();
  await page.getByRole('heading',{name:'Prontuários',exact:true}).waitFor();
  assert.equal(await page.locator('.posto-linha').count(),2);
  await page.getByRole('button',{name:'A escrever (1)'}).click();
  await page.waitForFunction(()=>document.querySelector('[data-filtro="escrever"]')?.getAttribute('aria-pressed')==='true');
  assert.equal(await page.locator('.posto-linha').count(),1);
  assert.equal(await page.getByRole('button',{name:'A escrever (1)'}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByRole('button',{name:'Escrever evolução'}).isVisible(),true);
  await axe('Prontuários');

  // Exames: a lista abre a aba Exames da ficha, já sem as avaliações misturadas.
  await page.getByRole('button',{name:'Exames',exact:true}).click();
  await page.getByRole('heading',{name:'Exames',exact:true}).waitFor();
  assert.match(await page.locator('main').innerText(),/Hemograma fictício/);
  await axe('Exames');
  await page.getByRole('button',{name:'Abrir exames do paciente'}).click();
  await page.getByRole('heading',{name:'Resultados de exames'}).waitFor();
  assert.equal(await page.getByRole('tab',{name:'Exames',exact:true}).getAttribute('aria-selected'),'true');
  assert.equal(await page.getByText('Avaliações clínicas').count(),0,'avaliações saíram da aba de exames');

  // Ficha › Evolução da dor: a primeira leitura falha, "Tentar de novo" carrega.
  await page.getByRole('tab',{name:'Evolução da dor'}).click();
  await page.getByRole('button',{name:'Tentar de novo'}).click();
  await page.getByRole('heading',{name:'Evolução da dor'}).waitFor();
  assert.equal(await page.locator('.consultorio-curva polyline').count(),2,'curva antes e depois');
  assert.equal(await page.locator('.consultorio-tabela tbody tr').count(),3);
  assert.match(await page.locator('.consultorio-tabela tbody tr').first().innerText(),/15\/12/,'sessão mais recente primeiro');
  await axe('Evolução da dor');
  await page.screenshot({path:'artifacts/consultorio-dor.png',fullPage:true});

  // Ficha › Avaliações: aplicar com campos vazios, voltar no meio, clique duplo, cancelar sem motivo.
  await page.getByRole('tab',{name:'Avaliações'}).click();
  await page.getByRole('heading',{name:'Avaliações',exact:true}).waitFor();
  await page.getByText('Respostas').click();assert.match(await page.locator('details').innerText(),/Intensidade da dor/);
  await axe('Avaliações');
  await page.getByRole('button',{name:'Aplicar escala'}).click();
  await page.getByRole('button',{name:'Gravar aplicação'}).click();
  assert.match(await page.locator('#erro-dialogo').textContent(),/Responda ao menos um item/);
  await page.getByLabel('Forte').check();
  await page.getByRole('button',{name:'Gravar aplicação'}).click();
  assert.match(await page.locator('#erro-dialogo').textContent(),/Falta responder 1 item/);
  assert.equal(contar('POST','/api/posto/pacientes/1/avaliacoes'),0,'nada é enviado com a escala incompleta');
  await page.locator('#dialogo').getByRole('button',{name:'Voltar',exact:true}).click();
  assert.equal(await page.locator('#dialogo').evaluate(d=>d.open),true,'voltar com respostas marcadas pergunta antes de descartar');
  await page.locator('#dialogo [data-continuar]').click();
  // O Voltar do navegador (o do celular) também pergunta: as respostas marcadas não somem nem a pessoa sai do portal.
  const endereco=page.url();await page.goBack();
  await page.locator('#dialogo [data-continuar]').waitFor();
  assert.equal(page.url(),endereco,'Voltar do navegador com a escala marcada fica no portal');
  await page.locator('#dialogo [data-continuar]').click();
  assert.equal(await page.getByLabel('Forte').isChecked(),true,'as respostas continuam marcadas');
  await page.getByLabel('Sem ajuda').check();
  await page.locator('#escala-obs').fill('Aplicada na sessão (fictício)');
  await page.getByRole('button',{name:'Gravar aplicação'}).dblclick();
  await page.getByText('Oswestry fictício gravada: 50% · Moderada.').waitFor();
  assert.equal(contar('POST','/api/posto/pacientes/1/avaliacoes'),1,'clique duplo grava uma aplicação');
  await page.locator('[data-consultorio="cancelar-escala"][data-id="31"]').click();
  await page.getByRole('button',{name:'Cancelar aplicação',exact:true}).click();
  assert.match(await page.locator('#erro-dialogo').textContent(),/Informe o motivo/);
  await page.getByLabel('Motivo do cancelamento').fill('Aplicada no paciente errado');
  await page.getByRole('button',{name:'Cancelar aplicação',exact:true}).click();
  await page.getByText('Aplicação cancelada. Ela fica guardada no prontuário, fora da curva.').waitFor();
  // Como no app e na API: a cancelada sai da lista (a consulta do serviço não a traz).
  await page.locator('[data-consultorio="cancelar-escala"][data-id="31"]').waitFor({state:'detached'});
  await page.locator('#escala-escolhida').selectOption('EVA');
  await page.waitForFunction(()=>document.querySelector('#escala-escolhida')?.value==='EVA');
  assert.ok(pedidos.some(x=>x.p==='/api/posto/pacientes/1/avaliacoes'&&x.q.includes('instrumento=EVA')));
  await page.locator('#escalas-todas').check();
  await page.waitForFunction(()=>document.querySelector('#escalas-todas')?.checked===true);
  assert.ok(pedidos.some(x=>x.p==='/api/posto/pacientes/1/avaliacoes'&&x.q.includes('todos=true')));

  // Medicamentos: busca, nome vazio, clique duplo e edição do cadastrado pela clínica.
  await page.getByRole('button',{name:'Medicamentos',exact:true}).click();
  await page.getByRole('heading',{name:'Medicamentos',exact:true}).waitFor();
  assert.equal(await page.locator('main b').count(),0,'nome do medicamento é texto');
  await page.getByLabel('Nome ou princípio ativo').fill('dipi');await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#conteudo .posto-linha').length===1);
  await page.getByRole('button',{name:'Cadastrar medicamento'}).click();
  await page.getByRole('button',{name:'Salvar medicamento'}).click();
  assert.equal(await page.locator('#erro-dialogo').textContent(),'Informe o nome do medicamento.');
  assert.equal(contar('POST','/api/posto/medicamentos'),0);
  await page.getByLabel('Nome comercial ou genérico').fill('Pomada fictícia');
  await page.getByRole('button',{name:'Salvar medicamento'}).dblclick();
  await page.getByText('Pomada fictícia salvo no catálogo.').waitFor();
  assert.equal(contar('POST','/api/posto/medicamentos'),1,'clique duplo cadastra um só');
  await page.getByLabel('Nome ou princípio ativo').fill('');await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#conteudo .posto-linha').length===3);
  await page.getByRole('button',{name:'Editar'}).first().click();
  assert.equal(await page.getByLabel('Nome comercial ou genérico').inputValue(),'Fórmula da clínica <b>x</b>');
  await page.getByLabel('Disponível para novas receitas').uncheck();
  await page.getByRole('button',{name:'Salvar medicamento'}).click();
  await page.getByText('Fórmula da clínica <b>x</b> salvo no catálogo.').waitFor();
  assert.equal(pedidos.filter(x=>x.p==='/api/posto/medicamentos'&&x.metodo==='POST').at(-1).body.ativo,false);
  await axe('Medicamentos');

  // Meus números: períodos, cartões e o período sem movimento.
  await page.getByRole('button',{name:'Meus números',exact:true}).click();
  await page.getByRole('heading',{name:'Meus números',exact:true}).waitFor();
  assert.equal(await page.locator('.numero-cartao').count(),8);
  assert.equal(await page.locator('.numero-variacao[data-leitura="piorou"]').count(),1);
  const larguras=await page.locator('.numero-barra span').evaluateAll(l=>l.map(b=>b.style.width));
  assert.ok(larguras.length>0&&larguras.every(w=>/^\d+%$/.test(w)),'as barras recebem a largura: '+larguras.join(','));
  await axe('Meus números');
  await page.screenshot({path:'artifacts/consultorio-numeros-1366.png',fullPage:true});
  await page.getByRole('button',{name:'Semana',exact:true}).click();
  await page.getByRole('heading',{name:'Sem atendimentos neste período'}).waitFor();
  await page.getByRole('button',{name:'Ver as evoluções a escrever'}).click();
  await page.getByRole('heading',{name:'Prontuários',exact:true}).waitFor();
  assert.equal(await page.locator('.posto-linha').count(),1,'o atalho abre a lista já filtrada');

  // Enfermagem: nenhuma das telas do Consultório aparece no menu.
  await page.locator('#sair').click();perfil='enfermagem';
  await page.getByLabel('Usuário',{exact:true}).waitFor();
  await page.getByLabel('Usuário',{exact:true}).fill('ficticio');await page.getByLabel('Senha',{exact:true}).fill('ficticio');await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.waitForFunction(()=>document.body.classList.contains('portal-autenticado'));await page.waitForTimeout(500);
  for(const id of ['nav-semana','nav-numeros','nav-prontuarios','nav-exames','nav-medicamentos'])assert.equal(await page.locator('#'+id).isHidden(),true,`${id} fica fora do menu da enfermagem`);
  assert.deepEqual(erros,[]);
  console.log('Consultório no portal: semana, prontuários, exames, medicamentos, números, dor e avaliações aprovados.');
}catch(e){console.error({ultimos:pedidos.slice(-6).map(x=>x.metodo+' '+x.p),erros,url:page.url(),tela:await page.locator('main').innerText().catch(()=>null),dialogo:await page.locator('#dialogo').innerText().catch(()=>null)});await page.screenshot({path:'artifacts/consultorio-falha.png',fullPage:true}).catch(()=>{});throw e;}finally{await browser.close();server.close();}
