/* "Contattaci per un preventivo": pulsante sempre visibile + modulo. Usato da sito.html e demo.html. */
(function(){
  var API='https://tsqxwhfdkqaychjdggvs.supabase.co/functions/v1/api',KEY='sb_publishable_AuehOlLIRjVW6EGPB8bCmA_PgxtrE3f';
  var src=document.currentScript&&document.currentScript.dataset.source||'sito';
  var t=function(x){return window.T?window.T(x):x};
  var css='.pv-fab{position:fixed;z-index:900;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 20px;border:0;border-radius:999px;background:var(--act,#7A1B2E);color:#fff;font:650 15px/1 var(--body,system-ui,sans-serif);box-shadow:0 12px 30px -10px rgba(0,0,0,.55);cursor:pointer}'+
    '.pv-fab:focus-visible{outline:2px solid #fff;outline-offset:3px}.pv-back{position:fixed;inset:0;z-index:950;margin:auto auto 12px;width:min(460px,calc(100% - 24px));max-width:none;height:fit-content;max-height:calc(100% - 24px);padding:0;border:0;background:transparent;color:inherit;overflow:visible}.pv-back::backdrop{background:rgba(10,5,6,.55)}.pv-back:not([open]){display:none}'+
    '@media(min-width:640px){.pv-back{margin:auto}}.pv-box{box-sizing:border-box;width:100%;max-width:460px;max-height:92vh;overflow:auto;background:var(--card,#fff);color:var(--ink,#111);border-radius:20px;padding:22px;box-shadow:0 30px 80px -20px rgba(0,0,0,.6);font:400 16px/1.5 var(--body,system-ui,sans-serif)}'+
    '.pv-box h3{font:500 26px/1.15 var(--head,Georgia,serif);margin:0 0 6px}.pv-box p{margin:0 0 12px;color:var(--ink2,#444)}.pv-box label{display:block;font-size:14px;font-weight:600;margin:10px 0 4px}'+
    '.pv-box input,.pv-box textarea{width:100%;box-sizing:border-box;min-height:46px;padding:10px 12px;border-radius:12px;border:1px solid var(--rule2,#ccc);background:var(--paper,#fff);color:inherit;font:inherit;font-size:16px}'+
    '.pv-row{display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}.pv-row button{min-height:48px;padding:0 20px;border-radius:12px;font:650 15px/1 var(--body,system-ui,sans-serif);cursor:pointer;border:1px solid var(--rule2,#ccc);background:transparent;color:inherit}'+
    '.pv-row .pv-ok{background:var(--act,#7A1B2E);border-color:transparent;color:#fff}.pv-hp{position:absolute;left:-9999px}.pv-msg{margin-top:10px;font-weight:600}';
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function open(){if(document.querySelector('.pv-back'))return;var d=document.createElement('dialog');d.className='pv-back';d.setAttribute('aria-labelledby','pv-t');
    d.innerHTML='<form class="pv-box" novalidate><h3 id="pv-t">'+t('Chiedi un preventivo')+'</h3><p>'+t('Dicci qualcosa della struttura: ti rispondiamo entro un giorno lavorativo con un prezzo su misura. Nessun impegno.')+'</p>'+
      '<label for="pv-n">'+t('Nome')+'</label><input id="pv-n" name="name" autocomplete="name" required>'+
      '<label for="pv-b">'+t('Nome dell\'attività')+'</label><input id="pv-b" name="business" autocomplete="organization">'+
      '<label for="pv-c">'+t('Email o telefono')+'</label><input id="pv-c" name="contact" autocomplete="email" required>'+
      '<label for="pv-s">'+t('Quante persone fanno i turni (circa)')+'</label><input id="pv-s" name="staff" type="number" inputmode="numeric" min="1" max="5000">'+
      '<label for="pv-m">'+t('Messaggio (facoltativo)')+'</label><textarea id="pv-m" name="message" rows="3"></textarea><input class="pv-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">'+
      '<div class="pv-msg" role="status"></div><div class="pv-row"><button type="button" class="pv-x">'+t('Chiudi')+'</button><button type="submit" class="pv-ok">'+t('Invia la richiesta')+'</button></div></form>';
    document.body.appendChild(d);d.showModal();var f=d.querySelector('form'),m=d.querySelector('.pv-msg'),close=function(){d.close()};d.addEventListener('close',function(){d.remove()});
    if('closedBy' in d)d.setAttribute('closedby','any');else d.addEventListener('click',function(e){if(e.target===d)close()});d.querySelector('.pv-x').onclick=close;setTimeout(function(){d.querySelector('#pv-n').focus()},30);
    f.onsubmit=function(e){e.preventDefault();var b=f.querySelector('.pv-ok'),x={action:'lead',source:src};new FormData(f).forEach(function(v,k2){x[k2]=v});if(window.LANG_CODE&&window.LANG_CODE!=='it')x.message='[lingua: '+window.LANG_CODE+'] '+(x.message||'');
      if(!x.name||String(x.name).trim().length<2){m.textContent=t('Scrivi il tuo nome.');return}if(!x.contact){m.textContent=t('Scrivi un\'email o un numero di telefono.');return}
      b.disabled=true;b.textContent=t('Invio…');fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify(x)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Invio non riuscito');return j})})
        .then(function(j){f.innerHTML='<h3>'+t('Richiesta inviata')+'</h3><p>'+esc((window.LANG&&window.LANG!=='it')?t('Grazie! Ti ricontattiamo presto.'):(j.message||'Grazie! Ti ricontattiamo presto.'))+'</p><div class="pv-row"><button type="button" class="pv-ok pv-x">'+t('Chiudi')+'</button></div>';f.querySelector('.pv-x').onclick=close})
        .catch(function(err){m.textContent=err.message+' '+t('Riprova tra poco.');b.disabled=false;b.textContent=t('Invia la richiesta')})}}
  window.apriPreventivo=open;
  function fab(){if(document.querySelector('.pv-fab'))return;var b=document.createElement('button');b.className='pv-fab';b.type='button';b.innerHTML='<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-4 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z"/></svg>'+t('Contattaci per un preventivo');b.onclick=open;document.body.appendChild(b)}
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-preventivo]');if(t){e.preventDefault();open()}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fab);else fab();
})();
