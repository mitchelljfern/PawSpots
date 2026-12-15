/* PawSpots review queue — DEMO BUILD.
 * Reads the submissions, held posts and reports stored in this browser by
 * account/account.js and lets "staff" approve or reject them, to show the
 * moderation flow end to end. There is no staff sign-in in the demo.
 */
document.addEventListener('DOMContentLoaded', function(){
'use strict';
const A = window.PawAccount;
if(!A) return;
const {db, esc, ago} = A;
const $ = id => document.getElementById(id);
const NS = 'pawspots:demo:';
let tab = 'subs';

// Submissions are stored per member, so gather every member's list.
function subKeys(){ try{ return Object.keys(localStorage).filter(k=>k.startsWith(NS+'submissions:')).map(k=>k.slice(NS.length)); }catch(e){ return []; } }
function allSubs(){
  const names = Object.values(db.get('accounts', {})).reduce((m,u)=>(m[u.id]=u.name,m), {});
  return subKeys().flatMap(k=>db.get(k, []).map(s=>Object.assign({_k:k, by:names[k.split(':')[1]] || 'Member'}, s)))
    .sort((a,b)=>new Date(b.at)-new Date(a.at));
}
function setSub(k, id, status){ const list = db.get(k, []); const s = list.find(x=>x.id===id); if(s){ s.status = status; db.set(k, list); } }
const POLICY = {patio:'Patio or outdoor area only', full:'Inside and outside', offleash:'Off-leash area', unsure:'Not sure'};
const WHAT = {policy:'Dog policy changed', amenities:'Amenities wrong or missing', details:'Name, address or details', closed:'Permanently closed', notfriendly:'No longer dog-friendly', other:'Something else'};
const REASON = {spam:'Spam or advertising', harassment:'Harassment or hate', inappropriate:'Inappropriate photo or text', wrong_info:'Wrong or unsafe information', other:'Something else'};

function render(){
  const subs = allSubs(), reports = db.get('reports', []), held = db.get('posts', []).filter(p=>p.status==='held');
  const n = {subs:subs.filter(s=>s.status==='pending').length, reports:reports.filter(r=>r.status==='open').length, held:held.length};
  $('tabs').innerHTML = [['subs','Spots and edits'],['held','Held posts'],['reports','Reports']]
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
      ${s.status==='pending' ? `<div class="qbtns"><button type="button" class="yes" data-sub="${esc(s._k)}|${esc(s.id)}|approved">Approve</button><button type="button" class="no" data-sub="${esc(s._k)}|${esc(s.id)}|rejected">Reject</button></div>` : ''}
    </div>`).join('');
  else if(tab === 'held') html = held.map(p=>`<div class="qitem">
      <h3>Post by ${esc(p.name)}</h3><dl><dt>When</dt><dd>${ago(p.at)}</dd><dt>Why held</dt><dd>Contains a link</dd><dt>Text</dt><dd>${esc(p.body)}</dd></dl>
      <div class="qbtns"><button type="button" class="yes" data-post="${esc(p.id)}|published">Publish</button><button type="button" class="no" data-post="${esc(p.id)}|removed">Remove</button></div></div>`).join('');
  else html = reports.map(r=>`<div class="qitem">
      <h3>Report on ${esc(r.targetType)} <span class="pa-pill ${r.status==='open'?'pending':'ok'}">${r.status==='open'?'Open':'Resolved'}</span></h3>
      <dl><dt>About</dt><dd>${esc(r.label)}</dd><dt>Reason</dt><dd>${esc(REASON[r.reason] || r.reason)}</dd>${r.notes ? `<dt>Notes</dt><dd>${esc(r.notes)}</dd>` : ''}<dt>When</dt><dd>${ago(r.at)}</dd></dl>
      ${r.status==='open' ? `<div class="qbtns"><button type="button" class="no" data-rep="${esc(r.id)}|remove">Remove content</button><button type="button" data-rep="${esc(r.id)}|dismiss">Dismiss report</button></div>` : ''}</div>`).join('');
  $('queue').innerHTML = html || `<div class="empty"><b>Nothing in this queue</b>${tab==='subs' ? 'Use "Add a spot" in the account menu, or "Suggest an edit" on any place, and it will land here.' : tab==='held' ? 'Posts with links are held here before anyone else can see them.' : 'Reports filed on posts show up here.'}</div>`;
}
$('tabs').addEventListener('click', e=>{ const b = e.target.closest('[data-tab]'); if(b){ tab = b.dataset.tab; render(); } });
$('queue').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b) return;
  if(b.dataset.sub){ const [k,id,st] = b.dataset.sub.split('|'); setSub(k,id,st); A.toast(st==='approved' ? 'Approved. On the live system this adds it to the catalog.' : 'Rejected'); }
  else if(b.dataset.post){ const [id,st] = b.dataset.post.split('|'); const list = db.get('posts', []); const p = list.find(x=>x.id===id); if(p){ p.status = st; db.set('posts', list); } A.toast(st==='published' ? 'Published' : 'Removed'); }
  else if(b.dataset.rep){
    const [id,act] = b.dataset.rep.split('|'); const list = db.get('reports', []); const r = list.find(x=>x.id===id);
    if(r){ r.status = 'resolved';
      if(act==='remove' && r.targetType==='post'){ const ps = db.get('posts', []); const p = ps.find(x=>x.id===r.targetId); if(p){ p.status = 'removed'; db.set('posts', ps); } }
      db.set('reports', list); }
    A.toast(act==='remove' ? 'Content removed and report resolved' : 'Report dismissed');
  }
  A.refresh();
});
A.onChange(render);
render();
});
