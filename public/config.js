/* Preços da oferta brasileira. Configure o checkout com os mesmos valores. */
window.MOVEFLEX_CONFIG = {
  locale: 'pt-BR',
  currency: 'BRL',
  checkoutUrl: '/checkout/',
  checkoutMode: 'custom', // checkout próprio (Dom Pagamentos) em /checkout/
  packages: [
    { id: 'single', quantity: 1, title: '1 unidade', subtitle: 'Apoio para um joelho', price: 189, comparePrice: 189, badge: '' },
    { id: 'pair', quantity: 2, title: 'Kit com 2 unidades', subtitle: 'R$ 139,50 por unidade', price: 279, comparePrice: 378, badge: 'OFERTA EM DUPLA' },
    { id: 'family', quantity: 4, title: 'Kit com 4 unidades', subtitle: 'R$ 92,25 por unidade', price: 369, comparePrice: 756, badge: 'MELHOR OFERTA' }
  ],
  defaultPackage: 'pair'
};
