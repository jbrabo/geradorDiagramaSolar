// Porteiro de todas as requisições (páginas, arquivos e API).
// Sem sessão válida, nada do gerador é entregue (nem a assinatura do responsável técnico): a pessoa vai para /entrar.
import { json, sessao, ehAdmin } from './_lib.js';

const ABERTOS = new Set([
  '/entrar', '/entrar.html', '/api/entrar',
  '/admin', '/admin/', '/admin/index.html', '/api/admin/entrar',
  '/robots.txt',
]);

const SEGURANCA = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
};

function protege(resp, cache) {
  const r = new Response(resp.body, resp);
  for (const [k, v] of Object.entries(SEGURANCA)) r.headers.set(k, v);
  if (cache) r.headers.set('Cache-Control', cache);
  return r;
}

export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  const p = url.pathname;

  try {
    if (ABERTOS.has(p)) return protege(await ctx.next(), 'no-store');

    if (p.startsWith('/api/admin/')) {
      if (!(await ehAdmin(ctx))) return protege(json({ erro: 'Acesso de administrador necessário.' }, 401));
      return protege(await ctx.next(), 'no-store');
    }

    const s = await sessao(ctx);
    if (!s) {
      if (p.startsWith('/api/')) return protege(json({ erro: 'Sessão expirada ou acesso bloqueado.' }, 401));
      return protege(Response.redirect(new URL('/entrar', url).toString(), 302), 'no-store');
    }
    ctx.data.sessao = s;
    const resp = await ctx.next();
    const cache = p.startsWith('/api/arquivos/') && resp.ok ? 'private, max-age=31536000, immutable' : 'no-store';
    return protege(resp, cache);
  } catch (e) {
    return protege(json({ erro: 'Erro no servidor: ' + (e && e.message ? e.message : e) }, 500));
  }
}
