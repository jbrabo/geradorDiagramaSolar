# Gerador de Diagrama Unifilar · versão web

Brabo Energias. Projetos salvos, prancha A3 (unifilar + trifilar) montada a partir dos dados, ART assinada pelo responsável técnico e envio do projeto para revisão por e-mail.

- `public/index.html`: o gerador (mesmo app do artifact, com `window.GDU_WEB=1`, que liga o armazenamento no servidor).
- `public/entrar.html`: entrada por token (`/entrar#t=gdu_…`).
- `public/admin/index.html`: tokens de acesso e projetos (inclusive lixeira).
- `functions/`: porteiro (`_middleware.js`), sessão (`_lib.js`) e API: `projetos`, `docs`, `arquivos` (só imagens), `emitir` (e-mail via Resend), `admin/*`.
- `schema.sql`: tabelas do D1.
- `docs/IMPLANTACAO.md`: passo a passo no Cloudflare.

Nenhum PDF é guardado: a prancha de cada revisão é remontada a partir dos dados registrados na emissão.
