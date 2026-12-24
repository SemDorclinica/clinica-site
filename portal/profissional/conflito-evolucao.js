// D255 (homologação 23/12/2026): a gestão gravou a mesma sessão antes, e o posto só dizia "já foi concluído".
// A saída jogava fora o que a pessoa escreveu. Aqui ela vê o texto gravado ao lado do dela e copia ou junta antes de sair.
const UNICOS=new Set(['cidSessao','evaAntes','evaDepois']);
const limpo=v=>String(v??'').trim();
/** Os campos em que os dois registros diferem, na ordem da tela. */
export function camposDiferentes(rotulos,gravada,minha){
  return rotulos.filter(([k])=>limpo(gravada?.[k])!==limpo(minha?.[k])).map(([k,t])=>({k,t,gravado:limpo(gravada?.[k]),meu:limpo(minha?.[k])}));
}
/** Junta sem apagar nada: só um lado mudou, vale o que mudou; os dois mudaram, o meu entra depois do gravado. */
export function juntarTexto(base,gravado,meu){
  const b=limpo(base),g=limpo(gravado),m=limpo(meu);
  if(g===m||m===b||g.includes(m))return g;
  if(g===b||m.includes(g))return m;
  const novo=b&&m.startsWith(b)?m.slice(b.length).trim():m;
  return novo?g+'\n\n'+novo:g;
}
function juntarMapa(gravado,meu){
  if(!meu?.pontos?.length&&!limpo(meu?.observacoes))return gravado??meu??null;
  if(!gravado)return meu;
  const chave=p=>[p.face,p.x,p.y,p.nome].join('|'),tem=new Set((gravado.pontos||[]).map(chave));
  return {...gravado,pontos:[...(gravado.pontos||[]),...(meu.pontos||[]).filter(p=>!tem.has(chave(p)))],observacoes:juntarTexto('',gravado.observacoes,meu.observacoes)};
}
export function juntarEvolucoes(rotulos,base,gravada,minha){
  const junta={...structuredClone(minha),id:gravada.id,versao:gravada.versao};
  let conferir=false;
  for(const [k]of rotulos){
    if(!UNICOS.has(k)){junta[k]=juntarTexto(base?.[k],gravada[k],minha[k]);continue;}
    // CID e dor têm um valor só: se os dois lados mudaram, fica o gravado e a pessoa confere.
    const b=limpo(base?.[k]),g=limpo(gravada[k]),m=limpo(minha[k]);
    if(m===b||g===m)junta[k]=gravada[k];
    else if(g!==b){junta[k]=gravada[k];conferir=true;}
  }
  junta.mapa=juntarMapa(gravada.mapa,minha.mapa);
  return {junta,conferir};
}
export function textoParaCopiar(diferentes){
  const meus=diferentes.filter(d=>d.meu);
  return meus.length===1&&meus[0].k==='textoEvolucao'?meus[0].meu:meus.map(d=>d.t+':\n'+d.meu).join('\n\n');
}
export function criarConflitoEvolucao({estado,api,esc,campos,dialogo,dialog,executar,renderizar,reabrir,toast}){
  const rotulos=[['textoEvolucao','Evolução'],...campos,['cidSessao','CID'],['evaAntes','Dor antes'],['evaDepois','Dor depois']];
  const frase=()=>{const c=estado().conflito;return c?c.concluido?'Esta sessão já foi concluída com outro texto. O seu ainda não foi gravado.':'Esta sessão mudou em outro acesso. O seu texto ainda não foi gravado.':'';};
  /** Trata a recusa do Salvar. Devolve true quando era outro texto gravado (e a comparação já está na tela). */
  async function tratar(e,id){
    if(e.status!==409)return false;
    const atual=await api('/clinico/atendimentos/'+id).catch(()=>null),s=estado();
    if(s.registro?.agendamento.id!==id)return false;
    const gravada=e.versaoAtual??atual?.evolucao??null,base=s.registro.evolucao;
    const concluido=atual?!!atual.agendamento.finalizado&&!atual.agendamento.evolucaoQueFalta:/concluíd/i.test(e.message||'');
    if(!concluido&&(!gravada||gravada.id===base?.id&&gravada.versao===base?.versao))return false;
    // Quem não escreveu nada não tem o que perder: a tela passa a mostrar o que está gravado.
    if(atual&&!camposDiferentes(rotulos,base,s.rascunho).length&&JSON.stringify(base?.mapa??null)===JSON.stringify(s.rascunho.mapa??null)){await reabrir(id);toast('Esta sessão mudou em outro acesso. Este é o registro gravado.');return true;}
    s.conflito={concluido,gravada,atual};renderizar();abrir();return true;
  }
  function abrir(sair){
    const s=estado(),c=s.conflito;if(!c)return;
    const diferentes=camposDiferentes(rotulos,c.gravada,s.rascunho),podeJuntar=!c.concluido&&!!c.gravada;
    const mapaDiferente=JSON.stringify(c.gravada?.mapa??null)!==JSON.stringify(s.rascunho.mapa??null);
    const lado=(titulo,texto)=>`<div><strong>${titulo}</strong><p class="texto${texto?'':' suave'}">${texto?esc(texto):'Em branco'}</p></div>`;
    const orientacao=c.concluido?s.gestao?'O seu texto não foi gravado. Para completar o registro, copie o seu texto e abra esta sessão na gestão.':'O seu texto não foi gravado. Copie antes de sair.'
      :'O seu texto ainda não foi gravado. Junte os dois e salve, ou copie o seu.';
    dialogo(c.concluido?'Esta sessão já foi concluída':'Esta sessão mudou em outro acesso',
      `<p>${orientacao}</p><div class="comparacao">${diferentes.map(d=>`<section><h3>${esc(d.t)}</h3><div class="grade">${lado('Gravado',d.gravado)}${lado('Seu texto',d.meu)}</div></section>`).join('')}${mapaDiferente?'<p class="suave">O mapa corporal também está diferente.</p>':''}</div>`,
      `${sair?'<button class="secundario" id="sair-sem-texto">Sair sem o meu texto</button>':podeJuntar?'':'<button class="secundario" data-fechar>Voltar</button>'}<button ${podeJuntar?'class="secundario"':''} id="copiar-meu-texto">Copiar meu texto</button>${podeJuntar?'<button id="juntar-textos">Juntar os dois</button>':''}`);
    // Fechada a janela, o caminho de volta fica à vista e com o foco: no celular o aviso está no fim da folha.
    dialog.addEventListener('close',()=>{if(estado().conflito)document.querySelector('[data-acao="ver-conflito"]')?.focus();},{once:true});
    const copiar=dialog.querySelector('#copiar-meu-texto'),deixar=dialog.querySelector('#sair-sem-texto');
    copiar.disabled=!diferentes.some(d=>d.meu);
    copiar.onclick=async()=>{
      const aviso=dialog.querySelector('#erro-dialogo');aviso.textContent='';
      try{if(!navigator.clipboard?.writeText)throw new Error('sem área de transferência');await navigator.clipboard.writeText(textoParaCopiar(diferentes));copiar.textContent='Texto copiado';if(deixar)deixar.textContent='Sair';}
      catch{const alvo=[...dialog.querySelectorAll('.comparacao .grade>div:last-child .texto:not(.suave)')][0],selecao=getSelection();if(alvo){selecao.selectAllChildren(alvo);alvo.scrollIntoView({block:'nearest'});}aviso.textContent='Não foi possível copiar daqui. O seu texto está selecionado: use Copiar no menu do aparelho.';}
    };
    if(deixar)deixar.onclick=()=>executar(async()=>{s.alterado=false;s.conflito=null;await sair();if(deixar.isConnected)dialog.close();});
    const juntar=dialog.querySelector('#juntar-textos');
    if(juntar)juntar.onclick=()=>{
      const {junta,conferir}=juntarEvolucoes(rotulos,s.registro.evolucao,c.gravada,s.rascunho);
      if(c.atual)s.registro=c.atual;
      s.registro.evolucao=structuredClone(c.gravada);s.rascunho=junta;s.conflito=null;s.alterado=true;s.aba='evolucao';s.detalhesAbertos=null;
      dialog.close();renderizar();toast(conferir?'Textos juntos. No CID e na dor ficou o valor gravado: confira e salve.':'Textos juntos. Revise e salve.');
    };
  }
  return {tratar,abrir,frase};
}
