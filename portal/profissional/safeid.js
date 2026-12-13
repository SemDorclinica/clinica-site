// SafeID (Safeweb, certificado A3 em nuvem): retirado em 01/10/2026 e de volta em 27/10/2026,
// a pedido da clínica, ao lado do A1. O médico escolhe o método na hora de assinar.
// Vale só para receitas e documentos clínicos; infusão (prescrição, folha de execução e
// enfermagem) continua exclusivamente com A1.
// Somente a URL de autorização e o identificador opaco chegam ao navegador. O retorno da Safeweb
// passa pela API (/safeid/retorno), que devolve o tablet a /profissional/?assinatura=<id>;
// a assinatura exige a sessão original e a confirmação explícita em POST protegido.
const enderecosSafeweb=['pscsafeweb.safewebpss.com.br','pscsafeweb-homologacao.safewebpss.com.br'];

export const safeIdDisponivel=(e,tipo)=>tipo==='documento'&&e.safeid===true;
export const podeAssinar=(e,tipo)=>e.a1?.habilitado===true||safeIdDisponivel(e,tipo);

export function criarSafeId({api,confirmar,dialog,executar,toast,avisar,estado,reabrir,acessoAtual,aposAssinar}) {
  async function carregar() {
    const e=estado(),acesso=acessoAtual();e.safeid=false;
    if(!e.permissoes?.prescrever)return false;
    // API sem a rota (ou com o SafeID desligado) não pode impedir a entrada no consultório;
    // já a perda do acesso (401/403 encerra a sessão na tela) continua interrompendo a entrada.
    try {e.safeid=(await api('/clinico/safeid'))?.habilitado===true;}
    catch(erro) {if(acessoAtual()!==acesso)throw erro;e.safeid=false;}
    return e.safeid;
  }
  const chave='consultorio-safeid-pendente';
  function pendente(){
    try{
      const p=JSON.parse(localStorage.getItem(chave));
      if(p && typeof p.id==='string' && p.em<=Date.now() && Date.now()-p.em<300000)return p.id;
      if(p)localStorage.removeItem(chave);
    }catch{}
    return null;
  }
  function guardar(id){
    try{localStorage.setItem(chave,JSON.stringify({id,em:Date.now()}));}catch{}
  }
  function esquecer(id){
    try{if(pendente()===id)localStorage.removeItem(chave);}catch{}
  }
  let retomando=false;
  function oferecerCancelamento(id){
    const cancelar=document.createElement('button');
    cancelar.className='secundario';
    cancelar.textContent='Cancelar autorização';
    cancelar.onclick=()=>executar(async()=>{
      await api('/clinico/safeid/'+encodeURIComponent(id)+'/cancelar',{});
      esquecer(id);
      dialog.close();
      toast('Autorização cancelada. O documento permanece sem assinatura.');
    });
    dialog.querySelector('footer').prepend(cancelar);
  }
  async function autorizar(tipo,id,agenda) {
    if(!safeIdDisponivel(estado(),tipo))throw new Error('O SafeID está disponível somente para receitas e documentos clínicos.');
    let r;
    try{r=await api(`/clinico/atendimentos/${agenda}/${tipo}/${id}/safeid`,{confirmouAlergia:true});}
    catch(e){
      if(e.status!==409)throw e;
      const anterior=await api('/clinico/safeid/pendente');
      if(!anterior?.id)throw e;
      guardar(anterior.id);
      return retomar(anterior.id);
    }
    let url;
    try {url=new URL(r?.url);} catch {throw new Error('Endereço de autorização indisponível.');}
    if(url.protocol!=='https:'||!enderecosSafeweb.includes(url.hostname))throw new Error('Endereço de autorização indisponível.');
    // A assinatura é do Consultório: a volta fica aqui, mesmo que a gestão tenha deixado a marca dela nesta aba.
    try{sessionStorage.removeItem('gestao-assinatura-safeid');}catch{}
    if(typeof r.id==='string')guardar(r.id);
    location.assign(url.href);
  }
  async function retomar(id){
    if(!id||retomando)return;
    retomando=true;
    const acesso=acessoAtual();
    try{
      const caminho='/clinico/safeid/'+encodeURIComponent(id);
      let a;
      try{a=await api(caminho);}
      catch(e){if([401,403,404,410].includes(e.status))esquecer(id);throw e;}
      if(acesso!==acessoAtual())return;
      const voltar=()=>reabrir(a.tipo,a.documento,a.agendamento,a.pacienteId);
      await voltar();
      if(acesso!==acessoAtual())return;
      if(a.situacao==='aguardando'||a.situacao==='assinando'){
        confirmar('Aguardando autorização no SafeID','Documento '+Number(a.documento)+'. Volte ao aplicativo para autorizar. Se já autorizou, verifique a situação.',()=>retomar(id),'Verificar');
        if(a.situacao==='aguardando')oferecerCancelamento(id);
        return;
      }
      if(a.situacao!=='autorizado'){
        esquecer(id);
        if(dialog.open)dialog.close();
        if(a.situacao==='concluido'){toast('Documento assinado com SafeID e arquivado.',true);await aposAssinar?.(a.tipo,a.documento);}
        else avisar('A autorização do SafeID não foi concluída ou expirou. Confira o documento antes de assinar novamente.');
        return;
      }
      confirmar('Confirmar assinatura','A autorização do SafeID foi recebida para o documento '+Number(a.documento)+'. Confirme para assinar e arquivar o documento.',async()=>{
        await api(caminho+'/concluir',{});
        esquecer(id);
        try {await voltar();}
        catch {toast('Documento assinado com SafeID e arquivado. Não foi possível atualizar a tela; reabra o atendimento para consultar o PDF.',true);return;}
        toast('Documento assinado com SafeID e arquivado.',true);
        await aposAssinar?.(a.tipo,a.documento);
      },'Assinar e arquivar');
      oferecerCancelamento(id);
    }finally{retomando=false;}
  }
  return {carregar,autorizar,retomar,pendente};
}
