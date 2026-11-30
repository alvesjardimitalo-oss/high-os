// Atualiza somente quando a coleta muda; descarta respostas após sair da tela.
export function acompanharMetricas({ ler, desenhar, aoErro, visivel = () => true,
  agendar = (fn) => setInterval(fn, 60000), cancelar = clearInterval }) {
  let ativo = true, ocupado = false, assinatura;
  async function atualizar(forcar = false) {
    if (!ativo || ocupado || (!forcar && !visivel())) return;
    ocupado = true;
    try {
      const atual = await ler();
      if (!ativo) return;
      const nova = JSON.stringify([atual?.lidoEm, atual?.coletor]);
      if (forcar || nova !== assinatura) {
        await desenhar(atual, () => ativo);
        if (ativo) assinatura = nova;
      }
    } catch (erro) {
      if (ativo) aoErro(erro);
    } finally { ocupado = false; }
  }
  const timer = agendar(() => atualizar());
  return { atualizar, parar() { ativo = false; cancelar(timer); } };
}
