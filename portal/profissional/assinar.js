// O documento pedido pelo WhatsApp (@SemDor fase 4, out/2026 — Clinica/docs/semdor-assistente.md).
// O médico escreveu "atestado Maria 2 dias" ao número da clínica e recebeu este link. Aqui ele
// revisa o texto, emite, assina com o A1 (a senha só existe nesta página) e, se quiser, manda o
// PDF ao paciente pela fila do CRM. O token do link vem depois do "#" (o navegador não o envia
// ao servidor nem ao Referer) e sai da barra de endereço assim que é lido.
const app = document.querySelector('#app');
let csrf = '';

function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'texto') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos) if (f) e.append(f);
  return e;
}

async function api(caminho, corpo) {
  const r = await fetch('/api' + caminho, {
    method: corpo === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: corpo === undefined ? {} : {'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf},
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (r.status === 204) return {};
  const json = await r.json().catch(() => ({}));
  if (!r.ok) {
    const erro = new Error(json.erro || (r.status === 401 ? 'O acesso deste link terminou.' : 'Não foi possível concluir agora.'));
    erro.status = r.status;
    throw erro;
  }
  return json;
}

function mostrar(...filhos) {
  app.replaceChildren(el('section', {class: 'link-documento card pilha'}, ...filhos));
  app.focus();
}

function fim(titulo, texto) {
  mostrar(el('h1', {texto: titulo}), el('p', {texto}),
    el('p', {class: 'muted', texto: 'Para outro documento, mande o pedido de novo pelo WhatsApp da clínica.'}));
}

function hora(ms) {
  return new Date(ms).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
}

function data(iso) {
  if (!iso) return '';
  const [a, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

async function iniciar() {
  const token = location.hash.slice(1);
  if (token) history.replaceState(null, '', location.pathname);
  try {
    csrf = (await api('/sessao')).csrf;
    if (token) await api('/link/abrir', {token});
    await desenhar();
  } catch (e) {
    fim('Este link não abre mais', e.status === 401
      ? 'O acesso deste link terminou (15 minutos) ou você saiu.'
      : e.message);
  }
}

async function desenhar(aviso) {
  const {rascunho: r, a1} = await api('/link/estado');
  const erro = el('p', {class: 'erro', role: 'alert'});
  const falhou = e => { erro.textContent = e.message; if (e.status === 401) fim('O acesso terminou', 'O acesso deste link terminou (15 minutos) ou você saiu.'); };
  const cabeca = el('div', {class: 'cabeca'},
    el('p', {class: 'sobre', texto: 'Pedido pelo WhatsApp'}),
    el('h1', {texto: r.rotulo}),
    el('p', {}, el('span', {class: 'paciente-link', texto: r.paciente}),
      r.nascimento ? el('span', {class: 'muted', texto: ` · nascimento ${data(r.nascimento)}`}) : null),
    el('p', {class: 'muted', texto: `${r.medico} · acesso até ${hora(r.expiraEm)}`}));
  const partes = [cabeca];
  if (aviso) partes.push(el('p', {class: 'nota', role: 'status', texto: aviso}));

  if (!r.documento) {
    const texto = el('textarea', {id: 'texto', rows: '8', maxlength: '4000', required: true});
    texto.value = r.texto;
    const dias = r.tipo === 'atestado' ? el('input', {id: 'dias', class: 'dias', type: 'number', min: '1', max: '60', inputmode: 'numeric', required: true}) : null;
    if (dias) dias.value = r.dias ?? '';
    const revisei = el('input', {type: 'checkbox', id: 'revisei'});
    const emitir = el('button', {type: 'submit', disabled: true, texto: 'Emitir documento'});
    revisei.addEventListener('change', () => { emitir.disabled = !revisei.checked; });
    const form = el('form', {class: 'pilha', onsubmit: async ev => {
      ev.preventDefault();
      emitir.disabled = true; emitir.textContent = 'Emitindo…'; erro.textContent = '';
      try {
        await api('/link/emitir', {texto: texto.value, dias: dias ? Number(dias.value) : null});
        await desenhar('Documento emitido. Confira o PDF e assine.');
      } catch (e) { falhou(e); emitir.disabled = !revisei.checked; emitir.textContent = 'Emitir documento'; }
    }},
      el('label', {for: 'texto', texto: 'Texto do documento'}), texto,
      dias ? el('label', {for: 'dias', texto: 'Dias de afastamento'}) : null, dias,
      el('label', {class: 'confirmacao'}, revisei, el('span', {texto: 'Revisei o texto e a paciente. O documento sai com a data de hoje.'})),
      erro, el('div', {class: 'acoes'}, emitir));
    partes.push(el('div', {class: 'passo'}, el('h2', {texto: '1. Revise e emita'}), form));
    mostrar(...partes);
    return;
  }

  const d = r.documento;
  partes.push(el('div', {class: 'passo feito'},
    el('h2', {texto: `Documento nº ${d.numero}`}),
    el('p', {texto: d.assinado ? 'Assinado digitalmente com o seu A1.' : r.concluido ? 'Emitido sem assinatura digital.' : 'Emitido. Falta assinar ou concluir.'}),
    el('p', {}, el('a', {href: '/api/link/pdf', target: '_blank', rel: 'noopener', texto: 'Abrir o PDF'}))));

  if (!r.concluido) {
    const passo = el('div', {class: 'passo pilha'}, el('h2', {texto: '2. Assine'}));
    if (a1.habilitado && a1.cadastrado) {
      const senha = el('input', {id: 'senha', type: 'password', autocomplete: 'off', required: true, maxlength: '200'});
      const revisei = el('input', {type: 'checkbox', id: 'revisei-pdf'});
      const assinar = el('button', {type: 'submit', texto: 'Assinar com meu A1'});
      passo.append(el('form', {class: 'pilha', onsubmit: async ev => {
        ev.preventDefault();
        if (!revisei.checked) { erro.textContent = 'Confirme que conferiu o PDF antes de assinar.'; return; }
        assinar.disabled = true; assinar.textContent = 'Assinando…'; erro.textContent = '';
        try {
          const {id} = await api('/link/a1/preparar', {confirmouAlergia: true});
          await api(`/link/a1/${id}/assinar`, {senha: senha.value});
          senha.value = '';
          await desenhar('Assinado com o seu A1.');
        } catch (e) { senha.value = ''; falhou(e); assinar.disabled = false; assinar.textContent = 'Assinar com meu A1'; }
      }},
        el('p', {class: 'muted', texto: `Certificado: ${a1.titular ?? 'A1 cadastrado'}.`}),
        el('label', {class: 'confirmacao'}, revisei, el('span', {texto: 'Conferi o PDF.'})),
        el('label', {for: 'senha', texto: 'Senha do certificado A1'}), senha,
        erro, el('div', {class: 'acoes'}, assinar)));
    } else {
      passo.append(el('p', {class: 'aviso', texto: a1.habilitado
        ? 'Seu A1 ainda não está cadastrado no portal. Cadastre em Consultório → Meu certificado e peça o documento de novo, ou conclua sem assinatura digital.'
        : 'A assinatura com A1 ainda não foi liberada no portal. Você pode concluir sem assinatura digital e assinar a via impressa.'}), erro);
    }
    const semA1 = el('button', {type: 'button', class: 'secundario', texto: 'Concluir sem assinatura digital', onclick: async () => {
      semA1.disabled = true; erro.textContent = '';
      try { await api('/link/concluir', {}); await desenhar('Documento concluído sem assinatura digital.'); }
      catch (e) { falhou(e); semA1.disabled = false; }
    }});
    passo.append(el('div', {class: 'acoes'}, semA1));
    partes.push(passo);
    mostrar(...partes);
    return;
  }

  const passo = el('div', {class: 'passo pilha'}, el('h2', {texto: '3. Envie ao paciente (opcional)'}));
  if (r.enviado) passo.append(el('p', {class: 'nota', texto: 'O PDF já está na fila do WhatsApp da clínica.'}));
  else {
    const enviar = el('button', {type: 'button', texto: 'Enviar o PDF pelo WhatsApp da clínica', onclick: async () => {
      enviar.disabled = true; erro.textContent = '';
      try {
        const res = await api('/link/enviar', {});
        if (res.ok) await desenhar(res.frase);
        else { erro.textContent = res.frase; enviar.disabled = false; }
      } catch (e) { falhou(e); enviar.disabled = false; }
    }});
    passo.append(el('p', {class: 'muted', texto: 'Vai pelo número oficial da clínica, para o celular da ficha.'}), erro, el('div', {class: 'acoes'}, enviar));
  }
  const sair = el('button', {type: 'button', class: 'secundario', texto: 'Sair', onclick: async () => {
    try { await api('/link/sair', {}); } catch { /* o acesso já terminou */ }
    fim('Pronto', 'O documento está no prontuário da paciente.');
  }});
  passo.append(el('div', {class: 'acoes'}, sair));
  partes.push(passo);
  mostrar(...partes);
}

// Tocar outro link (ou o mesmo) com a página já aberta só troca o "#": recomeça daqui.
addEventListener('hashchange', () => { if (location.hash.length > 1) iniciar(); });
iniciar();
