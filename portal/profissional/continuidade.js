export const continuidadeAtiva=e=>e.permissoes?.continuidadeSemAssinatura===true;

export function botaoLiberacao(p,e){
  const infusao=p.classe==='infusao'||p.itens&&p.situacao;
  if(!continuidadeAtiva(e)||!e.permissoes?.prescrever||!infusao||p.assinadoEm||p.assinadaEm||p.liberadaSemAssinaturaEm||p.canceladaEm||p.situacao==='Devolvida')return '';
  if(!(p.proprio||p.podeValidarMedico)||!(p.situacao==='Rascunho'||p.origemEnfermagem))return '';
  return `<button data-continuidade="liberar" data-id="${Number(p.id)}">${p.origemEnfermagem?'Registrar avaliação sem A1':'Liberar para enfermagem sem A1'}</button>`;
}

export function criarContinuidade({estado,api,recibo,esc,dialogo,executar,toast,recarregar}){
  document.querySelector('#conteudo').addEventListener('click',ev=>{
    const b=ev.target.closest('[data-continuidade]');if(!b)return;
    const id=Number(b.dataset.id);if(!Number.isSafeInteger(id)||id<=0)return;
    executar(async()=>{
      if(b.dataset.continuidade==='concluir'){
        const p=estado().infusao;
        await api(`/posto/infusoes/${id}/concluir-sem-assinatura`,recibo('continuidade-execucao-'+id,{versao:p.versao}));
        await recarregar(id);toast('Execução salva sem assinatura digital. A impressão está disponível.',true);return;
      }
      const r=await api(`/posto/infusoes/${id}/liberacao`);
      dialogo('Liberar registro sem assinatura digital',`<p><strong>${esc(r.numero)} · ${esc(r.paciente)}</strong></p><p>Revise a prescrição. A liberação ficará registrada em sua conta, sem assinatura digital.</p>${r.alertas.map(a=>`<p class="alergias">${esc(a)}</p>`).join('')}<label class="check"><input id="continuidade-revisada" type="checkbox">Revisei a prescrição e os alertas de alergia e confirmo a liberação.</label>`, '<button class="secundario" data-fechar>Voltar</button><button id="continuidade-confirmar">Salvar e liberar sem A1</button>');
      const confirmar=document.querySelector('#continuidade-confirmar');
      confirmar.onclick=()=>executar(async()=>{
        if(!document.querySelector('#continuidade-revisada')?.checked)throw new Error('Confirme a revisão da prescrição e das alergias.');
        confirmar.disabled=true;
        try{
          await api(`/posto/infusoes/${id}/liberar`,recibo('continuidade-liberar-'+id,{versao:r.versao,confirmouAlergia:true}));
          document.querySelector('#dialogo').close();
          await recarregar(id);toast('Registro liberado e salvo sem assinatura digital.',true);
        }finally{if(confirmar.isConnected)confirmar.disabled=false;}
      });
    });
  });
}
