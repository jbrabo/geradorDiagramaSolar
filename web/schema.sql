-- Banco D1 do Gerador de Diagrama Unifilar (rodar uma vez no console do D1, ou: npx wrangler d1 execute gerador-unifilar --remote --file=schema.sql)

CREATE TABLE IF NOT EXISTS tokens (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  nome         TEXT NOT NULL,                 -- quem usa o acesso
  descricao    TEXT,                          -- empresa, função, observação
  hash         TEXT NOT NULL UNIQUE,          -- SHA-256 do token (o token em si não fica guardado)
  prefixo      TEXT NOT NULL,                 -- início do token, só para reconhecer
  status       TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'bloqueado')),
  criado_em    TEXT NOT NULL,
  expira_em    TEXT,                          -- vazio = sem validade
  bloqueado_em TEXT,
  ultimo_uso   TEXT,
  versao       INTEGER NOT NULL DEFAULT 1     -- sobe quando o token é trocado; derruba sessões antigas
);

CREATE TABLE IF NOT EXISTS acessos (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  token_id INTEGER NOT NULL REFERENCES tokens(id),
  em       TEXT NOT NULL,
  pais     TEXT,                              -- informado pelo Cloudflare (sem IP)
  cidade   TEXT
);
CREATE INDEX IF NOT EXISTS ix_acessos_token_em ON acessos (token_id, em);

CREATE TABLE IF NOT EXISTS projetos (
  id             TEXT PRIMARY KEY,            -- gerado no navegador (p + data + aleatório)
  dados          TEXT NOT NULL,               -- documento JSON do projeto (diagrama, ART, arquivos, histórico)
  criado_em      TEXT NOT NULL,
  criado_por     INTEGER REFERENCES tokens(id),
  atualizado_em  TEXT NOT NULL,
  atualizado_por INTEGER REFERENCES tokens(id),
  excluido_em    TEXT,                        -- preenchido = está na lixeira
  excluido_por   INTEGER REFERENCES tokens(id)
);
CREATE INDEX IF NOT EXISTS ix_projetos_atualizado ON projetos (atualizado_em);

CREATE TABLE IF NOT EXISTS docs (
  chave          TEXT PRIMARY KEY,            -- base~universal, base~cadastros, config~geral
  dados          TEXT NOT NULL,
  atualizado_em  TEXT NOT NULL,
  atualizado_por INTEGER REFERENCES tokens(id)
);

CREATE TABLE IF NOT EXISTS envios (             -- registro dos e-mails "Projeto Para Revisão" (sem os PDFs)
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  projeto_id TEXT,
  token_id   INTEGER REFERENCES tokens(id),
  em         TEXT NOT NULL,
  para       TEXT NOT NULL,
  assunto    TEXT NOT NULL,
  anexos     TEXT,
  resend_id  TEXT
);
CREATE INDEX IF NOT EXISTS ix_envios_projeto ON envios (projeto_id, em);
