/* UTMify + Meta Pixel CureFlex — rastreamento pelo navegador. A API de eventos do servidor está desativada; não enviar requests para /api/track. */
(() => {
  'use strict';
  // Arquivos abertos pelo Finder não enviam tráfego de desenvolvimento à Meta.
  if(!['http:','https:'].includes(window.location.protocol))return;
  // Pixel UTMify atualizado conforme o snippet fornecido.
  // Carrega uma única vez em cada página, incluindo o checkout.
  const utmifyPixelUrl='https://cdn.utmify.com.br/scripts/pixel/pixel.js';
  if(!document.querySelector('script[src="'+utmifyPixelUrl+'"]')){
    window.pixelId='6b25a022da06af7402534793';
    const pixelScript=document.createElement('script');
    pixelScript.src=utmifyPixelUrl;
    pixelScript.async=true;
    pixelScript.defer=true;
    (document.head||document.documentElement).appendChild(pixelScript);
  }
  const utmifyUrl='https://cdn.utmify.com.br/scripts/utms/latest.js';
  if(!document.querySelector('script[src="'+utmifyUrl+'"]')){
    const script=document.createElement('script');
    script.src=utmifyUrl;
    script.async=true;
    script.defer=true;
    script.setAttribute('data-utmify-prevent-xcod-sck','');
    script.setAttribute('data-utmify-prevent-subids','');
    (document.head||document.documentElement).appendChild(script);
  }
  if(window.CureKneePixel)return;
  // Origem do tráfego (UTM/click ids): gravada em QUALQUER página em que a pessoa chegue, para chegar até o pedido.
  // mf_atr = última origem; mf_atr1 = primeira origem (só grava se ainda não existe). Vale 30 dias.
  try{const p=new URLSearchParams(location.search),d={};['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'].forEach(k=>{if(p.get(k))d[k]=p.get(k).slice(0,120);});
    if(Object.keys(d).length){const r=JSON.stringify({d,t:Date.now(),lp:location.pathname.slice(0,80)});localStorage.setItem('mf_atr',r);if(!localStorage.getItem('mf_atr1')||Date.now()-(JSON.parse(localStorage.getItem('mf_atr1')).t||0)>2592e6)localStorage.setItem('mf_atr1',r);}}catch(e){}
  // Navegador da equipe: abrir qualquer página com ?interno=1 desliga o Pixel e o envio ao servidor NESTE navegador (?interno=0 volta ao normal).
  try{const q=new URLSearchParams(location.search).get('interno');if(q==='1')localStorage.setItem('mf_interno','1');else if(q==='0')localStorage.removeItem('mf_interno');}catch(e){}
  let interno=false;try{interno=localStorage.getItem('mf_interno')==='1';}catch(e){}
  if(interno){const no=()=>{};window.CureKneePixel=Object.freeze({addToCart:no,initiateCheckout:no,addPaymentInfo:no,purchase:no});return;}
  const PIXEL_ID='1667663018230672';
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init',PIXEL_ID);

  // Correspondência avançada manual: usa somente dados que o próprio cliente
  // preencheu no checkout. O Pixel da Meta aplica SHA-256 automaticamente.
  let advancedMatchingKey='';
  function atualizarCorrespondenciaAvancada(){
    const value=id=>document.getElementById(id)?.value?.trim()||'';
    const email=value('f-email').toLowerCase();
    const phone=value('f-celular').replace(/\\D/g,'');
    const name=value('f-nome').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim().split(/\\s+/);
    const cep=value('f-cep').replace(/\\D/g,'');
    const city=value('f-cidade').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim();
    const state=value('f-uf').toLowerCase().trim();
    const matching={};
    if(/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))matching.em=email;
    if(phone.length>=10&&phone.length<=13)matching.ph=phone;
    if(name[0]&&name[0].length>1)matching.fn=name[0];
    if(name.length>1&&name[name.length-1].length>1)matching.ln=name[name.length-1];
    if(cep.length===8)matching.zp=cep;
    if(city)matching.ct=city;
    if(state.length===2)matching.st=state;
    matching.country='br';
    const key=JSON.stringify(matching);
    if(key===advancedMatchingKey||Object.keys(matching).length===1)return;
    advancedMatchingKey=key;
    try{window.fbq('init',PIXEL_ID,matching);}catch(e){/* ok */}
  }
  ['f-email','f-celular','f-nome','f-cep','f-cidade','f-uf'].forEach(id=>{
    const field=document.getElementById(id);
    if(field){
      field.addEventListener('change',atualizarCorrespondenciaAvancada);
      field.addEventListener('blur',atualizarCorrespondenciaAvancada);
    }
  });
  atualizarCorrespondenciaAvancada();
  const uuid=()=>window.crypto?.randomUUID?.()||'mf-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
  const cookie=n=>{const m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?decodeURIComponent(m[1]):'';};
  const store=(kind,k,v)=>{try{const s=kind==='s'?sessionStorage:localStorage;if(v===undefined)return s.getItem(k);s.setItem(k,v);}catch(e){return null;}};

  function track(nome,custom,user,id){
    id=id||uuid();
    try{window.fbq('track',nome,custom||{},{eventID:id});}catch(e){/* ok */}
    return id;
  }

  // order: {value, currency:'BRL', items:[{id:'MF-M-E', quantity:1}]}
  function payload(order){
    if(!order||!Number.isFinite(order.value)||order.value<0||!/^[A-Z]{3}$/.test(order.currency)||!Array.isArray(order.items)||!order.items.length)return null;
    const items=order.items.map(item=>({id:String(item.id),quantity:Number(item.quantity)}));
    if(items.some(item=>!item.id||!Number.isInteger(item.quantity)||item.quantity<1))return null;
    const count=items.reduce((sum,item)=>sum+item.quantity,0);
    return {content_name:'Joelheira CureKnee',content_category:'Joelheiras',content_type:'product',content_ids:items.map(item=>item.id),contents:items.map(item=>({...item,item_price:Math.round(order.value/count*100)/100})),num_items:count,value:order.value,currency:order.currency};
  }
  const assinatura=order=>JSON.stringify([order.value,order.items]);

  let contactRecorded=false;
  // Uma vez por carrinho a cada 24 h, mesmo recarregando ou voltando outro dia: só conta de novo se a quantidade ou o valor SUBIREM (trocar tamanho/lado não conta).
  function primeira(chave,data){
    try{
      const r=JSON.parse(store('l',chave)||'null'),vale=r&&Date.now()-(r.t||0)<864e5;
      if(vale&&data.num_items<=r.n&&data.value<=r.v)return false;
      store('l',chave,JSON.stringify({n:vale?Math.max(data.num_items,r.n):data.num_items,v:vale?Math.max(data.value,r.v):data.value,t:Date.now()}));
    }catch(e){/* sem armazenamento: conta normalmente */}
    return true;
  }
  function addToCart(order){const data=payload(order);if(!data||!primeira('mf_atc',data))return;track('AddToCart',data);}
  // Abriu o checkout com itens no carrinho (uma vez por carrinho a cada 24 h).
  function initiateCheckout(order){const data=payload(order);if(!data||!primeira('mf_ic',data))return;track('InitiateCheckout',data);}
  // Clicou em pagar com os dados válidos. user: {email,celular,nome,cep,cidade,uf} — só o servidor os usa (em hash) para a correspondência.
  function addPaymentInfo(order,user){const data=payload(order);if(!data)return;track('AddPaymentInfo',data,user);}
  // Pedido CONFIRMADO como pago (só chamar nesse momento). Mesmo event_id do servidor => a Meta conta uma venda só.
  function purchase(order,pedido){
    const data=payload(order);if(!data||!/^MF-\d+$/.test(String(pedido)))return;
    const id='purchase_'+pedido,k='mf_pc:'+id;if(store('l',k))return;store('l',k,'1');
    data.order_id=String(pedido);
    try{window.fbq('track','Purchase',data,{eventID:id});}catch(e){/* ok */}
  }
  function contact(){if(contactRecorded)return;contactRecorded=true;track('Contact',{contact_method:'email'});}
  window.CureKneePixel=Object.freeze({addToCart,initiateCheckout,addPaymentInfo,purchase});

  track('PageView');
  function ready(){
    if(document.getElementById('hero-title')&&document.getElementById('purchase-form')){
      const config=window.CUREKNEE_CONFIG;
      const single=config?.packages?.find(pack=>pack.quantity===1);
      const data={content_name:'Joelheira CureKnee',content_category:'Joelheiras',content_type:'product'};
      if(single&&Number.isFinite(single.price)){data.value=single.price;data.currency=config.currency;}
      track('ViewContent',data);
    }
  }
  if(document.readyState==='complete')ready();else document.addEventListener('DOMContentLoaded',ready,{once:true});
  document.addEventListener('click',event=>{const link=event.target.closest?.('a[href^="mailto:"]');if(link)contact();});
  document.addEventListener('submit',event=>{if(event.target.id==='contact-form'&&event.target.checkValidity())contact();},true);
})();