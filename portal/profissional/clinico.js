import {criarPlanejamentoEnfermagem} from './planejamento-enfermagem.js';
import {criarContinuidade,botaoLiberacao,continuidadeAtiva} from './continuidade.js';
import {criarA1} from './a1.js';
import {criarSafeId,podeAssinar,safeIdDisponivel} from './safeid.js';
import {criarProgressoInfusao,textoProgressoInfusao} from './progresso-infusao.js';
import {perguntarMateriais} from './materiais.js';
import {prepararModelos} from './modelos-documento.js';
import {criarBibliotecaModelos} from './modelos.js';
import {criarPosto} from './posto.js';
import {rotuloTipo,botoesDoAssinado} from './documento-assinado.js';
import {imprimirPdf,limparImpressaoPdf} from './impressao-pdf.js';
import {resumoFaturamento,assinaturasInfusao,rotuloPrescricao} from './confirmacoes.js';
import {criarEntrada} from './entrada-dois-fatores.js';
import {criarConflitoEvolucao} from './conflito-evolucao.js';
import {quantidade} from './contagem.js';
const main=document.querySelector('#conteudo'), dialog=document.querySelector('#dialogo'), shield=document.querySelector('#protecao');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dia=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'Não informado';
const hora=v=>v?String(v).slice(11,16):'';
const hoje=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const nomes={AcupunturaSimples:'Acupuntura',AcupunturaComEletro:'Acupuntura e eletro',BsvComAcupuntura:'BSV + acupuntura',BsvApenas:'BSV',Consulta:'Consulta'};
const campos=[['queixaPrincipal','Queixa principal'],['historiaDoencaAtual','História da doença atual'],['exameFisico','Exame físico'],['hipoteseDiagnostica','Hipótese diagnóstica'],['conduta','Conduta'],['orientacoes','Orientações'],['planoTerapeutico','Plano terapêutico']];
const tecnicas=['Agulha','Eletroacupuntura','Moxa','Ventosa','Auriculoterapia','Laser','Outra'];
let estado={sessao:null,csrf:null,data:hoje(),pagina:'entrada',registro:null,rascunho:null,aba:'evolucao',alterado:false,ocupado:false,safeid:false};
let geracao=0,ocultarTimer,inatividade,ultimaInteracao=Date.now(),ultimaMensagemAtividade=0,ultimoPing=Date.now(),ultimaTentativaPing=0,pingPendente=null,erroPing=null,pdfAberto=null,revisaoAcesso=0;const envios=new Map();
const canal='BroadcastChannel'in window?new BroadcastChannel('clinica-tablet-bloqueio'):null;
const erroHTML='<p id="erro" class="erro" role="alert"></p>';
const progressoInfusao=criarProgressoInfusao();
function avisar(t){const e=dialog.open?dialog.querySelector('#erro-dialogo'):document.querySelector('#erro');if(e)e.textContent=t;}
function toast(t,confirmado=false){const e=document.querySelector('#mensagem');e.classList.toggle('confirmado',confirmado);e.replaceChildren();if(confirmado){const icone=document.createElement('span');icone.textContent='✓';icone.setAttribute('aria-hidden','true');e.append(icone,document.createTextNode(' '));}e.append(document.createTextNode(t));e.hidden=false;clearTimeout(ocultarTimer);ocultarTimer=setTimeout(()=>e.hidden=true,6500);}
function limparPdf(){limparImpressaoPdf();if(pdfAberto){const antigo=pdfAberto;pdfAberto=null;antigo.destroy().catch(()=>{});}dialog.querySelector('#pdf-paginas')?.replaceChildren();}
dialog.addEventListener('close',limparPdf);
// R9-D2: com um campo em foco o rodapé do editor fica preso embaixo; apertar um botão dele não tira o foco do campo,
// senão o rodapé volta ao lugar entre o apertar e o soltar e o toque se perde.
document.addEventListener('mousedown',e=>{if(e.button===0&&e.target.closest?.('.rodape-editor button')&&document.activeElement?.matches('textarea,input:not([type=checkbox]):not([type=radio])'))e.preventDefault();});
// R5-D10 / R4-1: janela com algo digitado não fecha calada. O ✕, o Voltar da janela, o Esc e o
// Voltar do navegador perguntam antes de descartar; busca, senha (que se apaga ao fechar), marcações e escolhas de lista não contam: só o que a pessoa digitou.
let historicoDialogo=false,ignorarPop=false;
function dialogoSujo(){return dialog.open&&dialog.dataset.sujo==='1';}
function fecharDialogo(){if(dialogoSujo())perguntarDescarte();else dialog.close();}
function perguntarDescarte(){
  const acoes=dialog.querySelector('.dialogo-acoes');
  if(!acoes){dialog.close();return;}
  if(acoes.querySelector('.descartar-pergunta')){acoes.querySelector('[data-continuar]')?.focus();return;}
  const guardadas=[...acoes.children].map(e=>[e,e.hidden]);
  const caixa=document.createElement('div');caixa.className='descartar-pergunta';caixa.setAttribute('role','alert');
  caixa.innerHTML='<p>O que você preencheu nesta janela ainda não foi salvo. Descartar?</p><div class="acoes"><button type="button" class="secundario" data-continuar>Continuar preenchendo</button><button type="button" class="perigo-solido" data-descartar>Descartar</button></div>';
  guardadas.forEach(([e])=>e.hidden=true);acoes.append(caixa);
  caixa.querySelector('[data-continuar]').onclick=()=>{caixa.remove();guardadas.forEach(([e,h])=>e.hidden=h);};
  caixa.querySelector('[data-descartar]').onclick=()=>{dialog.dataset.sujo='';dialog.close();};
  caixa.querySelector('[data-continuar]').focus();
}
dialog.addEventListener('input',e=>{if(!e.target.closest?.('.dialogo-corpo')||e.target.tagName==='SELECT'||['search','password','checkbox','radio'].includes(e.target.type)||e.target.closest('[data-sem-descarte]'))return;dialog.dataset.sujo='1';if(!historicoDialogo){historicoDialogo=true;history.pushState({dialogoClinica:true},'');}});
dialog.addEventListener('cancel',e=>{if(dialogoSujo()){e.preventDefault();perguntarDescarte();}});
dialog.addEventListener('close',()=>{dialog.dataset.sujo='';if(historicoDialogo){historicoDialogo=false;ignorarPop=true;history.back();}});
window.addEventListener('popstate',()=>{if(ignorarPop){ignorarPop=false;return;}if(dialogoSujo()){history.pushState({dialogoClinica:true},'');historicoDialogo=true;perguntarDescarte();}});
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren();});
const menuAreas=document.querySelector('#menu-areas'),navAreas=document.querySelector('#nav-areas');
function fecharMenuAreas(){document.body.classList.remove('menu-aberto');menuAreas.setAttribute('aria-expanded','false');}
menuAreas.addEventListener('click',()=>{const aberto=document.body.classList.toggle('menu-aberto');menuAreas.setAttribute('aria-expanded',String(aberto));});
navAreas.addEventListener('click',e=>{if(e.target.closest('.nav-item')&&document.body.classList.contains('menu-aberto')){fecharMenuAreas();main.focus({preventScroll:true});}});
navAreas.addEventListener('focusin',e=>{
  const item=e.target.closest('.nav-item');
  if(!item)return;
  requestAnimationFrame(()=>{
    if(document.activeElement!==item||navAreas.scrollWidth<=navAreas.clientWidth+1)return;
    const area=navAreas.getBoundingClientRect(),alvo=item.getBoundingClientRect(),folga=8;
    if(alvo.right>area.right-folga)navAreas.scrollLeft+=alvo.right-area.right+folga;
    else if(alvo.left<area.left+folga)navAreas.scrollLeft+=alvo.left-area.left-folga;
  });
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menu-aberto')){fecharMenuAreas();menuAreas.focus();}});
matchMedia('(max-width: 600px)').addEventListener('change',fecharMenuAreas);
function limpar(){if(estado.alterado||dialogoSujo())estado.preenchimentoPerdido=true;geracao++;progressoInfusao.limpar();clearTimeout(inatividade);inatividade=undefined;pingPendente=null;erroPing=null;ultimaTentativaPing=0;limparPdf();posto.limparContadores();clearTimeout(ocultarTimer);ocultarTimer=undefined;const mensagem=document.querySelector('#mensagem');mensagem.textContent='';mensagem.hidden=true;estado.registro=null;estado.rascunho=null;estado.ficha=null;estado.infusao=null;estado.alterado=false;estado.conflito=null;envios.clear();if(dialog.open)dialog.close();dialog.replaceChildren();}
function atualizarSelecaoNavegacao(){
  const pagina=estado.pagina;
  const selecionado=({agenda:'meu-dia',atendimento:'meu-dia','planejamento-enfermagem':'nav-planejamento','sessoes-enfermagem':'nav-enfermagem',infusoes:'nav-infusoes',infusao:'nav-infusoes',pendencias:'nav-pendencias',documentos:'nav-documentos',pacientes:'nav-pacientes',ficha:'nav-pacientes',modelos:'nav-modelos',conta:'nav-segundo-fator'})[pagina];
  document.querySelectorAll('.topbar .nav-item').forEach(item=>{
    if(item.id===selecionado)item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  });
}
function montar(html){fecharMenuAreas();main.innerHTML=html;atualizarSelecaoNavegacao();if(!document.hidden)main.focus({preventScroll:true});}
function proteger(t='Conferindo seu acesso…'){document.body.classList.add('protegido');shield.hidden=false;document.querySelector('#texto-protecao').textContent=t;}
function desproteger(){document.body.classList.remove('protegido');shield.hidden=true;}
// opcoes.entrada: as rotas de login respondem 401/410 como resposta do passo (senha ou código errado),
// não como sessão perdida; o erro leva .status e .servidor para a tela de entrada decidir.
async function api(path,body,opcoes={}){
  if(body!==undefined&&path!=='/clinico/atividade'&&/^\/(clinico|posto)\//.test(path)&&estado.pagina!=='entrada'){
    if(pingPendente)await pingPendente;
    if(erroPing&&Date.now()-ultimaTentativaPing<45000)throw erroPing;
  }
  const textoProgresso=textoProgressoInfusao(path,body);
  if(textoProgresso&&body!==undefined){clearTimeout(ocultarTimer);document.querySelector('#mensagem').hidden=true;}
  const concluirProgresso=progressoInfusao.iniciar(textoProgresso);
  try {
  const g=geracao;let r;
  try{r=await fetch('/api'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{}:{'Content-Type':'application/json','X-CSRF-TOKEN':estado.csrf},body:body===undefined?undefined:JSON.stringify(body)});}
  catch{throw new Error('Não foi possível confirmar o envio. Confira a conexão e tente novamente; o mesmo envio será reutilizado.');}
  if(g!==geracao)throw new Error('O acesso mudou. Entre novamente.');
  const data=r.status===204?null:await r.json().catch(()=>null);
  if(!r.ok){if(!opcoes.entrada&&(r.status===401||r.status===403)){limpar();entrada();desproteger();}const falha=new Error(data?.erro||(r.status===429?'Aguarde um minuto antes de tentar novamente.':'Não foi possível concluir. Tente novamente.'));falha.status=r.status;falha.servidor=typeof data?.erro==='string'?data.erro:undefined;falha.versaoAtual=data?.versaoAtual;throw falha;}
  return data;
  } finally { concluirProgresso(); }
}
function renovarAtividade(){
  if(estado.pagina==='entrada'||!estado.csrf||Date.now()-ultimoPing<45000)return pingPendente||Promise.resolve();
  if(pingPendente)return pingPendente;
  if(erroPing&&Date.now()-ultimaTentativaPing<45000)return Promise.reject(erroPing);
  ultimaTentativaPing=Date.now();
  const minhaGeracao=geracao;
  const pedido=api('/clinico/atividade',{}).then(()=>{if(geracao===minhaGeracao){ultimoPing=Date.now();erroPing=null;}},e=>{if(geracao===minhaGeracao)erroPing=e;throw e;});
  pingPendente=pedido;
  pedido.finally(()=>{if(pingPendente===pedido)pingPendente=null;}).catch(()=>{});
  return pedido;
}
async function executar(fn){if(estado.ocupado)return;estado.ocupado=true;avisar('');try{await fn();}catch(e){avisar(e.message);}finally{estado.ocupado=false;}}
function recibo(chave,body){const texto=JSON.stringify(body),anterior=envios.get(chave);if(anterior?.texto===texto)return anterior.pedido;const pedido={...body,idempotencia:crypto.randomUUID()};envios.set(chave,{texto,pedido});return pedido;}
function mudanca(){estado.alterado=true;const falha=document.querySelector('#erro');if(falha&&falha.textContent&&!dialog.open&&!estado.conflito)falha.textContent='';const el=document.querySelector('#situacao-gravacao');if(el&&!estado.conflito)el.textContent='Alterações ainda não salvas';}
// A porta de entrada que veio da GESTÃO web (Clinica, RaizDaGestao — homologação 11/12, D25/D45/G1-D7):
// ?gestao=saiu (Sair nesta aba), encerrada (Sair noutra aba, outra pessoa entrou, acesso mudou) ou entrar
// (abriu /gestao/ sem sessão). O login leva o nome da gestão no topo e diz por que a pessoa está ali.
// O parâmetro sai da barra na hora: F5 depois não repete o aviso.
let vindaDaGestao=(()=>{
  const u=new URL(location.href),v=u.searchParams.get('gestao');
  if(v===null)return null;
  u.searchParams.delete('gestao');history.replaceState(null,'',u.pathname+u.search+u.hash);
  return ['saiu','encerrada','entrar'].includes(v)?v:null;
})();
const avisosDaGestao={
  saiu:'Você saiu da gestão. Para voltar, entre de novo.',
  encerrada:'Sua sessão foi encerrada: alguém saiu ou entrou com outro usuário neste navegador, ou o seu acesso mudou. Entre de novo.',
  entrar:'Entre para abrir a gestão.'
};
// O nome no topo e na aba do navegador: "Consultório" só depois de entrar no posto. Antes, a tela de
// entrada é de toda a equipe (G2-D2: a recepção passava por um login escrito "Consultório").
function marca(produto){const e=document.querySelector('.topbar .produto');if(e)e.textContent=produto;document.title=`${produto} · Clínica SemDor`;}
const entradaEquipe=criarEntrada({
  montar,esc,informar:t=>toast(t),
  api:(caminho,corpo)=>api(caminho,corpo,{entrada:true}),
  renovarCsrf:async()=>{estado.csrf=(await api('/sessao',undefined,{entrada:true})).csrf;},
  aoPosto:async({gestao})=>{estado.gestao=gestao;canal?.postMessage('revalidar');if(vindaDaGestao&&gestao){areaPosto.irAGestao();return;}await iniciar();},
  sessaoPerdida:()=>{limpar();entrada();desproteger();avisar('Sua sessão terminou. Entre novamente.');}
});
function entrada(){
  estado.pagina='entrada';estado.gestao=false;document.querySelector('#nav-gestao').hidden=true;document.querySelector('#nav-segundo-fator').hidden=true;document.body.classList.remove('portal-autenticado');document.querySelector('.topbar nav').hidden=true;document.querySelector('#nav-enfermagem').hidden=true;document.querySelector('#nav-pendencias').hidden=true;document.querySelector('#nav-pacientes').hidden=true;document.querySelector('#nav-documentos').hidden=true;document.querySelector('#nav-infusoes').hidden=true;document.querySelector('#nav-modelos').hidden=true;document.querySelector('#nav-treinamento').hidden=true;document.querySelector('#sair').hidden=true;document.querySelector('#meu-certificado').hidden=true;estado.a1=null;estado.safeid=false;document.querySelector('#portal-termos').hidden=true;
  // Sem sessão, o próximo destino é o do login (a ordem dos destinos), não o desta aba.
  areaPosto.esquecer();
  marca(vindaDaGestao?'Gestão':'Acesso da equipe');
  entradaEquipe.mostrar();
  // R3-4: a saída noutra aba (ou o fim da sessão) leva esta aba à entrada; quem estava digitando fica sabendo.
  if(estado.preenchimentoPerdido){estado.preenchimentoPerdido=false;avisar('Sua sessão terminou (saída em outra aba ou tempo esgotado). O que estava digitado nesta aba e ainda não tinha sido salvo não foi guardado.');}
}
// A aba que está no posto (sessionStorage: some com a aba; o próximo acesso volta a seguir a ordem
// dos destinos). Sem armazenamento (navegação privada restrita), vale só o pedido da URL.
const areaPosto={
  chave:'portal-area',
  pedida(){const u=new URL(location.href);if(u.searchParams.has('posto')||u.searchParams.has('assinatura'))return true;try{return sessionStorage.getItem(this.chave)==='posto';}catch{return false;}},
  lembrar(){try{sessionStorage.setItem(this.chave,'posto');}catch{}const u=new URL(location.href);if(u.searchParams.has('posto')){u.searchParams.delete('posto');history.replaceState(null,'',u.pathname+u.search+u.hash);}},
  esquecer(){try{sessionStorage.removeItem(this.chave);}catch{}},
  // A ida automática à gestão fica marcada por 20 s: voltar para cá dentro disso é a gestão recusando.
  irAGestao(){try{sessionStorage.setItem('portal-ida-gestao',String(Date.now()));}catch{}location.replace('/gestao/');},
  devolvidaPelaGestao(){try{const t=Number(sessionStorage.getItem('portal-ida-gestao'));sessionStorage.removeItem('portal-ida-gestao');return t>0&&Date.now()-t<20000;}catch{return false;}}
};
// Assinatura começada na GESTÃO web (nov/2026, autorização do dono — Clinica/docs/safeid-congelado.md): a Safeweb
// devolve sempre a /profissional/?assinatura=<id>; quem começou na gestão (a marca da mesma aba) volta para lá, onde a
// confirmação explícita "Assinar e arquivar" acontece. A marca vale 30 min e só para esta aba (sessionStorage).
function voltaDaAssinaturaParaGestao(){
  try{
    const id=new URL(location.href).searchParams.get('assinatura');
    // O atalho da tela inicial do iPhone perde o sessionStorage na volta do app SafeID: vale também a autorização
    // em andamento que a gestão guarda no localStorage (o mesmo identificador, 5 min).
    let marca=JSON.parse(sessionStorage.getItem('gestao-assinatura-safeid')||'null');
    if(!marca){try{const p=JSON.parse(localStorage.getItem('safeid-pendente')||'null');if(p&&p.id===id)marca=p;}catch{}}
    if(!id||!marca||!(Date.now()-Number(marca.em)<30*60*1000))return false;
    location.replace('/gestao/?assinatura='+encodeURIComponent(id));return true;
  }catch{return false;}
}
async function iniciar(){
  if(voltaDaAssinaturaParaGestao())return;
  const s=await api('/sessao');estado.csrf=s.csrf;estado.sessao=s;document.querySelector('#demo').hidden=!s.demo&&!s.homologacao;if(s.homologacao)document.querySelector('#demo').textContent='Homologação · pacientes fictícios · não usar para assistência';
  // A gestão recusou e devolveu a pessoa para cá (ex.: Gestao__ExigirSegundoFator ligada e sem
  // autenticador)? Não volta a mandá-la: seria um laço entre as duas páginas.
  const devolvida=s.modo==='equipe'&&areaPosto.devolvidaPelaGestao();
  // Só gestão, sem posto: a página certa é /gestao/, não o aviso de vínculo profissional.
  if(s.modo==='equipe'&&Array.isArray(s.destinos)&&!s.destinos.includes('posto')&&s.destinos.includes('gestao')){
    if(devolvida){entrada();avisar('A gestão não abriu para o seu acesso agora. Fale com a direção da clínica.');return;}
    areaPosto.irAGestao();return;
  }
  // Gestão primeiro (o gerente que também atende): reabrir o portal com a sessão viva — aba nova,
  // atalho do celular, a raiz do endereço — segue a MESMA ordem do login e vai à /gestao/. O posto
  // fica quando a pessoa o pediu: a porta "Meu dia" da gestão (?posto), a volta da Safeweb
  // (?assinatura=) ou esta aba, que já estava no posto (F5, Termos, Treinamento, a logo).
  if(s.modo==='equipe'&&s.destinos?.[0]==='gestao'&&!areaPosto.pedida()&&!devolvida){areaPosto.irAGestao();return;}
  if(s.modo==='equipe'&&s.destinos?.[0]==='gestao')areaPosto.lembrar();
  if(s.modo!=='equipe'||!s.atendimento){entrada();if(s.modo==='paciente')avisar('Este tablet está com o paciente. Entre novamente para retomar como profissional.');else if(s.modo==='equipe')avisar('Seu usuário precisa estar vinculado a um profissional ativo e ter permissão para atender.');else if(vindaDaGestao==='encerrada')avisar(avisosDaGestao.encerrada);else if(vindaDaGestao)toast(avisosDaGestao[vindaDaGestao]);return;}
  // G1-D7: quem atende e abriu /gestao/ sem ter a gestão caía no posto calado.
  if(vindaDaGestao==='entrar'&&!s.destinos?.includes('gestao'))toast('Seu acesso não inclui a gestão. Abrimos o seu dia no Consultório.');
  marca('Consultório');vindaDaGestao=null;
  estado.permissoes=await api('/clinico/acesso');document.querySelector('#sair').hidden=false;document.querySelector('#portal-termos').hidden=!s.coleta;
  await a1.carregar();await safeid.carregar();
  // Retorno da Safeweb: a API devolve o tablet com ?assinatura=<id>; o identificador sai da barra na hora.
  const assinatura=new URL(location.href).searchParams.get('assinatura');
  if(assinatura)history.replaceState(null,'',location.pathname);
  let retomada=false,erroRetomada='';
  if(assinatura){const g=geracao;try{await safeid.retomar(assinatura);retomada=true;}catch(e){if(g!==geracao)throw e;erroRetomada=e.message;}}
  if(!retomada){if(estado.permissoes.sessoesEnfermagem)await posto.sessoesEnfermagem();else if(estado.permissoes.enfermagem&&!estado.permissoes.atender)await posto.fila();else await agenda();}
  // Quem também é da gestão vê o atalho (o grupo segue o item em posto.nav()). Depois de recarregar,
  // /api/sessao traz os destinos e é a fonte da verdade; a memória da aba cobre a API que ainda não os envia.
  if(Array.isArray(s.destinos))estado.gestao=s.destinos.includes('gestao');
  document.querySelector('#nav-gestao').hidden=!estado.gestao;
  // Segundo fator opcional: enquanto não estiver ativo, o menu oferece a ativação (grupo Conta).
  document.querySelector('#nav-segundo-fator').hidden=s.segundoFatorAtivo!==false;
  posto.nav();ultimoPing=0;atividade();if(erroRetomada)avisar(erroRetomada);
}
const iconesAtalho={
  fila:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c2.8 4.1 6 7.2 6 11a6 6 0 0 1-12 0c0-3.8 3.2-6.9 6-11Z"/><path d="M9 16a3 3 0 0 0 3 3"/></svg>',
  documentos:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 2.5h7l4 4V21H7a2 2 0 0 1-2-2V4.5a2 2 0 0 1 2-2Z"/><path d="M14 2.5v4h4M9 12h6M9 16h6"/></svg>',
  pacientes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.3-3.5 2.9-5.5 7-5.5s6.7 2 7 5.5H5Z"/></svg>'
};
// R9-A3: com o dia cheio (97 horários no tablet), busca pelo nome e "a concluir" no topo.
function semAcentoDia(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function filtrarAgenda(){
  const lista=document.querySelector('ol.agenda'),busca=document.querySelector('#agenda-busca'),filtro=document.querySelector('#agenda-filtro');
  if(!lista||!busca||!filtro)return;
  estado.buscaDia=busca.value;estado.filtroDia=filtro.value;
  const termo=semAcentoDia(busca.value.trim()),itens=[...lista.children];
  itens.sort((a,b)=>(filtro.value==='primeiro'?Number(a.dataset.fim)-Number(b.dataset.fim):0)||Number(a.dataset.ordem)-Number(b.dataset.ordem));
  let visiveis=0;
  for(const li of itens){const fim=li.dataset.fim==='1';const ok=(!termo||li.dataset.nome.includes(termo))&&!(filtro.value==='concluir'&&fim)&&!(filtro.value==='concluidos'&&!fim);li.hidden=!ok;if(ok)visiveis++;lista.append(li);}
  document.querySelector('#agenda-sem-resultado').hidden=visiveis>0;
}
// Concluído e sem nada a escrever: só leitura. A sessão que o sistema concluiu sem evolução (dez/2026) continua aberta para a evolução que faltava.
function fechado(r){return !!r.agendamento.finalizado&&!r.agendamento.evolucaoQueFalta;}
// A EVOLUÇÃO PENDENTE (dez/2026, pedido do dono): o paciente chegou num dia anterior e a evolução não foi salva.
// Salvar a evolução conclui o atendimento e é o que faz a sessão contar. A mesma frase do Meu dia do Consultório.
function fraseEvolucoesPendentes(total,semConclusao){
  const quantos=total===1?'1 atendimento de dia anterior sem evolução':`${total} atendimentos de dias anteriores sem evolução`;
  if(semConclusao<=0)return `Você tem ${quantos}. Evolua para completar o prontuário.`;
  if(semConclusao>=total)return `Você tem ${quantos}. Evolua para que ${total===1?'ele conte':'contem'} no seu repasse.`;
  return `Você tem ${quantos}. ${semConclusao} ainda não ${semConclusao===1?'conta':'contam'} no seu repasse: evolua para que contem.`;
}
function avisoEvolucoesPendentes(p){
  if(!p?.total||!p.sessoes?.length||estado.permissoes?.atender===false)return '';
  const sem=p.sessoes.filter(s=>s.semConclusao).length,mostradas=p.sessoes.slice(0,5);
  return `<section class="evolucao-pendente" aria-labelledby="titulo-evolucao-pendente"><div class="evolucao-pendente-topo"><p id="titulo-evolucao-pendente"><strong>${esc(fraseEvolucoesPendentes(p.total,sem))}</strong></p><button data-acao="abrir" data-id="${Number(p.sessoes[0].id)}">Evoluir agora <span aria-hidden="true">→</span></button></div><ul class="evolucao-pendente-lista">${mostradas.map(s=>`<li><span><strong>${esc(s.paciente)}</strong> <span class="suave">${dia(s.dataHora)} · ${hora(s.dataHora)} · ${esc(nomes[s.modalidade]||s.modalidade)}${s.semConclusao?' · ainda não conta':''}</span></span><button class="secundario" data-acao="abrir" data-id="${Number(s.id)}" aria-label="Evoluir: ${esc(s.paciente)}">Evoluir</button></li>`).join('')}</ul>${p.total>mostradas.length?`<p class="suave">E mais ${p.total-mostradas.length} na lista de pendências.</p>`:''}</section>`;
}
async function agenda(){
  const d=await api((estado.permissoes?.atender===false?'/posto/agenda?data=':'/clinico/dia?data=')+encodeURIComponent(estado.data));estado.pagina='agenda';estado.registro=null;estado.ficha=null;estado.infusao=null;estado.rascunho=null;estado.alterado=false;
  const pendentes=d.horarios.filter(h=>!h.finalizado).length;
  montar(`<header class="abertura"><div><span class="selo">${esc(d.profissional)}</span><h1>Meu dia</h1><p class="suave">Seus pacientes, do início à conclusão.</p></div><div class="linha"><button class="secundario" data-acao="hoje">Hoje</button><label class="sr-only" for="data-agenda">Dia da agenda</label><input class="data" id="data-agenda" type="date" value="${esc(estado.data)}"><button class="discreto" data-acao="atualizar">Atualizar</button></div></header>${erroHTML}${avisoEvolucoesPendentes(d.evolucoesPendentes)}<section class="folha" aria-label="Seus atendimentos"><div class="agenda-cabecalho"><strong>${dia(estado.data)}</strong><span class="suave">${quantidade(d.horarios.length,'atendimento','atendimentos')} · ${pendentes} a concluir</span></div>${d.horarios.length>8?`<div class="agenda-filtros"><label class="campo-busca"><span class="sr-only">Buscar paciente no dia</span><input type="search" id="agenda-busca" placeholder="Buscar paciente pelo nome" autocomplete="off" value="${esc(estado.buscaDia||'')}"></label><label><span class="sr-only">Ordem e filtro</span><select id="agenda-filtro"><option value="primeiro">A concluir primeiro</option><option value="concluir">Só a concluir (${pendentes})</option><option value="concluidos">Só concluídos (${d.horarios.length-pendentes})</option><option value="horario">Todos por horário</option></select></label></div><p class="suave agenda-sem-resultado" id="agenda-sem-resultado" hidden>Nenhum paciente com esse nome neste filtro.</p>`:''}<ol class="agenda">${d.horarios.map((h,i)=>`<li class="horario" data-ordem="${i}" data-fim="${h.finalizado?1:0}" data-nome="${esc(semAcentoDia(h.nome))}"><time>${hora(h.dataHora)}</time><div><h2>${esc(h.nome)}</h2><p class="suave">${esc(nomes[h.modalidade]||h.modalidade)} · Nascimento: ${dia(h.nascimento)}</p><span class="status ${h.finalizado?'concluido':h.chegadaEm?'chegou':''}">${h.finalizado?'Concluído':h.inicioAtendimentoEm?'Em atendimento':h.chegadaEm?'Paciente chegou':'Agendado'}${h.temEvolucao&&!h.finalizado?' · evolução registrada':''}</span></div><div class="acoes"><button class="${h.finalizado?'secundario':''}" ${estado.permissoes?.atender===false?`data-posto="ficha" data-id="${h.pacienteId}"`:`data-acao="abrir" data-id="${h.id}"`}>${estado.permissoes?.atender===false?'Ver ficha':h.finalizado?'Ver atendimento':'Atender'} <span aria-hidden="true">→</span></button></div></li>`).join('')}</ol>${!d.horarios.length?'<div class="vazio"><h2>Agenda livre nesta data</h2><p>Escolha outro dia ou continue pelas áreas de trabalho abaixo.</p></div>':''}</section><section class="acesso-rapido" aria-label="Áreas de trabalho"><div><span class="selo">ACESSO RÁPIDO</span><h2>Continue seu trabalho</h2><p>Abra as filas e registros ligados ao seu acesso.</p></div><div class="acesso-rapido-links">${estado.permissoes?.prescrever?`<button class="acesso-rapido-item" data-posto="fila">${iconesAtalho.fila}<span><strong>Fila de infusões</strong><small>Execuções e assinaturas</small></span><span class="acesso-numero" id="atalho-infusoes-count" hidden></span><span aria-hidden="true">→</span></button><button class="acesso-rapido-item" data-posto="documentos">${iconesAtalho.documentos}<span><strong>Documentos para assinar</strong><small>Rascunhos pendentes</small></span><span aria-hidden="true">→</span></button>`:''}<button class="acesso-rapido-item" data-posto="buscar">${iconesAtalho.pacientes}<span><strong>Pacientes</strong><small>Consultar prontuário</small></span><span aria-hidden="true">→</span></button></div></section>`);
  document.querySelector('#data-agenda').onchange=e=>executar(async()=>{estado.data=e.target.value;await agenda();});
  const filtroDia=document.querySelector('#agenda-filtro');
  if(filtroDia){filtroDia.value=estado.filtroDia||'primeiro';filtroDia.onchange=filtrarAgenda;document.querySelector('#agenda-busca').oninput=filtrarAgenda;filtrarAgenda();}
}
async function abrir(id){const origem=estado.pagina==='pendencias'?'pendencias':estado.pagina==='atendimento'?estado.origemAtendimento:'agenda';const r=await api('/clinico/atendimentos/'+id);estado.origemAtendimento=origem;estado.registro=r;estado.rascunho=structuredClone(r.evolucao);estado.detalhesAbertos=null;estado.alterado=false;estado.conflito=null;estado.aba='evolucao';estado.pagina='atendimento';estado.ficha=null;estado.infusao=null;renderAtendimento();}
function renderAtendimento(){
  const r=estado.registro,finalizado=fechado(r),faltava=!!r.agendamento.evolucaoQueFalta;
  montar(`<button class="discreto voltar" data-acao="voltar">${estado.origemAtendimento==='pendencias'?'← Pendências':'← Meu dia'}</button><header class="paciente-cabecalho"><span class="selo">${esc(nomes[r.agendamento.modalidade]||'Atendimento')} · ${dia(r.agendamento.dataHora)} · ${hora(r.agendamento.dataHora)}</span><h1>${esc(r.paciente.nome)}</h1><p class="suave">Nascimento: ${dia(r.paciente.nascimento)} · ${esc(r.profissional)}${r.agendamento.finalizado?' · Atendimento concluído':''}</p><button class="secundario" data-posto="ficha" data-id="${r.agendamento.pacienteId}">Ficha completa</button>${r.novoBsv?.podeIndicar?`<button class="secundario" data-acao="novo-bsv" ${r.novoBsv.indicado?'disabled':''}>${r.novoBsv.indicado?'Em acompanhamento BSV':'Novo paciente de BSV'}</button>`:''}</header><section class="folha editor"><div class="abas" role="tablist" aria-label="Atendimento">${[['evolucao','Evolução'],['historico','Histórico'],['documentos','Prescrições e documentos'],['mapa','Mapa corporal']].map(([id,t])=>`<button class="aba" id="aba-${id}" role="tab" aria-selected="${estado.aba===id}" aria-controls="painel-${id}" tabindex="${estado.aba===id?0:-1}" data-aba="${id}">${t}</button>`).join('')}</div><section class="painel" id="painel-${estado.aba}" role="tabpanel" aria-labelledby="aba-${estado.aba}">${conteudoAba()}</section>${!finalizado&&!estado.conflito?.concluido?`<p class="efeito-salvar" id="efeito-salvar">${esc(faltava?"O atendimento já foi concluído pelo sistema. Salvar registra a evolução que faltava.":r.orientacaoConclusao||"Ao salvar, o atendimento será concluído e a sessão passa a contar.")}</p>`:""}${r.pendenciaConclusao?`<p class="alergias" role="status">${esc(r.pendenciaConclusao)}</p>`:""}<footer class="rodape-editor">${erroHTML}<small id="situacao-gravacao">${finalizado?'Sessão concluída e vinculada ao atendimento.':estado.conflito?'':estado.alterado?'Alterações ainda não salvas':estado.rascunho.id?'Evolução salva; conclusão pendente':'Preencha a evolução e salve a sessão.'}</small>${!finalizado?`<div class="acoes">${estado.conflito?`<button ${estado.conflito.concluido?'':'class="secundario"'} data-acao="ver-conflito">Ver os dois textos</button>`:''}${estado.conflito?.concluido?'':`<button data-acao="salvar" aria-describedby="efeito-salvar">${faltava?'Salvar evolução':'Salvar e concluir atendimento'}</button>`}</div>`:r.materiaisHabilitados?'<button class="secundario" data-acao="materiais">Registrar materiais</button>':''}</footer></section>${resumoFaturamento(r.faturamento,esc,dia,hora)}`);
  if(estado.conflito)avisar(conflito.frase());
  main.querySelectorAll('[data-campo]').forEach(el=>el.addEventListener('input',()=>{const k=el.dataset.campo;estado.rascunho[k]=el.type==='number'?(el.value===''?null:Number(el.value)):el.value;mudanca();}));
  const modelo=document.querySelector('#modelo-evolucao');if(modelo)modelo.onchange=()=>{const m=r.modelos.find(x=>String(x.id)===modelo.value);if(m)confirmarCopia(()=>copiarTexto(m),'Usar este modelo na evolução?');};
  const detalhes=main.querySelector('details.detalhes');if(detalhes)detalhes.ontoggle=()=>{estado.detalhesAbertos=detalhes.open;};
  if(estado.aba==='mapa')conectarMapa();
  main.querySelectorAll('[role=tab]').forEach(el=>el.onkeydown=e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const abas=['evolucao','historico','documentos','mapa'];let i=abas.indexOf(estado.aba);i=e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4;estado.aba=abas[i];renderAtendimento();document.querySelector('#aba-'+estado.aba).focus();});
}
function textarea(k,t,extra=''){return `<label class="campo"><span id="rotulo-${k}">${t}</span><textarea aria-labelledby="rotulo-${k}" data-campo="${k}" maxlength="${({queixaPrincipal:1000,hipoteseDiagnostica:1000,planoTerapeutico:1000,orientacoes:2000})[k]||20000}" ${extra} ${fechado(estado.registro)?'readonly':''}>${esc(estado.rascunho[k])}</textarea></label>`;}
function conteudoAba(){
  const r=estado.registro,ro=fechado(r);
  if(estado.aba==='evolucao')return `${r.alertas.alergias.length?`<p class="alergias"><strong>Alergias registradas:</strong> ${r.alertas.alergias.map(esc).join(' · ')}</p>`:''}${!ro?`<div class="ferramentas"><button class="secundario" data-acao="copiar-ultima" ${!r.historico.length?'disabled':''}>Copiar última evolução</button><label class="sr-only" for="modelo-evolucao">Modelo de evolução</label><select id="modelo-evolucao"><option value="">Usar um modelo…</option>${r.modelos.map(m=>`<option value="${m.id}">${esc(m.nome)}</option>`).join('')}</select></div>`:''}${textarea('textoEvolucao','Evolução','class="evolucao" placeholder="Escreva, cole ou copie uma evolução anterior. Revise o conteúdo para esta sessão."')}<div class="eva"><strong>Dor (EVA)</strong>${['Antes','Depois'].map(t=>`<label>${t}<input data-campo="eva${t}" type="number" min="0" max="10" step="1" inputmode="numeric" value="${esc(estado.rascunho['eva'+t])}" ${ro?'readonly':''} aria-label="EVA ${t.toLowerCase()}, de zero a dez"></label>`).join('')}<small>0 a 10 · opcional</small></div><details class="detalhes" ${detalhesAbertos()?'open':''}><summary>Complementar o registro clínico</summary><div class="grade">${campos.map(([k,t])=>textarea(k,t)).join('')}<label class="campo"><span>CID <small>(opcional)</small></span><input data-campo="cidSessao" maxlength="20" value="${esc(estado.rascunho.cidSessao)}" ${ro?'readonly':''}></label></div></details>`;
  if(estado.aba==='historico')return `<div class="linha"><h2>Evoluções anteriores</h2><span class="suave">${quantidade(r.historico.length,'registro recente','registros recentes')}</span></div>${r.historico.map(h=>`<article class="historico-item"><span class="selo">${dia(h.data)}</span><h3>${esc(h.profissional||'Profissional não informado')}</h3><p class="texto">${esc([h.textoEvolucao,...campos.map(([k,t])=>h[k]?t+':\n'+h[k]:null),h.cidSessao?'CID: '+h.cidSessao:null].filter(Boolean).join('\n\n'))}</p>${!ro?`<div class="acoes"><button class="secundario" data-acao="copiar-evolucao" data-id="${h.id}">Copiar para esta sessão</button>${h.temMapa?`<button class="discreto" data-acao="copiar-mapa" data-id="${h.id}">Copiar mapa corporal</button>`:''}</div>`:''}</article>`).join('')}${!r.historico.length?'<p class="vazio">Este paciente ainda não tem evoluções anteriores.</p>':''}`;
  if(estado.aba==='documentos'){
    const docs=[...r.documentos.filter(d=>['Receita','ReceituarioControleEspecial','Atestado','PedidoExame','Comparecimento','RelatorioEvolucao','Anamnese','LaudoMedico'].includes(d.tipo)).map(d=>({...d,classe:'documento'})),...r.infusoes.map(d=>({...d,tipo:'Infusão',classe:'infusao',assinadoEm:d.assinadaEm}))].sort((a,b)=>b.data.localeCompare(a.data)||b.id-a.id);
    return `<div class="linha"><div><h2>Prescrições e documentos</h2><p class="suave">${continuidadeAtiva(estado)?'Salve seus documentos. A assinatura digital e a impressão podem ser feitas depois.':'Texto livre. Copie, revise e assine com seu certificado.'}</p></div>${!ro&&r.podePrescrever?'<button class="direita" data-acao="novo-documento">Nova prescrição</button>':''}</div>${!estado.a1?.habilitado?`<p class="rodape-nota">${estado.safeid?'Receitas e documentos podem ser assinados com o SafeID. A assinatura de infusões no portal aguarda a habilitação do A1.':'A assinatura digital no portal aguarda habilitação da clínica.'} Cada documento exibe sua situação de assinatura.</p>`:''}${docs.map(d=>`<article class="documento-linha"><div><span class="selo">${esc(rotuloTipo(d.tipo))} · ${esc(d.numero)}</span><h3>${dia(d.data)} · ${d.situacao==='Devolvida'?'Devolvida à enfermagem':d.assinadoEm?'Assinado':'Não assinado'}</h3><p class="texto">${esc(textoDocumento(d))}</p>${d.motivoDevolucao?`<p class="alergias">Motivo da devolução: ${esc(d.motivoDevolucao)}</p>`:''}${d.classe==='infusao'?assinaturasInfusao(d,esc,dia,hora):''}</div><div class="acoes">${botaoLiberacao(d,estado)}<button class="secundario" data-acao="abrir-pdf" data-id="${d.id}" data-tipo="${d.classe}">${d.classe==='infusao'?rotuloPrescricao(d):'Abrir PDF'}</button>${botoesDoAssinado(d,r.podePrescrever)}${d.proprio&&!d.assinadoEm&&!d.pacienteAssinadoEm&&(d.classe!=='infusao'||d.situacao==='Rascunho')&&r.podePrescrever&&d.tipo!=='LaudoMedico'?`<button class="secundario" data-editar-ficha="rascunho" data-id="${d.id}" data-tipo="${d.classe}">Corrigir rascunho</button><button class="discreto" data-editar-ficha="cancelar-rascunho" data-id="${d.id}" data-tipo="${d.classe}">Cancelar rascunho</button>`:''}${!ro&&r.podePrescrever&&d.tipo!=='LaudoMedico'?`<button class="discreto" data-acao="copiar-documento" data-id="${d.id}" data-tipo="${d.classe}">Copiar</button>`:''}${(!continuidadeAtiva(estado)||podeAssinar(estado,d.classe))&&d.proprio&&!d.canceladoEm&&!d.canceladaEm&&!d.liberadaSemAssinaturaEm&&d.agendamentoId===r.agendamento.id&&!d.assinadoEm&&d.situacao!=='Devolvida'&&r.podePrescrever?`<button data-acao="assinar" data-id="${d.id}" data-tipo="${d.classe}" ${!podeAssinar(estado,d.classe)||(d.origemEnfermagem&&!d.assinaturas?.some(a=>a.papel==='Executante'&&a.prescricaoArquivada))?'disabled':''}>${d.origemEnfermagem?'Validar e assinar como médico':'Assinar documento'}</button>`:''}</div></article>`).join('')}${!docs.length?'<div class="vazio"><h3>Nenhuma prescrição registrada.</h3><p>Crie uma receita, uma infusão, um atestado ou um pedido de exame.</p></div>':''}`;
  }
  return conteudoMapa();
}
// O complemento abre sozinho quando tem conteúdo (modelo, cópia, CID) ou quando a pessoa o abriu: campo preenchido escondido é campo que ninguém revisa.
function detalhesAbertos(){if(estado.detalhesAbertos!=null)return estado.detalhesAbertos;const r=estado.rascunho;return campos.some(([k])=>String(r[k]??'').trim())||!!String(r.cidSessao??'').trim();}
function copiarTexto(h){for(const [k]of campos)estado.rascunho[k]=h[k]??'';estado.rascunho.textoEvolucao=h.textoEvolucao??'';estado.rascunho.cidSessao=h.cidSessao??'';estado.detalhesAbertos=null;mudanca();estado.aba='evolucao';renderAtendimento();toast('Texto copiado. Revise para esta sessão; os valores de dor foram preservados.');}
function confirmarCopia(fn,titulo){if(!estado.alterado&&!estado.rascunho.id){fn();return;}confirmar(titulo,'Os campos de texto serão substituídos. A versão anterior no prontuário permanece preservada.',fn,'Copiar e revisar');}
function abrirDialogo(titulo,conteudo,acoes){limparPdf();dialog.innerHTML=`<header class="dialogo-cabecalho"><h2 id="titulo-dialogo">${titulo}</h2><button class="discreto" data-fechar aria-label="Fechar">✕</button></header><div class="dialogo-corpo">${estado.registro?`<p class="paciente-dialogo"><strong>${esc(estado.registro.paciente.nome)}</strong> · Nascimento: ${dia(estado.registro.paciente.nascimento)}</p>`:""}${conteudo}<p class="erro" role="alert" id="erro-dialogo"></p></div><footer class="dialogo-acoes">${acoes}</footer>`;dialog.dataset.sujo='';dialog.querySelectorAll('[data-fechar]').forEach(b=>b.onclick=()=>fecharDialogo());dialog.querySelectorAll('.dialogo-corpo input[type="date"]').forEach(input=>{const valor=document.createElement('output');valor.className='valor-data-integral';valor.setAttribute('aria-hidden','true');const atualizar=()=>{valor.textContent=input.value?dia(input.value):'Data ainda não selecionada';};input.after(valor);input.addEventListener('input',atualizar);input.addEventListener('change',atualizar);atualizar();});if(!dialog.open)dialog.showModal();}
function confirmar(titulo,texto,fn,acao='Continuar'){abrirDialogo(titulo,`<p>${esc(texto)}</p>`,'<button class="secundario" data-fechar>Voltar</button><button id="confirmar">'+esc(acao)+'</button>');const botao=document.querySelector('#confirmar');botao.onclick=()=>executar(async()=>{await fn();if(botao.isConnected)dialog.close();});}
async function salvar(){
  for(const t of ['Antes','Depois']){const v=estado.rascunho['eva'+t];if(v!=null&&!(Number.isInteger(v)&&v>=0&&v<=10))throw new Error(`Dor (EVA) ${t.toLowerCase()}: use um número inteiro de 0 a 10.`);}
  const id=estado.registro.agendamento.id;
  const enviar=async pedido=>{
    if(estado.registro?.agendamento.id!==id)throw new Error('O atendimento mudou. Confira a sessão antes de salvar.');
    const editor=main.querySelector('.editor'),salvarBotao=main.querySelector('[data-acao="salvar"]');
    if(editor)editor.setAttribute('aria-busy','true');
    if(salvarBotao)salvarBotao.textContent='Salvando atendimento…';
    main.querySelectorAll('input,textarea,select,button').forEach(e=>e.disabled=true);
    const botao=dialog.querySelector('#confirmar-materiais');if(botao)botao.disabled=true;
    try{const result=await api(`/clinico/atendimentos/${id}/salvar`,pedido);envios.delete('salvar-'+id);estado.alterado=false;if(dialog.open)dialog.close();await abrir(id);toast(result.finalizado?'Sessão salva e concluída.':'Evolução salva; a conclusão do atendimento ainda está pendente.');if(result.avisos.length)avisar(result.avisos.join('\n'));}
    catch(e){if(estado.registro&&await conflito.tratar(e,id))return;if(estado.registro){if(/CID/i.test(e.message||''))estado.detalhesAbertos=true;renderAtendimento();if(/CID/i.test(e.message||''))main.querySelector('[data-campo="cidSessao"]')?.focus();}throw e;}
    finally{if(botao)botao.disabled=false;}
  };
  const pendente=envios.get('salvar-'+id)?.pedido;
  if(pendente&&JSON.stringify(pendente.evolucao)===JSON.stringify(estado.rascunho)){await enviar(pendente);return;}
  await enviar(recibo('salvar-'+id,{evolucao:structuredClone(estado.rascunho),finalizar:false,concluirAoSalvar:true,houveEnfermagem:null}));
}

async function registrarMateriais(){
  const id=estado.registro.agendamento.id;
  const dados=await api(`/clinico/atendimentos/${id}/materiais`);
  if(estado.registro?.agendamento.id!==id)return;
  perguntarMateriais({dados,dialog,abrirDialogo,esc,confirmar:consumo=>executar(async()=>{
    if(estado.registro?.agendamento.id!==id)throw new Error('O atendimento mudou. Confira a sessão.');
    const botao=dialog.querySelector('#confirmar-materiais');botao.disabled=true;
    try{
      const pedido=recibo('materiais-'+id,{consumo});
      const resultado=await api(`/clinico/atendimentos/${id}/materiais`,pedido);
      envios.delete('materiais-'+id);dialog.close();
      await registrarMateriais();toast(resultado.mensagem);
    }finally{if(botao.isConnected)botao.disabled=false;}
  })});
}

const vias=[['Endovenosa','Endovenosa'],['Intramuscular','Intramuscular'],['Subcutanea','Subcutânea'],['Intradermica','Intradérmica'],['Oral','Oral'],['Inalatoria','Inalatória'],['Topica','Tópica'],['Outra','Outra / conforme texto']];
// R1-D7 (homologação 11/12/2026): o editor dizia "Prescrição em texto livre" até no atestado.
const rotuloTextoDocumento=t=>({receita:'Prescrição em texto livre','controle-especial':'Prescrição em texto livre',infusao:'Prescrição em texto livre',atestado:'Texto do atestado',exame:'Exames pedidos',comparecimento:'Texto da declaração',relatorio:'Texto do relatório clínico',anamnese:'Texto da anamnese'})[t]||'Texto do documento';
function textoDocumento(d,copiar=false){
  if(!d)return '';
  const infusao=d.situacao!==undefined||d.classe==='infusao';
  const itens=(d.itens||[]).map(i=>infusao?[i.suspensoEm&&'[SUSPENSO na prescrição de origem]',i.suspensoEm&&i.motivoSuspensao&&'Motivo: '+i.motivoSuspensao,i.descricao,i.dose&&'Dose: '+i.dose,(!copiar||d.itens.length>1)&&i.via&&'Via: '+(vias.find(v=>v[0]===i.via)?.[1]||i.via),i.horaPrevista&&'Horário previsto: '+i.horaPrevista,i.seNecessario&&'Se necessário',i.observacoes,((!copiar||d.itens.length>1)&&i.diluente)&&'Diluente: '+i.diluente,((!copiar||d.itens.length>1)&&i.volume)&&'Volume: '+i.volume,((!copiar||d.itens.length>1)&&i.tempoInfusao)&&'Tempo de infusão: '+i.tempoInfusao].filter(Boolean).join('\n'):[i.descricao,i.detalhe,i.quantidade&&'Quantidade: '+i.quantidade].filter(Boolean).join('\n'));
  // Clínico A3: a diluição única vale para a infusão inteira; sem ela no card, um volume errado passava despercebido.
  const diluicao=infusao&&!copiar&&d.diluicaoUnica?`Diluição única · Diluente: ${d.diluenteGlobal||'não informado'} · Volume total: ${d.volumeTotal||'não informado'}`:null;
  return [d.corpo,d.indicacao&&'Indicação: '+d.indicacao,diluicao,...itens.filter(i=>i!=='Solicitação conforme texto acima.'),d.observacoes].filter(Boolean).join('\n\n');
}
// A lista de termos que sugerem o controle especial mora na Application (ReceituarioControleEspecialRegras).
let termosControle=null;
async function carregarTermosControleEspecial(){
  if(termosControle)return termosControle;
  try{termosControle=(await api('/clinico/receituario-controle-especial/termos')).termos||[];}catch{return [];}
  return termosControle;
}
const semAcento=v=>(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
function termosControleEspecial(texto){
  if(!termosControle?.length||!texto)return [];
  const t=semAcento(texto);
  return [...new Set(termosControle.map(semAcento))].filter(termo=>new RegExp(`(?<![a-z0-9])${termo.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?![a-z0-9])`).test(t));
}
async function novoDocumento(origem=null){
  const tipo=origem?.situacao!==undefined?'infusao':({Receita:'receita',ReceituarioControleEspecial:'controle-especial',Atestado:'atestado',PedidoExame:'exame',Comparecimento:'comparecimento',RelatorioEvolucao:'relatorio',Anamnese:'anamnese'}[origem?.tipo]||'receita');
  const suspensos=tipo==='infusao'?(origem?.itens||[]).filter(i=>i.suspensoEm).length:0;
  if(suspensos)origem={...origem,itens:origem.itens.filter(i=>!i.suspensoEm)};
  const item=tipo==='infusao'&&origem?.itens?.length===1?origem.itens[0]:null;
  const via=item?.via||(origem&&tipo==='infusao'?'Outra':'Endovenosa');
  abrirDialogo('Novo documento',`${suspensos?'<p class="alergias">Os itens suspensos na prescrição anterior não foram copiados. Revise os itens ativos para esta sessão.</p>':''}<label class="campo"><span>Documento</span><select id="tipo-documento" aria-label="Documento">${[['receita','Receituário'],['controle-especial','Receituário de Controle Especial'],['infusao','Infusão'],['atestado','Atestado'],['exame','Pedido de exame'],['comparecimento','Declaração de comparecimento'],['relatorio','Relatório clínico'],['anamnese','Anamnese']].map(([v,t])=>`<option value="${v}" ${tipo===v?'selected':''}>${t}</option>`).join('')}</select></label><div id="sugestao-controle-especial" class="atencao" role="status" hidden></div><div id="modelos-documento"></div><details class="detalhes" id="guardar-modelo-documento"><summary>Guardar texto como modelo</summary><p class="suave">O modelo ficará disponível à equipe. Use conteúdo reutilizável, sem nome, documento ou informações pessoais do paciente.</p><label class="campo"><span>Nome do novo modelo</span><input id="nome-modelo-documento" maxlength="120"></label><button type="button" class="secundario" id="salvar-modelo-documento">Salvar texto como modelo</button></details><div class="campo"><span id="rotulo-texto-documento">${rotuloTextoDocumento(tipo)}</span><textarea id="texto-documento" aria-label="${rotuloTextoDocumento(tipo)}" class="evolucao" maxlength="20000" placeholder="Escreva ou cole o conteúdo completo.">${esc(textoDocumento(origem,true))}</textarea></div><div class="sugestoes"><label class="check"><input type="checkbox" data-sugestao="Orientações:\n">Adicionar orientações</label><label class="check"><input type="checkbox" data-sugestao="Observações:\n">Adicionar observações</label></div><div id="campos-infusao" ${tipo!=='infusao'?'hidden':''}><div class="grade"><label class="campo"><span>Data da prescrição</span><input id="data-prescricao" type="date" required value="${esc(origem?.data||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date()))}"></label><label class="campo"><span>Hora da prescrição</span><input id="hora-prescricao" type="time" required value="${esc(origem?.hora?.slice(0,5)||new Date().toLocaleTimeString('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}))}"></label><label class="campo"><span>Via de administração</span><select id="via-documento">${vias.map(([v,t],i)=>`<option value="${i}" ${v===via?'selected':''}>${t}</option>`).join('')}</select></label><label class="campo"><span>Diluente da infusão</span><input id="diluente" value="${esc(origem?(item?.diluente??''):'')}" placeholder="Ex.: SF 0,9%" maxlength="120"></label><label class="campo"><span>Tempo de infusão</span><input id="tempo-infusao" value="${esc(origem?(item?.tempoInfusao??''):'1h')}" maxlength="60"></label><label class="campo"><span>Volume total (mL) <small>(opcional)</small></span><input id="volume" maxlength="60" value="${esc(item?.volume)}"></label></div></div><div id="campo-dias" class="grade" ${tipo!=='atestado'?'hidden':''}><label class="campo"><span>Dias de afastamento</span><input id="dias" type="number" min="1" max="365" value="${esc(origem?.diasAfastamento||1)}"></label><label class="campo"><span>Início do afastamento</span><input id="inicio-afastamento" type="date" value="${esc(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date()))}"></label><label class="campo"><span>CID-10 <small>(opcional)</small></span><input id="cid-atestado" maxlength="20" autocomplete="off" value="${esc(origem?.cid||'')}"></label><label class="check"><input type="checkbox" id="cid-autorizado">Paciente autorizou a inclusão do CID</label></div><p id="aviso-endereco" class="atencao" role="status" hidden>O cadastro deste paciente está sem endereço: a receita sai com “endereço não informado” (art. 35 da Lei 5.991/1973). Peça à recepção para completar, ou informe o endereço ao assinar.</p><p class="suave">${continuidadeAtiva(estado)?'Confira o texto antes de salvar. Infusões precisam ser liberadas para a enfermagem após a revisão.':'Confira o texto antes de emitir. Use Emitir e assinar para assinar em seguida, ou assine depois pela lista.'}</p>`,'<button class="secundario" data-fechar>Voltar</button><button id="emitir-documento" class="secundario">Emitir documento</button><button id="emitir-assinar">Emitir e assinar</button>');
  // "Emitir e assinar" (out/2026): emite e já abre a assinatura DESTE documento, com as mesmas
  // conferências (alergias, endereço, revisão). Só aparece quando há como assinar o tipo escolhido.
  const classeDoTipo=t=>t==='infusao'?'infusao':'documento';
  const mostrarEmitirAssinar=()=>{const b=document.querySelector('#emitir-assinar'),pode=podeAssinar(estado,classeDoTipo(document.querySelector('#tipo-documento').value));b.hidden=!pode;document.querySelector('#emitir-documento').className=pode?'secundario':'';};
  // Antimicrobiano ou C1 numa receita comum: sugere o Receituário de Controle Especial (a lista vem da API, a mesma do desktop).
  const sugestao=document.querySelector('#sugestao-controle-especial');
  const conferirSugestao=()=>{
    const tipoAtual=document.querySelector('#tipo-documento')?.value,termos=tipoAtual==='receita'?termosControleEspecial(document.querySelector('#texto-documento')?.value):[];
    if(!termos.length){sugestao.hidden=true;sugestao.replaceChildren();return;}
    sugestao.hidden=false;
    sugestao.innerHTML=`<p>Esta receita tem ${esc(termos.join(', '))}: a farmácia exige o Receituário de Controle Especial.</p><button type="button" class="secundario" id="usar-controle-especial">Emitir como Receituário de Controle Especial</button>`;
    sugestao.querySelector('#usar-controle-especial').onclick=()=>{const t=document.querySelector('#tipo-documento');t.value='controle-especial';t.dispatchEvent(new Event('change'));};
  };
  carregarTermosControleEspecial().then(()=>{if(sugestao.isConnected)conferirSugestao();});
  document.querySelector('#texto-documento').addEventListener('input',conferirSugestao);
  document.querySelector('#tipo-documento').onchange=e=>{{const r=rotuloTextoDocumento(e.target.value),ed=document.querySelector('#texto-documento-editor');document.querySelector('#rotulo-texto-documento').textContent=r;ed?.setAttribute('aria-label',r);ed?.previousElementSibling?.setAttribute('aria-label','Formatação de '+r);}document.querySelector('#campos-infusao').hidden=e.target.value!=='infusao';document.querySelector('#campo-dias').hidden=e.target.value!=='atestado';avisoEndereco();mostrarEmitirAssinar();conferirSugestao();};
  // R8-D7: receita de paciente sem endereço avisa ANTES de emitir (a assinatura já pedia o endereço).
  const avisoEndereco=()=>{const semEndereco=estado.pagina==='ficha'?!estado.ficha?.paciente?.endereco:estado.registro?.paciente?.semEndereco===true;document.querySelector('#aviso-endereco').hidden=!(semEndereco&&['receita','controle-especial'].includes(document.querySelector('#tipo-documento').value));};
  avisoEndereco();mostrarEmitirAssinar();
  const modelosEditor=await prepararModelos({dialog,api,executar,recibo,limparRecibo:k=>envios.delete(k),paciente:estado.registro.agendamento.pacienteId,toast,esc,vias,origem,somenteAplicar:true});
  if(!dialog.open||!document.querySelector('#emitir-documento'))return;
  const emitir=assinarDepois=>executar(async()=>{
    const ficha=estado.pagina==='ficha',id=ficha?estado.ficha.paciente.id:estado.registro.agendamento.id,tipo=document.querySelector('#tipo-documento').value;
    const body={tipo,diluicaoUnica:tipo==='infusao',diluenteGlobal:document.querySelector('#diluente').value,volumeTotal:document.querySelector('#volume').value,texto:document.querySelector('#texto-documento').value,diluente:document.querySelector('#diluente').value,tempoInfusao:document.querySelector('#tempo-infusao').value,volume:document.querySelector('#volume').value,via:Number(document.querySelector('#via-documento').value),assinaturaEnfermagem:false,diasAfastamento:tipo==='atestado'?Number(document.querySelector('#dias').value):null};
    if(tipo==='atestado'){body.cid=document.querySelector('#cid-atestado').value.trim()||null;body.cidAutorizado=!!body.cid&&document.querySelector('#cid-autorizado').checked;body.inicioAfastamento=document.querySelector('#inicio-afastamento').value||null;}
    if(tipo==='infusao'){body.dataPrescricao=document.querySelector('#data-prescricao').value;body.horaPrescricao=document.querySelector('#hora-prescricao').value+':00';if(!body.dataPrescricao||!document.querySelector('#hora-prescricao').value)throw new Error('Informe data e hora da prescrição.');}
    Object.assign(body,modelosEditor.dados());
    const result=await api(ficha?`/posto/pacientes/${id}/documentos`:`/clinico/atendimentos/${id}/documentos`,recibo((ficha?'documento-avulso-':'documento-')+id,body));envios.delete((ficha?'documento-avulso-':'documento-')+id);dialog.close();
    const classe=result?.tipo||classeDoTipo(tipo),assinarAgora=assinarDepois&&result?.id&&podeAssinar(estado,classe);
    if(ficha){await posto.ficha(id,0,'documentos');if(assinarAgora){assinar(classe,result.id);return;}if(result?.id)await abrirPdfEmitido(result.id,classe);toast(continuidadeAtiva(estado)?'Documento salvo. Para infusão, use Liberar para enfermagem sem A1.':'Documento emitido no prontuário. Confira o PDF antes de assinar.',true);return;}
    const dados=await api('/clinico/atendimentos/'+id);estado.registro=dados;estado.aba='documentos';renderAtendimento();
    if(assinarAgora){assinar(classe,result.id);return;}
    if(result?.id)await abrirPdfEmitido(result.id,classe);
    toast(continuidadeAtiva(estado)?'Documento salvo. O PDF está disponível; a impressão é opcional.':'Documento emitido. Confira o PDF e assine quando estiver pronto.',true);
  });
  document.querySelector('#emitir-documento').onclick=()=>emitir(false);
  document.querySelector('#emitir-assinar').onclick=()=>emitir(true);
}
async function abrirImagem(paciente,id){
  const g=geracao,contexto=estado.sessao?.contexto;
  const r=await fetch(`/api/posto/pacientes/${paciente}/anexos/${id}/conteudo`,{credentials:'same-origin',cache:'no-store'});
  if(!r.ok){const erro=await r.json().catch(()=>null);if(r.status===401||r.status===403){limpar();entrada();}throw new Error(erro?.erro||'Não foi possível abrir a imagem.');}
  if(!['image/png','image/jpeg'].includes(r.headers.get('Content-Type')?.split(';')[0]))throw new Error('Formato de imagem indisponível.');
  const blob=await r.blob(),sessao=await api('/sessao');
  if(sessao.contexto!==contexto||sessao.modo!=='equipe'){limpar();entrada();throw new Error('O acesso mudou. Entre novamente.');}
  await api('/clinico/acesso');
  if(g!==geracao||estado.ficha?.paciente.id!==paciente)return;
  const bitmap=await createImageBitmap(blob);
  try{
    if(g!==geracao||estado.ficha?.paciente.id!==paciente)return;
    abrirDialogo('Anexo da ficha','<canvas id="imagem-anexo" class="pdf-pagina" role="img" aria-label="Imagem anexada ao prontuário"></canvas>','<button class="secundario" data-fechar>Fechar imagem</button>');
    const canvas=document.querySelector('#imagem-anexo'),escala=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.round(bitmap.width*escala);canvas.height=Math.round(bitmap.height*escala);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  }finally{bitmap.close();}
}
// Emitiu ou assinou, o PDF ABRE sozinho (nov/2026, o fluxo do Receituário de Controle Especial em todos os documentos):
// o visualizador já tem "Imprimir PDF" dentro — imprimir é opção, nunca passo. Falhar em abrir não desfaz a emissão
// nem a assinatura: o documento está na lista, com "Abrir PDF".
// R8-D6: a infusão (e qualquer tipo que o servidor devolva com outro nome) abre igual aos demais.
async function abrirPdfEmitido(id,classe='documento'){
  try{await abrirPdf(classe==='infusao'?'infusao':'documento',id);}
  catch{toast('Documento pronto. Abra o PDF pela lista de documentos.',true);}
}
async function abrirPdf(tipo,id,url=null){
  const g=geracao,agendamento=estado.registro.agendamento.id,paciente=estado.registro.agendamento.pacienteId;
  const r=await fetch(url||`/api/clinico/atendimentos/${agendamento}/${tipo}/${id}/pdf`,{credentials:'same-origin',cache:'no-store'});
  if(!r.ok){const erro=await r.json().catch(()=>null);if(r.status===401||r.status===403){limpar();entrada();}throw new Error(erro?.erro||'Não foi possível abrir o PDF.');}
  if(r.headers.get('Content-Type')?.split(';')[0]!=='application/pdf')throw new Error('A via não está disponível.');
  const conteudo=new Uint8Array(await r.arrayBuffer());
  if(g!==geracao||estado.registro?.agendamento.id!==agendamento||estado.registro?.agendamento.pacienteId!==paciente)return;
  const sessao=await api('/sessao');
  if(sessao.contexto!==estado.sessao?.contexto||sessao.modo!=='equipe'){limpar();entrada();throw new Error('O acesso mudou. Entre novamente.');}
  await api('/clinico/acesso');
  const pdfjs=await import('./pdfjs/pdf.min.mjs');
  if(g!==geracao)return;
  pdfjs.GlobalWorkerOptions.workerSrc='/profissional/pdfjs/pdf.worker.min.mjs';
  abrirDialogo('Documento clínico','<p id="pdf-situacao" role="status">Preparando a visualização…</p><div id="pdf-paginas"></div><div class="acoes"><button class="secundario" id="pdf-anterior" disabled>Página anterior</button><button class="secundario" id="pdf-proxima" disabled>Próxima página</button></div><p class="rodape-nota">A visualização é temporária e acompanha o bloqueio deste atendimento.</p>','<button class="secundario" data-fechar>Fechar documento</button><button id="imprimir-pdf" disabled>Imprimir PDF</button>');
  const tarefa=pdfjs.getDocument({data:conteudo,disableFontFace:true,useWasm:false,enableXfa:false,cMapUrl:'/profissional/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/profissional/pdfjs/standard_fonts/'});pdfAberto=tarefa;
  try{
    const doc=await tarefa.promise;let numero=1;
    async function mostrar(){
      if(pdfAberto!==tarefa)return;
      const anterior=dialog.querySelector('#pdf-anterior'),proxima=dialog.querySelector('#pdf-proxima');anterior.disabled=true;proxima.disabled=true;
      const pagina=await doc.getPage(numero),container=dialog.querySelector('#pdf-paginas');
      if(pdfAberto!==tarefa||!container)return;
      container.replaceChildren();const canvas=document.createElement('canvas');canvas.className='pdf-pagina';canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`Página ${numero} do documento`);container.append(canvas);
      const viewport=pagina.getViewport({scale:Math.min(2,Math.max(1,container.clientWidth/pagina.getViewport({scale:1}).width))*Math.min(2,devicePixelRatio||1)});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await pagina.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      if(pdfAberto!==tarefa)return;
      const texto=await pagina.getTextContent();
      if(pdfAberto!==tarefa)return;
      const detalhes=document.createElement('details'),titulo=document.createElement('summary'),paragrafo=document.createElement('p');detalhes.className='detalhes';titulo.textContent='Ler o texto desta página';paragrafo.className='texto';paragrafo.textContent=texto.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('');detalhes.append(titulo,paragrafo);container.append(detalhes);
      dialog.querySelector('#pdf-situacao').textContent=`Página ${numero} de ${doc.numPages}`;anterior.disabled=numero===1;proxima.disabled=numero===doc.numPages;
    }
    const imprimir=dialog.querySelector('#imprimir-pdf');
    imprimir.onclick=()=>executar(async()=>{
      imprimir.disabled=true;
      try{
        await imprimirPdf(doc,{
          vigente:()=>pdfAberto===tarefa&&g===geracao&&dialog.open,
          validar:async()=>{
            const atual=await api('/sessao');
            if(atual.contexto!==estado.sessao?.contexto||atual.modo!=='equipe'){limpar();entrada();throw new Error('O acesso mudou. Entre novamente.');}
            await api('/clinico/acesso');
          },
          progresso:texto=>{const situacao=dialog.querySelector('#pdf-situacao');if(situacao)situacao.textContent=texto;}
        });
      }finally{
        if(pdfAberto===tarefa&&imprimir.isConnected){imprimir.disabled=false;dialog.querySelector('#pdf-situacao').textContent=`Página ${numero} de ${doc.numPages}`;}
      }
    });
    dialog.querySelector('#pdf-anterior').onclick=()=>executar(async()=>{numero--;await mostrar();});dialog.querySelector('#pdf-proxima').onclick=()=>executar(async()=>{numero++;await mostrar();});await mostrar();if(pdfAberto===tarefa)imprimir.disabled=false;
  }catch(e){if(pdfAberto===tarefa)throw new Error('Não foi possível visualizar esta via. Feche e tente novamente.');}
}
function assinar(tipo,id){
  // Infusão e execução: só A1. Receitas e documentos: A1 e SafeID convivem e o médico escolhe aqui.
  const comA1=estado.a1?.habilitado===true,comSafeId=safeIdDisponivel(estado,tipo);
  const explicacao=comA1&&comSafeId?'<p>Confira o PDF antes de autorizar e escolha como assinar: com seu certificado A1, informando a senha dele, ou com o SafeID, o certificado em nuvem autorizado pelo celular na página da Safeweb.</p>'
    :comSafeId?'<p>Confira o PDF antes de autorizar. A assinatura será feita com o SafeID: o portal abrirá a página da Safeweb para você autorizar no celular e, na volta, pedirá a confirmação final.</p>'
    :'<p>Confira o PDF antes de autorizar. A assinatura será feita com seu certificado A1.</p>';
  const botoes=`${comSafeId?'<button id="autorizar-safeid">Assinar com SafeID</button>':''}${comA1||!comSafeId?`<button id="autorizar-a1">${comSafeId?'Assinar com A1':'Continuar assinatura'}</button>`:''}`;
  abrirDialogo('Assinar documento',`${explicacao}<p class="alergias"><strong>Alergias no cadastro:</strong> ${estado.registro.alertas.alergias.length?estado.registro.alertas.alergias.map(esc).join(" · "):"Nenhuma cadastrada. Confira com o paciente."}</p>${tipo==='documento'?'<div id="endereco-assinatura"><p>Conferindo os dados da receita…</p></div>':''}<label class="check"><input id="confirmar-prescricao" type="checkbox">${tipo==='execucao'?'Revisei a execução registrada e confirmo minha assinatura.':'Revisei o conteúdo e as alergias registradas e confirmo esta prescrição.'}</label>`,`<button class="secundario" data-fechar>Voltar</button>${botoes}`);
  // A assinatura não é texto a perder: o comprador já vai para a ficha no clique e a senha se apaga ao fechar.
  dialog.querySelector('.dialogo-corpo').setAttribute('data-sem-descarte','');
  const autorizar=[...document.querySelectorAll('#autorizar-a1,#autorizar-safeid')],liberar=v=>autorizar.forEach(b=>b.disabled=!v);
  if(tipo==='documento'){
    const area=document.querySelector('#endereco-assinatura');
    const caminho=`/clinico/atendimentos/${estado.registro.agendamento.id}/documento/${id}/assinatura/endereco`;
    liberar(false);
    api(caminho).then(r=>{
      if(!area.isConnected)return;
      // Todos os papéis (nov/2026): o que ESTE papel exige da ficha e falta (a mesma regra do desktop); o "Assinar…" grava e segue.
      if(Array.isArray(r.faltasPaciente)){compradorNaAssinatura(area,caminho.replace(/endereco$/,'paciente'),{faltasComprador:r.faltasPaciente,ufs:r.ufs,motivo:r.motivoPaciente},liberar);return;}
      if(r.controleEspecial){compradorNaAssinatura(area,caminho.replace(/endereco$/,'comprador'),r,liberar);return;}
      if(!r.precisaEndereco){area.replaceChildren();liberar(true);return;}
      area.innerHTML='<p class="atencao" role="status">Falta o endereço residencial do paciente para assinar esta receita. Você pode completá-lo aqui.</p><label class="campo"><span>Endereço residencial do paciente</span><input id="endereco-prescricao" maxlength="300" autocomplete="off" aria-describedby="endereco-ajuda" placeholder="Rua, número, complemento, bairro, cidade e UF"></label><p id="endereco-ajuda" class="suave">Confirme o endereço com o paciente. Ele será salvo no cadastro e incluído na receita.</p><button id="salvar-endereco-prescricao" class="secundario">Salvar endereço no cadastro</button>';
      document.querySelector('#salvar-endereco-prescricao').onclick=()=>executar(async()=>{
        const endereco=area.querySelector('input').value.trim();
        if(endereco.length<5)throw new Error('Informe o endereço residencial completo do paciente.');
        await api(caminho,{endereco});
        if(!area.isConnected)return;
        area.innerHTML='<p role="status">Endereço salvo no cadastro. Confira o PDF atualizado antes de autorizar a assinatura.</p><button id="conferir-pdf-endereco" class="secundario">Conferir PDF atualizado</button>';
        document.querySelector('#confirmar-prescricao').checked=false;
        liberar(true);
        document.querySelector('#conferir-pdf-endereco').onclick=()=>executar(async()=>{
          await abrirPdf(tipo,id);
          if(!dialog.open||!dialog.querySelector('#pdf-paginas'))return;
          const voltar=document.createElement('button');voltar.textContent='Voltar à assinatura';
          voltar.onclick=()=>assinar(tipo,id);dialog.querySelector('.dialogo-acoes').append(voltar);
        });
      });
    }).catch(e=>{if(area.isConnected)avisar(e.message);});
  }
  const conferir=()=>{if(!document.querySelector('#confirmar-prescricao').checked)throw new Error('Confirme a revisão antes de continuar.');};
  const botaoA1=document.querySelector('#autorizar-a1'),botaoSafeId=document.querySelector('#autorizar-safeid');
  // O comprador do receituário (quando falta) grava AQUI, no mesmo clique que assina.
  const gravarComprador=async()=>{const area=document.querySelector('#endereco-assinatura');if(area?._salvar)await area._salvar();};
  if(botaoA1)botaoA1.onclick=()=>executar(async()=>{conferir();if(estado.alterado)throw new Error('Salve a evolução antes de assinar.');await gravarComprador();await a1.assinar(tipo,id,estado.registro.agendamento.id);});
  if(botaoSafeId)botaoSafeId.onclick=()=>executar(async()=>{conferir();if(estado.alterado)throw new Error('Salve a evolução antes de sair para o SafeID.');await gravarComprador();await safeid.autorizar(tipo,id,estado.registro.agendamento.id);});
}

// Receituário de Controle Especial: o bloco do COMPRADOR é o paciente. Os campos que faltam vêm da MESMA regra do
// desktop (FaltasDoComprador, pela API) e não há botão à parte: o "Assinar…" grava na ficha (com auditoria) e segue —
// um botão só, como o "Gravar na ficha e emitir" da folha (QA de design, 25/11).
function compradorNaAssinatura(area,caminho,r,liberar){
  const faltas=r.faltasComprador||[];
  area._salvar=null;
  if(!faltas.length){area.replaceChildren();liberar(true);return;}
  const campos={rg:['rg','RG',20,''],orgao:['orgaoEmissor','Órgão emissor',20,'Ex.: DETRAN-RJ'],endereco:['endereco','Endereço completo',300,'Rua, número, complemento e bairro'],cidade:['cidade','Cidade',100,''],telefone:['telefone','Telefone',20,'']};
  const html=faltas.map(f=>f.chave==='uf'
    ?`<label class="campo"><span>UF</span><select data-campo="uf" aria-label="UF"><option value="">—</option>${(r.ufs||[]).map(u=>`<option>${esc(u)}</option>`).join('')}</select></label>`
    :campos[f.chave]?`<label class="campo"><span>${esc(campos[f.chave][1])}</span><input data-campo="${campos[f.chave][0]}" maxlength="${campos[f.chave][2]}" placeholder="${esc(campos[f.chave][3])}" autocomplete="off"></label>`
    :`<p class="atencao">${esc(f.rotulo)}: corrija no cadastro do paciente.</p>`).join('');
  area.innerHTML=`<p class="atencao" role="status">${esc(r.motivo||'O Receituário de Controle Especial identifica o comprador (o paciente). Complete o que falta na ficha:')} Ao assinar, fica gravado na ficha.</p><div class="grade">${html}</div>`;
  area._salvar=async()=>{
    const dados={};area.querySelectorAll('[data-campo]').forEach(c=>{dados[c.dataset.campo]=c.value.trim();});
    if(Object.values(dados).some(v=>!v))throw new Error(r.motivo&&!/comprador/.test(r.motivo)?'Preencha os dados do paciente que faltam.':'Preencha todos os campos do comprador.');
    await api(caminho,dados);
    area._salvar=null;
  };
  liberar(true);
}

// Documento ASSINADO (nov/2026): "Enviar ao paciente pelo WhatsApp" (a fila do CRM; fora das 24 h vai o modelo
// semdor_documento com o PDF) e "Salvar em PDF" (o arquivo assinado, com o nome que a farmácia vê).
const nomeDoPdf=(tipo,numero)=>(tipo==='ReceituarioControleEspecial'?'Receituario-Controle-Especial':(tipo||'Documento'))+'-'+String(numero||'').replace(/\//g,'-')+'.pdf';
async function salvarPdf(id,tipo,numero){
  const r=await fetch(`/api/clinico/atendimentos/0/documento/${id}/pdf`,{credentials:'same-origin',cache:'no-store'});
  if(!r.ok){const erro=await r.json().catch(()=>null);if(r.status===401||r.status===403){limpar();entrada();}throw new Error(erro?.erro||'Não foi possível baixar o PDF.');}
  if(r.headers.get('Content-Type')?.split(';')[0]!=='application/pdf')throw new Error('A via não está disponível.');
  const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');
  a.href=url;a.download=nomeDoPdf(tipo,numero);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function enviarWhatsApp(id,tipo,numero){
  confirmar('Enviar ao paciente pelo WhatsApp?',`${rotuloTipo(tipo)} ${numero} vai para o WhatsApp cadastrado na ficha, pelo WhatsApp oficial da clínica. Cada envio é cobrado pela Meta.`,
    async()=>{const r=await api(`/clinico/documentos/${id}/enviar-whatsapp`,{});dialog.close();toast(r.frase||'Documento na fila do WhatsApp.');},'Enviar');
}

function conteudoMapa(){
  const m=estado.rascunho.mapa||{pontos:[],observacoes:''},ro=fechado(estado.registro);
  // Geometria fornecida pelo domínio: a mesma definição do desktop e do PDF.
  const g=estado.registro.silhueta;
  const silhueta=g.formas.map(f=>f.tipo==='elipse'?`<ellipse cx="${f.x}" cy="${f.y}" rx="${f.largura}" ry="${f.altura}"/>`:`<rect x="${f.x}" y="${f.y}" width="${f.largura}" height="${f.altura}" rx="${f.raio}" ry="${f.raio}"/>`).join('');
  return `<div class="linha"><div><h2>Mapa corporal</h2><p class="suave">${ro?'Atendimento concluído: o mapa fica só para leitura.':'Toque para marcar. Os pontos são salvos junto com a evolução.'}</p></div></div>${!ro?`<div class="ferramentas"><label>Técnica<select id="tecnica-mapa">${tecnicas.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label><label>Ponto <small>(opcional)</small><input id="nome-ponto" maxlength="40" placeholder="Ex.: IG4"></label><label>Modelo<select id="modelo-mapa"><option value="">Escolher modelo…</option>${estado.registro.protocolos.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select></label><button class="secundario" data-acao="modelo-mapa">Guardar pontos como modelo</button></div>`:''}<div class="corpos">${[0,1].map(face=>`<div class="corpo-coluna"><strong>${face===0?'Frente':'Costas'}</strong><svg class="corpo" data-face="${face}" viewBox="0 0 220 460" role="img" aria-label="Mapa ${face===0?'frente':'costas'}; use também os campos abaixo para incluir pontos"><g class="silhueta">${silhueta}${face===1?`<line x1="${g.coluna.x}" y1="${g.coluna.topo}" x2="${g.coluna.x}" y2="${g.coluna.base}" stroke-dasharray="3 3"/>`:""}</g>${m.pontos.filter(p=>p.face===face).map(p=>`<circle class="ponto" cx="${p.x*220}" cy="${p.y*460}" r="6"/><text class="ponto-nome" x="${Math.min(p.x*220+8,180)}" y="${p.y*460-8}">${esc(p.nome)}</text>`).join('')}</svg></div>`).join('')}</div><label class="campo"><span>Observações do mapa</span><textarea id="observacoes-mapa" maxlength="1000" ${ro?'readonly':''}>${esc(m.observacoes)}</textarea></label><h3>${quantidade(m.pontos.length,'ponto marcado','pontos marcados')}</h3><ul class="pontos-lista">${m.pontos.map((p,i)=>`<li><span>${esc(p.nome||'Ponto '+(i+1))} · ${p.face===0?'frente':'costas'} · ${esc(tecnicas[p.tecnica])}</span>${!ro?`<button class="discreto perigo" data-acao="remover-ponto" data-id="${i}" aria-label="Remover ${esc(p.nome||'ponto '+(i+1))}">Remover</button>`:''}</li>`).join('')}</ul>${!ro?'<details class="detalhes"><summary>Adicionar ponto pelo teclado</summary><div class="grade"><label class="campo"><span>Face</span><select id="face-manual"><option value="0">Frente</option><option value="1">Costas</option></select></label><label class="campo"><span>Posição horizontal (%)</span><input id="x-manual" type="number" min="0" max="100" value="50"></label><label class="campo"><span>Posição vertical (%)</span><input id="y-manual" type="number" min="0" max="100" value="50"></label></div><button class="secundario" data-acao="ponto-manual">Adicionar ponto</button></details>':''}`;
}
function adicionarPonto(face,x,y){if(fechado(estado.registro))return;if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)throw new Error('Informe posições entre zero e cem.');const m=estado.rascunho.mapa??={pontos:[],observacoes:''};if(m.pontos.length>=80)throw new Error('O mapa aceita até 80 pontos.');const tecnica=Number(document.querySelector('#tecnica-mapa').value),nome=document.querySelector('#nome-ponto').value;m.pontos.push({face,x,y,tecnica,nome});mudanca();renderAtendimento();document.querySelector('#tecnica-mapa').value=tecnica;document.querySelector('#nome-ponto').value=nome;}
function conectarMapa(){const ro=fechado(estado.registro);if(ro)return;document.querySelector('#observacoes-mapa').oninput=e=>{estado.rascunho.mapa??={pontos:[],observacoes:''};estado.rascunho.mapa.observacoes=e.target.value;mudanca();};main.querySelectorAll('[data-face]').forEach(svg=>svg.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());try{adicionarPonto(Number(svg.dataset.face),p.x/220,p.y/460);}catch(err){avisar(err.message);}});document.querySelector('#modelo-mapa').onchange=e=>{const p=estado.registro.protocolos.find(p=>String(p.id)===e.target.value);if(p)confirmar('Usar este modelo?','Os pontos atuais serão substituídos pelos pontos do modelo. Revise antes de salvar.',()=>{estado.rascunho.mapa={pontos:structuredClone(p.pontos),observacoes:p.descricao||''};mudanca();renderAtendimento();},'Usar modelo');};}
async function copiarMapa(id){const m=await api(`/clinico/atendimentos/${estado.registro.agendamento.id}/mapas/${id}`);if(!m)throw new Error('Este registro não tem mapa corporal.');confirmar('Copiar mapa anterior?','Os pontos atuais serão substituídos. Revise para a sessão de hoje.',()=>{estado.rascunho.mapa=m;estado.aba='mapa';mudanca();renderAtendimento();},'Copiar mapa');}
function guardarModeloMapa(){
  if(!estado.rascunho.mapa?.pontos.length){avisar('Marque ao menos um ponto no mapa.');return;}
  abrirDialogo('Guardar modelo de pontos','<label class="campo"><span>Nome do modelo</span><input id="nome-modelo-mapa" maxlength="100" placeholder="Ex.: Sessão habitual"></label><p class="suave">Este modelo ficará disponível para as próximas sessões deste paciente. A evolução continua sendo salva separadamente.</p>','<button class="secundario" data-fechar>Voltar</button><button id="guardar-modelo">Guardar modelo</button>');
  document.querySelector('#guardar-modelo').onclick=()=>executar(async()=>{
    const id=estado.registro.agendamento.id,nome=document.querySelector('#nome-modelo-mapa').value;
    await api(`/clinico/atendimentos/${id}/modelos-mapa`,recibo('modelo-'+id,{nome,mapa:structuredClone(estado.rascunho.mapa)}));
    envios.delete('modelo-'+id);estado.registro=await api('/clinico/atendimentos/'+id);dialog.close();renderAtendimento();toast('Modelo de pontos guardado para este paciente.');
  });
}
function sairDaTela(fn){if(document.querySelector('.termos-na-evolucao[data-coleta-ativa="true"]')){avisar('Volte à evolução pelo botão da coleta antes de mudar de área.');return;}if(estado.alterado&&estado.conflito)conflito.abrir(fn);else if(estado.alterado)confirmar('Sair sem salvar?','Há alterações na evolução que ainda não foram gravadas.',()=>{estado.alterado=false;return fn();},'Sair sem salvar');else executar(fn);}
main.addEventListener('click',e=>{const b=e.target.closest('[data-acao],[data-aba]');if(!b)return;if(b.dataset.aba){estado.aba=b.dataset.aba;renderAtendimento();return;}const a=b.dataset.acao,id=Number(b.dataset.id);if(a==='voltar'){sairDaTela(estado.origemAtendimento==='pendencias'?()=>posto.pendencias():agenda);return;}if(a==='ver-conflito'){conflito.abrir();return;}if(a==='novo-documento'){executar(()=>novoDocumento());return;}if(a==='modelo-mapa'){guardarModeloMapa();return;}if(a==='copiar-ultima'||a==='copiar-evolucao'){const h=a==='copiar-ultima'?estado.registro.historico[0]:estado.registro.historico.find(h=>h.id===id);if(h)confirmarCopia(()=>copiarTexto(h),'Copiar esta evolução?');return;}if(a==='copiar-documento'){const d=(b.dataset.tipo==='infusao'?estado.registro.infusoes:[...estado.registro.documentos,...(estado.registro.documentosCancelados||[])]).find(d=>d.id===id);executar(()=>novoDocumento(d));return;}if(a==='assinar'){assinar(b.dataset.tipo,id);return;}if(a==='enviar-whatsapp'){enviarWhatsApp(id,b.dataset.tipoDoc,b.dataset.numero);return;}if(a==='salvar-pdf'){executar(()=>salvarPdf(id,b.dataset.tipoDoc,b.dataset.numero));return;}executar(async()=>{if(a==='abrir-pdf')await abrirPdf(b.dataset.tipo,id);else if(a==='abrir')await abrir(id);else if(a==='hoje'){estado.data=hoje();await agenda();}else if(a==='atualizar')await agenda();else if(a==='novo-bsv'){
  const registro=estado.registro;
  const resultado=await api(`/clinico/atendimentos/${registro.agendamento.id}/novo-bsv`,{});
  if(estado.registro===registro){registro.novoBsv=resultado;renderAtendimento();toast('Paciente incluído no acompanhamento BSV da recepção.');}
}else if(a==='salvar')await salvar();else if(a==='materiais')await registrarMateriais();else if(a==='copiar-mapa')await copiarMapa(id);else if(a==='remover-ponto'){estado.rascunho.mapa.pontos.splice(id,1);mudanca();renderAtendimento();}else if(a==='ponto-manual')adicionarPonto(Number(document.querySelector('#face-manual').value),Number(document.querySelector('#x-manual').value)/100,Number(document.querySelector('#y-manual').value)/100);});});
const conflito=criarConflitoEvolucao({estado:()=>estado,api,esc,campos,dialogo:abrirDialogo,dialog,executar,renderizar:renderAtendimento,reabrir:abrir,toast});
const posto=criarPosto({estado:()=>estado,api,esc,dia,hora,montar,executar,recibo,abrir,dialogo:abrirDialogo,confirmar,toast,textoDocumento,assinar,abrirPdf,sairDaTela,abrirImagem,limparRecibo:chave=>envios.delete(chave),atualizarDocumentos:async()=>{if(estado.pagina==='ficha')await posto.ficha(estado.ficha.paciente.id,0,'documentos');else{estado.registro=await api('/clinico/atendimentos/'+estado.registro.agendamento.id);renderAtendimento();}}});
criarContinuidade({estado:()=>estado,api,recibo,esc,dialogo:abrirDialogo,executar,toast,recarregar:id=>posto.infusao(id)});
const biblioteca=criarBibliotecaModelos({estado:()=>estado,api,esc,montar,executar,recibo,limparRecibo:chave=>envios.delete(chave),toast,sairDaTela,confirmar,vias});
document.querySelector('#nav-pendencias').onclick=()=>sairDaTela(()=>posto.pendencias());
const planejamento=criarPlanejamentoEnfermagem({estado:()=>estado,api,esc,dia,hora,montar,executar,recibo,toast,dialogo:abrirDialogo,nav:()=>posto.nav()});
document.querySelector('#nav-planejamento').onclick=()=>sairDaTela(()=>planejamento.abrir());

document.querySelector('#nav-enfermagem').onclick=()=>sairDaTela(()=>posto.sessoesEnfermagem());
document.querySelector('#nav-pacientes').onclick=()=>sairDaTela(posto.buscarTela);
document.querySelector('#nav-documentos').onclick=()=>sairDaTela(()=>posto.documentos());
document.querySelector('#nav-modelos').onclick=()=>sairDaTela(()=>biblioteca.abrir());
document.querySelector('#nav-infusoes').onclick=()=>sairDaTela(()=>posto.fila());
document.querySelector('#meu-dia').onclick=()=>sairDaTela(estado.permissoes?.sessoesEnfermagem?()=>posto.sessoesEnfermagem():agenda);
document.querySelector('#sair').onclick=()=>sairDaTela(async()=>{await api('/sair',{});canal?.postMessage('revalidar');limpar();entrada();});
// Ir à gestão é deixar o posto nesta aba: reabrir o portal depois volta a seguir a ordem dos destinos.
document.querySelector('#nav-gestao').onclick=e=>{e.preventDefault();sairDaTela(async()=>{areaPosto.esquecer();location.assign('/gestao/');});};
document.querySelector('#portal-termos').onclick=e=>{if(estado.alterado){e.preventDefault();sairDaTela(async()=>location.assign('/profissional/termos.html'));}};
document.querySelector('#nav-treinamento').onclick=e=>{if(estado.alterado){e.preventDefault();sairDaTela(async()=>location.assign('/profissional/treinamento/'));}};
async function revalidar(exibirProtecao=true){
  if(estado.pagina==='entrada'){desproteger();return;}
  const revisao=++revisaoAcesso;
  // Voltar de outra aba confere o acesso em segundo plano, sem cobrir o rascunho.
  // Uma troca explícita de acesso continua protegida até a confirmação.
  const bloquear=exibirProtecao||!shield.hidden;
  if(bloquear)proteger();
  try{
    const s=await api('/sessao');
    if(revisao!==revisaoAcesso||document.hidden)return;
    if(s.contexto!==estado.sessao?.contexto||s.modo!=='equipe'||!s.atendimento){
      limpar();estado.sessao=s;estado.csrf=s.csrf;entrada();
    }else{
      const permissoes=await api('/clinico/acesso');
      if(revisao!==revisaoAcesso||document.hidden)return;
      estado.csrf=s.csrf;estado.permissoes=permissoes;posto.nav();
    }
    desproteger();
  }catch(e){
    if(revisao!==revisaoAcesso||document.hidden)return;
    if(estado.pagina==='entrada'){desproteger();avisar(e.message);}
    else if(bloquear)proteger(e.message);
    else toast('Não foi possível atualizar a conexão. Seu preenchimento permanece nesta tela.');
  }
}
async function encerrarPorInatividade(){
  if(estado.pagina==='entrada')return;
  if(Date.now()-ultimaInteracao<900000){atividade();return;}
  const token=estado.csrf,controle=new AbortController();
  const prazo=setTimeout(()=>controle.abort(),8000);
  const revogacao=fetch('/api/sair',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-TOKEN':token},body:'{}',signal:controle.signal}).catch(()=>null);
  proteger('Encerrando a sessão por inatividade…');
  limpar();entrada();proteger('Sua sessão foi encerrada por inatividade. Entre novamente.');
  canal?.postMessage('revalidar');
  const minhaGeracao=geracao;
  const resposta=await revogacao;clearTimeout(prazo);canal?.postMessage('revalidar');
  if(geracao!==minhaGeracao||estado.pagina!=='entrada')return;
  desproteger();
  avisar(resposta?.ok||[401,403].includes(resposta?.status)?'Sessão encerrada por inatividade. Entre novamente.':'Não foi possível confirmar a saída pela rede. Entre novamente antes de continuar.');
}
function atividade(interacao=false){
  ultimaInteracao=Date.now();clearTimeout(inatividade);
  if(estado.pagina==='entrada')return;
  inatividade=setTimeout(encerrarPorInatividade,900000);
  if(interacao){
    if(Date.now()-ultimaMensagemAtividade>=30000){ultimaMensagemAtividade=Date.now();canal?.postMessage({tipo:'atividade'});}
    renovarAtividade().catch(()=>{});
  }
}
['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,e=>{if(e.isTrusted)atividade(true);},{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)revisaoAcesso++;else revalidar(false);});
window.addEventListener('pageshow',e=>{if(e.persisted)revalidar(false);});
canal?.addEventListener('message',e=>{if(e.data?.tipo==='atividade')atividade();else revalidar();});
document.querySelector('#retomar').onclick=()=>revalidar();
window.addEventListener('beforeunload',e=>{if(estado.alterado||dialogoSujo()){e.preventDefault();e.returnValue='';}});
// Renova apenas enquanto o profissional está usando a tela visível.
setInterval(()=>{if(!document.hidden&&estado.pagina!=='entrada'&&Date.now()-ultimaInteracao<65000)revalidar(false);},60000);


const a1=criarA1({api,dialogo:abrirDialogo,executar,esc,dia,toast,estado:()=>estado,concluido:async(tipo,id,agendaId)=>{
  if(agendaId>0){await abrir(agendaId);estado.aba='documentos';renderAtendimento();}
  else if(tipo==='execucao'||tipo==='infusao')await posto.infusao(id);
  if(agendaId===0&&tipo==='documento'&&estado.ficha)await posto.ficha(estado.ficha.paciente.id,0,'documentos');
  await posto.atualizarContadores(true);
  if(tipo==='documento')await abrirPdfEmitido(id);
}});
const safeid=criarSafeId({api,confirmar,toast,avisar,estado:()=>estado,acessoAtual:()=>geracao,aposAssinar:(tipo,id)=>tipo==='documento'?abrirPdfEmitido(id):null,reabrir:async(tipo,id,agendaId,pacienteId)=>{
  if(agendaId>0){await abrir(agendaId);estado.aba='documentos';renderAtendimento();}
  else if(tipo==='execucao'||tipo==='infusao')await posto.infusao(id);
  else await posto.ficha(pacienteId,0,'documentos');
  await posto.atualizarContadores(true);
}});
document.querySelector('#meu-certificado').onclick=()=>executar(()=>a1.gerenciar());
const voltarAoDia=()=>estado.permissoes?.sessoesEnfermagem?posto.sessoesEnfermagem():agenda();
document.querySelector('#nav-segundo-fator').onclick=()=>sairDaTela(()=>{estado.pagina='conta';atualizarSelecaoNavegacao();return entradaEquipe.ativarSegundoFator({
  aoConcluir:async()=>{document.querySelector('#nav-segundo-fator').hidden=true;posto.nav();await voltarAoDia();},
  aoCancelar:voltarAoDia
});});
iniciar().catch(e=>{entrada();avisar(e.message);});
