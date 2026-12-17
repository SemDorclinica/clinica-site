// Evolução e complementos são gravados juntos na sessão original.
// Modelos guardam somente texto reutilizável, nunca dados do paciente.
import {mostrarErroDeCampo,limparErroDeCampo} from './erro-de-campo.js';
// Faixas aceitas pela API (a mesma regra do domínio): fora delas o valor é implausível e não é gravado.
const FAIXAS_VITAIS=[['pressaoSistolica','PA sistólica','mmHg',40,300],['pressaoDiastolica','PA diastólica','mmHg',20,200],['frequenciaCardiaca','FC','bpm',20,300],['frequenciaRespiratoria','FR','irpm',4,80],['saturacaoOxigenio','SpO₂','%',50,100],['temperatura','Temperatura','°C',30,45],['dor','Dor','',0,10]];
export async function abrirObservacoesEnfermagem({paciente,nome,registros,sessaoEscolhida,hoje,campo,area,val,fluxo,api,esc,montar,executar,recibo,limparRecibo,toast,ficha,estado,sairDaTela,confirmar,voltarAgendaEnfermagem}){
  let modelos=[],selecionado=null,sequencia=0,careDirty=false,fase='Chegada',sessaoEmEdicao=null,apiPronta=false,apiErro='';
  const normalizar=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const agora=()=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
  const erro=t=>{document.querySelector('#erro').textContent=t||'';};
  function sincronizar(){estado().alterado=careDirty;document.querySelector('#situacao-gravacao').textContent=careDirty?'Alterações ainda não salvas nesta sessão.':'Sem alterações salvas nesta sessão.';}
  montar(`<button type="button" class="discreto voltar" id="en-voltar">← Voltar à agenda</button>
    <header class="paciente-cabecalho"><span class="selo">Evolução de enfermagem</span><h1>${esc(nome)}</h1><p class="suave">Registre a chegada agora e o estado após a aplicação mais tarde, na mesma sessão.</p></header>
    <section class="folha editor enfermagem-editor">
      <div class="abas en-secoes" role="tablist" aria-label="Conteúdo da sessão">
        <button type="button" id="en-aba-evolucao" class="aba" role="tab" aria-selected="true" aria-controls="en-painel-evolucao">Evolução</button>
        <button type="button" id="en-colher-termos" class="aba" role="tab" aria-selected="false" aria-controls="en-painel-termos" tabindex="-1">Termos de consentimento</button>
      </div>
      <section id="en-painel-termos" class="termos-na-evolucao" role="tabpanel" aria-labelledby="en-colher-termos" hidden></section>
      <section class="painel" id="en-painel-evolucao" role="tabpanel" aria-labelledby="en-aba-evolucao">
        <p class="suave en-intro">Preencha somente o que foi observado. Os modelos preenchem apenas o texto da evolução.</p>
        <form id="en-form" novalidate><h2>Momento do atendimento</h2><div class="en-contexto">${campo('en-data','Data da observação',sessaoEscolhida?.dataHora.slice(0,10)||hoje(),'date','required')}${fluxo.sessao()}</div>
          <div class="en-fases" role="group" aria-label="Momento da evolução"><button type="button" class="secundario" id="en-fase-chegada" aria-pressed="true">1 · Chegada</button><button type="button" class="secundario" id="en-fase-fim" aria-pressed="false">2 · Após aplicação</button></div><p id="en-fase-status" class="suave" role="status">Registre os sinais vitais e a evolução na chegada.</p>
          <h2>Sinais vitais e horário</h2><div class="en-vitais">${campo('en-pressaoSistolica','PA sistólica (mmHg)','','number','inputmode="numeric" min="40" max="300" placeholder="110"')}${campo('en-pressaoDiastolica','PA diastólica (mmHg)','','number','inputmode="numeric" min="20" max="200" placeholder="70"')}${campo('en-frequenciaCardiaca','FC (bpm)','','number','min="20" max="300"')}${campo('en-frequenciaRespiratoria','FR (irpm)','','number','min="4" max="80"')}${campo('en-saturacaoOxigenio','SpO₂ (%)','','number','min="50" max="100"')}${campo('en-temperatura','Temperatura (°C)','','number','inputmode="decimal" min="30" max="45" step="0.1" placeholder="36,5"')}${campo('en-dor','Dor (EVA 0 a 10)','','number','inputmode="numeric" min="0" max="10" step="1"')}${campo('en-hora','Hora do fato',agora(),'time','required')}</div>
          <div class="en-secao"><h2>Evolução de enfermagem</h2><button type="button" class="discreto" id="en-gerenciar-modelos">Gerenciar modelos de evolução</button><div class="en-busca-modelo"><label for="en-busca">Buscar modelo</label><div class="linha"><input id="en-busca" type="search" role="combobox" aria-autocomplete="list" aria-controls="en-sugestoes" aria-expanded="false" autocomplete="off" placeholder="Digite parte do nome do modelo"><button type="button" class="secundario" id="en-aplicar" disabled>Aplicar modelo</button></div><div id="en-sugestoes" class="en-lista-modelos" role="listbox" aria-label="Modelos encontrados" hidden></div><p id="en-modelo-escolhido" class="suave" role="status"></p></div>
            <button type="button" class="secundario" id="en-copiar-chegada" hidden>Copiar evolução da chegada</button><p id="en-copiar-ajuda" class="suave" hidden>Copie o texto da chegada e ajuste o que mudou. Confira os sinais vitais e o horário deste momento.</p>
            ${area('en-texto','Texto da evolução','',4000)}</div>
          <div class="en-secao"><h2>Complementos</h2><button type="button" class="secundario" id="en-adicionar-intercorrencia">Adicionar intercorrência</button><p class="suave">A intercorrência terá horário e descrição próprios.</p><div id="en-intercorrencias"></div>
            <fieldset class="en-alergias"><legend>Paciente relata alergias?</legend><label><input type="radio" name="en-alergia-resposta" value="sim"> Sim</label><label><input type="radio" name="en-alergia-resposta" value="nao"> Não</label></fieldset>
            ${campo('en-alergia','Se sim, descreva o agente observado','','text','maxlength="300" disabled placeholder="Ex.: dipirona"')}<p id="en-alergia-origem" class="suave" hidden>Alergia trazida da chegada. Confira e ajuste se necessário.</p>
            <button type="button" class="secundario" id="en-adicionar-observacao">Adicionar observação</button><p class="suave">Outra observação, com seu próprio horário, na mesma sessão.</p><div id="en-observacoes"></div></div>
        </form></section><p id="erro" class="erro" role="alert"></p>
      <footer class="rodape-editor"><small id="situacao-gravacao">Sem alterações salvas nesta sessão.</small><div class="acoes"><button type="submit" form="en-form" id="en-salvar" disabled>Salvar chegada</button></div></footer>
    </section>`);
  const painelTermos=document.querySelector('#en-painel-termos');
  function mostrarTermos(abrir){
    document.querySelector('#en-painel-evolucao').hidden=abrir;painelTermos.hidden=!abrir;
    document.querySelector('.enfermagem-editor>.rodape-editor').hidden=abrir;
    for(const [id,ativo] of [['en-aba-evolucao',!abrir],['en-colher-termos',abrir]]){const b=document.querySelector('#'+id);b.setAttribute('aria-selected',String(ativo));b.tabIndex=ativo?0:-1;}
  }
  document.querySelector('#en-aba-evolucao').onclick=()=>mostrarTermos(false);
  document.querySelector('#en-colher-termos').onclick=()=>executar(async()=>{
    const sessaoId=Number(val('en-sessao'));if(!sessaoId)throw new Error('Selecione a sessão BSV antes de colher os termos.');
    if(painelTermos.dataset.sessao!==String(sessaoId)){
      if(painelTermos.dataset.coletaAtiva==='true')throw new Error('Conclua a coleta aberta antes de trocar a sessão.');
      painelTermos.dataset.sessao=String(sessaoId);
      painelTermos.innerHTML=`<iframe title="Termos do paciente nesta evolução" src="/profissional/coleta.html?paciente=${paciente}&sessao=${sessaoId}"></iframe>`;
    }
    mostrarTermos(true);
    const frame=painelTermos.querySelector('iframe');const ajustar=()=>{if(!painelTermos.hidden&&frame.contentDocument?.body)frame.style.height=Math.max(480,frame.contentDocument.body.scrollHeight)+24+'px';};frame.onload=ajustar;requestAnimationFrame(ajustar);
  });
  document.querySelectorAll('.en-secoes [role=tab]').forEach((b,i)=>b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const id=e.key==='Home'?'en-aba-evolucao':e.key==='End'?'en-colher-termos':i===0?'en-colher-termos':'en-aba-evolucao';document.querySelector('#'+id).click();document.querySelector('#'+id).focus();});
  const receberColeta=event=>{
    const frame=painelTermos.querySelector('iframe');if(event.origin!==location.origin||event.source!==frame?.contentWindow)return;
    if(event.data?.tipo==='coleta-altura'&&Number.isFinite(event.data.altura)&&event.data.altura>200&&!painelTermos.hidden)frame.style.height=Math.min(12000,Math.max(480,event.data.altura))+'px';
    if(event.data?.tipo==='coleta-estado')painelTermos.dataset.coletaAtiva=String(event.data.ativa===true);
    if(event.data?.tipo==='termos-concluidos'){painelTermos.replaceChildren();delete painelTermos.dataset.sessao;painelTermos.dataset.coletaAtiva='false';mostrarTermos(false);document.querySelector('#en-aba-evolucao').focus();}
  };
  window.addEventListener('message',receberColeta);
  const perguntarAoSair=ev=>{if(careDirty&&document.querySelector('#en-form')){ev.preventDefault();ev.returnValue='';}};
  window.addEventListener('beforeunload',perguntarAoSair);
  const limpezaColeta=new MutationObserver(()=>{if(!painelTermos.isConnected){window.removeEventListener('message',receberColeta);window.removeEventListener('beforeunload',perguntarAoSair);limpezaColeta.disconnect();}});limpezaColeta.observe(document.querySelector('#conteudo'),{childList:true,subtree:true});
  document.querySelector('#en-gerenciar-modelos').onclick=()=>document.querySelector('#nav-modelos').click();
  document.querySelector('#en-voltar').onclick=()=>sairDaTela(voltarAgendaEnfermagem);
  const salvo=etapa=>{
    const registro=registros.find(r=>r.agendamentoId===Number(val('en-sessao'))&&r.faseAtendimento===etapa&&!r.canceladaEm);
    if(registro)return registro;
    const opcao=document.querySelector('#en-sessao')?.selectedOptions[0],hora=etapa==='Chegada'?opcao?.dataset.enChegada:opcao?.dataset.enFim;
    return hora?{hora}:null;
  };
  function limparEtapa(){
    for(const id of ['en-pressaoSistolica','en-pressaoDiastolica','en-frequenciaCardiaca','en-frequenciaRespiratoria','en-saturacaoOxigenio','en-temperatura','en-dor','en-texto','en-alergia','en-busca'])document.querySelector('#'+id).value='';
    document.querySelector('#en-hora').value=agora();document.querySelectorAll('[name="en-alergia-resposta"]').forEach(r=>r.checked=false);
    document.querySelector('#en-alergia').disabled=true;document.querySelector('#en-alergia-origem').hidden=true;document.querySelector('#en-intercorrencias').replaceChildren();document.querySelector('#en-observacoes').replaceChildren();
    document.querySelector('#en-modelo-escolhido').textContent='';document.querySelector('#en-sugestoes').hidden=true;document.querySelector('#en-busca').setAttribute('aria-expanded','false');document.querySelector('#en-aplicar').disabled=true;selecionado=null;careDirty=false;sincronizar();
  }
  // R6-D7 (homologação dez/2026): momento já salvo não fecha a sessão para uma intercorrência 20 min depois.
  const soComplementos=()=>!!salvo(fase);
  function atualizarSalvar(){const b=document.querySelector('#en-salvar'),so=soComplementos(),n=document.querySelectorAll('[data-en-complemento]').length;b.disabled=!apiPronta||(so&&!n);b.textContent=so?'Salvar intercorrência / observação':fase==='Chegada'?'Salvar chegada':'Salvar após aplicação';}
  function definirFase(nova){
    if(nova!==fase&&careDirty){confirmar('Trocar momento?','O texto e os sinais ainda não salvos deste momento serão descartados.',()=>{careDirty=false;definirFase(nova);},'Descartar e trocar');return;}
    const sessaoAtual=val('en-sessao');
    if(nova!==fase||sessaoAtual!==sessaoEmEdicao)limparEtapa();
    sessaoEmEdicao=sessaoAtual;
    fase=nova;document.querySelector('#en-fase-chegada').setAttribute('aria-pressed',String(fase==='Chegada'));
    document.querySelector('#en-fase-fim').setAttribute('aria-pressed',String(fase==='AposAplicacao'));
    const existente=salvo(fase),bloqueado=!!existente;
    document.querySelector('#en-fase-status').textContent=existente
      ?`Registro de ${fase==='Chegada'?'chegada':'após aplicação'} salvo às ${String(existente.hora).slice(0,5)} nesta sessão. Para acrescentar algo, use Adicionar intercorrência ou Adicionar observação abaixo. Para corrigir, use Retificar na ficha do paciente.`
      :`Registre os sinais vitais e a evolução ${fase==='Chegada'?'na chegada':'após a aplicação'}.`;
    for(const el of document.querySelectorAll('#en-form input,#en-form textarea,#en-form button'))if(!['en-data','en-sessao','en-fase-chegada','en-fase-fim','en-adicionar-intercorrencia','en-adicionar-observacao'].includes(el.id)&&!el.closest('[data-en-complemento]')){if(el.tagName==='TEXTAREA')el.readOnly=bloqueado;else el.disabled=bloqueado;}
    if(!bloqueado&&fase==='AposAplicacao'&&!document.querySelector('[name="en-alergia-resposta"]:checked')){
      // A API grava o agente informado como complemento ao final do texto da chegada.
      const origem=salvo('Chegada')?.texto||'';
      const alergia=origem.replace(/\r\n/g,'\n').match(/\n\nAlergia observada: ([^\n]+)$/)?.[1].trim();
      if(alergia&&alergia.length<=300){document.querySelector('[name="en-alergia-resposta"][value="sim"]').checked=true;document.querySelector('#en-alergia').value=alergia;document.querySelector('#en-alergia-origem').hidden=false;}
    }
    if(!bloqueado)document.querySelector('#en-alergia').disabled=!document.querySelector('[name="en-alergia-resposta"][value="sim"]').checked;
    document.querySelector('#en-aplicar').disabled=bloqueado||!selecionado;
    const copiar=document.querySelector('#en-copiar-chegada');copiar.hidden=fase!=='AposAplicacao';copiar.disabled=bloqueado||!salvo('Chegada')?.texto;
    document.querySelector('#en-copiar-ajuda').hidden=copiar.hidden;
    atualizarSalvar();erro(apiErro);
  }
  document.querySelector('#en-copiar-chegada').onclick=()=>{
    const origem=salvo('Chegada');if(fase!=='AposAplicacao'||salvo(fase)||!origem?.texto)return;
    const texto=document.querySelector('#en-texto');
    const copiar=()=>{texto.value=origem.texto.replace(/^CHEGADA\r?\n\r?\n/,'').replace(/\r?\n\r?\nAlergia: NEGA\.$|\r?\n\r?\nAlergia observada: [\s\S]*$/,'');careDirty=true;sincronizar();texto.focus();};
    if(texto.value.trim())confirmar('Copiar evolução da chegada?','O texto atual será substituído. Você poderá ajustar a cópia antes de salvar.',copiar,'Substituir texto');else copiar();
  };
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
    lista.append(bloco);bloco.querySelector('[data-en-remover]').onclick=()=>{bloco.remove();[...lista.children].forEach((b,i)=>b.querySelector('legend').textContent=`${tipo==='intercorrencia'?'Intercorrência':'Observação'} ${i+1}`);careDirty=true;sincronizar();atualizarSalvar();};
    careDirty=true;sincronizar();atualizarSalvar();bloco.querySelector('textarea').focus();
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
  let avisosConfirmados=false;
  for(const [k] of FAIXAS_VITAIS)document.querySelector('#en-'+k).addEventListener('input',e=>limparErroDeCampo(e.target));
  // R6-A8/R6-A9/R6-D5 (homologação dez/2026): valor crítico e alergia contraditória pedem confirmação, não são recusados —
  // anormal é possível e precisa ser registrado (regra do domínio: só o implausível se recusa).
  function avisosAntesDeSalvar(sinais,alergia){const a=[],v=sinais||{};
    if(v.frequenciaCardiaca!==null&&v.frequenciaCardiaca!==undefined&&(v.frequenciaCardiaca<40||v.frequenciaCardiaca>150))a.push(`FC ${v.frequenciaCardiaca} bpm`);
    if(v.frequenciaRespiratoria!==null&&v.frequenciaRespiratoria!==undefined&&(v.frequenciaRespiratoria<8||v.frequenciaRespiratoria>35))a.push(`FR ${v.frequenciaRespiratoria} irpm`);
    if(v.saturacaoOxigenio!==null&&v.saturacaoOxigenio!==undefined&&v.saturacaoOxigenio<90)a.push(`SpO₂ ${v.saturacaoOxigenio}%`);
    if(v.pressaoSistolica!==null&&v.pressaoSistolica!==undefined&&(v.pressaoSistolica>=180||v.pressaoSistolica<80))a.push(`PA ${v.pressaoSistolica}/${v.pressaoDiastolica} mmHg`);
    if(v.temperatura!==null&&v.temperatura!==undefined&&(v.temperatura>=39||v.temperatura<35))a.push(`temperatura ${String(v.temperatura).replace('.',',')} °C`);
    const textos=[];if(a.length)textos.push(`Valor crítico: ${a.join(', ')}. Confira a aferição e avise o médico responsável.`);
    if(fase==='AposAplicacao'&&alergia==='sim'&&/Alergia: NEGA/i.test(salvo('Chegada')?.texto||''))textos.push('Na chegada foi registrado que o paciente NEGA alergia, e agora há uma alergia descrita. Confirme com o paciente antes de salvar.');
    return textos;}
  document.querySelector('#en-form').onsubmit=e=>{e.preventDefault();executar(async()=>{
    if(!apiPronta)throw new Error('Aguarde a atualização da API do sistema antes de salvar.');
    if(!val('en-data'))throw new Error('Informe a data da observação.');
    if(soComplementos()){const extras=[];for(const bloco of document.querySelectorAll('[data-en-complemento]')){const h=bloco.querySelector('[type="time"]').value,t=bloco.querySelector('textarea').value.trim();if(!h||!t)throw new Error('Preencha horário e descrição de cada complemento.');extras.push({hora:h+':00',texto:t,intercorrencia:bloco.dataset.enComplemento==='intercorrencia',sinais:null,alergiaObservada:null,negaAlergia:false});}
      if(!extras.length)throw new Error('Use Adicionar intercorrência ou Adicionar observação antes de salvar.');
      const body={data:val('en-data'),agendamentoId:fluxo.vinculo(),observacoes:extras},chave='complementos-enfermagem-'+paciente+'-'+val('en-sessao')+'-'+extras.map(x=>x.hora).join('-');
      await api(`/posto/pacientes/${paciente}/enfermagem/observacoes`,recibo(chave,body));limparRecibo(chave);careDirty=false;sincronizar();document.querySelector('#en-salvar').disabled=true;
      try{await voltarAgendaEnfermagem();toast('Complemento salvo na sessão.');}catch{erro('Complemento salvo. Não foi possível atualizar a agenda. Use Agenda da enfermagem para tentar novamente.');}
      return;}
    // Valores fora da faixa são recusados ao lado do campo, em português e com a faixa aceita.
    let primeiroInvalido=null;
    for(const [k,nome,unidade,min,max] of FAIXAS_VITAIS){
      const campo=document.querySelector('#en-'+k);limparErroDeCampo(campo);
      if(campo.value==='')continue;
      const n=Number(String(campo.value).replace(',','.'));
      if(!Number.isFinite(n)||n<min||n>max||(k==='dor'&&!Number.isInteger(n))){mostrarErroDeCampo(campo,`${nome}: informe ${k==='dor'?'um número inteiro ':'um valor '}entre ${String(min).replace('.',',')} e ${max}${unidade?' '+unidade:''}.`);primeiroInvalido??=campo;}
    }
    if(primeiroInvalido){primeiroInvalido.focus();throw new Error('Corrija os sinais vitais indicados nos campos.');}
    const alergia=document.querySelector('[name="en-alergia-resposta"]:checked')?.value;
    if(!alergia)throw new Error('Informe Sim ou Não se o paciente relata alergias.');
    if(alergia==='sim'&&!val('en-alergia').trim())throw new Error('Descreva o agente da alergia observada.');
    if(!val('en-texto').trim())throw new Error('Descreva a evolução de enfermagem.');
    if(!val('en-hora'))throw new Error('Informe a hora do fato.');
    if(salvo(fase))throw new Error('Este momento já foi salvo na sessão. Confira o prontuário antes de continuar.');
    const chegadaHora=fase==='AposAplicacao'?String(salvo('Chegada')?.hora||'').slice(0,5):'';
    if(chegadaHora&&val('en-hora')<chegadaHora)throw new Error(`O registro após a aplicação (${val('en-hora')}) não pode ser antes da chegada (${chegadaHora}). Confira a hora.`);
    const numero=k=>val('en-'+k)===''?null:Number(val('en-'+k));
    const pressaoSistolica=numero('pressaoSistolica'),pressaoDiastolica=numero('pressaoDiastolica');
    if((pressaoSistolica===null)!==(pressaoDiastolica===null))throw new Error('Preencha os dois campos da pressão arterial.');
    if(pressaoSistolica!==null&&(pressaoSistolica<40||pressaoSistolica>300||pressaoDiastolica<20||pressaoDiastolica>200||pressaoDiastolica>=pressaoSistolica))throw new Error('Confira a PA em mmHg: informe a sistólica e a diastólica nos campos separados. A sistólica deve ser maior que a diastólica.');
    const sinais={pressaoSistolica,pressaoDiastolica,frequenciaCardiaca:numero('frequenciaCardiaca'),frequenciaRespiratoria:numero('frequenciaRespiratoria'),temperatura:val('en-temperatura')===''?null:Number(String(val('en-temperatura')).replace(',','.')),saturacaoOxigenio:numero('saturacaoOxigenio'),dor:numero('dor')};
    if(sinais.temperatura!==null&&!(sinais.temperatura>=30&&sinais.temperatura<=45))throw new Error('Confira a temperatura: informe em °C, entre 30 e 45.');
    if(sinais.dor!==null&&!(Number.isInteger(sinais.dor)&&sinais.dor>=0&&sinais.dor<=10))throw new Error('Confira a dor: use a escala de 0 a 10.');
    const avisos=avisosAntesDeSalvar(sinais,alergia);
    if(avisos.length&&!avisosConfirmados){confirmar('Confirme antes de salvar',avisos.join(' '),()=>{avisosConfirmados=true;setTimeout(()=>document.querySelector('#en-form')?.requestSubmit(),0);},'Confirmar e salvar');return;}
    avisosConfirmados=false;
    const observacoes=[{hora:val('en-hora')+':00',texto:val('en-texto').trim(),intercorrencia:false,sinais,alergiaObservada:alergia==='sim'?val('en-alergia').trim():null,negaAlergia:alergia==='nao',faseAtendimento:fase}];
    for(const bloco of document.querySelectorAll('[data-en-complemento]')){const h=bloco.querySelector('[type="time"]').value,t=bloco.querySelector('textarea').value.trim();if(!h||!t)throw new Error('Preencha horário e descrição de cada complemento.');observacoes.push({hora:h+':00',texto:t,intercorrencia:bloco.dataset.enComplemento==='intercorrencia',sinais:null,alergiaObservada:null,negaAlergia:false});}
    const body={data:val('en-data'),agendamentoId:fluxo.vinculo(),observacoes},chave='observacoes-enfermagem-'+paciente+'-'+fase;
    await api(`/posto/pacientes/${paciente}/enfermagem/observacoes`,recibo(chave,body));limparRecibo(chave);careDirty=false;sincronizar();
    const mensagem=fase==='Chegada'?'Chegada salva. Confira na agenda a evolução de saída / após aplicação pendente.':'Evolução de saída / após aplicação salva. Confira a situação na agenda.';
    // Um erro ao reler a agenda não deve parecer falha na gravação já confirmada.
    document.querySelector('#en-salvar').disabled=true;
    try{await voltarAgendaEnfermagem();toast(mensagem);}catch{erro(mensagem+' Não foi possível atualizar a agenda. Use Agenda da enfermagem para tentar novamente.');}
  });};
  await fluxo.carregarSessoes(paciente,'en-data');
  if(sessaoEscolhida)document.querySelector('#en-sessao').value=String(sessaoEscolhida.id);
  definirFase(salvo('Chegada')&&!salvo('AposAplicacao')?'AposAplicacao':'Chegada');
  try{modelos=await api('/posto/modelos-enfermagem');apiPronta=true;definirFase(fase);if(val('en-busca'))busca();}catch(e){apiErro='Não foi possível confirmar a API de enfermagem. A evolução não será enviada até restabelecer a conexão: '+e.message;erro(apiErro);}
}
