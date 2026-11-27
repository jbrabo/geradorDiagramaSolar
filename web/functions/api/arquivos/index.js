// POST /api/arquivos (corpo = o arquivo) → guarda no KV "ARQ" e devolve { id, url }
// Aceita só imagem (vista do local e logo). Pranchas e ART não são guardadas. Limite de 20 MB por arquivo.
import { json, agora, novoId } from '../../_lib.js';

const TIPOS = new Set(['image/png', 'image/jpeg', 'image/webp']); // só imagens (vista do local e logo); PDF não é guardado
const MAX = 20 * 1024 * 1024;

export async function onRequestPost(ctx) {
  if (!ctx.env.ARQ) return json({ erro: 'Configure o KV "ARQ" no Cloudflare (docs/IMPLANTACAO.md).' }, 500);
  const tipo = (ctx.request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!TIPOS.has(tipo)) return json({ erro: 'Tipo de arquivo não aceito: ' + (tipo || 'desconhecido') }, 415);
  const buf = await ctx.request.arrayBuffer();
  if (!buf.byteLength) return json({ erro: 'Arquivo vazio.' }, 400);
  if (buf.byteLength > MAX) return json({ erro: 'Arquivo acima de 20 MB.' }, 413);
  const id = novoId();
  await ctx.env.ARQ.put(id, buf, { metadata: { tipo, em: agora(), por: ctx.data.sessao.tid, bytes: buf.byteLength } });
  return json({ id, url: '/api/arquivos/' + id, sizeBytes: buf.byteLength, contentType: tipo });
}
