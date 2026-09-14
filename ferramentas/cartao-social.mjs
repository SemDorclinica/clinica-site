// Renderiza um componente HTML da marca para o compartilhamento, sem imagem sintética.
import { chromium } from 'playwright';
const base=process.env.BASE ?? 'http://127.0.0.1:8100';
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
@font-face{font-family:Plex;src:url('${base}/estatico/fontes/plex-sans-400.woff2')}
@font-face{font-family:Serif;src:url('${base}/estatico/fontes/plex-serif-600.woff2')}
*{box-sizing:border-box}body{margin:0;background:#F3F6FC;color:#102B5C;font-family:Plex,Arial}
main{height:630px;padding:58px 72px;border-bottom:18px solid #123A9E;position:relative}
img{width:242px;height:auto;display:block;margin-bottom:54px}
h1{font:600 70px/1.12 Serif,Georgia;margin:0 0 25px;letter-spacing:-2px}
p{font-size:26px;margin:0;color:#374151}.site{position:absolute;bottom:48px;font-size:21px;color:#123A9E}
</style></head><body><main><img src="${base}/estatico/img/logo.png" alt="Clínica SemDor">
<h1>Clínica da dor<br>em Macaé.</h1><p>Avaliação e acompanhamento individual.</p>
<p class="site">clinicasemdormacae.com.br</p></main></body></html>`;
await page.route(base+'/__cartao-social.html',route=>route.fulfill({contentType:'text/html',body:html}));
await page.goto(base+'/__cartao-social.html',{waitUntil:'networkidle'});
await page.evaluate(()=>document.fonts.ready);
if(!await page.locator('img').evaluate(i=>i.complete && i.naturalWidth>0)) throw new Error('Logo não carregou');
if(!await page.evaluate(()=>document.fonts.check('600 70px Serif'))) throw new Error('Fonte não carregou');
await page.screenshot({path:'estatico/img/compartilhamento.png'});
await browser.close();
