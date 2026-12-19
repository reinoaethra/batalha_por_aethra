# Notas de lançamento — Batalha por Aethra v1.7.0

## Etapa 1.7 — Lojas, forjas, inventário e equipamentos

- Cinco estabelecimentos ligados a NPCs e mapas.
- Estoque e preço individuais por comerciante.
- Compra validada no Supabase com saldo, estoque, classe e nível.
- Venda de itens não equipados com taxa de recompra por estabelecimento.
- Materiais de fabricação, novos equipamentos e consumíveis.
- Cinco receitas para a Forja de Maelis.
- Aprimoramento de equipamentos em cinco níveis.
- Bônus dos aprimoramentos integrados ao cálculo de ataque, defesa e atributos.
- Registro de operações no diário de exploração da companhia.

## Migração

Banco v1.6.0 + seed privado dos 12 NPCs da v1.4.0 → executar uma vez `supabase/migration-v1.7.0.sql`.
