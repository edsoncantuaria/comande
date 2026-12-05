# Política de segurança

## Versões cobertas

Correções de segurança são avaliadas na branch `main` e na versão publicada mais recente. Antes de reportar, confirme se o problema ainda acontece em uma dessas versões e inclua a versão/commit testado.

## Como reportar uma vulnerabilidade

**Não abra issue pública para falhas de segurança.**

Envie um e-mail para [edsoncantuaria@outlook.com](mailto:edsoncantuaria@outlook.com) com:

- versão/commit afetado e como você executou o Comandê;
- impacto que você acredita ser possível;
- passos mínimos para reproduzir (ou prova de conceito segura);
- configuração necessária (ex.: variáveis de ambiente relevantes), sem segredos;
- logs/capturas com dados sensíveis removidos.

Não envie senhas, tokens ou dados reais de clientes. Se precisar compartilhar algo sensível, avise no primeiro contato para combinarmos um canal adequado.

## O que está em escopo

- autenticação, sessão, recuperação de senha e autorização por estabelecimento (IDOR);
- validação de entrada, upload de arquivos e exposição de dados;
- WebSocket (vazamento de evento entre estabelecimentos/pedidos);
- cabeçalhos de segurança, CSRF/Origin, rate limit e configuração padrão insegura;
- dependências e configuração de execução do projeto.

## Divulgação coordenada

Mantenha o reporte privado até haver correção disponível. Combine o prazo de divulgação comigo na resposta do e-mail. Se quiser crédito público pelo reporte, inclua como prefere ser citado.
