/* PawSpots community board.
 * Starter posts from the PawSpots team are defined below. Everything members
 * add comes from and goes to /api/* (netlify/functions/api.mjs).
 */
document.addEventListener('DOMContentLoaded', function(){
'use strict';
const A = window.PawAccount;
if(!A) return;
const {api, esc, ago, icons:I} = A;
const $ = id => document.getElementById(id);

const TOPICS = {photos:'Photos', questions:'Questions', tips:'Tips', meetups:'Meetups', spots:'Spot finds', lostfound:'Lost & found'};
const TEAM = {id:'team', name:'PawSpots Team'};
const day = n => new Date(Date.now() - n*86400000).toISOString();
/* Starters written by the team. Photos are the Wikimedia Commons images the
   map already uses, and carry the same credits. */
const STARTERS = [
  {id:'s-welcome', pinned:true, topic:'tips', at:day(0.2), title:'Welcome to the PawSpots community',
   body:'This is the place to talk all things dogs with other local owners: patio finds, trail reports, training wins, goofy photos.\n\nSay hi below and tell us your dog’s name and your favorite spot to take them.'},
  {id:'s-beach', topic:'photos', at:day(1), title:'Photo thread: beach days',
   body:'Huntington Dog Beach on a clear morning. Share your dog’s best beach face.',
   img:'../photos/huntington-dog-beach.jpg', alt:'Huntington Dog Beach looking north towards Bolsa Chica',
   credit:'Photo: Dicklyon · CC BY-SA 4.0 · Wikimedia Commons', creditUrl:'https://commons.wikimedia.org/wiki/File:Huntington_Dog_Beach_and_Bolsa_Chica.jpg'},
  {id:'s-patio', topic:'questions', at:day(2), title:'What is your go-to dog-friendly patio?',
   body:'We’re always adding to the map. Which patio treats your dog like a regular? Water bowls, shade and room between tables all count.'},
  {id:'s-pavement', topic:'tips', at:day(3), title:'Hot pavement: the seven-second check',
   body:'Before a summer walk, hold the back of your hand on the pavement for seven seconds. If it’s too hot for your hand, it’s too hot for paws. Walk early or late, stick to grass and shade, and carry water.'},
  {id:'s-rosie', topic:'photos', at:day(4), title:'Rosie’s Dog Beach regulars',
   body:'Long Beach’s off-leash stretch of sand. Who else goes?',
   img:'../photos/rosies-dog-beach.jpg', alt:'A bulldog on the sand at Rosie’s Dog Beach in Long Beach',
   credit:'Photo: Justin Rudd · CC BY-SA 3.0 · Wikimedia Commons', creditUrl:'https://commons.wikimedia.org/wiki/File:A_bulldog_at_Rosie%27s_Dog_Beach.jpg'},
  {id:'s-meetup', topic:'meetups', at:day(5), title:'Would you join a Saturday morning pack walk?',
   body:'We’re thinking about monthly meetups at dog-friendly parks and patios. Tell us your city and whether mornings or evenings work better.'}
].map(p=>Object.assign({userId:'team', name:TEAM.name, team:true}, p));

const PROMPTS = ['What is the funniest thing your dog did this week?', 'Show us your dog’s favorite nap spot.', 'Which trail would you recommend to a first-time hiker with a dog?', 'What treat does your dog lose their mind for?'];
const prompt = PROMPTS[Math.floor(Date.now()/ (7*86400000)) % PROMPTS.length];

let topic = 'all', sort = 'new', photo = null;
const openComments = new Set();

/* ---------- data ---------- */
let feed = {posts:[], comments:{}, paws:{}, mine:[]}, state = 'loading', fedFor;
function load(){
  return api('GET', 'feed').then(d=>{ feed = d; state = 'ready'; }).catch(()=>{ if(state === 'loading') state = 'failed'; }).then(render);
}
const allPosts = () => { const hid = A.hidden(); return STARTERS.concat(feed.posts).filter(p => !hid.has(p.id)); };
const pawCount = id => feed.paws[id] || 0;
const HELD = {photo:'Our team checks photos before everyone can see them. Only you can see this for now.', link:'Held for a quick check by our team because it contains a link. Only you can see it for now.'};

/* ---------- render ---------- */
function postHtml(p){
  const u = A.user();
  const paws = pawCount(p.id), mineOn = !!u && feed.mine.includes(p.id);
  const cs = feed.comments[p.id] || [];
  const open = openComments.has(p.id);
  return `<article class="post" data-id="${esc(p.id)}">
    <div class="post-head">
      <span class="avatar${p.team?' team':''}" aria-hidden="true">${p.team ? I.paw(18) : esc(p.name[0].toUpperCase())}</span>
      <div class="who"><b>${esc(p.name)}</b>${p.dog ? ` &amp; ${esc(p.dog)}` : ''}<span>${ago(p.at)}${p.city ? ' · ' + esc(p.city) : ''}</span></div>
      ${p.pinned ? '<span class="topic pin">Pinned</span>' : ''}<span class="topic">${TOPICS[p.topic] || 'General'}</span>
    </div>
    ${p.title ? `<h3>${esc(p.title)}</h3>` : ''}
    ${p.body ? `<p class="post-body">${esc(p.body)}</p>` : ''}
    ${p.img ? `<figure class="post-img"><img src="${esc(p.img)}" alt="${esc(p.alt || 'Photo shared by ' + p.name)}" loading="lazy" decoding="async">${p.credit ? `<figcaption><a href="${esc(p.creditUrl)}" target="_blank" rel="noopener">${esc(p.credit)}</a></figcaption>` : ''}</figure>` : ''}
    ${p.status === 'held' ? `<p class="held">${HELD[p.why] || HELD.link}</p>` : ''}
    <div class="actions">
      <button type="button" class="act${mineOn?' on':''}" data-a="paw" aria-pressed="${mineOn}" aria-label="Give a paw. ${paws} so far">${I.paw(16)}<span>${paws || 'Paw'}</span></button>
      <button type="button" class="act" data-a="comments" aria-expanded="${open}">${I.chat}<span>${cs.length ? cs.length + (cs.length===1?' comment':' comments') : 'Comment'}</span></button>
      ${u && p.userId === u.id ? '<button type="button" class="act more" data-a="delete">Delete</button>'
        : p.team ? '' : '<button type="button" class="act more" data-a="report">Report</button>'}
    </div>
    ${open ? `<div class="comments">
      ${cs.map(c=>`<div class="comment"><span class="avatar" aria-hidden="true">${esc(c.name[0].toUpperCase())}</span><div class="bubble"><b>${esc(c.name)}</b><span>${ago(c.at)}</span><p>${esc(c.body)}</p>${u && c.userId === u.id ? '' : `<button type="button" class="act more" data-a="creport" data-c="${esc(c.id)}" data-name="${esc(c.name)}">Report</button>`}</div></div>`).join('')}
      <form class="cform" data-a="cform"><label class="sr-only" for="cm-${esc(p.id)}">Add a comment</label><input id="cm-${esc(p.id)}" type="text" maxlength="500" placeholder="Add a comment…" autocomplete="off"><button type="submit">Send</button></form>
    </div>` : ''}
  </article>`;
}
function render(){
  const words = $('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hay = p => [p.title, p.body, p.name, p.dog, p.city].concat((feed.comments[p.id] || []).map(c=>c.body)).join(' ').toLowerCase();
  let list = allPosts().filter(p => (topic === 'all' || p.topic === topic) && (!words.length || (h => words.every(w => h.includes(w)))(hay(p))));
  $('qclear').hidden = !words.length;
  list.sort((a,b)=> (b.pinned?1:0)-(a.pinned?1:0) ||
    (sort === 'top' ? pawCount(b.id)-pawCount(a.id) : 0) || new Date(b.at)-new Date(a.at));
  $('feed').innerHTML = list.length ? list.map(postHtml).join('')
    : words.length ? '<div class="empty"><b>No posts match</b>Try another word or topic.</div>'
    : '<div class="empty"><b>Nothing here yet</b>Be the first to post in this topic.</div>';
  $('count').textContent = state === 'loading' ? 'Loading posts…' : state === 'failed' ? 'Member posts didn’t load. Refresh to try again.' : `${list.length} post${list.length===1?'':'s'}`;
  const u = A.user();
  $('c-avatar').textContent = u ? u.name[0].toUpperCase() : '?';
  drawPoints();
}
function drawPoints(){
  const u = A.user(), pt = A.points(), next = pt.next;
  $('points').innerHTML = u
    ? `<h2>Your paw points</h2><p><b>${pt.total}</b> · ${esc(pt.level)}</p>
       <div class="bar" role="img" aria-label="${next ? `${pt.total} of ${next.at} points to ${esc(next.name)}` : 'Top level reached'}"><i style="width:${next ? Math.min(100, pt.total/next.at*100) : 100}%"></i></div>
       <p style="font-size:13px;margin:0">${next ? `${next.at-pt.total} more to reach ${esc(next.name)}. ` : 'You’re a top dog. '}${A.EARN}</p>`
    : `<h2>Earn paw points</h2><p>Post, comment, review places and add spots to level up from New pup to Top dog.</p><button type="button" class="pa-btn primary" id="pts-join">Join the community</button>`;
  const j = $('pts-join'); if(j) j.addEventListener('click', ()=>A.openAuth({mode:'signup'}));
}

/* ---------- chips, sort ---------- */
const showTopic = t => { topic = t; $('filters').querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed', String(c.dataset.t === t))); };
$('filters').addEventListener('click', e=>{
  const b = e.target.closest('[data-t]'); if(!b) return;
  showTopic(b.dataset.t);
  render();
});
$('sort').addEventListener('change', e=>{ sort = e.target.value; render(); });
const q = $('q');
q.value = new URLSearchParams(location.search).get('q') || '';
q.addEventListener('input', render);
q.form.addEventListener('submit', e=>{ e.preventDefault(); q.blur(); });
$('qclear').addEventListener('click', ()=>{ q.value = ''; q.focus(); render(); });
$('c-topic').innerHTML = Object.entries(TOPICS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');

/* ---------- composer ---------- */
/* Photos are re-encoded in the browser: capped at 1280px and saved as JPEG,
   which also strips location and camera metadata before anything is stored. */
function shrink(file){
  return new Promise((resolve, reject)=>{
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Choose a JPEG, PNG or WebP photo.'));
    if(file.size > 15*1024*1024) return reject(new Error('That photo is over 15 MB. Choose a smaller one.'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = ()=>{
      const k = Math.min(1, 1280/Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = ()=>{ URL.revokeObjectURL(url); reject(new Error('That file could not be read as a photo.')); };
    img.src = url;
  });
}
function drawPreview(){
  $('c-preview').innerHTML = photo ? `<div class="preview"><img src="${photo}" alt="Photo to be posted"><button type="button" id="c-rm" aria-label="Remove photo">${I.close}</button></div>` : '';
  const rm = $('c-rm'); if(rm) rm.addEventListener('click', ()=>{ photo = null; $('c-file').value = ''; drawPreview(); });
}
$('c-file').addEventListener('change', e=>{
  const f = e.target.files[0]; if(!f) return;
  $('c-err').textContent = '';
  shrink(f).then(d=>{ photo = d; drawPreview(); }).catch(err=>{ $('c-err').textContent = err.message; e.target.value = ''; });
});
$('composer').addEventListener('submit', e=>{
  e.preventDefault();
  const body = $('c-text').value.trim(), err = $('c-err');
  err.textContent = '';
  if(body.length < 3 && !photo){ err.textContent = 'Write something or add a photo first.'; $('c-text').focus(); return; }
  A.requireUser('Sign in to post on the community board.', async ()=>{
    const btn = $('composer').querySelector('[type=submit]');
    if(btn.disabled) return;
    btn.disabled = true;
    try{
      const {post} = await api('POST', 'posts', {topic:$('c-topic').value, body, img:photo});
      $('c-text').value = ''; photo = null; $('c-file').value = ''; drawPreview();
      showTopic('all'); q.value = '';
      await load(); A.reload();
      A.toast(post.status === 'held' ? 'Posted. Our team will check it before everyone can see it.' : 'Posted! +5 paw points');
    }catch(x){ err.textContent = x.message; }
    finally{ btn.disabled = false; }
  });
});

/* ---------- post actions ---------- */
$('feed').addEventListener('click', e=>{
  const b = e.target.closest('button[data-a]'); if(!b) return;
  const id = b.closest('.post').dataset.id, a = b.dataset.a;
  const p = allPosts().find(x=>x.id===id); if(!p) return;
  if(a === 'comments'){ openComments.has(id) ? openComments.delete(id) : openComments.add(id); render(); if(openComments.has(id)){ const i = $('cm-'+id); if(i) i.focus(); } }
  else if(a === 'paw') A.requireUser('Sign in to give this post a paw.', ()=>{
    const on = !feed.mine.includes(id);
    const set = v=>{ feed.mine = feed.mine.filter(x=>x!==id).concat(v ? [id] : []); feed.paws[id] = Math.max(0, pawCount(id) + (v ? 1 : -1)); render(); };
    set(on);
    const again = document.querySelector(`.post[data-id="${CSS.escape(id)}"] [data-a=paw]`); if(again) again.focus();
    api('POST', 'paw', {id, on}).catch(x=>{ set(!on); A.toast(x.message); });
  });
  else if(a === 'delete'){
    if(b.dataset.armed){ b.disabled = true; api('DELETE', 'posts?id=' + id).then(load).then(()=>{ A.reload(); A.toast('Post deleted'); }).catch(x=>{ b.disabled = false; A.toast(x.message); }); }
    else { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; }
  }
  else if(a === 'creport') A.report('comment', id + '/' + b.dataset.c, `this comment by ${b.dataset.name}`);
  else if(a === 'report') A.report('post', id, `this post by ${p.name}`);
});
$('feed').addEventListener('submit', e=>{
  const f = e.target.closest('form[data-a=cform]'); if(!f) return;
  e.preventDefault();
  const id = f.closest('.post').dataset.id, input = f.querySelector('input'), body = input.value.trim();
  if(body.length < 2) return;
  A.requireUser('Sign in to comment.', async ()=>{
    if(A.hasLink(body)){ A.toast('Links aren’t allowed in comments.'); return; }
    try{ await api('POST', 'comments', {post:id, body}); }catch(x){ A.toast(x.message); return; }
    openComments.add(id); await load(); A.reload();
    const i = $('cm-'+id); if(i) i.focus();
  });
});

$('prompt-text').textContent = prompt;
$('prompt-go').addEventListener('click', ()=>{ const t = $('c-text'); if(!t.value) t.value = prompt + '\n\n'; t.focus(); t.scrollIntoView({block:'center', behavior:'smooth'}); });
$('side-add').addEventListener('click', A.openAddSpot);

// The feed marks your own paws and held posts, so it is fetched again when you sign in or out.
A.onChange(u=>{ const id = u ? u.id : null; if(A.booted && id !== fedFor){ fedFor = id; load(); } else render(); });
render();
});
