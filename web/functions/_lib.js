// Funções comuns do servidor: sessão assinada (HMAC), hash de token, cookies e respostas JSON.
// Mesmo modelo do Radar Contrafluxo, com cookies e prefixo próprios (gdu_).
const enc = new TextEncoder();

export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

export const agora = () => new Date().toISOString();
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

function b64u(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function deB64u(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return atob(s);
}

export async function sha256hex(s) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmac(segredo, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

// comparação em tempo constante
export function igual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function segredo(env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error('Configure SESSION_SECRET com pelo menos 32 caracteres.');
  return env.SESSION_SECRET;
}

export async function assinar(env, obj) {
  const p = b64u(enc.encode(JSON.stringify(obj)));
  return p + '.' + (await hmac(segredo(env), p));
}

export async function conferir(env, valor) {
  if (!valor) return null;
  const [p, s] = valor.split('.');
  if (!p || !s) return null;
  if (!igual(await hmac(segredo(env), p), s)) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(deB64u(p), (c) => c.charCodeAt(0))));
    return o && o.exp && o.exp > Date.now() ? o : null;
  } catch (e) {
    return null;
  }
}

export function lerCookie(req, nome) {
  const c = req.headers.get('Cookie') || '';
  for (const parte of c.split(/;\s*/)) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i) === nome) return decodeURIComponent(parte.slice(i + 1));
  }
  return null;
}

export const cookie = (nome, valor, maxAge) =>
  `${nome}=${encodeURIComponent(valor)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export function novoToken() {
  const b = new Uint8Array(24); // 192 bits aleatórios
  crypto.getRandomValues(b);
  return 'gdu_' + b64u(b);
}

export function novoId() {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return b64u(b);
}

// Sessão de quem usa o gerador: cookie assinado + token ainda ativo no banco (bloqueio vale na hora)
export async function sessao(ctx) {
  const o = await conferir(ctx.env, lerCookie(ctx.request, 'gdu_s'));
  if (!o || !o.tid) return null;
  const t = await ctx.env.DB.prepare('SELECT id, nome, status, expira_em, versao FROM tokens WHERE id = ?').bind(o.tid).first();
  if (!t || t.status !== 'ativo') return null;
  if (t.expira_em && t.expira_em < agora()) return null;
  if ((t.versao || 1) !== (o.v || 1)) return null; // token trocado: sessões antigas caem
  return { tid: t.id, nome: t.nome, uid: 't' + t.id };
}

export async function ehAdmin(ctx) {
  const o = await conferir(ctx.env, lerCookie(ctx.request, 'gdu_adm'));
  return !!(o && o.adm === 1);
}
