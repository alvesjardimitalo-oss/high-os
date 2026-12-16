// HIGH OS — telas. Os dados das facções vêm do Firebase (base.js); a planilha só recebe cópia pelo ADMIN.
import { esc, $, $$, moeda, pct, classeSeg, norm, toast, modal, confirmar, copiar, ICONES } from './ui.js?v=1.9.0';
import { SEGMENTOS, IMAGENS_MN } from './dados.js?v=1.9.0';
import * as nuvem from './nuvem.js?v=1.9.0';
import { relatorioSemana, porSegmento, acompanhamento, csvSemana, HORARIOS, atividadeDoGroup } from './metricas.js?v=1.9.0';
import { avisoEntrega, avisoRecolhimento, corpoWebhook, webhookValida, beneficiosDaFaccao } from './avisos.js?v=1.9.0';
import { avisoBase } from './app.js?v=1.9.0';
import { imagemSegmento } from './segmentos-icons.js?v=1.9.0';
import { logoDaFaccao, agruparFaccoes, prepararLogo } from './faccoes-visual.js?v=1.9.0';
import { acompanharMetricas } from './metricas-sync.js?v=1.9.0';
import { ABAS, DERIVADAS, valor, normCol, planoEntrega, planoRecolhimento, opcoesPapel, bloqueioUsuario, diferencasDaBase } from './base.js?v=1.9.0';

const semDados = (el) => {
  el.innerHTML = avisoBase() || '<div class="painel vazio">Carregando a base…</div>';
};
const cab = (sobre, titulo, texto = '', acoes = '') => `<div class="cab"><div><div class="sobre">${esc(sobre)}</div><h1>${esc(titulo)}</h1>${texto ? `<p>${texto}</p>` : ''}</div>${acoes ? `<div class="acoes">${acoes}</div>` : ''}</div>`;
const seloSituacao = (f) => !f.assumido ? '<span class="selo ciano">Disponível</span>' : f.completo ? '<span class="selo ok">Completo</span>' : '<span class="selo alerta">Cadastro pendente</span>';
const seloVip = (v) => `<span class="selo ${/META/i.test(v.aquisicao) ? 'acido' : ''}" title="${esc(v.aquisicao || '')}">${esc(v.nome)}</span>`;

/* ================= EDITOR DE LINHA (qualquer aba) ================= */
const SUGESTOES = {
  ASSUMIDO: () => ['SIM', 'NÃO'],
  'AQUISICAO 1': () => ['POR META', 'POR LOJA'], 'AQUISICAO 2': () => ['POR META', 'POR LOJA'], 'AQUISICAO 3': () => ['POR META', 'POR LOJA'], 'AQUISICAO 4': () => ['POR META', 'POR LOJA'],
  AQUISICAO: () => ['POR META', 'POR LOJA', 'OUTRA'],
  EVENTO: () => ['Aquisição', 'Renovação', 'Entrega', 'Encerramento', 'Ajuste'],
  'GARAGEM VIP': () => ['ATIVA', 'INATIVA'],
};
const ehBool = (estado, aba, col) => (estado.abas?.[aba]?.linhas || []).some((l) => /^(TRUE|FALSE)$/i.test(valor(l, col)));

/**
 * Abre o formulário de uma linha. linha = null cria uma nova (fixos já preenchidos).
 * Colunas calculadas pelo sistema não aparecem; a coluna-chave não muda depois de criada.
 */
function editarLinha(estado, aba, linha, { titulo, fixos = {} } = {}) {
  const def = ABAS[aba];
  const cab = estado.abas?.[aba]?.cabecalho || [];
  const deriv = new Set((DERIVADAS[aba] || []).map(normCol));
  const cols = cab.filter((c) => !deriv.has(normCol(c)));
  const atual = (c) => (linha ? valor(linha, c) : fixos[c] ?? '');
  const groups = (estado.abas?.groups?.linhas || []).map((l) => valor(l, 'GROUP'));
  const vipsCat = (estado.abas?.vips?.linhas || []).map((l) => valor(l, 'PRODUTO'));
  const sugestao = (c) => {
    const k = normCol(c);
    if (k === 'GROUP') return groups;
    if (/^VIP \d$/.test(k) || k === 'VIP OU ITEM') return vipsCat;
    return SUGESTOES[k]?.() || null;
  };
  const campo = (c, i) => {
    const v = atual(c), nome = `c${i}`;
    const travado = linha && def.chave && normCol(c) === normCol(def.chave);
    if (ehBool(estado, aba, c)) return `<label class="check-campo"><input type="checkbox" name="${nome}" ${/^TRUE$/i.test(v) ? 'checked' : ''}> ${esc(c)}</label>`;
    const sug = sugestao(c);
    const longo = String(v).length > 60 || /BENEF|OBSERV|PEND|CONDI/i.test(normCol(c));
    const input = longo ? `<textarea name="${nome}" rows="2">${esc(v)}</textarea>` : `<input name="${nome}" value="${esc(v)}" ${travado ? 'readonly' : ''} ${sug ? `list="dl${i}"` : ''}>`;
    return `<label class="campo"><span>${esc(c)}</span>${input}${sug ? `<datalist id="dl${i}">${sug.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}</label>`;
  };
  const bools = cols.map((c, i) => [c, i]).filter(([c]) => ehBool(estado, aba, c));
  const textos = cols.map((c, i) => [c, i]).filter(([c]) => !ehBool(estado, aba, c));
  const m = modal({
    titulo: titulo || (linha ? `Editar · ${def.rotulo}` : `Novo registro · ${def.rotulo}`),
    corpo: `<form class="form-linha" autocomplete="off"><div class="grade-campos">${textos.map(([c, i]) => campo(c, i)).join('')}</div>
      ${bools.length ? `<div class="checks" style="margin-top:6px">${bools.map(([c, i]) => campo(c, i)).join('')}</div>` : ''}
      ${(DERIVADAS[aba] || []).length ? `<p class="fraco" style="font-size:12px;margin:10px 0 0">Calculados pelo sistema: ${esc(DERIVADAS[aba].join(', '))}.</p>` : ''}</form>`,
    acoes: `${linha && estado.perfil.admin && !['cadastro', 'conferencia'].includes(aba) ? '<button class="btn perigo" data-excluir style="margin-right:auto">Excluir</button>' : ''}<button class="btn fantasma" data-fechar>Cancelar</button><button class="btn" data-salvar>Salvar</button>`,
  });
  m.el.querySelector('.modal').classList.add('larga');
  m.el.querySelector('[data-salvar]').onclick = async (e) => {
    const f = m.el.querySelector('form');
    const novos = Object.fromEntries(cols.map((c, i) => {
      const inp = f.elements[`c${i}`];
      return [c, inp.type === 'checkbox' ? (inp.checked ? 'TRUE' : 'FALSE') : String(inp.value).trim()];
    }));
    if (def.chave) {
      const ch = cab.find((c) => normCol(c) === normCol(def.chave));
      if (ch && !novos[ch]) return toast(`Preencha ${ch}.`, 'erro');
      if (!linha && ch && (estado.abas[aba].linhas || []).some((l) => normCol(valor(l, ch)) === normCol(novos[ch]))) return toast(`Já existe ${novos[ch]} em ${def.rotulo}.`, 'erro');
    }
    e.target.disabled = true;
    try {
      if (linha) {
        const mudou = Object.fromEntries(Object.entries(novos).filter(([c, v]) => v !== String(valor(linha, c) ?? '')));
        if (!Object.keys(mudou).length) { m.fechar(); return; }
        await nuvem.salvarLinha(aba, linha.id, mudou, { antes: Object.fromEntries(Object.keys(mudou).map((c) => [c, valor(linha, c)])) });
      } else {
        const ordem = Math.max(1, ...(estado.abas[aba].linhas || []).map((l) => l.ordem)) + 1;
        await nuvem.novaLinha(aba, novos, ordem);
      }
      m.fechar(); toast('Salvo.'); document.dispatchEvent(new Event('hos:redesenhar'));
    } catch (err) { toast('Não salvou: ' + (err.message || err), 'erro'); e.target.disabled = false; }
  };
  m.el.querySelector('[data-excluir]')?.addEventListener('click', async () => {
    if (!(await confirmar('Excluir este registro? A exclusão fica no log.', { ok: 'Excluir', perigo: true }))) return;
    try { await nuvem.excluirLinha(aba, linha.id, linha.valores); m.fechar(); toast('Excluído.'); document.dispatchEvent(new Event('hos:redesenhar')); } catch (err) { toast('Erro: ' + (err.message || err), 'erro'); }
  });
}
const linhaDe = (estado, aba, group) => (estado.abas?.[aba]?.linhas || []).find((l) => normCol(valor(l, 'GROUP')) === normCol(group));
document.addEventListener('click', (e) => {
  const bt = e.target.closest('[data-editar-linha]');
  if (!bt) return;
  const estado = window.__hosEstado; if (!estado?.perfil?.staff) return;
  const [aba, id, group] = bt.dataset.editarLinha.split('|');
  const linha = id ? (estado.abas?.[aba]?.linhas || []).find((l) => l.id === id) : null;
  editarLinha(estado, aba, linha, { fixos: group ? { [estado.abas?.[aba]?.cabecalho?.find((c) => normCol(c) === 'GROUP') || 'GROUP']: group } : {} });
});

/* ================= PAINEL ================= */
export function painel({ el, estado }) {
  const b = estado.base; if (!b) return semDados(el);
  const o = b.ocupacao;
  const pendentes = b.faccoes.filter((f) => f.assumido && !f.completo);
  const livres = b.faccoes.filter((f) => !f.assumido);
  const meta = b.faccoes.filter((f) => f.assumido && f.porMeta);
  el.innerHTML = avisoBase() + cab('Visão geral', `Olá, ${esc(estado.perfil.nome.split(' ')[0])}.`, `${o.assumidos} de ${o.total} groups estão com facção. ${livres.length ? livres.length + ' esperam dono.' : 'Nenhum group livre.'}`, '<a class="btn" href="#/avisos?tipo=entrega">Nova entrega</a><a class="btn sec" href="#/avisos?tipo=recolhimento">Recolhimento</a>') + `
    <div class="kpis">
      <div class="kpi acido"><span>Groups com facção</span><b>${o.assumidos}</b><small>de ${o.total} cadastrados</small></div>
      <div class="kpi ciano"><span>Groups disponíveis</span><b>${o.disponiveis}</b><small>prontos para entrega</small></div>
      <div class="kpi alerta"><span>Cadastros pendentes</span><b>${o.pendentes}</b><small>assumidos sem cadastro completo</small></div>
      <div class="kpi"><span>Contempladas por meta</span><b>${o.porMeta}</b><small>com VIP recebido por meta</small></div>
    </div>
    <div class="grade g-painel">
      <section class="painel"><h2>Ocupação por segmento</h2>
        <div class="ocup">
          <div class="anel" style="--p:${Math.round(o.ocupacao * 100)}"><div><b>${pct(o.ocupacao)}</b><small>ocupação</small></div></div>
          <div class="segs">${o.segmentos.map((s) => `<div class="seg-linha ${classeSeg(s.segmento)}"><b><span class="ponto-seg"></span>${esc(s.segmento)}</b>
            <div class="barra" title="${s.completos} completos · ${s.assumidos - s.completos} pendentes · ${s.disponiveis} livres"><i style="width:${(s.completos / s.groups) * 100}%"></i><i class="pend" style="width:${((s.assumidos - s.completos) / s.groups) * 100}%"></i></div>
            <span class="num muted">${s.assumidos}/${s.groups}</span></div>`).join('')}</div>
        </div>
        <p class="fraco" style="margin:14px 0 0;font-size:12px">Verde: cadastro completo · amarelo: assumido com cadastro pendente · vazio: group livre.</p>
      </section>
      <section class="painel"><h2>Groups livres <a class="btn peq fantasma" href="#/faccoes?situacao=livre">Ver todos</a></h2>
        <div class="lista">${livres.slice(0, 8).map((f) => `<a class="item-lista ${classeSeg(f.segmento)}" href="#/faccao/${encodeURIComponent(f.group)}"><span class="tag"><span class="ponto-seg"></span>${esc(f.group)}</span><span>${esc(f.qg)}</span><span class="fim selo ciano">Livre</span></a>`).join('') || '<div class="vazio">Todos os groups estão ocupados.</div>'}</div>
      </section>
    </div>
    <div class="grade g-2" style="margin-top:16px">
      <section class="painel"><h2>Cadastros pendentes <span class="selo alerta">${pendentes.length}</span></h2>
        <div class="lista">${pendentes.map((f) => `<a class="item-lista ${classeSeg(f.segmento)}" href="#/faccao/${encodeURIComponent(f.group)}"><span class="tag"><span class="ponto-seg"></span>${esc(f.group)}</span><b>${esc(f.faccao)}</b><span class="fim fraco">${esc(!f.lider ? 'sem líder' : !f.sublider ? 'sem sublíder' : 'status em aberto')}</span></a>`).join('') || '<div class="vazio">Nenhum cadastro pendente.</div>'}</div>
      </section>
      <section class="painel"><h2>Contempladas por meta <span class="selo acido">${meta.length}</span></h2>
        <div class="lista">${meta.map((f) => `<a class="item-lista ${classeSeg(f.segmento)}" href="#/faccao/${encodeURIComponent(f.group)}"><span class="tag"><span class="ponto-seg"></span>${esc(f.group)}</span><b>${esc(f.faccao)}</b><span class="fim">${f.vips.filter((v) => /META/i.test(v.aquisicao)).map(seloVip).join(' ')}</span></a>`).join('') || '<div class="vazio">Nenhuma facção por meta.</div>'}</div>
      </section>
    </div>`;
}

/* ================= FACÇÕES ================= */
const segmentosAbertos = new Map();
const filtroFac = { busca: '', segmento: '', situacao: '' };
export function faccoes({ el, estado, params }) {
  const b = estado.base; if (!b) return semDados(el);
  if (params.get('situacao')) filtroFac.situacao = params.get('situacao');
  const desenhar = () => {
    const t = norm(filtroFac.busca);
    const lista = b.faccoes.filter((f) =>
      (!filtroFac.segmento || f.segmento === filtroFac.segmento)
      && (!filtroFac.situacao || (filtroFac.situacao === 'livre' ? !f.assumido : filtroFac.situacao === 'pendente' ? f.assumido && !f.completo : f.assumido))
      && (!t || norm([f.group, f.faccao, f.qg, f.lider].join(' ')).includes(t)));
    const card = (f) => `<a class="fac ${classeSeg(f.segmento)} ${f.assumido ? '' : 'livre'}" href="#/faccao/${encodeURIComponent(f.group)}">
      <div class="topo-fac"><img class="fac-logo" src="${esc(logoDaFaccao(linhaDe(estado, 'cadastro', f.group), f.faccao))}" alt="Logo ${esc(f.faccao || 'High')}" width="48" height="48" loading="lazy" decoding="async"><span class="grp">${esc(f.group)}</span>${seloSituacao(f)}</div>
      <div><h3>${esc(f.faccao || 'Group livre')}</h3><div class="qg">${esc(f.qg)}</div></div>
      ${f.vips.length ? `<div class="linha-vips">${f.vips.map(seloVip).join('')}</div>` : ''}
      <div class="rod"><span><span class="ponto-seg"></span>${esc(f.segmento)}</span><span>${esc(f.lider ? f.lider.split(' - ').slice(1).join(' - ') || f.lider : f.assumido ? 'sem líder' : '')}</span></div></a>`;
    $('#cartoes', el).innerHTML = agruparFaccoes(lista, SEGMENTOS).map(({ segmento, faccoes }) =>
      `<details class="fac-segmento fac-arvore ${classeSeg(segmento)}" data-segmento="${esc(segmento)}" ${(t || filtroFac.segmento || segmentosAbertos.get(segmento) !== false) ? 'open' : ''}><summary class="segmento-raiz"><span class="segmento-ilustracao">${imagemSegmento(segmento)}</span><span class="segmento-titulo"><strong>${esc(segmento)}</strong><small>${faccoes.length} groups · ${faccoes.filter(f => f.assumido).length} ocupados</small></span><span class="segmento-seta" aria-hidden="true">${ICONES.seta}</span></summary><div class="segmento-ramos"><div class="cartoes">${faccoes.map(card).join('')}</div></div></details>`
    ).join('') || '<div class="painel vazio">Nenhum group com esses filtros.</div>';
    el.querySelectorAll('.fac-arvore').forEach(sec => sec.ontoggle = () => { if (sec.isConnected) segmentosAbertos.set(sec.dataset.segmento, sec.open); });
    $('#contagem', el).textContent = `${lista.length} de ${b.faccoes.length}`;
  };
  el.innerHTML = cab('Organizações', 'Facções e groups', 'Clique no segmento para expandir ou recolher. Selecione um group para abrir o perfil da facção.') + `
    <div class="filtros">
      <input type="search" id="busca" placeholder="Buscar facção, group, QG ou líder" value="${esc(filtroFac.busca)}">
      <div class="pilulas" id="segs"><button data-seg="" class="${!filtroFac.segmento ? 'ativo' : ''}">Todos</button>${SEGMENTOS.map((s) => `<button data-seg="${esc(s)}" class="${filtroFac.segmento === s ? 'ativo' : ''}">${esc(s)}</button>`).join('')}</div>
      <div class="pilulas" id="sits">${[['', 'Qualquer situação'], ['assumido', 'Com facção'], ['pendente', 'Pendentes'], ['livre', 'Livres']].map(([v, r]) => `<button data-sit="${v}" class="${filtroFac.situacao === v ? 'ativo' : ''}">${r}</button>`).join('')}</div>
      <span class="fraco" id="contagem"></span>
    </div>
    <div id="cartoes" class="fac-segmentos"></div>`;
  $('#busca', el).oninput = (e) => { filtroFac.busca = e.target.value; desenhar(); };
  $$('#segs button', el).forEach((bt) => bt.onclick = () => { filtroFac.segmento = bt.dataset.seg; $$('#segs button', el).forEach((x) => x.classList.toggle('ativo', x === bt)); desenhar(); });
  $$('#sits button', el).forEach((bt) => bt.onclick = () => { filtroFac.situacao = bt.dataset.sit; $$('#sits button', el).forEach((x) => x.classList.toggle('ativo', x === bt)); desenhar(); });
  desenhar();
}

/* ================= FICHA ================= */
export function ficha({ el, estado }, group) {
  const b = estado.base; if (!b) return semDados(el);
  const staff = estado.perfil.staff;
  const btEditar = (aba, linha, txt = 'Editar') => staff && linha ? `<button class="btn peq fantasma" data-editar-linha="${esc(aba)}|${esc(linha.id)}">${txt}</button>` : '';
  const f = b.faccoes.find((x) => x.group === group);
  if (!f) { el.innerHTML = `<div class="aviso erro">Group ${esc(group)} não encontrado no cadastro.</div><a class="btn sec" href="#/faccoes">Voltar</a>`; return; }
  const ben = f.beneficios, c = f.conferencia;
  const catalogo = (nome) => b.vips.find((v) => norm(v.produto) === norm(nome));
  const linha = (k, v) => `<dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="fraco">—</span>'}</dd>`;
  el.innerHTML = `
    <section class="ficha-topo ${classeSeg(f.segmento)}">
      <a href="#/faccoes" class="fraco" style="text-decoration:none">← Facções</a>
      <div class="grp" style="margin-top:12px">${esc(f.group)} · ${esc(f.segmento)}</div>
      <div class="ficha-identidade"><img class="ficha-logo" src="${esc(logoDaFaccao(linhaDe(estado, 'cadastro', f.group), f.faccao))}" alt="Logo ${esc(f.faccao || 'High')}"><div><h1>${esc(f.faccao || 'Group livre')}</h1>
      ${staff && f.assumido ? '<div class="acoes"><label class="btn sec" for="foto-org">Enviar logo<input id="foto-org" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button class="btn sec" id="remover-logo">Usar logo da High</button></div><p class="fraco" id="foto-status" role="status">PNG, JPG ou WebP · até 8 MB.</p>' : ''}</div></div>
      <div class="muted">${esc(f.qg)}</div>
      <div class="meta">${seloSituacao(f)}${f.garagemVip ? `<span class="selo">Garagem VIP ${esc(f.garagemVip.toLowerCase())}</span>` : ''}${f.condicaoVip && !/NÃO SE APLICA/i.test(f.condicaoVip) ? `<span class="selo alerta">${esc(f.condicaoVip)}</span>` : ''}</div>
      ${estado.perfil.staff ? `<div class="acoes">${f.assumido ? `<a class="btn sec" href="#/avisos?tipo=recolhimento&group=${encodeURIComponent(f.group)}">Recolher</a>` : ''}<a class="btn" href="#/avisos?tipo=entrega&group=${encodeURIComponent(f.group)}">${f.assumido ? 'Aviso de entrega' : 'Entregar group'}</a></div>` : ''}
    </section>
    <section class="painel" id="atividade" style="margin-bottom:16px"><h2>Atividade da facção</h2><div class="vazio">Carregando métricas…</div></section>
    <div class="grade g-2">
      <section class="painel"><h2>Liderança ${btEditar('cadastro', linhaDe(estado, 'cadastro', f.group), 'Editar cadastro')}</h2><dl class="dados">${linha('Líder', f.lider)}${linha('Telefone', f.telLider)}${linha('Sublíder', f.sublider)}${linha('Telefone', f.telSublider)}${linha('Status', f.status)}</dl></section>
      <section class="painel"><h2>Benefícios no cadastro ${btEditar('cadastro', linhaDe(estado, 'cadastro', f.group))}</h2><dl class="dados">${linha('Salário / 40 min', ben.salario)}${linha('Baú', ben.bau)}${linha('Rádio', ben.radio)}${linha('Chat', ben.chat)}${linha('Uniforme', ben.uniforme)}${linha('Rota exclusiva', ben.rota)}</dl></section>
    </div>
    <section class="painel" style="margin-top:16px"><h2>VIPs da facção <span class="fraco" style="font-size:13px">${f.vips.length} item(ns)</span></h2>
      ${f.vips.length ? `<div class="grade g-2">${f.vips.map((v) => { const cat = catalogo(v.nome); return `<div class="vip"><header><b>${esc(v.nome)}</b><span class="selo ${/META/i.test(v.aquisicao) ? 'acido' : ''}">${esc(v.aquisicao || '—')}</span></header><p>${esc(cat?.beneficios || 'Benefícios conforme cadastro e conferência.')}</p>${cat?.preco ? `<p class="fraco" style="margin-top:6px">Loja: ${esc(cat.preco)} · ${esc(cat.prazo || '')}</p>` : ''}</div>`; }).join('')}</div>` : '<div class="vazio">Sem VIP.</div>'}
    </section>
    <div class="grade g-2" style="margin-top:16px">
      <section class="painel"><h2>Conferência ${c?.pendencia ? '<span class="selo alerta">com pendência</span>' : ''} ${linhaDe(estado, 'conferencia', f.group) ? btEditar('conferencia', linhaDe(estado, 'conferencia', f.group)) : staff ? `<button class="btn peq fantasma" data-editar-linha="conferencia||${esc(f.group)}">Criar conferência</button>` : ''}</h2>
        ${c ? `<div class="checks">${c.itens.map((i) => `<div class="check ${i.ok === true ? 'ok' : i.ok === false ? 'nao' : ''}"><i>${i.ok === true ? '✓' : i.ok === false ? '✕' : '–'}</i>${esc(i.nome)}</div>`).join('')}</div>
          ${c.pendencia ? `<div class="aviso alerta" style="margin:14px 0 0">${esc(c.pendencia)}</div>` : ''}
          ${c.cds.length ? `<h3 style="margin:16px 0 8px">Coordenadas anotadas</h3><div class="lista">${c.cds.map((x) => `<div class="item-lista"><span class="tag">${esc(x.campo)}</span><span class="mono">${esc(x.valor)}</span><button class="btn peq fantasma fim" data-copiar="${esc(x.valor)}">Copiar</button></div>`).join('')}</div>` : ''}`
          : '<div class="vazio">Group sem linha na conferência.</div>'}
      </section>
      <section class="painel"><h2>Histórico de aquisições ${staff ? `<button class="btn peq fantasma" data-editar-linha="historico||${esc(f.group)}">+ Registrar</button>` : ''}</h2>
        ${(() => { const hs = (estado.abas?.historico?.linhas || []).filter((l) => normCol(valor(l, 'GROUP')) === normCol(f.group)).sort((a, z) => a.ordem - z.ordem);
          return hs.length ? `<div class="lista">${hs.map((l) => { const v = (c) => valor(l, c); return `<div class="item-lista"><span class="tag">${esc(v('Data da aquisição') || 'sem data')}</span><span><b>${esc(v('VIP ou item'))}</b> <span class="fraco">· ${esc(v('Aquisição'))} · ${esc(v('Facção na aquisição'))}</span>${v('Condição / observação') ? `<br><small class="muted">${esc(v('Condição / observação'))}</small>` : ''}</span><span class="fim">${esc(v('Valor pago (R$)'))}</span>${btEditar('historico', l)}</div>`; }).join('')}</div>` : '<div class="vazio">Nada registrado.</div>'; })()}
      </section>
    </div>`;
  $$('[data-copiar]', el).forEach((bt) => bt.onclick = () => copiar(bt.dataset.copiar));
  const fotoInput = $('#foto-org', el), removerFoto = $('#remover-logo', el);
  const salvarFoto = async (arquivo) => {
    const cadastro = linhaDe(estado, 'cadastro', f.group);
    if (!cadastro) return;
    fotoInput.disabled = true; removerFoto.disabled = true;
    const status = $('#foto-status', el);
    status.textContent = 'Salvando logo…';
    try {
      const imagem = arquivo ? await prepararLogo(arquivo) : '';
      await nuvem.salvarLogoOrg(cadastro.id, normCol(f.faccao), imagem);
      if (status.isConnected) status.textContent = 'Logo salva.';
      toast('Logo da organização atualizada.');
    } catch (e) { if (status.isConnected) status.textContent = e.message || String(e); }
    finally { fotoInput.disabled = false; removerFoto.disabled = false; fotoInput.value = ''; }
  };
  if (fotoInput) fotoInput.onchange = () => { if (fotoInput.files[0]) salvarFoto(fotoInput.files[0]); };
  if (removerFoto) removerFoto.onclick = () => salvarFoto(null);
  atividadeNaFicha($('#atividade', el), f);
}

/* Métricas do Group dentro da ficha (mesmos dados da tela de Métricas). */
async function atividadeNaFicha(caixa, f) {
  if (!caixa) return;
  const titulo = `<h2>Atividade da facção <a href="#/metricas" class="fraco" style="font-size:12px;font-weight:500;margin-left:6px">ver em Métricas →</a></h2>`;
  if (!f.assumido) { caixa.innerHTML = '<h2>Atividade da facção</h2><div class="vazio">Group livre: sem facção para acompanhar.</div>'; return; }
  let semanas, dias;
  try { [semanas, dias] = await Promise.all([nuvem.semanasMetricas(), nuvem.diasMetricas(21)]); }
  catch (e) { caixa.innerHTML = titulo + `<div class="vazio">Não consegui ler as métricas: ${esc(e.message || e)}</div>`; return; }
  if (!caixa.isConnected) return; // saiu da ficha enquanto carregava
  const a = atividadeDoGroup(semanas, dias, f.group);
  if (!a) { caixa.innerHTML = titulo + `<div class="vazio">O coletor ainda não registrou o ${esc(f.group)}.</div>`; return; }
  const o = a.org, s = a.semana;
  const sem = (x) => `${fDia(x.de)} a ${fDia(x.ate)}`;
  const nota = s.inicioAcompanhamento ? 'Semana de início do acompanhamento: números parciais.'
    : s.parcial ? `Semana em andamento (${sem(s)}). Comparação com ${a.anterior ? sem(a.anterior) : '—'}.` : `Semana de ${sem(s)}.`;
  const maxDia = Math.max(1, ...a.serieDias.map((d) => d.pico));
  const maxSem = Math.max(1, ...a.serieSemanas.map((x) => x.pico));
  const picoDiaTopo = Math.max(...a.serieDias.map((d) => d.pico));
  const picoSemTopo = Math.max(...a.serieSemanas.map((x) => x.pico));
  caixa.innerHTML = titulo + `<p class="fraco" style="margin:-4px 0 14px;font-size:12.5px">${esc(nota)}</p>` + (o ? `
    <div class="kpis">
      <div class="kpi acido"><span>Pico da semana</span><b>${fNum(o.pico)}</b><small>${seta(o.deltaPico)} vs. anterior${o.diaDoPico ? ` · ${diaSemana(o.diaDoPico)} ${fDia(o.diaDoPico)}` : ''}</small></div>
      <div class="kpi ciano"><span>Média simultânea</span><b>${fNum(o.mediaOnline)}</b><small>${seta(o.deltaMedia, { pct: true })} vs. anterior</small></div>
      <div class="kpi"><span>Membros ativos</span><b>${fNum(o.ativos)}<small style="font-size:18px"> / ${fNum(o.membros)}</small></b><small>${fPct(o.taxaAtividade)} de atividade · ${fNum(o.horasPorAtivo)} h por ativo</small></div>
      <div class="kpi alerta"><span>Posição no Ilegal</span><b>${o.posicao}º<small style="font-size:18px"> / ${a.totalOrgs}</small></b><small>${setaPos(o)} · ${o.diasComPresenca ?? 0} de ${o.diasMedidos} dias com presença</small></div>
    </div>
    <div class="tabela-caixa" style="margin-bottom:16px"><table><thead><tr><th>Pico médio por horário</th>${HORARIOS.map((h) => `<th class="num">${h}h</th>`).join('')}<th class="num">Média do pico diário</th><th class="num">Horas online</th></tr></thead>
      <tbody><tr><td class="fraco">Semana atual</td>${HORARIOS.map((h) => `<td class="num">${fNum(o.horarios[h])}</td>`).join('')}<td class="num">${fNum(o.mediaPicoDiario)}</td><td class="num">${fNum(o.horasOnline, 0)}</td></tr></tbody></table></div>`
    : '<div class="aviso alerta"><div>Sem registro deste Group na semana atual.</div></div>') + `
    <div class="grade ${a.serieDias.length ? 'g-2' : ''}">
      ${a.serieDias.length ? `<div><h3 style="margin:0 0 8px">Pico por dia <span class="fraco" style="font-size:12px;font-weight:500">últimos ${a.serieDias.length} dias</span></h3>
        <div class="met-serie">${a.serieDias.map((d) => `<div class="met-col ${d.parcial ? 'parcial' : ''} ${d.pico && d.pico === picoDiaTopo ? 'topo' : ''}" title="${fDia(d.dia)} · pico ${d.pico}"><small>${d.pico}</small><i style="height:${(d.pico / maxDia) * 100}%"></i><span>${diaSemana(d.dia)} ${fDia(d.dia)}</span></div>`).join('')}</div></div>` : ''}
      <div><h3 style="margin:0 0 8px">Pico por semana <span class="fraco" style="font-size:12px;font-weight:500">últimas ${a.serieSemanas.length}</span></h3>
        <div class="met-serie">${a.serieSemanas.map((x) => `<div class="met-col ${x.parcial || x.inicio ? 'parcial' : ''} ${x.pico && x.pico === picoSemTopo ? 'topo' : ''}" title="${sem(x)} · pico ${x.pico} · média ${fNum(x.mediaOnline)} · ${x.ativos} ativos"><small>${x.pico}</small><i style="height:${(x.pico / maxSem) * 100}%"></i><span>${fDia(x.de)}</span></div>`).join('')}</div></div>
    </div>`;
}

/* ================= CONFERÊNCIA ================= */
export function conferencia({ el, estado }) {
  const b = estado.base; if (!b) return semDados(el);
  const comConf = b.faccoes.filter((f) => f.conferencia);
  const nomes = comConf[0]?.conferencia.itens.map((i) => i.nome) || [];
  const falta = (f) => f.conferencia.itens.filter((i) => i.ok === false).length;
  el.innerHTML = cab('Checklist de entrega', 'Conferência', 'O que já foi conferido no jogo em cada group: craft, farm, baú, garagens, rota, rádio, chat, uniforme e salário.') + `
    <div class="kpis">
      <div class="kpi acido"><span>Groups conferidos</span><b>${comConf.filter((f) => f.conferencia.itens[0]?.ok).length}</b><small>de ${comConf.length}</small></div>
      <div class="kpi alerta"><span>Itens recusados</span><b>${comConf.reduce((s, f) => s + falta(f), 0)}</b><small>marcados como não</small></div>
      <div class="kpi"><span>Com pendência anotada</span><b>${comConf.filter((f) => f.conferencia.pendencia).length}</b></div>
    </div>
    <div class="tabela-caixa"><table class="matriz"><thead><tr><th>Group</th><th>Facção</th>${nomes.map((n) => `<th class="c">${esc(n)}</th>`).join('')}<th>Pendência</th></tr></thead>
    <tbody>${comConf.map((f) => `<tr class="${classeSeg(f.segmento)}"><td><a href="#/faccao/${encodeURIComponent(f.group)}" class="mono"><span class="ponto-seg"></span>${esc(f.group)}</a></td><td>${esc(f.faccao || '—')}</td>
      ${f.conferencia.itens.map((i) => `<td class="c"><span class="bola ${i.ok === true ? 'ok' : i.ok === false ? 'nao' : ''}" title="${esc(i.nome)}">${i.ok === true ? '✓' : i.ok === false ? '✕' : '·'}</span></td>`).join('')}
      <td class="muted">${esc(f.conferencia.pendencia || '')}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ================= CATÁLOGO VIP ================= */
export function vips({ el, estado }) {
  const b = estado.base; if (!b) return semDados(el);
  const usos = (p) => b.faccoes.filter((f) => f.vips.some((v) => norm(v.nome) === norm(p))).length;
  const staff = estado.perfil.staff;
  const linhaVip = (p) => (estado.abas?.vips?.linhas || []).find((l) => normCol(valor(l, 'PRODUTO')) === normCol(p));
  el.innerHTML = cab('Loja', 'Catálogo de VIPs', 'Produtos da loja e o que cada um entrega. "Em uso" conta as facções que têm o item no cadastro.', staff ? '<button class="btn" data-editar-linha="vips||">+ Produto</button>' : '') + `
    <div class="vitrine">${b.vips.map((v) => `<article class="produto">
      <header style="display:flex;justify-content:space-between;gap:8px;align-items:start"><h3>${esc(v.produto)}</h3><span style="display:flex;gap:6px;align-items:center">${usos(v.produto) ? `<span class="selo acido">em uso · ${usos(v.produto)}</span>` : ''}${staff && linhaVip(v.produto) ? `<button class="btn peq fantasma" data-editar-linha="vips|${esc(linhaVip(v.produto).id)}">Editar</button>` : ''}</span></header>
      <div class="preco">${v.valor != null ? moeda(v.valor) : '<small>por meta / interno</small>'}${v.idLoja ? ` <small>· ID ${esc(v.idLoja)}</small>` : ''}</div>
      <p>${esc(v.beneficios)}</p><footer>${esc(v.prazo)}</footer></article>`).join('')}</div>`;
}

/* ================= ECONOMIA (catálogo do Mercado Negro) ================= */
let catEco = 0, buscaEco = '', inativosEco = false;
const SELO_STATUS = { inativo: ['', 'Inativo'], revisar: ['alerta', 'Em revisão'], indisponivel: ['erro', 'Indisponível'] };
export function economia({ el, estado }) {
  const b = estado.base; if (!b) return semDados(el);
  const m = b.mercado;
  const blocos = m.blocos;
  if (catEco >= blocos.length) catEco = 0;
  const visivel = (i) => inativosEco || i.status !== 'inativo';
  const ativos = (bl) => bl.itens.filter((i) => i.status !== 'inativo').length;
  const quando = m.atualizadoEm ? new Date(m.atualizadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const linha = (i) => `<tr class="${i.status === 'inativo' ? 'apagado' : ''}">
    <td><div class="item-eco">${i.imagem ? `<img src="${esc(IMAGENS_MN + i.imagem)}" alt="" width="40" height="40" loading="lazy" decoding="async" data-img>` : '<span class="sem-img"></span>'}
      <div><b>${esc(i.nome)}</b>${i.destaque ? ' <span class="selo acido">Destaque</span>' : ''}${SELO_STATUS[i.status] ? ` <span class="selo ${SELO_STATUS[i.status][0]}">${SELO_STATUS[i.status][1]}</span>` : ''}${i.obs ? `<br><small class="muted">${esc(i.obs)}</small>` : ''}</div></div></td>
    <td class="num dinheiro">${i.parceria != null ? moeda(i.parceria) : '<span class="fraco">a definir</span>'}</td>
    <td class="num dinheiro">${i.pista != null ? moeda(i.pista) : '<span class="fraco">a definir</span>'}${i.parceria && i.pista ? `<span class="dif">+${Math.round((i.pista / i.parceria - 1) * 100)}%</span>` : ''}</td></tr>`;
  const desenhar = () => {
    const t = norm(buscaEco);
    const alvo = (t ? blocos.map((bl) => ({ ...bl, itens: bl.itens.filter((i) => norm(i.nome).includes(t)) })) : [blocos[catEco]].filter(Boolean))
      .map((bl) => ({ ...bl, itens: bl.itens.filter(visivel) })).filter((bl) => bl.itens.length || bl.regras.length);
    $('#eco', el).innerHTML = alvo.map((bl) => `<section class="painel" style="margin-bottom:14px"><h2>${esc(bl.categoria)} <span class="fraco" style="font-size:13px">${bl.itens.length} itens</span></h2>
      ${bl.itens.length ? `<div class="tabela-caixa"><table><thead><tr><th>Item</th><th class="num">Valor parceria</th><th class="num">Valor pista</th></tr></thead><tbody>${bl.itens.map(linha).join('')}</tbody></table></div>` : ''}
      ${bl.regras.length ? `<div class="regras">${bl.regras.map((r) => `<div class="aviso" style="margin:0">${esc(r)}</div>`).join('')}</div>` : ''}</section>`).join('') || '<div class="painel vazio">Nenhum item encontrado.</div>';
    // imagem que não existe no site do Mercado Negro vira o quadrado vazio
    $$('img[data-img]', el).forEach((img) => img.addEventListener('error', () => { const s = document.createElement('span'); s.className = 'sem-img'; img.replaceWith(s); }, { once: true }));
  };
  el.innerHTML = cab('Mercado Negro', 'Economia', `Preços do catálogo do Mercado Negro${quando ? ` · atualizado em ${esc(quando)}` : ''}${m.publicadoPor ? ` por ${esc(m.publicadoPor)}` : ''}.`, '<a class="btn sec" href="https://alvesjardimitalo-oss.github.io/high-mercado-negro/index.html" target="_blank" rel="noopener">Abrir o site</a>') + `
    <div class="filtros"><input type="search" id="busca-eco" placeholder="Buscar item em todas as categorias" value="${esc(buscaEco)}">
      <label style="display:flex;gap:8px;align-items:center;color:var(--texto-2)"><input type="checkbox" id="inativos-eco" style="width:auto;min-height:0" ${inativosEco ? 'checked' : ''}> Mostrar inativos</label></div>
    <div class="categorias" id="cats">${blocos.map((bl, i) => `<button data-i="${i}" class="${i === catEco && !buscaEco ? 'ativo' : ''}">${esc(bl.categoria)}<small>${ativos(bl)} ativos · ${bl.itens.length} no total</small></button>`).join('')}</div>
    <div id="eco"></div>`;
  $('#busca-eco', el).oninput = (e) => { buscaEco = e.target.value; $$('#cats button', el).forEach((x) => x.classList.toggle('ativo', !buscaEco && +x.dataset.i === catEco)); desenhar(); };
  $('#inativos-eco', el).onchange = (e) => { inativosEco = e.target.checked; desenhar(); };
  $$('#cats button', el).forEach((bt) => bt.onclick = () => { catEco = +bt.dataset.i; buscaEco = ''; $('#busca-eco', el).value = ''; $$('#cats button', el).forEach((x) => x.classList.toggle('ativo', x === bt)); desenhar(); });
  desenhar();
}

/* ================= ENTREGAS E RECOLHIMENTOS ================= */
/** Último aviso publicado: a tela volta limpa e mostra o resultado no topo. */
let ultimoAviso = null;
export async function avisos({ el, estado, params }) {
  const b = estado.base;
  const podeEnviar = estado.perfil.staff;
  let tipo = params.get('tipo') === 'recolhimento' ? 'recolhimento' : 'entrega';
  let intermediario = '';
  try { intermediario = (await nuvem.lerConfigAvisos()).intermediario || ''; } catch { intermediario = ''; }
  const configurado = nuvem.intermediarioValido(intermediario);
  const hoje = new Date();
  const dataBR = hoje.toLocaleDateString('pt-BR'), horaBR = hoje.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const groups = b?.faccoes || [];
  const pre = groups.find((f) => f.group === params.get('group'));

  const resultado = ultimoAviso;
  ultimoAviso = null;
  el.innerHTML = cab('Discord · Ilegal', 'Entregas e recolhimentos', 'Monte o aviso, confira a prévia e publique no canal do Discord. Cada envio fica registrado aqui embaixo.') + (resultado ? `
    <div class="aviso ok" role="status"><span><b>${resultado.tipo === 'recolhimento' ? 'Recolhimento publicado' : 'Entrega publicada'}.</b> ${esc(resultado.group)} ${resultado.tipo === 'recolhimento' ? 'está livre no sistema' : 'agora é de ' + esc(resultado.faccao)}. O Discord recebeu o aviso e a planilha é atualizada em seguida.</span><span class="acoes"><a class="btn peq sec" href="#/faccao/${encodeURIComponent(resultado.group)}">Abrir ficha</a></span></div>` : '') + `
    <div class="grade g-2">
      <section class="painel">
        <div class="tipo-aviso"><button data-tipo="entrega">Entrega de organização<small>Group passa para uma facção</small></button><button data-tipo="recolhimento">Recolhimento<small>Facção deixa o group</small></button></div>
        <form id="form-aviso" autocomplete="off">
          <label class="campo"><span>Group</span><select name="group"><option value="">Selecione</option>${groups.map((f) => `<option value="${esc(f.group)}" ${pre?.group === f.group ? 'selected' : ''}>${esc(f.group)} · ${esc(f.faccao || 'livre')} — ${esc(f.qg)}</option>`).join('')}</select></label>
          <div id="campos"></div>
          ${podeEnviar ? '' : '<div class="aviso alerta">Seu perfil é de consulta: você pode montar e copiar, mas não publicar.</div>'}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
            <button class="btn" type="submit" ${podeEnviar ? '' : 'disabled'}>Publicar no Discord</button>
            <button class="btn sec" type="button" data-copiar-texto>Copiar texto</button>
          </div>
        </form>
      </section>
      <section class="painel"><h2>Prévia no Discord</h2><div id="previa"></div><p class="fraco" id="destino" style="font-size:12px;margin:10px 0 0"></p></section>
    </div>
    <section class="painel" style="margin-top:16px"><h2>Últimos avisos publicados</h2><div id="historico" class="lista"><div class="vazio">Carregando…</div></div></section>`;

  const form = $('#form-aviso', el);
  const camposEntrega = (f) => `
    <div class="grade g-2" style="gap:0 12px">
      <label class="campo"><span>Facção</span><input name="faccao" value="${esc(f?.faccao || '')}" placeholder="Nome da facção"></label>
      <label class="campo"><span>Líder (ID - nome)</span><input name="lider" value="${esc(f?.lider || '')}"></label>
      <label class="campo"><span>Staff responsável</span><input name="responsavel" value="${esc(estado.perfil.nome)}"></label>
      <label class="campo"><span>Data</span><input name="data" value="${esc(dataBR)}"></label>
    </div>
    <label class="campo"><span>Oferta</span><input name="oferta" placeholder="O que foi oferecido para a org ficar"></label>
    <label class="campo"><span>Meta de recrutamento</span><input name="metaRec" placeholder="Ex.: 10 recs por semana"></label>
    <label class="campo"><span>Observação</span><input name="observacao" placeholder="Vip Org Ultra caso bater a meta."></label>
    <label class="campo"><span>Benefícios entregues (um por linha)</span><textarea name="beneficios" rows="5">${esc(beneficiosDaFaccao(f).join('\n'))}</textarea></label>`;
  const camposRecolhimento = (f) => `
    <div class="grade g-2" style="gap:0 12px">
      <label class="campo"><span>Facção recolhida</span><input name="faccao" value="${esc(f?.faccao || '')}"></label>
      <label class="campo"><span>Líder (ID - nome)</span><input name="lider" value="${esc(f?.lider || '')}"></label>
      <label class="campo"><span>Data</span><input name="data" value="${esc(dataBR)}"></label>
      <label class="campo"><span>Hora</span><input name="hora" value="${esc(horaBR)}"></label>
    </div>
    <label class="campo"><span>Motivo</span><input name="motivo" placeholder="Ex.: Solicitação da liderança"></label>
    <label class="campo"><span>Justificativa</span><input name="justificativa" placeholder="Ex.: Líder desistiu"></label>
    <label class="campo"><span>Responsável</span><input name="responsavel" value="${esc(estado.perfil.nome)}"></label>
    <label class="campo"><span>Status final</span><input name="statusFinal" placeholder="Facção vazia."></label>`;
  const faccaoSel = () => groups.find((f) => f.group === form.group.value);
  const dados = () => {
    const d = Object.fromEntries(new FormData(form).entries());
    const f = faccaoSel();
    return { ...d, local: f?.qg || '', segmento: f?.segmento || '' };
  };
  const aviso = () => (tipo === 'entrega' ? avisoEntrega : avisoRecolhimento)(dados());
  const previa = () => {
    const a = aviso();
    $('#previa', el).innerHTML = `<div class="previa"><h4>${esc(a.embed.title)}</h4><pre>${esc(a.embed.description)}</pre><img src="${esc(a.embed.image.url)}" alt=""><footer>${esc(a.embed.footer.text)}</footer></div>`;
    $('#destino', el).innerHTML = configurado ? `Vai para o canal de <b>${tipo === 'entrega' ? 'entregas' : 'recolhimentos'}</b> pelo intermediário dos avisos.` : `<span style="color:var(--alerta)">Intermediário dos avisos não configurado.</span> ${estado.perfil.admin ? '<a href="#/config">Configurar</a>' : 'Peça ao administrador.'}`;
  };
  const trocarTipo = (t) => {
    tipo = t;
    $$('.tipo-aviso button', el).forEach((x) => x.classList.toggle('ativo', x.dataset.tipo === t));
    $('#campos', el).innerHTML = t === 'entrega' ? camposEntrega(faccaoSel()) : camposRecolhimento(faccaoSel());
    previa();
  };
  $$('.tipo-aviso button', el).forEach((bt) => bt.onclick = () => trocarTipo(bt.dataset.tipo));
  form.group.onchange = () => trocarTipo(tipo);
  form.oninput = previa;
  $('[data-copiar-texto]', el).onclick = () => copiar(aviso().texto);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!form.group.value) return toast('Escolha o group.', 'erro');
    if (!configurado) return toast('O intermediário dos avisos não está configurado. Peça ao administrador.', 'erro');
    const d = dados();
    const recolher = tipo === 'recolhimento';
    // O que muda no cadastro (Firebase). Entrega: bloqueia facção que já ocupa outro Group.
    const plano = recolher ? planoRecolhimento(estado.abas, d.group) : planoEntrega(estado.abas, { group: d.group, faccao: d.faccao, lider: d.lider });
    if (!plano) return toast(`O ${d.group} não existe no cadastro.`, 'erro');
    if (plano.erro) return toast(plano.erro, 'erro');
    const efeito = recolher
      ? (plano.jaLivre ? ` O ${d.group} já está livre no cadastro.` : ` O ${d.group} fica livre na hora: saem facção, líder e sublíder. QG, VIPs e benefícios continuam.`)
      : plano.troca ? ` Troca de ocupante: o ${d.group} sai de ${plano.troca} e passa para ${d.faccao}.` : plano.mesma ? '' : ` O ${d.group} passa a constar como de ${d.faccao}.`;
    if (!(await confirmar(`Publicar o aviso de ${tipo} do ${d.group}${d.faccao ? ' (' + d.faccao + ')' : ''} no Discord?${efeito}`, { ok: 'Publicar' }))) return;
    const bt = form.querySelector('[type=submit]'); bt.disabled = true;
    // 1) Cadastro primeiro, em transação: só grava se ninguém mexeu no group desde que a tela abriu.
    const mudaCadastro = !(recolher && plano.jaLivre);
    const motivo = d.motivo || d.oferta || '';
    try {
      if (mudaCadastro) await nuvem.aplicarPlano('cadastro', plano, { acao: tipo, motivo });
    } catch (err) {
      toast('Nada foi publicado: ' + (err.message || err), 'erro');
      bt.disabled = !podeEnviar;
      return;
    }
    // 2) Aviso no Discord. Se o Discord recusar, o cadastro volta ao que era (com log).
    try {
      await nuvem.publicarAviso(intermediario, tipo, corpoWebhook(aviso()));
    } catch (err) {
      let desfeito = !mudaCadastro;
      if (mudaCadastro) {
        try { await nuvem.salvarLinha('cadastro', plano.id, plano.antes, { antes: plano.valores, acao: tipo + ' desfeita', motivo: 'Discord não recebeu o aviso' }); desfeito = true; }
        catch { /* avisado abaixo */ }
      }
      toast('Não foi publicado: ' + (err.message || err) + (desfeito ? ' O cadastro continua como estava.' : ' Atenção: o cadastro já foi alterado; confira a ficha.'), 'erro');
      bt.disabled = !podeEnviar;
      return;
    }
    await nuvem.registrarAviso({ tipo, group: d.group, faccao: d.faccao || '', segmento: d.segmento, dados: d, cadastroAtualizado: mudaCadastro, cadastroErro: '' }).catch(() => {});
    // Tela volta limpa, com o resultado no topo e a lista de groups já atualizada.
    ultimoAviso = { tipo, group: d.group, faccao: d.faccao || '' };
    setTimeout(() => avisos({ el, estado, params: new URLSearchParams('tipo=' + tipo) }), 250);
  };
  async function carregarHistorico() {
    try {
      const l = await nuvem.ultimosAvisos();
      $('#historico', el).innerHTML = l.map((a) => `<div class="item-lista"><span class="selo ${a.tipo === 'entrega' ? 'acido' : 'alerta'}">${a.tipo === 'entrega' ? 'Entrega' : 'Recolhimento'}</span><span class="tag">${esc(a.group)}</span><b>${esc(a.faccao || '')}</b><span class="fim fraco">${a.em ? a.em.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''} · ${esc(a.por || '')}</span></div>`).join('') || '<div class="vazio">Nenhum aviso publicado pelo High OS ainda.</div>';
    } catch { $('#historico', el).innerHTML = '<div class="vazio">Não consegui ler o histórico.</div>'; }
  }
  trocarTipo(tipo);
  carregarHistorico();
}

/* ================= MÉTRICAS ================= */
// Relatório semanal feito sobre os dados do metricas.highrp.net (gravados pelo coletor/).
const estMet = { aba: 'semana', semana: '', busca: '', seg: '', ordem: 'posicao', dir: 1, acomp: 'pico', dia: '' };
const fNum = (v, casas = 1) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas }));
const fPct = (v) => (v == null ? '—' : Math.round(v * 100) + '%');
const fDia = (d) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '—');
const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaSemana = (d) => (d ? DIAS_SEM[new Date(d + 'T12:00:00Z').getUTCDay()] : '');
const rotuloSemana = (s) => `${fDia(s.de)} a ${fDia(s.ate)}`;
/** Variação colorida: absoluta (pico) ou percentual. */
const seta = (v, { pct: emPct = false, neutro = 0 } = {}) => {
  if (v == null) return '<span class="fraco">—</span>';
  const txt = emPct ? `${v > 0 ? '+' : ''}${Math.round(v * 100)}%` : `${v > 0 ? '+' : ''}${fNum(v)}`;
  if (Math.abs(v) <= neutro) return `<span class="fraco">${emPct ? '0%' : '='}</span>`;
  return `<span class="${v > 0 ? 'ok-txt' : 'erro-txt'}">${v > 0 ? '▲' : '▼'} ${txt}</span>`;
};
const setaPos = (o) => {
  if (o.posicaoAnt == null) return '<span class="selo ciano" style="font-size:10px">novo</span>';
  const d = o.posicaoAnt - o.posicao;
  return d === 0 ? '<span class="fraco">=</span>' : `<span class="${d > 0 ? 'ok-txt' : 'erro-txt'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</span>`;
};

export async function metricas(ctx) {
  const { el, aoSair } = ctx;
  const sync = acompanharMetricas({
    ler: () => nuvem.lerMetricas(),
    desenhar: async (atual, ativo) => {
      const conteudo = document.createElement('div');
      await desenharMetricas({ ...ctx, el: conteudo, atual });
      if (ativo()) el.replaceChildren(conteudo);
    },
    aoErro: (e) => {
      let aviso = el.querySelector('[data-sync-erro]');
      if (!aviso) {
        aviso = document.createElement('div');
        aviso.dataset.syncErro = '';
        aviso.className = 'aviso erro';
        el.prepend(aviso);
      }
      aviso.textContent = 'Falha ao atualizar as métricas: ' + (e.message || e) + '. Use Atualizar dados para tentar novamente.';
      const botao = document.createElement('button');
      botao.className = 'btn sec';
      botao.dataset.atualizarMetricas = '';
      botao.textContent = 'Atualizar dados';
      aviso.append(botao);
    },
  });
  const clique = (e) => { if (e.target.closest('[data-atualizar-metricas]')) sync.atualizar(); };
  el.addEventListener('click', clique);
  aoSair(() => {
    sync.parar();
    el.removeEventListener('click', clique);
  });
  el.innerHTML = '<div class="painel vazio">Carregando métricas…</div>';
  await sync.atualizar(true);
}

async function desenharMetricas({ el, estado, atual }) {
  const titulo = (txt = '') => cab('Relatório semanal · metricas.highrp.net', 'Métricas', txt || 'Presença das organizações do Ilegal, semana a semana.');
  el.innerHTML = titulo() + '<div class="painel vazio">Carregando métricas…</div>';
  const [dias, semanas] = await Promise.all([nuvem.diasMetricas(60), nuvem.semanasMetricas()]);
  if (!semanas.length) {
    el.innerHTML = titulo() + '<div class="painel vazio"><h2 style="margin-bottom:8px">Aguardando o coletor</h2><button class="btn sec" data-atualizar-metricas>Atualizar dados</button><br>Nenhuma semana gravada ainda. No computador do administrador, use o atalho <b>High OS - Coletar métricas agora</b>.</div>';
    return;
  }

  // Nome da facção e segmento vêm da planilha; a API só conhece o Group (Armas01, Lavagem06…).
  const porGroup = new Map((estado.base?.faccoes || []).map((f) => [norm(f.group), f]));
  const familia = new Map((atual?.catalogo || []).map((g) => [norm(g.group), g.familia]));
  const nomeFac = (org) => porGroup.get(norm(org))?.faccao || '';
  const segOrg = (org) => porGroup.get(norm(org))?.segmento || familia.get(norm(org)) || 'Outros';
  // Group livre (recolhido ou nunca entregue) não é alerta: sai dos destaques e, sem presença, da tabela.
  const ocupado = (org) => porGroup.get(norm(org))?.assumido ?? true;
  const linkOrg = (org) => porGroup.has(norm(org)) ? `<a href="#/faccao/${encodeURIComponent(porGroup.get(norm(org)).group)}"><b>${esc(org)}</b></a>` : `<b>${esc(org)}</b>`;
  const celOrg = (org) => `<td class="${classeSeg(segOrg(org))}"><span class="ponto-seg"></span> ${linkOrg(org)}${nomeFac(org) ? `<br><small class="fraco">${esc(nomeFac(org))}</small>` : !ocupado(org) ? ' <span class="selo ciano" style="font-size:10px">livre</span>' : ''}</td>`;

  const lido = atual?.lidoEm ? new Date(atual.lidoEm) : null;
  const c = atual?.coletor || {};
  const avisoColetor = c.status === 'sessao'
    ? '<div class="aviso erro"><div><b>A sessão do Discord do coletor expirou.</b><br>No computador do administrador, abra o atalho <b>High OS - Login do coletor (Discord)</b> e entre de novo. Os números abaixo são da última leitura boa.</div></div>'
    : c.status === 'erro' ? `<div class="aviso erro"><div><b>A última coleta falhou.</b><br>${esc(c.erro || '')}</div></div>`
      : !lido || (Date.now() - lido) / 3600000 > 8 ? '<div class="aviso alerta"><div><b>Leitura antiga.</b> O coletor não grava há mais de 8 horas. Confira se pelo menos um dos computadores coletores (trabalho ou casa) está ligado.</div></div>' : '';

  if (!semanas.some((s) => s.de === estMet.semana)) estMet.semana = semanas[semanas.length - 1].de;
  let rel = null;

  /* ---------- aba SEMANA ---------- */
  const abaSemana = () => {
    rel = relatorioSemana(semanas, dias, estMet.semana, segOrg, ocupado);
    const g = rel.global, s = rel.semana, ant = rel.anterior;
    const aviso = s.inicioAcompanhamento ? '<div class="aviso alerta"><div><b>Semana de início do acompanhamento.</b> O site começou a medir no meio desta semana; os números são parciais e não servem para comparar.</div></div>'
      : s.parcial ? `<div class="aviso"><div><b>Semana em andamento.</b> Pico e ativos ainda podem subir até domingo. A comparação é com a semana de ${ant ? rotuloSemana(ant) : '—'} inteira.</div></div>` : '';
    const t = norm(estMet.busca);
    const k = estMet.ordem;
    const val = (o) => (/^h\d\d$/.test(k) ? o.horarios[k.slice(1)] : o[k]) ?? -Infinity;
    const lista = rel.organizacoes
      .filter((o) => !(o.livre && !o.pico) && (!estMet.seg || o.segmento === estMet.seg) && (!t || norm([o.org, nomeFac(o.org), o.segmento].join(' ')).includes(t)))
      .sort((a, b) => (k === 'org' ? a.org.localeCompare(b.org, 'pt-BR', { numeric: true }) : val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * estMet.dir || a.posicao - b.posicao);
    const maxDia = Math.max(1, ...s.dias.map((d) => d.pico));
    const segs = porSegmento(rel.organizacoes);
    const th = (k, txt, cls = 'num', dica = '') => `<th class="${cls}" data-ord="${k}" title="${esc(dica)}" style="cursor:pointer">${txt}${estMet.ordem === k ? (estMet.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`;
    const itemDest = (o, campo) => `<div class="item-lista"><span>${linkOrg(o.org)}</span><span class="fim">${campo(o)}</span></div>`;
    return aviso + `
      <div class="kpis">
        <div class="kpi acido"><span>Pico global da semana</span><b>${fNum(g.pico)}</b><small>${g.diaDoPico ? `${diaSemana(g.diaDoPico)} ${fDia(g.diaDoPico)} · ` : ''}${seta(g.deltaPico)} vs. semana anterior</small></div>
        <div class="kpi ciano"><span>Média simultânea online</span><b>${fNum(g.mediaOnline)}</b><small>${seta(g.deltaMedia, { pct: true })} · presença real, não só o pico</small></div>
        <div class="kpi"><span>Membros ativos</span><b>${fNum(g.ativos)}</b><small>${fPct(g.taxaAtividade)} dos ${fNum(g.membros)} membros · ${seta(g.deltaAtivos, { pct: true })}</small></div>
        <div class="kpi alerta"><span>Facções com presença</span><b>${g.orgsComPresenca}<small style="font-size:18px"> / ${g.orgsOcupadas}</small></b><small>${rel.destaques.semPresenca.length ? rel.destaques.semPresenca.length + ' sem ninguém na semana' : 'todas apareceram'}${rel.organizacoes.length > g.orgsOcupadas ? ` · ${rel.organizacoes.length - g.orgsOcupadas} groups livres fora da conta` : ''}</small></div>
      </div>
      <div class="grade g-2" style="margin-bottom:16px">
        <section class="painel"><h2>Pico global por dia <span class="fraco" style="font-size:12px;font-weight:500">${rotuloSemana(s)}</span></h2>
          <div class="met-serie">${s.dias.map((d) => `<div class="met-col ${d.parcial ? 'parcial' : ''} ${d.dia === g.diaDoPico ? 'topo' : ''}" title="${fDia(d.dia)} · pico ${d.pico} · ${fNum(d.horasOnline, 0)} h online"><small>${d.pico}</small><i style="height:${(d.pico / maxDia) * 100}%"></i><span>${diaSemana(d.dia)} ${fDia(d.dia)}</span></div>`).join('')}</div>
        </section>
        <section class="painel"><h2>Por segmento</h2>
          <div class="tabela-caixa" style="border:0"><table><thead><tr><th>Segmento</th><th class="num" title="Soma da média simultânea das organizações">Média simult.</th><th class="num">Ativos</th><th>Maior pico</th></tr></thead>
          <tbody>${segs.map((x) => `<tr class="${classeSeg(x.segmento)}"><td><span class="ponto-seg"></span> <b>${esc(x.segmento)}</b> <small class="fraco">${x.organizacoes} org.</small></td><td class="num">${fNum(x.mediaOnline)}</td><td class="num">${fNum(x.ativos)} <small class="fraco">${fPct(x.membros ? x.ativos / x.membros : null)}</small></td><td>${x.melhor ? `${esc(x.melhor.org)} <small class="fraco">${x.melhor.pico}</small>` : '—'}</td></tr>`).join('')}</tbody></table></div>
        </section>
      </div>
      <div class="grade g-3 met-destaques" style="margin-bottom:16px">
        <section class="painel"><h2>Maiores altas de pico</h2><div class="lista">${rel.destaques.altas.map((o) => itemDest(o, (x) => `${x.picoAnt} → <b>${x.pico}</b> ${seta(x.deltaPico)}`)).join('') || '<div class="vazio">Nenhuma alta.</div>'}</div></section>
        <section class="painel"><h2>Maiores quedas de pico</h2><div class="lista">${rel.destaques.quedas.map((o) => itemDest(o, (x) => `${x.picoAnt} → <b>${x.pico}</b> ${seta(x.deltaPico)}`)).join('') || '<div class="vazio">Nenhuma queda.</div>'}</div></section>
        <section class="painel"><h2>Pede atenção</h2><div class="lista">
          ${rel.destaques.semPresenca.length ? `<div class="item-lista"><span><b>Sem presença:</b> ${rel.destaques.semPresenca.map((o) => linkOrg(o)).join(', ')}</span></div>` : ''}
          ${rel.destaques.baixaAtividade.filter((o) => o.pico > 0).slice(0, 6).map((o) => itemDest(o, (x) => `${x.ativos} de ${x.membros} ativos · <b class="erro-txt">${fPct(x.taxaAtividade)}</b>`)).join('')}
          ${!rel.destaques.semPresenca.length && !rel.destaques.baixaAtividade.length ? '<div class="vazio">Nada fora do normal.</div>' : ''}</div>
          <p class="fraco" style="font-size:11.5px;margin:10px 0 0">Baixa atividade: menos de 40% dos membros entraram na semana.</p></section>
      </div>
      <div class="filtros">
        <input type="search" id="met-busca" placeholder="Buscar group, facção ou segmento" value="${esc(estMet.busca)}">
        <div class="pilulas" id="met-segs"><button data-seg="" class="${!estMet.seg ? 'ativo' : ''}">Todos</button>${segs.map((x) => `<button data-seg="${esc(x.segmento)}" class="${estMet.seg === x.segmento ? 'ativo' : ''}">${esc(x.segmento)}</button>`).join('')}</div>
        <span class="fraco">${lista.length} de ${rel.organizacoes.length}${rel.organizacoes.some((o) => o.livre && !o.pico) ? ' · groups livres sem presença ocultos' : ''}</span>
      </div>
      <div class="tabela-caixa"><table class="met-tabela"><thead><tr>
        ${th('posicao', '#', 'num', 'Posição no ranking de pico')}<th></th>${th('org', 'Group / facção', '')}
        ${th('pico', 'Pico', 'num', 'Maior número de membros online ao mesmo tempo na semana')}${th('deltaPico', 'vs. ant.', 'num', 'Diferença de pico para a semana anterior')}
        ${th('mediaOnline', 'Média simult.', 'num', 'Média de membros online ao mesmo tempo, a semana toda')}${th('mediaPicoDiario', 'Média do pico diário', 'num', 'Média dos picos de cada dia: mostra se o pico foi um dia isolado')}
        ${th('ativos', 'Ativos', 'num', 'Membros que entraram pelo menos uma vez na semana')}${th('taxaAtividade', 'Atividade', 'num', 'Ativos ÷ membros')}
        ${th('horasPorAtivo', 'Horas / ativo', 'num', 'Tempo médio online de cada membro ativo')}${th('diasComPresenca', 'Dias', 'num', 'Dias da semana com alguém online')}
        ${HORARIOS.map((h) => th('h' + h, h + 'h', 'num', `Pico médio às ${h}h nos dias da semana`)).join('')}
      </tr></thead><tbody>${lista.map((o) => `<tr class="${o.livre ? 'met-livre' : ''}">
        <td class="num"><b>${o.posicao}</b></td><td class="num">${setaPos(o)}</td>${celOrg(o.org)}
        <td class="num"><b>${fNum(o.pico)}</b>${o.diaDoPico ? `<br><small class="fraco">${diaSemana(o.diaDoPico)}</small>` : ''}</td><td class="num">${seta(o.deltaPico)}</td>
        <td class="num">${fNum(o.mediaOnline)}<br><small>${seta(o.deltaMedia, { pct: true, neutro: 0.02 })}</small></td><td class="num">${fNum(o.mediaPicoDiario)}</td>
        <td class="num">${fNum(o.ativos)}<small class="fraco"> / ${fNum(o.membros)}</small></td>
        <td class="num"><div class="met-taxa" title="${fPct(o.taxaAtividade)}"><i style="width:${Math.round((o.taxaAtividade || 0) * 100)}%" class="${(o.taxaAtividade ?? 1) < 0.4 ? 'baixa' : ''}"></i></div><small>${fPct(o.taxaAtividade)}</small></td>
        <td class="num">${fNum(o.horasPorAtivo)} h</td><td class="num">${o.diasMedidos ? `${o.diasComPresenca}/${o.diasMedidos}` : '—'}</td>
        ${HORARIOS.map((h) => `<td class="num">${fNum(o.horarios[h])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="15" class="vazio">Nenhuma organização com esse filtro.</td></tr>'}</tbody></table></div>
      <p class="fraco" style="font-size:12px;margin:10px 0 0">Dias, média do pico diário e horários 14h/16h/21h/23h dependem do histórico diário gravado pelo coletor; os horários só existem a partir de 26/11.</p>`;
  };

  /* ---------- aba ACOMPANHAMENTO ---------- */
  const abaAcomp = () => {
    const a = acompanhamento(semanas);
    const m = estMet.acomp;
    const rot = { pico: 'Pico', mediaOnline: 'Média simultânea', ativos: 'Membros ativos' }[m];
    const maxG = Math.max(1, ...a.semanas.map((s) => s.global.pico));
    const ult = a.semanas.length - 1;
    const linhas = [...a.linhas].sort((x, y) => (y.valores[ult]?.[m] ?? -1) - (x.valores[ult]?.[m] ?? -1) || x.org.localeCompare(y.org, 'pt-BR', { numeric: true }));
    const maxV = Math.max(1, ...linhas.flatMap((l) => l.valores.map((v) => v?.[m] || 0)));
    return `
      <section class="painel" style="margin-bottom:16px"><h2>Global semana a semana</h2>
        <div class="tabela-caixa" style="border:0"><table><thead><tr><th>Semana</th><th class="num">Pico global</th><th></th><th>Dia do pico</th><th class="num">Média simult.</th><th class="num">Ativos</th><th class="num">Horas online</th></tr></thead>
        <tbody>${a.semanas.map((s, k) => { const p = a.semanas[k - 1]; return `<tr><td><b>${rotuloSemana(s)}</b>${s.parcial ? ' <span class="selo alerta">em andamento</span>' : ''}${s.inicio ? ' <span class="selo">início</span>' : ''}</td>
          <td class="num"><b>${fNum(s.global.pico)}</b> ${p && !p.inicio ? seta(s.global.pico - p.global.pico) : ''}</td><td style="width:28%"><div class="met-taxa larga"><i style="width:${(s.global.pico / maxG) * 100}%"></i></div></td>
          <td>${s.global.diaDoPico ? `${diaSemana(s.global.diaDoPico)} ${fDia(s.global.diaDoPico)}` : '—'}</td><td class="num">${fNum(s.global.mediaOnline)}</td><td class="num">${fNum(s.global.ativos)}</td><td class="num">${fNum(s.global.horasOnline, 0)}</td></tr>`; }).join('')}</tbody></table></div>
      </section>
      <div class="filtros"><div class="pilulas" id="met-acomp">${[['pico', 'Pico'], ['mediaOnline', 'Média simultânea'], ['ativos', 'Membros ativos']].map(([v, r]) => `<button data-m="${v}" class="${m === v ? 'ativo' : ''}">${r}</button>`).join('')}</div>
        <span class="fraco">${rot} de cada organização por semana. Ordenado pela semana mais recente.</span></div>
      <div class="tabela-caixa"><table class="met-matriz"><thead><tr><th>Group / facção</th>${a.semanas.map((s) => `<th class="num">${fDia(s.de)}<br><small class="fraco">a ${fDia(s.ate)}</small></th>`).join('')}<th class="num">Tendência</th></tr></thead>
        <tbody>${linhas.map((l) => {
          const vals = l.valores.map((v) => v?.[m] ?? null);
          const comp = a.semanas.map((s, k) => (s.inicio ? null : vals[k])).filter((v) => v != null);
          const tend = comp.length >= 2 ? comp[comp.length - 1] - comp[comp.length - 2] : null;
          return `<tr>${celOrg(l.org)}${vals.map((v, k) => `<td class="num met-calor" style="--q:${v == null ? 0 : (v / maxV).toFixed(2)}">${fNum(v)}${a.semanas[k].parcial ? '<small class="fraco">*</small>' : ''}</td>`).join('')}<td class="num">${seta(tend)}</td></tr>`;
        }).join('')}</tbody></table></div>
      <p class="fraco" style="font-size:12px;margin:10px 0 0">* semana em andamento. A semana de início do acompanhamento não entra na tendência.</p>`;
  };

  /* ---------- aba POR DIA ---------- */
  const abaDia = () => {
    if (!dias.length) return '<div class="painel vazio">O histórico por dia começa a encher na primeira coleta.</div>';
    const d = dias.find((x) => x.dia === estMet.dia) || dias[0];
    estMet.dia = d.dia;
    const linhas = Object.entries(d.organizacoes || {}).filter(([, o]) => o.pico || Object.values(o.horas || {}).some((h) => h.pico)).sort((a, b) => (b[1].pico || 0) - (a[1].pico || 0));
    const celHora = (o, h) => { const x = o.horas?.[h]; return x ? `${fNum(x.pico)}<small class="fraco"> · ${fNum(x.media)}</small>` : '<span class="fraco">—</span>'; };
    return `<div class="filtros"><label class="campo" style="margin:0;max-width:220px"><span>Dia</span><select id="met-sel-dia">${dias.map((x) => `<option value="${esc(x.dia)}" ${x.dia === d.dia ? 'selected' : ''}>${diaSemana(x.dia)} ${esc(x.dia.split('-').reverse().join('/'))}</option>`).join('')}</select></label></div>
      <div class="tabela-caixa"><table><thead><tr><th>Group / facção</th><th class="num">Média do dia</th><th class="num">Pico do dia</th>${HORARIOS.map((h) => `<th class="num">${h}h</th>`).join('')}</tr></thead>
      <tbody>${linhas.map(([org, o]) => `<tr>${celOrg(org)}<td class="num">${fNum(o.media)}</td><td class="num"><b>${fNum(o.pico)}</b></td>${HORARIOS.map((h) => `<td class="num">${celHora(o, h)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="7" class="vazio">Sem presença registrada neste dia.</td></tr>'}</tbody></table></div>
      <p class="fraco" style="font-size:12px;margin:10px 0 0">Nos horários: pico na hora · média na hora. As horas são guardadas a partir das coletas.</p>`;
  };

  const desenhar = () => {
    const corpo = $('#met-corpo', el);
    corpo.innerHTML = estMet.aba === 'acomp' ? abaAcomp() : estMet.aba === 'dia' ? abaDia() : abaSemana();
    $('#met-semanas', el).hidden = estMet.aba !== 'semana';
    $('#met-csv', el).hidden = estMet.aba !== 'semana';
    if (estMet.aba === 'semana') {
      $('#met-busca', el).oninput = (e) => { estMet.busca = e.target.value; const p = e.target.selectionStart; desenhar(); const i = $('#met-busca', el); i.focus(); i.setSelectionRange(p, p); };
      $$('#met-segs button', el).forEach((b) => b.onclick = () => { estMet.seg = b.dataset.seg; desenhar(); });
      $$('#met-corpo th[data-ord]', el).forEach((th) => th.onclick = () => {
        const k = th.dataset.ord;
        if (estMet.ordem === k) estMet.dir *= -1; else { estMet.ordem = k; estMet.dir = ['posicao', 'org'].includes(k) ? 1 : -1; }
        desenhar();
      });
    }
    if (estMet.aba === 'acomp') $$('#met-acomp button', el).forEach((b) => b.onclick = () => { estMet.acomp = b.dataset.m; desenhar(); });
    const sel = $('#met-sel-dia', el); if (sel) sel.onchange = (e) => { estMet.dia = e.target.value; desenhar(); };
  };

  el.innerHTML = cab('Relatório semanal · metricas.highrp.net', 'Métricas', `Última leitura: ${lido ? lido.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}${c.pc ? ' pelo PC ' + esc(c.pc) : ''} · semanas de segunda a domingo.`, '<button class="btn sec" data-atualizar-metricas title="Reler os dados já coletados no Firebase">Atualizar dados</button><button class="btn sec" id="met-csv">Baixar CSV</button><button class="btn sec" id="met-imprimir">Imprimir</button>') + avisoColetor + `
    <div class="filtros">
      <div class="pilulas" id="met-abas">${[['semana', 'Relatório da semana'], ['acomp', 'Acompanhamento semanal'], ['dia', 'Presença por dia']].map(([v, r]) => `<button data-aba="${v}" class="${estMet.aba === v ? 'ativo' : ''}">${r}</button>`).join('')}</div>
      <div class="pilulas" id="met-semanas">${[...semanas].reverse().map((s) => `<button data-sem="${s.de}" class="${estMet.semana === s.de ? 'ativo' : ''}">${rotuloSemana(s)}${s.parcial ? ' · atual' : s.inicioAcompanhamento ? ' · início' : ''}</button>`).join('')}</div>
    </div>
    <div id="met-corpo"></div>`;
  $$('#met-abas button', el).forEach((b) => b.onclick = () => { estMet.aba = b.dataset.aba; $$('#met-abas button', el).forEach((x) => x.classList.toggle('ativo', x === b)); desenhar(); });
  $$('#met-semanas button', el).forEach((b) => b.onclick = () => { estMet.semana = b.dataset.sem; $$('#met-semanas button', el).forEach((x) => x.classList.toggle('ativo', x === b)); desenhar(); });
  $('#met-imprimir', el).onclick = () => window.print();
  $('#met-csv', el).onclick = () => {
    if (!rel) return;
    const blob = new Blob(['﻿' + csvSemana(rel, nomeFac)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `metricas-semana-${rel.semana.de}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  desenhar();
}

/* ================= CONFIGURAÇÕES (admin) ================= */
const valorLog = (a, estado) => {
  const l = (estado.abas?.[a.aba]?.linhas || []).find((x) => x.id === a.linha);
  return l ? valor(l, ABAS[a.aba]?.chave || 'Group') || valor(l, 'Group') : a.linha;
};
export async function config({ el, estado }) {
  const [w, usuarios, alteracoes, cfgAvisos, pendencias] = await Promise.all([nuvem.lerWebhooks().catch(() => ({})), nuvem.listarUsuarios().catch(() => []), nuvem.ultimasAlteracoes(15).catch(() => []), nuvem.lerConfigAvisos().catch(() => ({})), nuvem.pendenciasPlanilha().catch(() => [])]);
  const meta = estado.meta || {};
  const quando = (t, por) => (t?.toDate ? `${t.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${por ? ' · ' + esc(por) : ''}` : '<span class="fraco">nunca</span>');
  const contagem = Object.entries(ABAS).map(([k, a]) => `<span class="selo">${esc(a.rotulo)} · ${(estado.abas?.[k]?.linhas || []).length}</span>`).join(' ');
  el.innerHTML = cab('Administração', 'Configurações', 'Base das facções, webhooks do Discord e quem acessa o High OS.') + `
    <section class="painel" style="margin-bottom:16px"><h2>Base das facções</h2>
      <p class="muted" style="margin-top:-6px">O High OS (Firebase) é a base. A planilha <b>HIGH · Documento das facções do Ilegal</b> é um espelho: cada entrega, recolhimento ou edição feita aqui atualiza a linha do group na planilha na hora, pelo intermediário (Apps Script). Colunas com fórmula na planilha não são tocadas.</p>
      ${pendencias.length ? `<div class="aviso alerta" style="margin:10px 0 0"><span><b>${pendencias.length} alteraç${pendencias.length > 1 ? 'ões' : 'ão'} não chegaram à planilha.</b><br><small>${esc(pendencias.slice(-3).map((p) => `${p.aba}/${p.linha}: ${p.erro || ''}`).join(' · ').slice(0, 260))}</small></span><span class="acoes"><button class="btn peq" id="reenviar-pendentes">Reenviar</button></span></div>` : '<p class="fraco" style="font-size:12.5px;margin:10px 0 0">Planilha em dia: nenhuma alteração pendente.</p>'}
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 14px">${contagem}</div>
      <dl class="dados" style="margin-top:12px"><dt>Envio completo</dt><dd>${quando(meta.exportadoEm, meta.exportadoPor)}</dd></dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <button class="btn" id="atualizar-planilha">Atualizar pela planilha…</button>
        <button class="btn sec" id="exportar" ${estado.abas?.cadastro?.linhas?.length ? '' : 'disabled'}>Reenviar a base inteira</button>
        <button class="btn sec" id="baixar-copia">Baixar cópia da base</button>
        <button class="btn sec" id="restaurar-copia">Restaurar cópia…</button>
        <input type="file" id="arquivo-copia" accept=".json,application/json" hidden>
      </div>
      <p class="fraco" style="font-size:12px;margin:10px 0 0"><b>Atualizar pela planilha</b> traz para o High OS o que foi mudado direto na planilha: antes mostra tudo que vai mudar e baixa uma cópia da base atual. <b>Reenviar a base inteira</b> faz o contrário: reescreve a planilha com tudo que está no High OS. Para voltar no tempo, use <b>Restaurar cópia</b>; antes, o High OS baixa uma cópia da base atual.</p>
      <h3 style="margin:18px 0 8px">Últimas alterações</h3>
      <div class="lista">${alteracoes.map((a) => `<div class="item-lista"><span class="tag">${esc(a.aba === '*' ? 'base' : a.aba === 'usuarios' ? 'Usuários' : ABAS[a.aba]?.rotulo || a.aba)}</span><span><b>${esc(a.acao || '')}</b> <span class="fraco">${esc(a.aba === '*' ? '' : String(valorLog(a, estado)))}</span>${a.aba !== '*' && a.depois ? `<br><small class="muted">${esc(Object.entries(a.depois).map(([c, v]) => `${c}: ${a.antes?.[c] ?? ''} → ${v}`).join(' · ').slice(0, 180))}</small>` : ''}</span><span class="fim fraco">${a.em ? a.em.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''} · ${esc(a.por || '')}</span></div>`).join('') || '<div class="vazio">Nenhuma alteração registrada.</div>'}</div>
    </section>
    <div class="grade g-2">
      <section class="painel"><h2>Webhooks dos avisos</h2>
        <p class="muted" style="margin-top:-6px">Só o ADMIN e o intermediário (Apps Script) leem estes endereços. A staff publica pelo intermediário, sem ver as webhooks.</p>
        <form id="f-intermediario" style="margin-bottom:14px">
          <label class="campo"><span>Endereço do intermediário (Apps Script)</span><input name="intermediario" type="url" value="${esc(cfgAvisos.intermediario || '')}" placeholder="https://script.google.com/macros/s/…/exec"></label>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">Salvar endereço</button><button class="btn sec" type="button" id="testar-intermediario">Testar conexão</button></div>
          <p class="fraco" style="font-size:12px;margin:8px 0 0">Como instalar: <code>apps-script/avisos-discord/LEIAME.md</code> no repositório. O teste confere o seu login e a permissão, sem publicar nada.</p>
        </form>
        <form id="f-hooks">
          <label class="campo"><span>Webhook de entregas</span><input name="entrega" type="url" value="${esc(w.entrega || '')}" placeholder="https://discord.com/api/webhooks/…"></label>
          <label class="campo"><span>Webhook de recolhimentos</span><input name="recolhimento" type="url" value="${esc(w.recolhimento || '')}" placeholder="https://discord.com/api/webhooks/…"></label>
          <button class="btn" type="submit">Salvar webhooks</button>
        </form>
      </section>
      <section class="painel"><h2>Usuários <button class="btn peq" id="novo-usr">+ Adicionar</button></h2>
        <div class="lista">${usuarios.map((u) => `<div class="item-lista"><span><b>${esc(u.name || u.nome || u.email.split('@')[0])}</b><br><small class="fraco">${esc(u.email)}</small></span>
          <span class="fim selo ${String(u.role).toUpperCase() === 'ADMIN' ? 'acido' : ''}">${esc(String(u.role || 'CONSULTA').toUpperCase())}${u.active === false ? ' · inativo' : ''}</span>
          <button class="btn peq fantasma" data-editar="${esc(u.email)}">Editar</button></div>`).join('') || '<div class="vazio">Sem usuários.</div>'}</div>
      </section>
    </div>`;
  /** Baixa a base atual (lida do Firebase) como arquivo .json. Devolve false se não conseguiu. */
  const baixarCopia = async (pronta = null) => {
    try {
      const c = pronta || await nuvem.copiaDaBase();
      const nome = `high-os-base-${c.geradoEm.slice(0, 16).replace(/[:T]/g, '-')}.json`;
      const url = URL.createObjectURL(new Blob([JSON.stringify(c)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: nome });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast(`Cópia baixada: ${nome} (${c.abas.cadastro.length} groups).`);
      return true;
    } catch (err) { toast('Não foi possível baixar a cópia: ' + (err.message || err), 'erro'); return false; }
  };
  $('#baixar-copia', el).onclick = async (e) => { e.target.disabled = true; await baixarCopia(); e.target.disabled = false; };
  /* Planilha → sistema: lê, mostra o que muda e só aplica depois de confirmar e de baixar a cópia da base atual. */
  $('#atualizar-planilha', el).onclick = async (e) => {
    const b = e.target; b.disabled = true; b.textContent = 'Lendo a planilha…';
    let novas, atual;
    try { [novas, atual] = await Promise.all([nuvem.lerDaPlanilha(), nuvem.copiaDaBase()]); }
    catch (err) { toast('Não leu a planilha: ' + (err.message || err), 'erro'); b.disabled = false; b.textContent = 'Atualizar pela planilha…'; return; }
    b.disabled = false; b.textContent = 'Atualizar pela planilha…';
    const dif = diferencasDaBase(atual.abas, novas);
    if (!dif.total) return toast('O High OS já está igual à planilha. Nada a atualizar.');
    const MAX = 80; let mostrados = 0;
    const blocos = Object.entries(dif.abas).filter(([, d]) => d.novas.length + d.removidas.length + d.alteradas.length).map(([k, d]) => {
      const itens = [
        ...d.novas.map((r) => `<li><span class="selo acido">nova</span> <b>${esc(r)}</b></li>`),
        ...d.removidas.map((r) => `<li><span class="selo">sai</span> <b>${esc(r)}</b></li>`),
        ...d.alteradas.map((x) => `<li><b>${esc(x.rotulo)}</b><br><small class="muted">${x.campos.map((c) => `${esc(c.coluna)}: ${esc(c.antes || '—')} → <b>${esc(c.depois || '—')}</b>`).join('<br>')}</small></li>`),
      ];
      const vis = itens.slice(0, Math.max(0, MAX - mostrados)); mostrados += vis.length;
      return `<h3 style="margin:12px 0 4px">${esc(ABAS[k].rotulo)} <small class="fraco">${d.novas.length} nova(s) · ${d.alteradas.length} alterada(s) · ${d.removidas.length} removida(s)</small></h3><ul style="margin:0;padding-left:18px;display:grid;gap:4px">${vis.join('')}${itens.length > vis.length ? `<li class="fraco">… e mais ${itens.length - vis.length}</li>` : ''}</ul>`;
    }).join('');
    const m = modal({ titulo: `Atualizar pela planilha · ${dif.total} mudança${dif.total > 1 ? 's' : ''}`,
      corpo: `<p class="muted">Isto é o que está diferente entre a planilha e o High OS. Ao aplicar, o High OS fica igual à planilha (as colunas que o sistema calcula se refazem sozinhas). Antes, o High OS baixa uma cópia da base atual, para dar para voltar com <b>Restaurar cópia</b>.</p><div style="max-height:min(55vh,520px);overflow:auto;padding-right:6px">${blocos}</div>`,
      acoes: '<button class="btn fantasma" data-fechar>Cancelar</button><button class="btn perigo" data-aplicar>Aplicar no High OS</button>' });
    m.el.querySelector('[data-aplicar]').onclick = async (ev) => {
      ev.target.disabled = true; ev.target.textContent = 'Aplicando…';
      if (!(await baixarCopia(atual))) { m.fechar(); return toast('Nada foi alterado: sem a cópia da base atual, a atualização foi cancelada.', 'erro'); }
      try { await nuvem.aplicarPlanilha(novas); toast(`High OS atualizado pela planilha (${dif.total} mudança${dif.total > 1 ? 's' : ''}).`); }
      catch (err) { toast('Não atualizou: ' + (err.message || err) + '. Se algo ficou pela metade, use Restaurar cópia com o arquivo que acabou de baixar.', 'erro'); }
      m.fechar(); config({ el, estado });
    };
  };
  $('#restaurar-copia', el).onclick = () => $('#arquivo-copia', el).click();
  $('#arquivo-copia', el).onchange = async (e) => {
    const arq = e.target.files?.[0]; e.target.value = '';
    if (!arq) return;
    let c, contagem;
    try { c = JSON.parse(await arq.text()); contagem = nuvem.validarCopia(c); }
    catch (err) { return toast(err instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : (err.message || String(err)), 'erro'); }
    const resumo = Object.entries(contagem).map(([k, v]) => `${ABAS[k].rotulo} ${v}`).join(' · ');
    if (!(await confirmar(`Restaurar a cópia de ${new Date(c.geradoEm).toLocaleString('pt-BR')} (${resumo})? A base atual será substituída; antes disso o High OS baixa uma cópia dela.`, { ok: 'Restaurar', perigo: true }))) return;
    if (!(await baixarCopia())) return toast('Restauração cancelada: sem a cópia da base atual, nada foi alterado.', 'erro');
    try { await nuvem.restaurarCopia(c); toast('Cópia restaurada.'); } catch (err) { toast('Não restaurou: ' + (err.message || err), 'erro'); }
    config({ el, estado });
  };
  $('#reenviar-pendentes', el)?.addEventListener('click', async (e) => {
    e.target.disabled = true; e.target.textContent = 'Reenviando…';
    const r = await nuvem.reenviarPendencias().catch((err) => ({ ok: 0, falhas: 1, ultimoErro: err.message }));
    toast(r.falhas ? `${r.ok} enviada(s), ${r.falhas} ainda com erro: ${r.ultimoErro}` : `${r.ok} alteração(ões) enviada(s) para a planilha.`, r.falhas ? 'erro' : '');
    config({ el, estado });
  });
  $('#exportar', el).onclick = async (e) => {
    if (!(await confirmar('Reescrever a planilha com a base inteira do High OS? Os valores da planilha são substituídos pelos do sistema; as fórmulas ficam. As pendências do espelho deixam de ser necessárias.', { ok: 'Reenviar' }))) return;
    e.target.disabled = true; e.target.textContent = 'Enviando…';
    try {
      const planos = await nuvem.exportarParaPlanilha(estado.abas);
      await nuvem.limparPendenciasPlanilha().catch(() => 0);
      const falta = Object.entries(planos).filter(([, p]) => p.semPlanilha.length).map(([k, p]) => `${ABAS[k].rotulo}: ${p.semPlanilha.join(', ')}`);
      toast(`Planilha atualizada.${falta.length ? ' Colunas que não existem na planilha e ficaram de fora — ' + falta.join(' / ') : ''}`, falta.length ? 'erro' : '');
    } catch (err) { toast('Não enviou: ' + (err.message || err), 'erro'); }
    config({ el, estado });
  };
  $('#f-intermediario', el).onsubmit = async (e) => {
    e.preventDefault();
    const url = e.target.intermediario.value.trim();
    if (url && !nuvem.intermediarioValido(url)) return toast('O endereço precisa ser o da implantação do Apps Script, terminando em /exec.', 'erro');
    try { await nuvem.salvarConfigAvisos({ intermediario: url }); toast('Endereço salvo.'); } catch (err) { toast('Erro: ' + err.message, 'erro'); }
  };
  $('#testar-intermediario', el).onclick = async (e) => {
    const url = $('#f-intermediario', el).intermediario.value.trim();
    if (!nuvem.intermediarioValido(url)) return toast('Cole o endereço do Apps Script (termina em /exec).', 'erro');
    e.target.disabled = true;
    try { const r = await nuvem.testarIntermediario(url); toast(`Intermediário OK: ${r.email} pode publicar (${r.papel}).`); }
    catch (err) { toast('Teste falhou: ' + (err.message || err), 'erro'); }
    e.target.disabled = false;
  };
  $('#f-hooks', el).onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    for (const k of ['entrega', 'recolhimento']) if (d[k] && !webhookValida(d[k])) return toast(`A webhook de ${k} não parece um endereço de webhook do Discord.`, 'erro');
    try { await nuvem.salvarWebhooks(d); toast('Webhooks salvas.'); } catch (err) { toast('Erro: ' + err.message, 'erro'); }
  };
  const editar = (u) => {
    const m = modal({ titulo: u ? 'Editar usuário' : 'Novo usuário', corpo: `<form id="f-usr">
      <label class="campo"><span>E-mail Google</span><input name="email" type="email" required value="${esc(u?.email || '')}" ${u ? 'readonly' : ''}></label>
      <label class="campo"><span>Nome</span><input name="name" value="${esc(u?.name || u?.nome || '')}"></label>
      <label class="campo"><span>Papel</span><select name="role">${opcoesPapel(u?.role, usuarios).map((p) => `<option value="${esc(p)}" ${String(u?.role || 'STAFF').toUpperCase() === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
      <label class="campo"><span>Situação</span><select name="active"><option value="1">Ativo</option><option value="0" ${u?.active === false ? 'selected' : ''}>Inativo</option></select></label></form>`,
      acoes: `${u ? '<button class="btn perigo" data-excluir style="margin-right:auto">Excluir</button>' : ''}<button class="btn fantasma" data-fechar>Cancelar</button><button class="btn" data-salvar>Salvar</button>` });
    m.el.querySelector('[data-salvar]').onclick = async () => {
      const d = Object.fromEntries(new FormData(m.el.querySelector('form')).entries());
      if (!/@/.test(d.email)) return toast('Informe o e-mail.', 'erro');
      const novo = { name: d.name, role: d.role, active: d.active === '1' };
      if (!u && usuarios.some((x) => x.email.toLowerCase() === d.email.toLowerCase())) return toast('Esse e-mail já está cadastrado. Use Editar.', 'erro');
      const bloqueio = bloqueioUsuario(usuarios, estado.perfil?.email, d.email, novo);
      if (bloqueio) return toast(bloqueio, 'erro');
      const antes = u ? { name: u.name || u.nome || '', role: String(u.role || 'CONSULTA').toUpperCase(), active: u.active !== false } : {};
      try { await nuvem.salvarUsuario(d.email, novo, antes); m.fechar(); toast('Usuário salvo.'); config({ el, estado }); } catch (err) { toast('Erro: ' + err.message, 'erro'); }
    };
    m.el.querySelector('[data-excluir]')?.addEventListener('click', async () => {
      const bloqueio = bloqueioUsuario(usuarios, estado.perfil?.email, u.email, null);
      if (bloqueio) return toast(bloqueio, 'erro');
      if (!(await confirmar(`Excluir ${u.email} do High OS?`, { ok: 'Excluir', perigo: true }))) return;
      try { await nuvem.excluirUsuario(u.email, { name: u.name || u.nome || '', role: String(u.role || 'CONSULTA').toUpperCase(), active: u.active !== false }); m.fechar(); toast('Usuário excluído.'); config({ el, estado }); } catch (err) { toast('Erro: ' + err.message, 'erro'); }
    });
  };
  $('#novo-usr', el).onclick = () => editar(null);
  $$('[data-editar]', el).forEach((bt) => bt.onclick = () => editar(usuarios.find((u) => u.email === bt.dataset.editar)));
}

