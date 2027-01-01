/* PawSpots accounts.
 *
 * Sign-in is Netlify Identity (account/identity.js, loaded only when needed).
 * Everything a member saves goes to /api/* (netlify/functions/api.mjs). `me`
 * below is this page's copy of the signed-in member, filled from /api/me, so
 * the drawing code can stay synchronous.
 *
 * Shared by the map (index.html), /community/ and /admin/.
 */
(function(){
'use strict';

const ROOT = document.currentScript ? new URL('..', document.currentScript.src).pathname : '/';

/* ---------------------------------------------------------------- server */
let me = null;      // {user, favs:Set, hidden:Set, reviews:{}, submissions:[], points} or null
async function api(method, path, body){
  let res;
  try{
    res = await fetch('/api/' + path, {method, credentials:'same-origin',
      headers: body ? {'Content-Type':'application/json'} : {}, body: body ? JSON.stringify(body) : undefined});
  }catch(e){ throw new Error('We could not reach PawSpots. Check your connection and try again.'); }
  const data = await res.json().catch(()=>null);
  if(res.status === 401 && me){ me = null; emit(); }
  if(res.status === 429 && !(data && data.error)) throw new Error('That was a lot at once. Wait a minute and try again.');
  if(!res.ok || !data) throw new Error((data && data.error) || 'Something went wrong. Please try again.');
  return data;
}
let idLib = null;
const identity = () => idLib || (idLib = import(ROOT + 'account/identity.js').catch(e=>{ idLib = null; throw e; }));
async function loadMe(){
  const d = await api('GET', 'me');
  me = Object.assign(d, {favs:new Set(d.favs), hidden:new Set(d.hidden)});
  emit();
  return me.user;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
/* A place has no stable id (the importer numbers rows in CSV order), so saved
   spots and reviews key on name + city instead. */
const placeKey = p => slug(p.name) + '--' + slug(p.city);

function ago(iso){
  const s = Math.max(0, (Date.now() - new Date(iso).getTime())/1000);
  if(s < 60) return 'just now';
  if(s < 3600) return Math.floor(s/60) + 'm ago';
  if(s < 86400) return Math.floor(s/3600) + 'h ago';
  if(s < 86400*7) return Math.floor(s/86400) + 'd ago';
  return new Date(iso).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
}

/* Member text is held for review when it carries a link: on a real board
   that is where nearly all spam comes from. */
const hasLink = t => /(https?:\/\/|www\.|\.(com|net|org|io|ru|xyz|info|biz)(\/|\s|$))/i.test(t||'');

/* ---------------------------------------------------------------- icons */
const I = {
  user:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>',
  heart:(on,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.600-7.5 10.200-7.500 10.200z"/></svg>`,
  close:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  star:(on,s=22)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${on?'oklch(0.75 0.14 75)':'none'}" stroke="oklch(0.75 0.14 75)" stroke-width="2" aria-hidden="true"><path d="m12 2.5 2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.400 6.100 20.500l1.200-6.500L2.500 9.400l6.600-.9z"/></svg>`,
  paw:(s=16)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="12" cy="15.800" rx="5.100" ry="4.300"/><circle cx="5.900" cy="10.800" r="2.100"/><circle cx="9.900" cy="7.600" r="2.250"/><circle cx="14.100" cy="7.600" r="2.250"/><circle cx="18.100" cy="10.800" r="2.100"/></svg>`,
  rate:(on,s=16)=>`<span class="pa-paw${on?' on':''}">${I.paw(s)}</span>`,
  plus:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  chat:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  edit:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/></svg>'
};

/* ---------------------------------------------------------------- auth */
const listeners = new Set();
const Auth = {
  user(){ return me && me.user; },
  async signIn(email, password){ const id = await identity(); await id.login(email, password); return loadMe(); },
  // Resolves to the member, or null when they must confirm their email first.
  async signUp({name, dog, email, password}){
    const id = await identity();
    await id.signup(email, password, {full_name:name, dog_name:dog});
    return await id.getUser() ? loadMe() : null;
  },
  async signOut(){ me = null; emit(); try{ await (await identity()).logout(); }catch(e){} },
  async erase(){ await api('DELETE', 'me'); await Auth.signOut(); }
};
function emit(){ listeners.forEach(fn=>{ try{ fn(Auth.user()); }catch(e){ console.error(e); } }); }
// The sign-in service answers in its own words; these are the ones people hit.
function authError(e){
  const m = String(e && e.message || '');
  if(/not confirmed/i.test(m)) return 'Confirm your email first. We sent you a link when you signed up.';
  if(/invalid|no user found|incorrect|grant/i.test(m)) return 'That email and password don’t match.';
  if(/already|registered/i.test(m)) return 'There is already an account with that email. Sign in instead.';
  if(/rate limit|429/i.test(m)) return 'We just sent an email to that address. Check your inbox, or try again in 15 minutes.';
  if(/404|not configured|settings|import|module/i.test(m)) return 'Sign-in isn’t available right now. Please try again later.';
  return m || 'Something went wrong. Please try again.';
}
/* Runs `fn` with the submit button off, and shows a failure in the form. */
async function submitting(form, errEl, fn, say){
  const b = form.querySelector('[type=submit]');
  if(b.disabled) return;
  b.disabled = true; if(errEl) errEl.textContent = '';
  try{ await fn(); }
  catch(e){ const m = (say || (x=>x.message))(e); if(errEl) errEl.textContent = m; else toast(m); }
  finally{ b.disabled = false; }
}

/* ---------------------------------------------------------------- toast */
let toastEl = null, toastTimer = 0;
function toast(msg, ms=3800){
  if(!toastEl){
    toastEl = document.createElement('div');
    toastEl.className = 'pa-toast'; toastEl.setAttribute('role','status'); toastEl.setAttribute('aria-live','polite');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toastEl.classList.remove('show'), ms);
}

/* ---------------------------------------------------------------- modal */
let modal = null;   // {wrap, lastFocus, onClose}
function closeModal(){
  if(!modal) return;
  const m = modal; modal = null;
  m.wrap.remove();
  if(m.onClose) m.onClose();
  if(m.lastFocus && document.contains(m.lastFocus)) m.lastFocus.focus({preventScroll:true});
}
function openModal({title, html, wide, onMount, onClose}){
  const lastFocus = modal ? modal.lastFocus : document.activeElement;
  if(modal){ modal.wrap.remove(); modal = null; }
  const wrap = document.createElement('div');
  wrap.className = 'pa-wrap';
  wrap.innerHTML = `<div class="pa-back"></div>
    <div class="pa-modal${wide?' wide':''}" role="dialog" aria-modal="true" aria-labelledby="pa-title" tabindex="-1">
      <div class="pa-head"><h2 id="pa-title">${esc(title)}</h2><button type="button" class="pa-x" aria-label="Close">${I.close}</button></div>
      <div class="pa-body">${html}</div>
    </div>`;
  document.body.appendChild(wrap);
  modal = {wrap, lastFocus, onClose};
  wrap.querySelector('.pa-back').addEventListener('click', closeModal);
  wrap.querySelector('.pa-x').addEventListener('click', closeModal);
  const box = wrap.querySelector('.pa-modal');
  if(onMount) onMount(box);
  const first = box.querySelector('[autofocus],input:not([type=hidden]),textarea,select');
  (first || box).focus({preventScroll:true});
  return box;
}
/* Capture on window so an open modal owns Escape and Tab: the map page has its
   own handlers for the place panel underneath and must not see these. */
window.addEventListener('keydown', e=>{
  if(menuOpen() && e.key === 'Escape'){ e.stopPropagation(); closeMenu(true); return; }
  if(!modal) return;
  if(e.key === 'Escape'){ e.stopPropagation(); e.preventDefault(); closeModal(); return; }
  if(e.key === 'Tab'){
    e.stopPropagation();
    const f = [...modal.wrap.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')]
      .filter(el=>!el.disabled && el.offsetParent !== null);
    if(!f.length) return;
    const first = f[0], last = f[f.length-1];
    if(e.shiftKey && (document.activeElement === first || !modal.wrap.contains(document.activeElement))){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }
}, true);


/* ---------------------------------------------------------------- sign in */
let afterAuth = null;
function openAuth(opts={}){
  afterAuth = opts.then || null;
  let mode = opts.mode || 'signin';
  const box = openModal({title:'', html:'', onClose(){ afterAuth = null; }});
  function draw(){
    const up = mode === 'signup';
    box.querySelector('#pa-title').textContent = up ? 'Create your PawSpots account' : 'Sign in to PawSpots';
    box.querySelector('.pa-body').innerHTML = `
      ${opts.reason ? `<p class="pa-lede">${esc(opts.reason)}</p>` : `<p class="pa-lede">${up ? 'Save your favorite spots, leave reviews, add places and join the community.' : 'Welcome back. Pick up where you and your dog left off.'}</p>`}
      <div id="pa-social"></div>
      <form class="pa-form" id="pa-authform" novalidate>
        ${up ? `<label for="pa-name">Your name <span class="pa-opt">(shown on your reviews)</span></label><input id="pa-name" type="text" autocomplete="nickname" maxlength="40" placeholder="e.g. Sam">` : ''}
        <label for="pa-email">Email</label>
        <input id="pa-email" type="email" autocomplete="email" placeholder="you@example.com" required>
        <label for="pa-pass">Password</label>
        <input id="pa-pass" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'At least 8 characters' : ''}">
        ${up ? `<label for="pa-dog">Your dog's name <span class="pa-opt">(optional)</span></label><input id="pa-dog" type="text" maxlength="40" placeholder="e.g. Biscuit">` : ''}
        <p class="pa-err" id="pa-err" role="alert"></p>
        <button type="submit" class="pa-btn primary">${up ? 'Create account' : 'Sign in'}</button>
      </form>
      ${up ? '<p class="pa-sub">We never show your email to other members. You must be 13 or older to join.</p>' : '<p class="pa-switch"><button type="button" class="pa-link" id="pa-forgot">Forgot your password?</button></p>'}
      <p class="pa-switch">${up ? 'Already have an account?' : 'New to PawSpots?'} <button type="button" class="pa-link" id="pa-swap">${up ? 'Sign in' : 'Create an account'}</button></p>`;
    const err = box.querySelector('#pa-err'), val = id => box.querySelector(id).value.trim();
    const goodEmail = ()=>{
      if(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('#pa-email'))) return true;
      err.textContent = 'Enter a valid email address.'; box.querySelector('#pa-email').focus(); return false;
    };
    identity().then(id=>id.getSettings()).then(st=>{
      const el = box.querySelector('#pa-social');
      if(!st.providers.google || !el) return;
      el.innerHTML = '<button type="button" class="pa-btn pa-google">Continue with Google</button><p class="pa-or">or use your email</p>';
      el.firstChild.addEventListener('click', ()=>identity().then(id=>id.oauthLogin('google')));
    }).catch(()=>{});
    box.querySelector('#pa-swap').addEventListener('click', ()=>{ mode = up ? 'signin' : 'signup'; draw(); box.querySelector('input').focus(); });
    if(!up) box.querySelector('#pa-forgot').addEventListener('click', async ()=>{
      if(!goodEmail()) return;
      try{ await (await identity()).requestPasswordRecovery(val('#pa-email')); notice('Check your email', 'If there is an account for that address, we sent a link to choose a new password.'); }
      catch(e){ err.textContent = /404|not found/i.test(e.message) ? 'We could not send that email. Check the address.' : authError(e); }
    });
    box.querySelector('#pa-authform').addEventListener('submit', e=>{
      e.preventDefault();
      if(!goodEmail()) return;
      const email = val('#pa-email'), password = box.querySelector('#pa-pass').value;
      if(up && val('#pa-name').length < 2){ err.textContent = 'Tell us your name (at least 2 characters).'; box.querySelector('#pa-name').focus(); return; }
      if(password.length < (up ? 8 : 1)){ err.textContent = up ? 'Use at least 8 characters for your password.' : 'Enter your password.'; box.querySelector('#pa-pass').focus(); return; }
      submitting(e.currentTarget, err, async ()=>{
        const u = up ? await Auth.signUp({name:val('#pa-name'), dog:val('#pa-dog'), email, password}) : await Auth.signIn(email, password);
        if(!u){ notice('Check your email', `We sent a link to ${email}. Tap it to finish creating your account.`); return; }
        const next = afterAuth; afterAuth = null;
        closeModal();
        toast(up ? `Welcome to PawSpots, ${u.name}!` : `Welcome back, ${u.name}!`);
        if(next) next(u);
      }, authError);
    });
  }
  draw();
}
function notice(title, msg){
  openModal({title, html:`<p class="pa-lede">${esc(msg)}</p><button type="button" class="pa-btn primary" id="pa-ok">OK</button>`,
    onMount(b){ b.querySelector('#pa-ok').addEventListener('click', closeModal); }});
}
function openNewPassword(save){
  const box = openModal({title:'Choose a new password', html:`<form class="pa-form" id="pa-newpass" novalidate>
      <label for="np-pass">New password</label><input id="np-pass" type="password" autocomplete="new-password" placeholder="At least 8 characters">
      <p class="pa-err" id="np-err" role="alert"></p><button type="submit" class="pa-btn primary">Save password</button></form>`});
  box.querySelector('#pa-newpass').addEventListener('submit', e=>{
    e.preventDefault();
    const pass = box.querySelector('#np-pass').value, err = box.querySelector('#np-err');
    if(pass.length < 8){ err.textContent = 'Use at least 8 characters for your password.'; return; }
    submitting(e.currentTarget, err, async ()=>{ await save(pass); await loadMe(); closeModal(); toast('Password saved. You’re signed in.'); }, authError);
  });
}
/* Email links come back here with a token after the #. */
async function restoreSession(){
  const back = /(confirmation|recovery|invite|email_change|access)_token=|error=/.test(location.hash);
  if(!back && !/(^|; )nf_jwt=/.test(document.cookie)) return;
  const id = await identity();
  if(back){
    const from = location.hash;
    try{
      const r = await id.handleAuthCallback();
      if(location.hash === from) history.replaceState(null, '', location.pathname + location.search);
      if(r && r.type === 'invite'){ openNewPassword(p=>id.acceptInvite(r.token, p)); return; }
      if(r && r.type === 'recovery') openNewPassword(p=>id.updateUser({password:p}));
      if(r && r.type === 'confirmation') toast('Email confirmed. Welcome to PawSpots!');
    }catch(e){ history.replaceState(null, '', location.pathname + location.search); notice('That link didn’t work', 'It may have expired or been used already. Try signing in, or ask for a new link.'); return; }
  }
  if(await id.getUser()) await loadMe();
}
/* Run `fn` now if signed in, otherwise after the visitor signs in. */
function requireUser(reason, fn){
  const u = Auth.user();
  if(u) return fn(u);
  openAuth({reason, then:fn, mode:'signup'});
}

/* ---------------------------------------------------------------- points */
/* Worked out by the server from approved contributions: see standing() there. */
const NO_POINTS = {total:0, level:'New pup', next:{at:25, name:'Good dog'}, parts:{reviews:0, subs:0, posts:0, comments:0}, badges:[]};
const points = () => (me && me.points) || NO_POINTS;
const EARN = 'Written reviews earn 10, dog details add 5, being first doubles it. Approved spots earn 20, approved edits 10, posts 5, comments 2.';
const badgeHtml = b => { const got = b.have >= b.need;
  return `<li class="pa-badge${got?' got':''}"><span aria-hidden="true">${I.paw(20)}</span><b>${esc(b.name)}</b><small>${got ? 'Earned' : `${b.have} of ${b.need} ${esc(b.what)}`}</small></li>`; };

/* ---------------------------------------------------------------- profile */
function openProfile(){
  const u = Auth.user(); if(!u) return openAuth();
  const pt = points();
  const box = openModal({title:'Your profile', html:`
    <div class="pa-points"><span class="pa-avatar big">${esc(u.name[0].toUpperCase())}</span>
      <div><b>${esc(pt.level)}</b> · ${pt.total} paw points
        <div class="pa-sub">${pt.parts.reviews} review${pt.parts.reviews===1?'':'s'} · ${pt.parts.subs} spot suggestion${pt.parts.subs===1?'':'s'} · ${pt.parts.posts} post${pt.parts.posts===1?'':'s'} · ${pt.parts.comments} comment${pt.parts.comments===1?'':'s'}</div></div></div>
    <h3 class="pa-h3">${u.dogName ? esc(u.dogName) + '’s' : 'Your dog’s'} badges</h3>
    <ul class="pa-badges">${pt.badges.map(badgeHtml).join('')}</ul>
    <p class="pa-sub">${EARN}</p>
    <form class="pa-form" id="pa-profform" novalidate>
      <label for="pf-name">Your name</label><input id="pf-name" type="text" maxlength="40" value="${esc(u.name)}" required>
      <div class="pa-two">
        <div><label for="pf-dog">Dog's name</label><input id="pf-dog" type="text" maxlength="40" value="${esc(u.dogName)}" placeholder="Biscuit"></div>
        <div><label for="pf-breed">Breed</label><input id="pf-breed" type="text" maxlength="60" value="${esc(u.dogBreed)}" placeholder="Corgi mix"></div>
      </div>
      <label for="pf-city">Home city</label><input id="pf-city" type="text" maxlength="60" value="${esc(u.city)}" placeholder="Irvine">
      <label for="pf-bio">About you two <span class="pa-opt">(optional)</span></label><textarea id="pf-bio" maxlength="300" rows="3" placeholder="Loves patios, hates skateboards.">${esc(u.bio)}</textarea>
      <p class="pa-err" id="pf-err" role="alert"></p>
      <button type="submit" class="pa-btn primary">Save profile</button>
    </form>
    <p class="pa-switch"><button type="button" class="pa-link danger" id="pf-erase">Delete my account</button></p>
    `});
  box.querySelector('#pa-profform').addEventListener('submit', e=>{
    e.preventDefault();
    const name = box.querySelector('#pf-name').value.trim();
    if(name.length < 2){ box.querySelector('#pf-err').textContent = 'Your name needs at least 2 characters.'; return; }
    const v = id => box.querySelector(id).value.trim();
    submitting(e.currentTarget, box.querySelector('#pf-err'), async ()=>{
      const d = await api('PUT', 'me', {name, dogName:v('#pf-dog'), dogBreed:v('#pf-breed'), city:v('#pf-city'), bio:v('#pf-bio')});
      Object.assign(me.user, d.user); emit(); closeModal(); toast('Profile saved');
    });
  });
  let armed = false;
  box.querySelector('#pf-erase').addEventListener('click', e=>{
    const b = e.currentTarget;
    if(!armed){ armed = true; b.textContent = 'Tap again to delete your account, saved spots, reviews and posts for good'; return; }
    b.disabled = true; b.textContent = 'Deleting…';
    Auth.erase().then(()=>{ closeModal(); toast('Your account and everything in it was deleted'); })
      .catch(e=>{ b.disabled = false; armed = false; b.textContent = 'Delete my account'; toast(e.message); });
  });
}

/* ---------------------------------------------------------------- favorites */
const Favs = {
  all(){ return me ? [...me.favs] : []; },
  has(key){ return !!me && me.favs.has(key); },
  // Flips at once and puts it back if the server says no.
  async toggle(key){
    const on = !me.favs.has(key), set = v => { if(me){ v ? me.favs.add(key) : me.favs.delete(key); emit(); } };
    set(on);
    try{ await api('POST', 'favs', {place:key, on}); return on; }
    catch(e){ set(!on); throw e; }
  }
};

/* ---------------------------------------------------------------- reviews */
const TAGS = {staff:'Staff loved my dog', space:'Room to spread out', water:'Water bowls', shade:'Shady', big:'Good for big dogs', small:'Good for small dogs'};
const Reviews = {
  mine(key){ return (me && me.reviews[key]) || null; },
  shared:new Map(),                     // place key -> what everyone sees
  async load(key){ const d = await api('GET', 'reviews?place=' + key); Reviews.shared.set(key, d); return d; },
  async save(key, r){
    const d = await api('PUT', 'reviews', Object.assign({place:key}, r));
    me.reviews[key] = d.review; me.points = d.points;
    await Reviews.load(key).catch(()=>{}); emit();
    return d;
  },
  async remove(key){
    const d = await api('DELETE', 'reviews?place=' + key);
    delete me.reviews[key]; me.points = d.points;
    await Reviews.load(key).catch(()=>{}); emit();
  }
};

/* ---------------------------------------------------------------- submissions */
const TYPE_LABELS = {restaurant:'Restaurant', bar:'Bar', coffee:'Coffee shop', hotel:'Hotel', store:'Pet store', mall:'Mall or shop', park:'Dog park', beach:'Dog beach', trail:'Trail', other:'Something else'};
const AMEN_LABELS = {water:'Water bowls', menu:'Dog menu', treats:'Free treats', shade:'Shade', offleash:'Off-leash area', fenced:'Fully fenced', smalldog:'Small-dog area', beds:'Dog beds'};
const Subs = {
  all(){ return me ? me.submissions : []; },
  async add(s){ const d = await api('POST', 'submissions', s); me.submissions.unshift(d.submission); emit(); }
};

function openAddSpot(){
  requireUser('Sign in to add a dog-friendly spot. Our team reviews every submission before it appears on the map.', ()=>{
    const box = openModal({title:'Add a dog-friendly spot', wide:true, html:`
      <p class="pa-lede">Know a place that welcomes dogs? Tell us about it. <b>Every spot is checked by our team before it goes on the map.</b></p>
      <form class="pa-form" id="pa-spotform" novalidate>
        <label for="sp-name">Place name</label><input id="sp-name" type="text" maxlength="80" required placeholder="e.g. The Barking Bean">
        <div class="pa-two">
          <div><label for="sp-type">Type</label><select id="sp-type">${Object.entries(TYPE_LABELS).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></div>
          <div><label for="sp-city">City</label><input id="sp-city" type="text" maxlength="60" required placeholder="e.g. Costa Mesa"></div>
        </div>
        <label for="sp-addr">Street address <span class="pa-opt">(optional)</span></label><input id="sp-addr" type="text" maxlength="120" autocomplete="off">
        <label for="sp-policy">Where are dogs allowed?</label>
        <select id="sp-policy"><option value="patio">Patio or outdoor area only</option><option value="full">Inside and outside</option><option value="offleash">Off-leash area</option><option value="unsure">Not sure</option></select>
        <fieldset class="pa-checks"><legend>Dog amenities you saw</legend>
          ${Object.entries(AMEN_LABELS).map(([v,l])=>`<label><input type="checkbox" name="sp-amen" value="${v}"> ${l}</label>`).join('')}
        </fieldset>
        <label for="sp-notes">What makes it good for dogs?</label><textarea id="sp-notes" rows="3" maxlength="600" placeholder="Staff bring water bowls, shaded patio, pup cups on request…"></textarea>
        <p class="pa-err" id="sp-err" role="alert"></p>
        <button type="submit" class="pa-btn primary">Submit for review</button>
      </form>`});
    box.querySelector('#pa-spotform').addEventListener('submit', e=>{
      e.preventDefault();
      const v = id => box.querySelector(id).value.trim();
      const err = box.querySelector('#sp-err');
      if(v('#sp-name').length < 2){ err.textContent = 'Add the place name.'; box.querySelector('#sp-name').focus(); return; }
      if(v('#sp-city').length < 2){ err.textContent = 'Add the city.'; box.querySelector('#sp-city').focus(); return; }
      submitting(e.currentTarget, err, async ()=>{
        await Subs.add({kind:'new', name:v('#sp-name'), type:v('#sp-type'), city:v('#sp-city'), addr:v('#sp-addr'), policy:v('#sp-policy'),
          amen:[...box.querySelectorAll('[name=sp-amen]:checked')].map(c=>c.value), notes:v('#sp-notes')});
        openSubmissions('Thanks! Your spot is in the review queue. You earn 20 paw points if it’s approved.');
      });
    });
  });
}

function openSuggestEdit(place){
  requireUser('Sign in to suggest an edit. Our team reviews every change before it goes live.', ()=>{
    const box = openModal({title:'Suggest an edit', html:`
      <p class="pa-lede">Something wrong or out of date for <b>${esc(place.name)}</b>? Our team reviews every suggestion before the listing changes.</p>
      <form class="pa-form" id="pa-editform" novalidate>
        <label for="ed-what">What needs fixing?</label>
        <select id="ed-what"><option value="policy">Dog policy changed</option><option value="amenities">Amenities are wrong or missing</option><option value="details">Name, address or details</option><option value="closed">Permanently closed</option><option value="notfriendly">No longer dog-friendly</option><option value="other">Something else</option></select>
        <label for="ed-notes">Tell us what you saw</label><textarea id="ed-notes" rows="4" maxlength="600" required placeholder="e.g. Visited last weekend and dogs are now allowed inside too."></textarea>
        <p class="pa-err" id="ed-err" role="alert"></p>
        <button type="submit" class="pa-btn primary">Send to our team</button>
      </form>`});
    box.querySelector('#pa-editform').addEventListener('submit', e=>{
      e.preventDefault();
      const notes = box.querySelector('#ed-notes').value.trim();
      if(notes.length < 10){ box.querySelector('#ed-err').textContent = 'Add a sentence about what should change.'; return; }
      submitting(e.currentTarget, box.querySelector('#ed-err'), async ()=>{
        await Subs.add({kind:'edit', placeKey:placeKey(place), name:place.name, city:place.city, what:box.querySelector('#ed-what').value, notes});
        closeModal(); toast('Thanks! Your edit is with our team for review.');
      });
    });
  });
}

const STATUS = {pending:['Pending review','pending'], approved:['Approved','ok'], rejected:['Not accepted','no']};
function openSubmissions(flash){
  if(!Auth.user()) return openAuth();
  const list = Subs.all();
  openModal({title:'Your submissions', html:`
    ${flash ? `<p class="pa-flash" role="status">${esc(flash)}</p>` : ''}
    ${list.length ? `<ul class="pa-list">${list.map(s=>`<li>
        <div><b>${esc(s.name)}</b><span class="pa-pill ${STATUS[s.status][1]}">${STATUS[s.status][0]}</span></div>
        <div class="pa-sub">${s.kind==='new' ? 'New spot' : 'Edit'} · ${esc(s.city||'')} · ${ago(s.at)}</div>
        ${s.notes ? `<p>${esc(s.notes)}</p>` : ''}</li>`).join('')}</ul>`
      : `<div class="pa-empty"><b>Nothing submitted yet</b>Add a dog-friendly spot or suggest an edit to a listing and it will show up here with its review status.</div>`}
    <button type="button" class="pa-btn primary" id="pa-addmore">${I.plus} Add a spot</button>`,
    onMount(box){ box.querySelector('#pa-addmore').addEventListener('click', openAddSpot); }});
}

/* ---------------------------------------------------------------- reports */
function report(targetType, targetId, label){
  requireUser('Sign in to report something to our team.', ()=>{
    const box = openModal({title:'Report to our team', html:`
      <p class="pa-lede">Tell us what is wrong with ${esc(label)}. Reports are private.</p>
      <form class="pa-form" id="pa-repform" novalidate>
        <fieldset class="pa-checks one"><legend>Reason</legend>
          ${[['spam','Spam or advertising'],['harassment','Harassment or hate'],['inappropriate','Inappropriate photo or text'],['wrong_info','Wrong or unsafe information'],['other','Something else']]
            .map(([v,l],i)=>`<label><input type="radio" name="rp-reason" value="${v}"${i?'':' checked'}> ${l}</label>`).join('')}
        </fieldset>
        <label for="rp-notes">Anything to add? <span class="pa-opt">(optional)</span></label><textarea id="rp-notes" rows="2" maxlength="500"></textarea>
        <button type="submit" class="pa-btn primary">Send report</button>
      </form>`});
    box.querySelector('#pa-repform').addEventListener('submit', e=>{
      e.preventDefault();
      submitting(e.currentTarget, null, async ()=>{
        await api('POST', 'reports', {targetType, targetId, label, reason:box.querySelector('[name=rp-reason]:checked').value, notes:box.querySelector('#rp-notes').value.trim()});
        // The reporter stops seeing a post they reported straight away.
        if(targetType === 'post'){ me.hidden.add(targetId); emit(); }
        closeModal(); toast('Thanks. Our team will take a look.');
      });
    });
  });
}

/* ---------------------------------------------------------------- account menu */
let menuEl = null, menuBtn = null;
const menuOpen = () => !!(menuEl && menuEl.classList.contains('open'));
function closeMenu(refocus){
  if(!menuEl) return;
  menuEl.classList.remove('open'); menuBtn.setAttribute('aria-expanded','false');
  if(refocus) menuBtn.focus();
}
function drawAccountButton(){
  if(!menuBtn) return;
  const u = Auth.user();
  menuBtn.innerHTML = u ? `<span class="pa-avatar">${esc(u.name[0].toUpperCase())}</span>` : I.user;
  menuBtn.setAttribute('aria-label', u ? `Account menu for ${u.name}` : 'Sign in or create an account');
  menuBtn.classList.toggle('in', !!u);
  const favN = Favs.all().length, pend = Subs.all().filter(s=>s.status==='pending').length;
  const onMap = !!window.PawSpots;
  menuEl.innerHTML = (u
    ? `<div class="pa-menu-head"><b>${esc(u.name)}</b>${u.dogName ? ` &amp; ${esc(u.dogName)}` : ''}<span>${points().level} · ${points().total} paw points</span></div>
       <button type="button" role="menuitem" data-act="saved">${I.heart(false,16)} Saved spots${favN ? `<span class="pa-n">${favN}</span>` : ''}</button>
       <button type="button" role="menuitem" data-act="subs">${I.edit} Your submissions${pend ? `<span class="pa-n">${pend}</span>` : ''}</button>`
    : `<button type="button" role="menuitem" data-act="signin" class="strong">${I.user} Sign in</button>
       <button type="button" role="menuitem" data-act="signup">${I.paw()} Create an account</button>`)
    + `<button type="button" role="menuitem" data-act="add">${I.plus} Add a spot</button>
       <a role="menuitem" href="${ROOT}community/">${I.chat} Community</a>`
    + (onMap ? '' : `<a role="menuitem" href="${ROOT}">${I.paw()} Map</a>`)
    + (u ? `<hr><button type="button" role="menuitem" data-act="profile">${I.paw()} Profile and badges</button>
            ${u.staff ? `<a role="menuitem" href="${ROOT}admin/">${I.edit} Review queue</a>` : ''}
            <button type="button" role="menuitem" data-act="signout">Sign out</button>` : '');
}
function mountAccountButton(){
  const bar = document.querySelector('.topbar');
  if(!bar || menuBtn) return;
  const holder = document.createElement('div');
  holder.className = 'pa-acct';
  holder.innerHTML = `<button type="button" class="pa-acctbtn" aria-haspopup="menu" aria-expanded="false"></button><div class="pa-menu" role="menu"></div>`;
  bar.appendChild(holder);
  menuBtn = holder.firstChild; menuEl = holder.lastChild;
  menuBtn.addEventListener('click', ()=>{
    const open = !menuOpen();
    menuEl.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open));
    if(open){ const f = menuEl.querySelector('[role=menuitem]'); if(f) f.focus(); }
  });
  document.addEventListener('click', e=>{ if(menuOpen() && !holder.contains(e.target)) closeMenu(); });
  menuEl.addEventListener('keydown', e=>{
    if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...menuEl.querySelectorAll('[role=menuitem]')];
    const i = items.indexOf(document.activeElement);
    items[(i + (e.key==='ArrowDown'?1:-1) + items.length) % items.length].focus();
  });
  menuEl.addEventListener('click', e=>{
    const b = e.target.closest('[data-act]'); if(!b) return;
    closeMenu();
    const act = b.dataset.act;
    if(act === 'signin') openAuth({mode:'signin'});
    else if(act === 'signup') openAuth({mode:'signup'});
    else if(act === 'profile') openProfile();
    else if(act === 'subs') openSubmissions();
    else if(act === 'add') openAddSpot();
    else if(act === 'signout'){ Auth.signOut(); toast('Signed out'); }
    else if(act === 'saved'){
      if(window.PawSpots && mapHooks.showSaved) mapHooks.showSaved();
      else location.href = ROOT + '?saved=1';
    }
  });
  drawAccountButton();
}
listeners.add(drawAccountButton);

/* ---------------------------------------------------------------- map page */
/* index.html exposes window.PawSpots and fires two events; everything the
   account layer adds to the map hangs off those. */
const mapHooks = {};
function initMap(){
  const PS = window.PawSpots;
  if(!PS) return;
  let savedOnly = false;

  PS.extraFilter = p => !savedOnly || Favs.has(placeKey(p));

  // "Saved" chip in both chip rows.
  const chips = [];
  ['chipsrow','deskchips'].forEach(id=>{
    const row = document.getElementById(id); if(!row) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip pa-savedchip'; b.setAttribute('aria-pressed','false');
    b.innerHTML = I.heart(false,13) + 'Saved';
    b.addEventListener('click', ()=> setSaved(!savedOnly));
    const all = row.querySelector('.chip[data-type=""]');
    if(all) all.after(b); else row.appendChild(b);
    chips.push(b);
  });
  function setSaved(on){
    if(on && !Auth.user()){
      return openAuth({mode:'signup', reason:'Sign in to save your favorite spots and find them again in one tap.', then:()=>setSaved(true)});
    }
    savedOnly = on;
    chips.forEach(b=>{ b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.innerHTML = I.heart(on,13) + 'Saved'; });
    PS.renderList();
    if(on && !Favs.all().length) toast('No saved spots yet. Open a place and tap the heart to save it.');
  }
  mapHooks.showSaved = () => { PS.closeDetail && PS.closeDetail(); setSaved(true); PS.showList && PS.showList(); };

  // Hearts on list cards. A card is itself a <button>, so the heart there is
  // a marker only; the tappable heart is in the place panel.
  function markCards(){
    document.querySelectorAll('.card[data-id]').forEach(card=>{
      const p = PS.byId.get(+card.dataset.id); if(!p) return;
      const on = !!Auth.user() && Favs.has(placeKey(p));
      let m = card.querySelector('.pa-cardfav');
      if(on && !m){
        m = document.createElement('span'); m.className = 'pa-cardfav'; m.setAttribute('role','img'); m.setAttribute('aria-label','Saved');
        m.innerHTML = I.heart(true,13);
        const top = card.querySelector('.card-top'); if(top) top.appendChild(m);
      } else if(!on && m) m.remove();
    });
  }
  document.addEventListener('pawspots:list', markCards);

  // Place panel: save button, member review, suggest an edit.
  let current = null;
  function decorateDetail(){
    const p = current, d = document.getElementById('detail');
    if(!p || !d || !d.classList.contains('show')) return;
    const key = placeKey(p), u = Auth.user();

    const title = d.querySelector('.d-title');
    if(title){
      let fav = title.querySelector('.pa-fav');
      if(!fav){
        fav = document.createElement('button'); fav.type = 'button'; fav.className = 'pa-fav';
        fav.addEventListener('click', ()=>{
          requireUser(`Sign in to save ${current.name} to your favorites.`, ()=>{
            Favs.toggle(placeKey(current)).then(on=>{
              toast(on ? 'Saved to your spots' : 'Removed from your saved spots');
              if(savedOnly) PS.renderList();
            }).catch(e=>toast(e.message));
          });
        });
        title.appendChild(fav);
      }
      const on = !!u && Favs.has(key);
      fav.classList.toggle('on', on);
      fav.setAttribute('aria-pressed', String(on));
      fav.innerHTML = I.heart(on,17) + `<span>${on ? 'Saved' : 'Save'}</span>`;
    }

    const data = Reviews.shared.get(key), own = u ? Reviews.mine(key) : null;
    const score = d.querySelector('#d-paw');
    if(score) score.innerHTML = data && data.score != null
      ? `<span class="rate" aria-label="Paw score ${data.score} out of 5 from ${data.n} reviews">${I.rate(true,15)}<b>${data.score}</b></span> <span class="pa-sub">paw score (${data.n})</span>`
      : `<span class="unrated">${data && data.n ? `${data.n} paw review${data.n===1?'':'s'}` : 'No paw reviews yet'}</span>`;

    const sec = d.querySelector('#d-reviews');
    if(sec){
      const card = (r, isOwn)=>`<div class="pa-review">
             <div class="pa-rhead"><span class="pa-avatar">${esc(r.name[0].toUpperCase())}</span>
               <div><b>${esc(r.name)}</b>${r.dog ? ` <span class="pa-sub">with ${esc(r.dog)}</span>` : ''}${r.first ? ' <span class="pa-pill">First sniff</span>' : ''}
                 <div class="pa-stars"><span role="img" aria-label="${r.rating} out of 5 paws">${[1,2,3,4,5].map(n=>I.rate(n<=r.rating,15)).join('')}</span><span class="pa-sub">${ago(r.at)}</span></div></div></div>
             ${r.body ? `<p>${esc(r.body)}</p>` : ''}
             ${r.tags.length ? `<div class="pa-tags">${r.tags.map(t=>`<span>${TAGS[t]}</span>`).join('')}</div>` : ''}
             ${r.status === 'held' ? '<p class="pa-held">Held for a quick check by our team because it contains a link. Only you can see it for now.</p>' : ''}
             ${r.status === 'removed' ? '<p class="pa-held">Our team took this review down. Only you can see it.</p>' : ''}
             <div class="pa-ractions">${isOwn ? '<button type="button" class="pa-link" data-r="edit">Edit</button><button type="button" class="pa-link danger" data-r="del">Delete</button>'
               : `<button type="button" class="pa-link pa-quiet" data-r="report" data-uid="${esc(r.uid)}" data-name="${esc(r.name)}">Report</button>`}</div>
           </div>`;
      const list = data ? data.reviews : [], others = list.filter(r=>!u || r.uid !== u.id), listed = own && list.find(r=>r.uid === u.id);
      const top = data ? Object.entries(data.tags).filter(([,n])=>n >= 2).sort((a,b)=>b[1]-a[1]).slice(0,4) : [];
      const write = '<button type="button" class="pa-btn primary" data-r="write">Write a review</button>';
      sec.innerHTML = '<h3>Paw reviews</h3>'
        + (top.length ? `<div class="pa-tags">${top.map(([t,n])=>`<span>${TAGS[t]} (${n})</span>`).join('')}</div>` : '')
        + (own ? card(Object.assign({}, own, {name:u.name, dog:u.dogName, first:!!(listed && listed.first)}), true) : '')
        + others.map(r=>card(r, false)).join('')
        + (own ? '' : others.length ? write
          : !data ? '<p class="pa-sub">Loading reviews…</p>'
          : data.failed ? `<div class="pa-empty tight"><b>Reviews didn’t load</b>Close this place and open it again to retry.</div>`
          : `<div class="pa-empty tight"><b>Be the first to sniff it out</b>The first review gets the First sniff credit and double paw points.${write}</div>`);
      sec.onclick = e=>{
        const b = e.target.closest('[data-r]'); if(!b) return;
        if(b.dataset.r === 'del'){ b.disabled = true; Reviews.remove(key).then(()=>toast('Review deleted')).catch(x=>{ b.disabled = false; toast(x.message); }); }
        else if(b.dataset.r === 'report') report('review', key + '/' + b.dataset.uid, `the review of ${p.name} by ${b.dataset.name}`);
        else openReview(p);
      };
    }

    if(!d.querySelector('.pa-suggest')){
      const acts = d.querySelector('.d-actions');
      if(acts){
        const s = document.createElement('button'); s.type = 'button'; s.className = 'pa-suggest';
        s.innerHTML = I.edit + ' Something wrong? Suggest an edit';
        s.addEventListener('click', ()=>openSuggestEdit(current));
        acts.after(s);
      }
    }
  }
  document.addEventListener('pawspots:detail', e=>{ current = e.detail.place; decorateDetail();
    const key = placeKey(current);
    Reviews.load(key).catch(()=>{ if(!Reviews.shared.has(key)) Reviews.shared.set(key, {n:0, score:null, tags:{}, reviews:[], failed:true}); }).then(decorateDetail); });
  listeners.add(()=>{ markCards(); decorateDetail(); if(savedOnly && !Auth.user()) setSaved(false); });

  function openReview(p){
    requireUser(`Sign in to review ${p.name}.`, ()=>{
      const key = placeKey(p), prev = Reviews.mine(key);
      let rating = prev ? prev.rating : 0;
      const box = openModal({title: prev ? 'Edit your review' : 'Write a review', html:`
        <p class="pa-lede">How dog-friendly was <b>${esc(p.name)}</b>?</p>
        <form class="pa-form" id="pa-revform" novalidate>
          <div class="pa-starpick" role="radiogroup" aria-label="Your rating">
            ${[1,2,3,4,5].map(n=>`<button type="button" role="radio" aria-checked="false" data-n="${n}" aria-label="${n} paw${n>1?'s':''}"></button>`).join('')}
          </div>
          <fieldset class="pa-checks"><legend>What was it like? <span class="pa-opt">(+5 points with a written review)</span></legend>
            ${Object.entries(TAGS).map(([v,l])=>`<label><input type="checkbox" name="rv-tag" value="${v}"${prev && prev.tags.includes(v) ? ' checked' : ''}> ${l}</label>`).join('')}
          </fieldset>
          <label for="rv-body">Your review <span class="pa-opt">(optional)</span></label>
          <textarea id="rv-body" rows="5" maxlength="2000" placeholder="Where did you sit? Was there water, shade, space between tables? How did the staff treat your dog?">${prev ? esc(prev.body) : ''}</textarea>
          <p class="pa-sub">Members earn paw points for reviews, and a low score earns the same as a high one. Please don’t review your own business.</p>
          <p class="pa-err" id="rv-err" role="alert"></p>
          <button type="submit" class="pa-btn primary">${prev ? 'Save changes' : 'Post review'}</button>
        </form>`});
      const stars = [...box.querySelectorAll('.pa-starpick button')];
      const paint = ()=>stars.forEach(b=>{ const n = +b.dataset.n; b.innerHTML = I.rate(n<=rating,32); b.setAttribute('aria-checked', String(n===rating)); b.tabIndex = (n===rating || (!rating && n===1)) ? 0 : -1; });
      stars.forEach(b=>{
        b.addEventListener('click', ()=>{ rating = +b.dataset.n; paint(); });
        b.addEventListener('keydown', e=>{
          const d = (e.key==='ArrowRight'||e.key==='ArrowUp') ? 1 : (e.key==='ArrowLeft'||e.key==='ArrowDown') ? -1 : 0;
          if(!d) return; e.preventDefault();
          rating = Math.min(5, Math.max(1, (rating||0) + d)); paint(); stars[rating-1].focus();
        });
      });
      paint();
      box.querySelector('#pa-revform').addEventListener('submit', e=>{
        e.preventDefault();
        const body = box.querySelector('#rv-body').value.trim(), err = box.querySelector('#rv-err');
        if(!rating){ err.textContent = 'Pick 1 to 5 paws.'; stars[0].focus(); return; }
        if(body && body.length < 10){ err.textContent = 'Write at least a sentence (10 characters), or leave it blank.'; box.querySelector('#rv-body').focus(); return; }
        const before = points().total;
        submitting(e.currentTarget, err, async ()=>{
          const d = await Reviews.save(key, {rating, body, tags:[...box.querySelectorAll('[name=rv-tag]:checked')].map(c=>c.value)});
          const won = d.points.total - before;
          closeModal();
          toast(d.review.status === 'held' ? 'Saved. Our team will check the link before others see it.'
            : d.first ? `First sniff! You’re the first to review ${p.name}. +${won} paw points` : prev ? 'Review updated' : `Thanks for the review! +${won} paw points`);
        });
      });
    });
  }

  // "Add a spot" invitation at the foot of the list.
  const body = document.getElementById('sheetbody');
  if(body){
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'pa-addspot';
    add.innerHTML = `<span aria-hidden="true">${I.plus}</span><span><b>Know a spot we're missing?</b> Add it and our team will review it.</span>`;
    add.addEventListener('click', openAddSpot);
    body.appendChild(add);
  }

  markCards();
  mapHooks.boot = ()=>{ if(new URLSearchParams(location.search).get('saved') && Auth.user()) mapHooks.showSaved(); };
}

/* ---------------------------------------------------------------- boot */
const API = window.PawAccount = {
  api, esc, ago, slug, placeKey, hasLink, icons:I, points, EARN,
  user:()=>Auth.user(), hidden:()=>me ? me.hidden : new Set(), reload:()=>loadMe().catch(()=>{}), onChange:fn=>{ listeners.add(fn); }, refresh:emit,
  requireUser, openAuth, openProfile, openAddSpot, openSubmissions, openModal, closeModal,
  report, toast, STATUS, TYPE_LABELS
};
function boot(){
  mountAccountButton(); initMap();
  API.ready = restoreSession().catch(e=>console.error(e)).then(()=>{ API.booted = true; emit(); if(mapHooks.boot) mapHooks.boot(); });
}
// index.html builds window.PawSpots inside its own DOMContentLoaded handler,
// so wait one task for it.
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ()=>setTimeout(boot, 0));
else setTimeout(boot, 0);
})();
