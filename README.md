# Oficina 15 — Laboratório de interação

A oficina ainda é um mundo branco quadriculado em primeira pessoa, com um personagem articulado original e um cubo de madeira de 240 × 240 × 240 mm para testar a interação.

## Desktop
- WASD ou setas: movimentação. Clique para capturar o mouse; Esc libera o mouse.
- Mire no cubo e aproxime-se. Botão esquerdo: mão esquerda; direito: mão direita. Clique novamente com a mesma mão para soltar. Atalhos Z e G executam as mesmas ações.
- O personagem se agacha automaticamente para pegar o cubo no chão. C alterna o agachamento manual.
- Q/E: girar lateralmente; R/F ou a roda do mouse: inclinar o objeto.
- V: alterna uma vista frontal para conferir o personagem; X: recolocar o cubo no chão à frente.
- Enquanto uma mão está segurando o cubo, acione a outra para segurá-lo com as duas. Solte cada mão separadamente.

## Celular
- Arrastar o lado esquerdo: movimentação; arrastar o direito: câmera.
- Um toque curto na metade esquerda aciona a mão esquerda; na metade direita, a direita. Mire pela marca central antes de tocar.
- Enquanto segura o cubo, use dois dedos na metade direita para girá-lo (torção) ou aproximá-lo e afastá-lo (pinça).
- Nenhum botão permanente aparece sobre o jogo.

## Implementação
- Renderização WebGL com profundidade compartilhada, grade de 1 m e cubo com material procedural de madeira.
- GLB humano original com 47 articulações; IK de braços, agachamento, dedos e duas pegadas independentes.
- Física em SI, gravidade 9,81 m/s², transformação por quaternions, contato com plano, atrito, restituição e repouso; colisão simplificada jogador–cubo.
- A pegada é uma restrição cinemática, ainda sem simulação de forças/dedos individuais contra a madeira. Só há um objeto para testar; não há física entre múltiplos objetos.
- O modo Canvas 2D de compatibilidade exibe apenas a grade. WebGL é necessário para o corpo e o cubo.
- O GLB contém as cores e o esqueleto. Para reconstruí-lo: Python, NumPy, SciPy, Pillow e Blender; execute `python build-character.py /caminho/da/referencia-aprovada.png`.

## Referências oficiais
- [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- [WebGL](https://developer.mozilla.org/docs/Web/API/WebGL_API)
- [Pointer Lock API](https://developer.mozilla.org/docs/Web/API/Pointer_Lock_API)
- [Pointer Events](https://developer.mozilla.org/docs/Web/API/Pointer_events)

https://gustavopilar.github.io/Oficina_15/
