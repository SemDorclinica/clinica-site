import assert from 'node:assert/strict';
import {vincularPreparoCompartilhado} from '../portal/profissional/grupos-infusao.js';
class Campo extends EventTarget { constructor(value){super();this.value=value;} }
const item=(grupo,volume)=>({grupo,campos:{volume:new Campo(volume),hora:new Campo('09:00'),via:new Campo('0')}});
const itens=[item(1,'250 mL'),item(1,'250 mL'),item(2,'100 mL'),item(null,'50 mL')];
vincularPreparoCompartilhado(itens);
itens[0].campos.volume.value='300 mL';itens[0].campos.volume.dispatchEvent(new Event('input'));
assert.deepEqual(itens.map(i=>i.campos.volume.value),['300 mL','300 mL','100 mL','50 mL']);
itens[1].campos.hora.value='10:30';itens[1].campos.hora.dispatchEvent(new Event('change'));
assert.deepEqual(itens.map(i=>i.campos.hora.value),['10:30','10:30','09:00','09:00']);
itens[1].campos.via.value='1';itens[1].campos.via.dispatchEvent(new Event('change'));
assert.deepEqual(itens.map(i=>i.campos.via.value),['1','1','0','0']);
console.log('Preparo compartilhado: volume, horário e via sincronizados somente dentro da mesma infusão.');
