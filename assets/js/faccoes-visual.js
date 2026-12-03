import { normCol } from './base.js?v=1.7.0';

// Versão pequena (WebP, ~5 KB) da logo da High: aparece em todos os cards sem logo própria.
export const LOGO_HIGH = 'assets/high_logo-224.webp';
export function logoDaFaccao(linha, faccao) {
  const foto = linha?.logoOrg;
  return faccao && foto?.faccao === normCol(faccao)
    && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(foto.imagem || '')
    && foto.imagem.length <= 110000 ? foto.imagem : LOGO_HIGH;
}
export function agruparFaccoes(lista, segmentos) {
  const nomes = [...new Set([...segmentos, ...lista.map(f => f.segmento || 'OUTROS')])];
  return nomes.map(segmento => ({ segmento, faccoes: lista.filter(f => (f.segmento || 'OUTROS') === segmento)
    .sort((a,b) => a.group.localeCompare(b.group, 'pt-BR', { numeric: true })) })).filter(s => s.faccoes.length);
}
export async function prepararLogo(arquivo) {
  if (!['image/png','image/jpeg','image/webp'].includes(arquivo.type)) throw new Error('Escolha uma imagem PNG, JPG ou WebP.');
  if (arquivo.size > 8 * 1024 * 1024) throw new Error('A imagem deve ter até 8 MB.');
  const bitmap = await createImageBitmap(arquivo);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const escala = Math.min(256 / bitmap.width, 256 / bitmap.height);
    const w = bitmap.width * escala, h = bitmap.height * escala;
    ctx.drawImage(bitmap, (256-w)/2, (256-h)/2, w, h);
    const imagem = canvas.toDataURL('image/webp', 0.8);
    if (!imagem.startsWith('data:image/webp;base64,') || imagem.length > 110000) throw new Error('Não foi possível reduzir a imagem. Escolha outra foto.');
    return imagem;
  } finally { bitmap.close(); }
}
