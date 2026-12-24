// Agenda de leitura; a solicitação aparece somente quando a técnica escolhe o dia.
export function criarPlanejamentoEnfermagem({estado,api,esc,dia,hora,montar,executar,recibo,toast,dialogo,nav}){
  const base='/posto/enfermagem/planejamento';
  const hoje=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
  const somar=(d,n)=>{const v=new Date(d+'T12:00:00Z');v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10);};
  const segunda=d=>somar(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
  const nomeDia=d=>new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')).replace('.','');
  const icone='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2 9 15M22 2l-7 20-4-9-9-4 20-7Z"/></svg>';
  const rotulo=s=>({Novo:'Enviado à recepção',Visto:'Visto pela recepção',Encerrado:'Aviso encerrado',Retirado:'Retirado',Expirado:'Expirado'})[s]||s;
  const contar=(n,um,varios)=>`${n} ${n===1?um:varios}`;
  let data=hoje(),semana=segunda(data),dias=[],periodo=null,geracao=0,pagina=0;
  const vigente=(g,e)=>g===geracao&&estado()===e&&e.pagina==='planejamento-enfermagem';
  function invalidar(){geracao++;}
  async function abrir(){
    const e=estado();e.pagina='planejamento-enfermagem';e.registro=null;e.ficha=null;
    data=hoje();semana=segunda(data);dias=[];periodo=null;pagina=0;
    render();nav();await carregarSemana();if(e.pagina==='planejamento-enfermagem')await carregarDia();
  }
  function render(){
    montar(`<header class="abertura"><div><span class="selo">Enfermagem</span><h1>Planejamento</h1><p>Veja a agenda. Escolha um dia para solicitar mais atendimentos à recepção.</p></div></header>
      <section class="folha planejamento-calendario" aria-label="Agenda dos dias">
        <div class="planejamento-barra"><div><h2 id="en-semana-titulo">Agenda da semana</h2><p class="suave">Todos os médicos · consulta de horários</p></div>
          <div class="planejamento-navegar"><button id="en-anterior" class="secundario" aria-label="Semana anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><button id="en-hoje" class="secundario">Hoje</button><button id="en-proxima" class="secundario" aria-label="Próxima semana"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button><button id="en-atualizar" class="secundario" aria-label="Atualizar agenda e avisos" title="Atualizar agenda e avisos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6.1 6.1a8 8 0 0 1 13 2M4.9 15.9a8 8 0 0 0 13 2"/></svg></button><label class="en-ir-dia"><span class="sr-only">Ir para o dia</span><input id="en-data" type="date" value="${data}" aria-label="Ir para o dia"></label></div></div>
        <div id="en-semana" class="planejamento-semana" role="group" aria-label="Escolher dia"><p role="status">Consultando a semana…</p></div>
      </section>
      <section class="folha planejamento-dia" aria-labelledby="en-dia-titulo"><div id="en-cabecalho-dia"></div><div id="planejamento-periodo" aria-live="polite"></div></section>
      <section class="folha planejamento-pedidos"><div class="planejamento-barra"><h2>Pedidos deste dia <span id="en-total-pedidos"></span></h2></div><div id="en-pedidos" aria-live="polite"></div></section><p id="erro" class="erro" role="alert"></p>`);
    document.querySelector('#en-anterior').onclick=()=>executar(()=>mudarSemana(-7));
    document.querySelector('#en-proxima').onclick=()=>executar(()=>mudarSemana(7));
    document.querySelector('#en-hoje').onclick=()=>executar(()=>irPara(hoje()));
    document.querySelector('#en-data').onchange=e=>{if(e.target.value)executar(()=>irPara(e.target.value));};
    document.querySelector('#en-atualizar').onclick=()=>executar(async()=>{await carregarSemana();if(estado().pagina==='planejamento-enfermagem')await carregarDia(pagina);});
  }
  async function irPara(d){data=d;semana=segunda(d);document.querySelector('#en-data').value=d;await carregarSemana();if(estado().pagina==='planejamento-enfermagem')await carregarDia();}
  async function mudarSemana(n){semana=somar(semana,n);data=semana;document.querySelector('#en-data').value=data;await carregarSemana();if(estado().pagina==='planejamento-enfermagem')await carregarDia();}
  async function carregarSemana(){
    const e=estado(),g=++geracao;
    document.querySelector('#en-semana').innerHTML='<p role="status">Consultando a semana…</p>';
    document.querySelector('#en-semana-titulo').textContent=`${dia(semana).slice(0,5)} a ${dia(somar(semana,6))}`;
    try{const r=await api(base+'/semana',{inicio:semana});if(!vigente(g,e))return;dias=r;renderSemana();}
    catch(err){if(!vigente(g,e))return;dias=[];document.querySelector('#en-semana').innerHTML='<p class="erro" role="alert">Não foi possível consultar a semana. Use Atualizar agenda e avisos.</p>';}
  }
  function renderSemana(){
    const el=document.querySelector('#en-semana');if(!el)return;
    el.innerHTML=dias.map(d=>`<button type="button" data-en-dia="${d.dia}" aria-pressed="${d.dia===data}" class="planejamento-dia-botao" aria-label="${esc(nomeDia(d.dia))}, ${dia(d.dia)}, ${contar(d.total,'agendado','agendados')}"><span class="en-dia-semana">${esc(nomeDia(d.dia))}${d.dia===hoje()?'<small>Hoje</small>':''}</span><strong>${d.dia.slice(8,10)}</strong><span class="en-dia-total">${d.total} <span>${d.total===1?'agendado':'agendados'}</span></span><span class="en-dia-modalidades">${d.bsv} BSV<br>${d.bsvAcupuntura} BSV + acup.</span>${d.bloqueios?'<span class="en-dia-bloqueio">Com bloqueio</span>':''}</button>`).join('');
    el.querySelectorAll('[data-en-dia]').forEach(b=>b.onclick=()=>executar(async()=>{data=b.dataset.enDia;document.querySelector('#en-data').value=data;renderSemana();await carregarDia();}));
  }
  async function carregarDia(novaPagina=0){
    const e=estado(),g=++geracao;periodo=null;pagina=novaPagina;
    document.querySelector('#en-cabecalho-dia').innerHTML=`<div class="planejamento-barra"><div><h2 id="en-dia-titulo">${esc(nomeDia(data))}, ${dia(data)}</h2><p class="suave">Pacientes e horários do dia</p></div><button id="en-solicitar" class="en-solicitar" disabled>${icone}Solicitar à recepção</button></div>`;
    document.querySelector('#en-solicitar').onclick=()=>executar(solicitar);
    document.querySelector('#planejamento-periodo').innerHTML='<p role="status">Consultando os agendamentos…</p>';
    document.querySelector('#en-pedidos').innerHTML='<p role="status">Consultando avisos…</p>';
    document.querySelector('#en-total-pedidos').textContent='';
    try{
      const r=await api(base+'/periodo',{inicio:data+'T00:00:00',fim:somar(data,1)+'T00:00:00',pagina});
      if(!vigente(g,e))return;periodo=r;renderDia();
    }catch(err){if(!vigente(g,e))return;document.querySelector('#planejamento-periodo').innerHTML='<p class="erro" role="alert">Agenda indisponível. Atualize para tentar novamente.</p>';}
    if(vigente(g,e))await atualizarPedidos();
  }
  function renderDia(){
    const r=periodo;
    document.querySelector('#en-solicitar').disabled=data<r.atualizadoEm.slice(0,10);
    document.querySelector('#planejamento-periodo').innerHTML=`<div class="en-dia-resumo"><strong>${contar(r.total,'agendado','agendados')}</strong><span>${r.bsv} BSV · ${r.bsvAcupuntura} BSV + acupuntura · ${contar(r.outrasModalidades,'outra modalidade','outras modalidades')}</span><small>Atualizado às ${hora(r.atualizadoEm)}</small></div>
      ${r.bloqueios.length?`<div class="planejamento-alerta"><strong>Bloqueios neste dia</strong><ul>${r.bloqueios.map(b=>`<li>${hora(b.inicio)}–${hora(b.fim)} · ${esc(b.recurso)}</li>`).join('')}</ul></div>`:''}
      ${r.horarios.length?`<ol class="en-agenda-pacientes">${r.horarios.map(h=>`<li><div class="en-agenda-hora"><strong>${hora(h.inicio)}</strong><span>até ${hora(h.fim)}</span></div><div class="en-agenda-paciente"><h3>${esc(h.paciente)}</h3><p>${esc(h.medico)} · ${esc(h.sala)}</p></div><div class="en-agenda-modalidade"><span>${esc(h.modalidade)}</span><small>${esc(h.situacao)}</small></div></li>`).join('')}</ol>`:'<div class="en-agenda-vazia"><h3>Nenhum atendimento agendado</h3><p>Se houver disponibilidade da equipe, use Solicitar à recepção.</p></div>'}
      ${pagina>0||r.mais?`<div class="acoes en-paginacao"><button class="secundario" id="en-pag-anterior" ${pagina===0?'disabled':''}>Anteriores</button><span>Página ${pagina+1}</span><button class="secundario" id="en-pag-proxima" ${r.mais?'':'disabled'}>Próximos</button></div>`:''}`;
    document.querySelector('#en-pag-anterior')?.addEventListener('click',()=>executar(()=>carregarDia(pagina-1)));
    document.querySelector('#en-pag-proxima')?.addEventListener('click',()=>executar(()=>carregarDia(pagina+1)));
  }
  async function solicitar(){
    if(!periodo)return;
    const e=estado(),g=geracao,d=data;
    const inicio=d===periodo.atualizadoEm.slice(0,10)?`${Math.min(23,Number(hora(periodo.atualizadoEm).slice(0,2))+1).toString().padStart(2,'0')}:00`:'08:00';
    const fim=inicio<'18:00'?'18:00':'23:59';
    dialogo('Solicitar à recepção',`<p class="en-pedido-data">${esc(nomeDia(d))}, <strong>${dia(d)}</strong></p><p>Quantos atendimentos adicionais você considera possíveis?</p>
      <form id="en-pedido"><div class="grade"><label class="campo"><span>Atendimentos adicionais</span><input name="quantidade" type="number" min="1" max="30" value="4" required></label><label class="campo"><span>Modalidade</span><select name="modalidade"><option value="3">BSV</option><option value="2">BSV + acupuntura</option></select></label><label class="campo"><span>Das</span><input name="inicio" type="time" value="${inicio}" required></label><label class="campo"><span>Até</span><input name="fim" type="time" value="${fim}" required></label></div>
      <label class="campo"><span>Observação para a recepção (opcional)</span><textarea name="observacao" rows="2" maxlength="1000" placeholder="Ex.: distribuir ao longo da manhã."></textarea></label>
      <div id="en-contexto-pedido" class="en-contexto-pedido" aria-live="polite"></div><button id="en-conferir-periodo" type="button" class="secundario" hidden>Conferir período</button></form><p class="suave en-pedido-nota">A recepção receberá um aviso e fará a marcação. Válido até o início do período.</p>`,
      '<button class="secundario" data-fechar>Cancelar</button><button id="en-enviar" form="en-pedido" type="submit" disabled>Enviar solicitação</button>');
    const form=document.querySelector('#en-pedido'),dlg=document.querySelector('#dialogo'),botao=document.querySelector('#en-enviar'),conferir=document.querySelector('#en-conferir-periodo');
    let referencia=null,consulta=0,gravando=false;
    const ativo=()=>vigente(g,e)&&dlg.open&&form.isConnected;
    async function consultar(){
      const c=++consulta;referencia=null;botao.disabled=true;conferir.disabled=true;
      const i=form.elements.inicio.value,f=form.elements.fim.value,alvo=form.querySelector('#en-contexto-pedido');
      if(!i||!f||i>=f){alvo.textContent='Informe um período com início antes do fim.';conferir.hidden=false;conferir.disabled=false;return;}
      alvo.textContent='Conferindo os horários do período…';
      try{
        const r=await api(base+'/periodo',{inicio:`${d}T${i}:00`,fim:`${d}T${f}:00`});
        if(!ativo()||c!==consulta)return;
        if(r.inicio<=r.atualizadoEm){alvo.textContent='Escolha um período que ainda não começou.';return;}
        referencia=r;alvo.textContent=`${contar(r.total,'já agendado','já agendados')} nesse período${r.bloqueios.length?' · há bloqueios de agenda':''}. A quantidade solicitada é adicional.`;botao.disabled=false;conferir.hidden=true;
      }catch(err){if(ativo()&&c===consulta){alvo.textContent='Não foi possível conferir a agenda. Tente novamente.';conferir.hidden=false;}}
      finally{if(ativo()&&c===consulta)conferir.disabled=false;}
    }
    for(const campo of [form.elements.inicio,form.elements.fim]){
      campo.oninput=()=>{consulta++;referencia=null;botao.disabled=true;};
      campo.onchange=()=>{if(!gravando)void consultar();};
    }
    conferir.onclick=()=>{if(!gravando)void consultar();};
    form.onsubmit=ev=>{ev.preventDefault();executar(async()=>{
      if(!referencia||!ativo()||gravando)return;
      const valores=Object.fromEntries(new FormData(form));
      const p=recibo('pedido-enfermagem',{inicio:referencia.inicio,fim:referencia.fim,validade:referencia.inicio,
        modalidade:Number(valores.modalidade),quantidade:Number(valores.quantidade),observacao:valores.observacao,agendaReferencia:referencia.referencia});
      gravando=true;botao.disabled=true;for(const campo of form.elements)campo.disabled=true;
      try{
        await api(base+'/pedidos',p);
        if(!vigente(g,e))return;
        if(ativo())dlg.close();toast('Solicitação enviada à recepção.',true);await atualizarPedidos();
      }catch(err){if(ativo()){conferir.hidden=false;throw err;}}
      finally{gravando=false;if(ativo()){for(const campo of form.elements)campo.disabled=false;botao.disabled=!referencia;}}
    });};
    await consultar();if(ativo())form.elements.quantidade.focus();
  }
  async function atualizarPedidos(){
    const e=estado(),g=geracao,d=data;
    try{
      const r=await api(base+'/pedidos?dia='+encodeURIComponent(d));if(!vigente(g,e)||d!==data)return;
      const destino=document.querySelector('#en-pedidos');if(!destino)return;
      document.querySelector('#en-total-pedidos').textContent=r.length?`(${r.length})`:'';
      destino.innerHTML=r.length?`<ul class="planejamento-avisos">${r.map(p=>`<li><div><span class="selo">${esc(rotulo(p.situacao))}</span><h3>${hora(p.inicio)}–${hora(p.fim)} · até ${p.quantidade} ${esc(p.modalidade)}</h3><p class="texto">${esc(p.observacao)}</p><p class="suave">${esc(p.autora)}${p.vistaEm?` · Visto por ${esc(p.vistaPor)} em ${dia(p.vistaEm)} às ${hora(p.vistaEm)}`:''}</p></div><button class="secundario" data-en-detalhe="${p.id}">Ver aviso</button></li>`).join('')}</ul>`:'<p class="suave en-sem-pedidos">Nenhuma solicitação enviada para este dia.</p>';
      destino.querySelectorAll('[data-en-detalhe]').forEach(b=>b.onclick=()=>executar(()=>detalhe(Number(b.dataset.enDetalhe))));
    }catch(err){if(vigente(g,e)){document.querySelector('#en-pedidos').textContent='Avisos indisponíveis. Use Atualizar agenda e avisos.';document.querySelector('#en-total-pedidos').textContent='';}}
  }
  async function detalhe(id){
    const e=estado(),g=geracao;
    const d=await api(base+'/pedidos/'+id);if(!vigente(g,e))return;const p=d.pedido;
    dialogo('Pedido à recepção',`<p><strong>${dia(p.inicio)} · ${hora(p.inicio)}–${hora(p.fim)}</strong></p><p>Até ${contar(p.quantidade,'atendimento adicional','atendimentos adicionais')} · ${esc(p.modalidade)}</p><p>${esc(rotulo(p.situacao))}</p><p class="texto">${esc(p.observacao)}</p>
      ${d.agendaAlterada?'<p class="planejamento-alerta">A agenda mudou desde o envio. A recepção precisa conferir o período atual.</p>':''}
      <h3>Histórico do aviso</h3><ol>${d.historico.map(h=>`<li>${dia(h.em)} ${hora(h.em)} · ${esc(h.autor)} · ${esc(h.acao)}${h.observacao?`<p class="texto">${esc(h.observacao)}</p>`:''}</li>`).join('')}</ol>`,
      `${p.podeRetirar?'<button id="en-retirar" class="secundario">Retirar pedido</button>':''}<button data-fechar>Fechar</button>`);
    const botao=document.querySelector('#en-retirar');
    botao?.addEventListener('click',()=>executar(async()=>{
      await api(base+`/pedidos/${id}/retirar`,recibo('retirar-enfermagem-'+id,{versao:p.versao,acao:'retirar'}));
      if(!vigente(g,e))return;if(botao.isConnected)document.querySelector('#dialogo').close();toast('Pedido retirado.',true);await atualizarPedidos();
    }));
  }
  setInterval(()=>{
    if(estado().pagina!=='planejamento-enfermagem'||document.hidden||estado().ocupado||document.querySelector('#dialogo').open||document.querySelector('#en-pedidos')?.contains(document.activeElement))return;
    void atualizarPedidos();
  },60000);
  return {abrir,invalidar};
}
