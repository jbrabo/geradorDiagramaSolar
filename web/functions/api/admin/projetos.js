// Projetos vistos pelo administrador (inclusive os da lixeira)
// GET   /api/admin/projetos               → lista resumida
// PATCH /api/admin/projetos {id, acao:'restaurar'} → tira da lixeira
import { json } from '../../_lib.js';

export async function onRequestGet(ctx) {
  const { results } = await ctx.env.DB.prepare(`SELECT p.id, p.dados, p.criado_em, p.atualizado_em, p.excluido_em,
      tc.nome AS criado_nome, ta.nome AS atualizado_nome, te.nome AS excluido_nome
    FROM projetos p LEFT JOIN tokens tc ON tc.id = p.criado_por LEFT JOIN tokens ta ON ta.id = p.atualizado_por LEFT JOIN tokens te ON te.id = p.excluido_por
    ORDER BY p.atualizado_em DESC`).all();
  const projetos = results.map((r) => {
    let d = {};
    try { d = JSON.parse(r.dados); } catch (e) {}
    return { id: r.id, nome: d.nome || '', uc: d.uc || '', cidade: d.cidade || '', kwp: d.kwp ?? null, st_prancha: d.st_prancha || '',
      art: d.art && d.art.assinada ? 'assinada' : d.art && d.art.orig ? 'pendente' : '', criado_em: r.criado_em, atualizado_em: r.atualizado_em,
      excluido_em: r.excluido_em, criado_nome: r.criado_nome, atualizado_nome: r.atualizado_nome, excluido_nome: r.excluido_nome };
  });
  return json({ projetos });
}

export async function onRequestPatch(ctx) {
  let b = {};
  try { b = await ctx.request.json(); } catch (e) {}
  if (b.acao !== 'restaurar') return json({ erro: 'Ação desconhecida.' }, 400);
  const r = await ctx.env.DB.prepare('UPDATE projetos SET excluido_em = NULL, excluido_por = NULL WHERE id = ?').bind(String(b.id || '')).run();
  return r.meta.changes ? json({ ok: true }) : json({ erro: 'Projeto não encontrado.' }, 404);
}
