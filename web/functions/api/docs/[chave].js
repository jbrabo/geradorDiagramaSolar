// Documentos compartilhados por todos os projetos: base de equipamentos importada, cadastros manuais e configuração (logo)
// GET/PUT/DELETE /api/docs/base~universal | base~cadastros | config~geral
import { json, agora } from '../../_lib.js';

const CHAVES = new Set(['base~universal', 'base~cadastros', 'config~geral']);
const MAX = 900 * 1024;

export async function onRequestGet(ctx) {
  const k = ctx.params.chave;
  if (!CHAVES.has(k)) return json({ erro: 'Documento inválido.' }, 400);
  const r = await ctx.env.DB.prepare('SELECT dados FROM docs WHERE chave = ?').bind(k).first();
  return json({ dados: r ? JSON.parse(r.dados) : null });
}

export async function onRequestPut(ctx) {
  const k = ctx.params.chave;
  if (!CHAVES.has(k)) return json({ erro: 'Documento inválido.' }, 400);
  const txt = await ctx.request.text();
  if (txt.length > MAX) return json({ erro: 'Documento grande demais (' + Math.round(txt.length / 1024) + ' kB).' }, 413);
  try { JSON.parse(txt); } catch (e) { return json({ erro: 'Dados inválidos.' }, 400); }
  await ctx.env.DB.prepare(`INSERT INTO docs (chave, dados, atualizado_em, atualizado_por) VALUES (?, ?, ?, ?)
      ON CONFLICT(chave) DO UPDATE SET dados = excluded.dados, atualizado_em = excluded.atualizado_em, atualizado_por = excluded.atualizado_por`)
    .bind(k, txt, agora(), ctx.data.sessao.tid).run();
  return json({ ok: true });
}

export async function onRequestDelete(ctx) {
  const k = ctx.params.chave;
  if (!CHAVES.has(k)) return json({ erro: 'Documento inválido.' }, 400);
  await ctx.env.DB.prepare('DELETE FROM docs WHERE chave = ?').bind(k).run();
  return json({ ok: true });
}
