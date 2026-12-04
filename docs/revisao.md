# Revisão

Data: 2026-12-04 (rodada de endurecimento de testes)

## Números reais (verificados nesta máquina)

Comandos rodados com limite de memória (`systemd-run --user --scope -p MemoryMax=2G -p MemorySwapMax=0`), um por vez:

- `npm run typecheck`: passou (tsconfig web, server e tests).
- `npm run lint`: passou.
- `npm test` (Vitest, `--pool=forks --poolOptions.forks.maxForks=1`): **8 arquivos, 72 testes, 72 passaram**.
- `npm run e2e` (Playwright + axe, canal chrome): **21 testes, 21 passaram** na execução completa, com a regra `color-contrast` LIGADA (WCAG AA). Os 3 timeouts de login vistos antes eram do limite de IP global (veja Correções), não de memória.

## O que foi coberto nesta rodada

- Domínio: cálculo de total com opções (única/múltipla, mínimo/máximo, acréscimo), rejeição de opção inválida/duplicada, validação de grupos, transições de status válidas/inválidas, formatação/chave de dia com fuso (relógio controlável).
- API (fastify.inject): total calculado no servidor (cliente manda preço adulterado e é ignorado), recusa de opção inválida, casa fechada, item indisponível, código de mesa errado, cooldown por mesa (recusa antes do tempo e aceita depois), numeração diária reinicia no dia seguinte (relógio fake), todas as transições de status válidas/inválidas, cancelamento exige motivo, login errado, recuperação de senha completa (token do e-mail de log, uso único, expirado, senha nova funciona e antiga não), esqueci-senha não revela existência de conta, alterar senha invalida outras sessões, apagar conta remove dados, rate limit de login/registro via `COMANDE_RATE_LIMIT`, cabeçalhos de segurança.
- IDOR (usuário B vs A): categoria (editar/excluir/reordenar), item (editar/excluir/reordenar/foto upload/foto delete), grupo/opção (CRUD), mesa (editar/excluir/QR/regenerar código), pedido (ler/mudar status), relatório e CSV escopados por sessão.
- Relatório/CSV: totais, ticket médio, itens mais vendidos e tempo médio até pronto conferidos à mão; CSV com BOM, `;`, escape de aspas/quebra de linha e valor em reais.
- Upload: rejeita conteúdo falso com extensão de imagem, rejeita acima de 1 MB, rejeita tipo inválido (GIF).
- WebSocket (real): painel de B não recebe eventos de A; WS do pedido só recebe o próprio pedido.
- Playwright + axe (serious/critical, sem overflow horizontal): landing, login, registro, esqueci, redefinir, 403/404/429/500, cardápio cliente, bottom sheet do item, carrinho, acompanhamento, painel de pedidos, editor de cardápio, mesas, imprimir QRs, relatórios, configurações em 1440/768/360; onboarding em 1440/768/360; KDS em 1920/1440/768/360.
- Fluxos e2e: cadastro→onboarding→criar item com foto/opção→esconder item→cliente não vê; recuperação de senha lendo link do transporte de log; casa fechada mostra aviso; cancelar pedido pelo modal do sistema (falha se abrir diálogo nativo); KDS som liga/desliga; KDS urgência por tempo (relógio controlado); KDS queda de WS mostra "Reconectando..." e ressincroniza ao voltar.

## Correções aplicadas (causa raiz)

- `src/server/app.ts`: o handler de erro não reconhecia o objeto lançado pelo rate-limit (`{error:"rate_limited",...}` sem `statusCode`) e retornava 500; passou a tratar `rate_limited`/429 corretamente.
- `src/web/public/sw.js`: service worker passou a cachear apenas o casco (`/`) e ativos estáticos por extensão/path; navegações autenticadas não são mais armazenadas por URL e respostas de API/WS/uploads continuam fora do cache.
- `src/web/pages/PublicMenuPage.tsx`: itens indisponíveis ("esconder item") deixaram de aparecer no cardápio público (antes apareciam como "Esgotado").
- `src/web/pages/PrintTablesPage.tsx`: grade de impressão ajustada para não estourar largura em 360 px (mantém 2 colunas na impressão).

## Limites e notas honestas

- Axe roda com todas as regras sérias/críticas, inclusive contraste. Ao religar o contraste apareceram falhas reais (branco sobre #D95D24 = 3,78:1); o botão primário passou a #B84B1A (5,17:1 com branco) e o texto de urgência na cozinha escura a #F0875A.
- Execução completa do Playwright sob cgroup de 2 GB mostrou 3 timeouts transitórios de login em 21 testes; rerun isolado passou. É fragilidade do ambiente de teste sob limite de memória, não erro funcional reproduzido.
- `COMANDE_ORDER_COOLDOWN_SECONDS=0`, `COMANDE_RATE_LIMIT=1000` e `COMANDE_ORDER_RATE_LIMIT=1000` só existem na config do e2e; o comportamento real é coberto pelos testes de API.
- SMTP real não foi validado (fluxo coberto com transporte de log/arquivo).
- PWA continua básica (casco + ativos estáticos, sem offline de dados).
- Não há CI configurado.
- Screenshots existentes não foram regenerados (mudança de UI limitada à impressão em viewport pequena e à ocultação de item indisponível no cardápio público).


## Correções da validação final
- Limite de requisições: havia um limite global por IP (60/min) em TODAS as rotas, o que derrubaria uma lanchonete inteira (todos os clientes usam o mesmo Wi-Fi) e a cozinha, que recarrega a lista ao reconectar. Agora o limite vale só em cadastro, login, recuperação e alteração de senha (COMANDE_RATE_LIMIT, padrão 10/min) e na criação de pedido público (COMANDE_ORDER_RATE_LIMIT, padrão 30/min). Teste novo prova que o tráfego comum não é limitado.
- Cozinha: tempo de espera nunca negativo.
- E2E do fluxo completo agora acha o pedido pelo nome único do cliente (o banco é compartilhado entre os testes).
- Vitest: 73 testes.
