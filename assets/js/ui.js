// HIGH OS — utilitários de interface.
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const moeda = (v) => (v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const pct = (v) => Math.round((Number(v) || 0) * 100) + '%';
/** "MECÂNICA ILEGAL" → "MECANICA-ILEGAL" (classe de cor do segmento). */
export const classeSeg = (s) => 'seg-' + String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]+/g, '-').replace(/^-|-$/g, '');
export const norm = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function toast(msg, tipo = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + tipo;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), tipo === 'erro' ? 6000 : 3500);
}

export function modal({ titulo, corpo, acoes = '' }) {
  const f = document.createElement('div');
  f.className = 'fundo-modal';
  f.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h2>${esc(titulo)}</h2>${corpo}<div class="rodape">${acoes || '<button class="btn sec" data-fechar>Fechar</button>'}</div></div>`;
  const fechar = () => f.remove();
  f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('[data-fechar]')) fechar(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { fechar(); document.removeEventListener('keydown', esc); } });
  document.body.appendChild(f);
  return { el: f, fechar };
}

export function confirmar(msg, { ok = 'Confirmar', perigo = false } = {}) {
  return new Promise((res) => {
    const m = modal({ titulo: 'Confirmar', corpo: `<p class="muted">${esc(msg)}</p>`, acoes: `<button class="btn fantasma" data-nao>Cancelar</button><button class="btn ${perigo ? 'perigo' : ''}" data-sim>${esc(ok)}</button>` });
    m.el.querySelector('[data-sim]').onclick = () => { m.fechar(); res(true); };
    m.el.querySelector('[data-nao]').onclick = () => { m.fechar(); res(false); };
  });
}

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); toast('Copiado.'); }
  catch { toast('Não consegui copiar automaticamente.', 'erro'); }
}

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/* Ícones do menu, desenhados para o contexto do Ilegal/GTA V:
   radar do minimapa, lata de spray (facções/territórios), prancheta, coroa (VIP),
   maço de dinheiro, chave (entrega/recolhimento do QG), mapa com waypoint, gráfico de barras, engrenagem e porta. */
export const ICONES = {
  painel: P('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18.4 5.6"/><path d="M12 3v2M21 12h-2M12 21v-2M3 12h2"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'),
  faccoes: P('<path d="M8.5 10h7v10.2a.8.8 0 0 1-.8.8H9.3a.8.8 0 0 1-.8-.8V10Z"/><path d="M10 10V7.6c0-.9.7-1.6 1.6-1.6h.8c.9 0 1.6.7 1.6 1.6V10"/><path d="M11 6V4h3"/><path d="M8.5 14h7"/><path d="M17.5 4.5h.01M19.5 6.5h.01M17.5 8.5h.01M20.5 3h.01"/>'),
  conferencia: P('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="m9 13 2 2 4-4.5"/>'),
  vips: P('<path d="M3.5 8.5 7.5 12 12 5l4.5 7 4-3.5-2 10h-13l-2-10Z"/><path d="M5.5 21h13"/>'),
  economia: P('<rect x="2.5" y="7" width="19" height="12" rx="2"/><circle cx="12" cy="13" r="2.6"/><path d="M6 10.5h.01M18 15.5h.01"/><path d="M4.5 4h15"/>'),
  avisos: P('<circle cx="7.5" cy="15.5" r="4.5"/><circle cx="7.5" cy="15.5" r="1.3"/><path d="m10.7 12.3 9.3-9.3"/><path d="m16.5 6.5 2.5 2.5"/><path d="m14 9 2 2"/>'),
  planejador: P('<path d="M3 6.5 8 4.5l5 2 5-2v5"/><path d="M3 6.5v13l5-2 5 2 1.5-.6"/><path d="M8 4.5v13M13 6.5v5"/><path d="M18.5 21s-3.2-3-3.2-5.4a3.2 3.2 0 0 1 6.4 0c0 2.4-3.2 5.4-3.2 5.4Z"/><circle cx="18.5" cy="15.6" r="1" fill="currentColor"/>'),
  metricas: P('<path d="M3 21h18"/><rect x="5" y="11" width="3.2" height="7" rx="1"/><rect x="10.4" y="5" width="3.2" height="13" rx="1"/><rect x="15.8" y="13" width="3.2" height="5" rx="1"/>'),
  config: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  sair: P('<path d="M13 3H6.5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1H13"/><path d="M10 12h11"/><path d="m18 9 3 3-3 3"/>'),
  seta: P('<path d="m6 9 6 6 6-6"/>'),
};
