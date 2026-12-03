/* MoveFlex · Minha conta. Entrar com e-mail + CPF da compra (sem senha) ou pelo link do pedido recém-pago.
   O acesso fica guardado só neste navegador (localStorage "mf_conta"); "Sair" apaga. */
(() => {
  'use strict';
  const API = '/api', KEY = 'mf_conta';
  const app = document.getElementById('conta-app');
  const brl = (c) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(c / 100);
  const dia = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
  const dm = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' · ' + new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  const LADO = { Left: 'Esquerdo', Right: 'Direito' };
  function el(tag, cls, txt, attrs) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = txt; if (attrs) Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k])); return e; }
  const ler = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const gravar = (t) => { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch (e) { /* ok */ } };
  async function api(metodo, rota, corpo, token) {
    const h = {}; if (corpo) h['Content-Type'] = 'application/json'; if (token) h['X-Conta-Token'] = token;
    const r = await fetch(API + rota, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.mensagem || 'Não foi possível concluir agora.'); e.http = r.status; throw e; }
    return d;
  }
  const dig = (s) => String(s || '').replace(/\D/g, '');
  function cpfValido(v) { const c = dig(v); if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false; for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (((s * 10) % 11) % 10 !== +c[t]) return false; } return true; }
  const maskCpf = (v) => { const d = dig(v).slice(0, 11); return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2'); };
  const icUser = () => { const d = el('div', 'cv-ic'); d.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>'; return d; };

  // ---------- entrar ----------
  function telaEntrar(aviso) {
    document.title = 'Entrar | MoveFlex';
    const sec = el('section', 'cv'), box = el('div', 'cv-box'), form = el('form'); form.noValidate = true;
    const campo = (id, rotulo, attrs) => { const w = el('div', 'cv-campo'); w.append(el('label', '', rotulo, { for: id })); const i = el('input', 'cv-in'); i.id = id; Object.keys(attrs).forEach((k) => i.setAttribute(k, attrs[k])); w.append(i); return [w, i]; };
    const [wE, iE] = campo('c-email', 'E-mail', { type: 'email', inputmode: 'email', autocomplete: 'email', placeholder: 'seuemail@exemplo.com' });
    const [wC, iC] = campo('c-cpf', 'CPF', { inputmode: 'numeric', autocomplete: 'off', placeholder: '000.000.000-00', maxlength: '14' });
    iC.addEventListener('input', () => { iC.value = maskCpf(iC.value); });
    const erro = el('p', 'cv-erro', aviso || '', { role: 'alert' });
    const btn = el('button', 'cv-btn', 'Entrar', { type: 'submit' });
    form.append(wE, wC, erro, btn);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); erro.textContent = ''; iE.classList.remove('inv'); iC.classList.remove('inv');
      const email = iE.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { iE.classList.add('inv'); erro.textContent = 'Confira o e-mail.'; iE.focus(); return; }
      if (!cpfValido(iC.value)) { iC.classList.add('inv'); erro.textContent = 'Confira o CPF.'; iC.focus(); return; }
      btn.disabled = true; btn.textContent = 'Entrando...';
      try { const d = await api('POST', '/conta/entrar', { email, cpf: dig(iC.value) }); gravar(d.token); telaPedidos(d); }
      catch (e) { erro.textContent = e.http === 401 ? 'E-mail ou CPF não conferem.' : (e.message || 'Não foi possível entrar agora.'); btn.disabled = false; btn.textContent = 'Entrar'; }
    });
    const voltar = el('a', 'cv-voltar', 'Ainda não comprou? Ver a joelheira', { href: '/' });
    box.append(icUser(), el('h1', '', 'Minha conta'), el('p', 'sub', 'Entre para acompanhar seus pedidos.'), form, el('p', 'cv-dica', 'Use o e-mail e o CPF da compra.'), voltar);
    sec.append(box); app.replaceChildren(sec);
  }

  // ---------- pedidos ----------
  const PILL = { entregue: 'p-ok' };
  const pillClasse = (p) => (p.ativo ? (PILL[p.status] || 'p-sep') : 'p-off');
  const AVISO = { recusado: 'O pagamento não foi aprovado e o pedido foi cancelado.', expirado: 'O Pix expirou e o pedido foi cancelado.', estornado: 'O valor deste pedido foi estornado.', cancelado: 'Este pedido foi cancelado.' };
  function linhaTempo(p) {
    const passos = [['Pagamento aprovado', p.pagoEm], ['Em separação', null], ['Enviado', p.envio && p.envio.em], ['Entregue', p.entregueEm]];
    if (p.feitos === 0) passos[0][0] = p.status === 'analise' ? 'Pagamento em análise' : (p.status === 'pendente' && p.metodo === 'pix' ? 'Aguardando o Pix' : 'Processando o pagamento');
    const ol = el('ol', 'tl');
    passos.forEach(([nome, quando], i) => {
      const feito = i + 1 <= p.feitos, agora = !feito && i === p.feitos;
      const li = el('li', feito ? 'feito' : agora ? 'agora' : ''); li.append(el('span', 'b', feito ? '✓' : String(i + 1), { 'aria-hidden': 'true' }));
      const t = el('div', 't'); t.append(el('strong', '', nome)); if (feito && quando) t.append(el('small', '', dm(quando)));
      li.append(t); ol.append(li);
    });
    return ol;
  }
  function detalhe(p) {
    const caixa = el('div');
    const card = el('div', 'cp-card'), h = el('div', 'cp-h'), tit = el('div');
    tit.append(el('h2', '', 'Pedido ' + p.numero), el('small', '', dia(p.criadoEm) + ' · ' + brl(p.total)));
    h.append(tit, el('span', 'pill ' + pillClasse(p), p.rotulo)); card.append(h);
    if (p.ativo) card.append(linhaTempo(p)); else card.append(el('div', 'cp-aviso', AVISO[p.status] || AVISO.cancelado));
    if (p.envio && p.envio.rastreio) {
      const r = el('div', 'cp-rast tem'), c = el('div'); c.append(el('span', '', 'Código de rastreio' + (p.envio.transportadora ? ' · ' + p.envio.transportadora : '')), document.createElement('br'), el('b', '', p.envio.rastreio));
      r.append(c, el('a', '', 'Rastrear', { href: 'https://t.17track.net/pt#nums=' + encodeURIComponent(p.envio.rastreio), target: '_blank', rel: 'noopener noreferrer' })); card.append(r);
    } else if (p.ativo) { const r = el('div', 'cp-rast'); r.append(el('b', '', 'Código de rastreio'), el('span', '', 'Disponível após o envio')); card.append(r); }
    caixa.append(card);
    const dois = el('div', 'cp-2');
    const itens = el('div', 'cp-blk'); itens.append(el('h3', '', 'Itens'));
    p.itens.forEach((i) => { const l = el('div', 'cp-it'); l.append(el('img', '', '', { src: '/assets/moveflex-produto-1.jpg', alt: '', width: '56', height: '56' })); const t = el('div'); t.append(el('b', '', 'Joelheira MoveFlex'), el('small', '', 'Tamanho ' + i.tamanho + ' · ' + (LADO[i.lado] || i.lado) + ' · ' + i.qtd + ' un.')); l.append(t); itens.append(l); });
    const lin = el('div', 'cp-linhas'); const add = (a, b, cls, t) => { const d = el('div', t || ''); d.append(el('span', '', a), el('span', cls || '', b)); lin.append(d); };
    add('Produtos', brl(p.subtotal)); if (p.desconto > 0) add('Desconto', '– ' + brl(p.desconto)); if (p.juros > 0) add('Juros do parcelamento', brl(p.juros));
    add('Frete', p.frete.preco === 0 ? 'Grátis' : brl(p.frete.preco), p.frete.preco === 0 ? 'gr' : ''); add('Total', brl(p.total), '', 't'); itens.append(lin);
    const ent = el('div', 'cp-blk'); ent.append(el('h3', '', 'Entrega'));
    const e = p.entrega, end = el('div', 'cp-end'); end.append(document.createTextNode(e.rua + ', ' + e.numero + (e.complemento ? ' · ' + e.complemento : '')), document.createElement('br'), document.createTextNode(e.bairro + ' · ' + e.cidade + ' - ' + e.uf), document.createElement('br'), document.createTextNode('CEP ' + String(e.cep).replace(/^(\d{5})(\d{3})$/, '$1-$2')));
    ent.append(end, el('h3', '', 'Pagamento')); ent.lastChild.style.marginTop = '18px';
    ent.append(el('div', 'cp-end', p.metodo === 'pix' ? 'Pix' : 'Cartão de crédito · ' + p.parcelas + 'x'));
    dois.append(itens, ent); caixa.append(dois);
    return caixa;
  }
  function telaPedidos(d) {
    document.title = 'Meus pedidos | MoveFlex';
    const sec = el('section', 'cp'), w = el('div', 'cp-w'), topo = el('div', 'cp-top'), t = el('div');
    t.append(el('h1', '', 'Meus pedidos'), el('small', '', d.email));
    const sair = el('button', 'cp-sair', 'Sair', { type: 'button' }); sair.addEventListener('click', () => { gravar(''); telaEntrar(); });
    topo.append(t, sair); w.append(topo);
    if (!d.pedidos.length) {
      const v = el('div', 'cp-vazio'); v.append(el('h2', '', 'Você ainda não tem pedidos'), el('p', '', 'Quando comprar, o andamento aparece aqui.'), el('a', 'cv-btn verde', 'Ver a joelheira', { href: '/' })); w.append(v); sec.append(w); app.replaceChildren(sec); return;
    }
    let atual = d.pedidos.find((p) => p.numero === d.selecionado) || d.pedidos[0];
    const grid = el('div', 'cp-grid'), lista = el('div', 'cp-lista'), cx = el('div');
    const desenhar = () => {
      lista.replaceChildren(); d.pedidos.forEach((p) => {
        const b = el('button', 'cp-ped' + (p === atual ? ' sel' : ''), '', { type: 'button', 'aria-current': p === atual ? 'true' : 'false' });
        const l = el('div'); l.append(el('b', '', p.numero), el('small', '', dia(p.criadoEm) + ' · ' + brl(p.total))); b.append(l, el('span', 'pill ' + pillClasse(p), p.rotulo));
        b.addEventListener('click', () => { atual = p; desenhar(); }); lista.append(b);
      });
      cx.replaceChildren(detalhe(atual), (() => { const a = el('p', 'cp-aj', 'Precisa de ajuda? '); a.append(el('a', '', 'Fale conosco', { href: '/fale-conosco/' })); return a; })());
    };
    desenhar(); grid.append(lista, cx); w.append(grid); sec.append(w); app.replaceChildren(sec);
  }

  // ---------- início ----------
  async function iniciar() {
    app.replaceChildren(el('p', 'cp-carregando', 'Carregando...'));
    const q = new URLSearchParams(location.search), p = q.get('p'), k = q.get('k');
    if (p && k) {   // vindo da tela "Pedido confirmado": entra direto, sem digitar nada
      try { const d = await api('POST', '/conta/link', { numero: p, chave: k }); gravar(d.token); try { history.replaceState(null, '', location.pathname); } catch (e) { /* ok */ } return telaPedidos(d); }
      catch (e) { try { history.replaceState(null, '', location.pathname); } catch (x) { /* ok */ } return telaEntrar('Link inválido ou expirado. Entre com o e-mail e o CPF da compra.'); }
    }
    const tok = ler(); if (!tok) return telaEntrar();
    try { telaPedidos(await api('GET', '/conta/pedidos', null, tok)); }
    catch (e) { if (e.http === 401) { gravar(''); telaEntrar('Sua sessão expirou. Entre de novo.'); } else { app.replaceChildren(el('p', 'cp-carregando', 'Não foi possível carregar agora. Atualize a página.')); } }
  }
  iniciar();
})();
