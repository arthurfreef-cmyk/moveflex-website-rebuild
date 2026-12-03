(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const menu=$('#mobile-menu'),toggle=$('.menu-toggle');
  function closeMenu(){if(!menu||!toggle)return;menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Abrir menu');}
  if(menu&&toggle){toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')==='true';menu.hidden=open;toggle.setAttribute('aria-expanded',String(!open));toggle.setAttribute('aria-label',open?'Abrir menu':'Fechar menu');});menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});}
  if($('#year'))$('#year').textContent=String(new Date().getFullYear());
  function buildContactURL(data){
    const subject='[MoveFlex] '+String(data.assunto||'Atendimento')+(data.pedido?' · Pedido '+String(data.pedido).trim():'');
    const body='Nome: '+String(data.nome||'').trim()+'\nE-mail para resposta: '+String(data.email||'').trim()+'\nPedido: '+(String(data.pedido||'').trim()||'Não informado')+'\n\n'+String(data.mensagem||'').trim();
    return 'mailto:hello@usemoveflex.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  }
  function buildTrackingURL(value){
    const code=String(value||'').replace(/\s+/g,'').toUpperCase();
    if(!/^[A-Z0-9-]{6,40}$/.test(code))throw new Error('Confira o código: use de 6 a 40 letras, números ou hífens.');
    return 'https://t.17track.net/pt#nums='+encodeURIComponent(code);
  }
  window.MoveFlexSupport=Object.freeze({buildContactURL,buildTrackingURL});
  const contact=$('#contact-form');
  if(contact)contact.addEventListener('submit',event=>{event.preventDefault();if(!contact.reportValidity())return;const data=Object.fromEntries(new FormData(contact));window.location.href=buildContactURL(data);});
  const tracking=$('#tracking-form');
  if(tracking)tracking.addEventListener('submit',event=>{event.preventDefault();const error=$('#tracking-error');error.hidden=true;try{const url=buildTrackingURL($('#tracking-code').value);window.open(url,'_blank','noopener,noreferrer');}catch(reason){error.textContent=reason.message;error.hidden=false;$('#tracking-code').focus();}});
})();
