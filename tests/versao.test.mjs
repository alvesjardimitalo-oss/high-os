// Todos os módulos do painel precisam ser carregados com a MESMA versão (?v=) da index.html.
// Se um import ficar sem versão (ou com outra), o navegador pode juntar arquivo novo com
// arquivo antigo do cache depois de uma atualização, ou carregar o mesmo módulo duas vezes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const ler = (p) => readFileSync(new URL(p, raiz), 'utf8');
const versao = ler('index.html').match(/assets\/js\/app\.js\?v=([\w.]+)/)?.[1];

test('index.html define a versão do app', () => {
  assert.ok(versao, 'index.html precisa carregar assets/js/app.js?v=X');
  assert.match(ler('index.html'), new RegExp(`assets/css/app\\.css\\?v=${versao.replace(/\./g, '\\.')}`), 'app.css com a mesma versão');
});

test('todo import entre módulos usa a versão da index.html', () => {
  const erros = [];
  for (const nome of readdirSync(new URL('assets/js/', raiz))) {
    if (!nome.endsWith('.js')) continue;
    const texto = ler('assets/js/' + nome);
    for (const m of texto.matchAll(/from\s+'(\.\/[\w.-]+\.js)(?:\?v=([\w.]+))?'/g)) {
      if (m[2] !== versao) erros.push(`${nome}: ${m[0]} (esperado ?v=${versao})`);
    }
  }
  assert.deepEqual(erros, []);
});
