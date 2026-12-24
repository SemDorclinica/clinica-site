// A conferência é explícita; campos vazios nunca são interpretados como "sem consumo".
export function quantidadeMaterial(texto) {
  const valor = String(texto ?? '').trim();
  if (!valor) return null;
  if (!/^\d{1,11}([.,]\d{1,3})?$/.test(valor)) throw new Error('Use quantidade positiva com até três casas decimais.');
  const numero = Number(valor.replace(',', '.'));
  if (!Number.isFinite(numero) || numero <= 0 || numero >= 100000000000) throw new Error('Informe uma quantidade positiva dentro do limite permitido.');
  return numero;
}

export function lerMateriais(linhas, semConsumo) {
  const materiais = [];
  for (const linha of linhas) {
    const quantidade = quantidadeMaterial(linha.quantidade);
    if (quantidade === null) continue;
    if (!Number.isInteger(linha.itemId) || linha.itemId <= 0) throw new Error('Atualize o catálogo de materiais.');
    const lote = String(linha.lote ?? '').trim();
    if (lote.length > 60) throw new Error('O lote deve ter até 60 caracteres.');
    materiais.push({itemId: linha.itemId, quantidade, lote: lote || null});
  }
  if ((!materiais.length && !semConsumo) || (materiais.length && semConsumo))
    throw new Error('Informe os materiais usados ou marque que não houve consumo.');
  return {materiais, semConsumo: Boolean(semConsumo)};
}

export function perguntarMateriais({dados, dialog, abrirDialogo, esc, confirmar}) {
  if (!Array.isArray(dados?.itens)) throw new Error('Não foi possível carregar o estoque. Tente novamente. O atendimento permanece concluído.');
  let sequencia = 0;
  const linha = item => {
    const numero = sequencia++;
    return `<fieldset class="material-consumo" data-material data-item="${Number(item.itemId)}" data-busca="${esc((item.nome+' '+(item.codigoInterno||'')).toLocaleLowerCase())}"><legend>${esc(item.nome)}</legend><p class="suave">${esc(item.codigoInterno||'')} · Disponível: ${esc(item.saldo)} ${esc(item.unidade)}</p><div class="campos-material"><div><label for="quantidade-material-${numero}">Quantidade em ${esc(item.unidade)}</label><input id="quantidade-material-${numero}" data-quantidade inputmode="decimal" maxlength="15" autocomplete="off" value="${esc(item.quantidadeUtilizada||'')}"></div><div><label for="lote-material-${numero}">Lote utilizado${item.exigirLote?' (obrigatório)':''}</label><input id="lote-material-${numero}" data-lote maxlength="60" autocomplete="off" value="${esc(item.lote||'')}"></div></div><button class="secundario" type="button" data-outro-lote>Outro lote deste produto</button></fieldset>`;
  };
  abrirDialogo('Quais materiais foram usados?', `<p>Registro opcional após o atendimento. A evolução e a conclusão da sessão não mudam.</p><p role="status">${esc(dados.pendencia?'Consumo registrado; baixa pendente. '+dados.pendencia:dados.conferido?(dados.semConsumo?'Sem consumo declarado.':'Baixa registrada.'):'Não informado. Fechar esta janela não declara ausência de consumo.')}</p><label for="buscar-material">Buscar produto ou código</label><input id="buscar-material" maxlength="120" autocomplete="off"><p class="suave">O filtro mantém as quantidades preenchidas. Para usar mais de um lote, acrescente outra linha do produto.</p><div id="lista-materiais">${dados.itens.map(linha).join('')}</div>${!dados.itens.length?'<p>Nenhum produto para procedimentos cadastrado. Se houve consumo, solicite o cadastro à gestão e registre os materiais depois.</p>':''}<label class="declaracao-consumo"><input id="sem-consumo" type="checkbox"> Confirmo que não houve consumo de materiais nesta sessão</label>`, `<button class="secundario" data-fechar>Fechar</button>${dados.conferido?'':`<button id="confirmar-materiais">${dados.registrado?'Tentar baixa novamente':'Registrar materiais'}</button>`}`);
  const lista = dialog.querySelector('#lista-materiais');
  dialog.querySelector('#sem-consumo').checked=Boolean(dados.semConsumo);
  if(dados.registrado||dados.conferido){
    lista.querySelectorAll('input,button').forEach(el=>el.disabled=true);
    dialog.querySelector('#sem-consumo').disabled=true;
  }
  dialog.querySelector('#buscar-material').oninput = e => {
    const termo = e.target.value.trim().toLocaleLowerCase();
    lista.querySelectorAll('[data-material]').forEach(el => { el.hidden = !el.dataset.busca.includes(termo); });
  };
  lista.onclick = e => {
    const botao = e.target.closest('[data-outro-lote]');
    if (!botao) return;
    const atual = botao.closest('[data-material]');
    const item = dados.itens.find(i => i.itemId === Number(atual.dataset.item));
    atual.insertAdjacentHTML('afterend', linha({...item, quantidadeUtilizada:null, lote:null}));
  };
  const botaoConfirmar=dialog.querySelector('#confirmar-materiais');
  if(!botaoConfirmar)return;
  botaoConfirmar.onclick = () => {
    try {
      const pedido = lerMateriais([...lista.querySelectorAll('[data-material]')].map(el => ({itemId:Number(el.dataset.item),quantidade:el.querySelector('[data-quantidade]').value,lote:el.querySelector('[data-lote]').value})),dialog.querySelector('#sem-consumo').checked);
      dialog.querySelector('#erro-dialogo').textContent = '';
      confirmar(pedido);
    } catch (e) { dialog.querySelector('#erro-dialogo').textContent = e.message; }
  };
}
