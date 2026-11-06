// Percurso contra a API de demonstração local. Nunca executa em pacientes reais.
import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const base=process.env.PORTAL_BASE || 'http://127.0.0.1:18120';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname),'Somente demonstração local');
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({...devices['Galaxy Tab S9'],viewport:{width:820,height:1180}});
const page=await context.newPage();const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await mkdir('artifacts/portal',{recursive:true});
async function entrar(){await page.getByLabel('Usuário',{exact:true}).fill('demo');await page.getByLabel('Senha',{exact:true}).fill('TabletDemo#2026');await page.getByRole('button',{name:'Entrar com segurança'}).click();await page.getByRole('heading',{name:'Termos de hoje',exact:true}).waitFor();}
try {
  await page.goto(base+'/profissional/termos.html');await page.getByRole('heading',{name:'Termos do paciente'}).waitFor();
  const sessao=await (await context.request.get(base+'/api/sessao')).json();assert.equal(sessao.demo,true);
  for(const width of [320,820,1280]){
    await page.setViewportSize({width,height:1000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Sem transbordamento na entrada');
  }
  await page.setViewportSize({width:820,height:1180});await entrar();
  await page.getByRole('button',{name:/Paciente fictício 2/}).click();
  await page.locator('input[name=modelos]:not(:disabled)').first().waitFor();
  assert.equal(await page.locator('#preparar input:not([name=modelos])').count(),0,'Coleta dispensa redigitar dados cadastrais');
  await page.screenshot({path:'artifacts/portal/coleta-sem-cpf-nascimento.png'});
  for(const checkbox of await page.locator('input[name=modelos]:not(:disabled)').all())await checkbox.check();
  await page.getByRole('button',{name:'Entregar tablet ao paciente'}).click();
  await page.locator('#canvas').waitFor();
  for(const path of ['/api/dia','/api/pacientes?q=Paciente','/api/pacientes/1','/api/documentos/1/via'])
    assert.equal((await context.request.get(base+path)).status(),403,'Modo paciente protege '+path);
  const cs=await (await context.request.get(base+'/api/coletas')).json();assert.equal(cs.length,2);
  for(let n=0;n<2;n++){
    await page.locator('#canvas').waitFor();
    assert.equal(await page.locator('#canvas').getAttribute('aria-disabled'),'true');
    assert.equal(await page.locator('#enviar').isDisabled(),true);
    for(const f of await page.locator('fieldset').all()){
      const isAllergy=(await f.locator('legend').innerText()).includes('Você tem alguma alergia conhecida?');
      if(!isAllergy)await f.getByLabel('Sim',{exact:true}).check();
    }
    const allergy=page.locator('fieldset').filter({hasText:'Você tem alguma alergia conhecida?'});
    if(n===0)assert.equal(await page.locator('#canvas').getAttribute('aria-disabled'),'true','Alergia vazia bloqueia a rubrica');
    else assert.equal(await allergy.getByLabel('Não',{exact:true}).isChecked(),true,'Segundo termo reaproveita a resposta de alergia já informada');
    await allergy.getByLabel(n===0?'Não':'Sim',{exact:true}).check();
    if(n===1)await page.getByLabel('Quais alergias? (opcional)').fill('Alergia fictícia para teste');
    assert.equal(await page.locator('#canvas').getAttribute('aria-disabled'),'false');
    const canvas=page.locator('#canvas');await canvas.scrollIntoViewIfNeeded();
    const box=await canvas.boundingBox();assert.ok(box);
    await page.mouse.move(box.x+40,box.y+box.height/2);await page.mouse.down();
    for(let x=40;x<box.width-40;x+=8)await page.mouse.move(box.x+x,box.y+box.height/2+Math.sin(x/24)*30);
    await page.mouse.up();
    const png=await canvas.evaluate(c=>c.toDataURL());
    await page.setViewportSize({width:1180,height:820});
    assert.equal(await canvas.evaluate(c=>c.toDataURL()),png,'Rotação preserva a rubrica');
    await page.locator('input[name=confirmo]').check();
    await page.screenshot({path:`artifacts/portal/termo-${n+1}-rubrica.png`});
    const anterior=await page.locator('h1').innerText();
    await page.locator('#enviar').click();
    await page.waitForFunction(t=>document.querySelector('h1')?.textContent!==t,anterior);
  }
  await page.getByRole('heading',{name:'Assinado e arquivado',exact:true}).waitFor({timeout:60000});
  await page.screenshot({path:'artifacts/portal/arquivado.png'});
  await page.getByRole('button',{name:'Retornar à equipe'}).click();
  await page.getByRole('heading',{name:'Termos de hoje',exact:true}).waitFor();
  await page.getByRole('button',{name:/Paciente fictício 2/}).click();
  const links=page.getByRole('link',{name:'Abrir via assinada'});await links.first().waitFor();assert.equal(await links.count(),2);
  const hashes=[];
  for(let i=0;i<2;i++){
    const url=await links.nth(i).getAttribute('href');const r=await context.request.get(base+url);assert.equal(r.status(),200);
    const bytes=await r.body();assert.equal(bytes.subarray(0,4).toString(),'%PDF');
    const repetida=await (await context.request.get(base+url)).body();assert.deepEqual(bytes,repetida);
    await writeFile(`artifacts/portal/termo-${i+1}-ficticio.pdf`,bytes);hashes.push(createHash('sha256').update(bytes).digest('hex'));
  }
  for(const width of [320,820,1280]){
    await page.setViewportSize({width,height:1000});
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Texto ampliado sem transbordamento');
    await page.evaluate(()=>document.documentElement.style.fontSize='');
  }
  assert.deepEqual(errors,[]);
  await writeFile('artifacts/portal/resultado.json',JSON.stringify({api:base,documentos:2,hashes,errors,verificacao:'Dados fictícios; dois termos, alergias, rubricas, rotação, privacidade, PDFs idênticos'},null,2));
  console.log('APROVADO: dois termos assinados e arquivados; alergias, modo paciente, rotação, fonte ampliada e PDFs idênticos.');
} finally {
  const s=await (await context.request.get(base+'/api/sessao')).json().catch(()=>({}));
  if(s.modo==='paciente')await context.request.post(base+'/api/encerrar',{headers:{'X-CSRF-TOKEN':s.csrf},data:{recusa:false}});
  await context.close();await browser.close();
}
