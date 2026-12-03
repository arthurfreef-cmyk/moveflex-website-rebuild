/* MoveFlex · checkout próprio. apiBase aponta para o servidor (/api, no próprio domínio).
   Pagamentos: Pix e cartão pela Dom Pagamentos. A chave abaixo é a PÚBLICA (não é segredo); o token privado fica só no servidor. */
window.MOVEFLEX_CHECKOUT = Object.assign({
  apiBase: '/api',
  publicKey: 'pk_48164670-4d01-4efd-809d-d509edec8b98',
  sdkUrl: 'https://apiv3.dompagamentos.com.br/js/sdk-dompagamentos.min.js'
}, window.MOVEFLEX_CHECKOUT || {});
