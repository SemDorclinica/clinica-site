// Evolução e complementos são gravados juntos na sessão original.
// Modelos guardam somente texto reutilizável, nunca dados do paciente.
export async function abrirObservacoesEnfermagem({paciente,nome,registros,sessaoEscolhida,hoje,campo,area,val,fluxo,api,esc,montar,executar,recibo,limparRecibo,toast,ficha,estado,sairDaTela,confirmar}){
  let modelos=[],selecionado=null,editando=null,sequencia=0,careDirty=false,modelDirty=false,fase='Chegada',apiPronta=false,apiErro='';
  const normalizar=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const agora=()=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
  const erro=t=>{document.querySelector('#erro').textContent=t||'';};
  function sincronizar(){estado().alterado=careDirty||modelDirty;document.querySelector('#situacao-gravacao').textContent=careDirty?'Alterações ainda não salvas nesta sessão.':modelDirty?'Modelo com alterações ainda não salvas.':'Sem alterações salvas nesta sessão.';}
  montar(`<button type="button" class="discreto voltar" id="en-voltar">← Voltar à ficha</button>
    <header class="paciente-cabecalho"><span class="selo">Evolução de enfermagem</span><h1>${esc(nome)}</h1><p class="suave">Registre a chegada agora e o estado após a aplicação mais tarde, na mesma sessão.</p></header>
    <section class="folha editor enfermagem-editor"><div class="abas" role="tablist" aria-label="Evolução e modelos de enfermagem">
      <button type="button" class="aba" role="tab" id="en-aba-evolucao" aria-controls="en-painel-evolucao" aria-selected="true">Evolução</button>
      <button type="button" class="aba" role="tab" id="en-aba-modelos" aria-controls="en-painel-modelos" aria-selected="false" tabindex="-1">Modelos de enfermagem</button></div>
      <section class="painel" role="tabpanel" id="en-painel-evolucao" aria-labelledby="en-aba-evolucao">
        <p class="suave en-intro">Preencha somente o que foi observado. Os modelos preenchem apenas o texto da evolução.</p>
        <form id="en-form"><h2>Momento do atendimento</h2><div class="en-contexto">${campo('en-data','Data da observação',sessaoEscolhida?.dataHora.slice(0,10)||hoje(),'date','required')}${fluxo.sessao()}</div>
          <div class="en-fases" role="group" aria-label="Momento da evolução"><button type="button" class="secundario" id="en-fase-chegada" aria-pressed="true">1 · Chegada</button><button type="button" class="secundario" id="en-fase-fim" aria-pressed="false">2 · Após aplicação</button></div><p id="en-fase-status" class="suave" role="status">Registre os sinais vitais e a evolução na chegada.</p>
          <h2>Sinais vitais e horário</h2><div class="en-vitais">${campo('en-pa','PA (mmHg)','','text','inputmode="numeric" placeholder="120/80"')}${campo('en-frequenciaCardiaca','FC (bpm)','','number','min="0" max="300"')}${campo('en-frequenciaRespiratoria','FR (irpm)','','number','min="0" max="100"')}${campo('en-saturacaoOxigenio','SpO₂ (%)','','number','min="0" max="100"')}${campo('en-hora','Hora do fato',agora(),'time','required')}</div>
          <div class="en-secao"><h2>Evolução de enfermagem</h2><div class="en-busca-modelo"><label for="en-busca">Buscar modelo</label><div class="linha"><input id="en-busca" type="search" role="combobox" aria-autocomplete="list" aria-controls="en-sugestoes" aria-expanded="false" autocomplete="off" placeholder="Digite parte do nome do modelo"><button type="button" class="secundario" id="en-aplicar" disabled>Aplicar modelo</button></div><div id="en-sugestoes" class="en-lista-modelos" role="listbox" aria-label="Modelos encontrados" hidden></div><p id="en-modelo-escolhido" class="suave" role="status"></p></div>
            ${area('en-texto','Texto da evolução','',4000)}</div>
          <div class="en-secao"><h2>Complementos</h2><button type="button" class="secundario" id="en-adicionar-intercorrencia">Adicionar intercorrência</button><p class="suave">A intercorrência terá horário e descrição próprios.</p><div id="en-intercorrencias"></div>
            <fieldset class="en-alergias"><legend>Paciente relata alergias?</legend><label><input type="radio" name="en-alergia-resposta" value="sim"> Sim</label><label><input type="radio" name="en-alergia-resposta" value="nao"> Não</label></fieldset>
            ${campo('en-alergia','Se sim, descreva o agente observado','','text','maxlength="300" disabled placeholder="Ex.: dipirona"')}
            <button type="button" class="secundario" id="en-adicionar-observacao">Adicionar observação</button><p class="suave">Outra observação, com seu próprio horário, na mesma sessão.</p><div id="en-observacoes"></div></div>
        </form></section>
      <section class="painel" role="tabpanel" id="en-painel-modelos" aria-labelledby="en-aba-modelos" hidden>
        <div class="linha en-modelos-titulo"><h2>Modelos salvos</h2><button type="button" id="en-novo-modelo">Novo modelo</button></div>
        ${campo('en-filtrar-modelos','Buscar por nome','','search','placeholder="Digite parte do nome do modelo"')}
        <div id="en-modelos-lista" class="en-lista-modelos" aria-live="polite"></div>
        <form id="en-modelo-form" hidden><h2 id="en-modelo-titulo">Novo modelo</h2><p class="suave">A edição do modelo não altera evoluções já registradas.</p>
          ${campo('en-modelo-nome','Nome do modelo','','text','maxlength="100" required')}${area('en-modelo-texto','Texto da evolução','',4000)}
          <p class="suave">Sinais vitais, alergias e horários são preenchidos em cada atendimento.</p><div class="acoes en-modelo-acoes"><button type="button" class="secundario" id="en-cancelar-modelo">Cancelar</button><button type="submit" id="en-salvar-modelo">Salvar modelo</button></div></form>
      </section><p id="erro" class="erro" role="alert"></p>
      <footer class="rodape-editor"><small id="situacao-gravacao">Sem alterações salvas nesta sessão.</small><div class="acoes"><button type="submit" form="en-form" id="en-salvar">Salvar chegada</button></div></footer>
    </section>`);
  const evolucao=document.querySelector('#en-aba-evolucao'),modelosTab=document.querySelector('#en-aba-modelos');
  function aba(m){evolucao.setAttribute('aria-selected',String(!m));modelosTab.setAttribute('aria-selected',String(m));evolucao.tabIndex=m?-1:0;modelosTab.tabIndex=m?0:-1;document.querySelector('#en-painel-evolucao').hidden=m;document.querySelector('#en-painel-modelos').hidden=!m;document.querySelector('#en-salvar').hidden=m;erro(apiErro);}
  evolucao.onclick=()=>aba(false);modelosTab.onclick=()=>aba(true);
  for(const tab of [evolucao,modelosTab])tab.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const alvo=tab===evolucao?modelosTab:evolucao;aba(alvo===modelosTab);alvo.focus();};
  document.querySelector('#en-voltar').onclick=()=>sairDaTela(()=>ficha(paciente,0,'enfermagem'));
  const salvo=etapa=>{
    const registro=registros.find(r=>r.agendamentoId===Number(val('en-sessao'))&&r.faseAtendimento===etapa&&!r.canceladaEm);
    if(registro)return registro;
    const opcao=document.querySelector('#en-sessao')?.selectedOptions[0],hora=etapa==='Chegada'?opcao?.dataset.enChegada:opcao?.dataset.enFim;
    return hora?{hora}:null;
  };
  function limparEtapa(){
    for(const id of ['en-pa','en-frequenciaCardiaca','en-frequenciaRespiratoria','en-saturacaoOxigenio','en-texto','en-alergia','en-busca'])document.querySelector('#'+id).value='';
    document.querySelector('#en-hora').value=agora();document.querySelectorAll('[name="en-alergia-resposta"]').forEach(r=>r.checked=false);
    document.querySelector('#en-alergia').disabled=true;document.querySelector('#en-intercorrencias').replaceChildren();document.querySelector('#en-observacoes').replaceChildren();
    document.querySelector('#en-modelo-escolhido').textContent='';document.querySelector('#en-sugestoes').hidden=true;document.querySelector('#en-busca').setAttribute('aria-expanded','false');document.querySelector('#en-aplicar').disabled=true;selecionado=null;careDirty=false;sincronizar();
  }
  function definirFase(nova){
    if(nova!==fase&&careDirty){confirmar('Trocar momento?','O texto e os sinais ainda não salvos deste momento serão descartados.',()=>{careDirty=false;definirFase(nova);},'Descartar e trocar');return;}
    if(nova!==fase)limparEtapa();
    fase=nova;document.querySelector('#en-fase-chegada').setAttribute('aria-pressed',String(fase==='Chegada'));
    document.querySelector('#en-fase-fim').setAttribute('aria-pressed',String(fase==='AposAplicacao'));
    const existente=salvo(fase),bloqueado=!!existente;
    document.querySelector('#en-fase-status').textContent=existente
      ?`Registro de ${fase==='Chegada'?'chegada':'após aplicação'} salvo às ${String(existente.hora).slice(0,5)} nesta sessão. Para corrigir, use Retificar na ficha.`
      :`Registre os sinais vitais e a evolução ${fase==='Chegada'?'na chegada':'após a aplicação'}.`;
    for(const el of document.querySelectorAll('#en-form input,#en-form textarea,#en-form button'))if(!['en-data','en-sessao','en-fase-chegada','en-fase-fim'].includes(el.id))el.disabled=bloqueado;
    if(!bloqueado)document.querySelector('#en-alergia').disabled=!document.querySelector('[name="en-alergia-resposta"][value="sim"]').checked;
    document.querySelector('#en-aplicar').disabled=bloqueado||!selecionado;
    document.querySelector('#en-salvar').disabled=bloqueado||!apiPronta;document.querySelector('#en-salvar').textContent=fase==='Chegada'?'Salvar chegada':'Salvar após aplicação';erro(apiErro);
  }
  document.querySelector('#en-fase-chegada').onclick=()=>definirFase('Chegada');
  document.querySelector('#en-fase-fim').onclick=()=>definirFase('AposAplicacao');
  document.querySelector('#en-sessao').addEventListener('change',()=>{if(!careDirty)definirFase(salvo('Chegada')&&!salvo('AposAplicacao')?'AposAplicacao':'Chegada');});
  document.querySelector('#en-form').oninput=e=>{if(['en-data','en-sessao'].includes(e.target.id))return;careDirty=true;sincronizar();erro(apiErro);};
  document.querySelectorAll('[name="en-alergia-resposta"]').forEach(r=>r.onchange=()=>{const agente=document.querySelector('#en-alergia');agente.disabled=!document.querySelector('[name="en-alergia-resposta"][value="sim"]').checked;if(agente.disabled)agente.value='';else agente.focus();careDirty=true;sincronizar();});
  function complemento(tipo){
    const lista=document.querySelector(tipo==='intercorrencia'?'#en-intercorrencias':'#en-observacoes');
    if(document.querySelectorAll('[data-en-complemento]').length>=19){erro('Limite de 20 registros por evolução.');return;}
    const id=++sequencia,bloco=document.createElement('fieldset');bloco.className='en-complemento';bloco.dataset.enComplemento=tipo;
    bloco.innerHTML=`<legend>${tipo==='intercorrencia'?'Intercorrência':'Observação'} ${lista.children.length+1}</legend><div class="en-contexto">${campo('en-extra-hora-'+id,'Hora do fato',agora(),'time','required')}</div>${area('en-extra-texto-'+id,'Descrição','',4000)}<button type="button" class="discreto" data-en-remover>Remover</button>`;
    lista.append(bloco);bloco.querySelector('[data-en-remover]').onclick=()=>{bloco.remove();[...lista.children].forEach((b,i)=>b.querySelector('legend').textContent=`${tipo==='intercorrencia'?'Intercorrência':'Observação'} ${i+1}`);careDirty=true;sincronizar();};
    careDirty=true;sincronizar();bloco.querySelector('textarea').focus();
  }
  document.querySelector('#en-adicionar-intercorrencia').onclick=()=>complemento('intercorrencia');
  document.querySelector('#en-adicionar-observacao').onclick=()=>complemento('observacao');
  function busca(){
    const termo=normalizar(val('en-busca')),lista=document.querySelector('#en-sugestoes');
    lista.replaceChildren();
    for(const m of modelos.filter(x=>normalizar(x.nome).includes(termo)).slice(0,12)){
      const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.textContent=m.nome;b.onclick=()=>{selecionado=m;document.querySelector('#en-busca').value=m.nome;document.querySelector('#en-modelo-escolhido').textContent='Modelo selecionado: '+m.nome;document.querySelector('#en-aplicar').disabled=false;lista.hidden=true;document.querySelector('#en-busca').setAttribute('aria-expanded','false');};lista.append(b);
    }
    if(!lista.children.length){const p=document.createElement('p');p.className='suave';p.textContent='Nenhum modelo encontrado.';lista.append(p);}
    lista.hidden=!termo;document.querySelector('#en-busca').setAttribute('aria-expanded',String(!!termo));
  }
  document.querySelector('#en-busca').oninput=()=>{selecionado=null;document.querySelector('#en-aplicar').disabled=true;document.querySelector('#en-modelo-escolhido').textContent='';busca();};
  document.querySelector('#en-busca').onkeydown=e=>{if(e.key==='Escape'){document.querySelector('#en-sugestoes').hidden=true;document.querySelector('#en-busca').setAttribute('aria-expanded','false');}if(e.key==='ArrowDown'){e.preventDefault();document.querySelector('#en-sugestoes [role="option"]')?.focus();}};
  document.querySelector('#en-aplicar').onclick=()=>{if(!selecionado)return;const texto=document.querySelector('#en-texto');const aplicar=()=>{texto.value=selecionado.texto;careDirty=true;sincronizar();texto.focus();};if(texto.value.trim())confirmar('Aplicar modelo?','O texto atual da evolução será substituído pelo modelo. Confira antes de salvar.',aplicar,'Substituir texto');else aplicar();};
  function renderModelos(){
    const lista=document.querySelector('#en-modelos-lista');lista.replaceChildren();
    for(const m of modelos.filter(x=>normalizar(x.nome).includes(normalizar(val('en-filtrar-modelos'))))){
      const linha=document.createElement('div'),titulo=document.createElement('strong'),botao=document.createElement('button');
      linha.className='en-modelo-linha';titulo.textContent=m.nome;botao.type='button';botao.className='secundario';botao.textContent='Editar';botao.onclick=()=>formModelo(m);linha.append(titulo,botao);lista.append(linha);
    }
    if(!lista.children.length){const p=document.createElement('p');p.className='suave';p.textContent='Nenhum modelo encontrado.';lista.append(p);}
  }
  function formModelo(m){if(modelDirty){confirmar('Trocar modelo?','A edição ainda não salva será descartada.',()=>{modelDirty=false;formModelo(m);},'Descartar edição');return;}editando=m||null;document.querySelector('#en-modelo-form').hidden=false;document.querySelector('#en-modelo-titulo').textContent=m?'Editar modelo':'Novo modelo';document.querySelector('#en-modelo-nome').value=m?.nome||'';document.querySelector('#en-modelo-texto').value=m?.texto||'';document.querySelector('#en-salvar-modelo').textContent=m?'Salvar alterações':'Salvar modelo';modelDirty=false;sincronizar();document.querySelector('#en-modelo-nome').focus();}
  document.querySelector('#en-filtrar-modelos').oninput=renderModelos;
  document.querySelector('#en-novo-modelo').onclick=()=>formModelo(null);
  document.querySelector('#en-cancelar-modelo').onclick=()=>{const cancelar=()=>{document.querySelector('#en-modelo-form').hidden=true;modelDirty=false;sincronizar();};if(modelDirty)confirmar('Descartar edição?','As alterações neste modelo ainda não foram salvas.',cancelar,'Descartar edição');else cancelar();};
  document.querySelector('#en-modelo-form').oninput=()=>{modelDirty=true;sincronizar();erro(apiErro);};
  document.querySelector('#en-modelo-form').onsubmit=e=>{e.preventDefault();executar(async()=>{
    const nome=val('en-modelo-nome').trim(),texto=val('en-modelo-texto').trim();if(!nome||!texto)throw new Error('Informe o nome e o texto do modelo.');
    const body={id:editando?.id||0,versao:editando?.versao||null,nome,texto},chave='modelo-enfermagem-'+(editando?.id||'novo');
    await api('/posto/modelos-enfermagem',recibo(chave,body));limparRecibo(chave);modelos=await api('/posto/modelos-enfermagem');
    document.querySelector('#en-modelo-form').hidden=true;modelDirty=false;sincronizar();renderModelos();toast('Modelo de enfermagem salvo.');
  });};
  document.querySelector('#en-form').onsubmit=e=>{e.preventDefault();executar(async()=>{
    if(!apiPronta)throw new Error('Aguarde a atualização da API do sistema antes de salvar.');
    const pa=val('en-pa').trim();if(pa&&!/^\d{2,3}\s*\/\s*\d{2,3}$/.test(pa))throw new Error('Informe a PA no formato 120/80.');
    const alergia=document.querySelector('[name="en-alergia-resposta"]:checked')?.value;
    if(!alergia)throw new Error('Informe Sim ou Não se o paciente relata alergias.');
    if(alergia==='sim'&&!val('en-alergia').trim())throw new Error('Descreva o agente da alergia observada.');
    if(!val('en-texto').trim())throw new Error('Descreva a evolução de enfermagem.');
    if(!val('en-hora'))throw new Error('Informe a hora do fato.');
    if(salvo(fase))throw new Error('Este momento já foi salvo na sessão. Confira o prontuário antes de continuar.');
    const numero=k=>val('en-'+k)===''?null:Number(val('en-'+k));
    const [pressaoSistolica,pressaoDiastolica]=pa?pa.split('/').map(Number):[null,null];
    const sinais={pressaoSistolica,pressaoDiastolica,frequenciaCardiaca:numero('frequenciaCardiaca'),frequenciaRespiratoria:numero('frequenciaRespiratoria'),temperatura:null,saturacaoOxigenio:numero('saturacaoOxigenio'),dor:null};
    const observacoes=[{hora:val('en-hora')+':00',texto:val('en-texto').trim(),intercorrencia:false,sinais,alergiaObservada:alergia==='sim'?val('en-alergia').trim():null,negaAlergia:alergia==='nao',faseAtendimento:fase}];
    for(const bloco of document.querySelectorAll('[data-en-complemento]')){const h=bloco.querySelector('[type="time"]').value,t=bloco.querySelector('textarea').value.trim();if(!h||!t)throw new Error('Preencha horário e descrição de cada complemento.');observacoes.push({hora:h+':00',texto:t,intercorrencia:bloco.dataset.enComplemento==='intercorrencia',sinais:null,alergiaObservada:null,negaAlergia:false});}
    const body={data:val('en-data'),agendamentoId:fluxo.vinculo(),observacoes},chave='observacoes-enfermagem-'+paciente+'-'+fase;
    await api(`/posto/pacientes/${paciente}/enfermagem/observacoes`,recibo(chave,body));limparRecibo(chave);careDirty=false;modelDirty=false;sincronizar();
    await ficha(paciente,0,'enfermagem');toast('Evolução vinculada à sessão no prontuário do sistema Clínica.');
  });};
  await fluxo.carregarSessoes(paciente,'en-data');
  if(sessaoEscolhida)document.querySelector('#en-sessao').value=String(sessaoEscolhida.id);
  definirFase(salvo('Chegada')&&!salvo('AposAplicacao')?'AposAplicacao':'Chegada');
  try{modelos=await api('/posto/modelos-enfermagem');apiPronta=true;renderModelos();definirFase(fase);}catch(e){apiErro='Não foi possível confirmar a API de enfermagem. A evolução não será enviada até restabelecer a conexão: '+e.message;erro(apiErro);}
}
