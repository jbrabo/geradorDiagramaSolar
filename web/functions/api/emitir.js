// POST /api/emitir → envia o projeto para revisão por e-mail (Resend), com a prancha e a ART em anexo.
// Corpo: { projeto_id, empresa, projeto, para_analista, mensagem, anexos: [{ nome, base64 }] }
// Os PDFs só passam pelo servidor a caminho do e-mail: nada é guardado.
// Destinatário fixo: o engenheiro responsável (EMAIL_ENGENHEIRO, padrão jvbrabo@outlook.com) + o e-mail que a analista informar.
import { json, agora } from '../_lib.js';

const EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/;
const MAX_TOTAL = 30 * 1024 * 1024; // Resend aceita até 40 MB por e-mail, contando a codificação
const limpa = (v, m) => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, m);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequestPost(ctx) {
  const env = ctx.env, s = ctx.data.sessao;
  if (!env.RESEND_API_KEY || !env.EMAIL_DE) return json({ erro: 'Envio de e-mail não configurado: defina RESEND_API_KEY e EMAIL_DE no Cloudflare (docs/IMPLANTACAO.md).' }, 500);
  let b = {};
  try { b = await ctx.request.json(); } catch (e) { return json({ erro: 'Dados inválidos ou anexos grandes demais.' }, 400); }

  const eng = (env.EMAIL_ENGENHEIRO || 'jvbrabo@outlook.com').trim();
  const analista = limpa(b.para_analista, 200).toLowerCase();
  if (!EMAIL.test(analista)) return json({ erro: 'Informe um e-mail válido para a cópia da analista.' }, 400);
  const empresa = limpa(b.empresa, 80), projeto = limpa(b.projeto, 120);
  if (!empresa || !projeto) return json({ erro: 'Falta o nome da empresa ou do projeto.' }, 400);

  const anexos = Array.isArray(b.anexos) ? b.anexos.slice(0, 4) : [];
  if (!anexos.length) return json({ erro: 'Nenhum anexo recebido.' }, 400);
  let total = 0;
  const att = [];
  for (const a of anexos) {
    const nome = limpa(a && a.nome, 120).replace(/[\\/]/g, '_');
    const b64 = String((a && a.base64) || '');
    if (!/\.pdf$/i.test(nome) || !/^[A-Za-z0-9+/=]+$/.test(b64)) return json({ erro: 'Anexo inválido: ' + (nome || '(sem nome)') }, 400);
    total += b64.length;
    att.push({ filename: nome, content: b64 });
  }
  if (total > MAX_TOTAL) return json({ erro: 'Anexos acima do limite do e-mail (' + Math.round(total / 1048576) + ' MB).' }, 413);

  const assunto = `${empresa} - Projeto Para Revisão - ${projeto}`;
  const msg = limpa(b.mensagem, 1000);
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1E1B2E">
<p><b>${esc(assunto)}</b></p>
<p>Projeto enviado para revisão do engenheiro responsável por <b>${esc(s.nome)}</b> em ${esc(new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }))}.</p>
${msg ? `<p>${esc(msg)}</p>` : ''}
<p>Anexos: ${att.map((a) => esc(a.filename)).join(', ')}.</p>
<p style="color:#6B5E52;font-size:12px">Enviado pelo Gerador de Diagrama Unifilar · Brabo Energias</p></div>`;

  const para = [...new Set([eng.toLowerCase(), analista])];
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_DE, to: para, reply_to: analista, subject: assunto, html, attachments: att }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return json({ erro: 'O serviço de e-mail recusou o envio: ' + (j.message || j.error || 'HTTP ' + r.status) }, 502);

  await ctx.env.DB.prepare('INSERT INTO envios (projeto_id, token_id, em, para, assunto, anexos, resend_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(limpa(b.projeto_id, 64), s.tid, agora(), para.join(', '), assunto, att.map((a) => a.filename).join(', '), j.id || null).run();
  return json({ ok: true, para, assunto, id: j.id || null });
}
