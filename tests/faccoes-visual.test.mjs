import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparFaccoes, logoDaFaccao, LOGO_HIGH } from '../assets/js/faccoes-visual.js';
test('separa segmentos e ordena groups numericamente', () => {
 const r=agruparFaccoes([{group:'ARMAS06',segmento:'ARMAS'},{group:'MUNICAO01',segmento:'MUNIÇÃO'},{group:'ARMAS01',segmento:'ARMAS'}],['ARMAS','MUNIÇÃO','DROGAS']);
 assert.deepEqual(r.map(s=>[s.segmento,s.faccoes.map(f=>f.group)]),[['ARMAS',['ARMAS01','ARMAS06']],['MUNIÇÃO',['MUNICAO01']]]);
});
test('foto só aparece para a organização cadastrada; ausência usa High', () => {
 const imagem='data:image/webp;base64,YWJj';
 const linha={logoOrg:{faccao:'EGITO',imagem}};
 assert.equal(logoDaFaccao(linha,'Egito'),imagem);
 assert.equal(logoDaFaccao(linha,'Outra'),LOGO_HIGH);
 assert.equal(logoDaFaccao(linha,''),LOGO_HIGH);
 assert.equal(logoDaFaccao({},'Egito'),LOGO_HIGH);
 assert.equal(logoDaFaccao({logoOrg:{faccao:'EGITO',imagem:'javascript:alert(1)'}},'Egito'),LOGO_HIGH);
});