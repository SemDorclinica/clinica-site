// Documento ASSINADO (nov/2026): o rótulo do tipo e os dois botões que ele ganha nas listas do atendimento e da
// ficha — "Salvar em PDF" (o arquivo assinado, com o nome que a farmácia vê) e "Enviar ao paciente pelo WhatsApp"
// (a fila do CRM; fora da janela de 24 h vai o modelo aprovado semdor_documento com o PDF no cabeçalho).
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const rotuloTipo=t=>({ReceituarioControleEspecial:'Receituário de Controle Especial',PedidoExame:'Pedido de exame',RelatorioEvolucao:'Relatório clínico',LaudoMedico:'Laudo médico'}[t]||t);
export function botoesDoAssinado(d,podePrescrever){
  if(d.classe!=='documento'||!d.assinadoEm||d.canceladaEm)return '';
  const dados=`data-id="${Number(d.id)}" data-numero="${esc(d.numero)}" data-tipo-doc="${esc(d.tipo)}"`;
  return `<button class="secundario" data-acao="salvar-pdf" ${dados}>Salvar em PDF</button>${podePrescrever?`<button data-acao="enviar-whatsapp" ${dados}>Enviar ao paciente pelo WhatsApp</button>`:''}`;
}
