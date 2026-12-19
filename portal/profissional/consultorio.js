// As telas do Consultório no portal (dez/2026, issue #196): Minha semana, Prontuários, Exames,
// Medicamentos e Meus números, e na ficha a Evolução da dor e as Avaliações. Os números, as frases e
// de quem é a lista vêm prontos da API, que usa as mesmas regras do app Consultório; aqui só se desenha.
export function criarConsultorio({estado,marcarDialogoSujo,api,esc,dia,hora,montar,executar,recibo,limparRecibo,dialogo,toast,sairDaTela,nav,abrirFicha,abrirAtendimento}){
  const erro='<p id="erro" class="erro" role="alert"></p>';
  const vazio=(titulo,texto)=>`<div class="vazio"><h2>${esc(titulo)}</h2>${texto?`<p>${esc(texto)}</p>`:''}</div>`;
  const tom=t=>['aviso','perigo','sucesso','info'].includes(t)?` tom-${t}`:'';
  const pagina=nome=>{const e=estado();e.pagina=nome;e.registro=null;e.ficha=null;e.infusao=null;e.alterado=false;e.origemFicha=null;};
  const cabecalho=(selo,titulo,texto,acoes='')=>`<header class="abertura"><div><span class="selo">${esc(selo)}</span><h1>${esc(titulo)}</h1>${texto?`<p class="suave">${esc(texto)}</p>`:''}</div>${acoes}</header>`;
  const escopo=r=>r.daClinica&&r.motivo?`<p class="consultorio-escopo">${esc(r.motivo)}</p>`:'';
  const hojeIso=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
  // Quem abriu a ficha a partir destas telas volta para elas, não para a busca de pacientes.
  let ultima={nome:'semana',arg:undefined};
  const rotulos={semana:'Minha semana',prontuarios:'Prontuários',exames:'Exames',medicamentos:'Medicamentos',numeros:'Meus números'};
  function ficha(id,aba='resumo'){estado().origemFicha={pacienteId:id,rotulo:rotulos[ultima.nome]};return abrirFicha(id,aba);}
  function voltar(){const{nome,arg}=ultima;return telas[nome](arg);}
  const situacaoSessao={pendente:'Agendado','no-local':'No local','em-atendimento':'Em atendimento',atendido:'Atendido',faltou:'Faltou',cancelado:'Cancelado',substituido:'Substituído'};

  async function semana(data){
    const r=await api('/posto/semana'+(data?'?data='+encodeURIComponent(data):''));
    pagina('semana');ultima={nome:'semana',arg:data};
    const seta=(alvo,texto,rotulo)=>`<button class="secundario" data-consultorio="semana" data-data="${esc(alvo||'')}" ${alvo?'':'disabled'} aria-label="${rotulo}">${texto}</button>`;
    montar(`${cabecalho(r.daClinica?'Clínica':r.profissional||'Minha agenda','Minha semana',r.resumo)}
      <div class="consultorio-barra" role="group" aria-label="Escolher semana">${seta(r.anterior,'← Anterior','Semana anterior')}<button class="secundario" data-consultorio="semana" data-data="">Esta semana</button>${seta(r.proxima,'Próxima →','Próxima semana')}<label class="sr-only" for="semana-data">Ir para a semana do dia</label><input id="semana-data" class="data" type="date" value="${esc(r.referencia)}"><strong class="consultorio-periodo">${esc(r.periodo)}</strong></div>
      ${r.aviso?`<p class="consultorio-aviso" role="status">${esc(r.aviso)}</p>`:''}${escopo(r)}${erro}
      <div class="semana-grade">${r.dias.map(d=>`<section class="semana-dia${d.ehHoje?' hoje':''}" aria-label="${esc(d.titulo)} ${esc(d.subtitulo)}${d.ehHoje?', hoje':''}"><header><h2>${esc(d.titulo)} <span>${esc(d.subtitulo)}</span>${d.ehHoje?' <span class="semana-hoje">Hoje</span>':''}</h2>${d.sessoes.length?`<p class="suave">${esc(d.resumo)}</p>`:''}</header>${d.bloqueios.map(b=>`<p class="semana-bloqueio">${esc(b)}</p>`).join('')}${d.sessoes.length?`<ol>${d.sessoes.map(s=>`<li data-grupo="${esc(s.grupo)}"><button class="semana-sessao" data-consultorio="ficha" data-id="${s.pacienteId}"><time>${esc(hora(s.dataHora))}</time><strong>${esc(s.paciente)}</strong><span>${esc(s.modalidade)}${s.sala?' · '+esc(s.sala):''}</span><span class="semana-situacao">${esc(situacaoSessao[s.grupo]||'Agendado')}${s.registroPendente?' · evolução a escrever':''}</span></button></li>`).join('')}</ol>`:d.bloqueios.length?'':'<p class="suave semana-livre">Sem sessões.</p>'}</section>`).join('')}</div>`);
    document.querySelector('#semana-data').onchange=ev=>{const v=ev.target.value;if(v)executar(()=>semana(v));};
    nav();
  }

  async function prontuarios(filtro='todos'){
    const r=await api('/posto/prontuarios');pagina('prontuarios');ultima={nome:'prontuarios',arg:filtro};
    const linhas=filtro==='escrever'?r.linhas.filter(l=>l.situacao==='AEscrever'):r.linhas;
    const podeAtender=estado().permissoes?.atender!==false;
    montar(`${cabecalho('Prontuário','Prontuários',r.resumo)}
      <div class="fila-filtros" role="group" aria-label="Filtrar a lista"><button class="fila-filtro" data-consultorio="prontuarios" data-filtro="todos" aria-pressed="${filtro!=='escrever'}">Todos (${r.linhas.length})</button><button class="fila-filtro" data-consultorio="prontuarios" data-filtro="escrever" aria-pressed="${filtro==='escrever'}">A escrever (${r.aEscrever})</button></div>${escopo(r)}${erro}
      <section class="folha painel">${linhas.length?`<ul class="agenda">${linhas.map(l=>`<li class="posto-linha"><div><span class="selo">${esc(dia(l.data))} · ${esc(l.tipo)}${l.numero?' · '+esc(l.numero):''}</span><h2>${esc(l.paciente)}</h2>${l.detalhe?`<p>${esc(l.detalhe)}</p>`:''}${r.daClinica&&l.profissional?`<p class="suave">${esc(l.profissional)}</p>`:''}<span class="consultorio-situacao${tom(l.tom)}">${esc(l.situacaoRotulo)}</span></div>${l.situacao==='AEscrever'&&l.agendamentoId&&podeAtender?`<button data-consultorio="escrever" data-id="${l.agendamentoId}">Escrever evolução</button>`:`<button class="secundario" data-consultorio="ficha" data-id="${l.pacienteId}" data-destino="${l.natureza==='Anamnese'?'resumo':'historico'}">Abrir ficha</button>`}</li>`).join('')}</ul>`:vazio(filtro==='escrever'?'Nenhuma evolução a escrever':'Nenhum registro no período','A lista cobre os últimos 90 dias.')}</section>`);
    nav();
  }

  async function exames(){
    const r=await api('/posto/exames');pagina('exames');ultima={nome:'exames'};
    montar(`${cabecalho('Prontuário','Exames',r.resumo)}${escopo(r)}${erro}<section class="folha painel"><p class="suave">Pedidos dos últimos ${esc(r.janelaDias)} dias. O resultado é lançado na ficha do paciente.</p>${r.pedidos.length?`<ul class="agenda">${r.pedidos.map(p=>`<li class="posto-linha"><div><span class="selo">${esc(dia(p.data))} · ${esc(p.numero)}</span><h2>${esc(p.paciente)}</h2><p>${esc(p.exame)}</p>${r.daClinica&&p.profissional?`<p class="suave">${esc(p.profissional)}</p>`:''}<span class="consultorio-situacao${tom(p.tom)}">${p.cancelado?'Cancelado':esc(p.situacao)}</span></div><button class="secundario" data-consultorio="ficha" data-id="${p.pacienteId}" data-destino="exames">Abrir exames do paciente</button></li>`).join('')}</ul>`:vazio('Nenhum pedido de exame no período','Os pedidos emitidos em Documentos aparecem aqui.')}</section>`);
    nav();
  }

  async function medicamentos(busca=''){
    const r=await api('/posto/medicamentos'+(busca?'?busca='+encodeURIComponent(busca):''));pagina('medicamentos');ultima={nome:'medicamentos',arg:busca};
    estado().medicamentos=r.medicamentos;
    montar(`${cabecalho('Prontuário','Medicamentos','O catálogo usado nas receitas: a base oficial e os cadastrados pela clínica.',r.podeEditar?'<div class="acoes"><button data-consultorio="medicamento">Cadastrar medicamento</button></div>':'')}
      <section class="folha painel"><form id="busca-medicamento" class="busca-paciente" novalidate><label for="medicamento-busca">Nome ou princípio ativo</label><div class="linha"><input id="medicamento-busca" type="search" maxlength="80" autocomplete="off" value="${esc(busca)}" placeholder="Ex.: dipirona"><button>Buscar</button></div></form>${erro}<p class="suave" role="status">${esc(r.resumo)}</p>
      ${r.medicamentos.length?`<ul class="agenda">${r.medicamentos.map((m,i)=>`<li class="posto-linha"><div><span class="selo">${m.daClinica?'Cadastrado pela clínica':esc(m.fonte||'Base oficial')}${m.ativo?'':' · inativo'}</span><h2>${esc(m.nome)}</h2><p>${esc([m.principioAtivo,m.apresentacao,m.fabricante].filter(Boolean).join(' · '))}</p></div>${r.podeEditar&&m.daClinica?`<button class="secundario" data-consultorio="medicamento" data-indice="${i}">Editar</button>`:''}</li>`).join('')}</ul>`:vazio('Nenhum medicamento encontrado','Confira a grafia ou cadastre o medicamento da clínica.')}
      ${r.encontrados>r.medicamentos.length?`<p class="suave">Mostrando ${r.medicamentos.length} de ${r.encontrados}. Refine a busca para achar o que procura.</p>`:''}</section>`);
    document.querySelector('#busca-medicamento').onsubmit=ev=>{ev.preventDefault();const termo=document.querySelector('#medicamento-busca').value.trim();executar(()=>medicamentos(termo));};
    nav();
  }

  function formularioMedicamento(m){
    const campo=(id,rotulo,valor,extra='')=>`<label class="campo"><span>${rotulo}</span><input id="${id}" value="${esc(valor||'')}" ${extra}></label>`;
    dialogo(m?'Editar medicamento':'Cadastrar medicamento',`${campo('med-nome','Nome comercial ou genérico',m?.nome,'required maxlength="200" autocomplete="off"')}${campo('med-principio','Princípio ativo',m?.principioAtivo,'maxlength="200" autocomplete="off"')}${campo('med-apresentacao','Apresentação',m?.apresentacao,'maxlength="200" autocomplete="off" placeholder="Ex.: 500 mg, comprimido"')}${campo('med-fabricante','Fabricante',m?.fabricante,'maxlength="200" autocomplete="off"')}${m?`<label class="opcao"><input id="med-ativo" type="checkbox" ${m.ativo?'checked':''}> Disponível para novas receitas</label>`:''}`,'<button class="secundario" data-fechar>Voltar</button><button id="salvar-medicamento">Salvar medicamento</button>');
    document.querySelector('#med-nome').focus();
    document.querySelector('#salvar-medicamento').onclick=()=>executar(async()=>{
      const valor=id=>document.querySelector(id).value.trim()||null;
      const corpo={codigo:m?.codigo||null,nome:valor('#med-nome')||'',principioAtivo:valor('#med-principio'),apresentacao:valor('#med-apresentacao'),fabricante:valor('#med-fabricante'),ativo:m?document.querySelector('#med-ativo').checked:true};
      if(!corpo.nome){document.querySelector('#erro-dialogo').textContent='Informe o nome do medicamento.';document.querySelector('#med-nome').focus();return;}
      const chave='medicamento-'+(m?.codigo||'novo');
      const r=await api('/posto/medicamentos',recibo(chave,corpo));limparRecibo(chave);
      document.querySelector('#dialogo').dataset.sujo='';document.querySelector('#dialogo').close();
      await medicamentos(ultima.nome==='medicamentos'?ultima.arg:'');toast(`${r.nome} salvo no catálogo.`,true);
    });
  }

  async function numeros(periodo){
    const r=await api('/posto/numeros'+(periodo?'?periodo='+encodeURIComponent(periodo):''));pagina('numeros');ultima={nome:'numeros',arg:r.periodo};
    const leitura={Melhorou:'melhorou',Piorou:'piorou',Neutra:'neutra'};
    montar(`${cabecalho(r.profissional||'Clínica','Meus números',r.intervalo)}
      <div class="fila-filtros" role="group" aria-label="Período">${r.periodos.map(p=>`<button class="fila-filtro" data-consultorio="numeros" data-periodo="${esc(p)}" aria-pressed="${p===r.periodo}">${esc(p)}</button>`).join('')}</div>
      ${r.nota?`<p class="consultorio-escopo">${esc(r.nota)}</p>`:''}${r.divida?`<p class="consultorio-aviso" role="status">${esc(r.divida)} <button class="discreto" data-consultorio="prontuarios" data-filtro="escrever">Ver as evoluções a escrever</button></p>`:''}${erro}
      ${r.semMovimento?vazio('Sem atendimentos neste período','Escolha outro período acima.'):`<div class="numeros-grade">${r.cartoes.map(c=>`<article class="numero-cartao"><h2>${esc(c.rotulo)}</h2><strong>${esc(c.valor)}</strong>${c.fracao!==null&&c.fracao!==undefined?`<span class="numero-barra" aria-hidden="true"><span data-fracao="${Math.max(0,Math.min(100,Math.round(c.fracao*100)))}"></span></span>`:''}${c.variacao?`<p class="numero-variacao" data-leitura="${esc(leitura[c.variacao.leitura]||'neutra')}">${esc(c.variacao.texto)} <span class="suave">${esc(c.variacao.rotulo||'')}</span></p>`:''}</article>`).join('')}</div>
      ${[r.leituraCompletude,r.notaOcupacao,r.dicaOcupacao].filter(Boolean).map(t=>`<p class="suave">${esc(t)}</p>`).join('')}`}`);
    // A largura vai pelo CSSOM: a política da página (style-src 'self') barra o atributo style.
    for(const b of document.querySelectorAll('.numero-barra [data-fracao]'))b.style.width=b.dataset.fracao+'%';
    nav();
  }

  // Na ficha: as abas "Evolução da dor" e "Avaliações" se carregam depois que a ficha abre.
  const curva=(series,maximo)=>{
    const pontos=series[0]?.pontos||[];if(pontos.length<2)return '';
    // No celular o desenho é mais estreito, para o texto não encolher junto com a figura.
    const estreita=matchMedia('(max-width:600px)').matches,largura=estreita?320:600,altura=180,margem=28,passo=(largura-2*margem)/(pontos.length-1);
    const y=v=>altura-margem-(Math.max(0,Math.min(maximo,v))/maximo)*(altura-2*margem);
    const linha=s=>s.pontos.map((p,i)=>p.valor===null||p.valor===undefined?null:`${(margem+i*passo).toFixed(1)},${y(p.valor).toFixed(1)}`).filter(Boolean).join(' ');
    const rotulos=pontos.map((p,i)=>i===0||i===pontos.length-1||pontos.length<=(estreita?5:8)?`<text x="${(margem+i*passo).toFixed(1)}" y="${altura-6}" text-anchor="middle">${esc(p.rotulo)}</text>`:'').join('');
    return `<figure class="consultorio-curva"><svg viewBox="0 0 ${largura} ${altura}" role="img" aria-label="${esc(series.map(s=>s.nome).join(' e '))}"><line x1="${margem}" y1="${y(0)}" x2="${largura-margem}" y2="${y(0)}" class="eixo"/><line x1="${margem}" y1="${y(maximo)}" x2="${largura-margem}" y2="${y(maximo)}" class="guia"/><text x="4" y="${y(maximo)+4}">${maximo}</text><text x="4" y="${y(0)+4}">0</text>${series.map(s=>`<polyline class="${s.classe}" points="${linha(s)}"/>`).join('')}${rotulos}</svg>${series.length>1?`<figcaption>${series.map(s=>`<span class="legenda ${s.classe}">${esc(s.nome)}</span>`).join('')}</figcaption>`:''}</figure>`;
  };

  async function preencherFicha(){
    const e=estado(),alvo=document.querySelector('[data-consultorio-ficha]');if(!alvo||!e.ficha)return;
    const paciente=e.ficha.paciente.id,aba=alvo.dataset.consultorioFicha;
    try{
      if(aba==='dor'){const r=await api(`/posto/pacientes/${paciente}/evolucao-dor`);if(!alvo.isConnected)return;alvo.outerHTML=htmlDor(r);}
      else{const r=await api(`/posto/pacientes/${paciente}/avaliacoes?`+new URLSearchParams({...(e.escala?{instrumento:e.escala}:{}),todos:String(!!e.escalasTodas)}));if(!alvo.isConnected)return;e.avaliacoes=r;alvo.outerHTML=htmlAvaliacoes(r);ligarAvaliacoes();}
    }catch(falha){if(alvo.isConnected){alvo.removeAttribute('aria-busy');alvo.innerHTML=`<p class="erro" role="alert">${esc(falha.message)}</p><button class="secundario" data-consultorio="recarregar-aba">Tentar de novo</button>`;}}
  }

  function htmlDor(r){
    const cartoes=[['Dor inicial',r.dorInicial],['Dor atual',r.dorAtual],['Ganho acumulado',r.ganhoAcumulado],['Alívio médio por sessão',r.alivioMedio]];
    return `<div data-consultorio-dor><h2>Evolução da dor</h2><p>${esc(r.resumo)}</p>${r.linhas.length?`<div class="numeros-grade">${cartoes.map(([t,v])=>`<article class="numero-cartao"><h3>${esc(t)}</h3><strong>${esc(v)}</strong></article>`).join('')}</div>${r.tendencia?`<p class="${r.tendenciaPreocupa?'consultorio-aviso':'suave'}">${esc(r.tendencia)}</p>`:''}${r.temCurva?curva([{nome:'Dor antes da sessão',classe:'serie-antes',pontos:r.curvaAntes},{nome:'Dor depois da sessão',classe:'serie-depois',pontos:r.curvaDepois}],10):''}<div class="tabela-rolavel"><table class="consultorio-tabela"><caption class="sr-only">Dor por sessão (escala de 0 a 10)</caption><thead><tr><th scope="col">Sessão</th><th scope="col">Antes</th><th scope="col">Depois</th><th scope="col">Variação</th></tr></thead><tbody>${[...r.linhas].reverse().map(l=>`<tr><td>${esc(l.data)}</td><td>${esc(l.antes)}</td><td>${esc(l.depois)}</td><td${l.aliviou?' class="aliviou"':''}>${esc(l.variacao)}</td></tr>`).join('')}</tbody></table></div>`:''}</div>`;
  }

  function htmlAvaliacoes(r){
    const escolhido=r.instrumentos.find(i=>i.codigo===r.escolhido),l=r.leitura;
    // As respostas item a item já vêm com a ficha (as 25 mais recentes); a lista da API traz o escore e a faixa.
    const respostas=new Map((estado().ficha?.avaliacoes||[]).map(x=>[x.id,x.respostas||[]]));
    const detalhe=id=>respostas.get(id)?.length?`<details><summary>Respostas</summary><dl class="ficha-dados">${respostas.get(id).map(x=>`<div><dt>${esc(x.enunciado)}</dt><dd>${esc(x.opcaoRotulo)}</dd></div>`).join('')}</dl></details>`:'';
    return `<div data-consultorio-avaliacoes><div class="linha consultorio-aba-topo"><h2>Avaliações</h2>${r.podeAplicar&&r.instrumentos.length?'<button data-consultorio="aplicar-escala">Aplicar escala</button>':''}</div><p class="suave">${esc(r.resumo)}</p>
      ${r.instrumentos.length?`<div class="consultorio-barra"><label class="campo"><span>Escala</span><select id="escala-escolhida">${r.instrumentos.map(i=>`<option value="${esc(i.codigo)}" ${i.codigo===r.escolhido?'selected':''}>${esc(i.nome)}</option>`).join('')}</select></label><label class="opcao"><input id="escalas-todas" type="checkbox" ${r.todos?'checked':''}> Mostrar escalas de todas as especialidades</label></div>`:''}
      ${escolhido?`<p class="suave">${esc(escolhido.descricao)}</p>`:''}
      ${l?`<dl class="ficha-dados">${[['Primeira',l.primeira],['Atual',l.atual],['Diferença',l.ganho],['Faixa atual',l.faixa]].map(([t,v])=>`<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p>${esc(l.frase)}</p>${l.temCurva?curva([{nome:escolhido?.nome||'Escore',classe:'serie-depois',pontos:l.curva}],escolhido?.pontuacaoMaxima||10):''}`:''}
      <h3>Aplicadas</h3>${r.aplicadas.length?r.aplicadas.map(a=>`<article class="historico-item"><span class="selo">${esc(a.linha.data)}</span><h3>${esc(a.linha.instrumento)}</h3><p><strong>${esc(a.linha.pontuacao)}</strong> · ${esc(a.linha.faixa)}</p>${a.linha.temAlerta?`<p class="consultorio-aviso">${esc(a.linha.alerta)}</p>`:''}${a.linha.observacoes?`<p class="texto">${esc(a.linha.observacoes)}</p>`:''}${detalhe(a.linha.avaliacaoId)}${r.podeAplicar?`<button class="discreto" data-consultorio="cancelar-escala" data-id="${a.linha.avaliacaoId}">Cancelar aplicação feita por engano</button>`:''}</article>`).join(''):'<p class="suave">Nenhuma aplicação ainda.</p>'}
      <p class="suave consultorio-ressalva">${esc(r.ressalva)}</p></div>`;
  }

  function ligarAvaliacoes(){
    const e=estado(),recarregar=()=>executar(async()=>{e.avaliacoes=null;const painel=document.querySelector('[data-consultorio-avaliacoes]');if(painel)painel.outerHTML='<div data-consultorio-ficha="avaliacoes" aria-busy="true"><p class="suave">Carregando…</p></div>';await preencherFicha();});
    document.querySelector('#escala-escolhida')?.addEventListener('change',ev=>{e.escala=ev.target.value;recarregar();});
    document.querySelector('#escalas-todas')?.addEventListener('change',ev=>{e.escalasTodas=ev.target.checked;e.escala=null;recarregar();});
  }

  function aplicarEscala(){
    const e=estado(),r=e.avaliacoes,i=r?.instrumentos.find(x=>x.codigo===r.escolhido);if(!i)return;
    const paciente=e.ficha.paciente.id;
    dialogo(`Aplicar ${esc(i.nome)}`,`<p class="suave">${esc(i.janela)}</p><label class="campo"><span>Data da aplicação</span><input id="escala-data" type="date" required max="${hojeIso()}" value="${hojeIso()}"></label>${i.itens.map((x,n)=>`<fieldset class="escala-item" data-item="${esc(x.codigo)}"><legend>${n+1}. ${esc(x.enunciado)}</legend>${x.opcoes.map(o=>`<label class="opcao"><input type="radio" name="item-${esc(x.codigo)}" value="${o.valor}"> ${esc(o.rotulo)}</label>`).join('')}</fieldset>`).join('')}<label class="campo"><span>Observações (opcional)</span><textarea id="escala-obs" maxlength="2000" rows="3"></textarea></label><p class="suave">Fonte: ${esc(i.fonte)}</p>`,'<button class="secundario" data-fechar>Voltar</button><button id="gravar-escala">Gravar aplicação</button>');
    const caixa=document.querySelector('#dialogo');
    caixa.querySelectorAll('.escala-item input').forEach(input=>input.addEventListener('change',marcarDialogoSujo));
    document.querySelector('#gravar-escala').onclick=()=>executar(async()=>{
      const respostas={};caixa.querySelectorAll('.escala-item').forEach(f=>{const marcado=f.querySelector('input:checked');if(marcado)respostas[f.dataset.item]=Number(marcado.value);});
      const faltam=i.itens.length-Object.keys(respostas).length,data=document.querySelector('#escala-data').value;
      const aviso=t=>{document.querySelector('#erro-dialogo').textContent=t;};
      if(!data){aviso('Informe a data da aplicação.');return;}
      if(!Object.keys(respostas).length){aviso(`Responda ao menos um item de ${i.nome} antes de gravar.`);caixa.querySelector('.escala-item input')?.focus();return;}
      if(faltam&&!i.aceitaItemOmitido){aviso(`Falta responder ${faltam} ${faltam===1?'item':'itens'}. Esta escala não pontua com item em branco.`);caixa.querySelector('.escala-item:not(:has(input:checked)) input')?.focus();return;}
      const chave='escala-'+paciente;
      const resultado=await api(`/posto/pacientes/${paciente}/avaliacoes`,recibo(chave,{instrumentoCodigo:i.codigo,respostas,data,observacoes:document.querySelector('#escala-obs').value.trim()||null}));
      limparRecibo(chave);caixa.dataset.sujo='';caixa.close();
      await abrirFicha(paciente,'avaliacoes');
      toast(`${i.nome} gravada: ${resultado.pontuacao}${resultado.faixa?' · '+resultado.faixa:''}.`,true);
    });
  }

  function cancelarEscala(id){
    const e=estado(),a=e.avaliacoes?.aplicadas.find(x=>x.linha.avaliacaoId===id);if(!a)return;
    const paciente=e.ficha.paciente.id;
    dialogo('Cancelar aplicação',`<p>${esc(a.linha.instrumento)} de ${esc(a.linha.data)}: ${esc(a.linha.pontuacao)}. Ela sai da curva e desta lista e fica guardada no prontuário, com as respostas e este motivo.</p><label class="campo"><span>Motivo do cancelamento</span><textarea id="escala-motivo" required maxlength="500" rows="3" placeholder="Ex.: aplicada no paciente errado"></textarea></label>`,'<button class="secundario" data-fechar>Voltar</button><button id="confirmar-cancelamento" class="perigo-solido">Cancelar aplicação</button>');
    document.querySelector('#confirmar-cancelamento').onclick=()=>executar(async()=>{
      const motivo=document.querySelector('#escala-motivo').value.trim();
      if(!motivo){document.querySelector('#erro-dialogo').textContent='Informe o motivo do cancelamento.';document.querySelector('#escala-motivo').focus();return;}
      const chave='cancelar-escala-'+id;
      await api(`/posto/pacientes/${paciente}/avaliacoes/${id}/cancelar`,recibo(chave,{versao:a.versao,motivo}));
      limparRecibo(chave);const caixa=document.querySelector('#dialogo');caixa.dataset.sujo='';caixa.close();
      await abrirFicha(paciente,'avaliacoes');toast('Aplicação cancelada. Ela fica guardada no prontuário, fora da curva.',true);
    });
  }

  const telas={semana,prontuarios,exames,medicamentos,numeros};
  document.querySelector('#conteudo').addEventListener('click',ev=>{
    const b=ev.target.closest('[data-consultorio]');if(!b||b.disabled)return;const a=b.dataset.consultorio,id=Number(b.dataset.id);
    if(a==='semana')executar(()=>semana(b.dataset.data||undefined));
    else if(a==='prontuarios')executar(()=>prontuarios(b.dataset.filtro));
    else if(a==='numeros')executar(()=>numeros(b.dataset.periodo));
    else if(a==='ficha')sairDaTela(()=>ficha(id,b.dataset.destino||'resumo'));
    else if(a==='escrever')sairDaTela(()=>abrirAtendimento(id));
    else if(a==='voltar')sairDaTela(voltar);
    else if(a==='medicamento')formularioMedicamento(b.dataset.indice===undefined?null:estado().medicamentos?.[Number(b.dataset.indice)]);
    else if(a==='aplicar-escala')aplicarEscala();
    else if(a==='cancelar-escala')cancelarEscala(id);
    else if(a==='recarregar-aba')executar(preencherFicha);
  });
  return {...telas,preencherFicha,voltar};
}
