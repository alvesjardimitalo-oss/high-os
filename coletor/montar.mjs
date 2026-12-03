// HIGH OS — coletor de métricas: funções puras que transformam as respostas da API
// do metricas.highrp.net nos documentos gravados no Firestore. Sem rede, sem Firebase.

/** Dia (YYYY-MM-DD) e hora (HH) em Brasília. O Brasil não tem horário de verão desde 2019: UTC-3 fixo. */
export function diaHoraBR(ms) {
  const iso = new Date(Number(ms) - 3 * 3600 * 1000).toISOString();
  return { dia: iso.slice(0, 10), hora: iso.slice(11, 13) };
}

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const horas = (ms) => Math.round((num(ms) / 3600000) * 10) / 10;

/** Resumo por organização de um overview (semana, hoje…). */
function porOrganizacao(ov) {
  return (ov?.byOrganization || []).map((o) => ({
    org: String(o.organization || o.label || ''),
    membros: num(o.members),
    ativos: num(o.activeMembers),
    onlineAgora: num(o.onlineNow),
    pico: num(o.peakOnline),
    horasOnline: horas(o.onlineMs),
  })).filter((o) => o.org);
}

function resumoPeriodo(ov) {
  if (!ov) return null;
  return {
    de: ov.period?.from || '',
    ate: ov.period?.to || '',
    rotulo: ov.period?.label || '',
    total: {
      membros: num(ov.totals?.members),
      ativos: num(ov.totals?.activeMembers),
      onlineAgora: num(ov.totals?.onlineNow),
      pico: num(ov.totals?.peakOnline),
      horasOnline: horas(ov.totals?.onlineMs),
    },
    anterior: { pico: num(ov.previous?.peakOnline), ativos: num(ov.previous?.activeMembers), horasOnline: horas(ov.previous?.onlineMs) },
    serie: (ov.daily || []).map((d) => ({ chave: String(d.key || ''), rotulo: String(d.label || ''), parcial: !!d.partial, pico: num(d.peakOnline), horasOnline: horas(d.onlineMs) })),
    organizacoes: porOrganizacao(ov),
  };
}

/** Documento hos/metricas: o retrato mais recente, que a tela de Métricas abre primeiro. */
export function montarAtual({ semana, hoje, mes, catalogo, lidoEm }) {
  return {
    lidoEm,
    acompanhandoDesde: num(semana?.trackingSince || hoje?.trackingSince) || null,
    hoje: resumoPeriodo(hoje),
    semana: resumoPeriodo(semana),
    mes: resumoPeriodo(mes),
    catalogo: (catalogo?.groups || []).map((g) => ({
      group: String(g.group || g.name || ''),
      familia: String(g.family || ''),
      vip: !!g.vip,
      membros: num(g.total),
      online: num(g.online),
    })).filter((g) => g.group),
  };
}

const DIA_MS = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Semanas (segunda a domingo, horário de Brasília) desde o início do acompanhamento até agora. */
export function semanasDesde(desdeMs, agoraMs) {
  const meiaNoiteBR = (ms) => { const { dia } = diaHoraBR(ms); return Date.parse(dia + 'T00:00:00Z'); };
  const segunda = (ms) => { const d = meiaNoiteBR(ms); return d - ((new Date(d).getUTCDay() + 6) % 7) * DIA_MS; };
  const hoje = iso(meiaNoiteBR(agoraMs));
  const out = [];
  for (let s = segunda(desdeMs); s <= segunda(agoraMs); s += 7 * DIA_MS) {
    const ate = iso(s + 6 * DIA_MS);
    out.push({ de: iso(s), ate, parcial: ate >= hoje });
  }
  return out;
}

/**
 * Overview de uma semana fechada (ou em andamento) → documento hos/metricas/semanas/{segunda}.
 * mediaOnline = jogadores simultâneos em média (tempo online ÷ duração da semana): mede
 * presença real, coisa que o pico sozinho não mostra.
 */
export function montarSemana(ov, { de, ate, parcial }, lidoMs) {
  const inicio = num(ov?.period?.startAt);
  const fim = Math.min(num(ov?.period?.endAt) || lidoMs, lidoMs);
  const duracao = Math.max(fim - inicio, 3600000);
  const media = (ms) => Math.round((num(ms) / duracao) * 10) / 10;
  const serie = (ov?.daily || []).map((d) => ({ dia: String(d.key || ''), pico: num(d.peakOnline), horasOnline: horas(d.onlineMs), parcial: !!d.partial }));
  const topo = serie.reduce((m, d) => (d.pico > (m?.pico ?? -1) ? d : m), null);
  const organizacoes = {};
  for (const o of ov?.byOrganization || []) {
    const org = String(o.organization || o.label || '');
    if (!org) continue;
    organizacoes[org] = { pico: num(o.peakOnline), ativos: num(o.activeMembers), membros: num(o.members), horasOnline: horas(o.onlineMs), mediaOnline: media(o.onlineMs) };
  }
  return {
    de, ate, parcial: !!parcial,
    // Semana que começou antes do site passar a medir: números baixos não são queda real.
    inicioAcompanhamento: num(ov?.trackingSince) > inicio,
    global: {
      pico: num(ov?.totals?.peakOnline), diaDoPico: topo?.dia || '',
      ativos: num(ov?.totals?.activeMembers), membros: num(ov?.totals?.members),
      horasOnline: horas(ov?.totals?.onlineMs), mediaOnline: media(ov?.totals?.onlineMs),
    },
    dias: serie,
    organizacoes,
  };
}

/**
 * Presença por dia e por hora de cada organização → um documento por dia
 * (hos/metricas/dias/{YYYY-MM-DD}). Gravado com merge, então cada execução só
 * acrescenta ou corrige horas: o histórico fica no Firestore mesmo que o site apague.
 * presencas: { [org]: { dia: <presence grouping=day>, hora: <presence grouping=hour> } }
 */
export function montarDias(presencas) {
  const dias = {};
  const slot = (dia, org) => {
    dias[dia] ??= { dia, organizacoes: {} };
    return (dias[dia].organizacoes[org] ??= {});
  };
  for (const [org, p] of Object.entries(presencas || {})) {
    for (const b of p?.dia?.buckets || []) {
      if (!num(b.peak) && !num(b.avg)) continue;
      const { dia } = diaHoraBR(b.startAt);
      Object.assign(slot(dia, org), { media: num(b.avg), pico: num(b.peak), parcial: !!b.partial });
    }
    for (const b of p?.hora?.buckets || []) {
      const { dia, hora } = diaHoraBR(b.startAt);
      const s = slot(dia, org);
      (s.horas ??= {})[hora] = { media: num(b.avg), pico: num(b.peak), parcial: !!b.partial };
    }
  }
  return dias;
}

/**
 * Perímetros das facções a partir do ilegal/map (pontos de cada Group, só X e Y).
 * O QG é o núcleo: bancada, baú e desmanche perto da bancada. O raio cobre esses
 * pontos com folga (mínimo 150 m). Garagens, rotas e amenities fora do QG viram
 * perímetros menores. O planejador evita spawns e SAFEs dentro deles.
 */
export function montarQgs(map, { raioMin = 150, folga = 60, raioPonto = 60, distNucleo = 250 } = {}) {
  const familia = new Map((map?.groups || []).map((g) => [g.group, g.family || '']));
  const porGroup = new Map();
  for (const p of map?.pois || []) {
    if (!p?.group || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) continue;
    if (!porGroup.has(p.group)) porGroup.set(p.group, []);
    porGroup.get(p.group).push({ kind: String(p.kind || ''), x: Number(p.x), y: Number(p.y) });
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  const out = [];
  for (const [group, pois] of porGroup) {
    const nucleoTipo = pois.filter((p) => ['bench', 'chest', 'desmanche'].includes(p.kind));
    const ancora = pois.find((p) => p.kind === 'bench') || nucleoTipo[0] || pois[0];
    const nucleo = (nucleoTipo.length ? nucleoTipo : pois).filter((p) => Math.hypot(p.x - ancora.x, p.y - ancora.y) <= distNucleo);
    const cx = nucleo.reduce((a, p) => a + p.x, 0) / nucleo.length, cy = nucleo.reduce((a, p) => a + p.y, 0) / nucleo.length;
    const raio = Math.max(raioMin, Math.ceil(Math.max(...nucleo.map((p) => Math.hypot(p.x - cx, p.y - cy))) + folga));
    out.push({ group, familia: familia.get(group) || '', tipo: 'qg', x: r2(cx), y: r2(cy), raio });
    // pontos fora do perímetro do QG (garagem longe, rota, amenity) ganham o próprio perímetro
    const vistos = [];
    for (const p of pois) {
      if (Math.hypot(p.x - cx, p.y - cy) <= raio) continue;
      if (vistos.some((v) => Math.hypot(v.x - p.x, v.y - p.y) <= raioPonto)) continue;
      vistos.push(p);
      out.push({ group, familia: familia.get(group) || '', tipo: p.kind || 'ponto', x: r2(p.x), y: r2(p.y), raio: raioPonto });
    }
  }
  return out.sort((a, b) => a.group.localeCompare(b.group, 'pt-BR', { numeric: true }) || (a.tipo === 'qg' ? -1 : b.tipo === 'qg' ? 1 : 0));
}

/**
 * Quais semanas reler no site: as que ainda não estão no Firestore e as duas mais
 * recentes (a em andamento e a anterior, que o site ainda pode corrigir). Semanas
 * fechadas há mais tempo não mudam; reler todas deixaria a coleta cada vez mais lenta.
 */
export function semanasParaLer(todas, gravadas, recentes = 2) {
  const ja = new Set(gravadas || []);
  const ultimas = new Set(todas.slice(-recentes).map((s) => s.de));
  return todas.filter((s) => !ja.has(s.de) || ultimas.has(s.de));
}

/** Divide gravações em lotes que cabem no limite do Firestore (500 por lote). */
export function emLotesDeGravacao(ops, tamanho = 400) {
  const lotes = [];
  for (let i = 0; i < ops.length; i += tamanho) lotes.push(ops.slice(i, i + tamanho));
  return lotes;
}

/* ---------------- Dois PCs coletores sem conflito ----------------
   Os dois ficam agendados nos mesmos horários. Cada horário é uma "vez": o primeiro PC
   que rodar trava a vez e o outro pula. Se quem travou falhar ou ficar parado mais de
   20 minutos, o outro assume. Assim sempre há um coletando e nunca os dois. */
export const HORARIOS_COLETA = ['14:05', '16:05', '21:05', '23:05'];

/** Identificador da vez atual: o último horário agendado que já passou (horário de Brasília). */
export function horarioDaVez(agoraMs, horarios = HORARIOS_COLETA) {
  const br = new Date(Number(agoraMs) - 3 * 3600 * 1000);
  const minutos = br.getUTCHours() * 60 + br.getUTCMinutes();
  const lista = horarios.map((h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))).sort((a, b) => a - b);
  let m = lista.filter((x) => x <= minutos).pop();
  let dia = br.toISOString().slice(0, 10);
  if (m === undefined) { m = lista[lista.length - 1]; dia = new Date(br.getTime() - 86400000).toISOString().slice(0, 10); }
  return `${dia}_${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`;
}

/** Decide se este PC coleta a vez. vez = { pc, status, inicioMs } gravado pelo outro (ou null). */
export function decidirVez(vez, pc, agoraMs, limiteMs = 20 * 60 * 1000) {
  if (!vez) return { coletar: true, motivo: 'primeiro a chegar' };
  if (vez.status === 'ok') return { coletar: false, motivo: `${vez.pc} já coletou este horário` };
  if (vez.pc === pc) return { coletar: true, motivo: 'nova tentativa deste PC' };
  if (vez.status === 'erro' || vez.status === 'sessao') return { coletar: true, motivo: `${vez.pc} falhou; este PC assume` };
  if (Number(agoraMs) - Number(vez.inicioMs || 0) > limiteMs) return { coletar: true, motivo: `${vez.pc} ficou parado; este PC assume` };
  return { coletar: false, motivo: `${vez.pc} está coletando agora` };
}
