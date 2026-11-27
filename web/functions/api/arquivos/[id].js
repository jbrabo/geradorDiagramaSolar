// GET /api/arquivos/:id → devolve o arquivo guardado (só com sessão válida; o porteiro confere antes)
import { json } from '../../_lib.js';

export async function onRequestGet(ctx) {
  const id = ctx.params.id;
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(id)) return json({ erro: 'Arquivo inválido.' }, 400);
  const r = await ctx.env.ARQ.getWithMetadata(id, { type: 'arrayBuffer' });
  if (!r || !r.value) return json({ erro: 'Arquivo não encontrado.' }, 404);
  const tipo = (r.metadata && r.metadata.tipo) || 'application/octet-stream';
  return new Response(r.value, { headers: { 'content-type': tipo, 'content-disposition': 'inline' } });
}
