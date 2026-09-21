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
          sinais:Object.fromEntries(sinais.map(([k])=>[k,val(prefixo+k)===''?null:Number(val(prefixo+k))])),alergiaObservada:val(prefixo+'alergia').trim()||null};
        if(!item.hora&&!item.texto&&!item.intercorrencia&&!item.alergiaObservada&&Object.values(item.sinais).every(v=>v===null))continue;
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
      <details class="detalhes"><summary>Sinais vitais e alergia (opcionais)</summary><div class="grade">${sinais.map(([k,t])=>campo(prefixo+k,t,'','number',`step="${k==='temperatura'?'0.1':'1'}"`)).join('')}</div>${campo(prefixo+'alergia','Alergia observada (opcional)','','text','maxlength="300"')}</details>
      <button type="button" class="discreto" data-remover>Remover horário</button>`;
    lista.append(b);
    b.querySelector('[data-remover]').onclick=()=>{
      if([...b.querySelectorAll('input,textarea')].some(el=>el.type==='checkbox'?el.checked:el.value.trim())&&!window.confirm('Remover esta observação ainda não salva?'))return;
      b.remove();atualizar();adicionar.focus();
    };
    atualizar();if(focar)b.querySelector('input').focus();
  }
  acrescentar(false);acrescentar(false);adicionar.onclick=()=>acrescentar();
  await fluxo.carregarSessoes(paciente,'en-data');
  if(sessaoEscolhida)document.querySelector('#en-sessao').value=String(sessaoEscolhida.id);
}
