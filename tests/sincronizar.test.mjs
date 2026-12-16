// Atualizar pela planilha: a prévia precisa mostrar exatamente o que muda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { daMatriz, diferencasDaBase } from '../assets/js/base.js';

const CAB = ['SEGMENTO', 'GROUP', 'QG / LOCALIZAÇÃO', 'ASSUMIDO', 'NOME DA FACÇÃO', 'ID DO LÍDER', 'STATUS'];
const base = (linhas, extra = {}) => ({ cadastro: daMatriz([CAB, ...linhas], 'cadastro'), ...extra });

test('igual: nenhuma mudança', () => {
  const l = [['ARMAS', 'ARMAS01', 'QG A', 'SIM', 'EGITO', '1 - WES', 'COMPLETO']];
  assert.equal(diferencasDaBase(base(l), base(l)).total, 0);
});

test('mostra o campo alterado com antes e depois, pelo GROUP', () => {
  const d = diferencasDaBase(
    base([['ARMAS', 'ARMAS03', 'QG', 'NÃO', '', '', 'DISPONÍVEL']]),
    base([['ARMAS', 'ARMAS03', 'QG', 'SIM', 'ORDEM DA COROA', '9 - REI', 'COMPLETO']]));
  assert.equal(d.total, 1);
  const [x] = d.abas.cadastro.alteradas;
  assert.equal(x.rotulo, 'ARMAS03');
  assert.deepEqual(x.campos.map((c) => c.coluna), ['ASSUMIDO', 'NOME DA FACÇÃO', 'ID DO LÍDER']);
  assert.deepEqual(x.campos[1], { coluna: 'NOME DA FACÇÃO', antes: '', depois: 'ORDEM DA COROA' });
});

test('colunas que o sistema calcula (STATUS, QG, SEGMENTO) não contam', () => {
  const d = diferencasDaBase(
    base([['ARMAS', 'ARMAS01', 'QG A', 'SIM', 'EGITO', '1', 'PENDENTE']]),
    base([['X', 'ARMAS01', 'QG B', 'SIM', 'EGITO', '1', 'COMPLETO']]));
  assert.equal(d.total, 0);
});

test('linhas novas e removidas aparecem pelo nome do group', () => {
  const d = diferencasDaBase(
    base([['ARMAS', 'ARMAS01', '', 'NÃO'], ['ARMAS', 'ARMAS02', '', 'NÃO']]),
    base([['ARMAS', 'ARMAS01', '', 'NÃO'], ['ARMAS', 'ARMAS07', '', 'NÃO']]));
  assert.deepEqual(d.abas.cadastro.novas, ['ARMAS07']);
  assert.deepEqual(d.abas.cadastro.removidas, ['ARMAS02']);
});

test('aceita a cópia da base (listas) de um lado e abas do outro; espaços e maiúsculas da coluna não contam', () => {
  const nova = base([['ARMAS', 'ARMAS01', '', 'SIM', 'EGITO ']]);
  const copia = { cadastro: [{ id: 'ARMAS01', valores: { 'nome da facção': 'EGITO', ASSUMIDO: 'SIM', GROUP: 'ARMAS01', 'ID DO LÍDER': '' } }] };
  assert.equal(diferencasDaBase(copia, nova).total, 0);
});

test('aba ausente de um lado não quebra', () => {
  const d = diferencasDaBase({}, base([['ARMAS', 'ARMAS01']]));
  assert.deepEqual(d.abas.cadastro.novas, ['ARMAS01']);
  assert.equal(d.abas.historico.novas.length, 0);
});
