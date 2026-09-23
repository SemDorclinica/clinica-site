// A API exige o perfil Enfermagem e relê as permissões a cada consulta.
export function criarFilaEnfermagem({estado,api,esc,dia,hora,montar,executar,nav,abrirSessao}){
  let filtros={situacao:'DiaEPendentes'},pagina=0,geracao=0;
  async function abrir(novaPagina=0){
    const carga=++geracao;
    const r=await api('/posto/enfermagem/sessoes/buscar',{...filtros,pagina:novaPagina});
    if(carga!==geracao)return;
    pagina=novaPagina;estado().pagina='sessoes-enfermagem';estado().registro=null;estado().ficha=null;
    montar(`<header class="abertura"><div><span class="selo">Enfermagem</span><h1>Agenda da enfermagem</h1><p>Todos os BSV e BSV + acupuntura da clínica. Registre na sessão original, inclusive após a conclusão médica.</p></div></header>
      <section class="folha painel"><form id="filtros-enfermagem"><div class="grade">
      ${[['paciente','Paciente','text'],['medico','Médico responsável','text'],['inicio','De (opcional)','date'],['fim','Até (opcional)','date']].map(([k,t,tipo])=>`<label class="campo"><span>${t}</span><input name="${k}" type="${tipo}" value="${esc(filtros[k]||'')}" maxlength="120"></label>`).join('')}
      <label class="campo"><span>Situação</span><select name="situacao" aria-label="Situação">${[['DiaEPendentes','Hoje e pendentes anteriores'],['Hoje','Sessões de hoje'],['Pendentes','Evoluções pendentes'],['Registradas','Evoluções registradas'],['Todas','Todas no período']].map(([v,t])=>`<option value="${v}" ${filtros.situacao===v?'selected':''}>${t}</option>`).join('')}</select></label></div>
      <div class="acoes"><button>Filtrar / atualizar</button><button type="button" class="secundario" id="limpar-filtros-enfermagem">Limpar filtros</button></div></form><p id="erro" role="alert" class="erro"></p>
      <ol class="agenda">${r.itens.map(s=>`<li class="posto-linha"><div><h2>${esc(s.paciente)}</h2><p>${dia(s.dataHora)} · ${hora(s.dataHora)} · ${esc(s.medico)} · ${esc(s.modalidadeTexto)}</p><p>${esc(s.situacao)} · ${esc(s.atendimento)}</p></div><button data-sessao-enfermagem="${s.id}">${s.registrada?'Ver registros':s.chegadaRegistrada?'Registrar após aplicação':'Registrar evolução'}</button></li>`).join('')}</ol>
      ${r.itens.length?'':'<p class="vazio">Nenhuma sessão encontrada com estes filtros.</p>'}
      <footer class="rodape-editor"><p>Página ${pagina+1}</p><div class="acoes"><button type="button" class="secundario" id="en-anterior" ${pagina===0?'disabled':''}>Anterior</button><button type="button" class="secundario" id="en-proxima" ${!r.mais?'disabled':''}>Próxima</button></div></footer></section>`);
    nav();
    document.querySelector('#filtros-enfermagem').onsubmit=e=>{e.preventDefault();filtros=Object.fromEntries([...new FormData(e.target)].filter(([,v])=>v));executar(()=>abrir(0));};
    document.querySelector('#limpar-filtros-enfermagem').onclick=()=>{filtros={situacao:'DiaEPendentes'};executar(()=>abrir(0));};
    document.querySelector('#en-anterior').onclick=()=>executar(()=>abrir(pagina-1));
    document.querySelector('#en-proxima').onclick=()=>executar(()=>abrir(pagina+1));
    document.querySelectorAll('[data-sessao-enfermagem]').forEach(b=>b.onclick=()=>executar(()=>abrirSessao(r.itens.find(s=>s.id===Number(b.dataset.sessaoEnfermagem)))));
  }
  // Após gravar, limpa filtros de paciente/médico para mostrar todos os pacientes do dia.
  return {abrir,abrirHoje(){filtros={situacao:'Hoje'};return abrir(0);}};
}
