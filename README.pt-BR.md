<a id="readme-top"></a>

<div align="center">

<img src="./src/web/public/logo.svg" alt="Azrik" width="160">

# Azrik

**A comanda de papel que virou tela.**

Cardápio digital por QR e pedidos ao vivo para lanchonete, padaria, food truck e restaurante pequeno. O cliente pede pelo celular; o pedido aparece na cozinha na hora.

[Início rápido](#início-rápido) · [O que é](#o-que-é) · [O que valida](#o-que-valida) · [Testes](#como-testar) · [Licença](#licença)

**Idioma:** [English](README.md) · [Português (BR)](README.pt-BR.md)

</div>

> [!IMPORTANT]
> Demonstração local, sem gateway de pagamento online, sem delivery e sem integração com iFood. O Azrik organiza o pedido (mesa/balcão/retirada), o registro do recebimento no balcão (Pix/dinheiro/cartão, parcial ou parcelado, com recibo) e o acompanhamento; não cobra online nem emite nota fiscal.

<div align="center">
  <img src="./docs/assets/preview.gif" alt="Fluxo do Azrik: cliente monta o pedido pelo cardápio e a cozinha recebe ao vivo" width="760">
</div>

## Links rápidos

- [O que é / o que não é](#o-que-é)
- [Início rápido](#início-rápido)
- [O que o Azrik valida](#o-que-valida)
- [Capturas](#capturas)
- [Como testar (o mesmo comando do CI)](#como-testar)
- [Decisões](#decisões)
- [Contribuir](CONTRIBUTING.md)

## O que é

O Azrik é um sistema web (um único processo Node.js) para operação pequena de alimentação. O dono cadastra a casa e o cardápio, imprime o QR de cada mesa e acompanha os pedidos em tempo real. O cliente abre o QR, vê o cardápio no celular, monta o pedido e acompanha o status ("Recebido", "Preparando", "Pronto") sem instalar aplicativo.

O painel do balcão e a tela de cozinha (KDS) recebem os pedidos por WebSocket. A cozinha tem modo escuro, urgência por tempo e aviso sonoro opcional. O cardápio suporta categorias, fotos, tags (vegetariano/vegano/sem glúten/sem lactose/picante), opções com acréscimo e item indisponível.

O foco é ser direto para quem serve de verdade: lanchonete, padaria, cafeteria, food truck e restaurante pequeno.

## O que não é

- Não processa pagamento online (sem gateway): o recebimento no balcão é registrado, não cobrado pela internet.
- Não faz delivery.
- Não integra com iFood.
- Não emite nota fiscal.
- Não calcula imposto nem fiscal.
- Não promete fila mágica: organiza o pedido e o fluxo da casa.

## Início rápido

Requisitos: Node.js 22+ e npm.

```bash
npm install
npm run build
AZRIK_SEED=1 npm start
```

Saída esperada (o servidor sobe e registra a porta):

```text
Azrik rodando em http://127.0.0.1:3000
```

Abrir `http://127.0.0.1:3000`. Para ver o painel com dados de exemplo, entre com a conta de demonstração (existe só no seed/README, não aparece na tela):

| Campo  | Valor              |
| ------ | ------------------ |
| E-mail | `demo@azrik.local` |
| Senha  | `azrik123`         |

Para conferir a API:

```bash
curl -s http://127.0.0.1:3000/api/health
# saída esperada:
# {"ok":true}
```

## Recursos

| O que você pode verificar                                            | Onde                                       |
| -------------------------------------------------------------------- | ------------------------------------------ |
| Cardápio público por QR da mesa (com código secreto)                 | `/c/:slug/m/:codigo`                       |
| Pedido do cliente no celular (mesa)                                  | cardápio público → carrinho → enviar       |
| Acompanhamento do pedido em tempo real                               | `/c/:slug/pedido/:token`                   |
| Painel de pedidos ao vivo                                            | `/painel/pedidos`                          |
| Tela de cozinha (KDS), modo escuro, urgência por tempo               | `/cozinha`                                 |
| Pedido de balcão/retirada                                            | `/painel/pedidos`                          |
| Receber pagamento (integral, metade, valor livre ou parcelado 2–12x) | `/painel/pedidos` → Receber                |
| Conta da mesa (em aberto por mesa, receber por pedido)               | `/painel/mesas` → Ver conta                |
| Editor de cardápio (categorias, itens, fotos, tags, opções)          | `/painel/cardapio`                         |
| Mesas com QR para impressão                                          | `/painel/mesas` e `/painel/mesas/imprimir` |
| Relatório por período (recebido, a receber, parcelas a vencer) e CSV | `/painel/relatorios`                       |
| Conta do dono (cadastro, login, recuperação de senha, apagar conta)  | `/criar-conta`, `/entrar`                  |

## O que o Azrik valida

Cada regra abaixo é aplicada no servidor (autoridade) e coberta por teste.

| Regra                            | Como é validada                                                                                                                      | Teste                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Preço calculado no servidor      | o total é recalculado a partir do cardápio; preço adulterado enviado pelo cliente é ignorado                                         | [`tests/api-orders.test.ts`](tests/api-orders.test.ts)                                                                           |
| Opções mín/máx e opção inválida  | grupo obrigatório, máximo de escolhas e opção de outro item/grupo são recusados                                                      | [`tests/domain.test.ts`](tests/domain.test.ts), [`tests/api-orders.test.ts`](tests/api-orders.test.ts)                           |
| Mesa/código válido               | pedido só entra com slug + código de mesa ativo; código errado não cria pedido                                                       | [`tests/api-orders.test.ts`](tests/api-orders.test.ts)                                                                           |
| Casa fechada / item indisponível | estabelecimento fechado recusa pedido; item indisponível é recusado com mensagem                                                     | [`tests/api-orders.test.ts`](tests/api-orders.test.ts)                                                                           |
| Cooldown por mesa                | dois pedidos seguidos da mesma mesa dentro da janela são recusados (configurável)                                                    | [`tests/api-orders.test.ts`](tests/api-orders.test.ts)                                                                           |
| Transição de status              | só transições válidas (`novo → preparando → pronto → entregue`, cancelamento com motivo)                                             | [`tests/domain.test.ts`](tests/domain.test.ts), [`tests/api-orders.test.ts`](tests/api-orders.test.ts)                           |
| Autorização por dono (IDOR)      | rotas do painel exigem sessão e escopo do estabelecimento; dado de outro dono não vaza                                               | [`tests/api-idor.test.ts`](tests/api-idor.test.ts)                                                                               |
| Upload de foto                   | apenas JPG/PNG/WebP, assinatura do arquivo conferida, máximo 1 MB                                                                    | [`tests/api-reports-upload-ws.test.ts`](tests/api-reports-upload-ws.test.ts)                                                     |
| Login/recuperação de senha       | credencial errada não revela conta; token de redefinição é de uso único e expira                                                     | [`tests/api-hardening.test.ts`](tests/api-hardening.test.ts)                                                                     |
| Rate limit em rotas sensíveis    | limite em login/cadastro/recuperação/senha e criação pública de pedido; rotas comuns não são limitadas por IP de Wi-Fi compartilhado | [`tests/api-hardening.test.ts`](tests/api-hardening.test.ts)                                                                     |
| Pagamento calculado no servidor  | total/pago/resto recalculados no servidor; recusa valor maior que o resto e pagamento em pedido cancelado                            | [`tests/payments.test.ts`](tests/payments.test.ts)                                                                               |
| Parcelado 2–12x                  | parcelas iguais em centavos (resto na última), 1ª paga na hora, vencimentos mensais (31/01 → 28/02)                                  | [`tests/payments.test.ts`](tests/payments.test.ts)                                                                               |
| Baixa e estorno                  | só pendente recebe baixa; só pago é estornado (recibo mantido, marcado como estornado); cada pagamento tem código de recibo único    | [`tests/payments.test.ts`](tests/payments.test.ts)                                                                               |
| IDOR em pagamentos e conta       | pagamento, recibo e conta da mesa de outro estabelecimento não vazam                                                                 | [`tests/payments.test.ts`](tests/payments.test.ts)                                                                               |
| Fechamento honesto               | relatório separa receita (pedidos) de recebido (caixa) e a receber; CSV ganha `pago_centavos`/`resto_centavos`                       | [`tests/payments.test.ts`](tests/payments.test.ts), [`tests/api-reports-upload-ws.test.ts`](tests/api-reports-upload-ws.test.ts) |

## Capturas

| Superfície          | Captura                                                           |
| ------------------- | ----------------------------------------------------------------- |
| Landing (desktop)   | ![Landing](docs/screenshots/landing-1440.png)                     |
| Cardápio no celular | ![Cardápio no celular](docs/screenshots/cardapio-cliente-360.png) |
| Painel de pedidos   | ![Painel de pedidos](docs/screenshots/painel-pedidos-1440.png)    |
| Receber pagamento   | ![Receber pagamento](docs/screenshots/pagamento-1440.png)         |
| Recibo              | ![Recibo](docs/screenshots/recibo-1440.png)                       |
| Conta da mesa       | ![Conta da mesa](docs/screenshots/conta-mesa-1440.png)            |
| Cozinha (KDS)       | ![Cozinha](docs/screenshots/kds-1920.png)                         |
| Editor de cardápio  | ![Editor de cardápio](docs/screenshots/editor-cardapio-1440.png)  |
| Mesas e QR          | ![Mesas e QR](docs/screenshots/mesas-qr-1440.png)                 |
| Relatórios          | ![Relatórios](docs/screenshots/relatorios-1440.png)               |

Mais capturas (onboarding, configurações, acompanhamento do cliente, mobile) em [`docs/screenshots/`](docs/screenshots/).

## Requisitos

- Node.js 22+ (testado com Node 24)
- npm
- Chromium/Chrome (para o e2e com Playwright, canal `chrome`)

## Instalação

```bash
npm install
```

## Rodar a partir do código-fonte

Desenvolvimento (servidor com recarga):

```bash
npm run dev
```

Build e execução:

```bash
npm run build
npm start
```

Variáveis de ambiente principais:

- `PORT` (padrão: `3000`)
- `AZRIK_DB_PATH` (padrão: `data/azrik.sqlite`)
- `AZRIK_BASE_URL` (padrão: `http://127.0.0.1:3000`)
- `AZRIK_SESSION_SECRET` (obrigatório em produção)
- `AZRIK_MAIL_MODE` (`log` em dev; configure SMTP em produção)
- `AZRIK_SMTP_HOST` / `PORT` / `USER` / `PASS` / `FROM`
- `AZRIK_ORDER_COOLDOWN_SECONDS` (padrão: `20`)
- `AZRIK_SEED` (`1` carrega a casa de demonstração)

> **Nota:** As variáveis `COMANDE_*` são mantidas como fallback para migração retroativa.

## Como testar

O CI roda exatamente este comando:

```bash
npm run check
```

Por etapa:

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
npm run build
npm run test:e2e
```

O e2e usa Playwright com canal `chrome` e banco isolado. Para gerar as capturas:

```bash
npm run screenshots
```

## Decisões

| Pasta/arquivo                | Decisão                                                      | Por quê                                                 |
| ---------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| `src/server/`                | API Fastify + WebSocket no mesmo processo                    | um deploy simples, um processo, menos peça para quebrar |
| `src/server/routes/`         | um arquivo por assunto (auth, cardápio, pedidos, público...) | leitura rápida e mudança localizada                     |
| `src/server/domain/`         | regras puras (preço, status, dia)                            | testáveis sem banco/HTTP                                |
| `src/shared/`                | tipos compartilhados                                         | contrato único entre API e front                        |
| `migrations/`                | SQL versionado próprio                                       | previsível, sem ORM mágico                              |
| `node:sqlite` (DatabaseSync) | SQLite embutido no Node                                      | zero dependência nativa, portátil                       |
| `tests/` + `e2e/`            | Vitest (domínio/integração) + Playwright (fluxo real + axe)  | cobre regra e experiência de uso                        |
| `examples/`                  | scripts executáveis (criar pedido, ouvir cozinha)            | uso real da API/WS, sem adivinhar                       |

Decisões detalhadas: [`docs/decisions.md`](docs/decisions.md).

## Privacidade

O Azrik guarda o mínimo para operar: conta do dono, cardápio e pedidos. O nome do cliente no pedido é opcional. Não há rastreamento de terceiros no produto. Veja [LEGAL.md](LEGAL.md).

## Limitações conhecidas

- PWA básica (casco/ativos estáticos), sem modo offline de dados.
- SMTP real depende de configuração do ambiente (o fluxo é coberto com transporte de log/arquivo nos testes).
- Sem gateway de pagamento online: o Azrik registra o dinheiro que entrou no balcão, não cobra pela internet.
- Sem multiusuário por estabelecimento (um dono por conta).

## Roteiro

- [x] Cardápio por QR da mesa com código secreto
- [x] Pedido do cliente, painel e cozinha ao vivo (WebSocket)
- [x] Editor de cardápio, mesas/QR, relatórios/CSV
- [x] Conta do dono com recuperação de senha por e-mail
- [x] Testes de domínio, integração e e2e (axe)
- [x] Registro de recebimento no balcão (Pix/dinheiro/cartão, parcial, parcelado, recibo) e conta da mesa
- [ ] Gateway de pagamento online (fora do escopo atual)
- [ ] Multiusuário/garçom por estabelecimento

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md). Para falhas de segurança, veja [SECURITY.md](SECURITY.md).

## Licença

MIT. Veja [LICENSE](LICENSE).

## Autor

Edson Cantuaria — [edsondev.com.br](https://edsondev.com.br)
