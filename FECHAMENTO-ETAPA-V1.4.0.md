# Fechamento da etapa v1.4.0 — Batalha por Aethra

## Conteúdo adicional desta entrega

- Integração dos caminhos de miniaturas nos cartões dos NPCs e na janela de diálogo.
- 9 miniaturas de classes em `assets/miniatures/classes/`.
- 32 miniaturas PNG de monstros e os SVGs disponíveis em `assets/miniatures/monsters/`.
- 4 SVGs de chefes em `assets/miniatures/bosses/`.
- 12 tokens visuais de NPC em `assets/miniatures/npcs/`, vinculados ao catálogo público.
- Inventário central em `assets/miniatures/catalogo-miniaturas.json`.

## Publicação

1. Faça backup do repositório GitHub Pages.
2. Extraia este pacote e copie os arquivos para a raiz do repositório, mesclando as pastas `assets/`.
3. Preserve o `config.js` já configurado.
4. Não publique o arquivo SQL privado de NPCs.
5. Publique o commit e faça recarga forçada do site.

## Supabase

Nenhuma migração adicional é necessária para os assets. A migração v1.4.0 corrigida já foi executada com sucesso na atualização anterior. Não repita o SQL nem o seed privado caso já estejam aplicados.

## Teste de aceitação

- Abrir uma campanha e entrar no painel Exploração e Interação.
- Conferir que cada NPC do cenário aparece com sua miniatura no cartão.
- Abrir Conversar e conferir a miniatura na janela.
- Conferir NPCs de mapas diferentes em computador e celular.
- Confirmar que Notas do Mestre continuam visíveis apenas para o anfitrião.

## Limite técnico

As miniaturas PNG de classes e monstros são renders estáticos recebidos pelo usuário; os SVGs são vetores. Os doze NPCs receberam tokens 2D derivados dos retratos do próprio projeto para serem utilizáveis na interface. O arquivo enviado não continha malhas 3D GLB/GLTF/OBJ/STL de corpo inteiro para todos os NPCs. O módulo de combate/movimentação tática continua sendo trabalho de uma etapa posterior.
