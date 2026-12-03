import test from 'node:test';
import assert from 'node:assert/strict';
import { opcoesPapel, bloqueioUsuario } from '../assets/js/base.js';

const equipe = [
  { email: 'italo@x.com', role: 'ADMIN' },
  { email: 'ana@x.com', role: 'STAFF' },
  { email: 'rh@x.com', role: 'RH_Metricas' },
];

test('papel atual sempre aparece na lista (RH não vira ADMIN ao salvar)', () => {
  const ops = opcoesPapel('RH_Metricas', equipe);
  assert.ok(ops.includes('RH_METRICAS'));
  assert.deepEqual(ops.slice(0, 3), ['ADMIN', 'STAFF', 'CONSULTA']);
  assert.ok(opcoesPapel('RH_NOVO', []).includes('RH_NOVO'));
  assert.equal(opcoesPapel('', equipe).length, 4);
});

test('ADMIN logado não se rebaixa, não se desativa e não se exclui', () => {
  assert.match(bloqueioUsuario(equipe, 'italo@x.com', 'italo@x.com', { role: 'STAFF' }), /próprio/);
  assert.match(bloqueioUsuario(equipe, 'italo@x.com', 'ITALO@x.com', { role: 'ADMIN', active: false }), /próprio/);
  assert.match(bloqueioUsuario(equipe, 'italo@x.com', 'italo@x.com', null), /própria conta/);
  assert.equal(bloqueioUsuario(equipe, 'italo@x.com', 'italo@x.com', { role: 'ADMIN', active: true, name: 'Ítalo' }), '');
});

test('mexer nos outros é livre, desde que sobre um ADMIN ativo', () => {
  assert.equal(bloqueioUsuario(equipe, 'italo@x.com', 'ana@x.com', { role: 'CONSULTA' }), '');
  assert.equal(bloqueioUsuario(equipe, 'italo@x.com', 'ana@x.com', null), '');
  const doisAdmins = [...equipe, { email: 'b@x.com', role: 'ADMIN' }];
  assert.equal(bloqueioUsuario(doisAdmins, 'b@x.com', 'italo@x.com', { role: 'STAFF' }), '');
  const semOutro = [{ email: 'italo@x.com', role: 'ADMIN', active: false }, { email: 'b@x.com', role: 'ADMIN' }];
  assert.match(bloqueioUsuario(semOutro, 'c@x.com', 'b@x.com', { role: 'STAFF' }), /pelo menos um ADMIN/);
});
