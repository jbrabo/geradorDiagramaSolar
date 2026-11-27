// POST /api/admin/entrar { senha } → abre a sessão de administrador (12 h)
import { json, igual, assinar, cookie, espera } from '../../_lib.js';

export async function onRequestPost(ctx) {
  const certa = ctx.env.ADMIN_SENHA || '';
  if (certa.length < 12) return json({ erro: 'Configure ADMIN_SENHA (12 caracteres ou mais) no Cloudflare.' }, 500);
  let senha = '';
  try { senha = String((await ctx.request.json()).senha || ''); } catch (e) {}
  if (!igual(senha, certa)) { await espera(800); return json({ erro: 'Senha incorreta.' }, 401); }
  const exp = Date.now() + 12 * 3600e3;
  return json({ ok: true }, 200, { 'Set-Cookie': cookie('gdu_adm', await assinar(ctx.env, { adm: 1, exp }), 12 * 3600) });
}
