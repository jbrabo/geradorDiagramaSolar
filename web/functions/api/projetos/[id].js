// GET    /api/projetos/:id → { dados } (null se não existe ou foi excluído)
// PUT    /api/projetos/:id   corpo = documento completo do projeto
// DELETE /api/projetos/:id → vai para a lixeira (o administrador restaura no /admin/)
import { json, agora } from '../../_lib.js';

const ID = /^[A-Za-z0-9_-]{4,64}$/;
const MAX = 900 * 1024; // limite de linha do D1 com folga

export async function onRequestGet(ctx) {
  const id = ctx.params.id;
  if (!ID.test(id)) return json({ erro: 'Projeto inválido.' }, 400);
  const r = await ctx.env.DB.prepare('SELECT dados FROM projetos WHERE id = ? AND excluido_em IS NULL').bind(id).first();
  return json({ dados: r ? JSON.parse(r.dados) : null });
}

export async function onRequestPut(ctx) {
  const id = ctx.params.id;
  if (!ID.test(id)) return json({ erro: 'Projeto inválido.' }, 400);
  const txt = await ctx.request.text();
  if (txt.length > MAX) return json({ erro: 'Projeto grande demais para salvar (' + Math.round(txt.length / 1024) + ' kB).' }, 413);
  let d;
  try { d = JSON.parse(txt); } catch (e) { return json({ erro: 'Dados inválidos.' }, 400); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return json({ erro: 'Dados inválidos.' }, 400);
  const s = ctx.data.sessao, em = agora();
  await ctx.env.DB.prepare(`INSERT INTO projetos (id, dados, criado_em, criado_por, atualizado_em, atualizado_por, excluido_em) VALUES (?, ?, ?, ?, ?, ?, NULL)
      ON CONFLICT(id) DO UPDATE SET dados = excluded.dados, atualizado_em = excluded.atualizado_em, atualizado_por = excluded.atualizado_por, excluido_em = NULL`)
    .bind(id, txt, em, s.tid, em, s.tid).run();
  return json({ ok: true });
}

export async function onRequestDelete(ctx) {
  const id = ctx.params.id;
  if (!ID.test(id)) return json({ erro: 'Projeto inválido.' }, 400);
  await ctx.env.DB.prepare('UPDATE projetos SET excluido_em = ?, excluido_por = ? WHERE id = ?').bind(agora(), ctx.data.sessao.tid, id).run();
  return json({ ok: true });
}
