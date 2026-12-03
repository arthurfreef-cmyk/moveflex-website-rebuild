/* MoveFlex · ícones do topo (carrinho e conta) em todas as páginas da loja.
   O carrinho vive no aparelho do cliente (localStorage "moveflex_cart", gravado ao clicar em "Adicionar ao carrinho").
   Na página da loja o ícone reabre o pop-up do pedido; nas outras páginas leva à loja, que já abre o pop-up. */
(() => {
  'use strict';
  const unidades = () => { try { const c = JSON.parse(localStorage.getItem('moveflex_cart') || 'null'); return c && Array.isArray(c.units) ? c.units.length : 0; } catch (e) { return 0; } };
  function atualizar() {
    const n = unidades(), b = document.getElementById('hdr-badge'), btn = document.getElementById('hdr-cart');
    if (b) { b.textContent = String(n); b.hidden = n < 1; }
    if (btn) btn.setAttribute('aria-label', n ? 'Abrir carrinho, ' + n + (n === 1 ? ' item' : ' itens') : 'Abrir carrinho');
  }
  atualizar();
  window.addEventListener('storage', atualizar);
  window.addEventListener('mf-carrinho', atualizar);
  window.addEventListener('pageshow', atualizar);
  const btn = document.getElementById('hdr-cart');
  if (btn) btn.addEventListener('click', () => { if (typeof window.mfAbrirCarrinho === 'function') window.mfAbrirCarrinho(); else window.location.href = '/?carrinho=1'; });
})();
