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
  const chave='safeid-pendente', origem='consultorio-safeid-inicio';
  function ler(){
    try{
      const p=JSON.parse(localStorage.getItem(chave));
      if(p && typeof p.id==='string' && p.em<=Date.now() && Date.now()-p.em<300000)return p;
      if(p)localStorage.removeItem(chave);
      localStorage.removeItem(origem);
    }catch{}
    return null;
  }
  function pendente(){
    const p=ler();
    try{return p && String(p.em)===localStorage.getItem(origem)?p.id:null;}catch{return null;}
  }
  function esquecer(id){
    try{if(ler()?.id===id){localStorage.removeItem(chave);localStorage.removeItem(origem);}}catch{}
  }
  function destino(valor){
    let url;
    try{url=new URL(valor);}catch{throw new Error('Endereço de autorização indisponível.');}
    if(url.protocol!=='https:'||!enderecosSafeweb.includes(url.hostname))throw new Error('Endereço de autorização indisponível.');
    return url.href;
  }
  function sair(botao,url){
    if(botao.dataset.saindo)return;
    const endereco=destino(url);
    botao.dataset.saindo='1';
    try{location.assign(endereco);}catch(e){delete botao.dataset.saindo;throw e;}
  }
  let retomando=false;
  function oferecerDesistencia(id,continuar=false){
    const desistir=document.createElement('button');
    desistir.className='secundario';
    desistir.textContent='Desistir';
    desistir.onclick=()=>executar(async()=>{
      esquecer(id);
      dialog.close();
      toast('Retomada removida neste aparelho. A autorização expira em até 5 minutos.');
    });
    const rodape=dialog.querySelector('footer');
    rodape.prepend(desistir);
    const p=ler();
    if(continuar&&p?.id===id&&p.url){
      const seguir=document.createElement('button');
      seguir.className='secundario';
      seguir.textContent='Continuar no SafeID';
      seguir.onclick=()=>executar(async()=>sair(seguir,p.url));
      rodape.prepend(seguir);
    }
  }
  async function autorizar(tipo,id,agenda,botao) {
    if(botao.dataset.saindo)return;
    if(!safeIdDisponivel(estado(),tipo))throw new Error('O SafeID está disponível somente para receitas e documentos clínicos.');
    let r;
    try{r=await api(`/clinico/atendimentos/${agenda}/${tipo}/${id}/safeid`,{confirmouAlergia:true});}
    catch(e){
      if(e.status!==409)throw e;
      const anterior=ler();
      if(!anterior)throw e;
      if(!pendente()){location.assign('/gestao/?assinatura='+encodeURIComponent(anterior.id));return;}
      return retomar(anterior.id);
    }
    const url=destino(r?.url);
    try{sessionStorage.removeItem('gestao-assinatura-safeid');}catch{}
    if(typeof r.id==='string'){
      const numero=estado().registro?.documentos?.find(d=>d.id===id)?.numero||null;
      const em=Date.now();
      try{
        localStorage.setItem(origem,String(em));
        localStorage.setItem(chave,JSON.stringify({id:r.id,url,documento:id,numero,em}));
      }catch{}
    }
    sair(botao,url);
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
      const numero=estado().registro?.documentos?.find(d=>d.id===a.documento)?.numero||Number(a.documento);
      if(a.situacao==='aguardando'||a.situacao==='assinando'){
        confirmar('Aguardando autorização no SafeID','Documento '+numero+'. Volte ao aplicativo para autorizar. Se já autorizou, verifique a situação.',()=>retomar(id),'Verificar');
        if(a.situacao==='aguardando')oferecerDesistencia(id,true);
        return;
      }
      if(a.situacao!=='autorizado'){
        esquecer(id);
        if(dialog.open)dialog.close();
        if(a.situacao==='concluido'){toast('Documento assinado com SafeID e arquivado.',true);await aposAssinar?.(a.tipo,a.documento);}
        else avisar('A autorização do SafeID não foi concluída ou expirou. Confira o documento antes de assinar novamente.');
        return;
      }
      confirmar('Confirmar assinatura','A autorização do SafeID foi recebida para o documento '+numero+'. Confirme para assinar e arquivar o documento.',async()=>{
        await api(caminho+'/concluir',{});
        esquecer(id);
        try {await voltar();}
        catch {toast('Documento assinado com SafeID e arquivado. Não foi possível atualizar a tela; reabra o atendimento para consultar o PDF.',true);return;}
        toast('Documento assinado com SafeID e arquivado.',true);
        await aposAssinar?.(a.tipo,a.documento);
      },'Assinar e arquivar');
      oferecerDesistencia(id);
    }finally{retomando=false;}
  }
  return {carregar,autorizar,retomar,pendente};
}
