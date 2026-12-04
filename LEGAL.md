# Notas legais e de privacidade

## O que o Comandê não faz

- Não processa pagamentos.
- Não faz delivery.
- Não integra com iFood.
- Não emite nota fiscal.
- Não faz controle fiscal, contábil ou financeiro completo.

## Dados pessoais

O Comandê foi desenhado para coletar o mínimo necessário:

- Conta do dono: nome, e-mail e senha (armazenada como hash com scrypt).
- Estabelecimento: nome, cidade, WhatsApp (opcional).
- Pedidos: nome do cliente é opcional; observações do pedido/item são informadas pelo cliente.

Não há cadastro de cliente final com senha.

## Sessão e segurança

- Sessão por cookie HttpOnly com SameSite=Lax.
- Verificação de origem em requisições de mutação.
- Rate limit configurável por IP.
- Dados do painel protegidos por autenticação e escopo por estabelecimento.

## Retenção

A retenção de pedidos e dados operacionais é configurável pela operação do estabelecimento (por exemplo, por rotina de limpeza/backup do banco). O software não envia dados para terceiros por padrão.

## E-mail

A recuperação de senha usa e-mail com link de uso único e expiração. Em desenvolvimento, o envio pode ser registrado em log/arquivo local.
