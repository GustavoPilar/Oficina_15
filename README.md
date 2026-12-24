# Oficina 15 — Manipulação direta

Mundo branco quadriculado, personagem original e cubo de madeira de 240 × 240 × 240 mm. Não há pegada nem animação de manuseio pelas mãos.

## Interação
- Clique/toque diretamente no cubo, ou mire nele e pressione I no desktop.
- O objeto selecionado fica destacado com três anéis e um menu contextual.
- X: arraste verticalmente para inclinar. Y: arraste horizontalmente para girar. Z: arraste horizontalmente para rolar lateralmente. Um toque curto gira 15°; os controles exibem os ângulos acumulados desde a seleção.
- Mover: o cubo acompanha a mira enquanto você se desloca ou gira a câmera. Fixar: mantém a posição sem gravidade até Soltar. Durante o movimento, a roda do mouse ajusta a distância.
- Soltar: libera o objeto à física. Esc também solta.
- WASD/setas no PC; arraste o lado esquerdo para caminhar e o direito para olhar no celular. No PC, clique no fundo para capturar o mouse; ao selecionar, o cursor volta para operar o menu. Arraste o fundo para olhar enquanto selecionado.
- Q/E: eixo Y; R/F: eixo X; T/G: eixo Z; M: movimentar/fixar; X: reiniciar; V: vista frontal; C: agachar.
- A rotação é composta por três parâmetros independentes (ordem Y-X-Z) em relação à orientação inicial.
- Física de chão com gravidade, contato, atrito e repouso. Seleção suspende a dinâmica, sem pegada física. WebGL é requerido para o personagem e o cubo.

## Referências
- [WebGL](https://developer.mozilla.org/docs/Web/API/WebGL_API)
- [Pointer Events](https://developer.mozilla.org/docs/Web/API/Pointer_events)
- [Pointer Lock API](https://developer.mozilla.org/docs/Web/API/Pointer_Lock_API)
- [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)

https://gustavopilar.github.io/Oficina_15/
