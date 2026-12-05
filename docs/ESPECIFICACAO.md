# Comandê — especificação

Produto: SaaS brasileiro (somente PT-BR) para lanchonete, padaria, food truck e restaurante pequeno. O cliente lê o QR da mesa, vê o cardápio no celular e faz o pedido; o pedido aparece AO VIVO na tela da cozinha e no painel do balcão; o cliente acompanha o status. Sem pagamento, sem delivery, sem integração iFood (declarar).
Issues de origem: edsoncantuaria/edsoncantuaria#34 e #35 (um produto só). Nome: Comandê (de "comanda"; funciona só em PT, é produto BR).

## Stack

Node 22, TypeScript, Fastify 5 (+ @fastify/websocket, @fastify/cookie, @fastify/rate-limit, @fastify/static, @fastify/multipart), SQLite via node:sqlite embutido no Node 24 (DatabaseSync, WAL, migrações SQL versionadas próprias; sem dependência nativa), zod, nodemailer (transporte SMTP por env; em dev/teste transporte "arquivo/log" legível), qrcode (SVG), front React 19 + Vite + Tailwind 4 + React Router, fontes @fontsource (Playfair Display, Plus Jakarta Sans). Testes: Vitest (domínio e API com fastify.inject, WebSocket real), Playwright (channel chrome) + @axe-core/playwright. ESLint + tsc estrito. Um único processo serve API, WebSocket e o front buildado.

## Domínio

- Estabelecimento (conta do dono): nome, slug único público, cidade, WhatsApp opcional, aberto/fechado, taxa de serviço % (apenas informativa na conta), limites de urgência do KDS (min atenção/atrasado).
- Mesa: nome/número, código secreto curto para o QR (impede pedido de longe: /c/{slug}/m/{codigo}). Também existe balcão (senha sequencial do dia) e retirada (nome do cliente).
- Cardápio: categorias (ordem), itens (nome, descrição, preço em centavos, foto opcional jpg/png/webp até 1 MB validada por assinatura de arquivo e reduzida no upload, tags vegetariano/vegano/sem glúten/sem lactose/picante, disponível sim/não = "esconder item", ordem), grupos de opções por item (escolha única ou múltipla, mínimo/máximo, acréscimo em centavos).
- Pedido: origem (mesa/balcão/retirada), itens (snapshot de nome, preço e opções no momento do pedido), quantidade, observação por item e geral, nome do cliente (opcional), número sequencial por dia (#023), total calculado SEMPRE no servidor, status novo → preparando → pronto → entregue ou cancelado (com motivo); só transições válidas; carimbo de tempo de cada transição; token público do pedido para acompanhamento. Anti-abuso: rate limit por IP e por mesa; um pedido novo da mesma mesa só após 20 s do anterior (configurável); estabelecimento fechado não aceita pedido; item indisponível é recusado com mensagem.
- Tempo real: WebSocket autenticado por cookie para painel e KDS (eventos pedido.criado, pedido.atualizado); WebSocket público por token do pedido para o cliente ver "Recebido, Preparando, Pronto". Reconexão automática com backoff e re-sincronização por GET ao reconectar; o KDS mostra "Reconectando..." de forma clara.
- Relatório do dia/período: pedidos, ticket médio, itens mais vendidos, tempo médio até pronto; exportação CSV (UTF-8 BOM, ;).

## Telas (PT-BR)

1. Landing própria (conceito: a comanda; hero com a comanda virando tela; demonstração interativa real do fluxo cliente → cozinha sem dados inventados; "o que o Comandê não faz"). Não repetir esqueleto de outros produtos.
2. Cadastro, login, recuperação de senha REAL (e-mail com link de uso único e expiração, testado), alterar senha, apagar conta. Telas próprias com a identidade do produto. Senha com scrypt, sessão em cookie HttpOnly SameSite=Lax, checagem de Origin em mutações, rate limit configurável (COMANDE_RATE_LIMIT, nunca afrouxar por NODE_ENV).
3. Onboarding: dados da casa, slug, quantas mesas, primeira categoria; opção "carregar cardápio de exemplo".
4. Cardápio (editor): categorias e itens com arrastar/reordenar acessível (botões subir/descer), foto, tags, opções, esconder item.
5. Mesas e QR: lista, QR SVG por mesa, página "Imprimir QRs" com CSS de impressão (A4, 6 por folha) e link do cardápio geral.
6. Pedidos (balcão/garçom): lista ao vivo por status, detalhe, criar pedido de balcão, mudar status, cancelar com motivo (modal do sistema).
7. Cozinha (KDS): tela cheia dedicada (/cozinha), tema escuro, colunas, urgência por tempo, som opcional, funciona em TV/tablet, atalhos de teclado e toque.
8. Cliente: cardápio mobile (/c/{slug}/m/{codigo}), detalhe do item em bottom sheet com opções, carrinho, finalizar (nome opcional, observação), acompanhamento ao vivo (/c/{slug}/pedido/{token}), "casa fechada", item esgotado.
9. Relatórios, configurações, exportação. Páginas 403/404/429/500 próprias. PWA para painel/cozinha. Toda confirmação (cancelar pedido, apagar item/mesa, apagar conta) usa modal do sistema acessível (alertdialog, foco, Esc); NUNCA alert/confirm/prompt.

## Qualidade exigida

- Autorização: tudo escopado ao estabelecimento do usuário (teste IDOR em todas as rotas); rotas públicas só por slug+código da mesa ou token do pedido; entradas validadas com zod; cabeçalhos de segurança (CSP, nosniff, frame-ancestors none, referrer-policy); uploads validados; nenhum dado de outro estabelecimento vaza no WebSocket.
- Testes Vitest: cálculo de total com opções, transições de status, numeração diária, anti-abuso, casa fechada, item indisponível, IDOR, recuperação de senha, upload, WebSocket (cozinha recebe o pedido criado pelo cliente; cliente recebe a mudança de status; usuário de outro estabelecimento não recebe nada). Playwright + axe: landing, auth, onboarding, cardápio cliente mobile, carrinho→pedido→KDS ao vivo (duas páginas), editor, QR/impressão, relatórios; 1440/768/360; sem overflow horizontal; KDS em 1920x1080. Banco do e2e isolado.
- Seed de demonstração: casa fictícia "Cantina do Largo" com cardápio de exemplo SEM fotos protegidas; usuário demo só no README/seed.
- README.md PT-BR, LEGAL.md (o que não faz; dados pessoais mínimos: nome do cliente opcional, retenção configurável), CHANGELOG.md, LICENSE MIT, docs/revisao.md com nota HONESTA e medições reais, Dockerfile enxuto (não construir), docs/screenshots reais.
- Sem emojis, sem dado inventado, sem mencionar nenhuma ferramenta de IA.
