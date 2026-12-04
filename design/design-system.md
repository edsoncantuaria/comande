# Comandê — sistema visual (partido do Stitch projeto 8500790556015944610; reimplementar, não copiar)

Conceito: a comanda de papel que virou tela. Cantos de bilhete com picote, número do pedido grande, carimbo de estado.
Cliente (cardápio, claro): fundo creme #FAF6F0, cartões #FFFFFF com borda rgba(31,23,19,.08), areia #F2EAE0 para agrupamentos, tinta marrom-café #1F1713, texto secundário #6E6259,
primária terracota/páprica #D95D24 (pressionado #B84B1A), verde-erva #2E6B4E só para selos vegetariano/vegano e confirmações. Proibido azul de link/foco: foco = anel 2px #D95D24.
Tipografia: Playfair Display 600 (nome da casa, categorias, nomes de prato) + Plus Jakarta Sans (descrições, preços, controles, tabular-nums nos preços). Self-hosted via @fontsource.
Formas: cartões 16px, controles 8px, chips e botões pílula, bottom sheet 24px no topo. Sombra quente 0 4px 16px rgba(31,23,19,.05); flutuantes 0 12px 32px rgba(31,23,19,.12).
Barra de pedido fixa embaixo (fundo #1F1713, texto creme, botão #D95D24) quando há itens. Chips de categoria sticky (inativo areia, ativo tinta).
Foto do prato é OPCIONAL: sem foto o cartão é tipográfico e bonito (nome em Playfair, preço, selos), nunca um quadrado cinza vazio.
Painel (admin/balcão, claro): mesma paleta, densidade maior, tabelas com hairlines, estados como carimbos (Novo terracota, Preparando âmbar #B7791F, Pronto verde, Entregue cinza, Cancelado vermelho tijolo #B83A2D).
Cozinha (KDS, tema escuro próprio): grafite #16130F, cartões #211C17, texto creme #F4EDE4. Colunas Novo / Preparando / Pronto. Cabeçalho do cartão muda de cor por urgência (normal, atenção >10 min âmbar, atrasado >20 min vermelho tijolo; limites configuráveis). Número da mesa/senha enorme (>=48px), itens >=28px, observações do cliente em destaque com contorno (alergia/sem cebola). Legível a 2 metros, botões enormes. Relógio e contadores por coluna no topo. Aviso sonoro opcional (WebAudio) ao entrar pedido, com botão liga/desliga e respeito ao gesto do usuário.
Logo: SVG simples e marcante: bilhete de comanda com picote e um "C" ou check, versão clara/escura, favicon, ícones PWA, OG.
Sem emojis, sem azul corporativo, sem glow neon, sem foto de banco de imagem, sem dado inventado de métrica real. Acessibilidade AA (contraste do terracota sobre creme: usar #A23900 para texto pequeno), foco visível, alvos >=44px, prefers-reduced-motion, sem rolagem horizontal de página em 360px.
