// A API exige o perfil Enfermagem e relê as permissões a cada consulta.
// Dez/2026: a linha mostra a etiqueta "Presença não confirmada pela recepção" e os avisos de possível remarcação ou
// duplicado que a API calcula; o que sai da fila é decisão da API (só por ação da recepção, nunca por tempo), e as
// pendências começam em 10/10/2026 (o anterior fica em "Todas as sessões").
import {mostrarErroDeCampo,limparErroDeCampo} from './erro-de-campo.js';
export function criarFilaEnfermagem({estado,api,esc,dia,hora,montar,executar,nav,abrirSessao}){
  const dataHoje=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
  const ontem=()=>{const d=new Date(`${dataHoje()}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);};
  const filtrosHoje=()=>({situacao:'Hoje',inicio:dataHoje(),fim:dataHoje()});
  const filtrosHistorico=()=>({situacao:'Todas',fim:ontem()});
  let visao='hoje',filtros=filtrosHoje(),pagina=0,geracao=0;

  async function abrir(novaPagina=0){
    const carga=++geracao;
    const r=await api('/posto/enfermagem/sessoes/buscar',{...filtros,pagina:novaPagina});
    if(carga!==geracao)return;
    pagina=novaPagina;estado().pagina='sessoes-enfermagem';estado().registro=null;estado().ficha=null;
    const historico=visao==='historico';
    const esconderFiltros=!historico&&!r.itens.length&&!filtros.paciente&&!filtros.medico;
    const filtrosData=historico?[['inicio','De','date'],['fim','Até','date']]:[];
    const situacoes=historico?`<label class="campo"><span>Situação</span><select name="situacao" aria-label="Situação">${[['Todas','Todas as sessões'],['Pendentes','Registros de enfermagem pendentes'],['Registradas','Registros de enfermagem concluídos']].map(([v,t])=>`<option value="${v}" ${filtros.situacao===v?'selected':''}>${t}</option>`).join('')}</select></label>`:'';
    montar(`<header class="abertura"><div><span class="selo">Enfermagem</span><h1>${historico?'Sessões anteriores':'Sessões de hoje'}</h1><p>${historico?'Consulte sessões anteriores à data de hoje. Use o período e os filtros para localizar um registro.':'Esta agenda mostra somente sessões marcadas para hoje. Registre chegada, cuidados e observações na sessão original.'}</p></div></header>
      <section class="folha painel"><div class="abas agenda-vistas" role="tablist" aria-label="Período das sessões">
        <button type="button" class="aba" id="en-visao-hoje" role="tab" aria-selected="${!historico}" aria-controls="lista-sessoes-enfermagem" data-en-visao="hoje">Hoje</button>
        <button type="button" class="aba" id="en-visao-historico" role="tab" aria-selected="${historico}" aria-controls="lista-sessoes-enfermagem" data-en-visao="historico">Sessões anteriores</button>
      </div>
      <form id="filtros-enfermagem" ${esconderFiltros?'hidden':''}><div class="grade">
      ${[['paciente','Paciente','text'],['medico','Médico responsável','text'],...filtrosData].map(([k,t,tipo])=>`<label class="campo"><span>${t}</span><input name="${k}" type="${tipo}" value="${esc(filtros[k]||'')}" ${tipo==='text'?'maxlength="120"':''}></label>`).join('')}${situacoes}</div>
      <div class="acoes"><button>Filtrar sessões</button><button type="button" class="secundario" id="limpar-filtros-enfermagem">Limpar filtros</button></div></form><p id="erro" role="alert" class="erro"></p>
      <section class="agenda-painel" id="lista-sessoes-enfermagem" role="tabpanel" aria-labelledby="${historico?'en-visao-historico':'en-visao-hoje'}"><ol class="agenda">${r.itens.map(s=>`<li class="posto-linha"><div><h2>${esc(s.paciente)}</h2><p>${dia(s.dataHora)} · ${hora(s.dataHora)} · ${esc(s.medico)} · ${esc(s.modalidadeTexto)}</p><p>${esc(s.situacao)} · ${esc(s.atendimento)}</p>${s.etiqueta?`<p class="selo" data-etiqueta-enfermagem>${esc(s.etiqueta)}</p>`:''}${(s.avisos||[]).map(a=>`<p data-aviso-enfermagem>${esc(a)}</p>`).join('')}</div><button data-sessao-enfermagem="${s.id}">${s.registrada?'Ver registros':s.chegadaRegistrada?'Registrar após aplicação':'Registrar chegada'}</button></li>`).join('')}</ol>${r.itens.length?'':`<div class="agenda-vazio"><p>${historico?'Nenhuma sessão anterior encontrada com estes filtros.':'Nenhuma sessão marcada para hoje.'}</p>${historico?'':'<button type="button" class="secundario" id="en-ver-anteriores">Ver sessões anteriores</button>'}</div>`}</section>
      ${pagina>0||r.mais?`<footer class="rodape-editor"><p>Página ${pagina+1} · ${historico?'histórico anterior a hoje':'agenda de hoje'}</p><div class="acoes"><button type="button" class="secundario" id="en-anterior" ${pagina===0?'disabled':''}>Anterior</button><button type="button" class="secundario" id="en-proxima" ${!r.mais?'disabled':''}>Próxima</button></div></footer>`:''}</section>`);
    nav();
    document.querySelector('#filtros-enfermagem').onsubmit=e=>{
      e.preventDefault();
      const valores=Object.fromEntries([...new FormData(e.target)].filter(([,v])=>v));
      const de=e.target.elements.inicio,ate=e.target.elements.fim;
      if(de)limparErroDeCampo(de);
      if(de&&valores.inicio&&valores.fim&&valores.inicio>valores.fim){mostrarErroDeCampo(de,'A data inicial está depois da data final. Escolha uma data de início igual ou anterior a “Até”.');de.focus();return;}
      filtros=historico?{...filtrosHistorico(),...valores}:{...filtrosHoje(),...valores};
      executar(()=>abrir(0));
    };
    for(const campo of [document.querySelector('#filtros-enfermagem [name="inicio"]'),document.querySelector('#filtros-enfermagem [name="fim"]')])if(campo)campo.oninput=()=>limparErroDeCampo(document.querySelector('#filtros-enfermagem [name="inicio"]'));
    document.querySelector('#limpar-filtros-enfermagem').onclick=()=>{filtros=historico?filtrosHistorico():filtrosHoje();executar(()=>abrir(0));};
    document.querySelector('#en-visao-hoje').onclick=()=>executar(()=>abrirHoje());
    document.querySelector('#en-visao-historico').onclick=()=>executar(()=>abrirHistorico());
    document.querySelector('#en-anterior')?.addEventListener('click',()=>executar(()=>abrir(pagina-1)));
    document.querySelector('#en-proxima')?.addEventListener('click',()=>executar(()=>abrir(pagina+1)));
    document.querySelector('#en-ver-anteriores')?.addEventListener('click',()=>executar(()=>abrirHistorico()));
    document.querySelectorAll('[data-sessao-enfermagem]').forEach(b=>b.onclick=()=>executar(()=>abrirSessao(r.itens.find(s=>s.id===Number(b.dataset.sessaoEnfermagem)))));
  }
  function abrirHoje(){visao='hoje';filtros=filtrosHoje();return abrir(0);}
  function abrirHistorico(){visao='historico';filtros=filtrosHistorico();return abrir(0);}
  return {abrir,abrirHoje,abrirHistorico};
}
