# Oficina 15 — Chapas parametrizáveis de MDF

Mundo branco quadriculado em primeira pessoa, personagem original e chapas independentes. 1 unidade = 1 m; todas as dimensões de marcenaria são informadas em mm. Eixos locais: X largura, Y espessura, Z comprimento. A massa é volume × densidade estimada de 750 kg/m³; não representa um fabricante específico.

## Interação
- Clique/toque diretamente em uma chapa, ou mire nela e pressione I no desktop.
- O objeto selecionado fica destacado com três anéis e um menu contextual. Toque na ficha de MDF no topo para editar dimensões e acabamento ou criar uma nova chapa (até 12). Alterar dimensões é um recurso de modelagem do protótipo, não uma operação de corte.
- X: arraste verticalmente para inclinar. Y/Z: arraste horizontalmente. Toque curto: 15°.
- Mover: a peça acompanha a mira. Fixar: permanece no local sem gravidade até Soltar. Roda do mouse ajusta a distância.
- Soltar/Esc: devolve a chapa à física. Clique/toque outra peça para selecioná-la.
- WASD/setas no PC; deslize lado esquerdo para andar, direito para olhar no celular. Clique no fundo para capturar o mouse no PC; arraste o fundo para olhar enquanto selecionado.
- Q/E: Y; R/F: X; T/G: Z; M: mover/fixar; X: reiniciar amostras; V: vista frontal; C: agachar.
- Geometria com cantos discretamente biselados, faces e bordas distintas; acabamento cru, branco ou carvalho procedural.
- Física simplificada: contato com chão, gravidade, atrito, inércia retangular e separação por caixas orientadas (SAT). Colisões entre peças são aproximadas, sem simulação estrutural ou juntas; o jogador pode atravessar chapas. WebGL necessário para visualizar placas e personagem. Sem persistência da sessão.

## Referências
- [WebGL](https://developer.mozilla.org/docs/Web/API/WebGL_API)
- [Pointer Events](https://developer.mozilla.org/docs/Web/API/Pointer_events)
- [Pointer Lock API](https://developer.mozilla.org/docs/Web/API/Pointer_Lock_API)
- [HTMLDialogElement](https://developer.mozilla.org/docs/Web/API/HTMLDialogElement)
- [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)

https://gustavopilar.github.io/Oficina_15/
