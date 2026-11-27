// GET /api/eu → quem está usando (id usado no histórico dos projetos) e os nomes dos acessos, para o histórico mostrar quem fez o quê
import { json } from '../_lib.js';
export async function onRequestGet(ctx) {
  const s = ctx.data.sessao;
  const { results } = await ctx.env.DB.prepare('SELECT id, nome FROM tokens').all();
  const pessoas = {};
  for (const t of results) pessoas['t' + t.id] = t.nome;
  return json({ id: s.uid, nome: s.nome, pessoas });
}
