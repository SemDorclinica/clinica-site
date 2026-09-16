import { chromium } from 'playwright';
import { isolarAnalytics, TAG_URL } from './analytics-teste.mjs';
import { AxeBuilder } from '@axe-core/playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const BASE=process.env.BASE ?? 'http://127.0.0.1:8099';
const sitemap=await readFile('publico/sitemap.xml','utf8');
const routes=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname).concat('/404.html');
if(routes.length<2 || new Set(routes).size!==routes.length) throw new Error('Sitemap sem rotas ou com duplicatas');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
await mkdir('artifacts',{recursive:true});
const failures=[];
const results=[];
for (const width of [390,1366]) {
 const context=await browser.newContext({viewport:{width,height:900}});
 await isolarAnalytics(context);
 const page=await context.newPage();
 page.on('console',m=>{if(/Content Security Policy|Refused to (load|apply|execute)/i.test(m.text())) failures.push(m.text());});
 page.on('pageerror',e=>failures.push(e.message));
 page.on('requestfailed',r=>failures.push('Request falhou: '+r.url()));
 page.on('request',r=>{if(!r.url().startsWith(BASE) && r.url()!==TAG_URL) failures.push('Recurso externo: '+r.url());});
 for (const route of routes) {
  const response=await page.goto(BASE+route,{waitUntil:'networkidle'});
  if(response.status() !== (route==='/404.html' ? 404 : 200)) failures.push(`${route}: HTTP ${response.status()}`);
  await page.evaluate(()=>document.fonts.ready);
  for(const img of await page.locator('img[loading="lazy"]').all()){
   await img.scrollIntoViewIfNeeded();
   await page.waitForFunction(elemento=>elemento.complete,await img.elementHandle());
  }
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  const broken=await page.locator('img').evaluateAll(imgs=>imgs.filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src));
  if(broken.length) failures.push(...broken);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  if(overflow) failures.push(`${width} ${route}: overflow horizontal`);
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
  for(const v of axe.violations) failures.push(`${width} ${route}: ${v.id} ${v.nodes[0].html}`);
  results.push({route,width,status:response.status(),violations:axe.violations.length,overflow});
  if(['/','/contato/','/dr-gustavo-lacerda/','/a-clinica/','/para-pacientes/','/atendimento/','/clinica-da-dor/'].includes(route)) await page.screenshot({path:`artifacts/${route==='/'?'inicio':route.replaceAll('/','')}-${width}.png`,fullPage:true});
  if(route==='/') await page.screenshot({path:`artifacts/previa-${width}.png`});
 }
 await page.goto(BASE+'/');
 await page.keyboard.press('Tab');
 if(await page.locator(':focus').getAttribute('class')!=='pular') failures.push('Link pular não é o primeiro foco');
 await page.keyboard.press('Enter');
 // A navegação por fragmento conclui o foco após a ação de teclado. Esperar o
 // resultado do navegador evita medir o foco anterior sem mudar o comportamento.
 try {
  await page.waitForFunction(()=>location.hash==='#conteudo' && document.activeElement?.id==='conteudo',null,{timeout:5000});
 } catch {
  failures.push('Pular não transfere foco ao conteúdo');
 }
 const faq=page.locator('details').first();
 await faq.locator('summary').click();
 if(await faq.getAttribute('open')===null) failures.push('FAQ não abriu');
 await page.getByRole('navigation',{name:'Principal',exact:true}).getByRole('link',{name:'Contato',exact:true}).click();
 if(!page.url().endsWith('/contato/')) failures.push('Navegação para contato falhou');
 const maps=page.getByRole('link',{name:'Abrir no Google Maps'});
 if(await maps.getAttribute('href')!=='https://share.google/917RfsL9sAeewtNC8') failures.push('Link Maps divergente');
 await page.getByRole('navigation',{name:'Principal',exact:true}).getByRole('link',{name:'Para pacientes',exact:true}).click();
 await page.getByRole('link',{name:'Veja o que levar',exact:true}).click();
 const indice=page.getByRole('navigation',{name:'Nesta página',exact:true});
 const anchor=indice.getByRole('link').first();
 await anchor.click();
 if(!new URL(page.url()).hash) failures.push('Índice da página não navega para a seção');
 await page.goto(BASE+'/atendimento/');
 const agendar=page.getByRole('link',{name:'Agendar pelo WhatsApp',exact:true});
 if(await agendar.getAttribute('href')!=='https://wa.me/5522999577446') failures.push('Agendamento com número divergente');
 if(!await page.getByText('O agendamento é confirmado pela recepção.',{exact:true}).isVisible()) failures.push('Confirmação de agendamento ausente');
 await context.close();
}
const narrow=await browser.newPage({viewport:{width:320,height:900}});
await isolarAnalytics(narrow.context());
for(const route of routes){await narrow.goto(BASE+route);if(await narrow.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)) failures.push(`320 ${route}: overflow`);}
const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:900}});
const staticPage=await nojs.newPage();
await staticPage.goto(BASE+'/');
await staticPage.getByRole('link',{name:'Conheça a clínica',exact:true}).click();
if(!staticPage.url().endsWith('/a-clinica/')) failures.push('Navegação sem JavaScript falhou');
await staticPage.goto(BASE+'/atendimento/');
const question=staticPage.locator('details').first();
await question.locator('summary').press('Enter');
if(await question.getAttribute('open')===null) failures.push('FAQ sem JavaScript não abriu por teclado');
await nojs.close();
await browser.close();
await writeFile('artifacts/auditoria-browser.json',JSON.stringify({results,failures},null,2));
console.log(JSON.stringify({pages:routes.length,viewports:[320,390,1366],failures},null,2));
process.exit(failures.length?1:0);
