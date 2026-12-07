# Guia de estilo

Este documento registra decisões pequenas que mantêm o código e a interface consistentes. Quando houver dúvida, siga o padrão já usado no arquivo vizinho.

## Mensagens de erro da API

Toda resposta de erro da API segue o mesmo formato:

```json
{
  "error": "codigo_maquina",
  "message": "Mensagem humana, curta e direta.",
  "tip": "O que a pessoa pode fazer para resolver. (opcional)"
}
```

Regras:

- `error` é um código estável em `snake_case`, pensado para o código cliente (`email_exists`, `rate_limited`, `validation_error`). Não mude códigos existentes sem necessidade.
- `message` diz o que aconteceu em linguagem simples, no idioma da interface (PT-BR). Sem jargão interno, sem "Exception", sem stack trace.
- `tip` é opcional e diz o próximo passo concreto ("Aguarde um minuto antes de tentar outra vez.", "Use uma imagem JPG, PNG ou WebP menor que 1 MB."). Use quando a pessoa pode agir; omita quando não há ação útil.
- Erros de validação (`400`) apontam o campo/problema específico; nunca devolva só "Dados inválidos" se souber qual campo falhou.
- Não revele se um e-mail existe em fluxos de recuperação/login além do necessário (mensagem neutra).
- O servidor é a autoridade: a validação do cliente é conveniência, nunca a única barreira.

No código, use os helpers de `src/server/lib/errors.ts` (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `tooMany`) em vez de montar a resposta manualmente.

## Código

- Um assunto por arquivo de rota/plugin/componente; arquivos de produção <= 300 linhas e componentes de UI <= 200 linhas.
- Nomes descritivos; funções curtas; sem duplicação evidente.
- Não silencie erros. Mensagens ao usuário sempre úteis.
- Tipos explícitos nas bordas (entrada da API, retorno, banco); evite `any`.

## Front-end ("Azulejo & Feira")

- Tokens em `src/web/styles/tokens.css`, animações em `src/web/styles/motion.css` e hooks em `src/web/lib/motion.ts`.
- Componentes reutilizáveis centralizados em `src/web/ui/` (`Button`, `Field`, `PriceTag`, `Skeleton`, `EmptyState`, `StatusBadge`, `RailNav`, `Icons`).
- Fontes self-hosted (`@fontsource-variable/fraunces` + `@fontsource/nunito`) sem CDN nem bibliotecas pesadas de UI/animação.
- Toda animação respeita `prefers-reduced-motion: reduce` e anima apenas `transform`/`opacity`.
- Impressão de QRs usa `@media print` limpo para folha A4 (`.no-print`, `.print-grid`, `.print-card`).
