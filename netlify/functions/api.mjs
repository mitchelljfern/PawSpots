/* PawSpots member API: accounts, saved spots, reviews, submissions, the
 * community board and the staff queue.
 *
 * Sign-in is Netlify Identity. Data is Netlify Blobs, one key per record:
 * nothing is ever a shared list or a counter, so two people writing at once
 * cannot overwrite each other. Totals (points, paw score) are worked out on read.
 *
 *   user/<uid>                 profile (never holds the email address)
 *   fav/<uid>/<place>          saved spot
 *   rev/<place>/<uid>          review            ur/<uid>/<place>  its index
 *   first/<place>              uid that reviewed the place first
 *   sub/<uid>/<id>             new spot or edit
 *   post/<id>  img/<id>        community post and its photo   up/<uid>/<id> index
 *   com/<post>/<id>            comment           uc/<uid>/<post>~<id>  index
 *   paw/<post>/<uid>           reaction
 *   rep/<id>                   report            hid/<uid>/<post>  hidden post
 */
import { getStore } from '@netlify/blobs';
import { getUser, admin } from '@netlify/identity';
// Written by tools/build-site.mjs from the catalog: place key -> [name, type].
import PLACES from '../places.json' with { type: 'json' };

const TYPES = ['restaurant','bar','coffee','hotel','store','mall','park','beach','trail','other'];
const AMEN = ['water','menu','treats','shade','offleash','fenced','smalldog','beds'];
const TOPICS = ['photos','questions','tips','meetups','spots','lostfound'];
const TAGS = ['staff','space','water','shade','big','small'];
const WHAT = ['policy','amenities','details','closed','notfriendly','other'];
const REASONS = ['spam','harassment','inappropriate','wrong_info','other'];
const PLACE = { test: k => typeof k === 'string' && Object.hasOwn(PLACES, k) };
const ID = /^[a-z0-9]{10,24}$/, UID = /^[A-Za-z0-9-]{8,64}$/;
const STARTER = /^s-[a-z]{2,20}$/;
const DAY = 86400000;

class Fail extends Error { constructor(status, msg){ super(msg); this.status = status; } }
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const text = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const pick = (v, list, fb) => list.includes(v) ? v : fb;
const picks = (v, list) => Array.isArray(v) ? list.filter(x => v.includes(x)) : [];
const hasLink = t => /(https?:\/\/|www\.|\.(com|net|org|io|ru|xyz|info|biz)(\/|\s|$))/i.test(t || '');
// Time first, so keys sort oldest to newest and carry their own date.
const newId = () => Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const idTime = id => parseInt(id.slice(0, 9), 36);

/* ------------------------------------------------------------ store helpers */
const wrap = s => ({
  get: k => s.get(k, { type: 'json' }),
  raw: k => s.get(k, { type: 'arrayBuffer' }),
  set: (k, v) => s.setJSON(k, v),
  setRaw: (k, v) => s.set(k, v),
  claim: async (k, v) => (await s.setJSON(k, v, { onlyIfNew: true })).modified,
  del: k => s.delete(k),
  async tails(prefix){ return (await s.list({ prefix })).blobs.map(b => b.key.slice(prefix.length)); },
  async all(prefix, keep){
    let t = await this.tails(prefix);
    if(keep) t = keep(t);
    return (await Promise.all(t.map(async k => { const v = await this.get(prefix + k); return v && Object.assign(v, { _k: k }); }))).filter(Boolean);
  },
});

/* ------------------------------------------------------------ member data */
function publicProfile(u){ return { id: u.id, name: u.name, dogName: u.dogName, dogBreed: u.dogBreed, city: u.city, bio: u.bio, joined: u.joined }; }
async function profile(db, who){
  let u = await db.get('user/' + who.id);
  if(!u){
    const m = who.userMetadata || {};
    u = { id: who.id, name: text(m.full_name || m.name, 40) || 'PawSpots member', dogName: text(m.dog_name, 40), dogBreed: '', city: '', bio: '', joined: new Date().toISOString() };
    await db.set('user/' + who.id, u);
  }
  return u;
}
export function reviewPoints(r, first){
  if(r.status !== 'published') return 0;
  const base = r.body ? 10 + (r.tags.length ? 5 : 0) : 2;
  return first ? base * 2 : base;
}
export const LEVELS = [[300,'Top dog'],[100,'Trail buddy'],[25,'Good dog'],[0,'New pup']];
const BADGES = [
  ['beach','Beach Bum','beach reviews',['beach']], ['patio','Patio Pup','restaurant and bar reviews',['restaurant','bar','coffee']],
  ['trail','Trail Tail','trail reviews',['trail']], ['park','Park Regular','dog park reviews',['park']],
  ['hotel','Jet-set Pup','hotel reviews',['hotel']], ['shop','Shop Hound','shop reviews',['store','mall']]];
async function standing(db, uid){
  const [revs, subs, posts, comments] = await Promise.all([
    db.all(`ur/${uid}/`), db.all(`sub/${uid}/`),
    db.tails(`up/${uid}/`).then(ids => Promise.all(ids.map(id => db.get('post/' + id)))), db.tails(`uc/${uid}/`)]);
  const firsts = await Promise.all(revs.map(async r => (await db.get('first/' + r.place))?.uid === uid));
  const live = revs.filter(r => r.status === 'published');
  const okPosts = posts.filter(p => p && p.status === 'published').length;
  const okSubs = subs.filter(s => s.status === 'approved');
  const total = revs.reduce((n, r, i) => n + reviewPoints(r, firsts[i]), 0)
    + okSubs.reduce((n, s) => n + (s.kind === 'new' ? 20 : 10), 0) + okPosts * 5 + comments.length * 2;
  const sniffs = revs.filter((r, i) => r.status === 'published' && firsts[i]).length;
  const at = LEVELS.findIndex(l => total >= l[0]);
  const badges = BADGES.map(([id, name, what, types]) => ({ id, name, what, need: 3, have: live.filter(r => types.includes(r.type)).length }));
  badges.push({ id: 'first', name: 'First Sniff', what: 'places reviewed first', need: 1, have: sniffs },
              { id: 'scout', name: 'Scout', what: 'approved new spots', need: 1, have: okSubs.filter(s => s.kind === 'new').length });
  return { reviews: revs, subs, points: { total, level: LEVELS[at][1], next: at ? { at: LEVELS[at - 1][0], name: LEVELS[at - 1][1] } : null,
    parts: { reviews: live.length, subs: okSubs.length, posts: okPosts, comments: comments.length }, badges } };
}
const overLimit = (ids, n) => ids.filter(i => idTime(i) > Date.now() - DAY).length >= n;

/* ------------------------------------------------------------ routes */
const R = {};
R['GET me'] = async ({ db, who }) => {
  const [u, favs, hidden, st] = await Promise.all([profile(db, who), db.tails(`fav/${who.id}/`), db.tails(`hid/${who.id}/`), standing(db, who.id)]);
  return { user: { ...publicProfile(u), staff: who.staff }, favs, hidden, points: st.points,
    reviews: Object.fromEntries(st.reviews.map(r => [r.place, r])), submissions: st.subs.sort((a, b) => b.at.localeCompare(a.at)) };
};
R['PUT me'] = async ({ db, who, body }) => {
  const u = await profile(db, who), name = text(body.name, 40);
  if(name.length < 2) throw new Fail(400, 'Your name needs at least 2 characters.');
  Object.assign(u, { name, dogName: text(body.dogName, 40), dogBreed: text(body.dogBreed, 60), city: text(body.city, 60), bio: text(body.bio, 300) });
  await db.set('user/' + who.id, u);
  return { user: publicProfile(u) };
};
R['DELETE me'] = async ({ db, who }) => {
  const id = who.id;
  for(const place of await db.tails(`ur/${id}/`)) await dropReview(db, place, id);
  for(const p of await db.tails(`up/${id}/`)) await dropPost(db, p);
  for(const k of await db.tails(`uc/${id}/`)) await db.del('com/' + k.replace('~', '/'));
  // Paw reactions are keyed by post, so they have to be looked for.
  for(const k of await db.tails('paw/')) if(k.endsWith('/' + id)) await db.del('paw/' + k);
  for(const pre of ['fav', 'sub', 'hid', 'uc']) for(const k of await db.tails(`${pre}/${id}/`)) await db.del(`${pre}/${id}/${k}`);
  await db.del('user/' + id);
  await admin.deleteUser(id);
  return { ok: true };
};
R['POST favs'] = async ({ db, who, body }) => {
  if(!PLACE.test(body.place)) throw new Fail(400, 'Unknown place.');
  const k = `fav/${who.id}/${body.place}`;
  if(body.on) await db.set(k, { at: new Date().toISOString() }); else await db.del(k);
  return { ok: true };
};

/* reviews */
R['GET reviews'] = async ({ db, url }) => {
  const place = url.searchParams.get('place') || '';
  if(!PLACE.test(place)) throw new Fail(400, 'Unknown place.');
  const [all, first] = await Promise.all([db.all(`rev/${place}/`), db.get('first/' + place)]);
  const list = all.filter(r => r.status === 'published').sort((a, b) => b.at.localeCompare(a.at));
  const n = list.length, tags = {};
  list.forEach(r => r.tags.forEach(t => { tags[t] = (tags[t] || 0) + 1; }));
  return { n, score: n >= 3 ? Math.round(list.reduce((s, r) => s + r.rating, 0) / n * 10) / 10 : null, tags,
    reviews: list.slice(0, 50).map(r => ({ uid: r.uid, name: r.name, dog: r.dog, rating: r.rating, body: r.body, tags: r.tags, at: r.at, first: first?.uid === r.uid })) };
};
R['PUT reviews'] = async ({ db, who, body }) => {
  const rating = Number(body.rating), txt = text(body.body, 2000);
  if(!PLACE.test(body.place)) throw new Fail(400, 'Unknown place.');
  if(!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Fail(400, 'Pick 1 to 5 paws.');
  if(txt && txt.length < 10) throw new Fail(400, 'Write at least a sentence, or leave it blank.');
  const key = `rev/${body.place}/${who.id}`, prev = await db.get(key);
  if(!prev){
    const mine = await db.all(`ur/${who.id}/`);
    if(mine.filter(r => Date.parse(r.at) > Date.now() - DAY).length >= 20) throw new Fail(429, 'You have reached today’s limit of 20 reviews. See you tomorrow!');
  }
  const u = await profile(db, who);
  const r = { uid: who.id, place: body.place, placeName: PLACES[body.place][0], type: PLACES[body.place][1], name: u.name, dog: u.dogName,
    rating, body: txt, tags: picks(body.tags, TAGS), at: prev ? prev.at : new Date().toISOString(),
    // A review staff took down stays down when it is edited.
    status: prev?.status === 'removed' ? 'removed' : hasLink(txt) ? 'held' : 'published' };
  await db.set(key, r);
  await db.set(`ur/${who.id}/${body.place}`, r);
  const first = r.status === 'published' && await db.claim('first/' + body.place, { uid: who.id });
  return { review: r, first, points: (await standing(db, who.id)).points };
};
async function dropReview(db, place, uid){
  await db.del(`rev/${place}/${uid}`); await db.del(`ur/${uid}/${place}`);
  await reassignFirst(db, place, uid);
}
// The credit passes to the earliest review still standing.
async function reassignFirst(db, place, uid){
  if((await db.get('first/' + place))?.uid !== uid) return;
  const rest = (await db.all(`rev/${place}/`)).filter(r => r.status === 'published' && r.uid !== uid).sort((a, b) => a.at.localeCompare(b.at));
  if(rest.length) await db.set('first/' + place, { uid: rest[0].uid }); else await db.del('first/' + place);
}
R['DELETE reviews'] = async ({ db, who, url }) => {
  const place = url.searchParams.get('place') || '';
  if(!PLACE.test(place)) throw new Fail(400, 'Unknown place.');
  await dropReview(db, place, who.id);
  return { points: (await standing(db, who.id)).points };
};

/* submissions */
R['POST submissions'] = async ({ db, who, body }) => {
  if(overLimit(await db.tails(`sub/${who.id}/`), 10)) throw new Fail(429, 'You have reached today’s limit of 10 submissions. Please come back tomorrow.');
  const kind = body.kind === 'edit' ? 'edit' : 'new', id = newId();
  const s = { id, kind, name: text(body.name, 120), city: text(body.city, 60), notes: text(body.notes, 600), at: new Date().toISOString(), status: 'pending' };
  if(s.name.length < 2) throw new Fail(400, 'Add the place name.');
  if(kind === 'edit'){
    if(s.notes.length < 10) throw new Fail(400, 'Add a sentence about what should change.');
    Object.assign(s, { placeKey: PLACE.test(body.placeKey) ? body.placeKey : '', what: pick(body.what, WHAT, 'other') });
  } else {
    if(s.city.length < 2) throw new Fail(400, 'Add the city.');
    Object.assign(s, { type: pick(body.type, TYPES, 'other'), addr: text(body.addr, 120), policy: pick(body.policy, ['patio','full','offleash','unsure'], 'unsure'), amen: picks(body.amen, AMEN) });
  }
  await db.set(`sub/${who.id}/${id}`, s);
  return { submission: s };
};

/* community board */
const postExists = async (db, id) => STARTER.test(id) || (ID.test(id) && (await db.get('post/' + id))?.status === 'published');
R['GET feed'] = async ({ db, optionalUser }) => {
  const who = await optionalUser();
  const [posts, coms, paws] = await Promise.all([
    db.all('post/', k => k.sort().slice(-100)), db.all('com/', k => k.sort().slice(-2000)), db.tails('paw/')]);
  const shown = posts.filter(p => p.status === 'published' || (p.status === 'held' && who && p.userId === who.id));
  const comments = {}, pawN = {}, mine = [];
  coms.sort((a, b) => a.at.localeCompare(b.at)).forEach(c => { const post = c._k.split('/')[0]; (comments[post] ||= []).push({ id: c.id, userId: c.userId, name: c.name, body: c.body, at: c.at }); });
  paws.forEach(k => { const [post, uid] = k.split('/'); pawN[post] = (pawN[post] || 0) + 1; if(who && uid === who.id) mine.push(post); });
  return { posts: shown.map(({ _k, ...p }) => p), comments, paws: pawN, mine };
};
R['POST posts'] = async ({ db, who, body }) => {
  if(overLimit(await db.tails(`up/${who.id}/`), 10)) throw new Fail(429, 'You have reached today’s limit of 10 posts. See you tomorrow!');
  const txt = text(body.body, 1500), id = newId();
  let img = null;
  if(body.img){
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(body.img);
    img = m && Buffer.from(m[1], 'base64');
    if(!img || img.length > 3e6 || img[0] !== 0xff || img[1] !== 0xd8) throw new Fail(400, 'That photo could not be read.');
  }
  if(txt.length < 3 && !img) throw new Fail(400, 'Write something or add a photo first.');
  const u = await profile(db, who);
  // Photos and links wait for staff: this is a public page.
  const why = img ? 'photo' : hasLink(txt) ? 'link' : '';
  const p = { id, userId: who.id, name: u.name, dog: u.dogName, city: u.city, topic: pick(body.topic, TOPICS, 'photos'), body: txt,
    img: img ? '/api/img/' + id : null, at: new Date().toISOString(), status: why ? 'held' : 'published', why };
  if(img) await db.setRaw('img/' + id, img.buffer.slice(img.byteOffset, img.byteOffset + img.byteLength));
  await db.set('post/' + id, p);
  await db.set(`up/${who.id}/${id}`, {});
  return { post: p };
};
async function dropPost(db, id){
  const p = await db.get('post/' + id);
  for(const c of await db.all(`com/${id}/`)){ await db.del(`com/${id}/${c.id}`); await db.del(`uc/${c.userId}/${id}~${c.id}`); }
  for(const k of await db.tails(`paw/${id}/`)) await db.del(`paw/${id}/${k}`);
  await db.del('img/' + id); await db.del('post/' + id);
  if(p) await db.del(`up/${p.userId}/${id}`);
}
R['DELETE posts'] = async ({ db, who, url }) => {
  const id = url.searchParams.get('id') || '';
  const p = ID.test(id) && await db.get('post/' + id);
  if(!p || p.userId !== who.id) throw new Fail(404, 'That post is already gone.');
  await dropPost(db, id);
  return { ok: true };
};
R['POST paw'] = async ({ db, who, body }) => {
  if(!await postExists(db, String(body.id))) throw new Fail(404, 'That post is gone.');
  const k = `paw/${body.id}/${who.id}`;
  if(body.on) await db.set(k, {}); else await db.del(k);
  return { ok: true };
};
R['POST comments'] = async ({ db, who, body }) => {
  const txt = text(body.body, 500), post = String(body.post);
  if(txt.length < 2) throw new Fail(400, 'Write a little more.');
  if(hasLink(txt)) throw new Fail(400, 'Links aren’t allowed in comments.');
  if(!await postExists(db, post)) throw new Fail(404, 'That post is gone.');
  if(overLimit((await db.tails(`uc/${who.id}/`)).map(k => k.split('~')[1]), 30)) throw new Fail(429, 'You have reached today’s limit of 30 comments.');
  const id = newId(), u = await profile(db, who);
  const c = { id, userId: who.id, name: u.name, body: txt, at: new Date().toISOString() };
  await db.set(`com/${post}/${id}`, c);
  await db.set(`uc/${who.id}/${post}~${id}`, {});
  return { comment: c };
};
R['POST reports'] = async ({ db, who, body }) => {
  const type = pick(body.targetType, ['post', 'review', 'comment'], null), target = String(body.targetId || '');
  const [a, b] = target.split('/');
  const ok = type === 'post' ? ID.test(target) : type === 'review' ? PLACE.test(a) && UID.test(b) : type === 'comment' && (STARTER.test(a) || ID.test(a)) && ID.test(b);
  if(!ok) throw new Fail(400, 'That cannot be reported.');
  const mine = (await db.tails('rep/')).filter(k => k.endsWith('~' + who.id)).map(k => k.split('~')[0]);
  if(overLimit(mine, 20)) throw new Fail(429, 'You have reached today’s limit of 20 reports.');
  const id = newId();
  await db.set(`rep/${id}~${who.id}`, { id: `${id}~${who.id}`, targetType: type, targetId: target, label: text(body.label, 160), reason: pick(body.reason, REASONS, 'other'),
    notes: text(body.notes, 500), at: new Date().toISOString(), status: 'open' });
  if(type === 'post') await db.set(`hid/${who.id}/${target}`, {});
  return { ok: true };
};

/* staff */
const staffOnly = who => { if(!who.staff) throw new Fail(403, 'This page is for PawSpots staff.'); };
R['GET admin'] = async ({ db, who }) => {
  staffOnly(who);
  const [subs, posts, reports, revs] = await Promise.all([db.all('sub/'), db.all('post/'), db.all('rep/'), db.all('rev/')]);
  const names = {};
  await Promise.all([...new Set(subs.map(s => s._k.split('/')[0]))].map(async id => { names[id] = (await db.get('user/' + id))?.name || 'Member'; }));
  const newest = (a, b) => b.at.localeCompare(a.at);
  // Staff need the reported words, not just a label the reporter's page sent.
  for(const r of reports.filter(r => r.status === 'open')){
    const t = r.targetType === 'post' ? await db.get('post/' + r.targetId) : await db.get((r.targetType === 'review' ? 'rev/' : 'com/') + r.targetId);
    r.content = t ? t.body || '(no text)' : '(already deleted)';
    if(t?.img) r.img = t.img;
  }
  return { subs: subs.map(s => ({ ...s, key: s._k, by: names[s._k.split('/')[0]] })).sort(newest),
    posts: posts.filter(p => p.status === 'held').sort(newest), reviews: revs.filter(r => r.status === 'held').map(r => ({ ...r, key: r._k })).sort(newest), reports: reports.sort(newest) };
};
async function setReview(db, key, status){
  const r = await db.get('rev/' + key); if(!r) return;
  r.status = status;
  await db.set('rev/' + key, r); await db.set(`ur/${r.uid}/${r.place}`, r);
  if(status === 'published') await db.claim('first/' + r.place, { uid: r.uid }); else await reassignFirst(db, r.place, r.uid);
}
async function setPost(db, id, status){ const p = await db.get('post/' + id); if(p){ p.status = status; await db.set('post/' + id, p); } }
R['POST admin'] = async ({ db, who, body }) => {
  staffOnly(who);
  const key = String(body.key || ''), [a, b] = key.split('/');
  if(body.kind === 'sub' && UID.test(a) && ID.test(b)){
    const s = await db.get('sub/' + key); if(!s) throw new Fail(404, 'That is already gone.');
    s.status = body.ok ? 'approved' : 'rejected'; await db.set('sub/' + key, s);
  } else if(body.kind === 'post' && ID.test(key)) await setPost(db, key, body.ok ? 'published' : 'removed');
  else if(body.kind === 'review' && PLACE.test(a) && UID.test(b)) await setReview(db, key, body.ok ? 'published' : 'removed');
  else if(body.kind === 'report' && /^[a-z0-9]{10,24}~[A-Za-z0-9-]{8,64}$/.test(key)){
    const r = await db.get('rep/' + key); if(!r) throw new Fail(404, 'That is already gone.');
    if(body.ok){
      if(r.targetType === 'post') await setPost(db, r.targetId, 'removed');
      else if(r.targetType === 'review') await setReview(db, r.targetId, 'removed');
      else { const c = await db.get('com/' + r.targetId); await db.del('com/' + r.targetId); if(c) await db.del(`uc/${c.userId}/${r.targetId.replace('/', '~')}`); }
    }
    r.status = 'resolved'; await db.set('rep/' + key, r);
  } else throw new Fail(400, 'Unknown item.');
  return { ok: true };
};

const PUBLIC = new Set(['GET reviews', 'GET feed']);
export function makeHandler({ open, whoami }){
  const signedIn = async () => { const u = await whoami(); return u && u.id ? { id: u.id, userMetadata: u.userMetadata, staff: (u.roles || []).includes('admin') } : null; };
  return async (req, context) => {
    try{
      const url = new URL(req.url), [name, arg] = url.pathname.replace(/^\/api\//, '').split('/');
      const db = wrap(open(context));
      if(name === 'img' && req.method === 'GET'){
        const p = ID.test(arg || '') && await db.get('post/' + arg);
        if(!p || !p.img) throw new Fail(404, 'Not found.');
        if(p.status !== 'published'){ const who = await signedIn(); if(!who || !(who.staff || (p.status === 'held' && p.userId === who.id))) throw new Fail(404, 'Not found.'); }
        const buf = await db.raw('img/' + arg);
        return new Response(buf, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': p.status === 'published' ? 'public, max-age=300' : 'private, no-store' } });
      }
      const key = `${req.method} ${name}`, route = Object.hasOwn(R, key) && R[key];
      if(!route) throw new Fail(404, 'Not found.');
      if(req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Fail(403, 'This request came from another site.');
      let who = null, body = {};
      if(!PUBLIC.has(key)){ who = await signedIn(); if(!who) throw new Fail(401, 'Please sign in again.'); }
      if(req.method === 'POST' || req.method === 'PUT'){ body = await req.json().catch(() => null); if(!body || typeof body !== 'object') throw new Fail(400, 'Bad request.'); }
      return json(await route({ db, who, url, body, optionalUser: signedIn }));
    }catch(e){
      if(e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
    }
  };
}
export default makeHandler({
  whoami: getUser,
  // Site stores are shared by every deploy, so previews get their own.
  open: context => getStore({ name: context.deploy?.context === 'production' ? 'pawspots' : 'pawspots-preview', consistency: 'strong' }),
});
export const config = { path: '/api/*', rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ['ip', 'domain'] } };
