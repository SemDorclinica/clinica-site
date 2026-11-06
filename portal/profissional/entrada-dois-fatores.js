// Entrada da equipe com segundo fator pessoal (aplicativo autenticador TOTP).
// Substitui o antigo código compartilhado de cadastro do dispositivo. Usado pelo
// consultório (clinico.js) e pelo portal de termos (portal.js): cada página entrega
// o seu api(), o seu montar() e as classes do seu visual; o percurso é um só.
//
// Contrato da API (os POSTs levam X-CSRF-TOKEN pelo api() da página):
//   POST /api/entrar             {login, senha}    → {etapa:'codigo'} | {modo:'equipe', destinos, convidarSegundoFator}
//   POST /api/entrar/codigo      {codigo, confiar} → {modo:'equipe', destinos}   (401 código errado; 410 entrada vencida)
//   POST /api/entrar/recuperacao {codigo, confiar} → {modo:'equipe', destinos}
// O segundo fator é OPCIONAL: quem ainda não ativou entra só com a senha e recebe o convite
// (convidarSegundoFator:true) a cada entrada, até ativar. A ativação é feita dentro da sessão:
//   POST /api/conta/segundo-fator/iniciar {}               → {conta, chave, qrSvg}   (409 já ativa; 401 sem sessão)
//   POST /api/conta/segundo-fator/ativar  {codigo, confiar} → {recuperacao:[...]}    (401 código errado; 410 vencida)
// Senha e códigos ficam só nos campos e na memória do envio: nada vai para a URL,
// para o armazenamento do navegador ou para o console. Nenhuma recusa do convite é guardada.

const SVG='http://www.w3.org/2000/svg';
const ELEMENTOS_QR=new Set(['svg','g','path','rect','polygon','polyline','circle','line','title','desc']);
const ATRIBUTOS_QR=new Set(['viewBox','width','height','x','y','d','fill','fill-rule','clip-rule','fill-opacity','stroke','stroke-width','stroke-linecap','stroke-linejoin','points','cx','cy','r','x1','y1','x2','y2','transform','shape-rendering','preserveAspectRatio','version','baseProfile']);
const icone={
  cadeado:'<svg class="entrada-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>'
};

// O QR vem da nossa API, mas é tratado como entrada não confiável: só sobrevivem
// elementos de desenho e atributos geométricos. A CSP da API (img-src 'self') não
// aceita data: em <img>, por isso o SVG entra no documento como nó, já limpo.
export function svgSeguro(texto,documento=document){
  if(typeof texto!=='string'||!texto.trim()||texto.length>300000)return null;
  let xml;
  try{xml=new DOMParser().parseFromString(texto,'image/svg+xml');}catch{return null;}
  const raiz=xml.documentElement;
  if(!raiz||xml.getElementsByTagName('parsererror').length||raiz.namespaceURI!==SVG||raiz.localName!=='svg')return null;
  const limpar=no=>{
    for(const filho of [...no.childNodes]){
      if(filho.nodeType===3)continue;
      if(filho.nodeType!==1||filho.namespaceURI!==SVG||!ELEMENTOS_QR.has(filho.localName)){filho.remove();continue;}
      limpar(filho);
    }
    for(const atributo of [...no.attributes]){
      if(atributo.namespaceURI||!ATRIBUTOS_QR.has(atributo.name)||/url\s*\(|javascript:/i.test(atributo.value))no.removeAttributeNode(atributo);
    }
  };
  limpar(raiz);
  if(!raiz.querySelector('path,rect,polygon'))return null;
  if(!raiz.hasAttribute('viewBox')){
    const largura=parseFloat(raiz.getAttribute('width')),altura=parseFloat(raiz.getAttribute('height'));
    if(largura>0&&altura>0)raiz.setAttribute('viewBox',`0 0 ${largura} ${altura}`);
  }
  raiz.removeAttribute('width');raiz.removeAttribute('height');
  for(const t of [...raiz.querySelectorAll('title,desc')])t.remove();
  const svg=documento.importNode(raiz,true);
  svg.setAttribute('role','img');
  svg.setAttribute('focusable','false');
  return svg;
}

// "123 456", "123-456" → "123456"; qualquer outra coisa não passa da tela.
export function normalizarCodigo(valor){
  const limpo=String(valor??'').replace(/[\s.-]/g,'');
  return /^\d{6}$/.test(limpo)?limpo:null;
}

// O servidor emite 10 caracteres em dois grupos de 5 ("k3m7q-x2zpa") e descarta tudo o que
// não é letra ou número antes de comparar. Aqui só se apara e passa a minúsculas: o código vai
// como foi digitado, com ou sem hífen e espaços. Vazio (ou sem letra/número) não sai da tela.
export function normalizarRecuperacao(valor){
  const limpo=String(valor??'').trim().toLowerCase();
  return /[a-z0-9]/.test(limpo)&&limpo.length<=40?limpo:null;
}

export function criarEntrada({
  montar,                 // (html) => põe o html na área principal da página
  api,                    // (caminho, corpo) => Promise; erro com .status e .servidor (texto do servidor)
  esc,                    // escape de HTML da página
  renovarCsrf,            // async () => busca o CSRF em /api/sessao antes do login
  aoPosto,                // async ({gestao}) => segue para o fluxo atual da página
  navegar=url=>location.assign(url),
  informar,               // (texto) => aviso passageiro; sem ele, escreve na linha de status da tela
  sessaoPerdida,          // () => a sessão acabou durante a ativação; sem ele, volta ao usuário e senha
  classes={cartao:'folha entrada',sobre:'selo',suave:'suave'},
  abertura={}             // textos do primeiro passo (objeto ou função)
}){
  // abertura pode ser função: o portal de termos só sabe se é demonstração depois de /api/sessao.
  const textosAbertura=()=>({
    sobre:'Acesso da equipe',
    titulo:'Entre para trabalhar.',
    texto:'Médicos, enfermagem e gestão usam o mesmo acesso. Cada perfil abre nas suas funções.',
    botao:'Entrar',
    aviso:'',
    ...(typeof abertura==='function'?abertura():abertura)
  });
  let ocupado=false,fluxo=false;

  const confiarHTML=`<div class="entrada-confiar"><label for="confiar"><input id="confiar" name="confiar" type="checkbox" aria-describedby="confiar-ajuda"><span>Confiar neste dispositivo por 30 dias</span></label><small id="confiar-ajuda">Não marque em computador compartilhado ou de uso público.</small></div>`;
  const erroHTML='<p id="erro" class="erro" role="alert"></p>';
  const statusHTML='<p id="entrada-status" class="entrada-status" role="status" aria-live="polite"></p>';
  const rodapeHTML=`<p class="entrada-rodape ${classes.suave}">${icone.cadeado}<span>Conexão protegida. Cada acesso fica registrado com data, hora e local.</span></p>`;
  const codigoHTML=(rotulo,ajuda)=>`<label for="codigo-verificacao">${rotulo}</label><input id="codigo-verificacao" class="entrada-codigo" name="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" spellcheck="false" aria-describedby="${ajuda}">`;

  const $=s=>document.querySelector(s);
  function cartao(sobre,titulo,corpo){
    return `<section class="${classes.cartao} entrada-2fa" aria-labelledby="entrada-titulo"><span class="${classes.sobre}">${esc(sobre)}</span><h1 id="entrada-titulo" tabindex="-1">${esc(titulo)}</h1>${corpo}</section>`;
  }
  function focar(seletor){const el=$(seletor);if(el&&!document.hidden)el.focus();}
  // Inserido vazio e preenchido depois, para o leitor de tela anunciar.
  function erro(texto,invalidos=[]){
    for(const el of document.querySelectorAll('.entrada-2fa [aria-invalid]'))el.removeAttribute('aria-invalid');
    for(const s of invalidos)$(s)?.setAttribute('aria-invalid','true');
    const el=$('#erro');if(!el)return;
    el.textContent='';
    if(texto)setTimeout(()=>{if(el.isConnected)el.textContent=texto;},30);
  }
  function status(texto){const el=$('#entrada-status');if(el)el.textContent=texto;}
  const avisar=t=>{if(informar)informar(t);else status(t);};
  const mensagem=(e,padroes)=>(e?.servidor&&String(e.servidor))||padroes[e?.status]||e?.message||'Não foi possível concluir. Tente novamente.';

  async function enviar(form,acao){
    if(ocupado)return;
    ocupado=true;
    const botoes=[...form.querySelectorAll('button')];
    for(const b of botoes)b.disabled=true;
    form.setAttribute('aria-busy','true');
    try{await acao();}
    finally{
      ocupado=false;
      if(form.isConnected){form.removeAttribute('aria-busy');for(const b of botoes)b.disabled=false;}
    }
  }

  // destinos vem em ordem de prioridade: o primeiro decide para onde ir; os outros
  // ficam alcançáveis (no posto, "gestao" vira o item Gestão do menu).
  async function rotear(destinos){
    fluxo=false;
    const lista=Array.isArray(destinos)?destinos:[];
    if(lista[0]==='gestao'){status('Abrindo a gestão…');navegar('/gestao/');return;}
    // "posto" ou sem destinos (versão anterior da API): a página confere a sessão como antes.
    await aoPosto({gestao:lista.includes('gestao')});
  }

  // Sessão aberta. Quem ainda não ativou o segundo fator vê o convite em toda entrada.
  async function seguir(resposta){
    const destinos=Array.isArray(resposta?.destinos)?[...resposta.destinos]:[];
    if(resposta?.convidarSegundoFator===true)return convidar(destinos);
    return rotear(destinos);
  }

  async function concluirEtapa(resposta){
    if(resposta?.etapa==='codigo')return passoCodigo();
    return seguir(resposta);
  }

  function mostrar(mensagemInicial=''){
    fluxo=false;
    const a=textosAbertura();
    montar(cartao(a.sobre,a.titulo,`<p class="${classes.suave}">${esc(a.texto)}</p>${a.aviso||''}<form id="login" class="entrada-form" novalidate><label for="usuario">Usuário</label><input id="usuario" name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="80"><label for="senha">Senha</label><input id="senha" name="senha" type="password" autocomplete="current-password" maxlength="200">${erroHTML}<button type="submit">${esc(a.botao)}</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="esqueci-senha">Esqueci minha senha</button></div>${statusHTML}</form>${rodapeHTML}`));
    const form=$('#login');
    $('#esqueci-senha').onclick=()=>avisar('Peça à direção da clínica para redefinir sua senha.');
    form.onsubmit=e=>{
      e.preventDefault();
      const login=$('#usuario').value,senha=$('#senha').value;
      if(!login.trim()||!senha){
        const faltando=[!login.trim()&&'#usuario',!senha&&'#senha'].filter(Boolean);
        erro('Informe usuário e senha.',faltando);focar(faltando[0]);return;
      }
      enviar(form,async()=>{
        erro('');
        let resposta;
        try{await renovarCsrf();resposta=await api('/entrar',{login,senha});}
        catch(falha){
          const s=$('#senha');if(s)s.value='';
          erro(mensagem(falha,{401:'Usuário ou senha não conferem.',429:'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'}),falha?.status===401?['#usuario','#senha']:[]);
          focar('#senha');return;
        }
        try{await concluirEtapa(resposta);}
        catch(falha){erro(mensagem(falha,{}));}
      });
    };
    if(mensagemInicial){erro(mensagemInicial);focar('#usuario');}
    else if(!document.activeElement||document.activeElement===document.body||document.activeElement.tagName==='MAIN')focar('#usuario');
  }

  // Envio comum das verificações de código (entrada e ativação).
  function prepararVerificacao({caminho,ler,invalido,aposSucesso,aoExpirar,aoVoltar}){
    const form=$('#verificacao');
    form.onsubmit=e=>{
      e.preventDefault();
      const campo=$('#codigo-verificacao'),codigo=ler(campo.value);
      if(!codigo){erro(invalido,['#codigo-verificacao']);focar('#codigo-verificacao');return;}
      const confiar=!!$('#confiar')?.checked;
      enviar(form,async()=>{
        erro('');
        let resposta;
        try{resposta=await api(caminho,{codigo,confiar});}
        catch(falha){
          if(falha?.status===410){aoExpirar(falha);return;}
          if(campo.isConnected)campo.value='';
          erro(mensagem(falha,{401:'Código não confere. Confira se o relógio do celular está certo e digite o código atual.',429:'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'}),['#codigo-verificacao']);
          focar('#codigo-verificacao');return;
        }
        if(campo.isConnected)campo.value='';
        try{await aposSucesso(resposta);}
        catch(falha){erro(mensagem(falha,{}));}
      });
    };
    $('#voltar-entrada').onclick=()=>{if(!ocupado)aoVoltar();};
  }
  const expirouEntrada=falha=>mostrar(mensagem(falha,{410:'O tempo para concluir a entrada acabou. Entre novamente com usuário e senha.'}));

  function passoCodigo(){
    montar(cartao('Verificação em duas etapas','Digite o código do seu autenticador.',`<p id="texto-passo" class="${classes.suave}">Abra o Google Authenticator ou o Microsoft Authenticator no seu celular e digite os 6 números de “Clínica SemDor”.</p><form id="verificacao" class="entrada-form" novalidate>${codigoHTML('Código de 6 números','texto-passo')}${confiarHTML}${erroHTML}<button type="submit">Confirmar e entrar</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="usar-recuperacao">Perdi o celular: usar código de recuperação</button><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    prepararVerificacao({caminho:'/entrar/codigo',ler:normalizarCodigo,invalido:'Digite os 6 números que aparecem no aplicativo.',aposSucesso:seguir,aoExpirar:expirouEntrada,aoVoltar:()=>mostrar()});
    $('#usar-recuperacao').onclick=()=>{if(!ocupado)passoRecuperacao();};
    focar('#codigo-verificacao');
  }

  function passoRecuperacao(){
    montar(cartao('Verificação em duas etapas','Use um código de recuperação.',`<p id="texto-passo" class="${classes.suave}">Digite um dos códigos que você guardou ao ativar o autenticador. Cada código vale uma única vez. Depois de entrar, peça à direção para ativar o autenticador no celular novo.</p><form id="verificacao" class="entrada-form" novalidate><label for="codigo-verificacao">Código de recuperação</label><input id="codigo-verificacao" class="entrada-codigo" name="codigo" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" aria-describedby="texto-passo">${confiarHTML}${erroHTML}<button type="submit">Confirmar e entrar</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="usar-autenticador">Usar o código do autenticador</button><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    prepararVerificacao({caminho:'/entrar/recuperacao',ler:normalizarRecuperacao,invalido:'Digite o código de recuperação como foi entregue, por exemplo k3m7q-x2zpa.',aposSucesso:seguir,aoExpirar:expirouEntrada,aoVoltar:()=>mostrar()});
    $('#usar-autenticador').onclick=()=>{if(!ocupado)passoCodigo();};
    focar('#codigo-verificacao');
  }

  // Convite em <dialog> modal (o navegador prende o foco). Esc ou "Agora não" seguem para
  // destinos[0]; nada é lembrado, então o convite volta na próxima entrada.
  function convidar(destinos,aviso=''){
    fluxo=true;
    montar(cartao('Acesso da equipe','Acesso confirmado.',`<p class="${classes.suave}">Escolha como continuar na janela aberta.</p>${statusHTML}`));
    document.querySelector('#convite-2fa')?.remove();
    const d=document.createElement('dialog');
    d.id='convite-2fa';d.className='convite-2fa';
    d.setAttribute('aria-labelledby','convite-2fa-titulo');d.setAttribute('aria-describedby','convite-2fa-texto');
    d.innerHTML=`<form method="dialog"><h2 id="convite-2fa-titulo">Proteja sua conta</h2><p id="convite-2fa-texto">Ative a verificação em duas etapas: além da senha, o portal vai pedir um código de 6 números do seu celular. Leva cerca de um minuto.</p><p id="convite-2fa-erro" class="erro" role="alert"></p><div class="convite-2fa-acoes"><button value="ativar" id="convite-ativar" autofocus>Ativar agora</button><button value="depois" id="convite-depois" class="secundario">Agora não</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close',()=>{
      const escolha=d.returnValue;d.remove();
      if(escolha==='ativar')iniciarAtivacao({aoConcluir:()=>rotear(destinos),aoCancelar:msg=>convidar(destinos,msg)}).catch(e=>avisar(mensagem(e,{})));
      else rotear(destinos).catch(e=>avisar(mensagem(e,{})));
    },{once:true});
    d.showModal();
    if(aviso)setTimeout(()=>{const el=d.querySelector('#convite-2fa-erro');if(el)el.textContent=aviso;},30);
  }

  // Ativação dentro da sessão: o QR e a chave só existem depois de /iniciar.
  async function iniciarAtivacao(ctx){
    fluxo=true;
    let dados;
    try{dados=await api('/conta/segundo-fator/iniciar',{});}
    catch(falha){
      if(falha?.status===401){fluxo=false;if(sessaoPerdida)sessaoPerdida();else mostrar('Sua sessão terminou. Entre novamente.');return;}
      if(falha?.status===409){avisar(mensagem(falha,{409:'A verificação em duas etapas já está ativa nesta conta.'}));return ctx.aoConcluir();}
      return ctx.aoCancelar(mensagem(falha,{}));
    }
    passoAtivacao(dados,ctx);
  }

  function passoAtivacao(dados,ctx){
    const conta=dados?.conta?`<p class="entrada-conta ${classes.suave}">Conta: <strong>${esc(dados.conta)}</strong></p>`:'';
    montar(cartao('Verificação em duas etapas','Proteja sua conta em 1 minuto.',`<p id="texto-passo" class="${classes.suave}">Além da senha, o portal vai pedir um código que só o seu celular gera.</p><ol class="entrada-passos"><li>Instale o <strong>Google Authenticator</strong> ou o <strong>Microsoft Authenticator</strong> no seu celular.</li><li>No aplicativo, toque em <strong>+</strong> e leia o código abaixo com a câmera.</li><li>Digite o código de 6 números que aparecer no aplicativo.</li></ol><figure class="entrada-qr-bloco"><div id="entrada-qr" class="entrada-qr"></div><figcaption><span>Não consegue ler? Digite a chave:</span><code id="entrada-chave" class="entrada-chave">${esc(dados?.chave)}</code>${conta}</figcaption></figure><form id="verificacao" class="entrada-form" novalidate>${codigoHTML('Código de 6 números do aplicativo','texto-passo')}${confiarHTML}${erroHTML}<button type="submit">Ativar verificação</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    const lugar=$('#entrada-qr'),svg=svgSeguro(dados?.qrSvg);
    if(svg){svg.setAttribute('aria-label','QR code para cadastrar a conta no aplicativo autenticador');lugar.append(svg);}
    else{lugar.classList.add('entrada-qr-ausente');lugar.textContent='O QR code não pôde ser exibido. Use a chave ao lado.';}
    prepararVerificacao({caminho:'/conta/segundo-fator/ativar',ler:normalizarCodigo,invalido:'Digite os 6 números que aparecem no aplicativo.',
      aposSucesso:r=>Array.isArray(r?.recuperacao)&&r.recuperacao.length?mostrarRecuperacao(r.recuperacao,ctx.aoConcluir):ctx.aoConcluir(),
      aoExpirar:falha=>ctx.aoCancelar(mensagem(falha,{410:'O tempo para ativar acabou. Comece de novo.'})),
      aoVoltar:()=>ctx.aoCancelar('')});
    focar('#entrada-titulo');
  }

  function mostrarRecuperacao(lista,continuar){
    // Os códigos saem da memória ao continuar.
    let codigos=lista.map(String);
    montar(cartao('Verificação ativada','Guarde seus códigos de recuperação.',`<p id="texto-passo" class="${classes.suave}">Se você perder ou trocar de celular, cada código abaixo permite entrar <strong>uma única vez</strong>. Eles aparecem <strong>só agora</strong>: copie e guarde em lugar seguro, fora deste dispositivo — por exemplo, no seu gerenciador de senhas ou impressos.</p><ol id="codigos-recuperacao" class="entrada-codigos" aria-label="Códigos de recuperação">${codigos.map(c=>`<li><code>${esc(c)}</code></li>`).join('')}</ol><div class="entrada-acoes"><button type="button" class="secundario" id="copiar-codigos">Copiar códigos</button><button type="button" id="continuar-entrada">Já guardei, continuar</button></div>${erroHTML}${statusHTML}${rodapeHTML}`));
    const ol=$('#codigos-recuperacao');
    $('#copiar-codigos').onclick=async()=>{
      const texto=codigos.join('\n');
      try{
        if(!navigator.clipboard?.writeText)throw new Error('sem área de transferência');
        await navigator.clipboard.writeText(texto);
        status('Códigos copiados. Cole em um lugar seguro antes de continuar.');
      }catch{
        const selecao=getSelection(),faixa=document.createRange();
        faixa.selectNodeContents(ol);selecao.removeAllRanges();selecao.addRange(faixa);
        status('Os códigos estão selecionados. Use Ctrl+C (ou Copiar no menu do aparelho) para copiar.');
      }
    };
    $('#continuar-entrada').onclick=async()=>{
      if(ocupado)return;
      ocupado=true;
      codigos=[];getSelection()?.removeAllRanges();
      try{await continuar();}
      catch(falha){erro(mensagem(falha,{}));}
      finally{ocupado=false;}
    };
    focar('#entrada-titulo');
  }

  return {
    mostrar,
    // Item "Ativar verificação em duas etapas" do posto: o mesmo percurso, já dentro da sessão.
    ativarSegundoFator:({aoConcluir,aoCancelar})=>iniciarAtivacao({aoConcluir:()=>{fluxo=false;return aoConcluir();},aoCancelar:msg=>{fluxo=false;if(msg)avisar(msg);return aoCancelar();}}),
    // Convite, ativação ou códigos na tela: a revalidação da página não deve trocar a tela
    // (no celular, a pessoa sai para o autenticador e volta).
    emFluxo:()=>fluxo
  };
}
