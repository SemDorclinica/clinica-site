// O progresso acompanha a requisição real; nunca simula percentual de conclusão.
export function textoProgressoInfusao(path, body) {
  if (/\/a1\/.+\/assinar$/.test(path)) return 'Assinando e arquivando documento…';
  if (/\/safeid\/.+\/concluir$/.test(path)) return 'Assinando e arquivando documento…';
  if (/\/safeid$/.test(path) && body !== undefined) return 'Preparando autorização da assinatura…';
  if (body?.tipo === 'infusao') return 'Salvando prescrição de infusão…';
  if (/\/infusoes-externas$/.test(path)) return 'Registrando infusão realizada…';
  if (/\/infusoes(?:\/|\?|$)/.test(path)) {
    if (body === undefined) return /\/infusoes\/\d+$/.test(path) ? 'Atualizando a folha de infusão…' : 'Carregando fila de infusões…';
    const etapa = path.split('/').at(-1);
    return ({checar:'Registrando execução…',encerrar:'Encerrando execução…',horarios:'Salvando horários…',devolver:'Devolvendo à enfermagem…',cancelar:'Cancelando registro…'})[etapa] || null;
  }
  return null;
}
export function criarProgressoInfusao() {
  let atual;
  function limpar() { if (atual) { atual.close(); atual.remove(); atual = null; } }
  function iniciar(texto) {
    if (!texto) return () => {};
    limpar();
    const painel = document.createElement('dialog');
    painel.id = 'progresso-infusao';
    painel.setAttribute('aria-label', texto);
    painel.setAttribute('aria-describedby', 'progresso-infusao-ajuda');
    const indicador = document.createElement('span');
    indicador.className = 'indicador-progresso'; indicador.setAttribute('aria-hidden', 'true');
    const titulo = document.createElement('p'); titulo.textContent = texto; titulo.setAttribute('role', 'status');
    const ajuda = document.createElement('p'); ajuda.id = 'progresso-infusao-ajuda'; ajuda.className = 'suave';
    ajuda.textContent = 'Aguarde a confirmação do sistema.';
    painel.append(indicador, titulo, ajuda);
    painel.addEventListener('cancel', e => e.preventDefault());
    document.body.append(painel); atual = painel; painel.showModal();
    return () => { if (atual === painel) limpar(); };
  }
  return {iniciar, limpar};
}
