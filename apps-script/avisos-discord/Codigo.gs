/**
 * HIGH OS · Intermediário dos avisos do Discord (Google Apps Script, gratuito).
 *
 * O painel não lê mais o endereço das webhooks. Ele manda o aviso para cá, junto com
 * o login Firebase da pessoa. Este script:
 *   1. confere no Google se o login é válido e é do projeto high-os;
 *   2. confere no Firestore se a pessoa está ativa e pode publicar (não CONSULTA nem RH_*);
 *   3. limita a 10 envios a cada 10 minutos por pessoa;
 *   4. bloqueia menções (@everyone, @here, cargos) e confere o formato do aviso;
 *   5. lê a webhook no Firestore (só o ADMIN e este script leem) e publica.
 *
 * Instalação: veja apps-script/avisos-discord/LEIAME.md no repositório high-os.
 */
var PROJETO = 'high-os';
var API_KEY = 'AIzaSyBKtl3rCA9Id1RDMwGch-yi4hxAs83DraU'; // chave pública do app web (já está no site)
var ORIGEM = 'https://alvesjardimitalo-oss.github.io/';
var TIPOS = { entrega: 'entrega', recolhimento: 'recolhimento' };
var LIMITE_ENVIOS = 10;            // por pessoa
var JANELA_SEGUNDOS = 600;         // 10 minutos
var NOME_BOT = 'Ilegal High - Bot Central';

function doPost(e) {
  try {
    var pedido = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var pessoa = conferirLogin_(pedido.token);
    var perfil = lerPerfil_(pessoa.email);
    if (!podePublicar(perfil)) throw erro_('Sua conta não tem permissão para publicar avisos.');
    if (pedido.tipo === 'teste') return responder_({ ok: true, email: pessoa.email, papel: perfil.role });
    var tipo = TIPOS[pedido.tipo];
    if (!tipo) throw erro_('Tipo de aviso desconhecido.');
    var corpo = limparCorpo(pedido.corpo, NOME_BOT);
    controlarLimite_(pessoa.email);
    var url = lerWebhook_(tipo);
    var r = UrlFetchApp.fetch(url + '?wait=true', {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(corpo), muteHttpExceptions: true,
    });
    var status = r.getResponseCode();
    if (status < 200 || status >= 300) throw erro_('O Discord recusou (HTTP ' + status + ').');
    console.log('aviso ' + tipo + ' publicado por ' + pessoa.email);
    return responder_({ ok: true });
  } catch (err) {
    if (!err.paraUsuario) console.error(err && err.stack || err);
    return responder_({ ok: false, erro: err.paraUsuario ? err.message : 'Erro no intermediário dos avisos. Tente de novo.' });
  }
}

function doGet() {
  return responder_({ ok: true, servico: 'HIGH OS · avisos do Discord' });
}

/* ---------------- Regras puras (testadas em tests/relay.test.mjs) ---------------- */

/** Pode publicar: conta ativa e papel de staff (ADMIN, STAFF, PADRINHO...), nunca CONSULTA nem RH_*. */
function podePublicar(perfil) {
  if (!perfil || perfil.active === false) return false;
  var papel = String(perfil.role || 'CONSULTA').toUpperCase();
  return papel !== 'CONSULTA' && papel.indexOf('RH_') !== 0;
}

/**
 * Confere o aviso e devolve só o que pode ir para o Discord: 1 a 3 embeds com tamanhos
 * dentro dos limites do Discord, nome do bot fixo e nenhuma menção ativa.
 */
function limparCorpo(corpo, nomeBot) {
  if (!corpo || typeof corpo !== 'object' || !Array.isArray(corpo.embeds)) throw erro_('Aviso em formato inválido.');
  if (corpo.embeds.length < 1 || corpo.embeds.length > 3) throw erro_('Aviso em formato inválido.');
  var texto = function (v, max) { return v == null ? undefined : String(v).slice(0, max); };
  var url = function (v) { return /^https:\/\/[^\s"<>]+$/.test(String(v || '')) ? String(v) : undefined; };
  var embeds = corpo.embeds.map(function (em) {
    if (!em || typeof em !== 'object') throw erro_('Aviso em formato inválido.');
    var limpo = {
      title: texto(em.title, 256),
      description: texto(em.description, 4096),
      color: typeof em.color === 'number' ? em.color : undefined,
      url: url(em.url),
      timestamp: texto(em.timestamp, 40),
      image: em.image && url(em.image.url) ? { url: url(em.image.url) } : undefined,
      thumbnail: em.thumbnail && url(em.thumbnail.url) ? { url: url(em.thumbnail.url) } : undefined,
      footer: em.footer && em.footer.text ? { text: texto(em.footer.text, 2048), icon_url: url(em.footer.icon_url) } : undefined,
      author: em.author && em.author.name ? { name: texto(em.author.name, 256), icon_url: url(em.author.icon_url) } : undefined,
      fields: Array.isArray(em.fields) ? em.fields.slice(0, 25).map(function (f) {
        return { name: texto(f && f.name, 256) || '-', value: texto(f && f.value, 1024) || '-', inline: !!(f && f.inline) };
      }) : undefined,
    };
    return JSON.parse(JSON.stringify(limpo)); // tira os campos vazios
  });
  var tamanho = JSON.stringify(embeds).length;
  if (tamanho > 6000) throw erro_('Aviso grande demais para o Discord.');
  return { username: nomeBot, embeds: embeds, allowed_mentions: { parse: [] } };
}

/* ---------------- Google / Firestore ---------------- */

function conferirLogin_(token) {
  if (!token || typeof token !== 'string' || token.split('.').length !== 3) throw erro_('Faça login no High OS de novo.');
  var dados = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1] + '==='.slice((token.split('.')[1].length + 3) % 4))).getDataAsString());
  if (dados.aud !== PROJETO || dados.iss !== 'https://securetoken.google.com/' + PROJETO) throw erro_('Login de outro projeto.');
  if (!dados.exp || dados.exp * 1000 < Date.now()) throw erro_('Seu login expirou. Recarregue o High OS.');
  // A assinatura do login é conferida pelo próprio Google:
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: token }),
    headers: { Referer: ORIGEM }, muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw erro_('Faça login no High OS de novo.');
  var conta = (JSON.parse(r.getContentText()).users || [])[0];
  if (!conta || !conta.email || conta.emailVerified !== true || conta.localId !== dados.user_id) throw erro_('Faça login no High OS de novo.');
  return { email: String(conta.email).toLowerCase() };
}

function lerDoc_(caminho) {
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJETO + '/databases/(default)/documents/' + caminho, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true,
  });
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error('Firestore respondeu ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 300));
  var f = JSON.parse(r.getContentText()).fields || {};
  var out = {};
  Object.keys(f).forEach(function (k) {
    var v = f[k];
    out[k] = 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue : v;
  });
  return out;
}

function lerPerfil_(email) {
  var p = lerDoc_('users/' + encodeURIComponent(email));
  if (!p) throw erro_('Sua conta não está cadastrada no High OS.');
  return p;
}

function lerWebhook_(tipo) {
  var w = lerDoc_('hos/config/privado/webhooks') || {};
  var url = String(w[tipo] || '').trim();
  if (!/^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(url)) {
    throw erro_('A webhook de ' + (tipo === 'entrega' ? 'entregas' : 'recolhimentos') + ' não está configurada. Peça ao administrador.');
  }
  return url;
}

function controlarLimite_(email) {
  var cache = CacheService.getScriptCache();
  var chave = 'envios:' + email;
  var n = Number(cache.get(chave) || 0);
  if (n >= LIMITE_ENVIOS) throw erro_('Muitos avisos em pouco tempo. Espere alguns minutos.');
  cache.put(chave, String(n + 1), JANELA_SEGUNDOS);
}

function erro_(msg) { var e = new Error(msg); e.paraUsuario = true; return e; }

function responder_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Rode uma vez pelo editor (botão Executar) para autorizar o acesso ao Firestore e conferir. */
function testarAcesso() {
  var w = lerDoc_('hos/config/privado/webhooks') || {};
  console.log('Webhook de entregas configurada: ' + !!w.entrega + ' · de recolhimentos: ' + !!w.recolhimento);
}
