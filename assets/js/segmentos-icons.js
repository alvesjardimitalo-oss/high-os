const arquivos = new Map([
  ['ARMAS', 'armas'],
  ['MUNIÇÃO', 'municao'],
  ['LAVAGEM', 'lavagem'],
  ['DESMANCHE', 'desmanche'],
  ['DROGAS', 'drogas'],
  ['MECÂNICA ILEGAL', 'mecanica'],
  ['HOSPITAL ILEGAL', 'hospital'],
]);

export function imagemSegmento(segmento) {
  const arquivo = arquivos.get(segmento) ?? 'outros';
  return `<img src="assets/segmentos/${arquivo}.webp" width="420" height="252" alt="" loading="lazy" decoding="async">`;
}
