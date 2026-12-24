import {vincularPreparoCompartilhado} from './grupos-infusao.js';
import {editorTexto,juntar} from './texto-formatado.js';
import {quantidade} from './contagem.js';
const tipos={Receita:'receita',Atestado:'atestado',PedidoExame:'exame',Comparecimento:'comparecimento',RelatorioEvolucao:'relatorio',Anamnese:'anamnese'};
const codigos={receita:0,'controle-especial':0,infusao:0,atestado:1,comparecimento:2,exame:3,relatorio:4,anamnese:6};
const normal=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const conteudo=m=>juntar([{texto:m.corpo,formato:m.corpoFormatado},...(m.itens||[]).map(i=>juntar([{texto:i.descricao,formato:i.descricaoFormatada},{texto:i.quantidade&&'Quantidade: '+i.quantidade},{texto:i.detalhe,formato:i.detalheFormatado}])),{texto:m.observacoes,formato:m.observacoesFormatadas}]);

export async function prepararModelos({dialog,api,executar,recibo,limparRecibo,paciente,toast,esc,vias,origem,somenteAplicar=false,onSalvo}){
  const q=s=>dialog.querySelector(s),tipo=q('#tipo-documento'),area=q('#texto-documento');
  const texto=editorTexto(area),el=q('#modelos-documento');
  const copiado=origem?conteudo(origem):null;if(copiado&&!origem.situacao)texto.definir(copiado.texto,copiado.formato);
  el.className='modelo-busca';el.innerHTML=`<h3>Buscar um modelo</h3><label class="campo"><span>Digite parte do nome</span><input id="busca-modelo" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sugestoes-modelo" autocomplete="off" placeholder="Ex.: coluna, retorno, infusão…"></label><ul id="sugestoes-modelo" class="modelo-opcoes" role="listbox" aria-label="Modelos encontrados" hidden></ul><p id="situacao-modelos" class="suave" role="status">Carregando modelos…</p><div id="previa-modelo" class="modelo-previa" hidden></div><div class="modelo-acoes"><button type="button" id="usar-modelo" disabled>Usar modelo</button><button type="button" class="secundario" id="acrescentar-modelo" disabled>Acrescentar ao texto</button></div><div id="confirmar-modelo" class="modelo-confirmar" hidden></div>`;
  const busca=q('#busca-modelo'),lista=q('#sugestoes-modelo'),situacao=q('#situacao-modelos'),previa=q('#previa-modelo'),confirmacao=q('#confirmar-modelo');
  const salvar=q('#salvar-modelo-documento');salvar.textContent='Salvar novo modelo';q('#nome-modelo-documento').maxLength=100;
  const atualizar=document.createElement('button');atualizar.type='button';atualizar.className='secundario';atualizar.textContent='Atualizar modelo selecionado';atualizar.disabled=true;salvar.after(atualizar);
  // R1-A12: o modelo sai da busca (arquivado, não apagado); documentos já emitidos não mudam.
  const arquivar=document.createElement('button');arquivar.type='button';arquivar.className='secundario perigo';arquivar.textContent='Arquivar modelo selecionado';arquivar.disabled=true;atualizar.after(arquivar);
  if(somenteAplicar){q('#guardar-modelo-documento').hidden=true;atualizar.hidden=true;arquivar.hidden=true;}
  let modelos=[],selecionado=null,opcoes=[],indice=-1;
  let grupoPrincipal=null;
  let extras=[],indicacao='',indicacaoFormato='',observacoes='',observacoesFormato='',diluicaoUnica=true;
  const blocos=document.createElement('div');q('#campos-infusao').append(blocos);
  const complemento=document.createElement('div');complemento.className='grade';complemento.innerHTML=`<label class="campo"><span>Dose (opcional)</span><input id="dose-modelo" maxlength="60"></label><label class="campo"><span>Horário previsto (opcional)</span><input id="hora-modelo" type="time"></label><label class="check"><input type="checkbox" id="sn-modelo">Se necessário</label><label class="campo"><span>Observação do item anterior</span><textarea id="cuidados-modelo" maxlength="1000"></textarea></label>`;q('#campos-infusao').prepend(complemento);
  const cuidados=editorTexto(q('#cuidados-modelo'));
  q('#cuidados-modelo').closest('.campo').hidden=true;
  const observacao=document.createElement('label');observacao.className='campo';observacao.innerHTML='<span>Observações</span><textarea id="observacao-infusao" maxlength="2000"></textarea>';q('#campos-infusao').append(observacao);
  const observacaoGeral=editorTexto(q('#observacao-infusao'));
  function estadoBotoes(){q('#usar-modelo').disabled=!selecionado;atualizar.disabled=!selecionado;arquivar.disabled=!selecionado;q('#acrescentar-modelo').disabled=!selecionado||tipo.value==='infusao';}
  function fechar(){lista.hidden=true;busca.setAttribute('aria-expanded','false');busca.removeAttribute('aria-activedescendant');indice=-1;}
  function filtrar(){
    const encontrados=modelos.filter(m=>(m.paraInfusao?'infusao':tipos[m.tipo])===(tipo.value==='controle-especial'?'receita':tipo.value)&&normal(m.nome).includes(normal(busca.value.trim())));
    opcoes=encontrados.slice(0,30);indice=-1;lista.replaceChildren();busca.removeAttribute('aria-activedescendant');
    for(const [n,m] of opcoes.entries()){const li=document.createElement('li');li.id='modelo-opcao-'+m.id;li.setAttribute('role','option');li.setAttribute('aria-selected','false');li.textContent=m.nome;li.onmousedown=e=>e.preventDefault();li.onclick=()=>escolher(m);lista.append(li);}
    situacao.textContent=encontrados.length?`${quantidade(encontrados.length,'modelo encontrado','modelos encontrados')}.${encontrados.length>30?' Continue digitando para refinar.':''}`:(somenteAplicar?'Nenhum modelo encontrado para este tipo. Para criar um, use o menu Modelos.':'Nenhum modelo encontrado para este tipo. Você pode salvar um novo abaixo.');
    lista.hidden=!opcoes.length;busca.setAttribute('aria-expanded',String(opcoes.length>0));
  }
  function escolher(m){selecionado=m;busca.value=m.nome;previa.textContent=conteudo(m).texto;previa.hidden=false;situacao.textContent=`Selecionado: ${m.nome}. Confira a prévia antes de usar.`;fechar();estadoBotoes();}
  busca.oninput=()=>{selecionado=null;previa.hidden=true;estadoBotoes();filtrar();};busca.onfocus=filtrar;busca.onblur=fechar;
  busca.onkeydown=e=>{
    if(e.key==='Escape'){fechar();e.preventDefault();return;}
    if(e.key==='Enter'&&indice>=0){escolher(opcoes[indice]);e.preventDefault();return;}
    if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(lista.hidden)filtrar();if(!opcoes.length)return;indice=Math.max(0,Math.min(opcoes.length-1,indice+(e.key==='ArrowDown'?1:-1)));Array.from(lista.children).forEach((li,n)=>li.setAttribute('aria-selected',String(n===indice)));busca.setAttribute('aria-activedescendant',lista.children[indice].id);lista.children[indice].scrollIntoView({block:'nearest'});}
  };
  function confirmar(mensagem,acao){confirmacao.hidden=false;confirmacao.replaceChildren();const p=document.createElement('p');p.textContent=mensagem;const sim=document.createElement('button'),nao=document.createElement('button');sim.type=nao.type='button';sim.textContent='Confirmar';nao.textContent='Voltar';nao.className='secundario';sim.onclick=()=>executar(async()=>{await acao();confirmacao.hidden=true;});nao.onclick=()=>confirmacao.hidden=true;confirmacao.append(p,sim,nao);sim.focus();}
  function aplicarInfusao(config,registroAnterior=false){
    if(!registroAnterior&&!config.diluicaoUnica&&!config.itens.some(i=>i.grupoInfusao)){
      const valores=k=>[...new Set(config.itens.map(i=>i[k]).filter(Boolean))];
      config={...config,diluicaoUnica:true,diluenteGlobal:valores('diluente').length===1?valores('diluente')[0]:'',volumeTotal:valores('volume').length===1?valores('volume')[0]:''};
      const obs=juntar([{texto:config.observacoes,formato:config.observacoesFormatadas},...config.itens.filter(i=>i.observacoes).map(i=>({texto:i.descricao+': '+i.observacoes}))]);
      config.observacoes=obs.texto;config.observacoesFormatadas=obs.formato;config.itens=config.itens.map(i=>({...i,observacoes:null,observacoesFormatadas:null}));
    }
    diluicaoUnica=config.diluicaoUnica===true;
    const primeiro=config.itens[0];grupoPrincipal=primeiro.grupoInfusao??null;texto.definir(primeiro.descricao,primeiro.descricaoFormatada);q('#diluente').value=(diluicaoUnica?config.diluenteGlobal:primeiro.diluente)??'';q('#tempo-infusao').value=primeiro.tempoInfusao??'';q('#volume').value=(diluicaoUnica?config.volumeTotal:primeiro.volume)??'';q('#via-documento').value=typeof primeiro.via==='number'?primeiro.via:Math.max(0,vias.findIndex(v=>v[0]===primeiro.via));q('#dose-modelo').value=primeiro.dose??'';q('#hora-modelo').value=primeiro.horaPrevista?.slice(0,5)??'';q('#sn-modelo').checked=!!primeiro.seNecessario;cuidados.definir(primeiro.observacoes,primeiro.observacoesFormatadas);q('#cuidados-modelo').closest('.campo').hidden=!primeiro.observacoes;
    indicacao=config.indicacao??'';indicacaoFormato=config.indicacaoFormatada??'';observacoes=config.observacoes??'';observacoesFormato=config.observacoesFormatadas??'';observacaoGeral.definir(observacoes,observacoesFormato);
    extras=[];blocos.replaceChildren();
    const cabecalho=document.createElement('div');cabecalho.innerHTML=`<label class="campo"><span>Indicação</span><textarea class="indicacao" maxlength="500">${esc(indicacao)}</textarea></label><label class="campo" hidden><span>Observações</span><textarea class="orientacoes" maxlength="1000">${esc(observacoes)}</textarea></label>`;blocos.append(cabecalho);extras.cabecalho={indicacao:editorTexto(cabecalho.querySelector('.indicacao'),indicacaoFormato),observacoes:editorTexto(cabecalho.querySelector('.orientacoes'),observacoesFormato)};
    config.itens.slice(1).forEach((item,n)=>{
      const box=document.createElement('fieldset');box.className='infusao-bloco';box.innerHTML=`<legend>${item.grupoInfusao?`Infusão ${esc(item.grupoInfusao)} · Medicamento ${n+2}`:`Bloco de infusão ${n+2}`}</legend><label class="campo"><span>Prescrição</span><textarea class="descricao" maxlength="20000">${esc(item.descricao)}</textarea></label><div class="grade">${[['dose','Dose',60],...(diluicaoUnica?[]:[['diluente','Diluente do item anterior',120],['volume','Volume do item anterior',60]]),['tempoInfusao','Tempo de infusão',60]].map(([k,t,max])=>`<label class="campo"><span>${t}</span><input data-campo="${k}" value="${esc(item[k])}" maxlength="${max}"></label>`).join('')}<label class="campo"><span>Via</span><select class="via">${vias.map(([v,t],i)=>`<option value="${i}" ${item.via===i||item.via===v?'selected':''}>${t}</option>`).join('')}</select></label><label class="campo"><span>Horário previsto</span><input class="hora" type="time" value="${esc(item.horaPrevista?.slice(0,5)||'')}"></label></div><label class="check"><input type="checkbox" class="sn" ${item.seNecessario?'checked':''}>Se necessário</label><label class="campo" ${item.observacoes?'':'hidden'}><span>Observação do item anterior</span><textarea class="cuidados" maxlength="1000">${esc(item.observacoes)}</textarea></label>`;blocos.append(box);extras.push({box,grupoInfusao:item.grupoInfusao??null,horaPrevista:item.horaPrevista??null,descricao:editorTexto(box.querySelector('.descricao'),item.descricaoFormatada),cuidados:editorTexto(box.querySelector('.cuidados'),item.observacoesFormatadas)});
    });
    vincularPreparoCompartilhado([
      {grupo:grupoPrincipal,campos:{diluente:q('#diluente'),volume:q('#volume'),tempo:q('#tempo-infusao'),via:q('#via-documento'),hora:q('#hora-modelo')}},
      ...extras.map(({box,grupoInfusao})=>({grupo:grupoInfusao,campos:{diluente:box.querySelector('[data-campo="diluente"]'),volume:box.querySelector('[data-campo="volume"]'),tempo:box.querySelector('[data-campo="tempoInfusao"]'),via:box.querySelector('.via'),hora:box.querySelector('.hora')}}))
    ]);
  }
  if(origem?.situacao!==undefined&&origem.itens?.length)aplicarInfusao(origem,true);
  function dados(){
    const principal=texto.ler();if(tipo.value!=='infusao')return {texto:principal.texto,corpoFormatado:principal.formato};
    const cuidado=cuidados.ler(),cab=extras.cabecalho;
    return {texto:principal.texto,corpoFormatado:principal.formato,indicacao:cab?.indicacao.ler().texto??indicacao,indicacaoFormatada:cab?.indicacao.ler().formato??indicacaoFormato,diluicaoUnica,diluenteGlobal:diluicaoUnica?q('#diluente').value:null,volumeTotal:diluicaoUnica?q('#volume').value:null,observacoes:observacaoGeral.ler().texto,observacoesFormatadas:observacaoGeral.ler().formato,itens:[{grupoInfusao:grupoPrincipal,descricao:principal.texto,descricaoFormatada:principal.formato,dose:q('#dose-modelo').value,horaPrevista:q('#hora-modelo').value?q('#hora-modelo').value+':00':null,diluente:diluicaoUnica?null:q('#diluente').value,volume:diluicaoUnica?null:q('#volume').value,via:Number(q('#via-documento').value),tempoInfusao:q('#tempo-infusao').value,seNecessario:q('#sn-modelo').checked,observacoes:cuidado.texto,observacoesFormatadas:cuidado.formato},...extras.map(({box,descricao,cuidados,grupoInfusao,horaPrevista})=>{const d=descricao.ler(),c=cuidados.ler();return {grupoInfusao,horaPrevista:box.querySelector('.hora').value?box.querySelector('.hora').value+':00':null,descricao:d.texto,descricaoFormatada:d.formato,...Object.fromEntries(Array.from(box.querySelectorAll('[data-campo]')).map(x=>[x.dataset.campo,x.value])),via:Number(box.querySelector('.via').value),seNecessario:box.querySelector('.sn').checked,observacoes:c.texto,observacoesFormatadas:c.formato};})]};
  }
  function aplicar(acrescentar=false){if(!selecionado)return;const m=selecionado;
    const fazer=()=>{if(m.paraInfusao)aplicarInfusao(JSON.parse(m.configuracaoInfusao));else{const c=conteudo(m),atual=texto.ler(),novo=acrescentar?juntar([atual,c]):c;texto.definir(novo.texto,novo.formato);}texto.foco();situacao.textContent='Modelo aplicado. Revise o documento antes de emitir.';};
    if(!acrescentar&&texto.ler().texto.trim())confirmar('Substituir o conteúdo em edição pelo modelo escolhido?',fazer);else fazer();
  }
  q('#usar-modelo').onclick=()=>executar(()=>aplicar());q('#acrescentar-modelo').onclick=()=>executar(()=>aplicar(true));
  tipo.addEventListener('change',()=>{selecionado=null;busca.value='';previa.hidden=true;confirmacao.hidden=true;estadoBotoes();filtrar();fechar();});
  async function carregar(id){modelos=await api('/posto/modelos-documento');if(!el.isConnected)return;if(id){const m=modelos.find(m=>m.id===id);if(!m)throw new Error('O envio foi aceito, mas o modelo não apareceu na busca. Recarregue antes de tentar novamente.');escolher(m);}else{filtrar();fechar();}}
  async function guardar(atualiza){
    const d=dados(),m=atualiza?selecionado:null;
    if(!d.texto.trim())throw new Error('Escreva o documento antes de salvar o modelo.');
    const nome=m?.nome||q('#nome-modelo-documento').value.trim();if(!nome)throw new Error('Informe o nome do novo modelo.');
    const body={nome,tipo:codigos[tipo.value],texto:d.texto,corpoFormatado:d.corpoFormatado,id:m?.id||0,versao:m?.versao,paraInfusao:tipo.value==='infusao',configuracaoInfusao:tipo.value==='infusao'?JSON.stringify({diluicaoUnica:d.diluicaoUnica,diluenteGlobal:d.diluenteGlobal,volumeTotal:d.volumeTotal,indicacao:d.indicacao,indicacaoFormatada:d.indicacaoFormatada,observacoes:d.observacoes,observacoesFormatadas:d.observacoesFormatadas,itens:d.itens}):null};
    const chave='modelo-documento-'+(paciente||'global'),rota=paciente?`/posto/pacientes/${paciente}/modelos-documento`:'/posto/modelos-documento';
    const r=await api(rota,recibo(chave,body));limparRecibo(chave);await carregar(r.id);q('#nome-modelo-documento').value='';onSalvo?.();situacao.textContent='Modelo salvo e recarregado: '+nome;toast('Modelo salvo e disponível na busca.');
  }
  salvar.onclick=()=>executar(()=>guardar(false));
  arquivar.onclick=()=>{if(!selecionado)return;const m=selecionado;confirmar(`Arquivar ${m.nome}? Ele sai da busca de toda a clínica. Documentos já emitidos com ele não mudam.`,async()=>{const chave='arquivar-modelo-documento-'+m.id;await api(`/posto/modelos-documento/${m.id}/arquivar`,recibo(chave,{versao:m.versao}));limparRecibo(chave);selecionado=null;busca.value='';previa.hidden=true;estadoBotoes();await carregar();situacao.textContent='Modelo arquivado: '+m.nome;toast('Modelo arquivado. Ele não aparece mais na busca.');});};atualizar.onclick=()=>{if(selecionado)confirmar(`Atualizar ${selecionado.nome} com o conteúdo em edição? A mudança será usada por toda a clínica.`,()=>guardar(true));};
  dialog.querySelectorAll('[data-sugestao]').forEach(el=>el.onchange=()=>{if(el.checked){const atual=texto.ler(),novo=juntar([atual,{texto:el.dataset.sugestao}]);texto.definir(novo.texto,novo.formato);texto.foco();}});
  try{await carregar();}catch{if(el.isConnected)situacao.textContent='Não foi possível carregar os modelos. Feche e abra novamente para buscar. O texto pode ser preenchido e emitido normalmente.';}
  return {dados};
}
