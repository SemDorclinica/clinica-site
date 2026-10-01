export function criarA1({api,dialogo,executar,esc,dia,toast,estado,concluido}) {
  async function carregar() {
    const dados=await api('/clinico/a1');
    estado().a1=dados;
    document.querySelector('#meu-certificado').hidden=!dados.habilitado;
    return dados;
  }
  async function gerenciar() {
    const janela=document.querySelector('#dialogo'),anterior=janela.firstElementChild,aberto=janela.open;
    const dados=await carregar();
    if(janela.firstElementChild!==anterior||janela.open!==aberto)return;
    if(!dados.habilitado)throw new Error('O A1 ainda não está habilitado neste portal.');
    dialogo('Meu certificado A1',`${dados.cadastrado?`<p><strong>${esc(dados.titular)}</strong><br>Validade: ${dia(dados.validoAte)}</p>`:'<p>Nenhum certificado cadastrado para sua conta.</p>'}<p>Envie seu e-CPF A1. O arquivo ficará criptografado no portal. A senha será solicitada a cada assinatura e não ficará salva.</p><label class="campo"><span>Arquivo A1 (.pfx ou .p12, até 128 KB)</span><input id="a1-arquivo" type="file" accept=".pfx,.p12"></label><label class="campo"><span>Senha do certificado</span><input id="a1-senha" type="password" autocomplete="off" maxlength="200"></label><label class="check"><input id="a1-consentiu" type="checkbox">Autorizo a guarda protegida do meu certificado para uso por mim neste portal.</label><p id="a1-erro" role="alert"></p>`,`${dados.cadastrado?'<button class="discreto" id="a1-remover">Remover do portal</button>':''}<button class="secundario" data-fechar>Voltar</button><button id="a1-cadastrar">${dados.cadastrado?'Substituir certificado':'Cadastrar certificado'}</button>`);
    const tela=document.querySelector('#a1-arquivo');
    document.querySelector('#a1-cadastrar').onclick=()=>executar(async()=>{
      const senhaEl=document.querySelector('#a1-senha'),erro=document.querySelector('#a1-erro');
      let bytes;
      try {
        const arquivo=tela.files[0],consentiu=document.querySelector('#a1-consentiu').checked;
        if(!arquivo||arquivo.size===0||arquivo.size>131072||!/[.](pfx|p12)$/i.test(arquivo.name))throw new Error('Escolha um arquivo .pfx ou .p12 de até 128 KB.');
        if(!senhaEl.value||!consentiu)throw new Error('Informe a senha e confirme a guarda protegida.');
        bytes=new Uint8Array(await arquivo.arrayBuffer());
        if(!tela.isConnected)return;
        let binario='';for(const b of bytes)binario+=String.fromCharCode(b);
        const pedido={arquivo:btoa(binario),senha:senhaEl.value,consentiu};
        senhaEl.value='';tela.value='';
        try { await api('/clinico/a1/cadastrar',pedido); }
        finally {pedido.senha='';pedido.arquivo='';}
        if(!erro.isConnected)return;
        await carregar();if(!tela.isConnected||!document.querySelector('#dialogo').open)return;
        document.querySelector('#dialogo').close();toast('Certificado A1 cadastrado. A senha não foi salva.',true);
      } catch(e) {if(erro.isConnected)erro.textContent=e.message;}
      finally {senhaEl.value='';bytes?.fill(0);}
    });
    document.querySelector('#a1-remover')?.addEventListener('click',()=>executar(async()=>{
      await api('/clinico/a1/remover',{});if(!tela.isConnected)return;
      await carregar();if(!tela.isConnected||!document.querySelector('#dialogo').open)return;
      document.querySelector('#dialogo').close();toast('Certificado removido. Os documentos assinados continuam no histórico.',true);
    }));
  }
  async function assinar(tipo,id,agenda) {
    if(!estado().a1?.cadastrado)throw new Error('Cadastre seu A1 em Meu certificado antes de assinar.');
    const revisao=document.querySelector('#confirmar-prescricao'),janela=document.querySelector('#dialogo');
    if(!janela.open||!revisao?.checked)return;
    const a=await api(`/clinico/atendimentos/${agenda}/${tipo}/${id}/a1`,{confirmouAlergia:true});
    if(!janela.open||!revisao.isConnected||!revisao.checked)return;
    dialogo('Autorizar assinatura A1',`<p><strong>${esc(a.documento)}</strong></p><p>Assinar com o certificado de <strong>${esc(a.titular)}</strong>.</p><label class="campo"><span>Senha do certificado A1</span><input id="a1-senha-assinar" type="password" autocomplete="off" maxlength="200"></label><p>A senha será usada somente nesta operação.</p><p id="a1-erro" role="alert"></p>`,'<button class="secundario" data-fechar>Voltar</button><button id="a1-confirmar">Assinar e arquivar</button>');
    const botao=document.querySelector('#a1-confirmar');
    botao.onclick=()=>executar(async()=>{
      const campo=document.querySelector('#a1-senha-assinar'),erro=document.querySelector('#a1-erro');
      if(!campo.value){erro.textContent='Informe a senha do certificado.';return;}
      const pedido={senha:campo.value};campo.value='';botao.disabled=true;
      try {
        await api(`/clinico/a1/${a.id}/assinar`,pedido);
        if(!erro.isConnected)return;
        document.querySelector('#dialogo').close();
        try {await concluido(tipo,id,agenda);}
        catch {toast('Documento assinado com A1 e arquivado. Não foi possível atualizar a tela; reabra o atendimento para consultar o PDF.',true);return;}
        toast('Documento assinado com A1 e arquivado.',true);
      }catch(e){if(erro.isConnected)erro.textContent=e.message+' Feche esta janela e confira o documento antes de autorizar novamente.';}
      finally{pedido.senha='';}
    });
    document.querySelector('#a1-senha-assinar').focus();
  }
  return {carregar,gerenciar,assinar};
}
