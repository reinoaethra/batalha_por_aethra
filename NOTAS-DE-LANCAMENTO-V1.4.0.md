# Batalha por Aethra — Notas de lançamento v1.4.0

## Exploração e interação com o mundo

A v1.4.0 adiciona a primeira camada jogável de exploração persistente ao Mestre Virtual.

### Conteúdo integrado

- 10 mapas ilustrados enviados pelo usuário, com nomes, categorias, descrições, grade 32 × 18 e escala de 1,5 m por célula.
- Marcadores clicáveis para entradas, pistas, perigos, objetivos e pontos de interesse.
- Marcadores ocultos que só aparecem depois de uma busca bem-sucedida.
- 12 NPCs com retratos individuais, identificação, localização, facção, informações públicas, diálogo inicial, serviços e tags.
- Notas privadas dos NPCs separadas do catálogo público e acessíveis somente ao anfitrião por RPC.

### Sistema D20 de investigação

- Ações de observar, examinar, procurar e interagir.
- CDs por ponto de interesse, com perícias associadas como Percepção, Investigação, Arcanismo e Natureza.
- O servidor calcula o resultado, o bônus de atributo, a proficiência de classe e os bônus de atributos dos equipamentos equipados.
- O teste é registrado no histórico pessoal `character_rolls`.
- Sucessos podem registrar descobertas, revelar marcadores, criar flags e atualizar o progresso das missões do capítulo.

### Sincronização e privacidade

- O cenário ativo é compartilhado pela campanha e só pode ser trocado pelo anfitrião.
- Descobertas e conversas são registradas no banco e sincronizadas com os participantes.
- O catálogo JSON público não contém segredos, motivações privadas, personalidade, voz ou instruções de confiança.
- Segredos e notas de interpretação ficam na tabela protegida `bpa_npc_private_v14`. Somente o anfitrião da campanha pode consultar esses dados por RPC.
- O seed SQL privado é entregue em arquivo separado e não faz parte do ZIP público; deve ser usado apenas no SQL Editor do Supabase.

### Limites desta versão

A v1.4.0 ainda não inclui o tabuleiro tático, movimentação de miniaturas, combate automático ou geração livre de cenas por IA. Os marcadores são referências de exploração e não ocupam o lugar das miniaturas de combate. Os mapas recebidos têm 1344 × 756 pixels (16:9); são utilizados nesta versão, mas estão abaixo da recomendação anterior de 1920 × 1080 para tabuleiros com zoom detalhado.
