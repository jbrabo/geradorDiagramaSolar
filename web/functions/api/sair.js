// POST /api/sair → encerra a sessão neste navegador
import { json, cookie } from '../_lib.js';
export const onRequestPost = () => json({ ok: true }, 200, { 'Set-Cookie': cookie('gdu_s', '', 0) });
