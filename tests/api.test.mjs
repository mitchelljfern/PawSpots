import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setup, USERS } from './harness.mjs';
const keys = Object.keys(JSON.parse(readFileSync('netlify/places.json')));
const P = keys[0], JPG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 1, 2]).toString('base64');
const rev = (rating, o = {}) => ({ place: P, rating, body: 'Great patio for dogs', tags: ['water'], ...o });

test('needs sign-in, and refuses other sites', async () => {
  const { call } = setup();
  assert.equal((await call(null, 'GET', 'me')).status, 401);
  assert.equal((await call(null, 'PUT', 'reviews', rev(5))).status, 401);
  assert.equal((await call('ann', 'PUT', 'reviews', rev(5), 'https://evil.test')).status, 403);
  assert.equal((await call('ann', 'GET', 'constructor')).status, 404);
});
test('reviews: first sniff, points, score from three reviews, credit passes on', async () => {
  const { call } = setup();
  let r = await call('ann', 'PUT', 'reviews', rev(1));
  assert.equal(r.data.first, true); assert.equal(r.data.points.total, 30);       // low score, same points
  r = await call('ann', 'PUT', 'reviews', rev(4)); assert.equal(r.data.points.total, 30);
  r = await call('bob', 'PUT', 'reviews', rev(5)); assert.equal(r.data.first, false); assert.equal(r.data.points.total, 15);
  assert.equal((await call(null, 'GET', 'reviews?place=' + P)).data.score, null);
  r = await call('cat', 'PUT', 'reviews', rev(5, { body: '', tags: [] })); assert.equal(r.data.points.total, 2);
  r = (await call(null, 'GET', 'reviews?place=' + P)).data;
  assert.equal(r.score, 4.7); assert.equal(r.n, 3); assert.equal(r.tags.water, 2);
  r = await call('ann', 'DELETE', 'reviews?place=' + P); assert.equal(r.data.points.total, 0);
  assert.equal((await call('bob', 'GET', 'me')).data.points.total, 30);
});
test('bad reviews are refused', async () => {
  const { call } = setup();
  for(const b of [rev(6), rev(2.5), rev(5, { place: 'not-a-place--nowhere' }), rev(5, { place: '__proto__' }), rev(5, { body: 'short' })])
    assert.equal((await call('ann', 'PUT', 'reviews', b)).status, 400);
});
test('a review with a link waits for staff, and a removed one stays down', async () => {
  const { call } = setup();
  await call('ann', 'PUT', 'reviews', rev(5, { body: 'see www.spam.com now' }));
  assert.equal((await call(null, 'GET', 'reviews?place=' + P)).data.n, 0);
  assert.equal((await call('ann', 'GET', 'me')).data.points.total, 0);
  const q = (await call('boss', 'GET', 'admin')).data; assert.equal(q.reviews.length, 1);
  await call('boss', 'POST', 'admin', { kind: 'review', key: q.reviews[0].key, ok: true });
  assert.equal((await call('ann', 'GET', 'me')).data.points.total, 30);
  await call('bob', 'POST', 'reports', { targetType: 'review', targetId: `${P}/${USERS.ann.id}`, reason: 'spam' });
  const rep = (await call('boss', 'GET', 'admin')).data.reports[0]; assert.match(rep.content, /spam/);
  await call('boss', 'POST', 'admin', { kind: 'report', key: rep.id, ok: true });
  await call('ann', 'PUT', 'reviews', rev(5));
  assert.equal((await call(null, 'GET', 'reviews?place=' + P)).data.n, 0);
});
test('posts, photos, comments and paws', async () => {
  const { call } = setup();
  const a = (await call('ann', 'POST', 'posts', { topic: 'tips', body: 'Hello dogs' })).data.post;
  const b = (await call('ann', 'POST', 'posts', { topic: 'photos', img: JPG })).data.post;
  assert.equal(b.status, 'held');
  assert.equal((await call(null, 'GET', 'feed')).data.posts.length, 1);
  assert.equal((await call('ann', 'GET', 'feed')).data.posts.length, 2);
  assert.equal((await call('bob', 'GET', 'img/' + b.id)).status, 404);
  assert.equal((await call('ann', 'GET', 'img/' + b.id)).status, 200);
  await call('boss', 'POST', 'admin', { kind: 'post', key: b.id, ok: true });
  assert.equal((await call(null, 'GET', 'img/' + b.id)).type, 'image/jpeg');
  assert.equal((await call('ann', 'POST', 'posts', { img: 'data:image/jpeg;base64,AAAA' })).status, 400);
  await call('bob', 'POST', 'comments', { post: a.id, body: 'Nice one' });
  await call('bob', 'POST', 'comments', { post: 's-beach', body: 'Love it' });
  await call('bob', 'POST', 'paw', { id: a.id, on: true });
  const f = (await call('bob', 'GET', 'feed')).data;
  assert.equal(f.comments[a.id].length, 1); assert.equal(f.paws[a.id], 1); assert.deepEqual(f.mine, [a.id]);
  assert.equal((await call('bob', 'DELETE', 'posts?id=' + a.id)).status, 404);
  assert.equal((await call('ann', 'DELETE', 'posts?id=' + a.id)).status, 200);
  assert.equal((await call('bob', 'GET', 'me')).data.points.total, 2);
  for(let i = 0; i < 8; i++) await call('ann', 'POST', 'posts', { body: 'post ' + i });
  await call('ann', 'POST', 'posts', { body: 'tenth' });
  assert.equal((await call('ann', 'POST', 'posts', { body: 'eleventh' })).status, 429);
});
test('submissions pay out only when approved, and only staff can approve', async () => {
  const { call } = setup();
  await call('ann', 'POST', 'submissions', { kind: 'new', name: 'Bark Bar', city: 'Irvine', type: 'bar' });
  const key = (await call('boss', 'GET', 'admin')).data.subs[0].key;
  assert.equal((await call('ann', 'POST', 'admin', { kind: 'sub', key, ok: true })).status, 403);
  assert.equal((await call('ann', 'GET', 'admin')).status, 403);
  assert.equal((await call('ann', 'GET', 'me')).data.points.total, 0);
  await call('boss', 'POST', 'admin', { kind: 'sub', key, ok: true });
  const m = (await call('ann', 'GET', 'me')).data; assert.equal(m.points.total, 20); assert.equal(m.user.email, undefined);
});
