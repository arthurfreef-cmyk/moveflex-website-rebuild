(() => {
  'use strict';
  const config = window.MOVEFLEX_CONFIG;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const money = n => new Intl.NumberFormat(config.locale, {style:'currency',currency:config.currency}).format(n);
  const sizes = [
    {label:'P',original:'M',weight:'45 a 65 kg'}, {label:'M',original:'L',weight:'65 a 85 kg'},
    {label:'G',original:'XL',weight:'85 a 105 kg'}, {label:'GG',original:'XXL',weight:'105 a 125 kg'}
  ];
  const variantIds = [[53705721708887,53705893806423],[53705721741655,53705893839191],[53705721774423,53705893871959],[53705721807191,53705893904727]];
  let selectedPackage = config.packages.find(p => p.id === config.defaultPackage) || config.packages[0];
  const choices = [{size:0,side:'Left'}];
  let kitSide='Both';
  const make = (tag, cls, text) => {const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  $('#sizes').replaceChildren();
  sizes.forEach((size,i) => {
    const label=make('label');const input=make('input');input.type='radio';input.name='size';input.value=String(i);input.checked=i===0;input.setAttribute('aria-label',size.label+', '+size.weight);
    const card=make('span','size-card');card.append(make('strong','size-letter',size.label),make('small','size-weight',size.weight.replace(' a ','–').replace(' kg','kg').replace('acima','Acima')));label.append(input,card);$('#sizes').append(label);
    input.addEventListener('change',()=>{choices[0].size=i;});
  });
  $('#packages').replaceChildren();
  config.packages.forEach(pack => {
    const label=make('label','package');const input=make('input');input.type='radio';input.name='package';input.value=pack.id;input.checked=pack.id===selectedPackage.id;
    const content=make('span','package-content');const circle=make('span','radio-circle');circle.setAttribute('aria-hidden','true');
    const info=make('span','package-info');info.append(make('strong','',pack.title),make('small','',pack.subtitle));
    const price=make('span','package-price');price.append(make('strong','',money(pack.price)));if(pack.comparePrice>pack.price)price.append(make('s','',money(pack.comparePrice)));
    content.append(circle,info,price);label.append(input,content);if(pack.badge)label.append(make('span','package-badge',pack.badge));$('#packages').append(label);
    input.addEventListener('change',()=>{selectedPackage=pack;renderSides();updateSticky();});
  });
  function orderLines(){
    const quantity=selectedPackage.quantity;
    if(quantity===1)return [{side:choices[0].side,quantity:1}];
    if(kitSide==='Both')return [{side:'Left',quantity:quantity/2},{side:'Right',quantity:quantity/2}];
    return [{side:kitSide,quantity}];
  }
  function renderSides(){
    const quantity=selectedPackage.quantity,isSingle=quantity===1;
    const parent=$('#side-options');parent.replaceChildren();parent.className=isSingle?'sides':'kit-sides';
    $('#side-legend').textContent=isSingle?'3. Para qual joelho?':'3. Como quer seu kit?';
    const options=isSingle?[['Left','Esquerdo',''],['Right','Direito','']]:[['Both','Os dois joelhos',(quantity/2)+' de cada lado'],['Left','Só esquerdo',quantity+' unidades'],['Right','Só direito',quantity+' unidades']];
    options.forEach(([value,title,subtitle])=>{
      const label=make('label'),input=make('input');input.type='radio';input.name='side';input.value=value;input.checked=value===(isSingle?choices[0].side:kitSide);
      const card=make('span',isSingle?'':'kit-side-card');
      if(isSingle)card.textContent=title;else card.append(make('strong','',title),make('small','',subtitle));
      label.append(input,card);parent.append(label);
      input.addEventListener('change',()=>{if(isSingle)choices[0].side=value;else kitSide=value;});
    });
    
  }
  function updateSticky(){$('#sticky-price').textContent=selectedPackage.title+' · '+money(selectedPackage.price);}
  renderSides();updateSticky();
  $('#year').textContent=String(new Date().getFullYear());
  let slide=0;
  const slideCount=$$('[data-slide]').length;
  function showSlide(n){slide=(n+slideCount)%slideCount;$$('[data-slide]').forEach((el,i)=>{el.hidden=i!==slide;});$$('[data-photo]').forEach((el,i)=>{el.classList.toggle('active',i===slide);el.setAttribute('aria-pressed',String(i===slide));});$('#gallery-counter').textContent=String(slide+1).padStart(2,'0')+' / '+String(slideCount).padStart(2,'0');}
  $$('[data-photo]').forEach(button=>button.addEventListener('click',()=>showSlide(Number(button.dataset.photo))));
  $('.previous').addEventListener('click',()=>showSlide(slide-1));$('.next').addEventListener('click',()=>showSlide(slide+1));
  let startX=0,startY=0;const gallery=$('#gallery-main');
  gallery.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showSlide(slide+(e.key==='ArrowRight'?1:-1));}});
  gallery.addEventListener('touchstart',e=>{startX=e.changedTouches[0].screenX;startY=e.changedTouches[0].screenY;},{passive:true});
  gallery.addEventListener('touchend',e=>{const dx=e.changedTouches[0].screenX-startX,dy=e.changedTouches[0].screenY-startY;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)showSlide(slide+(dx<0?1:-1));},{passive:true});
  const menuToggle=$('.menu-toggle'),menu=$('#mobile-menu');
  function closeMenu(){menu.hidden=true;menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Abrir menu');}
  menuToggle.addEventListener('click',()=>{const isOpen=menuToggle.getAttribute('aria-expanded')==='true';menu.hidden=isOpen;menuToggle.setAttribute('aria-expanded',String(!isOpen));menuToggle.setAttribute('aria-label',isOpen?'Abrir menu':'Fechar menu');});
  $$('a',menu).forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
  function openDialog(dialog){dialog.showModal();document.body.classList.add('modal-open');}
  $$('[data-open-size]').forEach(button=>button.addEventListener('click',()=>openDialog($('#size-dialog'))));
  $$('dialog').forEach(dialog=>{
    $$('.close-dialog',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
    dialog.addEventListener('close',()=>document.body.classList.remove('modal-open'));
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  });
  $('#edit-order').addEventListener('click',()=>{$('#order-dialog').close();$('#tamanhos').scrollIntoView({behavior:'smooth',block:'start'});$('#tamanhos').focus({preventScroll:true});});
  // Carrinho: guarda o pacote e o tamanho/lado de cada unidade; o checkout (/checkout/) lê daqui.
  function saveCart(lines){
    const units=[];const size=sizes[choices[0].size].label;
    lines.forEach(line=>{for(let i=0;i<line.quantity;i++)units.push({tamanho:size,lado:line.side});});
    try{localStorage.setItem('moveflex_cart',JSON.stringify({pkg:selectedPackage.id,units}));}catch(e){}
    window.dispatchEvent(new Event('mf-carrinho'));
  }
  // Origem da visita (UTM e cliques de anúncio) para o pedido: guardada por 30 dias.
  try{const p=new URLSearchParams(location.search),d={};['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'].forEach(k=>{if(p.get(k))d[k]=p.get(k).slice(0,120);});if(Object.keys(d).length)localStorage.setItem('mf_atr',JSON.stringify({d,t:Date.now()}));}catch(e){}
  // Carrinho guardado no aparelho (localStorage). O pop-up do pedido é montado a partir dele, então dá para reabri-lo (ícone do topo) depois de fechar.
  function readCart(){
    try{
      const c=JSON.parse(localStorage.getItem('moveflex_cart')||'null');
      const pack=c&&config.packages.find(p=>p.id===c.pkg);
      const valid=pack&&Array.isArray(c.units)&&c.units.length===pack.quantity&&c.units.every(u=>sizes.some(s=>s.label===u.tamanho)&&(u.lado==='Left'||u.lado==='Right'));
      return valid?{pack,units:c.units}:null;
    }catch(e){return null;}
  }
  function renderOrder(cart){
    $('#order-package').textContent=cart.pack.title;$('#order-total').textContent=money(cart.pack.price);
    const items=$('#order-items');items.replaceChildren();
    const grouped=[];cart.units.forEach(u=>{const g=grouped.find(x=>x.tamanho===u.tamanho&&x.lado===u.lado);if(g)g.quantity++;else grouped.push({tamanho:u.tamanho,lado:u.lado,quantity:1});});
    grouped.forEach(g=>{const row=make('tr');row.append(make('td','',g.quantity+' '+(g.quantity===1?'unidade':'unidades')),make('td','',g.tamanho),make('td','',g.lado==='Left'?'Esquerdo':'Direito'));items.append(row);});
    const checkout=new URL(config.checkoutUrl,window.location.origin);
    if(config.checkoutMode==='product'){
      const si=Math.max(0,sizes.findIndex(z=>z.label===cart.units[0].tamanho));
      checkout.searchParams.set('variant',String(variantIds[si][cart.units[0].lado==='Left'?0:1]));
      $('#checkout-description').textContent='Tudo certo com os itens acima? Continue para concluir sua compra.';
      $('#checkout-button-label').textContent='Continuar para compra';
    }else{$('#checkout-description').textContent='Tudo certo? Na próxima etapa você confere o carrinho, informa a entrega e escolhe como pagar (Pix ou cartão).';$('#checkout-button-label').textContent='Ir para o pagamento';}
    $('#checkout-link').href=checkout.toString();
  }
  function openOrderDialog(){const d=$('#order-dialog');if(!d.open)openDialog(d);}
  // Usado pelo ícone do carrinho (header.js): reabre o pop-up com o carrinho do aparelho; carrinho vazio leva à escolha de tamanho.
  window.mfAbrirCarrinho=function(){
    const cart=readCart();
    if(!cart){const t=$('#tamanhos');t.scrollIntoView({behavior:'smooth',block:'start'});t.focus({preventScroll:true});return;}
    renderOrder(cart);openOrderDialog();
  };
  // Ir para o pagamento: o carrinho do site é esvaziado; o checkout fica com a própria cópia (válida por 3 h).
  // Se a pessoa voltar à loja, escolhe e adiciona de novo. Se não der para guardar a cópia, o carrinho do site fica como estava.
  $('#checkout-link').addEventListener('click',()=>{
    try{
      const raw=localStorage.getItem('moveflex_cart');if(!raw)return;
      const c=JSON.parse(raw);
      localStorage.setItem('moveflex_ck_cart',JSON.stringify({pkg:c.pkg,units:c.units,t:Date.now()}));
      if(localStorage.getItem('moveflex_ck_cart')){localStorage.removeItem('moveflex_cart');window.dispatchEvent(new Event('mf-carrinho'));}
    }catch(e){/* sem armazenamento: o checkout lê o carrinho do site como antes */}
  });
  let currentTrackingOrder=null;
  $('#purchase-form').addEventListener('submit',e=>{
    e.preventDefault();
    const lines=orderLines();
    saveCart(lines);
    const cart=readCart();if(cart){renderOrder(cart);openOrderDialog();}
    currentTrackingOrder={value:selectedPackage.price,currency:config.currency,items:lines.map(line=>({id:'MF-'+sizes[choices[0].size].label+'-'+(line.side==='Left'?'E':'D'),quantity:line.quantity}))};
    window.MoveFlexPixel?.addToCart(currentTrackingOrder);
  });
  // Vindo de outra página pelo ícone do carrinho (/?carrinho=1): abre o pop-up e limpa o endereço.
  if(new URLSearchParams(window.location.search).has('carrinho')){try{history.replaceState(null,'',window.location.pathname+window.location.hash);}catch(e){}setTimeout(window.mfAbrirCarrinho,60);}
  const sticky=$('#sticky-buy');
  const observer=new IntersectionObserver(entries=>{sticky.hidden=entries[0].isIntersecting||window.scrollY<300;},{threshold:0});observer.observe($('#purchase-form'));
  window.addEventListener('scroll',()=>{if(window.scrollY<300)sticky.hidden=true;},{passive:true});
})();
