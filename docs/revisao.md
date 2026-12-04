# Revisão

Data: 2026-12-04

## Números reais (verificados nesta máquina)

- Typecheck (`npm run typecheck`): passou (tsconfig web, server e tests).
- Lint (`npm run lint`): passou.
- Testes unitários/integração (`npm test` / Vitest): **3 arquivos, 15 testes, 15 passaram**.
- E2E (`npm run e2e` / Playwright + axe, canal chrome): **3 testes, 3 passaram**.
- Build (`npm run build`): passou (Vite + tsc server).

## O que foi validado

- Fluxo completo ponta a ponta: cliente em viewport 360x800 abre cardápio por QR de mesa, adiciona item, envia pedido, pedido aparece ao vivo no KDS (1920x1080), cozinha avança status (preparando/pronto/entregue) e cliente vê a mudança na página de acompanhamento.
- Páginas verificadas em 1440/768/360 sem overflow horizontal de página (landing e cardápio cliente/acompanhamento). KDS verificado em 1920x1080.
- Axe (impacto sério/crítico) executado em landing, onboarding e acompanhamento.
- API: recuperação de senha (token real de uso único), IDOR entre estabelecimentos, casa fechada, item indisponível, cooldown por mesa, cálculo de total no servidor e numeração diária.
- WebSocket: pedido criado chega ao painel da mesma casa; outro estabelecimento não recebe; cliente recebe atualização de status.
- Upload: rejeita assinatura/tipo inválido e aceita PNG válido.

## Limites e notas honestas

- O envio de e-mail real depende de SMTP configurado por ambiente; em teste/dev o transporte é de log/arquivo. O fluxo de token foi testado de ponta a ponta no teste de integração.
- A cobertura de axe não passou por todas as telas autenticadas em todas as resoluções; passou pelas telas-chave do fluxo.
- O PWA é básico (manifest + service worker simples) para painel/cozinha; não há modo offline completo.
- O Dockerfile é enxuto e assume `dist/` já gerado (não faz build dentro da imagem).
- Não há CI configurado neste repositório.
- Os screenshots em `docs/screenshots/` são reais, gerados pelo Playwright durante a execução.
