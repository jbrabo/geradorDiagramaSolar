// Painel de tokens (só administrador)
// GET   /api/admin/tokens                      → lista (sem o hash), com nº de entradas e de projetos alterados
// POST  /api/admin/tokens {nome, descricao, validade_dias} → cria e devolve o token UMA vez
// PATCH /api/admin/tokens {id, acao: 'bloquear'|'liberar'|'trocar'}
import { json, sha256hex, novoToken, agora } from '../../_lib.js';

const limpa = (v, m) => String(v == null ? '' : v).trim().slice(0, m);
const validade = (d) => { const n = Number(d); return Number.isFinite(n) && n > 0 ? new Date(Date.now() + Math.round(n) * 864e5).toISOString() : null; };
const link = (req, token) => new URL('/entrar', req.url).toString() + '#t=' + token;

export async function onRequestGet(ctx) {
  const { results } = await ctx.env.DB.prepare(`SELECT t.id, t.nome, t.descricao, t.prefixo, t.status, t.criado_em, t.expira_em, t.bloqueado_em, t.ultimo_uso, t.versao,
      (SELECT COUNT(*) FROM acessos a WHERE a.token_id = t.id) AS n_acessos,
      (SELECT COUNT(*) FROM projetos p WHERE p.atualizado_por = t.id AND p.excluido_em IS NULL) AS n_projetos
    FROM tokens t ORDER BY t.criado_em DESC`).all();
  return json({ tokens: results });
}

export async function onRequestPost(ctx) {
  let b = {};
  try { b = await ctx.request.json(); } catch (e) {}
  const nome = limpa(b.nome, 80);
  if (!nome) return json({ erro: 'Informe o nome de quem vai usar o acesso.' }, 400);
  const token = novoToken();
  const r = await ctx.env.DB.prepare('INSERT INTO tokens (nome, descricao, hash, prefixo, status, criado_em, expira_em, versao) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .bind(nome, limpa(b.descricao, 200) || null, await sha256hex(token), token.slice(0, 10), 'ativo', agora(), validade(b.validade_dias)).run();
  return json({ ok: true, id: r.meta.last_row_id, nome, token, link: link(ctx.request, token) });
}

export async function onRequestPatch(ctx) {
  let b = {};
  try { b = await ctx.request.json(); } catch (e) {}
  const id = Number(b.id);
  const t = await ctx.env.DB.prepare('SELECT id, nome, versao FROM tokens WHERE id = ?').bind(id).first();
  if (!t) return json({ erro: 'Token não encontrado.' }, 404);
  const db = ctx.env.DB;
  if (b.acao === 'bloquear') {
    await db.prepare("UPDATE tokens SET status = 'bloqueado', bloqueado_em = ? WHERE id = ?").bind(agora(), id).run();
    return json({ ok: true });
  }
  if (b.acao === 'liberar') {
    await db.prepare("UPDATE tokens SET status = 'ativo', bloqueado_em = NULL WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  if (b.acao === 'trocar') { // novo token para a mesma pessoa; o link antigo e as sessões abertas param na hora
    const token = novoToken();
    await db.prepare('UPDATE tokens SET hash = ?, prefixo = ?, versao = ? WHERE id = ?').bind(await sha256hex(token), token.slice(0, 10), (t.versao || 1) + 1, id).run();
    return json({ ok: true, id, nome: t.nome, token, link: link(ctx.request, token) });
  }
  return json({ erro: 'Ação desconhecida.' }, 400);
}
