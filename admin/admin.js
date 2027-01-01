/* PawSpots review queue, for staff only. The server checks the "admin" role on
 * every call; hiding the page here is just manners.
 */
document.addEventListener('DOMContentLoaded', function(){
'use strict';
const A = window.PawAccount;
if(!A) return;
const {api, esc, ago} = A;
const $ = id => document.getElementById(id);
let tab = 'subs', data = null, err = '', loadedFor;

function load(){ return api('GET', 'admin').then(d=>{ data = d; err = ''; }).catch(e=>{ err = e.message; }).then(render); }
const POLICY = {patio:'Patio or outdoor area only', full:'Inside and outside', offleash:'Off-leash area', unsure:'Not sure'};
const WHAT = {policy:'Dog policy changed', amenities:'Amenities wrong or missing', details:'Name, address or details', closed:'Permanently closed', notfriendly:'No longer dog-friendly', other:'Something else'};
const REASON = {spam:'Spam or advertising', harassment:'Harassment or hate', inappropriate:'Inappropriate photo or text', wrong_info:'Wrong or unsafe information', other:'Something else'};

const heldHtml = (kind, key, title, x, why) => `<div class="qitem">
      <h3>${esc(title)}</h3><dl><dt>When</dt><dd>${ago(x.at)}</dd><dt>Why held</dt><dd>${why}</dd>${x.body ? `<dt>Text</dt><dd>${esc(x.body)}</dd>` : ''}</dl>
      ${x.img ? `<img class="qimg" src="${esc(x.img)}" alt="Photo waiting for review">` : ''}
      <div class="qbtns"><button type="button" class="yes" data-kind="${kind}" data-key="${esc(key)}" data-ok="1">Publish</button><button type="button" class="no" data-kind="${kind}" data-key="${esc(key)}">Remove</button></div></div>`;

function render(){
  const u = A.user();
  if(!u || !u.staff || !data){
    $('tabs').innerHTML = '';
    $('queue').innerHTML = `<div class="empty"><b>${!A.booted ? 'Loading…' : !u ? 'Staff sign-in' : !u.staff ? 'This page is for PawSpots staff' : err || 'Loading…'}</b>${A.booted && !u ? '<button type="button" class="pa-btn primary" data-signin>Sign in</button>' : ''}</div>`;
    return;
  }
  const {subs, reports, posts, reviews} = data, held = posts.length + reviews.length;
  const n = {subs:subs.filter(s=>s.status==='pending').length, reports:reports.filter(r=>r.status==='open').length, held};
  $('tabs').innerHTML = [['subs','Spots and edits'],['held','Photos and held posts'],['reports','Reports']]
    .map(([k,l])=>`<button type="button" class="chip${tab===k?' on':''}" data-tab="${k}" aria-pressed="${tab===k}">${l}${n[k] ? ` (${n[k]})` : ''}</button>`).join('');
  let html = '';
  if(tab === 'subs') html = subs.map(s=>`<div class="qitem">
      <h3>${esc(s.name)} <span class="pa-pill ${A.STATUS[s.status][1]}">${A.STATUS[s.status][0]}</span></h3>
      <dl><dt>Kind</dt><dd>${s.kind==='new' ? 'New spot' : 'Edit to an existing listing'}</dd>
        <dt>From</dt><dd>${esc(s.by)} · ${ago(s.at)}</dd>
        <dt>City</dt><dd>${esc(s.city || '')}</dd>
        ${s.kind==='new' ? `<dt>Type</dt><dd>${esc(A.TYPE_LABELS[s.type] || s.type)}</dd>
          ${s.addr ? `<dt>Address</dt><dd>${esc(s.addr)}</dd>` : ''}
          <dt>Dogs allowed</dt><dd>${esc(POLICY[s.policy] || '')}</dd>
          ${s.amen && s.amen.length ? `<dt>Amenities</dt><dd>${esc(s.amen.join(', '))}</dd>` : ''}`
        : `<dt>Issue</dt><dd>${esc(WHAT[s.what] || '')}</dd>`}
        ${s.notes ? `<dt>Notes</dt><dd>${esc(s.notes)}</dd>` : ''}</dl>
      ${s.status==='pending' ? `<div class="qbtns"><button type="button" class="yes" data-kind="sub" data-key="${esc(s.key)}" data-ok="1">Approve</button><button type="button" class="no" data-kind="sub" data-key="${esc(s.key)}">Reject</button></div>` : ''}
    </div>`).join('');
  else if(tab === 'held') html = posts.map(p=>heldHtml('post', p.id, `Post by ${p.name}`, p, p.why === 'photo' ? 'Has a photo' : 'Contains a link'))
    .concat(reviews.map(r=>heldHtml('review', r.key, `Review of ${r.placeName} by ${r.name}`, r, 'Contains a link'))).join('');
  else html = reports.map(r=>`<div class="qitem">
      <h3>Report on ${esc(r.targetType)} <span class="pa-pill ${r.status==='open'?'pending':'ok'}">${r.status==='open'?'Open':'Resolved'}</span></h3>
      <dl><dt>About</dt><dd>${esc(r.label)}</dd>${r.content ? `<dt>What it says</dt><dd>${esc(r.content)}</dd>` : ''}<dt>Reason</dt><dd>${esc(REASON[r.reason] || r.reason)}</dd>${r.notes ? `<dt>Notes</dt><dd>${esc(r.notes)}</dd>` : ''}<dt>When</dt><dd>${ago(r.at)}</dd></dl>
      ${r.img ? `<img class="qimg" src="${esc(r.img)}" alt="Reported photo">` : ''}
      ${r.status==='open' ? `<div class="qbtns"><button type="button" class="no" data-kind="report" data-key="${esc(r.id)}" data-ok="1">Remove content</button><button type="button" data-kind="report" data-key="${esc(r.id)}">Dismiss report</button></div>` : ''}</div>`).join('');
  $('queue').innerHTML = html || `<div class="empty"><b>Nothing in this queue</b>${tab==='subs' ? 'Use "Add a spot" in the account menu, or "Suggest an edit" on any place, and it will land here.' : tab==='held' ? 'Posts with photos or links, and reviews with links, wait here before anyone else can see them.' : 'Reports on posts, comments and reviews show up here.'}</div>`;
}
$('tabs').addEventListener('click', e=>{ const b = e.target.closest('[data-tab]'); if(b){ tab = b.dataset.tab; render(); } });
const DONE = {sub:['Approved. The member gets their points; the map is updated separately.','Rejected'], post:['Published','Removed'], review:['Published','Removed'], report:['Content removed and report resolved','Report dismissed']};
$('queue').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  if('signin' in b.dataset){ A.openAuth({mode:'signin'}); return; }
  if(!b.dataset.kind) return;
  const ok = 'ok' in b.dataset;
  b.disabled = true;
  api('POST', 'admin', {kind:b.dataset.kind, key:b.dataset.key, ok}).then(load).then(()=>A.toast(DONE[b.dataset.kind][ok ? 0 : 1]))
    .catch(x=>{ b.disabled = false; A.toast(x.message); });
});
A.onChange(u=>{ const id = u && u.staff ? u.id : null; if(id !== loadedFor){ loadedFor = id; data = null; if(id) load(); } render(); });
render();
});
