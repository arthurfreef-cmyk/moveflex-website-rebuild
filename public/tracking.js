/* Meta Pixel + API de Conversões MoveFlex.
   Cada evento sai pelo navegador (fbq) E é repassado ao servidor (/api/track) com o MESMO event_id: a Meta junta os dois (deduplicação)
   e o evento chega mesmo com bloqueador de anúncios. O Purchase NÃO é enviado por /api/track: o servidor o envia sozinho quando o
   pedido é confirmado como pago (event_id = purchase_<número do pedido>); aqui só se dispara o Pixel do navegador, com o mesmo id. */
(() => {
  'use strict';
  if(window.MoveFlexPixel)return;
  // Arquivos abertos pelo Finder não enviam tráfego de desenvolvimento à Meta.
  if(!['http:','https:'].includes(window.location.protocol))return;
  // Origem do tráfego (UTM/click ids): gravada em QUALQUER página em que a pessoa chegue, para chegar até o pedido.
  // mf_atr = última origem; mf_atr1 = primeira origem (só grava se ainda não existe). Vale 30 dias.
  try{const p=new URLSearchParams(location.search),d={};['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','ttclid'].forEach(k=>{if(p.get(k))d[k]=p.get(k).slice(0,120);});
    if(Object.keys(d).length){const r=JSON.stringify({d,t:Date.now(),lp:location.pathname.slice(0,80)});localStorage.setItem('mf_atr',r);if(!localStorage.getItem('mf_atr1')||Date.now()-(JSON.parse(localStorage.getItem('mf_atr1')).t||0)>2592e6)localStorage.setItem('mf_atr1',r);}}catch(e){}
  // Navegador da equipe: abrir qualquer página com ?interno=1 desliga o Pixel e o envio ao servidor NESTE navegador (?interno=0 volta ao normal).
  try{const q=new URLSearchParams(location.search).get('interno');if(q==='1')localStorage.setItem('mf_interno','1');else if(q==='0')localStorage.removeItem('mf_interno');}catch(e){}
  let interno=false;try{interno=localStorage.getItem('mf_interno')==='1';}catch(e){}
  if(interno){const no=()=>{};window.MoveFlexPixel=Object.freeze({addToCart:no,initiateCheckout:no,addPaymentInfo:no,purchase:no});return;}
  const PIXEL_ID='1478223261133376';
  const API=String(window.MOVEFLEX_TRACK_API||'/api').replace(/\/$/,'');
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init',PIXEL_ID);
  const uuid=()=>window.crypto?.randomUUID?.()||'mf-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
  const cookie=n=>{const m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?decodeURIComponent(m[1]):'';};
  const store=(kind,k,v)=>{try{const s=kind==='s'?sessionStorage:localStorage;if(v===undefined)return s.getItem(k);s.setItem(k,v);}catch(e){return null;}};

  // Repassa o evento ao servidor. Espera (até ~1,5 s) o cookie _fbp aparecer para o evento do servidor sair com o mesmo identificador do navegador.
  // Identificador anônimo e estável do visitante (vai em hash para a Meta como external_id; vale como user_data mesmo sem e-mail).
  function vid(){let v=store('l','mf_vid');if(!v||!/^[A-Za-z0-9-]{16,64}$/.test(v)){v=(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));store('l','mf_vid',v);}return v;}
  function relay(evento,id,custom,user){
    let tries=0;
    const send=()=>{
      try{
        fetch(API+'/track',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},
          body:JSON.stringify({evento,id,url:location.href,fbp:cookie('_fbp'),fbc:cookie('_fbc'),vid:vid(),custom:custom||{},user:user||undefined})}).catch(()=>{});
      }catch(e){/* rastreamento nunca atrapalha a compra */}
    };
    const wait=()=>{if(cookie('_fbp')||++tries>7)send();else setTimeout(wait,200);};
    wait();
  }
  function track(nome,custom,user,id){
    id=id||uuid();
    try{window.fbq('track',nome,custom||{},{eventID:id});}catch(e){/* ok */}
    relay(nome,id,custom,user);
    return id;
  }

  // order: {value, currency:'BRL', items:[{id:'MF-M-E', quantity:1}]}
  function payload(order){
    if(!order||!Number.isFinite(order.value)||order.value<0||!/^[A-Z]{3}$/.test(order.currency)||!Array.isArray(order.items)||!order.items.length)return null;
    const items=order.items.map(item=>({id:String(item.id),quantity:Number(item.quantity)}));
    if(items.some(item=>!item.id||!Number.isInteger(item.quantity)||item.quantity<1))return null;
    const count=items.reduce((sum,item)=>sum+item.quantity,0);
    return {content_name:'Joelheira MoveFlex',content_category:'Joelheiras',content_type:'product',content_ids:items.map(item=>item.id),contents:items.map(item=>({...item,item_price:Math.round(order.value/count*100)/100})),num_items:count,value:order.value,currency:order.currency};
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
  window.MoveFlexPixel=Object.freeze({addToCart,initiateCheckout,addPaymentInfo,purchase});

  track('PageView');
  function ready(){
    if(document.getElementById('hero-title')&&document.getElementById('purchase-form')){
      const config=window.MOVEFLEX_CONFIG;
      const single=config?.packages?.find(pack=>pack.quantity===1);
      const data={content_name:'Joelheira MoveFlex',content_category:'Joelheiras',content_type:'product'};
      if(single&&Number.isFinite(single.price)){data.value=single.price;data.currency=config.currency;}
      track('ViewContent',data);
    }
  }
  if(document.readyState==='complete')ready();else document.addEventListener('DOMContentLoaded',ready,{once:true});
  document.addEventListener('click',event=>{const link=event.target.closest?.('a[href^="mailto:"]');if(link)contact();});
  document.addEventListener('submit',event=>{if(event.target.id==='contact-form'&&event.target.checkValidity())contact();},true);
})();
