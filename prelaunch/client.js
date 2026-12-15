/* Public waitlist only. No authentication or workspace runtime. */
(() => {
  const form = document.querySelector('#waitlist-form');
  const email = document.querySelector('#waitlist-email');
  const consent = form.elements.consent;
  const submit = document.querySelector('#waitlist-submit');
  const status = document.querySelector('#waitlist-status');
  const notice = document.querySelector('#waitlist-notice');
  const challenge = document.querySelector('#waitlist-challenge');
  let mode = 'disabled', token = '', widget, busy = false, completed = false;
  const message = (text, kind = '') => { status.textContent = text; status.dataset.kind = kind; };
  const refresh = () => {
    email.disabled = consent.disabled = mode === 'disabled' || busy || completed;
    submit.disabled = mode === 'disabled' || busy || completed || (mode === 'live' && !token);
  };
  const showNotice = text => {
    const link = document.createElement('a');
    link.href = '#privacy'; link.textContent = 'Privacy notice';
    notice.replaceChildren(document.createTextNode(text + ' '), link);
  };
  const revealPrivacy = () => { document.querySelector('#privacy details').open = true; };
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href="#privacy"]');
    if (link) revealPrivacy();
    const button = e.target.closest('button[data-action="scroll"]');
    if (button) document.getElementById(button.dataset.value)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
  const locationNotice = () => { if(location.hash === '#privacy') revealPrivacy(); if(location.hash === '#confirmation') { message('If your email confirmation was accepted, no further action is needed.'); document.querySelector('#waitlist').scrollIntoView({behavior:'instant'}); } };
  locationNotice(); window.addEventListener('hashchange', locationNotice);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){
    const observer = new IntersectionObserver(entries => {
      for(const entry of entries) if(entry.isIntersecting){
        entry.target.classList.add('motion-arrived');
        observer.unobserve(entry.target);
      }
    }, {threshold:.12});
    document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
  }
  const init = async () => {
    try {
      const r = await fetch('/api/waitlist/config', {cache:'no-store', signal:AbortSignal.timeout(10000)});
      if (!r.ok) throw Error('unavailable');
      const data = await r.json();
      if(data.operator && data.contact) document.querySelector('#privacy-operator').textContent = 'Operator: ' + data.operator + '. Privacy enquiries: ' + data.contact + '.';
      if(data.retention) document.querySelector('#privacy-retention').textContent = data.retention;
      if(data.mode === 'demo'){
        mode = 'demo'; showNotice('Local preview only. Use a fictional .test email. No registration or email is sent.'); refresh(); return;
      }
      if(data.mode !== 'live' || !data.sitekey) throw Error('disabled');
      showNotice('Confirm your email to join. Unsubscribe whenever you wish.');
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => {
        try {
          widget = window.turnstile.render(challenge, {
            sitekey:data.sitekey, action:'quil_waitlist', theme:'dark', size:'flexible',
            callback:value=>{ token=value; message(''); refresh(); },
            'expired-callback':()=>{token=''; message('Verification expired. Please verify again.','error'); refresh();},
            'error-callback':()=>{token=''; message('Verification is unavailable. Please retry or refresh.','error');refresh();}
          });
          mode = 'live'; refresh();
        } catch { message('Verification could not load. Please refresh.','error'); }
      };
      script.onerror = () => message('Verification could not load. Please refresh.','error');
      document.head.append(script);
    } catch {
      showNotice('Registration is not open yet. Please check back soon.');
      refresh();
    }
  };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if(busy || completed || mode === 'disabled' || !form.reportValidity() || (mode === 'live' && !token)) return;
    const payload = {email:email.value, consent:consent.checked, website:form.elements.website.value, token};
    busy=true; refresh(); message('Submitting…');
    try{
      const r=await fetch('/api/waitlist',{method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
      const data=await r.json();
      if(!r.ok) throw Error(data.message || 'Please try again later.');
      completed=true; message(data.message); form.reset();
    } catch(error){ message(error.name==='TimeoutError'?'The request timed out. Please try again later.':(error.message==='Failed to fetch'?'Connection unavailable. Please try again.':error.message),'error'); }
    finally{
      busy=false; token='';
      if(widget!==undefined && !completed) window.turnstile.reset(widget);
      refresh();
    }
  });
  init();
})();