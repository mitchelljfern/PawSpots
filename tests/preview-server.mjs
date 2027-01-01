// Local preview with a fake sign-in service (Netlify Identity only runs on a
// deploy). `node tests/preview-server.mjs`, then sign in as ann, bob or boss
// @x.test with any password.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { USERS, memoryStore } from './harness.mjs';
import { makeHandler } from '../netlify/functions/api.mjs';
const store = memoryStore(), TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png' };
const FAKE = `const C='nf_jwt';const get=()=>(document.cookie.match(/nf_jwt=([a-z]+)/)||[])[1];
const put=e=>{document.cookie=C+'='+e.split('@')[0]+';path=/'};
export const login=async(e,p)=>{if(p==='wrong')throw new Error('invalid_grant: No user found');put(e)};
export const signup=async(e)=>{if(e.startsWith('ann'))put(e)};
export const logout=async()=>{document.cookie=C+'=;path=/;max-age=0'};
export const getUser=async()=>get()?{id:get()}:null;
export const getSettings=async()=>({providers:{google:true}});
export const handleAuthCallback=async()=>location.hash.includes('recovery')?(put('ann@x'),{type:'recovery'}):null;
export const updateUser=async()=>{},acceptInvite=async()=>{},requestPasswordRecovery=async()=>{},oauthLogin=()=>{};`;
createServer(async (q, s) => {
  const u = new URL(q.url, 'http://localhost:8899');
  if(u.pathname === '/account/identity.js'){ s.setHeader('content-type', 'text/javascript'); return s.end(FAKE); }
  if(u.pathname.startsWith('/api/')){
    const chunks = []; for await (const c of q) chunks.push(c);
    const who = (/nf_jwt=([a-z]+)/.exec(q.headers.cookie || '') || [])[1];
    const h = makeHandler({ open: () => store, whoami: async () => USERS[who] || null });
    const r = await h(new Request(u, { method: q.method, headers: q.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), {});
    s.writeHead(r.status, Object.fromEntries(r.headers)); return s.end(Buffer.from(await r.arrayBuffer()));
  }
  const f = 'dist' + (u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname);
  try{ const b = await readFile(f); s.setHeader('content-type', TYPES[f.split('.').pop()] || 'application/octet-stream'); s.end(b); }catch{ s.statusCode = 404; s.end(); }
}).listen(8899, () => console.log('http://localhost:8899'));
