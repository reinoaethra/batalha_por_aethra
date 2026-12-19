# Batalha por Aethra — v1.8.0

**RPG cooperativo de fantasia com Mestre Virtual.** Esta versão consolida missões, experiência, níveis e recompensas sobre os sistemas de campanha, exploração, combate, NPCs, lojas e equipamentos das etapas anteriores.

O projeto é independente de **Reino de Aethra — RPG de Mesa**. Não compartilha código de aplicação, banco de dados, campanhas ou credenciais com esse projeto.

## Funcionalidades da plataforma

- Contas, fichas de personagens, campanhas cooperativas e salas sincronizadas.
- Seis classes, atributos, perícias e rolagens D20.
- Progressão até o nível 50, talentos, habilidades, inventário, consumíveis e equipamentos.
- Mestre Virtual com cenas, votações, consequências, diário e missões do Capítulo I.
- Dez mapas de exploração, pontos de interesse, investigação D20 e NPCs com diálogos ramificados.
- 12 NPCs com informações públicas e notas privadas do Mestre.
- 32 monstros, sete encontros, chefes em fases, perfis de IA e eventos ambientais.
- Lojas por localização, estoque, venda, receitas de forja e aprimoramentos até +5.
- Diário de missões compartilhado, registro de objetivos pelo anfitrião, recompensas em XP/moedas/itens e marcos de nível.

## v1.8.0 — Missões, experiência, níveis e recompensas

A v1.8.0 integra as duas missões de história do Capítulo I e os pedidos de NPCs já existentes. A aceitação dos pedidos de NPC é sincronizada a partir do estado compartilhado de exploração. Duas escolhas diferentes de Tovin que oferecem a mesma encomenda convergem para uma só missão, evitando recompensa duplicada.

O anfitrião pode aceitar missões disponíveis, registrar cada etapa de objetivo cumprida e distribuir a recompensa quando a missão estiver concluída. A distribuição é feita em transação no Supabase, uma única vez por missão e personagem, para os personagens que integram a campanha. O XP usa a progressão que já existia desde a v1.2.0: nível máximo 50, ponto de talento por nível e atualização dos recursos derivados.

Marcos adicionais nos níveis 5, 10, 15, 20, 25, 30, 35, 40, 45 e 50 liberam moedas e itens. Cada dono de ficha pode resgatar o seu marco apenas uma vez.

**Limite desta etapa:** o progresso dos objetivos que dependem de ações amplas no mundo é registrado manualmente pelo anfitrião após confirmar que a companhia cumpriu a etapa. As missões recebidas por diálogo e o progresso narrativo são sincronizados automaticamente; o sistema ainda não reconhece sozinho cada ação no mapa ou no combate.

## Instalação da v1.8.0

1. Faça backup do repositório e das campanhas.
2. Confirme que o Supabase já recebeu as migrações até a v1.7.0 e que o seed privado de NPCs da v1.4.0 foi executado.
3. No SQL Editor do projeto Supabase exclusivo de Batalha por Aethra, execute uma única vez `supabase/migration-v1.8.0.sql`.
4. Extraia o ZIP e mescle o conteúdo da pasta `Batalha-por-Aethra-v1.8.0` na raiz do repositório GitHub Pages.
5. Preserve seu `config.js`. Não publique chaves administrativas nem o seed privado de NPCs.
6. Publique e recarregue o navegador com `Ctrl + F5` (computador) ou fechando e reabrindo a aba (celular).

Não execute novamente o schema inicial nem as migrações das versões anteriores.

## Testes locais

Com Node.js 20 ou superior, dentro da pasta extraída:

```bash
npm run check
```

Os testes validam sintaxe JavaScript, estrutura do pacote, catálogos, regras de personagens, combate, NPCs, economia e migração de missões. Eles não substituem a execução do SQL no Supabase nem o teste real com vários navegadores/dispositivos.

## Documentação

- `GUIA-DE-ATUALIZACAO-V1.8.0.md`
- `CHECKLIST-PUBLICACAO-V1.8.0.md`
- `docs/MISSOES-EXPERIENCIA-NIVEIS-E-RECOMPENSAS-V1.8.0.md`

A biblioteca de livros digitais continua planejada para depois da conclusão dos módulos da plataforma.
