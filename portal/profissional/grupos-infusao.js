// O preparo pertence à infusão; alterar qualquer cópia atualiza os medicamentos do grupo.
export function vincularPreparoCompartilhado(itens) {
  for (const item of itens.filter(i => i.grupo != null)) {
    for (const [campo, elemento] of Object.entries(item.campos)) {
      if (!elemento) continue;
      const atualizar = () => {
        for (const outro of itens) {
          if (outro.grupo === item.grupo && outro.campos[campo] && outro.campos[campo] !== elemento)
            outro.campos[campo].value = elemento.value;
        }
      };
      elemento.addEventListener('input', atualizar);
      elemento.addEventListener('change', atualizar);
      elemento.title = `Preparo compartilhado da infusão ${item.grupo}`;
    }
  }
}
