/* CureKnee · checkout responsivo com pagamento Pix via API do servidor. */
(() => {
  'use strict';
  const CFG = window.CUREKNEE_CONFIG;
  if (!CFG || !Array.isArray(CFG.packages) || !CFG.packages.length) {
    console.error('[CureKnee checkout] Configuração de pacotes ausente ou inválida.');
    const vazio = document.querySelector('#ck-vazio');
    if (vazio) { vazio.hidden = false; vazio.querySelector('h1').textContent = 'Não foi possível carregar os produtos'; }
    return;
  }
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const TAMANHOS = [['P', '45 a 65 kg'], ['M', '65 a 85 kg'], ['G', '85 a 105 kg'], ['GG', '105 a 125 kg']];
  const LADOS = { Left: 'Esquerdo', Right: 'Direito' };
  const CHAVE_CARRINHO = 'cureknee_cart', CHAVE_CHECKOUT = 'cureknee_ck_cart', CHAVE_FORM = 'cureknee_ck_form', VALIDADE_CARRINHO = 3 * 3600 * 1000;   // CARRINHO = o da loja; CHECKOUT = a cópia que o checkout guarda quando a pessoa vai pagar
  const brl = (c) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(c / 100);
  const dig = (s) => String(s || '').replace(/\D/g, '');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pacotes = CFG.packages.map((p) => ({ id: p.id, qtd: p.quantity, titulo: p.title, sub: p.subtitle, preco: Math.round(p.price * 100), comparar: Math.round(p.comparePrice * 100), badge: p.badge }));
  const E = { pkg: null, units: [], downsell: false, exitShown: false, metodo: 'pix', frete: null, cupom: null, taxas: { mdr: 0, taxas: {}, maxParcelas: 1, parcelaMinima: 500, semJurosAte: 1 }, enviando: false, idem: null, poll: [], tick: [], gw: null, opcoes: [], opcoesBase: null, pedindoBase: null, ip: null, tokPend: null };

  // Chamadas de API passam pelo servidor; credenciais de pagamento nunca ficam no navegador.
  async function api(metodo, caminho, corpo, ms) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 20000);
    try {
      const r = await fetch('/api' + caminho, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined, signal: ctl.signal });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(d.mensagem || 'HTTP ' + r.status); e.http = r.status; throw e; }
      return d;
    } catch (e) { if (e.name === 'AbortError') throw new Error('tempo esgotado'); throw e; } finally { clearTimeout(t); }
  }

  // ---------- carrinho ----------
  const pacoteAtual = () => pacotes.find((p) => p.id === E.pkg);
  const precoProduto = () => E.downsell && E.pkg === 'single' ? 2490 : pacoteAtual().preco;
  function ladosPadrao(qtd, primeiro) {
    if (qtd === 1) return [primeiro || 'Left'];
    const a = []; for (let i = 0; i < qtd; i++) a.push(i < qtd / 2 ? 'Left' : 'Right'); return a;
  }
  function lerCarrinho() {
    try {
      // A seleção recém-feita na loja sempre vence uma cópia antiga do checkout.
      let c = JSON.parse(localStorage.getItem(CHAVE_CARRINHO) || 'null');
      if (!c) {
        c = JSON.parse(localStorage.getItem(CHAVE_CHECKOUT) || 'null');
        if (c && !(Date.now() - (c.t || 0) < VALIDADE_CARRINHO)) {
          localStorage.removeItem(CHAVE_CHECKOUT);
          c = null;
        }
      }
      const p = c && pacotes.find((x) => x.id === c.pkg);
      if (p && Array.isArray(c.units) && c.units.length === p.qtd && c.units.every((u) => TAMANHOS.some((t) => t[0] === u.tamanho) && LADOS[u.lado])) {
        E.pkg = p.id; E.units = c.units.map((u) => ({ tamanho: u.tamanho, lado: u.lado })); E.downsell = c.downsell === true && p.id === 'single';
        try { localStorage.setItem(CHAVE_CHECKOUT, JSON.stringify({ pkg: E.pkg, units: E.units, downsell: E.downsell, t: c.t || Date.now() })); localStorage.removeItem(CHAVE_CARRINHO); } catch (e) { /* ok */ }   // o carrinho passa a viver só no checkout
        return true;
      }
    } catch (e) { /* sem carrinho */ }
    return false;
  }
  function salvarCarrinho() { try { localStorage.setItem(CHAVE_CHECKOUT, JSON.stringify({ pkg: E.pkg, units: E.units, downsell: E.downsell, t: Date.now() })); } catch (e) { /* ok */ } }
  function marcarEtapa(n) {
    $$('#ck-passos li').forEach((li, i) => { li.classList.toggle('atual', i + 1 === n); li.classList.toggle('feito', i + 1 < n); const sp = li.querySelector('span'); if (sp) sp.textContent = i + 1 < n ? '✓' : String(i + 1); });
  }
  function irParaEtapa(n) {
    $('#ck-conteudo').hidden = n !== 1;
    $('#ck-final').hidden = true;
    marcarEtapa(n);
    window.scrollTo(0, 0);
  }
  function desenharResumo() {
    const p = pacoteAtual();
    $('#rs-pacote').textContent = p.titulo;
    const precoKit = brl(precoProduto());
    const precoEl = $('#rs-preco');
    precoEl.textContent = precoKit;
    precoEl.setAttribute('aria-label', 'Preço do kit: ' + precoKit);
    precoEl.hidden = false;
    precoEl.style.display = 'block';
    $('#rs-sub').textContent = precoKit;
    $('#rs-itens').innerHTML = E.units.map((u) => `<li>1× Tam. ${esc(u.tamanho)} · ${LADOS[u.lado]}</li>`).join('');
  }

  // ---------- totais ----------
  const descontoCupom = () => (E.cupom ? Math.min(E.cupom.desconto, pacoteAtual().preco - 100) : 0);
  const baseSemJuros = () => precoProduto() - descontoCupom() + (E.frete ? E.frete.preco : 0);
  // ---------- rastreamento (Pixel + API de Conversões, em /tracking.js). Nunca pode atrapalhar a compra. ----------
  const skuUnidade = (u) => 'MF-' + u.tamanho + '-' + (u.lado === 'Left' ? 'E' : 'D');   // mesmo SKU do servidor (catalogo.php) e da landing
  function pedidoRastreio(centavos) { const m = {}; E.units.forEach((u) => { const k = skuUnidade(u); m[k] = (m[k] || 0) + 1; }); return { value: Math.round(centavos) / 100, currency: 'BRL', items: Object.keys(m).map((id) => ({ id, quantity: m[id] })) }; }
  function rastrear(fn) { try { if (window.CureKneePixel) fn(window.CureKneePixel); } catch (e) { /* ok */ } }
  function plano(n, base) {
    const T = E.taxas;
    if (n <= T.semJurosAte || !T.taxas[n]) return { n, parcela: Math.ceil(base / n), total: base, juros: 0 };
    const total = Math.ceil(base * (1 - T.mdr / 100) / (1 - T.taxas[n] / 100)), parcela = Math.ceil(total / n);
    return { n, parcela, total: parcela * n, juros: parcela * n - base };
  }
  const parcelaEscolhida = () => (E.metodo === 'cartao' && $('#f-parcelas').value ? +$('#f-parcelas').value : 1);
  function totais() { const base = baseSemJuros(); const juros = E.metodo === 'cartao' ? plano(parcelaEscolhida(), base).juros : 0; return { sub: precoProduto(), desc: descontoCupom(), frete: E.frete ? E.frete.preco : null, juros, total: base + juros }; }
  function desenharParcelas() { /* Somente Pix está disponível; não há campos de cartão. */ }
  function notaJuros() { /* Pix não possui parcelamento. */ }
  async function carregarParcelas() { /* Parcelamento indisponível no checkout atual. */ }
  function recalcular() {
    carregarParcelas();
    desenharParcelas();
    const t = totais();
    $('#rs-sub').textContent = brl(t.sub);
    $('#rs-desc-l').hidden = !t.desc; $('#rs-desc').textContent = '− ' + brl(t.desc);
    $('#rs-frete').innerHTML = t.frete == null ? 'Calculado após o CEP' : t.frete === 0 ? '<span class="ck-verde">Grátis</span>' : brl(t.frete);
    $('#rs-juros-l').hidden = !t.juros; $('#rs-juros').textContent = brl(t.juros);
    $('#rs-total').textContent = brl(t.total);
    $('#rs-parc').textContent = E.metodo === 'cartao' && parcelaEscolhida() > 1 ? parcelaEscolhida() + '× de ' + brl(plano(parcelaEscolhida(), baseSemJuros()).parcela) : '';
    $('#ck-pagar-txt').textContent = E.frete ? 'GERAR PIX · ' + brl(t.total) : 'GERAR PIX';
    // O botão permanece clicável para orientar a validação; enviar() ainda exige todos os dados e o frete.
    const pronto = !E.enviando;
    $('#ck-pagar').disabled = !pronto;
    $('#ck-pagar').setAttribute('aria-disabled', String(!pronto));
  }

  // ---------- cupom ----------
  function mostrarCupom() { const m = $('#ck-cupom-msg'); if (E.cupom) { m.className = 'ck-nota ok'; m.textContent = E.cupom.mensagem + ' · cupom ' + E.cupom.codigo; } else { m.className = 'ck-nota'; m.textContent = ''; } }
  async function aplicarCupom() {
    const cod = $('#f-cupom').value.trim(); if (!cod) return;
    const b = $('#ck-cupom-ok'); b.disabled = true;
    try { const r = await api('POST', '/cupom', { codigo: cod, pacote: E.pkg }); if (r.ok) { E.cupom = r; mostrarCupom(); } else { E.cupom = null; const m = $('#ck-cupom-msg'); m.className = 'ck-nota no'; m.textContent = r.mensagem || 'Cupom inválido.'; } }
    catch (e) { const m = $('#ck-cupom-msg'); m.className = 'ck-nota no'; m.textContent = 'Não foi possível validar o cupom agora.'; }
    b.disabled = false; recalcular();
  }

  // ---------- máscaras e validações ----------
  const maskCpf = (v) => dig(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  const maskTel = (v) => {
    v = dig(v);
    // Preenchimento automático costuma incluir o código do Brasil; remova-o sem cortar o final do celular.
    if ((v.length === 12 || v.length === 13) && v.startsWith('55')) v = v.slice(2);
    v = v.slice(0, 11);
    if (v.length <= 2) return v ? '(' + v : '';
    if (v.length <= 6) return '(' + v.slice(0, 2) + ') ' + v.slice(2);
    if (v.length <= 10) return '(' + v.slice(0, 2) + ') ' + v.slice(2, 6) + '-' + v.slice(6);
    return '(' + v.slice(0, 2) + ') ' + v.slice(2, 7) + '-' + v.slice(7);
  };
  const maskCep = (v) => { v = dig(v).slice(0, 8); return v.length > 5 ? v.slice(0, 5) + '-' + v.slice(5) : v; };
  const maskVal = (v) => { v = dig(v).slice(0, 4); return v.length > 2 ? v.slice(0, 2) + '/' + v.slice(2) : v; };
  const maskCartao = (v) => dig(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
  function cpfValido(c) { c = dig(c); if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false; for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (((s * 10) % 11) % 10 !== +c[t]) return false; } return true; }
  // logos pequenos (SVG próprio, simplificados) das bandeiras aceitas
  const LOGOS = {
    pix: '<img src="/assets/pagamento/pix.svg" alt="Pix" width="780" height="500" loading="lazy" decoding="async">',
    visa: '<img src="/assets/pagamento/visa.svg" alt="Visa" width="780" height="500" loading="lazy" decoding="async">',
    mastercard: '<img src="/assets/pagamento/mastercard.svg" alt="Mastercard" width="780" height="500" loading="lazy" decoding="async">',
    elo: '<img src="/assets/pagamento/elo.svg" alt="Elo" width="780" height="500" loading="lazy" decoding="async">',
    amex: '<img src="/assets/pagamento/amex.svg" alt="American Express" width="780" height="500" loading="lazy" decoding="async">',
    diners: '<img src="/assets/pagamento/diners.svg" alt="Diners Club" width="780" height="500" loading="lazy" decoding="async">',
    hipercard: '<svg viewBox="0 0 48 32" role="img" aria-label="Hipercard"><rect width="48" height="32" rx="5" fill="#b3131b"/><text x="24" y="19.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="7.6" fill="#fff">Hipercard</text></svg>'
  };
  const MARCAS = [
    ['elo', /^(4011(78|79)|43(1274|8935)|45(1416|7393|763[12])|50(4175|6699|67[0-7]\d|9\d{3})|627780|63(6297|6368|6369)|65(003[1-3]|003[5-9]|004\d|005[0-1]|0[5-9]\d{2}|1[0-9]\d{2}|2[0-9]\d{2}|50[0-9]{2}|5[1-5]\d{2}))/, 'Elo'],
    ['hipercard', /^(606282|3841)/, 'Hipercard'],
    ['amex', /^3[47]/, 'American Express'],
    ['diners', /^(30[0-5]|36|38|39)/, 'Diners Club'],
    ['visa', /^4/, 'Visa'],
    ['mastercard', /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/, 'Mastercard']
  ];
  const marcaDe = (n) => { n = dig(n); for (const m of MARCAS) if (m[1].test(n)) return m; return null; };
  function desenharAceitamos() { const el = $('#ck-aceitamos'); if (el) el.innerHTML = `<span class="ck-bd">${LOGOS.pix}</span>`; }
  function desenharBandeiras() {
    $('#ck-bandeiras').innerHTML = ['visa', 'mastercard', 'elo', 'amex', 'diners'].map((k) => `<span class="ck-bd" data-b="${k}">${LOGOS[k]}</span>`).join('');
  }
  function mostrarMarca() {
    const m = marcaDe($('#f-cartao').value), el = $('#ck-marca');
    el.className = 'ck-marca' + (m ? ' on' : ''); el.innerHTML = m ? LOGOS[m[0]] : ''; el.title = m ? m[2] : '';
    $$('#ck-bandeiras .ck-bd').forEach((i) => { i.classList.toggle('on', !!m && i.dataset.b === m[0]); i.classList.toggle('off', !!m && i.dataset.b !== m[0]); });
    E.marca = m ? m[0] : '';
  }
  function luhn(n) { n = dig(n); let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return n.length >= 13 && s % 10 === 0; }
  const REGRAS = {
    // A API aceita nomes sem sobrenome; a tela não pode ser mais restritiva que a cobrança.
    'f-nome': (v) => (v.trim().length < 3 ? 'Digite seu nome (mínimo: 3 caracteres).' : ''),
    'f-email': (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Confira o e-mail.'),
    'f-celular': (v) => (/^[1-9][1-9]9\d{8}$/.test(dig(v)) ? '' : 'Use DDD + 9 dígitos.'),
    'f-cpf': (v) => (dig(v).length < 11 ? 'Digite os 11 números do seu CPF.' : cpfValido(v) ? '' : 'Este CPF não é válido. Confira os números.'),
    'f-cep': (v) => (dig(v).length === 8 ? '' : 'CEP inválido.'),
    'f-rua': (v) => (v.trim() ? '' : 'Informe a rua.'), 'f-numero': (v) => (v.trim() ? '' : 'Informe o número. Sem número? Digite S/N.'),
    'f-bairro': (v) => (v.trim() ? '' : 'Informe o bairro.'), 'f-cidade': (v) => (v.trim() ? '' : 'Informe a cidade.'), 'f-uf': (v) => (/^[A-Za-z]{2}$/.test(v.trim()) ? '' : 'UF inválida.'),
    'f-cartao': (v) => (luhn(v) ? '' : 'Número de cartão inválido.'),
    'f-titular': (v) => (v.trim().length < 3 ? 'Nome como está no cartão.' : ''),
    'f-validade': (v) => { const m = +v.slice(0, 2), a = 2000 + +v.slice(3, 5); if (!/^\d{2}\/\d{2}$/.test(v) || m < 1 || m > 12) return 'Validade inválida.'; const fim = new Date(a, m, 1); return fim < new Date() ? 'Cartão vencido.' : ''; },
    'f-cvv': (v) => (/^\d{3,4}$/.test(v) ? '' : 'CVV inválido.'),
    'f-cpf-titular': (v) => (cpfValido(v) ? '' : 'CPF do titular inválido.')
  };
  const idsCartao = () => ['f-cartao', 'f-titular', 'f-validade', 'f-cvv'].concat($('#f-mesmo-cpf').checked ? [] : ['f-cpf-titular']);
  const idsBase = ['f-nome', 'f-email', 'f-celular', 'f-cpf', 'f-cep', 'f-rua', 'f-numero', 'f-bairro', 'f-cidade', 'f-uf'];
  function erro(id, msg) { const el = $('#' + id), e = $('#e-' + id); if (!el || !e) return; e.textContent = msg || ''; el.classList.toggle('inv', !!msg); el.setAttribute('aria-invalid', msg ? 'true' : 'false'); el.classList.toggle('ok', !msg && !!el.value.trim() && !!REGRAS[id] && !REGRAS[id](el.value)); secoes(); }
  const SECOES = { 's-dados': ['f-nome', 'f-email', 'f-celular', 'f-cpf'], 's-endereco': ['f-cep', 'f-rua', 'f-numero', 'f-bairro', 'f-cidade', 'f-uf'] };
  function secoes() { Object.keys(SECOES).forEach((k) => { const el = document.getElementById(k); if (el) el.classList.toggle('feito', SECOES[k].every((i) => $('#' + i).value.trim() && REGRAS[i] && !REGRAS[i]($('#' + i).value))); }); }
  function valida(id, mostrar) { const el = $('#' + id); const m = REGRAS[id] ? REGRAS[id](el.value) : ''; if (mostrar) erro(id, m); return !m; }
  function validaTudo() {
    if (E.metodo !== 'pix') { erroGeral('Selecione Pix para continuar.'); const g = $('.ck-metodos'); g.scrollIntoView({ behavior: 'smooth', block: 'center' }); const r = g.querySelector('input'); if (r) r.focus({ preventScroll: true }); return false; }
    const ids = idsBase; let primeiro = null;
    ids.forEach((id) => { if (!valida(id, true) && !primeiro) primeiro = id; });
    if (!primeiro && !E.frete) { erroGeral('Informe o CEP para calcular a entrega.'); primeiro = 'f-cep'; }
    if (primeiro) window.__lovableEvents?.track?.('project.checkout_bloqueado', { campo: primeiro });
    if (primeiro) { $('#' + primeiro).scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#' + primeiro).focus({ preventScroll: true }); return false; }
    return true;
  }

  // ---------- CEP e frete ----------
  // Endereço pelo CEP: o que o CEP preenche fica TRAVADO (somente leitura); o que ele não traz fica livre para digitar.
  // Bairro: no máximo 40 caracteres; se o CEP trouxer um bairro maior, o excedente é cortado.
  const CAMPOS_CEP = ['f-rua', 'f-bairro', 'f-cidade', 'f-uf'];
  const WRAPPERS_CEP = { 'f-rua': '.ea-rua', 'f-bairro': '.ea-bairro', 'f-cidade': '.ea-cidade', 'f-uf': '.ea-uf', 'f-numero': '.ea-num', 'f-compl': '.ea-comp' };
  function exibirCampoEndereco(id, exibir) {
    const seletor = WRAPPERS_CEP[id];
    const campo = seletor ? document.querySelector(seletor) : null;
    if (campo) campo.hidden = !exibir;
  }
  function exibirEnderecoManual() {
    CAMPOS_CEP.forEach((id) => exibirCampoEndereco(id, true));
    exibirCampoEndereco('f-numero', true);
    exibirCampoEndereco('f-compl', true);
  }
  function travar(id, valor) {
    const el = $('#' + id);
    if (valor) { el.value = valor; el.readOnly = true; el.classList.add('trav'); el.setAttribute('aria-readonly', 'true'); el.title = 'Preenchido automaticamente pelo CEP'; erro(id, ''); }
    else destravar(id, true);
  }
  function destravar(id, limpar) {
    const el = $('#' + id); if (!el) return;
    if (limpar && el.classList.contains('trav')) el.value = '';     // só apaga o que veio do CEP anterior; o que a pessoa digitou fica
    el.readOnly = false; el.classList.remove('trav'); el.removeAttribute('aria-readonly'); el.removeAttribute('title');
  }
  let cepRequestId = 0, cepController = null;
  async function buscarCep() {
    const cep = dig($('#f-cep').value);
    if (cep.length !== 8 || E.cepAtual === cep && E.cepConsultado === cep) return;
    if (cepController) cepController.abort();
    const requestId = ++cepRequestId;
    if (E.cepAtual && E.cepAtual !== cep) {
      CAMPOS_CEP.forEach((id) => { destravar(id, false); $('#' + id).value = ''; });
      E.cepConsultado = null;
    }
    E.cepAtual = cep;
    cotarFrete(); // calcula em paralelo à busca do endereço
    const st = $('#st-cep');
    st.className = 'ck-status';
    st.textContent = 'Consultando CEP…';
    const controller = new AbortController();
    cepController = controller;
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      let endereco = null;
      // ViaCEP como fonte principal; BrasilAPI também cobre CEPs que o ViaCEP não localiza.
      try {
        const response = await fetch('https://viacep.com.br/ws/' + cep + '/json/', {
          method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal
        });
        if (!response.ok) throw new Error('Falha ao consultar ViaCEP');
        const data = await response.json();
        if (data.erro) throw new Error('CEP não localizado no ViaCEP');
        endereco = {
          rua: data.logradouro || '', bairro: data.bairro || '',
          cidade: data.localidade || '', uf: data.uf || ''
        };
      } catch (primaryError) {
        if (controller.signal.aborted) throw primaryError;
        const response = await fetch('https://brasilapi.com.br/api/cep/v1/' + cep, {
          method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal
        });
        if (response.ok) {
          const data = await response.json();
          endereco = {
            rua: data.street || '', bairro: data.neighborhood || '',
            cidade: data.city || '', uf: data.state || ''
          };
        }
      }
      if (requestId !== cepRequestId || E.cepAtual !== cep || dig($('#f-cep').value) !== cep) return;
      if (!endereco || !(endereco.cidade && endereco.uf)) {
        CAMPOS_CEP.forEach((id) => destravar(id, true));
        // Mesmo sem retorno dos correios, todos os campos exigidos precisam ficar visíveis.
        exibirEnderecoManual();
        E.cepConsultado = cep;
        st.className = 'ck-status';
        st.textContent = 'Não localizamos este CEP. Confira ou preencha o endereço manualmente.';
        cotarFrete();
        return;
      }
      travar('f-rua', endereco.rua);
      travar('f-bairro', (endereco.bairro || '').slice(0, 40).trim());
      travar('f-cidade', endereco.cidade);
      travar('f-uf', endereco.uf.toUpperCase());
      E.cepConsultado = cep;
      const faltou = CAMPOS_CEP.filter((id) => !$('#' + id).value);
      CAMPOS_CEP.forEach((id) => exibirCampoEndereco(id, true));
      exibirCampoEndereco('f-numero', true);
      exibirCampoEndereco('f-compl', true);
      st.className = 'ck-status ok';
      st.textContent = faltou.length ? 'CEP encontrado. Complete os campos restantes.' : 'Endereço preenchido automaticamente. Informe o número.';
      CAMPOS_CEP.forEach((id) => { if ($('#' + id).value) erro(id, ''); });
      salvarForm();
      (faltou.length ? $('#' + faltou[0]) : $('#f-numero')).focus({ preventScroll: true });
    } catch (error) {
      if (requestId === cepRequestId && E.cepAtual === cep) {
        st.className = 'ck-status';
        st.textContent = controller.signal.aborted
          ? 'A consulta demorou demais. Tente novamente ou preencha o endereço manualmente.'
          : 'Não foi possível consultar o CEP. Preencha o endereço manualmente.';
        E.cepConsultado = null;
        exibirEnderecoManual();
      }
    } finally {
      clearTimeout(timeout);
      if (requestId === cepRequestId) cepController = null;
    }
  }
  function selecionarFrete(tipo) {
    const valor = E.valorExpresso;
    E.frete = tipo === 'gratis'
      ? { id: 'gratis', nome: 'Frete grátis', preco: 0 }
      : { id: 'expresso', nome: 'Frete expresso', preco: valor };
    const box = $('#ck-frete');
    box.querySelectorAll('input[name="opcao-frete"]').forEach((input) => {
      input.checked = input.value === tipo;
      input.closest('.ck-frete-opcao')?.classList.toggle('selecionada', input.checked);
    });
    recalcular();
  }
  async function cotarFrete() {
    const cep = dig($('#f-cep').value);
    if (cep.length !== 8) { E.frete = null; recalcular(); return; }
    const box = $('#ck-frete');
    box.innerHTML = '<p class="ck-dica">Calculando o frete…</p>';
    let valor;
    try {
      const r = await api('POST', '/frete', { cep }, 15000);
      const ex = (r.opcoes || []).find((o) => o.id === 'expresso');
      valor = ex ? ex.preco : null;
    } catch (_) { valor = null; }
    if (dig($('#f-cep').value) !== cep) return;
    if (!valor) { box.innerHTML = '<p class="ck-dica">Não foi possível calcular o frete. Confira o CEP e tente de novo.</p>'; E.frete = null; recalcular(); return; }
    E.valorExpresso = valor;
    box.innerHTML = `
      <label class="ck-frete-opcao selecionada">
        <input type="radio" name="opcao-frete" value="expresso" checked>
        <span><b>SEDEX · Frete expresso</b><small>Prazo estimado: 1 a 2 dias úteis · Com rastreamento</small></span>
        <strong>${brl(valor)}</strong>
      </label>
      <label class="ck-frete-opcao">
        <input type="radio" name="opcao-frete" value="gratis">
        <span><b>Frete grátis</b><small>Prazo estimado: 3 a 7 dias úteis · Sem custo adicional</small></span>
        <strong class="ck-verde">Grátis</strong>
      </label>`;
    box.querySelectorAll('input[name="opcao-frete"]').forEach((input) => {
      input.addEventListener('change', () => selecionarFrete(input.value));
    });
    selecionarFrete('expresso');
  }

  // ---------- pagamento ----------
  function escolherMetodo(m) {
    E.metodo = 'pix'; $('#ck-pix-info').hidden = false; erroGeral(''); recalcular();
  }
  // Tokenização e SDKs de pagamento removidos.
  const cookie = (n) => { const m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
  function atribuicao() {   // última origem (utm_*) + primeira origem (p_utm_*), válidas por 30 dias
    const ler = (k) => { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return o && o.d && Date.now() - (o.t || 0) < 2592e6 ? o : null; } catch (e) { return null; } };
    const u = ler('mf_atr'), p = ler('mf_atr1'), r = Object.assign({}, u ? u.d : {});
    if (p) { ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach((k) => { if (p.d[k]) r['p_' + k] = p.d[k]; }); if (p.lp) r.p_lp = p.lp; }
    if (u && u.lp) r.lp = u.lp;
    return r;
  }
  // ---------- cliente que se forma enquanto digita (e-mail primeiro; depois nome, celular, CPF, endereço) ----------
  let capSig = '', capTimer = null;
  function capturar() { return;

    clearTimeout(capTimer);
    capTimer = setTimeout(() => {
      try {
        if (E.enviando || !E.pkg) return;
        const email = $('#f-email').value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return;
        const v = (id) => $('#' + id).value.trim(), corpo = { email, carrinho: { pacote: E.pkg, unidades: E.units.map((u) => ({ tamanho: u.tamanho, lado: u.lado })) }, atribuicao: atribuicao() };
        if (REGRAS['f-nome'](v('f-nome')) === '') corpo.nome = v('f-nome'); if (REGRAS['f-celular'](v('f-celular')) === '') corpo.celular = dig(v('f-celular')); if (REGRAS['f-cpf'](v('f-cpf')) === '') corpo.cpf = dig(v('f-cpf'));
        if (dig(v('f-cep')).length === 8) corpo.endereco = { cep: dig(v('f-cep')), rua: v('f-rua'), numero: v('f-numero'), complemento: v('f-compl'), bairro: v('f-bairro'), cidade: v('f-cidade'), uf: v('f-uf') };
        const sig = JSON.stringify(corpo); if (sig === capSig) return; capSig = sig;
        api('POST', '/cliente', corpo, 8000).catch(() => { capSig = ''; });
      } catch (e) { /* o cadastro nunca atrapalha a compra */ }
    }, 900);
  }
  function montarPedido() {
    const t = totais();
    return {
      cliente: { nome: $('#f-nome').value.trim(), email: $('#f-email').value.trim().toLowerCase(), celular: dig($('#f-celular').value), cpf: dig($('#f-cpf').value) },
      entrega: { cep: dig($('#f-cep').value), rua: $('#f-rua').value.trim(), numero: $('#f-numero').value.trim(), complemento: $('#f-compl').value.trim(), bairro: $('#f-bairro').value.trim(), cidade: $('#f-cidade').value.trim(), uf: $('#f-uf').value.trim().toUpperCase() },
      frete: { id: E.frete.id }, pacote: E.pkg, unidades: E.units.map((u) => ({ tamanho: u.tamanho, lado: u.lado })),
      cupom: E.cupom ? E.cupom.codigo : null, downsell: E.downsell, metodo: E.metodo, parcelas: parcelaEscolhida(), idem: E.idem, total: t.total,
      ip: E.ip || undefined, atribuicao: atribuicao(), ids: { fbp: cookie('_fbp'), fbc: cookie('_fbc'), ga: cookie('_ga') }, pagina: location.href.split('?')[0]
    };
  }
  function abrirDownsell() {
    const modal = $('#ck-exit');
    if (!modal || !modal.hidden || E.exitShown || E.enviando || $('#ck-conteudo').hidden) return;
    E.exitShown = true;
    modal.hidden = false;
    document.body.classList.add('ck-exit-aberto');
    $('#ck-exit-fechar').focus();
  }
  function fecharDownsell() {
    const modal = $('#ck-exit');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('ck-exit-aberto');
  }
  function aceitarDownsell() {
    const single = pacotes.find((p) => p.id === 'single');
    if (!single) return fecharDownsell();
    E.pkg = 'single';
    E.units = [E.units[0] || ladosPadrao(1)[0]].map((u) => typeof u === 'string' ? { tamanho: 'M', lado: u } : u);
    E.downsell = true;
    E.cupom = null;
    const campoCupom = $('#f-cupom');
    if (campoCupom) campoCupom.value = '';
    salvarCarrinho();
    desenharResumo();
    recalcular();
    fecharDownsell();
    const aviso = document.createElement('p');
    aviso.className = 'ck-downsell-aviso';
    aviso.textContent = 'Desconto especial aplicado: 1 unidade por R$ 24,90.';
    const resumo = $('#s-resumo');
    resumo.querySelector('.ck-downsell-aviso')?.remove();
    resumo.appendChild(aviso);
    resumo.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function ligarDownsell() {
    const fechar = () => fecharDownsell();
    $('#ck-exit-fechar').addEventListener('click', fechar);
    $('#ck-exit-recusar').addEventListener('click', fechar);
    $('#ck-exit').querySelector('[data-exit-close]').addEventListener('click', fechar);
    $('#ck-exit-aceitar').addEventListener('click', aceitarDownsell);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#ck-exit').hidden) fechar(); });
    document.addEventListener('mouseout', (e) => {
      if (e.clientY <= 0 && e.relatedTarget == null && !E.exitShown) abrirDownsell();
    });
    // Em celulares, a primeira ação de voltar oferece a condição especial.
    try {
      history.pushState({ ckExitGuard: true }, '', location.href);
      window.addEventListener('popstate', () => {
        if (!E.exitShown) {
          abrirDownsell();
          history.pushState({ ckExitGuard: true }, '', location.href);
        }
      });
    } catch (_) { /* navegação continua normalmente se o histórico não estiver disponível */ }
  }
  function erroGeral(msg) { if (msg) window.__lovableEvents?.track?.('project.checkout_erro', { mensagem: String(msg).slice(0, 80) }); const el = $('#ck-erro-geral'); el.textContent = msg || ''; el.hidden = !msg; if (msg) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function carregando(on) { const b = $('#ck-pagar'); b.disabled = on; b.querySelector('.ck-giro').hidden = !on; $('#ck-pagar-txt').textContent = on ? 'Gerando Pix...' : $('#ck-pagar-txt').textContent; if (!on) recalcular(); }
  async function enviar(ev) {
    ev.preventDefault();
    if (E.enviando) return;
    if (!validaTudo()) return;
    E.enviando = true; carregando(true);
    if (!E.idem) {   // tentativa nova de pagamento (o clique repetido da mesma tentativa não conta de novo)
      E.idem = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      rastrear((P) => P.addPaymentInfo(pedidoRastreio(baseSemJuros()), { email: $('#f-email').value.trim().toLowerCase(), celular: dig($('#f-celular').value), nome: $('#f-nome').value.trim(), cep: dig($('#f-cep').value), cidade: $('#f-cidade').value.trim(), uf: $('#f-uf').value.trim() }));
    }
    const corpo = montarPedido();
    try {
      
      const r = await api('POST', '/pedidos', corpo, 45000);
      E.enviando = false; carregando(false); E.idem = null;
      E.pedido = r;
      if (r.aprovado === false || r.status === 'recusado') return erroGeral(r.motivo || 'O pagamento não foi aprovado. Tente outro cartão ou pague com Pix.');
      if (r.tresDS) return telaTresDS(r);
      if (r.pix) return telaPix(r);
      if (r.status === 'pago' || r.aprovado) return telaConfirmado(r);
      telaProcessando(r);
    } catch (e) {
      E.enviando = false; carregando(false);
      if (e.http && e.http < 500 && e.http !== 408) E.idem = null;
      if (e.http === 409) { erroGeral('Os valores foram atualizados. Confira o total e tente de novo.'); recalcular(); return; }
      erroGeral(e.message && !/tempo esgotado|Failed to fetch|NetworkError|HTTP/.test(e.message)
        ? e.message
        : 'Não foi possível confirmar a solicitação. Aguarde alguns instantes e confira se o pedido foi criado antes de tentar novamente. Se precisar, fale com nosso atendimento.');
    }
  }

  // ---------- telas finais ----------
  function final(htmlTxt, tipo) { $('#ck-conteudo').hidden = true; const f = $('#ck-final'); f.hidden = false; f.className = tipo === 'conf' ? 'ck-conf' : 'ck-card ck-finalbox'; f.innerHTML = htmlTxt; marcarEtapa(tipo === 'conf' ? 2 : 1); window.scrollTo({ top: 0, behavior: 'smooth' }); f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
  function limpar() { E.poll.concat(E.tick).forEach(clearInterval); E.poll = []; E.tick = []; }
  function acompanhar(r, aoDecidir) {
    let n = 0, consultando = false;
    E.poll.forEach(clearInterval); E.poll = [];
    E.poll.push(setInterval(async () => {
      if (consultando) return;
      consultando = true;
      n++;
      try {
        const s = await api('GET', `/pedidos/${encodeURIComponent(r.pedido)}/status?k=${encodeURIComponent(r.chave)}`, null, 12000);
        if (s.status === 'pago') { limpar(); telaConfirmado(r); return; }
        if (['recusado', 'expirado', 'cancelado', 'falhou'].includes(s.status)) { limpar(); aoDecidir(s); return; }
      } catch (_) {
        // Falha momentânea de consulta não interrompe a tela nem a próxima tentativa.
      } finally { consultando = false; }
      // Mantém a verificação durante a validade usual do Pix (30 min), sem sobrepor requisições.
      if (n >= 600) { limpar(); const aviso = $('#pix-status'); if (aviso) aviso.textContent = 'Não conseguimos atualizar o status agora. Se já pagou, aguarde a confirmação por e-mail.'; }
    }, 3000));
  }
  function voltarAoForm(msg) { limpar(); irParaEtapa(1); if (msg) erroGeral(msg); }
  // ---------- explicativo: como pagar com Pix (escolha do banco + telas ilustradas em HTML/CSS) ----------
  // [id, nome, cor do app, cor do texto sobre a cor, cor de destaque legível, logo, passo 3 (como o app chama), caminho]
  const BANCOS = [
    ['nubank', 'Nubank', '#820ad1', '#fff', '#820ad1', 'nubank.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['itau', 'Itaú', '#ec7000', '#fff', '#c25a00', 'itau.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['bradesco', 'Bradesco', '#cc092f', '#fff', '#cc092f', 'bradesco.png', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['bb', 'Banco do Brasil', '#fae128', '#0a2d6e', '#0a2d6e', 'bb.svg', 'Copia e Cola', 'Pix › Pagar com Pix › Copia e Cola'],
    ['caixa', 'Caixa', '#005ca9', '#fff', '#005ca9', 'caixa.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['santander', 'Santander', '#ec0000', '#fff', '#ec0000', 'santander.svg?v=2', 'Pix Copia e Cola', 'Pix › Pagar e transferir › Pix Copia e Cola'],
    ['inter', 'Inter', '#ff7a00', '#fff', '#c25a00', 'inter.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['c6', 'C6 Bank', '#1f1f1f', '#fff', '#1f1f1f', 'c6.svg', 'Pix Copia e Cola', 'Pix › Pix Copia e Cola'],
    ['picpay', 'PicPay', '#21c25e', '#fff', '#13873f', 'picpay.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['pagbank', 'PagBank', '#13a538', '#fff', '#13a538', 'pagbank.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['sicredi', 'Sicredi', '#3fa535', '#fff', '#2f8a27', 'sicredi.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['sicoob', 'Sicoob', '#003641', '#fff', '#003641', 'sicoob.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['banrisul', 'Banrisul', '#0057a3', '#fff', '#0057a3', 'banrisul.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['btg', 'BTG Pactual', '#001e62', '#fff', '#001e62', 'btg.svg', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['mp', 'Mercado Pago', '#009ee3', '#fff', '#007db5', '', 'Pix Copia e Cola', 'Pix › Pagar › Copia e Cola'],
    ['neon', 'Neon', '#00bcc2', '#fff', '#00898d', '', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['next', 'Next', '#00d05f', '#06361c', '#06361c', '', 'Pix Copia e Cola', 'Pix › Pagar › Pix Copia e Cola'],
    ['outro', 'Outro banco', '#4a5b68', '#fff', '#4a5b68', '', 'Pix Copia e Cola', 'Procure por “Pix Copia e Cola” ou “Pagar com código”']
  ];
  const NOVA_GRADE = 8;   // os 8 maiores ficam em botões; os demais, na lista "Outro banco"
  const bancoPorId = (id) => BANCOS.find((b) => b[0] === id) || BANCOS[0];
  const logoBanco = (b, cls) => (b[5] ? `<img class="${cls}" src="/assets/bancos/${b[5]}" alt="" loading="lazy" decoding="async">` : `<span class="${cls} ck-bmono" style="background:${b[2]};color:${b[3]}">${esc(b[1].slice(0, 2))}</span>`);
  const dedo = '<i class="ph-toque" aria-hidden="true"></i>';
  function passosHtml(id, total) {
    const b = bancoPorId(id), tel = (n, titulo, tela) => `<figure class="ph-passo"><div class="ph" aria-hidden="true"><div class="ph-notch"></div>${tela}</div><figcaption><b>${n}</b><span>${titulo}</span></figcaption></figure>`;
    const p1 = `<div class="ph-app ph-claro"><div class="ph-cx"><small>Pix copia e cola</small><code>00020101021226850014br.gov.bcb.pix2563qrcode…</code><span class="ph-btn">Copiar${dedo}</span></div></div>`;
    const p2 = `<div class="ph-app"><div class="ph-topo">${esc(b[1])}</div><div class="ph-grade"><span>Cartões</span><span class="ph-sel">Pix${dedo}</span><span>Extrato</span><span>Pagar</span></div></div>`;
    const p3 = `<div class="ph-app"><div class="ph-topo">Pix</div><div class="ph-lista"><span>Ler QR Code</span><span class="ph-sel">${esc(b[6])}${dedo}</span><span>Transferir</span></div></div>`;
    const p4 = `<div class="ph-app ph-claro"><div class="ph-topo ph-t2">Confirmar Pix</div><div class="ph-conf"><small>Recebedor</small><b>Recebedor Pix</b><small>Valor</small><b>${esc(brl(total))}</b><span class="ph-btn">Pagar${dedo}</span></div></div>`;
    const cam = id === 'outro' ? 'No app do seu banco, abra <b>Pix</b>' : `Abra o app do <b>${esc(b[1])}</b> e entre em <b>Pix</b>`;
    return `<div class="ck-bpasso-t">${logoBanco(b, 'ck-bpasso-logo')}<div><b>Pagando pelo ${esc(b[1])}</b><small>${esc(b[7])}</small></div></div>
      <div class="ph-trilho" style="--bk:${b[2]};--bkt:${b[3]};--bks:${b[4]}">${tel(1, 'Toque em <b>Copiar</b> o código acima', p1)}${tel(2, cam, p2)}${tel(3, `Escolha <b>${esc(b[6])}</b> e cole o código`, p3)}${tel(4, 'Confira o valor e confirme o pagamento', p4)}</div>`;
  }
  function comoPagarHtml(total) {
    const top = BANCOS.slice(0, NOVA_GRADE), resto = BANCOS.slice(NOVA_GRADE);
    return `<details class="ck-como" id="ck-como" data-total="${total}"><summary><span class="ck-como__tt"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>Como pagar com Pix copia e cola</span><svg class="ck-como__seta" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>
      <div class="ck-como__corpo">
      <p class="ck-como__sub">Escolha o seu banco para ver o passo a passo:</p>
      <div class="ck-bgrid" role="radiogroup" aria-label="Seu banco">${top.map((b, i) => `<button type="button" role="radio" class="ck-btile${i === 0 ? ' on' : ''}" data-id="${b[0]}" aria-checked="${i === 0}">${logoBanco(b, 'ck-btile__logo')}<span>${esc(b[1])}</span></button>`).join('')}</div>
      <label class="ck-boutros"><span>Outro banco</span><select id="ck-boutros" aria-label="Outro banco"><option value="">Selecione…</option>${resto.map((b) => `<option value="${b[0]}">${esc(b[1])}</option>`).join('')}</select></label>
      <div id="ck-bpassos" class="ck-bpassos" aria-live="polite">${passosHtml(top[0][0], total)}</div>
      <p class="ck-como__aviso"><b>Confira o nome do recebedor exibido pelo seu banco antes de confirmar o pagamento.</b> Confira se o valor é <b>${esc(brl(total))}</b> antes de confirmar.</p>
      <p class="ck-como__nota">Os nomes dos menus podem variar um pouco conforme a versão do aplicativo. Se não achar, procure por <b>“Pix Copia e Cola”</b> ou <b>“Pagar com código”</b>. Prefere o QR Code? Abra a câmera do banco em <b>Pix › Ler QR Code</b> e aponte para a imagem acima.</p></div></details>`;
  }
  function ligarComoPagar() {
    const raiz = $('#ck-como'); if (!raiz) return;
    const total = +raiz.dataset.total;
    const escolher = (id, daLista) => {
      $$('.ck-btile').forEach((t) => { const on = t.dataset.id === id; t.classList.toggle('on', on); t.setAttribute('aria-checked', String(on)); });
      if (!daLista) $('#ck-boutros').value = ''; else if ($('#ck-boutros').value !== id) $('#ck-boutros').value = id;
      $('#ck-bpassos').innerHTML = passosHtml(id, total);
    };
    raiz.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('.ck-btile'); if (t) escolher(t.dataset.id, false); });
    $('#ck-boutros').addEventListener('change', (e) => { if (e.target.value) escolher(e.target.value, true); });
  }
  function telaPix(r) {
    window.__lovableEvents?.track?.('project.pix_gerado', { total_centavos: Math.round(Number(r.total) || 0) });
    const img = r.pix.qrBase64 ? 'data:' + (r.pix.qrMime === 'image/svg+xml' ? 'image/svg+xml' : 'image/png') + ';base64,' + r.pix.qrBase64 : r.pix.qrUrl || '';
    final(`<section class="ck-pix-modal" aria-labelledby="ck-pix-title">
      <div class="ck-pix-top"><span class="ck-pix-mark" aria-hidden="true">✓</span><span class="ck-pix-label">PAGAMENTO VIA PIX</span></div>
      <h2 id="ck-pix-title">Seu Pix está pronto</h2>
      <p class="ck-pix-intro">Escaneie o QR Code com o aplicativo do seu banco ou copie o código Pix abaixo.</p>
      <div class="ck-pix-total"><span>Valor a pagar</span><strong>${brl(r.total)}</strong></div>
      ${img ? `<div class="ck-pix-qrwrap"><img class="ck-qr" src="${esc(img)}" alt="QR Code para pagamento Pix" width="230" height="230"></div>` : '<p class="ck-pix-noqr">Use o código Pix copia e cola abaixo para concluir o pagamento.</p>'}
      <div class="ck-pix-copytitle">Pix copia e cola</div>
      <div class="ck-copia"><input type="text" readonly id="pix-codigo" value="${esc(r.pix.copiaECola)}" aria-label="Código Pix copia e cola"><button type="button" class="ck-btn ck-btn--leve" id="pix-copiar">Copiar código</button></div>
      <p class="ck-pix-help">Abra o app do banco, escolha Pix, selecione “Copia e Cola” e cole o código.</p>
      <div class="ck-pix-expiry">Código válido por <strong class="ck-tempo" id="pix-tempo"></strong></div>
      <p class="ck-pix-status" id="pix-status" role="status" aria-live="polite"><span class="ck-pix-dot"></span>Aguardando a confirmação do pagamento…</p>
      <p class="ck-pix-foot">Esta tela será atualizada automaticamente assim que o pagamento for confirmado.</p>
      ${comoPagarHtml(r.total)}
    </section>`);
    ligarComoPagar();
    $('#pix-copiar').addEventListener('click', async () => {
      const input = $('#pix-codigo'), botao = $('#pix-copiar');
      let copiado = false;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(input.value);
          copiado = true;
        } else {
          input.focus(); input.select(); input.setSelectionRange(0, input.value.length);
          copiado = document.execCommand('copy');
        }
      } catch (_) {
        input.focus(); input.select(); input.setSelectionRange(0, input.value.length);
        try { copiado = document.execCommand('copy'); } catch (_) { copiado = false; }
      }
      botao.textContent = copiado ? 'Código copiado!' : 'Selecione e copie';
      botao.setAttribute('aria-live', 'polite');
      if (copiado) setTimeout(() => { botao.textContent = 'Copiar código'; }, 2200);
    });
    const expiraEm = r.pix.expiraEm ? Date.now() + Number(r.pix.expiraEm) * 1000
      : r.pix.expira ? Date.parse(r.pix.expira) : NaN;
    let seg = Number.isFinite(expiraEm) ? Math.max(0, Math.floor((expiraEm - Date.now()) / 1000)) : 1800;
    const tempo = () => {
      const m = Math.floor(seg / 60), s = seg % 60;
      $('#pix-tempo').textContent = m + ':' + String(s).padStart(2, '0');
      if (seg <= 0) { limpar(); telaPixExpirado(); return; }
      seg--;
    };
    tempo(); E.tick.push(setInterval(tempo, 1000));
    acompanhar(r, () => telaPixExpirado());
  }
  function telaPixExpirado() { limpar(); final('<h2>O código do Pix expirou</h2><p>Por segurança, o código vale por tempo limitado. Nenhum valor foi cobrado. Seus dados continuam aqui: é só gerar um novo Pix.</p><button type="button" class="ck-btn" id="ck-refazer">Gerar novo Pix</button>'); $('#ck-refazer').addEventListener('click', () => voltarAoForm('')); }
  function telaProcessando(r) {
    final(`<div class="ck-spinner" role="status" aria-label="Verificando o pagamento"></div><span class="ck-pedidonum">PEDIDO ${esc(r.pedido)}</span><h2>Estamos verificando os dados do seu cartão</h2><p>Isso pode levar alguns segundos.</p>
      <ul class="ck-espera-infos">
        <li><span class="ck-espera-ic" aria-hidden="true">✓</span><span>Estamos conferindo se está tudo correto com os dados do cartão.</span></li>
        <li><span class="ck-espera-ic" aria-hidden="true">✓</span><span>Assim que o pedido for aprovado, você recebe a confirmação por e-mail e em Minha conta.</span></li>
        <li><span class="ck-espera-ic av" aria-hidden="true">!</span><span>Se não for aprovado, o pedido é cancelado automaticamente.</span></li>
      </ul><p class="ck-espera-nota">Você pode fechar esta página: o pedido segue normalmente.</p>`);
    acompanhar(r, () => voltarAoForm('O pagamento não foi aprovado. Tente outro cartão ou pague com Pix.'));
  }
  function telaTresDS(r) {
    final(`<span class="ck-pedidonum">PEDIDO ${esc(r.pedido)}</span><h2>Confirme a compra com o seu banco</h2><p>Por segurança, o seu banco pede uma confirmação. Siga as instruções abaixo.</p><iframe id="ck-3ds" class="ck-3ds" title="Confirmação do banco" sandbox="allow-scripts allow-forms allow-popups"></iframe>`);
    $('#ck-3ds').srcdoc = r.tresDS.html;
    const aviso = (e) => { if (e.data && e.data.status === 'COMPLETE') { window.removeEventListener('message', aviso); telaProcessando(r); } };
    window.addEventListener('message', aviso);
    acompanhar(r, () => voltarAoForm('O banco não autorizou a compra. Tente outro cartão ou pague com Pix.'));
  }
  function telaConfirmado(r) {
    limpar();
    rastrear((P) => P.purchase(pedidoRastreio(baseSemJuros()), r.pedido));   // só aqui: pedido já confirmado como pago pelo servidor
    $$('#ck-passos li').forEach((li) => { li.className = 'feito'; li.firstElementChild.textContent = '✓'; });
    // foto do pedido (antes de limpar o carrinho)
    const pk = pacoteAtual(), desc = descontoCupom(), frete = E.frete ? E.frete.preco : 0, juros = Math.max(0, r.total - baseSemJuros());
    const nome = ($('#f-nome').value.trim().split(/\s+/)[0] || '').toLowerCase(); const nomeB = nome.charAt(0).toUpperCase() + nome.slice(1);
    const grupos = []; E.units.forEach((u) => { const g = grupos.find((x) => x.t === u.tamanho && x.l === u.lado); if (g) g.n++; else grupos.push({ t: u.tamanho, l: u.lado, n: 1 }); });
    const itens = grupos.map((g) => `<div class="ck-conf-item"><img src="/assets/cureknee-produto-1.jpg" alt="" width="56" height="56"><div><b>Joelheira CureKnee</b><small>Tamanho ${esc(g.t)} · ${LADOS[g.l]} · ${g.n} un.</small></div></div>`).join('');
    const par = E.metodo === 'cartao' ? parcelaEscolhida() : 1;
    const pagto = E.metodo === 'pix' ? 'Pix' : 'Cartão de crédito, ' + par + 'x de ' + brl(Math.ceil(r.total / par));
    const val = (id) => $('#' + id).value.trim(), cep = dig(val('f-cep')).replace(/^(\d{5})(\d{3})$/, '$1-$2');
    const prazo = E.frete && E.frete.prazo ? E.frete.prazo.min + ' a ' + E.frete.prazo.max + ' dias úteis' : '';
    const linha = (a, b, cls) => `<div><span>${a}</span><span${cls ? ' class="' + cls + '"' : ''}>${b}</span></div>`;
    const contaLink = '/minha-conta/?p=' + encodeURIComponent(r.pedido) + '&k=' + encodeURIComponent(r.chave || '');
    try { localStorage.removeItem(CHAVE_CARRINHO); localStorage.removeItem(CHAVE_CHECKOUT); sessionStorage.removeItem(CHAVE_FORM); } catch (e) { /* ok */ }
    final(`
      <div class="ck-card ck-conf-hero"><div class="ck-selo" aria-hidden="true">✓</div><span class="ck-conf-chip">PEDIDO ${esc(r.pedido)} · ${new Date().toLocaleDateString('pt-BR')}</span>
        <h2>Pedido confirmado!</h2><p>Obrigado pela compra${nomeB ? ', <b>' + esc(nomeB) + '</b>' : ''}! O pagamento foi aprovado e já estamos preparando a sua CureKnee.</p></div>
      <div class="ck-card ck-conf-card"><h3>Resumo do pedido</h3>${itens}
        <div class="ck-conf-tab">${linha('Produtos', brl(pk.preco))}${desc > 0 ? linha('Desconto (cupom)', '– ' + brl(desc)) : ''}${juros > 0 ? linha('Juros do parcelamento', brl(juros)) : ''}${linha('Frete', frete === 0 ? 'Grátis' : brl(frete), frete === 0 ? 'gr' : '')}<div class="tot"><span>Total pago</span><span>${brl(r.total)}</span></div></div>
        <p class="ck-conf-txt"><b>Pagamento:</b> ${esc(pagto)}</p></div>
      <div class="ck-card ck-conf-card"><h3>Entrega</h3>
        <p class="ck-conf-txt"><b>${esc(val('f-nome'))}</b><br>${esc(val('f-rua'))}, ${esc(val('f-numero'))}${val('f-compl') ? ' · ' + esc(val('f-compl')) : ''}<br>${esc(val('f-bairro'))} · ${esc(val('f-cidade'))} - ${esc(val('f-uf'))}<br>CEP ${esc(cep)}</p>
        ${prazo ? `<span class="ck-conf-tag">Prazo de entrega: ${esc(prazo ? prazo + ' · ' : '')}com código de rastreio</span>` : ''}</div>
      <div class="ck-card ck-conf-card"><h3>Próximos passos</h3>
        <ol class="ck-conf-tl">
          <li class="feito"><span class="b" aria-hidden="true">✓</span><div><b>Pagamento aprovado</b><small>Recebemos o seu pedido.</small></div></li>
          <li class="agora"><span class="b" aria-hidden="true">2</span><div><b>Em separação</b><small>Costuma levar de 1 a 3 dias úteis.</small></div></li>
          <li><span class="b" aria-hidden="true">3</span><div><b>Enviado</b><small>O código de rastreio aparece em Minha conta.</small></div></li>
          <li><span class="b" aria-hidden="true">4</span><div><b>Entregue</b><small>Se tiver qualquer problema, fale com a gente.</small></div></li>
        </ol></div>
      <div class="ck-conf-btns"><a class="ck-conf-btn azul" href="${contaLink}">Acessar minha conta</a><a class="ck-conf-btn verde" href="/">Voltar à loja</a></div>
      <p class="ck-conf-aj">Dúvidas? <a href="/fale-conosco/">Fale conosco</a></p>`, 'conf');
  }

  // ---------- início ----------
  function salvarForm() {
    try {
      const o = {};
      idsBase.concat(['f-compl']).forEach((i) => { const el = $('#' + i); if (el) o[i] = el.value; });
      sessionStorage.setItem(CHAVE_FORM, JSON.stringify(o));
    } catch (e) { /* armazenamento indisponível: não interrompe a compra */ }
  }
  function restaurarForm() {
    try {
      const o = JSON.parse(sessionStorage.getItem(CHAVE_FORM) || 'null');
      if (!o || typeof o !== 'object') return;
      Object.keys(o).forEach((i) => { if ($('#' + i) && typeof o[i] === 'string') $('#' + i).value = o[i]; });
      $('#f-cpf').value = maskCpf($('#f-cpf').value);
      $('#f-celular').value = maskTel($('#f-celular').value);
      $('#f-cep').value = maskCep($('#f-cep').value);
      $('#f-uf').value = $('#f-uf').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
    } catch (e) { /* armazenamento indisponível: segue normalmente */ }
  }
  function ligar() {
    const mascara = (id, fn) => $('#' + id).addEventListener('input', () => { const el = $('#' + id), v = fn(el.value); if (v !== el.value) el.value = v; });
    mascara('f-cpf', maskCpf); mascara('f-celular', maskTel); mascara('f-cep', maskCep); desenharAceitamos();
    CAMPOS_CEP.forEach((id) => exibirCampoEndereco(id, false)); exibirCampoEndereco('f-numero', false); exibirCampoEndereco('f-compl', false);
    $('#f-bairro').addEventListener('input', () => { if ($('#f-bairro').value.length > 40) $('#f-bairro').value = $('#f-bairro').value.slice(0, 40); });
    $('#f-uf').addEventListener('input', () => { $('#f-uf').value = $('#f-uf').value.toUpperCase().replace(/[^A-Z]/g, ''); });
    Object.keys(REGRAS).forEach((id) => { const el = $('#' + id); if (!el) return; el.addEventListener('blur', () => { if (el.value) valida(id, true); }); el.addEventListener('input', () => { if (el.classList.contains('inv') || (id === 'f-cpf' && dig(el.value).length === 11)) valida(id, true); salvarForm(); }); });
    $('#f-cep').addEventListener('input', () => { if (dig($('#f-cep').value).length === 8) buscarCep(); else { cepRequestId++; if (cepController) { cepController.abort(); cepController = null; } E.cepAtual = null; E.cepConsultado = null; CAMPOS_CEP.forEach((i) => { destravar(i, true); exibirCampoEndereco(i, false); }); exibirCampoEndereco('f-numero', false); exibirCampoEndereco('f-compl', false); $('#st-cep').textContent = ''; E.frete = null; $('#ck-frete').innerHTML = '<p class="ck-dica">Informe o CEP para ver o prazo de entrega.</p>'; recalcular(); } });
    document.querySelectorAll('input[name=metodo]').forEach((i) => i.addEventListener('change', () => escolherMetodo('pix')));
    // Cupons não estão disponíveis nesta página; sua ausência não pode interromper o pagamento.
    $('#ck-cupom-ok')?.addEventListener('click', aplicarCupom);
    $('#f-cupom')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarCupom(); } });
    $('#ck-form').addEventListener('submit', enviar);
    ligarDownsell();
    idsBase.concat(['f-compl']).forEach((id) => {
      const el = $('#' + id);
      if (!el) return;
      el.addEventListener('input', salvarForm);
      el.addEventListener('change', salvarForm);
      el.addEventListener('blur', capturar);
    });
    window.addEventListener('pagehide', salvarForm);
    $('#ano').textContent = String(new Date().getFullYear());
  }
  // Link do e-mail (?r=): restaura o carrinho, preenche e-mail/nome e aplica o cupom que veio no e-mail
  async function recuperarLink() { return null;

    const r = new URLSearchParams(location.search).get('r'); if (!r) return null;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* ok */ }
    const faixa = $('#ck-recuperado');
    try {
      const d = await api('GET', '/recuperar?r=' + encodeURIComponent(r), null, 12000);
      localStorage.setItem(CHAVE_CHECKOUT, JSON.stringify({ pkg: d.carrinho.pacote, units: d.carrinho.unidades, t: Date.now() })); localStorage.removeItem(CHAVE_CARRINHO);
      try { const f = JSON.parse(sessionStorage.getItem(CHAVE_FORM) || '{}'); if (d.email) f['f-email'] = d.email; if (d.nome) f['f-nome'] = d.nome; sessionStorage.setItem(CHAVE_FORM, JSON.stringify(f)); } catch (e) { /* ok */ }
      return d;
    } catch (e) { faixa.hidden = false; faixa.className = 'ck-recuperado no'; faixa.textContent = 'Este link não é mais válido, mas você pode montar o seu pedido de novo na loja.'; return null; }
  }
  async function aplicarCupomDoLink(d) {
    const faixa = $('#ck-recuperado'); if (!d || !d.cupom) { if (d) { faixa.hidden = false; faixa.className = 'ck-recuperado'; faixa.textContent = 'Seu pedido está salvo. É só conferir os dados e finalizar.'; } return; }
    faixa.hidden = false;
    if (d.cupom.estado !== 'ok') { faixa.className = 'ck-recuperado no'; faixa.textContent = d.cupom.estado === 'usado' ? 'Esse cupom já foi usado, mas o seu pedido continua salvo.' : 'O cupom de ' + d.cupom.pct + '% venceu, mas o seu pedido continua salvo.'; return; }
    $('#f-cupom').value = d.cupom.codigo; try { document.querySelector('.ck-sec--cupom').open = true; } catch (e) { /* ok */ }
    await aplicarCupom();
    if (E.cupom) { faixa.className = 'ck-recuperado ok'; faixa.textContent = 'Cupom de ' + d.cupom.pct + '% aplicado automaticamente (' + d.cupom.codigo + '). Falta só finalizar.'; }
    else { faixa.className = 'ck-recuperado no'; faixa.textContent = 'Não foi possível aplicar o cupom agora, mas o seu pedido continua salvo.'; }
  }
  async function iniciar() {
    const rec = await recuperarLink();
    if (!lerCarrinho()) { $('#ck-conteudo').hidden = true; $('#ck-vazio').hidden = false; return; }
    rastrear((P) => P.initiateCheckout(pedidoRastreio(pacoteAtual().preco)));
    ligar(); restaurarForm(); irParaEtapa(1); E.metodo = 'pix'; escolherMetodo('pix'); Object.keys(REGRAS).forEach((i) => { const el = $('#' + i); if (el && el.value) erro(i, REGRAS[i](el.value)); }); desenharResumo(); recalcular();   // o navegador pode restaurar a escolha ao recarregar
    if (dig($('#f-cep').value).length === 8) buscarCep();
    if (rec) aplicarCupomDoLink(rec);
  }
  iniciar();
})();
