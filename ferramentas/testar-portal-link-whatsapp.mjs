// O documento pedido pelo WhatsApp (@SemDor fase 4), com contrato simulado: o token sai da barra de
// endereço, a página revisa, emite, assina com A1 e envia; o nome com marcação não vira HTML; e a
// tela cabe no celular com a fonte em 200%. O percurso contra a API real é o LinkWhatsAppHttpTests do Clinica.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const tipos = {'/profissional/assinar.html': 'text/html', '/profissional/assinar.js': 'text/javascript',
  '/profissional/assinar.css': 'text/css', '/portal.css': 'text/css', '/marca/cores.css': 'text/css', '/marca/logo.png': 'image/png'};
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!tipos[pathname]) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', tipos[pathname]);
  try { res.end(await readFile(path.join('portal', pathname.slice(1)))); } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true});
const ataque = '<img src=x onerror="window.__injecao=1">';
const token = 'A'.repeat(64);
let aberto = false, documento = null, concluido = false, assinado = false, enviado = false, senhaRecebida = null;
const chamadas = [];
const erros = []; page.on('pageerror', e => erros.push(e.message));

await page.route('**/api/**', async route => {
  const url = new URL(route.request().url()); const corpo = route.request().postDataJSON?.() ?? null;
  chamadas.push(url.pathname);
  if (route.request().method() === 'POST') assert.equal(route.request().headers()['x-csrf-token'], 'teste');
  let json = {};
  if (url.pathname === '/api/sessao') json = {csrf: 'teste', modo: 'entrada'};
  else if (url.pathname === '/api/link/abrir') { assert.equal(corpo.token, token); if (aberto) { await route.fulfill({status: 400, json: {erro: 'Este link já foi usado ou venceu.'}}); return; } aberto = true; await route.fulfill({status: 204}); return; }
  else if (url.pathname === '/api/link/estado') json = {
    rascunho: {paciente: 'Maria Fictícia ' + ataque, nascimento: '1980-01-15', tipo: 'atestado', rotulo: 'Atestado',
      texto: 'Atesto 2 dias. ' + ataque, dias: 2, documento: documento && {...documento, assinado}, concluido, assinadoComA1: assinado,
      enviado, medico: 'Dra. Fictícia', expiraEm: Date.now() + 900000},
    a1: {habilitado: true, cadastrado: true, titular: 'PROFISSIONAL FICTICIO'}};
  else if (url.pathname === '/api/link/emitir') { assert.equal(corpo.dias, 3); documento = {id: 9, numero: '2026/0009'}; json = {id: 9, tipo: 'documento', numero: '2026/0009'}; }
  else if (url.pathname === '/api/link/a1/preparar') { assert.equal(corpo.confirmouAlergia, true); json = {id: '00000000-0000-0000-0000-000000000001'}; }
  else if (url.pathname.endsWith('/assinar')) { senhaRecebida = corpo.senha; assinado = true; concluido = true; json = {estado: 'concluido'}; }
  else if (url.pathname === '/api/link/enviar') { enviado = true; json = {ok: true, frase: 'Na fila do CRM.'}; }
  else if (url.pathname === '/api/link/sair') { await route.fulfill({status: 204}); return; }
  await route.fulfill({json});
});

async function cabe() {
  for (const width of [320, 390, 820]) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(() => document.documentElement.style.fontSize = '200%');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Cabe em ' + width + 'px com fonte 200%');
    await page.evaluate(() => document.documentElement.style.fontSize = '');
  }
  await page.setViewportSize({width: 390, height: 844});
}

try {
  const base = `http://127.0.0.1:${server.address().port}/profissional/assinar.html`;
  await page.goto(base + '#' + token);
  await page.getByRole('heading', {name: 'Atestado'}).waitFor();
  assert.equal(new URL(page.url()).hash, '', 'O token sai da barra de endereço');
  assert.ok((await page.textContent('main')).includes('<img'), 'O nome aparece como texto, não como HTML');
  await cabe();

  const emitir = page.getByRole('button', {name: 'Emitir documento'});
  assert.ok(await emitir.isDisabled(), 'Emitir só depois de marcar a revisão');
  await page.getByLabel('Dias de afastamento').fill('3');
  await page.getByText('Revisei o texto e a paciente').click();
  await emitir.click();
  await page.getByRole('heading', {name: 'Documento nº 2026/0009'}).waitFor();
  assert.equal(await page.getByRole('link', {name: 'Abrir o PDF'}).getAttribute('href'), '/api/link/pdf');
  await cabe();

  await page.getByLabel('Senha do certificado A1').fill('senha-ficticia');
  await page.getByRole('button', {name: 'Assinar com meu A1'}).click();
  await page.getByRole('alert').filter({hasText: 'Confirme que conferiu o PDF'}).waitFor();
  assert.equal(senhaRecebida, null, 'Sem conferir o PDF, nada é assinado');
  await page.getByText('Conferi o PDF.').click();
  await page.getByRole('button', {name: 'Assinar com meu A1'}).click();
  await page.getByText('Assinado digitalmente com o seu A1.').waitFor();
  assert.equal(senhaRecebida, 'senha-ficticia');

  await page.getByRole('button', {name: 'Enviar o PDF pelo WhatsApp da clínica'}).click();
  await page.getByText('Na fila do CRM.').waitFor();
  await cabe();
  await page.getByRole('button', {name: 'Sair'}).click();
  await page.getByRole('heading', {name: 'Pronto'}).waitFor();

  // Recarregar com o mesmo link: ele não abre de novo.
  await page.goto(base + '#' + token);
  await page.getByRole('heading', {name: 'Este link não abre mais'}).waitFor();

  assert.equal(await page.evaluate(() => window.__injecao), undefined, 'Nenhuma marcação foi executada');
  assert.deepEqual(erros, []);
  console.log('Link do WhatsApp: revisão, emissão, A1, envio e reabertura conferidos (' + chamadas.length + ' chamadas).');
} finally {
  await browser.close();
  server.close();
}
