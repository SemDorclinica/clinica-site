/* Auditoria WCAG 2.2 AA com axe-core, sobre o site já construído.
 *
 * ⚠️ Esta é a ÚNICA parte do projeto que usa npm, e ela é FERRAMENTA DE
 *    CONFERÊNCIA — nada daqui vai para o site publicado. O site continua sem
 *    uma linha de JavaScript, que é o que sustenta o `script-src 'none'`.
 *    Se um dia algo daqui aparecer em `publico/`, o desenho foi perdido.
 *
 *   python3 -m http.server 8099 --directory publico &
 *   npm i --no-save playwright @axe-core/playwright
 *   node ferramentas/acessibilidade.mjs
 *
 * Onde já houver um Chromium instalado, aponte-o em vez de baixar outro:
 *   CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome node ferramentas/acessibilidade.mjs
 * Sem isso o Playwright procura a build DELE e morre com "Executable doesn't
 * exist", que se lê como script quebrado e não como navegador ausente.
 */
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8099';
const rotas = [
  '/', '/clinica-da-dor/', '/acupuntura-medica/', '/bloqueio-simpatico-venoso/',
  '/especialidades/', '/convenios/', '/primeira-consulta/',
  '/dr-gustavo-lacerda/', '/contato/', '/politica-de-privacidade/', '/404.html',
];

const navegador = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const pagina = await (await navegador.newContext({
  viewport: { width: 1366, height: 900 },
})).newPage();

/* ⚠️ A CSP também é auditada aqui, e ela NÃO é assunto de acessibilidade —
 *    está neste arquivo porque é o único que já visita as 11 páginas num
 *    navegador de verdade. O axe não olha CSP; quem acusa é o console.
 *
 *    A rede nasce de um defeito real: 20 atributos `style=` inline passaram
 *    por 17 checagens, por esta auditoria e por toda conferência visual,
 *    porque o servidor local não mandava CSP nenhuma. Sob a política de
 *    produção o navegador os bloqueia EM SILÊNCIO — a página carrega e só o
 *    espaçamento some. Servir com a CSS ligada sem escutar o console
 *    resolveria metade: a página renderizaria como na clínica, e a violação
 *    continuaria invisível.
 */
let csp = 0;
pagina.on('console', m => {
  if (/Content Security Policy|Refused to (load|apply|execute)/i.test(m.text())) {
    console.log(`\n  ⛔ CSP: ${m.text().slice(0, 200)}`);
    csp++;
  }
});

let total = 0;
for (const rota of rotas) {
  await pagina.goto(BASE + rota, { waitUntil: 'load' });
  const r = await new AxeBuilder({ page: pagina })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  if (r.violations.length) {
    total += r.violations.length;
    console.log(`\n${rota}`);
    for (const v of r.violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}x)`);
      console.log(`     ${v.nodes[0].html.slice(0, 120)}`);
    }
  }
}

console.log(total
  ? `\n✗ ${total} violação(ões) de WCAG 2.2 AA`
  : `\n✓ nenhuma violação de WCAG 2.2 AA em ${rotas.length} páginas`);
console.log(csp
  ? `✗ ${csp} violação(ões) da CSP — o navegador BLOQUEIA isso na clínica`
  : `✓ nenhuma violação da CSP de produção`);

await navegador.close();
process.exit(total + csp ? 1 : 0);
