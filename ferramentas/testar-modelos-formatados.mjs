import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {quantidade} from '../portal/profissional/contagem.js';
assert.deepEqual([0,1,2].map(n=>quantidade(n,'modelo','modelos')),['0 modelos','1 modelo','2 modelos']);
const server=createServer(async(req,res)=>{try{const file=path.join('portal',new URL(req.url,'http://localhost').pathname);res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:820,height:1180}}),page=await context.newPage(),erros=[];
page.on('pageerror',e=>erros.push(e.message));
try{
  await page.goto(`http://127.0.0.1:${server.address().port}/profissional/`);
  await page.evaluate(async()=>{
    for(const href of ['/marca/cores.css','/profissional/tokens/colors.css','/profissional/tokens/layout.css','/profissional/clinico.css','/profissional/modelos.css','/profissional/marca.css']){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);await new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;});}
    document.body.innerHTML=`<main><dialog id="dialogo" open><h1>Modelos de documentos</h1><select id="tipo-documento" aria-label="Tipo"><option value="receita">Receita</option><option value="infusao">Infusão</option></select><div id="modelos-documento"></div><div><span>Prescrição</span><textarea id="texto-documento" aria-label="Prescrição" maxlength="20000"></textarea></div><div id="campos-infusao" hidden><input id="diluente" value="SF 0,9%"><input id="tempo-infusao" value="1h"><input id="volume"><select id="via-documento"><option value="0">EV</option></select></div><label>Nome do novo modelo<input id="nome-modelo-documento"></label><button id="salvar-modelo-documento">Salvar</button><p id="erro" role="alert"></p><p id="toast" role="status"></p></dialog></main>`;
    const modelos=Array.from({length:205},(_,i)=>({id:i+1,nome:i===204?'Orientação coluna lombar':`Modelo ${i}`,tipo:'Receita',corpo:'Conteúdo fictício',itens:[],versao:'v1'}));
    const {prepararModelos}=await import('/profissional/modelos-documento.js');
    window.editor=await prepararModelos({dialog:document.querySelector('#dialogo'),esc:s=>String(s??''),vias:[['Endovenosa','EV']],paciente:1,origem:null,recibo:(_,b)=>b,limparRecibo:()=>{},toast:t=>document.querySelector('#toast').textContent=t,executar:async f=>{try{await f();}catch(e){document.querySelector('#erro').textContent=e.message;}},api:async(url,body)=>{
      if(!body)return structuredClone(modelos);
      const id=body.id||modelos.length+1,idx=modelos.findIndex(m=>m.id===id);const m={...body,id,tipo:'Receita',corpo:body.texto,versao:'v2',itens:[]};if(idx<0)modelos.push(m);else modelos[idx]=m;window.salvo=structuredClone(m);return {id};
    }});
  });
  const busca=page.getByRole('combobox',{name:'Digite parte do nome'});
  const situacao=page.locator('#situacao-modelos');
  await busca.fill('modelo 20');assert.equal(await situacao.textContent(),'5 modelos encontrados.');
  await busca.fill('orientacao coluna');assert.equal(await situacao.textContent(),'1 modelo encontrado.');await busca.press('ArrowDown');await busca.press('Enter');
  assert.equal(await busca.inputValue(),'Orientação coluna lombar');await page.getByRole('button',{name:'Usar modelo',exact:true}).click();
  const texto=page.getByRole('textbox',{name:'Prescrição',exact:true});await texto.fill('Texto de teste');await texto.press('Control+a');await texto.press('Control+b');await texto.press('Control+i');
  await page.getByLabel('Nome do novo modelo').fill('Modelo formatado');await page.getByRole('button',{name:'Salvar novo modelo',exact:true}).click();
  await page.getByText('Modelo salvo e recarregado: Modelo formatado',{exact:true}).waitFor();
  const salvo=await page.evaluate(()=>window.salvo);assert.equal(salvo.texto,'Texto de teste');assert.ok(JSON.parse(salvo.corpoFormatado).every(t=>t.negrito&&t.italico));
  await texto.fill('Novo texto');await page.getByRole('button',{name:'Usar modelo',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();
  assert.equal(await texto.textContent(),'Texto de teste');assert.equal(await texto.locator('strong em').count(),1);
  await texto.press('End');await texto.press('Enter');await texto.press('Enter');await texto.press('B');
  assert.equal((await page.evaluate(()=>window.editor.dados())).texto,'Texto de teste\n\nB');
  await page.getByRole('button',{name:'Atualizar modelo selecionado'}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await page.getByText('Modelo salvo e recarregado: Modelo formatado',{exact:true}).waitFor();
  assert.equal((await page.evaluate(()=>window.salvo)).id,salvo.id);
  await mkdir('artifacts',{recursive:true});assert.equal(await page.locator('#usar-modelo').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(21, 49, 148)');
  const acessibilidade=await new AxeBuilder({page}).include('#modelos-documento').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(acessibilidade.violations.map(v=>v.id),[]);assert.deepEqual(erros,[]);
  console.log('Modelos: busca sem acentos além de 200, teclado, salvar/recarregar, atualizar, negrito/itálico, linhas em branco e acessibilidade passaram.');
}finally{await browser.close();server.close();}
