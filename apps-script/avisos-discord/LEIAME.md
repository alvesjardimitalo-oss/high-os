# Intermediário dos avisos do Discord (Apps Script)

Com o intermediário, a staff publica entregas e recolhimentos **sem ver o endereço das webhooks**. O painel manda o aviso e o login da pessoa para este Apps Script. Ele:

1. confere no Google se o login é válido e é do projeto high-os;
2. confere no Firestore se a pessoa está ativa e pode publicar (CONSULTA e `RH_*` não publicam);
3. limita a 10 avisos a cada 10 minutos por pessoa;
4. bloqueia menções (`@everyone`, `@here`, cargos) e confere o formato do aviso;
5. lê a webhook (só o ADMIN e ele leem) e publica.

É gratuito e roda na sua conta Google, a mesma dona do projeto Firebase high-os.

## Instalar (uma vez, ~10 min)

1. Entre em https://script.google.com com a conta **dona do projeto Firebase high-os** › **Novo projeto**. Dê o nome `HIGH OS · avisos do Discord`.
2. **Mostrar o arquivo de configuração:** ⚙ *Configurações do projeto* › marque **Mostrar arquivo de manifesto "appsscript.json" no editor**.
3. No editor, abra `appsscript.json` e troque todo o conteúdo pelo arquivo `appsscript.json` desta pasta.
4. Abra `Código.gs` e troque todo o conteúdo pelo arquivo `Codigo.gs` desta pasta. Salve (Ctrl+S).
5. **Autorizar:** no topo, escolha a função `testarAcesso` e clique em **Executar**. Aceite as permissões (o Google avisa que o app não foi verificado: *Avançado › Acessar*). No registro deve aparecer `Webhook de entregas configurada: true`.
6. **Implantar:** **Implantar › Nova implantação** › tipo **App da Web**:
   - *Executar como:* **Eu**
   - *Quem pode acessar:* **Qualquer pessoa**

   Clique em **Implantar** e copie o **URL do app da Web** (termina em `/exec`).
7. No High OS: **Configurações › Webhooks dos avisos** › cole o endereço em *Endereço do intermediário*, clique em **Salvar endereço** e depois em **Testar conexão**. Deve aparecer "Intermediário OK".

"Qualquer pessoa" é necessário para o painel conseguir chamar o script. Quem chamar sem um login válido da staff recebe recusa, e o endereço das webhooks nunca sai do script.

## Atualizar o código depois

Cole o `Codigo.gs` novo, salve e vá em **Implantar › Gerenciar implantações** › ✏️ na implantação atual › *Versão:* **Nova versão** › **Implantar**. O endereço `/exec` continua o mesmo.

## Trocar as webhooks

Como a staff já teve acesso aos endereços antigos, gere webhooks novas no Discord (*Configurações do canal › Integrações › Webhooks*: exclua a antiga e crie outra) e cole em **Configurações › Webhooks dos avisos** no High OS. O intermediário passa a usar as novas na hora.
