import test from 'node:test';
import assert from 'node:assert/strict';
import { acompanharMetricas } from '../assets/js/metricas-sync.js';
function setup(ler, desenhar = async () => {}) {
  const erros = [];
  const sync = acompanharMetricas({ ler, desenhar, aoErro: e => erros.push(e) });
  return { sync, erros, tick: () => sync.atualizar() };
}
test('abrir o controlador não consulta nem agenda leituras', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  let leituras = 0;
  const x = setup(async () => { leituras++; return {}; });
  t.mock.timers.tick(24 * 60 * 60 * 1000);
  assert.equal(leituras, 0);
  await x.sync.atualizar(true);
  t.mock.timers.tick(24 * 60 * 60 * 1000);
  assert.equal(leituras, 1);
  x.sync.parar();
});
test('nova coleta atualiza a tela; mesma coleta não perde filtros', async () => {
  let atual = { lidoEm: '2026-11-30T10:33:00Z', coletor: { status: 'ok' } }, vezes = 0;
  const x = setup(async () => atual, async () => { vezes++; });
  await x.sync.atualizar(true); await x.tick(); assert.equal(vezes, 1);
  atual = { ...atual, lidoEm: '2026-11-30T17:05:00Z' };
  await x.tick(); assert.equal(vezes, 2);
  await x.sync.atualizar(true); assert.equal(vezes, 3); x.sync.parar();
});
test('erro de sessão é atualizado mesmo sem coleta nova', async () => {
  let atual = { lidoEm: 'a', coletor: { status: 'ok' } }, vezes = 0;
  const x = setup(async () => atual, async () => { vezes++; });
  await x.tick(); atual = { ...atual, coletor: { status: 'sessao' } };
  await x.tick(); assert.equal(vezes, 2); x.sync.parar();
});
test('resposta atrasada não desenha depois de sair', async () => {
  let resolver, vezes = 0;
  const x = setup(() => new Promise(r => { resolver = r; }), async () => { vezes++; });
  const pendente = x.sync.atualizar(); x.sync.parar(); resolver({ lidoEm: 'a' });
  await pendente; assert.equal(vezes, 0);
});
test('falha de leitura permite nova tentativa', async () => {
  let vezes = 0, desenhos = 0;
  const x = setup(async () => { if (++vezes === 1) throw new Error('offline'); return {}; }, async () => { desenhos++; });
  await x.tick(); await x.tick(); assert.equal(x.erros.length, 1); assert.equal(desenhos, 1); x.sync.parar();
});
test('não executa leituras concorrentes', async () => {
  let resolver, vezes = 0;
  const x = setup(() => { vezes++; return new Promise(r => { resolver = r; }); });
  const pendente = x.sync.atualizar(); await x.sync.atualizar(true);
  assert.equal(vezes, 1); resolver({}); await pendente; x.sync.parar();
});

