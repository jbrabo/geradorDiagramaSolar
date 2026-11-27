# Implantação do Gerador de Diagrama Unifilar (Cloudflare Pages)

Mesmo esquema do Radar Contrafluxo: o gerador fica num link próprio, só abre com token, e o administrador gera, bloqueia e troca os acessos em `/admin/`.

## O que fica guardado onde

| Item | Onde | Observação |
|---|---|---|
| Tokens, entradas, projetos, base de equipamentos, envios de e-mail | Banco **D1** (`DB`) | Projetos excluídos vão para a lixeira (restaura em `/admin/`) |
| Vista do local (mapa) e logo da empresa | **KV** (`ARQ`) | Só imagens PNG, JPEG e WebP |
| Pranchas em PDF e ART | **Não ficam guardadas** | A prancha é remontada a partir dos dados do projeto; cada emissão registra os dados da revisão. A ART é anexada e assinada na sessão e segue no e-mail |

## Passo a passo (painel do Cloudflare)

1. **Repositório**: suba a pasta `web/` para um repositório **privado** no GitHub (mesmo processo do Radar).
2. **Banco D1**: *Storage & Databases → D1 → Create* com o nome `gerador-unifilar`. Em *Console*, cole e execute o conteúdo de `schema.sql`.
3. **KV**: *Storage & Databases → KV → Create namespace* com o nome `gerador-unifilar-arquivos`.
4. **Pages**: *Workers & Pages → Create → Pages → Connect to Git*, escolha o repositório.
   - Framework preset: *None*. Build command: vazio. **Build output directory: `public`**.
5. Depois do primeiro deploy, em *Settings* do projeto Pages:
   - **Bindings**: D1 database → variável `DB` → `gerador-unifilar`; KV namespace → variável `ARQ` → `gerador-unifilar-arquivos`.
   - **Variables and Secrets** (tipo *Secret*):
     - `SESSION_SECRET`: texto aleatório com 32 caracteres ou mais (não use o mesmo do Radar).
     - `ADMIN_SENHA`: senha do painel `/admin/`, 12 caracteres ou mais.
     - `RESEND_API_KEY`: chave da conta Resend (passo 6).
     - `EMAIL_DE`: remetente, ex.: `Projetos Brabo Energias <projetos@SEU-DOMINIO>`.
     - `EMAIL_ENGENHEIRO` (opcional): padrão `jvbrabo@outlook.com`.
   - Faça um novo deploy (*Deployments → Retry deployment*) para as ligações valerem.
6. **E-mail (Resend)**: crie a conta em resend.com, em *Domains* adicione o domínio do remetente e cadastre no DNS os registros que o Resend mostrar (SPF/DKIM). Sem domínio verificado o Resend só entrega para o e-mail dono da conta, e a cópia da analista falha. Em *API Keys* gere a chave e coloque em `RESEND_API_KEY`.
7. **Proteção extra do /admin/ (recomendado)**: *Zero Trust → Access → Applications*, proteja `SEU-PROJETO.pages.dev/admin*` e `/api/admin/*` liberando só o seu e-mail.
8. **Primeiro acesso**: abra `https://SEU-PROJETO.pages.dev/admin/`, entre com `ADMIN_SENHA`, gere um token para cada analista e envie o link `/entrar#t=…`.

## Emitir projeto (e-mail)

Botão **Emitir projeto** no diagrama:
- **Para**: engenheiro (`EMAIL_ENGENHEIRO`) e o e-mail que a analista digita (fica lembrado no navegador dela; a resposta do e-mail vai para ela).
- **Assunto**: `EMPRESA - Projeto Para Revisão - NOME DO PROJETO` (empresa = campo “Empresa” da prancha; projeto = nome do cliente/titular).
- **Anexos**: a prancha A3 em PDF gerada na hora e a ART assinada na sessão. Sem ART assinada o envio fica bloqueado.
- O projeto registra a revisão (com os dados para remontar o PDF depois), quem enviou, para quem e quando. A tabela `envios` guarda o registro, sem os PDFs.

## Segurança

- Sem sessão válida nenhuma página, dado ou imagem é entregue (o porteiro `functions/_middleware.js` redireciona para `/entrar`).
- A assinatura do responsável técnico está dentro da página do gerador: **todo token pode aplicá-la**. Gere tokens só para quem assina em seu nome e bloqueie na hora quando alguém sair.
- Tokens são guardados só como hash SHA-256; bloquear ou trocar derruba as sessões abertas.
- Dados pessoais do responsável técnico (CPF, RG, CNH) não estão no pacote.

## Teste local (opcional)

```
npm i -D wrangler
npx wrangler d1 execute gerador-unifilar --local --file=schema.sql
npx wrangler pages dev public --d1 DB=gerador-unifilar --kv ARQ
```
Com um arquivo `.dev.vars` contendo `SESSION_SECRET=...` e `ADMIN_SENHA=...`.
