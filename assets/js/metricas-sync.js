// Sem consultas periódicas: lê apenas quando solicitado pela tela ou pelo usuário.
export function acompanharMetricas({ ler, desenhar, aoErro }) {
  let ativo = true, ocupado = false, assinatura;
  async function atualizar(forcar = false) {
    if (!ativo || ocupado) return;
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
      assinatura = undefined;
      if (ativo) aoErro(erro);
    } finally { ocupado = false; }
  }
  return { atualizar, parar() { ativo = false; } };
}

