// Ícones vetoriais de interface, sem downloads externos.
const desenhos = {
  'ARMAS': '<path d="M8 25h15l5-8h10v8h17v7H31l-5 15h-8l4-15H8z"/><path d="M38 19h14m-8-4v4M11 25v7M31 32v6h7v-6"/><path d="M52 25v7"/>',
  'MUNIÇÃO': '<path d="M12 48V24l6-12 6 12v24zm20 0V24l6-12 6 12v24z"/><path d="M12 26h12m8 0h12M10 48h16m4 0h16M50 48V32l4-9 4 9v16z"/>',
  'LAVAGEM': '<rect x="11" y="9" width="42" height="46" rx="5"/><circle cx="32" cy="35" r="13"/><path d="M18 16h9m15 0h3M22 35c6-8 13 8 20 0M32 27v16m-5-12c8-5 15 5 5 5s-7 8 5 4"/>',
  'DESMANCHE': '<path d="M8 37v-8l7-4 5-12h23l6 12 7 4v8M16 25h32M8 37h13m22 0h13"/><circle cx="17" cy="38" r="5"/><circle cx="47" cy="38" r="5"/><path d="M26 14v10m12-10v10M11 30h7m28 0h7M27 51l11-11m-13 8 5 5m6-15 5 5"/>',
  'DROGAS': '<path d="M32 54V12c-8 9-9 18 0 26 9-8 8-17 0-26z"/><path d="M32 42C19 42 12 33 10 22c13 3 19 10 22 20zm0 0c13 0 20-9 22-20-13 3-19 10-22 20zM32 46C19 51 13 46 8 39c10-2 18 0 24 7zm0 0c13 5 19 0 24-7-10-2-18 0-24 7z"/>',
  'MECÂNICA ILEGAL': '<path d="M38 12a12 12 0 0 0-15 15L10 40a7 7 0 0 0 10 10l13-13a12 12 0 0 0 15-15l-9 9-8-8zM40 43l10 10M18 11l8 8M12 9l-3 3 8 10 5-5z"/><circle cx="16" cy="45" r="2"/>',
  'HOSPITAL ILEGAL': '<path d="M11 54V17h42v37M20 17V9h24v8M25 54V42h14v12M7 54h50"/><path d="M29 23h6v5h5v6h-5v5h-6v-5h-5v-6h5z"/>',
};
export function iconeSegmento(segmento) {
 return '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (desenhos[segmento] || '<circle cx="32" cy="32" r="20"/>') + '</svg>';
}
