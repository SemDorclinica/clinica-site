// Os estados vêm do mesmo cálculo usado pela fila do aplicativo Windows.
export function etapasDaFila(p, esc) {
  if (!p.etapas?.length) return '';
  return `<ol class="etapas-fila-infusao" aria-label="Etapas da infusão">${p.etapas.map(e => {
    const classe = e.concluida ? 'concluida' : e.atencao ? 'atencao atual' : e.atual ? 'atual' : 'proxima';
    const estado = e.concluida ? 'Concluída' : e.atencao ? 'Precisa de revisão' : e.atual ? 'Etapa atual' : 'Próxima etapa';
    return `<li class="${classe}" data-etapa-infusao="${esc(e.codigo)}" ${e.atual ? 'aria-current="step"' : ''}><span class="marcador-etapa" aria-hidden="true">${e.concluida ? '✓' : e.atencao ? '!' : e.atual ? '◉' : '○'}</span><div><strong>${esc(e.titulo)}</strong><small>${estado}</small></div></li>`;
  }).join('')}</ol>`;
}
