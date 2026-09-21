// Uma data e sessão, várias observações. O servidor grava o conjunto atomicamente.
export async function abrirObservacoesEnfermagem({paciente,sessaoEscolhida,hoje,campo,area,val,formulario,fluxo,salvar}){
  const sinais=[['pressaoSistolica','Pressão sistólica'],['pressaoDiastolica','Pressão diastólica'],['frequenciaCardiaca','Frequência cardíaca'],['frequenciaRespiratoria','Frequência respiratória'],['temperatura','Temperatura'],['saturacaoOxigenio','Saturação de oxigênio'],['dor','Dor (0 a 10)']];
  let sequencia=0;
  formulario('Registrar evolução de enfermagem',
    `${campo('en-data','Data da observação',sessaoEscolhida?.dataHora.slice(0,10)||hoje(),'date','required')}${fluxo.sessao()}
    <p>Registre cada observação com seu horário. Sua identificação e conselho acompanham cada registro.</p>
    <div id="en-observacoes"></div><button type="button" class="secundario" id="en-adicionar">Adicionar horário e evolução</button>
    <p id="en-contagem" class="suave" role="status" aria-live="polite"></p>`,async()=>{
      const observacoes=[];
      for(const bloco of document.querySelectorAll('[data-observacao]')){
        const prefixo=bloco.dataset.observacao;
        const item={hora:val(prefixo+'hora'),texto:val(prefixo+'texto').trim(),intercorrencia:bloco.querySelector('[type=checkbox]').checked,
          sinais:Object.fromEntries(sinais.map(([k])=>[k,val(prefixo+k)===''?null:Number(val(prefixo+k))])),alergiaObservada:val(prefixo+'alergia').trim()||null,
          negaAlergia:bloco.querySelector('[data-nega]').getAttribute('aria-pressed')==='true'};
        if(!item.hora&&!item.texto&&!item.intercorrencia&&!item.alergiaObservada&&!item.negaAlergia&&Object.values(item.sinais).every(v=>v===null))continue;
        if(!item.hora||!item.texto)throw new Error(`Preencha a hora e a evolução da ${bloco.querySelector('legend').textContent.toLowerCase()}.`);
        item.hora+=':00';observacoes.push(item);
      }
      if(!observacoes.length)throw new Error('Preencha pelo menos uma hora e evolução.');
      await salvar(`/posto/pacientes/${paciente}/enfermagem/observacoes`,'observacoes-enfermagem-'+paciente,
        {data:val('en-data'),agendamentoId:fluxo.vinculo(),observacoes},paciente,'enfermagem');
    },'Salvar sessão');
  const lista=document.querySelector('#en-observacoes'),adicionar=document.querySelector('#en-adicionar');
  document.querySelector('#editar-ficha').addEventListener('input',()=>{document.querySelector('#erro-dialogo').textContent='';});
  function atualizar(){
    const blocos=[...lista.children];
    blocos.forEach((b,i)=>{
      b.querySelector('legend').textContent=`Observação ${i+1}`;
      b.querySelector('[data-remover]').disabled=blocos.length===1;
      b.querySelector('[data-remover]').setAttribute('aria-label',`Remover observação ${i+1}`);
    });
    adicionar.disabled=blocos.length>=20;
    document.querySelector('#en-contagem').textContent=`${blocos.length} horário(s) disponível(is). Blocos inteiramente vazios não serão gravados.`;
  }
  function acrescentar(focar=true){
    if(lista.children.length>=20)return;
    const prefixo=`en-${++sequencia}-`,b=document.createElement('fieldset');
    b.className='historico-item observacao-enfermagem';b.dataset.observacao=prefixo;
    b.innerHTML=`<legend></legend>${campo(prefixo+'hora','Hora da observação','','time')}${area(prefixo+'texto','Evolução de enfermagem','',4000)}
      <label class="check"><input type="checkbox" id="${prefixo}intercorrencia">Houve intercorrência</label>
      <div class="alergia-observacao">${campo(prefixo+'alergia','Alergia observada (opcional)','','text','maxlength="300"')}<button type="button" class="secundario" data-nega aria-pressed="false" aria-label="Nega alergia">Nega</button></div>
      <p class="suave" data-nega-aviso hidden>Nega alergia nesta observação. Alergias já cadastradas permanecem no prontuário.</p>
      <details class="detalhes"><summary>Sinais vitais (opcionais)</summary><div class="grade">${sinais.map(([k,t])=>campo(prefixo+k,t,'','number',`step="${k==='temperatura'?'0.1':'1'}"`)).join('')}</div></details>
      <button type="button" class="discreto" data-remover>Remover horário</button>`;
    lista.append(b);
    const nega=b.querySelector('[data-nega]'),alergia=b.querySelector('#'+prefixo+'alergia');let alergiaDigitada='';
    nega.onclick=()=>{
      const marcado=nega.getAttribute('aria-pressed')!=='true';nega.setAttribute('aria-pressed',String(marcado));
      if(marcado){alergiaDigitada=alergia.value;alergia.value='';}else{alergia.value=alergiaDigitada;}
      alergia.disabled=marcado;b.querySelector('[data-nega-aviso]').hidden=!marcado;
      document.querySelector('#erro-dialogo').textContent='';
    };
    b.querySelector('[data-remover]').onclick=()=>{
      if((nega.getAttribute('aria-pressed')==='true'||[...b.querySelectorAll('input,textarea')].some(el=>el.type==='checkbox'?el.checked:el.value.trim()))&&!window.confirm('Remover esta observação ainda não salva?'))return;
      b.remove();atualizar();adicionar.focus();
    };
    atualizar();if(focar)b.querySelector('input').focus();
  }
  acrescentar(false);acrescentar(false);adicionar.onclick=()=>acrescentar();
  await fluxo.carregarSessoes(paciente,'en-data');
  if(sessaoEscolhida)document.querySelector('#en-sessao').value=String(sessaoEscolhida.id);
}
