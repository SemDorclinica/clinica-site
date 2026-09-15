const app = document.querySelector('#app');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const data = value => value ? value.slice(0,10).split('-').reverse().join('/') : 'Não informado';
const rotulo = {preparado:'Aguardando assinatura',recebido:'Finalizando documento',finalizando:'Finalizando documento',arquivado:'Assinado e arquivado',falha:'Arquivamento pendente',recusado:'Recusa registrada',encerrado:'Coleta encerrada',expirado:'Prazo encerrado'};
let csrf, sessao, timer, prazoTimer, geracao = 0, pagina = '', coletas = [], assinatura = null;
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('clinica-tablet-bloqueio') : null;
function aviso(text) { const el = document.querySelector('#erro'); if(el){el.textContent = text; el.scrollIntoView({block:'nearest'});} }
function montar(html, nome) { clearTimeout(timer); clearInterval(prazoTimer); pagina=nome; app.innerHTML=html; app.focus({preventScroll:true}); }
const erro = '<p id="erro" class="erro" role="alert"></p>';
async function api(path, body) {
  const versao=geracao;
  const response = await fetch('/api'+path, {method:body === undefined ? 'GET':'POST', credentials:'same-origin',cache:'no-store',headers:body === undefined ? {} : {'Content-Type':'application/json','X-CSRF-TOKEN':csrf},body:body === undefined ? undefined : JSON.stringify(body)});
  if(versao!==geracao)throw new Error('O acesso mudou. Aguarde a tela atual.');
  if(!response.ok) {
    const message = await response.json().catch(()=>({}));
    if(response.status===401 || response.status===403){ coletas=[]; assinatura=null; montar('<div class="card entrada"><h1>Acesso protegido</h1><p>Entre novamente com a conta da equipe.</p><button id="reentrar">Entrar</button></div>','bloqueado');document.querySelector('#reentrar').onclick=()=>iniciar(true); }
    throw new Error(message.erro || (response.status===429 ? 'Muitas tentativas. Aguarde um minuto antes de tentar novamente.':'Não foi possível concluir. Confira a conexão e tente novamente.'));
  }
  return response.status===204 ? null : response.json().catch(()=>null);
}
function executar(action) { return async event => {event?.preventDefault();const botao=event?.submitter || (event?.currentTarget?.tagName==='BUTTON' ? event.currentTarget:null);if(botao)botao.disabled=true;try{aviso('');await action(event);}catch(e){aviso(e.message);}finally{if(botao?.isConnected)botao.disabled=false;} }; }
function avisarBloqueio(){canal?.postMessage('revalidar');}
async function iniciar(forcarEntrada=false) {
  const minha=++geracao;clearTimeout(timer);assinatura=null;coletas=[];
  montar('<p class="estado">Conferindo acesso…</p>','carregando');
  try {
    sessao=await api('/sessao');if(minha!==geracao)return;csrf=sessao.csrf;
    if(forcarEntrada || sessao.modo==='entrada' || sessao.modo==='encerrada') entrada();
    else if(sessao.modo==='equipe') await dia();
    else await paciente();
  } catch(e){montar(`<div class="card entrada"><h1>Vamos reconectar</h1><p>${esc(e.message)}</p><button id="reconectar">Tentar novamente</button></div>`,'offline');document.querySelector('#reconectar').onclick=()=>iniciar();}
  finally{document.body.classList.remove('privado');}
}
function entrada() {
  montar(`<section class="card entrada"><p class="sobre">Termos e assinaturas</p><h1>Portal do paciente</h1><p class="muted">A equipe entra com seu usuário e senha do sistema Clinica para selecionar o paciente e preparar os termos.</p>${sessao.demo?'<p class="aviso">Demonstração local · somente pacientes fictícios.</p>':''}<form id="login" class="pilha">${erro}<label>Usuário<input name="login" autocomplete="username" required minlength="3" maxlength="80"></label><label>Senha<input name="senha" type="password" autocomplete="current-password" required maxlength="200"></label>${sessao.demo?'':'<label>Código de cadastro do tablet<input name="codigo" type="password" autocomplete="off"><small>Necessário apenas no primeiro acesso ou após renovação do cadastro.</small></label>'}<button>Entrar com segurança</button></form></section>`,'entrada');
  document.querySelector('#login').onsubmit=executar(async e=>{const form=e.currentTarget;const f=new FormData(form);await api('/entrar',{login:f.get('login'),senha:f.get('senha'),codigoTablet:f.get('codigo')});form.reset();avisarBloqueio();await iniciar();});
}
async function dia() {
  const d=await api('/dia');
  montar(`<div class="abertura linha entre"><div><p class="sobre">Painel da enfermagem · ${esc(data(d.data))}</p><h1>Termos de hoje</h1><p class="muted">Selecione o paciente para conferir os termos e colher a assinatura.</p></div><button id="sair" class="secundario">Sair</button></div><div class="card"><form id="busca" class="linha"><label>Buscar paciente<input name="q" placeholder="Nome, com pelo menos 3 letras" minlength="3" maxlength="80" required autocomplete="off"></label><button>Buscar</button><button type="button" id="hoje" class="secundario">Agenda de hoje</button></form>${erro}<div id="lista" class="lista"></div><p class="muted">O paciente também pode assinar sem agendamento. Use a busca pelo nome.</p></div>`,'dia');
  listar(d.pacientes,true);
  document.querySelector('#busca').onsubmit=executar(async e=>listar(await api('/pacientes?q='+encodeURIComponent(new FormData(e.currentTarget).get('q'))),false));
  document.querySelector('#hoje').onclick=executar(dia);
  document.querySelector('#sair').onclick=executar(async()=>{await api('/sair',{});avisarBloqueio();await iniciar();});
}
function listar(lista,agenda) {
  const el=document.querySelector('#lista');if(!el)return;
  el.innerHTML=lista.length?lista.map(p=>`<button class="paciente" data-paciente="${Number(agenda?p.pacienteId:p.id)}">${agenda?`<time>${esc(p.horario.slice(11,16))}</time>`:''}<span>${esc(p.nome)}<small>Nascimento: ${esc(data(p.nascimento))}</small></span><span class="seta" aria-hidden="true">→</span></button>`).join(''):'<p>Nenhum paciente encontrado neste recorte.</p>';
  el.querySelectorAll('[data-paciente]').forEach(b=>b.onclick=executar(()=>conferir(Number(b.dataset.paciente))));
}
async function conferir(id) {
  const p=await api('/pacientes/'+id);
  montar(`<div class="abertura"><p class="sobre">Preparar coleta</p><h1>${esc(p.nome)}</h1><p class="muted">Nascimento no cadastro: ${esc(data(p.nascimento))}</p></div><div class="colunas"><aside class="card"><h2>Antes de entregar</h2><p>Confira nome, nascimento e documento de identidade com o paciente.</p><p class="nota">A enfermeira registra a coleta. Somente o paciente assina os termos.</p><button class="secundario" id="voltar">Trocar paciente</button></aside><section class="card"><h2>Conferência de identidade</h2><form id="preparar" class="pilha">${erro}<label>Data de nascimento confirmada pelo paciente<input type="date" name="nascimento" required></label><label>Documento conferido presencialmente<input name="identidade" placeholder="Ex.: documento com foto conferido" required maxlength="150" autocomplete="off"></label><h3>Documentos para assinatura</h3>${p.modelos.map(m=>`<label class="escolha"><input type="checkbox" name="modelos" value="${m.id}" ${m.coberto?'disabled':''}><span>${esc(m.nome)}<small>${m.coberto?'Já assinado e vigente':m.diario?'Termo válido para o dia':'Consentimento contínuo'}</small></span></label>`).join('')}<p class="nota">Ao entregar, o tablet mostrará apenas os termos deste paciente. O retorno ao painel exige uma nova entrada da equipe.</p><button ${!p.modelos.some(m=>!m.coberto)?'disabled':''}>Entregar tablet ao paciente</button></form><div class="historico"><h2>Documentos no prontuário</h2>${p.documentos.length?p.documentos.map(d=>`<article><h3>${esc(d.titulo)}</h3><p class="muted">${esc(d.numero)} · ${esc(data(d.data))}</p><span class="selo">${esc(d.canceladoEm?'Cancelado':d.pacienteRecusouEm?'Recusa registrada':d.coleta?rotulo[d.coleta.estado]:d.pacienteAssinadoEm?'Assinado':'Aguardando assinatura')}</span>${d.alerta?'<p class="aviso">Resposta requer avaliação da equipe. A assinatura não libera o procedimento.</p>':''}${d.arquivado?`<p><a href="/api/documentos/${d.id}/via" target="_blank" rel="noopener">Abrir via assinada</a></p>`:''}${d.coleta?.estado==='falha'?`<button type="button" class="secundario" data-retomar="${esc(d.coleta.id)}">Retomar arquivamento</button>`:''}</article>`).join(''):'<p class="muted">Nenhum termo emitido.</p>'}</div></section></div>`,'conferencia');
  document.querySelector('#voltar').onclick=executar(dia);
  document.querySelector('#preparar').onsubmit=executar(async e=>{const f=new FormData(e.currentTarget);const modelos=f.getAll('modelos').map(Number);if(!modelos.length)throw new Error('Selecione pelo menos um termo pendente.');await api('/preparar',{pacienteId:id,modelos,nascimento:f.get('nascimento'),identidadeConferida:f.get('identidade')});avisarBloqueio();await iniciar();});
  document.querySelectorAll('[data-retomar]').forEach(b=>b.onclick=executar(async()=>{await api('/coletas/'+b.dataset.retomar+'/retomar',{});await conferir(id);}));
}
async function paciente() {
  coletas=await api('/coletas');const proxima=coletas.find(c=>c.estado==='preparado');
  if(proxima) ler(proxima);else await resultado();
}
function ler(c) {
  const d=c.documento;
  montar(`<div class="colunas"><aside class="card"><p class="sobre">Seu documento</p><h2>${esc(d.nome)}</h2><p class="muted">Nascimento: ${esc(data(d.nascimento))}</p><ol class="passos">${coletas.map((v,i)=>`<li class="${v.id===c.id?'atual':''}">${i+1}. ${v.estado==='arquivado'?'Assinado':v.id===c.id?'Leia e assine':'Outro termo'}</li>`).join('')}</ol><p>Leia com calma. Se tiver dúvidas, chame a enfermeira antes de assinar.</p><button id="ajuda" class="secundario">Chamar a enfermeira</button><p><small>Seus termos ficam guardados no seu prontuário.</small></p></aside><section class="card"><p class="sobre">Leitura e assinatura · ${esc(d.numero)}</p><h1>${esc(d.titulo)}</h1><div class="texto-termo">${esc(d.corpo)}</div><form id="rubricar">${erro}<h2>Suas respostas</h2><p class="muted">Responda cada declaração. Nenhuma resposta vem marcada.</p>${d.itens.map(i=>`<fieldset><legend>${esc(i.descricao)}</legend>${i.detalhe?`<p class="muted">${esc(i.detalhe)}</p>`:''}<div class="radios">${['Sim','Não'].map(r=>`<label><input type="radio" name="resposta-${i.ordem}" value="${r}" required>${r}</label>`).join('')}</div>${i.codigo==='ALERGIAS_TABLET'?'<label id="relato" hidden>Quais alergias? (opcional)<textarea name="alergiasDetalhes" maxlength="500"></textarea></label><p id="alergia-aviso" class="aviso" hidden>Avise a equipe sobre suas alergias antes do procedimento. Sua resposta ficará registrada.</p>':''}</fieldset>`).join('')}<h2>Sua rubrica</h2><p id="orientacao" role="status">Responda todas as declarações, incluindo alergias, para liberar a rubrica.</p><div id="area-rubrica" class="rubrica bloqueada"><canvas id="canvas" width="1200" height="400" aria-label="Área para desenhar sua rubrica com dedo ou caneta" aria-disabled="true"></canvas></div><button type="button" class="secundario" id="limpar">Limpar rubrica</button><label class="confirmacao"><input type="checkbox" name="confirmo" required><span>Confirmo minhas respostas e desejo assinar este documento com a rubrica acima.</span></label><div class="acoes"><button id="enviar" disabled>Confirmar e assinar</button><button type="button" id="recusar" class="secundario">Não desejo assinar</button></div></form></section></div>`,'leitura');
  const form=document.querySelector('#rubricar'),canvas=document.querySelector('#canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  const prazo=document.createElement('p');prazo.className='aviso';prazo.setAttribute('role','status');form.before(prazo);
  function avisarPrazo(){
    const restante=c.expiraEm-Date.now();
    if(Number.isFinite(restante)&&restante<=0){clearInterval(prazoTimer);queueMicrotask(()=>{if(prazo.isConnected)iniciar();});return;}
    prazo.textContent=(restante<=300000?'O prazo desta leitura termina em até 5 minutos. Chame a enfermeira se precisar de mais tempo. ':'')+'Mantenha esta página aberta até enviar. Atualizar a página ou trocar de aplicativo apaga uma rubrica ainda não enviada.';
  }
  avisarPrazo();prazoTimer=setInterval(avisarPrazo,30000);
  let permitido=false,desenhando=false,temTraco=false,distancia=0,ultimo,pendente=null;
  function limpar(){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);temTraco=false;distancia=0;pendente=null;form.elements.confirmo.checked=false;atualizar();}
  function atualizar(){const completas=d.itens.every(i=>form.elements['resposta-'+i.ordem].value);permitido=!!completas&&!pendente;canvas.setAttribute('aria-disabled',String(!permitido));document.querySelector('#area-rubrica').classList.toggle('bloqueada',!permitido);document.querySelector('#enviar').disabled=!(completas&&temTraco&&form.elements.confirmo.checked);document.querySelector('#orientacao').textContent=completas?'Desenhe sua rubrica com o dedo ou uma caneta.':'Responda todas as declarações, incluindo alergias, para liberar a rubrica.';}
  limpar();
  form.addEventListener('change',e=>{if(e.target.name.startsWith('resposta-')){if(temTraco)aviso('As respostas mudaram. Faça uma nova rubrica para confirmar o conteúdo atualizado.');limpar();const alergia=d.itens.find(i=>i.codigo==='ALERGIAS_TABLET');if(alergia){const sim=form.elements['resposta-'+alergia.ordem].value==='Sim';document.querySelector('#relato').hidden=!sim;document.querySelector('#alergia-aviso').hidden=!sim;if(!sim)form.elements.alergiasDetalhes.value='';}}atualizar();});
  form.elements.alergiasDetalhes?.addEventListener('input',()=>{if(temTraco)aviso('O relato mudou. Faça uma nova rubrica.');limpar();});
  const ponto=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];};
  canvas.addEventListener('pointerdown',e=>{if(!permitido)return;e.preventDefault();desenhando=true;ultimo=ponto(e);canvas.setPointerCapture(e.pointerId);ctx.strokeStyle='#18343f';ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';});
  canvas.addEventListener('pointermove',e=>{if(!desenhando)return;e.preventDefault();const p=ponto(e);ctx.beginPath();ctx.moveTo(...ultimo);ctx.lineTo(...p);ctx.stroke();distancia+=Math.hypot(p[0]-ultimo[0],p[1]-ultimo[1]);ultimo=p;temTraco=distancia>40;atualizar();});
  ['pointerup','pointercancel','lostpointercapture'].forEach(tipo=>canvas.addEventListener(tipo,()=>{desenhando=false;atualizar();}));
  document.querySelector('#limpar').onclick=limpar;
  document.querySelector('#ajuda').onclick=()=>pausar(false,c);
  document.querySelector('#recusar').onclick=()=>pausar(true,c);
  form.onsubmit=executar(async()=>{if(!temTraco || !form.reportValidity())return;const respostas=Object.fromEntries(d.itens.map(i=>[i.ordem,form.elements['resposta-'+i.ordem].value]));pendente??={idempotencia:crypto.randomUUID(),conteudoHash:c.conteudoHash,respostas,alergiasDetalhes:form.elements.alergiasDetalhes?.value||null,tracoPng:canvas.toDataURL('image/png').split(',')[1],confirmo:true};assinatura=pendente;await api('/coletas/'+c.id+'/assinar',pendente);assinatura=null;await paciente();});
}
function pausar(recusa,c){
  montar(`<section class="card concluido"><p class="sobre">${recusa?'Sua decisão':'Precisa de ajuda?'}</p><h1>${recusa?'Você pode recusar a assinatura.':'Chame a enfermeira.'}</h1><p>${recusa?'A recusa será registrada nos termos ainda não enviados. Os documentos já assinados continuam preservados.':'A equipe precisa entrar novamente para retomar o atendimento. Uma assinatura já enviada continua sendo arquivada.'}</p><form id="encerrar" class="pilha">${erro}${recusa?'<label>Motivo da recusa<textarea name="motivo" required maxlength="500"></textarea></label>':''}<button>${recusa?'Registrar recusa e encerrar':'Encerrar leitura e chamar equipe'}</button><button type="button" id="continuar" class="secundario">Continuar lendo</button></form></section>`,'pausa');
  document.querySelector('#continuar').onclick=()=>ler(c);
  document.querySelector('#encerrar').onsubmit=executar(async e=>{await api('/encerrar',{recusa,motivo:recusa?new FormData(e.currentTarget).get('motivo'):null});coletas=[];avisarBloqueio();neutro(recusa?'Recusa registrada':'Leitura encerrada','Entregue o tablet à enfermeira para continuar seu atendimento.');});
}
function neutro(titulo,texto){montar(`<section class="card concluido"><span class="icone" aria-hidden="true">✓</span><p class="sobre">Coleta de termos</p><h1>${esc(titulo)}</h1><p>${esc(texto)}</p>${erro}<button id="equipe">Retornar à equipe</button></section>`,'neutro');document.querySelector('#equipe').onclick=()=>iniciar(true);}
async function resultado(){
  const concluido=coletas.length>0&&coletas.every(c=>c.estado==='arquivado');const falha=coletas.some(c=>c.estado==='falha');
  if(!coletas.length || coletas.some(c=>['expirado','encerrado','recusado'].includes(c.estado))){neutro('Coleta encerrada','Entregue o tablet à enfermeira. As rubricas já enviadas continuam preservadas.');return;}
  neutro(concluido?'Assinado e arquivado':falha?'Sua rubrica foi recebida':'Finalizando documento',concluido?'Seus documentos foram guardados no prontuário. Entregue o tablet à enfermeira.':falha?'O arquivamento precisa de ajuda da equipe. Sua rubrica está guardada; não é necessário assinar novamente.':'Estamos guardando a via assinada no prontuário. Aguarde a confirmação.');
  if(!concluido&&!falha){const g=geracao;timer=setTimeout(async()=>{try{const novas=await api('/coletas');if(g!==geracao||pagina!=='neutro')return;coletas=novas;await resultado();}catch(e){aviso(e.message);}},4000);}
}
canal?.addEventListener('message',()=>{document.body.classList.add('privado');iniciar();});
window.addEventListener('pageshow',e=>{if(e.persisted)iniciar();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);document.body.classList.add('privado');}else iniciar();});
iniciar();
