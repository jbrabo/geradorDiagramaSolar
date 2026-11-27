// POST /api/entrar  { token }  → confere o token e abre a sessão (cookie de 30 dias, ou até a validade do token)
import { json, sha256hex, assinar, cookie, agora, espera } from '../_lib.js';

const DIAS = 30;

export async function onRequestPost(ctx) {
  let token = '';
  try { token = String((await ctx.request.json()).token || '').trim(); } catch (e) {}
  if (!/^gdu_[A-Za-z0-9_-]{20,64}$/.test(token)) { await espera(500); return json({ erro: 'Token inválido.' }, 400); }

  const t = await ctx.env.DB.prepare('SELECT id, nome, status, expira_em, versao FROM tokens WHERE hash = ?')
    .bind(await sha256hex(token)).first();
  if (!t || t.status !== 'ativo' || (t.expira_em && t.expira_em < agora())) {
    await espera(500);
    return json({ erro: 'Token inválido, bloqueado ou vencido. Fale com quem enviou o acesso.' }, 401);
  }

  let exp = Date.now() + DIAS * 864e5;
  if (t.expira_em) exp = Math.min(exp, Date.parse(t.expira_em));
  const cf = ctx.request.cf || {};
  await ctx.env.DB.batch([
    ctx.env.DB.prepare('INSERT INTO acessos (token_id, em, pais, cidade) VALUES (?, ?, ?, ?)').bind(t.id, agora(), cf.country || null, cf.city || null),
    ctx.env.DB.prepare('UPDATE tokens SET ultimo_uso = ? WHERE id = ?').bind(agora(), t.id),
  ]);
  const valor = await assinar(ctx.env, { tid: t.id, v: t.versao || 1, exp });
  return json({ ok: true, nome: t.nome }, 200, { 'Set-Cookie': cookie('gdu_s', valor, Math.floor((exp - Date.now()) / 1000)) });
}
