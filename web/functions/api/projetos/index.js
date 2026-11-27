// GET /api/projetos → lista dos projetos (sem os dados do diagrama, que vêm ao abrir o projeto)
import { json } from '../../_lib.js';
export async function onRequestGet(ctx) {
  const { results } = await ctx.env.DB.prepare('SELECT id, dados FROM projetos WHERE excluido_em IS NULL ORDER BY atualizado_em DESC').all();
  const projetos = [];
  for (const r of results) {
    try { const d = JSON.parse(r.dados); delete d.dados; projetos.push({ id: r.id, dados: d }); } catch (e) {}
  }
  return json({ projetos });
}
