// A reserva pertence a esta tela; outra aba, inclusive do mesmo usuário, não a assume.
export function reservarTelaEnfermagem({paciente,api,form,onChange}){
  const editorId=crypto.randomUUID(),url=`/posto/pacientes/${paciente}/enfermagem/edicao`;
  let agendamento=0,ativa=false,encerrada=false,fila=Promise.resolve(),mensagem='Escolha a sessão para iniciar a edição.';
  const publicar=()=>{if(!encerrada&&form.isConnected)onChange({ativa,mensagem});};
  async function liberar(id){if(id)try{await api(url,{agendamentoId:id,editorId,liberar:true});}catch{ /* Expira no servidor se a conexão já terminou. */ }}
  async function atualizar(){
    if(encerrada)return;
    const select=form.querySelector('#en-sessao');
    const proximo=select&&!select.disabled?Number(select.value):0;
    if(proximo!==agendamento){ativa=false;await liberar(agendamento);agendamento=proximo;}
    if(!agendamento){ativa=false;mensagem='Escolha a sessão para iniciar a edição.';publicar();return;}
    try{
      await api(url,{agendamentoId:agendamento,editorId});
      if(encerrada){await liberar(agendamento);return;}
      ativa=true;mensagem='Edição de enfermagem reservada para esta tela.';
    }catch(e){ativa=false;mensagem=e.message;}
    publicar();
  }
  function renovar(){fila=fila.then(atualizar,atualizar);return fila;}
  const mudar=()=>{ativa=false;publicar();void renovar();};
  form.querySelector('#en-sessao').addEventListener('change',mudar);
  form.querySelector('#en-data').addEventListener('change',mudar);
  const timer=setInterval(()=>{if(form.isConnected)void renovar();else encerrar();},25000);
  const observer=new MutationObserver(()=>{if(!form.isConnected)encerrar();});
  observer.observe(form.parentElement.parentElement.parentElement,{childList:true,subtree:true});
  function encerrar(){if(encerrada)return fila;encerrada=true;clearInterval(timer);observer.disconnect();fila=fila.then(()=>liberar(agendamento),()=>liberar(agendamento));return fila;}
  return {editorId,renovar,encerrar,async conferir(){await renovar();if(!ativa)throw new Error(mensagem);}};
}
