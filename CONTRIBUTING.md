# Contribuindo com o Comandê

Obrigado pelo interesse. Este guia leva do `git clone` até um pull request pronto, sem depender de conversa prévia.

**Idioma:** código, docs e mensagens de commit em inglês técnico quando fizer sentido; issues e PRs em português ou inglês. O produto e a interface são em PT-BR.

## Antes de começar

- Para mudança pequena (bug óbvio, texto, ajuste isolado), pode abrir o PR direto.
- Para mudança grande (novo fluxo, refatoração ampla, mudança de regra de negócio), abra uma issue antes descrevendo o problema e a proposta. Isso evita retrabalho.

## Ambiente

Pré-requisitos:

- Node.js 22+
- npm
- Chromium/Chrome instalado (o e2e usa o canal `chrome` do Playwright)

```bash
git clone <seu-fork-ou-este-repo>
cd comande
npm install
npx playwright install chromium
```

## Rodando

```bash
npm run dev          # servidor + front em modo desenvolvimento
npm run build        # build do front e do servidor
npm start            # sobe o build (porta 3000 por padrão)
```

Para carregar dados de demonstração locais (casa "Cantina do Largo"):

```bash
COMANDE_SEED=1 npm run dev
```

O usuário de demonstração fica documentado no README; não aparece na tela de login.

## Verificando antes de abrir o PR

O CI roda o mesmo comando agregado:

```bash
npm run check
```

Ele executa, nesta ordem: lint, typecheck, format:check, testes (Vitest) e build. Você também pode rodar por etapa:

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
npm run build
npm run test:e2e     # Playwright (porta 18040, banco isolado)
```

Se mudou algo visual, gere as capturas:

```bash
npm run screenshots
```

## Como o projeto está organizado

```text
src/server/      API Fastify, WebSocket, banco SQLite e regras de negócio
  routes/        uma rota/plugin por assunto
  lib/           auth, sessão, erros, mailer, helpers
  domain/        regras puras (preço, status, numeração diária)
  db/            conexão, migrações, seed
src/web/         front React + Vite + Tailwind
  pages/         telas
  components/    componentes reutilizáveis
  lib/           cliente de API, formatação, auth
migrations/      SQL versionado (ordem por nome)
tests/           Vitest (domínio e integração via fastify.inject)
e2e/             Playwright + axe
examples/        scripts executáveis de uso real da API/WebSocket
docs/            decisões, revisão, capturas
```

## Regras da casa

- **Um assunto por arquivo de rota.** Rotas pequenas, nomes claros.
- **Servidor é a autoridade.** Preço, permissão, status e validação de regra de negócio são conferidos no servidor; o cliente só ajuda a experiência.
- **Erros de API padronizados.** Use os helpers de `src/server/lib/errors.ts` e o formato `{ error, message, tip }` descrito em `STYLEGUIDE.md`.
- **Sem `any` sem motivo.** Tipos explícitos nas bordas (entrada da API, retorno, banco).
- **Sem segredo no código.** Nada de `.env` real, token, senha ou dado pessoal em commit.
- **Sem dado inventado em docs/capturas.** Use o seed de demonstração.
- **Testes junto da mudança.** Bug vira teste que falha antes e passa depois; regra de negócio ganha caso positivo, negativo e de borda.

## Commits e pull requests

- Branch a partir de `main`: `fix/nome-curto`, `feat/nome-curto`, `docs/nome-curto`.
- Commits curtos, no imperativo, explicando o porquê quando não for óbvio.
- No PR, descreva o que mudou, como validar e o risco. Se houver mudança visual, inclua captura.
- Não faça force-push em branch compartilhada sem combinar.

## Reportando bugs

Abra uma issue com: passos para reproduzir, resultado esperado, resultado real, sistema/versão do Node e logs (sem segredo). Se for falha de segurança, siga `SECURITY.md` em vez de abrir issue pública.
