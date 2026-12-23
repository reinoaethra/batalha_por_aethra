# Integração das miniaturas de classes — v2.1.1

## Apresentação visual

| Classe | Apresentação | Perfil | Miniatura |
|---|---|---|---|
| Guerreiro | Masculina | `assets/classes/guardiao/profile.jpg` | `assets/classes/guardiao/miniature.png` |
| Paladino | Masculina | `assets/classes/paladino/profile.jpg` | `assets/classes/paladino/miniature.png` |
| Arcano | Masculina | `assets/classes/arcanista/profile.jpg` | `assets/classes/arcanista/miniature.png` |
| Patrulheiro | Feminina | `assets/classes/explorador/profile.jpg` | `assets/classes/explorador/miniature.png` |
| Assassino | Feminina | `assets/classes/duelista/profile.jpg` | `assets/classes/duelista/miniature.png` |
| Clérigo | Feminina | `assets/classes/oraculo/profile.jpg` | `assets/classes/oraculo/miniature.png` |
| Invocador | Masculina | `assets/classes/artifice/profile.jpg` | `assets/classes/artifice/miniature.png` |
| Druida | Feminina | `assets/classes/druida/profile.jpg` | `assets/classes/druida/miniature.png` |

As chaves internas (`guardiao`, `paladino`, `arcanista`, `explorador`, `duelista`, `oraculo`, `artifice`, `druida`) não foram renomeadas. Isso preserva as fichas e relações existentes no banco.

## Uso dentro do aplicativo

`portraitFor(class_key)` resolve a imagem de perfil padrão local. `miniatureFor(class_key)` resolve a imagem PNG transparente correspondente. As funções continuam priorizando uma imagem personalizada registrada no Storage para a conta/anfitrião; quando não há substituição cadastrada, usam os assets locais da v2.1.1.

A miniatura aparece na área **Companhia** do painel de combate, como peça visual individual. Ela não oferece rotação 3D nem movimentação em grade.

## Integridade dos arquivos

O catálogo `assets/classes/manifest.json` declara caminhos, tipo MIME, dimensões, gênero de apresentação e transparência. O catálogo geral `assets/miniatures/catalogo-miniaturas.json` inclui também a lista `class_art_v211`.


## Prioridade das imagens

Os arquivos oficiais incluídos neste pacote são usados por padrão. Imagens personalizadas antigas do Storage não substituem automaticamente os novos assets: o jogador precisa marcar **Usar imagens personalizadas salvas no Supabase** em Configurações. Ao enviar uma nova imagem, essa opção é ativada automaticamente no navegador atual.
