// POST /api/admin/sair → encerra a sessão de administrador
import { json, cookie } from '../../_lib.js';
export const onRequestPost = () => json({ ok: true }, 200, { 'Set-Cookie': cookie('gdu_adm', '', 0) });
