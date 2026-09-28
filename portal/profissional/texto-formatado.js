// Nenhum HTML é persistido: somente texto e trechos de negrito/itálico.
export function trechos(texto,formato){
  texto=String(texto??'').replace(/\r\n?/g,'\n');
  try{const t=JSON.parse(formato);if(Array.isArray(t)&&t.length<=4096&&t.every(x=>typeof x.texto==='string')&&t.map(x=>x.texto).join('')===texto)return t;}catch{}
  return [{texto,negrito:false,italico:false}];
}
export function juntar(partes){
  const t=[];for(const p of partes.filter(p=>p?.texto)){if(t.length)t.push({texto:'\n\n'});t.push(...trechos(p.texto,p.formato));}
  return {texto:t.map(x=>x.texto).join(''),formato:t.some(x=>x.negrito||x.italico)?JSON.stringify(t):''};
}
export function editorTexto(area,formato=''){
  const rotulo=area.getAttribute('aria-label')||area.closest('label')?.querySelector('span')?.textContent||'Texto do documento';
  const caixa=document.createElement('div');caixa.className='editor-clinico';
  const label=area.closest('label');if(label){const grupo=document.createElement('div');grupo.className=label.className;grupo.hidden=label.hidden;label.replaceWith(grupo);grupo.append(...label.childNodes);}
  const barra=document.createElement('div');barra.className='editor-barra';barra.setAttribute('role','toolbar');barra.setAttribute('aria-label','Formatação de '+rotulo);
  const campo=document.createElement('div');campo.contentEditable='true';campo.className='editor-conteudo';campo.setAttribute('role','textbox');campo.setAttribute('aria-multiline','true');campo.setAttribute('aria-label',rotulo);campo.spellcheck=true;
  campo.id=area.id+'-editor';area.hidden=true;area.removeAttribute('aria-label');area.after(caixa);caixa.append(barra,campo);
  const botoes=[];
  for(const [comando,nome,atalho] of [['bold','Negrito','B'],['italic','Itálico','I']]){
    const b=document.createElement('button');b.type='button';b.className='secundario';b.textContent=nome;b.title=`${nome} (Ctrl+${atalho})`;b.setAttribute('aria-label',nome);b.setAttribute('aria-pressed','false');
    b.onmousedown=e=>e.preventDefault();b.onclick=()=>{campo.focus();document.execCommand(comando);sincronizar();};barra.append(b);botoes.push([b,comando]);
  }
  function ler(){
    const saida=[];
    function adicionar(texto,n=false,i=false){if(!texto)return;const ultimo=saida.at(-1);if(ultimo&&!!ultimo.negrito===n&&!!ultimo.italico===i)ultimo.texto+=texto;else saida.push({texto,negrito:n,italico:i});}
    function andar(no,n=false,i=false){
      if(no.nodeType===Node.TEXT_NODE){adicionar(no.textContent,n,i);return;}
      if(no.nodeType!==Node.ELEMENT_NODE)return;
      if(no.tagName==='BR'){adicionar('\n',n,i);return;}
      const bloco=['DIV','P'].includes(no.tagName);
      if(bloco&&no.previousSibling&&saida.length&&!saida.at(-1).texto.endsWith('\n'))adicionar('\n');
      n=n||['B','STRONG'].includes(no.tagName)||['bold','700'].includes(no.style.fontWeight);
      i=i||['I','EM'].includes(no.tagName)||no.style.fontStyle==='italic';
      // O BR solitário em um bloco vazio é o marcador de caret do navegador.
      if(!(bloco&&no.childNodes.length===1&&no.firstChild.nodeName==='BR'))for(const filho of no.childNodes)andar(filho,n,i);
    }
    for(const filho of campo.childNodes)andar(filho);
    return {texto:saida.map(t=>t.texto).join(''),formato:saida.some(t=>t.negrito||t.italico)?JSON.stringify(saida):''};
  }
  function sincronizar(){const valor=ler();area.value=valor.texto;area.dispatchEvent(new Event('input',{bubbles:true}));for(const [b,c] of botoes)b.setAttribute('aria-pressed',String(document.queryCommandState(c)));}
  function definir(texto,estilo=''){
    campo.replaceChildren();for(const t of trechos(texto,estilo)){
      let no=document.createTextNode(t.texto);if(t.italico){const em=document.createElement('em');em.append(no);no=em;}if(t.negrito){const strong=document.createElement('strong');strong.append(no);no=strong;}campo.append(no);
    }area.value=texto??'';
  }
  campo.addEventListener('input',sincronizar);
  campo.addEventListener('keyup',()=>{for(const [b,c] of botoes)b.setAttribute('aria-pressed',String(document.queryCommandState(c)));});
  campo.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));sincronizar();});
  campo.addEventListener('drop',e=>e.preventDefault());
  campo.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['b','i'].includes(e.key.toLowerCase())){e.preventDefault();document.execCommand(e.key.toLowerCase()==='b'?'bold':'italic');sincronizar();}});
  definir(area.value,formato);
  return {ler(){const v=ler();if(area.maxLength>0&&v.texto.length>area.maxLength)throw new Error(`${rotulo}: use até ${area.maxLength} caracteres.`);if(v.formato.length>250000)throw new Error('Divida o texto em blocos menores.');return v;},definir,foco:()=>campo.focus(),campo};
}
