/* PawSpots community board — DEMO BUILD.
 * Starter posts from the PawSpots team are defined below. Posts, comments and
 * paw reactions a visitor adds are kept in their own browser through
 * PawAccount.db (see account/account.js) and are visible to nobody else.
 */
document.addEventListener('DOMContentLoaded', function(){
'use strict';
const A = window.PawAccount;
if(!A) return;
const {db, esc, ago, uid, icons:I} = A;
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
const posts = () => db.get('posts', []);
const reactions = () => db.get('reactions', {});
const comments = () => db.get('comments', {});
const hidden = () => A.mine.get('hidden', []);
function allPosts(){
  const u = A.user(), hid = new Set(u ? hidden() : []);
  return STARTERS.concat(posts())
    // A held post is visible to its author only, until staff clear it.
    .filter(p => (p.status !== 'held' || (u && p.userId === u.id)) && p.status !== 'removed' && !hid.has(p.id));
}
const pawCount = id => (reactions()[id] || []).length;

/* ---------- render ---------- */
function postHtml(p){
  const u = A.user();
  const paws = reactions()[p.id] || [], mineOn = !!u && paws.includes(u.id);
  const cs = comments()[p.id] || [];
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
    ${p.status === 'held' ? '<p class="held">Held for a quick check by our team because it contains a link. Only you can see it for now.</p>' : ''}
    <div class="actions">
      <button type="button" class="act${mineOn?' on':''}" data-a="paw" aria-pressed="${mineOn}" aria-label="Give a paw. ${paws.length} so far">${I.paw(16)}<span>${paws.length || 'Paw'}</span></button>
      <button type="button" class="act" data-a="comments" aria-expanded="${open}">${I.chat}<span>${cs.length ? cs.length + (cs.length===1?' comment':' comments') : 'Comment'}</span></button>
      ${u && p.userId === u.id ? '<button type="button" class="act more" data-a="delete">Delete</button>'
        : p.team ? '' : '<button type="button" class="act more" data-a="report">Report</button>'}
    </div>
    ${open ? `<div class="comments">
      ${cs.map(c=>`<div class="comment"><span class="avatar" aria-hidden="true">${esc(c.name[0].toUpperCase())}</span><div class="bubble"><b>${esc(c.name)}</b><span>${ago(c.at)}</span><p>${esc(c.body)}</p></div></div>`).join('')}
      <form class="cform" data-a="cform"><label class="sr-only" for="cm-${esc(p.id)}">Add a comment</label><input id="cm-${esc(p.id)}" type="text" maxlength="500" placeholder="Add a comment…" autocomplete="off"><button type="submit">Send</button></form>
    </div>` : ''}
  </article>`;
}
function render(){
  let list = allPosts().filter(p => topic === 'all' || p.topic === topic);
  list.sort((a,b)=> (b.pinned?1:0)-(a.pinned?1:0) ||
    (sort === 'top' ? pawCount(b.id)-pawCount(a.id) : 0) || new Date(b.at)-new Date(a.at));
  $('feed').innerHTML = list.length ? list.map(postHtml).join('')
    : '<div class="empty"><b>Nothing here yet</b>Be the first to post in this topic.</div>';
  $('count').textContent = `${list.length} post${list.length===1?'':'s'}`;
  const u = A.user();
  $('c-avatar').textContent = u ? u.name[0].toUpperCase() : '?';
  drawPoints();
}
function drawPoints(){
  const u = A.user(), pt = A.points();
  const next = pt.total >= 150 ? null : pt.total >= 60 ? [150,'Top dog'] : pt.total >= 15 ? [60,'Trail buddy'] : [15,'Good dog'];
  $('points').innerHTML = u
    ? `<h2>Your paw points</h2><p><b>${pt.total}</b> · ${esc(pt.level)}</p>
       <div class="bar" role="img" aria-label="${next ? `${pt.total} of ${next[0]} points to ${next[1]}` : 'Top level reached'}"><i style="width:${next ? Math.min(100, pt.total/next[0]*100) : 100}%"></i></div>
       <p style="font-size:13px;margin:0">${next ? `${next[0]-pt.total} more to reach ${next[1]}. ` : 'You’re a top dog. '}Reviews earn 10, new spots 15, posts 5, comments 2.</p>`
    : `<h2>Earn paw points</h2><p>Post, comment, review places and add spots to level up from New pup to Top dog.</p><button type="button" class="pa-btn primary" id="pts-join">Join the community</button>`;
  const j = $('pts-join'); if(j) j.addEventListener('click', ()=>A.openAuth({mode:'signup'}));
}

/* ---------- chips, sort ---------- */
$('filters').innerHTML = [['all','All']].concat(Object.entries(TOPICS)).map(([k,l])=>`<button type="button" class="chip${k==='all'?' on':''}" data-t="${k}" aria-pressed="${k==='all'}">${l}</button>`).join('');
$('filters').addEventListener('click', e=>{
  const b = e.target.closest('[data-t]'); if(!b) return;
  topic = b.dataset.t;
  $('filters').querySelectorAll('.chip').forEach(c=>{ const on = c===b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  render();
});
[['sort-new','new'],['sort-top','top']].forEach(([id,v])=>$(id).addEventListener('click', ()=>{
  sort = v; $('sort-new').setAttribute('aria-pressed', String(v==='new')); $('sort-top').setAttribute('aria-pressed', String(v==='top')); render();
}));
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
  A.requireUser('Sign in to post on the community board.', u=>{
    const list = posts();
    if(list.filter(p=>p.userId===u.id && Date.now()-new Date(p.at) < 86400000).length >= 10){ err.textContent = 'You have reached today’s limit of 10 posts. See you tomorrow!'; return; }
    const held = A.hasLink(body);
    list.push({id:uid(), userId:u.id, name:u.name, dog:u.dogName, city:u.city, topic:$('c-topic').value, body, img:photo, at:new Date().toISOString(), status:held?'held':'published'});
    if(!db.set('posts', list)){ err.textContent = 'Your browser ran out of room to save this. Try a post without the photo.'; return; }
    $('c-text').value = ''; photo = null; $('c-file').value = ''; drawPreview();
    topic = 'all'; $('filters').querySelectorAll('.chip').forEach(c=>{ const on = c.dataset.t==='all'; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
    A.refresh();
    A.toast(held ? 'Posted, but held for a quick check because it has a link.' : 'Posted! +5 paw points');
  });
});

/* ---------- post actions ---------- */
$('feed').addEventListener('click', e=>{
  const b = e.target.closest('button[data-a]'); if(!b) return;
  const id = b.closest('.post').dataset.id, a = b.dataset.a;
  const p = allPosts().find(x=>x.id===id); if(!p) return;
  if(a === 'comments'){ openComments.has(id) ? openComments.delete(id) : openComments.add(id); render(); if(openComments.has(id)){ const i = $('cm-'+id); if(i) i.focus(); } }
  else if(a === 'paw') A.requireUser('Sign in to give this post a paw.', u=>{
    const r = reactions(), list = r[id] || [], i = list.indexOf(u.id);
    if(i >= 0) list.splice(i,1); else list.push(u.id);
    r[id] = list; db.set('reactions', r); render();
    const again = document.querySelector(`.post[data-id="${CSS.escape(id)}"] [data-a=paw]`); if(again) again.focus();
  });
  else if(a === 'delete'){
    if(b.dataset.armed){ db.set('posts', posts().filter(x=>x.id!==id)); A.refresh(); A.toast('Post deleted'); }
    else { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; }
  }
  else if(a === 'report') A.report('post', id, `this post by ${p.name}`);
});
$('feed').addEventListener('submit', e=>{
  const f = e.target.closest('form[data-a=cform]'); if(!f) return;
  e.preventDefault();
  const id = f.closest('.post').dataset.id, input = f.querySelector('input'), body = input.value.trim();
  if(body.length < 2) return;
  A.requireUser('Sign in to comment.', u=>{
    if(A.hasLink(body)){ A.toast('Links aren’t allowed in comments.'); return; }
    const c = comments(); (c[id] = c[id] || []).push({id:uid(), userId:u.id, name:u.name, body, at:new Date().toISOString()});
    if(!db.set('comments', c)){ A.toast('Your browser would not save that comment.'); return; }
    openComments.add(id); A.refresh();
    const i = $('cm-'+id); if(i) i.focus();
  });
});

$('prompt-text').textContent = prompt;
$('prompt-go').addEventListener('click', ()=>{ const t = $('c-text'); if(!t.value) t.value = prompt + '\n\n'; t.focus(); t.scrollIntoView({block:'center', behavior:'smooth'}); });
$('side-add').addEventListener('click', A.openAddSpot);

A.onChange(render);
render();
});
