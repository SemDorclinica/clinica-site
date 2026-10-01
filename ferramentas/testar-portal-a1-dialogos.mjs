import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const fonte=await readFile('portal/profissional/a1.js','utf8');
const server=createServer((req,res)=>{
  if(req.url==='/a1.js'){res.setHeader('Content-Type','text/javascript');res.end(fonte);}
  else res.end('<!doctype html><title>Teste fictício A1</title>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  for(const acao of ['abrir','cadastrar','remover']){
    const resultado=await page.evaluate(async acao=>{
      document.body.innerHTML='<button id="meu-certificado">Meu certificado</button><dialog id="dialogo"></dialog>';
      const {criarA1}=await import('/a1.js');
      let soltar,chegou,operacao,consultas=0;
      const pausa=new Promise(r=>soltar=r),esperar=new Promise(r=>chegou=r);
      const estado={};
      const dialogo=(titulo,corpo,acoes)=>{
        const d=document.querySelector('#dialogo');d.innerHTML=`<h2>${titulo}</h2>${corpo}${acoes}`;if(!d.open)d.showModal();
      };
      const svc=criarA1({api:async path=>{
        if(path==='/clinico/a1'){
          if(++consultas===(acao==='abrir'?1:2)){chegou();await pausa;}
          return {habilitado:true,cadastrado:acao==='remover',titular:'Fictício',validoAte:'2027-01-01'};
        }
        return {};
      },dialogo,executar:fn=>operacao=fn(),esc:s=>s,dia:s=>s,toast:()=>{},estado:()=>estado,concluido:async()=>{}});
      if(acao==='abrir')operacao=svc.gerenciar();
      else await svc.gerenciar();
      if(acao==='cadastrar'){
        const arquivos=new DataTransfer();arquivos.items.add(new File(['ficticio'],'teste.pfx'));
        document.querySelector('#a1-arquivo').files=arquivos.files;
        document.querySelector('#a1-senha').value='senha-ficticia';document.querySelector('#a1-consentiu').checked=true;
      }
      if(acao!=='abrir')document.querySelector('#a1-'+acao).click();
      await esperar;
      dialogo('Outra revisão','<p>Documento fictício 502</p>','');
      soltar();await operacao;
      return {aberto:document.querySelector('#dialogo').open,titulo:document.querySelector('h2').textContent};
    },acao);
    assert.deepEqual(resultado,{aberto:true,titulo:'Outra revisão'},acao+' tardio fechou outra revisão');
  }
  console.log('A1: consulta inicial, cadastro e remoção atrasados preservam o novo diálogo.');
} finally {await browser.close();server.close();}
