// In-memory stand-ins for Netlify Blobs and Identity, shared by the API tests
// and the local preview server.
import { makeHandler } from '../netlify/functions/api.mjs';
export function memoryStore(){
  const m = new Map();
  return { m, async get(k, { type } = {}){ const v = m.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
    async setJSON(k, v, o = {}){ if(o.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, JSON.stringify(v)); return { modified: true }; },
    async set(k, v){ m.set(k, v); return { modified: true }; }, async delete(k){ m.delete(k); },
    async list({ prefix }){ return { blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }; } };
}
export const USERS = {
  ann: { id: 'aaaaaaaa-0000-4000-8000-000000000001', userMetadata: { full_name: 'Ann', dog_name: 'Biscuit' }, roles: [] },
  bob: { id: 'bbbbbbbb-0000-4000-8000-000000000002', userMetadata: { full_name: 'Bob' }, roles: [] },
  cat: { id: 'cccccccc-0000-4000-8000-000000000003', userMetadata: { full_name: 'Cat' }, roles: [] },
  boss: { id: 'dddddddd-0000-4000-8000-000000000004', userMetadata: { full_name: 'Boss' }, roles: ['admin'] },
};
export function setup(){
  const store = memoryStore(); let current = null;
  const handler = makeHandler({ open: () => store, whoami: async () => current && USERS[current] });
  const call = async (as, method, path, body, origin = 'https://x.test') => {
    current = as;
    const res = await handler(new Request('https://x.test/api/' + path, { method, headers: { origin, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), {});
    return { status: res.status, type: res.headers.get('content-type'), data: res.headers.get('content-type').includes('json') ? await res.json() : null };
  };
  return { store, call, handler };
}
