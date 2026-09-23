// A impressão usa o PDF já conferido; não imprime a ficha nem cria abas com dados clínicos.
export function limparImpressaoPdf(){
  document.querySelector('#impressao-pdf')?.remove();
  document.body.classList.remove('imprimindo-pdf');
  window.removeEventListener('afterprint',limparImpressaoPdf);
}

export async function imprimirPdf(doc,{vigente,validar,progresso}){
  limparImpressaoPdf();
  await validar();
  if(!vigente())return;
  const paginas=document.createElement('div');paginas.id='impressao-pdf';paginas.setAttribute('aria-hidden','true');
  document.body.append(paginas);
  try{
    for(let n=1;n<=doc.numPages;n++){
      if(!vigente()||!paginas.isConnected){limparImpressaoPdf();return;}
      progresso(`Preparando impressão: página ${n} de ${doc.numPages}`);
      const pagina=await doc.getPage(n),viewport=pagina.getViewport({scale:2});
      const folha=document.createElement('div');folha.className='pagina-impressao';
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      folha.append(canvas);paginas.append(folha);
      await pagina.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
    }
    await validar();
    if(!vigente()||!paginas.isConnected){limparImpressaoPdf();return;}
    document.body.classList.add('imprimindo-pdf');
    window.addEventListener('afterprint',limparImpressaoPdf);
    window.print();
  }catch(e){limparImpressaoPdf();throw e;}
}
