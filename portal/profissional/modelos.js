import {prepararModelos} from './modelos-documento.js';

// A biblioteca é da equipe, não da ficha: nenhum pedido daqui recebe pacienteId.
export function criarBibliotecaModelos({estado,api,esc,montar,executar,recibo,limparRecibo,toast,sairDaTela,confirmar,vias}){
  const campos=[['queixaPrincipal','Queixa principal',2000],['historiaDoencaAtual','História da doença atual',4000],
    ['exameFisico','Exame físico',4000],['hipoteseDiagnostica','Hipótese diagnóstica',1000],
    ['cidSessao','CID',20],['textoEvolucao','Evolução',4000],['conduta','Conduta',2000],
    ['orientacoes','Orientações',2000],['planoTerapeutico','Plano terapêutico',1000]];
  const normal=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const habilitadas=()=>{const p=estado().permissoes||{};return [p.atender&&['evolucao','Evolução clínica'],p.sessoesEnfermagem&&['enfermagem','Evolução de enfermagem'],p.prescrever&&['documentos','Receitas, prescrições e documentos']].filter(Boolean);};
  let categoria=null,modelos=[],selecionado=null;

  async function abrir(nova,focarCategoria=false){
    const abas=habilitadas();if(!abas.length)return;
    categoria=abas.some(([id])=>id===nova)?nova:abas[0][0];
    estado().pagina='modelos';estado().registro=null;estado().ficha=null;estado().alterado=false;
    modelos=await api(categoria==='evolucao'?'/posto/modelos-evolucao':categoria==='enfermagem'?'/posto/modelos-enfermagem':'/posto/modelos-documento');
    selecionado=null;
    montar(`<header class="abertura"><div><span class="selo">Biblioteca clínica</span><h1>Modelos</h1><p>Prepare textos reutilizáveis para a equipe. A aplicação e a revisão acontecem no atendimento.</p></div></header>
      <section class="folha editor"><div class="abas" role="tablist" aria-label="Tipos de modelo">${abas.map(([id,nome])=>`<button type="button" class="aba" id="modelos-aba-${id}" role="tab" aria-selected="${categoria===id}" aria-controls="modelos-painel" tabindex="${categoria===id?0:-1}" data-modelos-aba="${id}">${esc(nome)}</button>`).join('')}</div>
      <div class="painel" id="modelos-painel" role="tabpanel" aria-labelledby="modelos-aba-${categoria}"></div><p id="erro" class="erro" role="alert"></p></section>`);
    document.querySelectorAll('[data-modelos-aba]').forEach((b,index)=>{
      b.onclick=()=>{if(b.dataset.modelosAba!==categoria)sairDaTela(()=>abrir(b.dataset.modelosAba,true));};
      b.onkeydown=event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const destino=event.key==='Home'?0:event.key==='End'?abas.length-1:(index+(event.key==='ArrowRight'?1:abas.length-1))%abas.length;
        if(destino===index){b.focus();return;}
        sairDaTela(()=>abrir(abas[destino][0],true));
      };
    });
    if(categoria==='documentos')await documentos();else renderLista();
    if(focarCategoria)document.querySelector(`[data-modelos-aba="${categoria}"]`)?.focus({preventScroll:true});
  }
  function erro(t){const el=document.querySelector('#erro');if(el)el.textContent=t||'';}
  function renderLista(){
    const e=estado(),enfermagem=categoria==='enfermagem';
    document.querySelector('#modelos-painel').innerHTML=`<div class="modelos-biblioteca"><section class="modelos-listagem" aria-label="Modelos disponíveis"><div class="linha modelos-cabecalho"><label class="campo"><span>Buscar por nome</span><input id="modelos-busca" type="search" autocomplete="off"></label><button type="button" id="modelo-novo">Novo modelo</button></div>
      <p id="modelos-contagem" class="suave modelos-contagem" role="status"></p><div id="modelos-lista" class="en-lista-modelos" aria-live="polite"></div></section><section id="modelo-editor" class="modelo-editor-area" aria-label="Editor de modelo" hidden></section></div>`;
    const busca=document.querySelector('#modelos-busca'),lista=document.querySelector('#modelos-lista'),editor=document.querySelector('#modelo-editor'),biblioteca=document.querySelector('.modelos-biblioteca');
    function marcarSelecionado(){lista.querySelectorAll('.en-modelo-linha').forEach(linha=>{const ativo=!!selecionado&&linha.dataset.modeloId===String(selecionado.id);linha.classList.toggle('selecionado',ativo);linha.querySelector('button').setAttribute('aria-current',String(ativo));});}
    function fecharEditor(){const falha=document.querySelector('#erro');if(falha)falha.textContent='';selecionado=null;e.alterado=false;editor.replaceChildren();editor.hidden=true;biblioteca.classList.remove('em-edicao');marcarSelecionado();}
    function filtrar(){lista.replaceChildren();const encontrados=modelos.filter(m=>normal(m.nome).includes(normal(busca.value)));document.querySelector('#modelos-contagem').textContent=`${encontrados.length} ${encontrados.length===1?'modelo encontrado':'modelos encontrados'}`;for(const m of encontrados){
      const linha=document.createElement('div'),titulo=document.createElement('strong'),botao=document.createElement('button');
      linha.className='en-modelo-linha';linha.dataset.modeloId=String(m.id);titulo.textContent=m.nome+(m.compartilhado?' · compartilhado':'');
      botao.type='button';botao.className='secundario';botao.textContent='Editar';botao.onclick=()=>trocar(m);linha.append(titulo,botao);lista.append(linha);
    }if(!lista.children.length){const vazio=document.createElement('p');vazio.className='suave';vazio.textContent=busca.value.trim()?'Nenhum modelo com esse nome.':'Nenhum modelo cadastrado nesta categoria.';lista.append(vazio);}marcarSelecionado();}
    busca.oninput=filtrar;document.querySelector('#modelo-novo').onclick=()=>trocar(null);filtrar();
    function trocar(m){if(e.alterado){confirmar('Descartar edição?','Há alterações no modelo que ainda não foram salvas.',()=>{e.alterado=false;editar(m);},'Descartar edição');return;}editar(m);}
    function editar(m){selecionado=m;e.alterado=false;const ed=editor;ed.hidden=false;biblioteca.classList.add('em-edicao');marcarSelecionado();
      ed.innerHTML=`<form id="modelo-form" class="modelo-form"><h2>${m?'Editar modelo':'Novo modelo'}</h2>
        <label class="campo"><span>Nome</span><input name="nome" maxlength="${enfermagem?100:100}" required value="${esc(m?.nome)}"></label>
        ${enfermagem?`<label class="campo"><span>Texto da evolução de enfermagem</span><textarea name="texto" maxlength="4000" required>${esc(m?.texto)}</textarea></label><p class="suave">Sinais vitais, alergias e horários são preenchidos em cada sessão.</p>`:
        `<label class="check"><input name="compartilhado" type="checkbox" ${m?.compartilhado?'checked':''} ${m?'disabled':''}> Compartilhar com a equipe</label><p class="suave">Somente a gerência pode criar ou editar modelos compartilhados.</p>${campos.map(([id,nome,limite])=>`<label class="campo"><span>${nome}</span><textarea name="${id}" maxlength="${limite}">${esc(m?.[id])}</textarea></label>`).join('')}`}
        <div class="acoes"><button type="button" class="secundario" id="modelo-cancelar">Cancelar</button><button type="submit">Salvar modelo</button>${!enfermagem&&m?'<button type="button" class="discreto perigo" id="modelo-arquivar">Arquivar</button>':''}</div></form>`;
      const form=document.querySelector('#modelo-form');form.oninput=()=>e.alterado=true;
      document.querySelector('#modelo-cancelar').onclick=()=>{if(e.alterado)confirmar('Descartar edição?','Há alterações no modelo que ainda não foram salvas.',fecharEditor,'Descartar edição');else fecharEditor();};
      form.onsubmit=event=>{event.preventDefault();executar(()=>salvar(form,m,true));};
      document.querySelector('#modelo-arquivar')?.addEventListener('click',()=>confirmar('Arquivar modelo?','Ele sairá da busca, sem alterar evoluções já registradas.',()=>salvar(form,m,false),'Arquivar'));
      if(matchMedia('(max-width: 1023px)').matches)ed.scrollIntoView({block:'start'});
      form.querySelector('[name="nome"]').focus({preventScroll:true});
    }
  }
  async function salvar(form,m,ativo){
    const d=Object.fromEntries(new FormData(form));let corpo,rota,chave;
    if(categoria==='enfermagem'){
      corpo={id:m?.id||0,versao:m?.versao||null,nome:String(d.nome||'').trim(),texto:String(d.texto||'').trim()};
      rota='/posto/modelos-enfermagem';chave='biblioteca-enfermagem-'+(m?.id||'novo');
    }else{
      corpo={id:m?.id||0,versao:m?.versao||null,nome:String(d.nome||'').trim(),compartilhado:m?.compartilhado??!!d.compartilhado,ativo};
      for(const [id] of campos)corpo[id]=String(d[id]||'').trim();
      rota='/posto/modelos-evolucao';chave='biblioteca-evolucao-'+(m?.id||'novo');
    }
    if(!corpo.nome)throw new Error('Informe o nome do modelo.');
    await api(rota,recibo(chave,corpo));limparRecibo(chave);estado().alterado=false;toast(ativo?'Modelo salvo.':'Modelo arquivado.');await abrir(categoria);
  }
  async function documentos(){
    const painel=document.querySelector('#modelos-painel');
    painel.innerHTML=`<p class="suave">Escolha o tipo e busque um modelo para usar ou atualizar. O texto salvo aqui fica disponível na emissão de documentos.</p>
      <label class="campo"><span>Tipo de documento</span><select id="tipo-documento">${[['receita','Receituário'],['controle-especial','Receituário de Controle Especial'],['infusao','Infusão'],['atestado','Atestado'],['exame','Pedido de exame'],['comparecimento','Declaração de comparecimento'],['relatorio','Relatório clínico'],['anamnese','Anamnese']].map(([id,nome])=>`<option value="${id}">${nome}</option>`).join('')}</select></label>
      <div id="modelos-documento"></div><details id="guardar-modelo-documento" class="detalhes" open><summary>Salvar novo modelo</summary><label class="campo"><span>Nome do modelo</span><input id="nome-modelo-documento" maxlength="100"></label><button type="button" id="salvar-modelo-documento">Salvar novo modelo</button></details>
      <label class="campo"><span>Texto do documento</span><textarea id="texto-documento" maxlength="20000" class="evolucao"></textarea></label>
      <div id="campos-infusao" hidden><div class="grade"><label class="campo"><span>Via</span><select id="via-documento">${vias.map(([id,nome],i)=>`<option value="${i}">${esc(nome)}</option>`).join('')}</select></label><label class="campo"><span>Diluente para toda a infusão</span><input id="diluente" maxlength="120" placeholder="Ex.: SF 0,9%"></label><label class="campo"><span>Volume total da infusão</span><input id="volume" maxlength="60"></label><label class="campo"><span>Tempo de infusão</span><input id="tempo-infusao" maxlength="60" value="1h"></label></div></div>`;
    painel.querySelector('#tipo-documento').onchange=event=>{painel.querySelector('#campos-infusao').hidden=event.target.value!=='infusao';};
    painel.oninput=event=>{if(event.target.id!=='busca-modelo'&&event.target.id!=='tipo-documento')estado().alterado=true;};
    await prepararModelos({dialog:painel,api,executar,recibo,limparRecibo,paciente:null,toast,esc,vias,origem:null,onSalvo:()=>estado().alterado=false});
  }
  return {abrir};
}
