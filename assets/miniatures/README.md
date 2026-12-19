# Miniaturas — Batalha por Aethra v1.4.0 (fechamento)

## O que foi incluído

- `classes/`: nove miniaturas PNG das classes/personagens recebidas.
- `monsters/`: 32 miniaturas PNG e os SVGs vetoriais disponíveis no RAR.
- `bosses/`: quatro SVGs de chefes.
- `npcs/`: 12 tokens individuais de NPC, derivados dos retratos públicos já existentes; também preserva `npc-elder-model.png`, a miniatura estática fornecida como referência.
- `catalogo-miniaturas.json`: inventário dos recursos e vínculos.

## Sobre o formato

As miniaturas de classes e monstros recebidas são PNGs transparentes com aparência de esculturas estáticas; os arquivos SVG são ilustrações vetoriais. Não há malhas 3D editáveis de personagens/NPCs (GLB, GLTF, OBJ ou STL) no arquivo recebido.

Os NPCs não possuíam onze modelos completos de corpo no RAR. Para que todos tenham um identificador visual no jogo nesta etapa, os doze tokens foram montados a partir dos retratos oficiais do catálogo, com acabamento monocromático, moldura e pedestal. Eles são tokens 2D da interface, não malhas 3D nem esculturas de corpo inteiro.

## Uso na aplicação

O catálogo público `assets/npcs/catalogo-publico.json` possui o campo `miniature`. A interface de Exploração e Interação utiliza esse caminho nos cartões e na janela de diálogo. Se um arquivo de miniatura não estiver disponível, o código usa o retrato como fallback.

## Supabase

As miniaturas são arquivos estáticos e dados públicos de apresentação. Não exigem tabela, RPC, política RLS ou migração SQL. Os segredos e notas privadas dos NPCs permanecem no banco e não foram copiados para este catálogo.
