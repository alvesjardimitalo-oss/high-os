// Regras do intermediário dos avisos (apps-script/avisos-discord/Codigo.gs), rodando o próprio
// arquivo do Apps Script no Node. Confere quem pode publicar e o que o Discord recebe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { avisoEntrega, avisoRecolhimento, corpoWebhook } from '../assets/js/avisos.js';

const ctx = vm.createContext({ console });
vm.runInContext(readFileSync(new URL('../apps-script/avisos-discord/Codigo.gs', import.meta.url), 'utf8'), ctx);
const { podePublicar, limparCorpo } = ctx;

test('só staff ativa publica (CONSULTA, RH_* e inativos não)', () => {
  assert.equal(podePublicar({ role: 'ADMIN' }), true);
  assert.equal(podePublicar({ role: 'staff', active: true }), true);
  assert.equal(podePublicar({ role: 'PADRINHO' }), true);
  assert.equal(podePublicar({ role: 'CONSULTA' }), false);
  assert.equal(podePublicar({ role: 'RH_METRICAS' }), false);
  assert.equal(podePublicar({ role: 'ADMIN', active: false }), false);
  assert.equal(podePublicar({}), false);
  assert.equal(podePublicar(null), false);
});

test('avisos reais do painel passam intactos, com menções bloqueadas e nome fixo do bot', () => {
  const dados = { group: 'ARMAS01', faccao: 'EGITO', lider: 'Fulano', sublider: 'Ciclano', segmento: 'ARMAS', local: 'Favela X', motivo: 'baixo contingente', oferta: '' };
  for (const aviso of [avisoEntrega(dados), avisoRecolhimento(dados)]) {
    const original = corpoWebhook(aviso);
    const limpo = limparCorpo(original, 'Ilegal High - Bot Central');
    assert.deepEqual(JSON.parse(JSON.stringify(limpo.embeds)), JSON.parse(JSON.stringify(original.embeds)), 'embed não pode mudar');
    assert.equal(limpo.username, 'Ilegal High - Bot Central');
    assert.deepEqual(JSON.parse(JSON.stringify(limpo.allowed_mentions)), { parse: [] });
  }
});

test('corpo fora do formato é recusado e campos estranhos são descartados', () => {
  assert.throws(() => limparCorpo(null, 'x'), /formato/);
  assert.throws(() => limparCorpo({ content: '@everyone' }, 'x'), /formato/);
  assert.throws(() => limparCorpo({ embeds: [] }, 'x'), /formato/);
  assert.throws(() => limparCorpo({ embeds: [{}, {}, {}, {}] }, 'x'), /formato/);
  assert.throws(() => limparCorpo({ embeds: [{ description: 'a'.repeat(4096) }, { description: 'b'.repeat(4096) }] }, 'x'), /grande/);
  const r = limparCorpo({ content: '@everyone olha', username: 'Outro nome', embeds: [{ title: 'T', image: { url: 'javascript:alert(1)' }, extra: 1 }] }, 'Bot');
  assert.equal(r.content, undefined);
  assert.equal(r.username, 'Bot');
  assert.deepEqual(JSON.parse(JSON.stringify(r.embeds)), [{ title: 'T' }]);
});
