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

export function criarSafeId({api,confirmar,toast,avisar,estado,reabrir,acessoAtual,aposAssinar}) {
  async function carregar() {
    const e=estado(),acesso=acessoAtual();e.safeid=false;
    if(!e.permissoes?.prescrever)return false;
    // API sem a rota (ou com o SafeID desligado) não pode impedir a entrada no consultório;
    // já a perda do acesso (401/403 encerra a sessão na tela) continua interrompendo a entrada.
    try {e.safeid=(await api('/clinico/safeid'))?.habilitado===true;}
    catch(erro) {if(acessoAtual()!==acesso)throw erro;e.safeid=false;}
    return e.safeid;
  }
  async function autorizar(tipo,id,agenda) {
    if(!safeIdDisponivel(estado(),tipo))throw new Error('O SafeID está disponível somente para receitas e documentos clínicos.');
    const r=await api(`/clinico/atendimentos/${agenda}/${tipo}/${id}/safeid`,{confirmouAlergia:true});
    let url;
    try {url=new URL(r?.url);} catch {throw new Error('Endereço de autorização indisponível.');}
    if(url.protocol!=='https:'||!enderecosSafeweb.includes(url.hostname))throw new Error('Endereço de autorização indisponível.');
    // A assinatura é do Consultório: a volta fica aqui, mesmo que a gestão tenha deixado a marca dela nesta aba.
    try{sessionStorage.removeItem('gestao-assinatura-safeid');}catch{}
    location.assign(url.href);
  }
  async function retomar(id) {
    const a=await api('/clinico/safeid/'+encodeURIComponent(id));
    const voltar=()=>reabrir(a.tipo,a.documento,a.agendamento,a.pacienteId);
    await voltar();
    if(a.situacao==='concluido'){toast('Documento assinado com SafeID e arquivado.',true);await aposAssinar?.(a.tipo,a.documento);return;}
    if(a.situacao!=='autorizado'){avisar('A autorização do SafeID não foi concluída ou expirou. Confira o documento antes de assinar novamente.');return;}
    confirmar('Confirmar assinatura','A autorização do SafeID foi recebida. Confirme para assinar e arquivar o documento.',async()=>{
      await api('/clinico/safeid/'+encodeURIComponent(id)+'/concluir',{});
      try {await voltar();}
      catch {toast('Documento assinado com SafeID e arquivado. Não foi possível atualizar a tela; reabra o atendimento para consultar o PDF.',true);return;}
      toast('Documento assinado com SafeID e arquivado.',true);
      await aposAssinar?.(a.tipo,a.documento);
    },'Assinar e arquivar');
  }
  return {carregar,autorizar,retomar};
}
