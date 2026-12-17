// Mensagem do campo, em português, ao lado do campo (dez/2026, QA #63): a validação nativa do navegador fala o idioma do
// navegador e não diz a faixa aceita. O formulário que usa isto leva `novalidate` e confere os valores por conta própria.
export function mostrarErroDeCampo(campo,texto){
  limparErroDeCampo(campo);
  const aviso=document.createElement('small');
  aviso.className='erro-campo';aviso.id=`${campo.id||campo.name}-erro`;aviso.setAttribute('role','alert');aviso.textContent=texto;
  campo.insertAdjacentElement('afterend',aviso);
  campo.setAttribute('aria-invalid','true');campo.setAttribute('aria-describedby',aviso.id);
}
export function limparErroDeCampo(campo){
  campo.parentElement?.querySelector('.erro-campo')?.remove();
  campo.removeAttribute('aria-invalid');campo.removeAttribute('aria-describedby');
}
