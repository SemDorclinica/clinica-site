// Entrada da equipe com segundo fator pessoal (aplicativo autenticador TOTP).
// Substitui o antigo código compartilhado de cadastro do dispositivo. Usado pelo
// consultório (clinico.js) e pelo portal de termos (portal.js): cada página entrega
// o seu api(), o seu montar() e as classes do seu visual; o percurso é um só.
//
// Contrato da API (os POSTs levam X-CSRF-TOKEN pelo api() da página):
//   POST /api/entrar            {login, senha}      → {etapa:'codigo'} | {etapa:'liberacao'} | {modo:'equipe', destinos}
//   POST /api/entrar/liberacao  {codigo, confiar}   → {etapa:'cadastro', conta, chave, qrSvg}   (401 código errado; 410 entrada vencida)
//   POST /api/entrar/codigo     {codigo, confiar}   → {modo:'equipe', destinos}            (401 código errado; 410 entrada vencida)
//   POST /api/entrar/cadastro   {codigo, confiar}   → {modo:'equipe', destinos, recuperacao}
//   POST /api/entrar/recuperacao{codigo, confiar}   → {modo:'equipe', destinos}
// Senha e códigos ficam só nos campos e na memória do envio: nada vai para a URL,
// para o armazenamento do navegador ou para o console.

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
  let ocupado=false;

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

  async function seguir(resposta){
    // destinos vem em ordem de prioridade: o primeiro decide para onde ir; os outros
    // ficam alcançáveis (no posto, "gestao" vira o item Gestão do menu).
    const destinos=Array.isArray(resposta?.destinos)?resposta.destinos:[];
    if(destinos[0]==='gestao'){status('Abrindo a gestão…');navegar('/gestao/');return;}
    // "posto" ou sem destinos (versão anterior da API): a página confere a sessão como antes.
    await aoPosto({gestao:destinos.includes('gestao')});
  }

  async function concluirEtapa(resposta){
    if(resposta?.etapa==='codigo')return passoCodigo();
    // Primeiro acesso: a senha sozinha não cadastra celular; antes vem o código de liberação
    // entregue pela direção. O QR e a chave só chegam depois dele.
    if(resposta?.etapa==='liberacao')return passoLiberacao();
    if(resposta?.etapa==='cadastro')return passoCadastro(resposta);
    return seguir(resposta);
  }

  function mostrar(mensagemInicial=''){
    const a=textosAbertura();
    montar(cartao(a.sobre,a.titulo,`<p class="${classes.suave}">${esc(a.texto)}</p>${a.aviso||''}<form id="login" class="entrada-form" novalidate><label for="usuario">Usuário</label><input id="usuario" name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="80"><label for="senha">Senha</label><input id="senha" name="senha" type="password" autocomplete="current-password" maxlength="200">${erroHTML}<button type="submit">${esc(a.botao)}</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="esqueci-senha">Esqueci minha senha</button></div>${statusHTML}</form>${rodapeHTML}`));
    const form=$('#login');
    $('#esqueci-senha').onclick=()=>{const t='Peça à direção da clínica para redefinir sua senha.';if(informar)informar(t);else status(t);};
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

  // Envio comum das três verificações de segundo fator.
  function prepararVerificacao({caminho,ler,invalido,aposSucesso,naoConfere='Código não confere. Confira se o relógio do celular está certo e digite o código atual.'}){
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
          if(falha?.status===410){mostrar(mensagem(falha,{410:'O tempo para concluir a entrada acabou. Entre novamente com usuário e senha.'}));return;}
          if(campo.isConnected)campo.value='';
          erro(mensagem(falha,{401:naoConfere,429:'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'}),['#codigo-verificacao']);
          focar('#codigo-verificacao');return;
        }
        if(campo.isConnected)campo.value='';
        try{await aposSucesso(resposta);}
        catch(falha){erro(mensagem(falha,{}));}
      });
    };
    $('#voltar-entrada').onclick=()=>{if(!ocupado)mostrar();};
  }

  function passoCodigo(){
    montar(cartao('Verificação em duas etapas','Digite o código do seu autenticador.',`<p id="texto-passo" class="${classes.suave}">Abra o Google Authenticator ou o Microsoft Authenticator no seu celular e digite os 6 números de “Clínica SemDor”.</p><form id="verificacao" class="entrada-form" novalidate>${codigoHTML('Código de 6 números','texto-passo')}${confiarHTML}${erroHTML}<button type="submit">Confirmar e entrar</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="usar-recuperacao">Perdi o celular: usar código de recuperação</button><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    prepararVerificacao({caminho:'/entrar/codigo',ler:normalizarCodigo,invalido:'Digite os 6 números que aparecem no aplicativo.',aposSucesso:seguir});
    $('#usar-recuperacao').onclick=()=>{if(!ocupado)passoRecuperacao();};
    focar('#codigo-verificacao');
  }

  function passoRecuperacao(){
    montar(cartao('Verificação em duas etapas','Use um código de recuperação.',`<p id="texto-passo" class="${classes.suave}">Digite um dos códigos que você guardou ao ativar o autenticador. Cada código vale uma única vez. Depois de entrar, peça à direção para ativar o autenticador no celular novo.</p><form id="verificacao" class="entrada-form" novalidate><label for="codigo-verificacao">Código de recuperação</label><input id="codigo-verificacao" class="entrada-codigo" name="codigo" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" aria-describedby="texto-passo">${confiarHTML}${erroHTML}<button type="submit">Confirmar e entrar</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="usar-autenticador">Usar o código do autenticador</button><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    prepararVerificacao({caminho:'/entrar/recuperacao',ler:normalizarRecuperacao,invalido:'Digite o código de recuperação como foi entregue, por exemplo k3m7q-x2zpa.',aposSucesso:seguir});
    $('#usar-autenticador').onclick=()=>{if(!ocupado)passoCodigo();};
    focar('#codigo-verificacao');
  }

  function passoLiberacao(){
    montar(cartao('Primeiro acesso','Digite o código de liberação.',`<p id="texto-passo" class="${classes.suave}">Para proteger sua conta, o primeiro acesso ao portal precisa do código que a direção da clínica entrega pessoalmente. Ele vale uma vez.</p><form id="verificacao" class="entrada-form" novalidate><label for="codigo-verificacao">Código de liberação</label><input id="codigo-verificacao" class="entrada-codigo" name="codigo" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" aria-describedby="texto-passo">${erroHTML}<button type="submit">Continuar</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    // Sem a caixa "confiar" aqui: a confiança no dispositivo é decidida na ativação do autenticador.
    prepararVerificacao({caminho:'/entrar/liberacao',ler:normalizarRecuperacao,invalido:'Digite o código de liberação como foi entregue, por exemplo k3m7q-x2zpa.',
      naoConfere:'Código de liberação não confere ou venceu. Peça um novo à direção da clínica.',
      aposSucesso:r=>r?.etapa==='cadastro'?passoCadastro(r):concluirEtapa(r)});
    focar('#codigo-verificacao');
  }

  function passoCadastro(dados){
    const conta=dados?.conta?`<p class="entrada-conta ${classes.suave}">Conta: <strong>${esc(dados.conta)}</strong></p>`:'';
    montar(cartao('Primeiro acesso','Proteja sua conta em 1 minuto.',`<p id="texto-passo" class="${classes.suave}">A partir de agora, além da senha, o sistema pede um código que só o seu celular gera. Isso substitui o antigo código do tablet.</p><ol class="entrada-passos"><li>Instale o <strong>Google Authenticator</strong> ou o <strong>Microsoft Authenticator</strong> no seu celular.</li><li>No aplicativo, toque em <strong>+</strong> e leia o código abaixo com a câmera.</li><li>Digite o código de 6 números que aparecer no aplicativo.</li></ol><figure class="entrada-qr-bloco"><div id="entrada-qr" class="entrada-qr"></div><figcaption><span>Não consegue ler? Digite a chave:</span><code id="entrada-chave" class="entrada-chave">${esc(dados?.chave)}</code>${conta}</figcaption></figure><form id="verificacao" class="entrada-form" novalidate>${codigoHTML('Código de 6 números do aplicativo','texto-passo')}${confiarHTML}${erroHTML}<button type="submit">Ativar e entrar</button><div class="entrada-links"><button type="button" class="entrada-acao-link" id="voltar-entrada">Voltar</button></div>${statusHTML}</form>${rodapeHTML}`));
    const lugar=$('#entrada-qr'),svg=svgSeguro(dados?.qrSvg);
    if(svg){svg.setAttribute('aria-label','QR code para cadastrar a conta no aplicativo autenticador');lugar.append(svg);}
    else{lugar.classList.add('entrada-qr-ausente');lugar.textContent='O QR code não pôde ser exibido. Use a chave ao lado.';}
    prepararVerificacao({caminho:'/entrar/cadastro',ler:normalizarCodigo,invalido:'Digite os 6 números que aparecem no aplicativo.',aposSucesso:r=>Array.isArray(r?.recuperacao)&&r.recuperacao.length?mostrarRecuperacao(r):seguir(r)});
    focar('#entrada-titulo');
  }

  function mostrarRecuperacao(resposta){
    // Só o necessário para seguir fica guardado; os códigos saem da memória ao continuar.
    let codigos=resposta.recuperacao.map(String);const proximo={modo:resposta.modo,destinos:resposta.destinos};
    montar(cartao('Autenticador ativado','Guarde seus códigos de recuperação.',`<p id="texto-passo" class="${classes.suave}">Se você perder ou trocar de celular, cada código abaixo permite entrar <strong>uma única vez</strong>. Eles aparecem <strong>só agora</strong>: copie e guarde em lugar seguro, fora deste dispositivo — por exemplo, no seu gerenciador de senhas ou impressos.</p><ol id="codigos-recuperacao" class="entrada-codigos" aria-label="Códigos de recuperação">${codigos.map(c=>`<li><code>${esc(c)}</code></li>`).join('')}</ol><div class="entrada-acoes"><button type="button" class="secundario" id="copiar-codigos">Copiar códigos</button><button type="button" id="continuar-entrada">Já guardei, continuar</button></div>${erroHTML}${statusHTML}${rodapeHTML}`));
    const lista=$('#codigos-recuperacao');
    $('#copiar-codigos').onclick=async()=>{
      const texto=codigos.join('\n');
      try{
        if(!navigator.clipboard?.writeText)throw new Error('sem área de transferência');
        await navigator.clipboard.writeText(texto);
        status('Códigos copiados. Cole em um lugar seguro antes de continuar.');
      }catch{
        const selecao=getSelection(),faixa=document.createRange();
        faixa.selectNodeContents(lista);selecao.removeAllRanges();selecao.addRange(faixa);
        status('Os códigos estão selecionados. Use Ctrl+C (ou Copiar no menu do aparelho) para copiar.');
      }
    };
    $('#continuar-entrada').onclick=async()=>{
      if(ocupado)return;
      ocupado=true;
      codigos=[];getSelection()?.removeAllRanges();
      try{await seguir(proximo);}
      catch(falha){erro(mensagem(falha,{}));}
      finally{ocupado=false;}
    };
    focar('#entrada-titulo');
  }

  return {mostrar};
}
