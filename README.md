# Batalha por Aethra — v1.5.0

**RPG cooperativo de fantasia com Mestre Virtual.** A plataforma conduz a narrativa, a exploração e agora os encontros de combate. O anfitrião prepara a sala e os encontros; cada jogador executa ações no turno do próprio personagem. Código, campanhas e Supabase permanecem independentes do projeto Reino de Aethra — RPG de Mesa.

## Novidades da v1.5.0 — Monstros, chefes, inteligência de combate e eventos

- Catálogo de **32 criaturas** com atributos de combate, miniatura PNG, tamanho, perfil de IA, iniciativa, defesa, vida, dano e experiência.
- **7 encontros preparados** e associados a mapas da exploração: Emboscada na Estrada, Acampamento dos Saqueadores, Caçada no Bosque, Guardião da Mina, General das Cinzas, Rainha do Santuário e Despertar de Vharzun.
- Combate por turnos com iniciativa D20, ataque, defesa, habilidades desbloqueadas, consumo de recurso de classe, poções e recuperação de aliados caídos.
- IA de monstros executada no banco: sete perfis (agressivo, caçador, emboscador, conjurador, guardião, bruto e chefe) escolhem prioridades táticas diferentes, atacam automaticamente e resolvem seus turnos antes de devolver a vez ao próximo aventureiro.
- **Chefes em três fases**, com ataques especiais reforçados ao perderem vida.
- Eventos ambientais programados por rodada, com dano de campo ou mensagens de mudança no campo de batalha; são disparados corretamente nas transições entre rodadas e não se repetem.
- Estado, vida e recursos persistidos no Supabase; histórico sincronizado por Realtime.
- Recompensas distribuídas pelo anfitrião após a vitória: XP e moedas para cada personagem integrante.
- Testes automatizados para regras de turno, fase de chefe, status de vida, catálogo e caminhos de miniaturas.

## Funcionalidades preservadas

- v1.0.0: autenticação, fichas, campanhas e salas cooperativas.
- v1.1.0: seis classes, atributos, perícias, recursos derivados e rolagens D20.
- v1.2.0: progressão, nível máximo 50, talentos, inventário, equipamentos e consumíveis.
- v1.3.0: Mestre Virtual, Capítulo I, escolhas cooperativas, consequências, missões e crônica.
- v1.4.0: dez mapas ilustrados, investigação D20, pontos de interesse, doze NPCs e dados privados do Mestre.

## Estrutura de arquivos

```text
Batalha-por-Aethra-v1.5.0/
├── index.html / app.js / styles.css / dados.html
├── assets/
│   ├── combat/catalog-v15.json
│   ├── exploration/maps.json
│   ├── npcs/catalogo-publico.json
│   ├── miniatures/classes/       # 9 miniaturas
│   ├── miniatures/monsters/      # 32 miniaturas
│   ├── miniatures/npcs/          # 12 tokens
│   └── js/combat-rules.js
├── supabase/migration-v1.5.0.sql
├── tests/                        # testes dos módulos e catálogo
└── docs/                         # regras e guia de instalação
```

## Atualização do Supabase

Se o banco já está atualizado até a v1.4.0 corrigida, execute **uma única vez** `supabase/migration-v1.5.0.sql` no SQL Editor do Supabase exclusivo de Batalha por Aethra. A migração cria o catálogo de monstros/encontros, estado persistente de combate, eventos, políticas RLS e RPCs de turno, IA e recompensas. Não execute novamente os schemas ou migrações anteriores.

A v1.5.0 não requer seed privado separado. Nenhuma chave secreta é usada ou incluída. A biblioteca de livros digitais permanece planejada para depois da conclusão dos módulos da plataforma, conforme a organização do projeto.

## Publicação no GitHub Pages

Faça backup do repositório. Extraia o ZIP e mescle o conteúdo na raiz do repositório, substituindo os arquivos correspondentes. **Preserve seu `config.js` atual** e quaisquer arquivos privados. Publique o commit; após a publicação, faça recarga forçada (`Ctrl + F5`) no computador ou feche e reabra a aba no celular.

## Como iniciar o primeiro combate

1. Abra uma campanha como anfitrião, entre com todos os personagens e abra a sessão.
2. Inicie o Mestre Virtual e o capítulo, como na v1.4.0.
3. No painel de exploração, deixe a companhia no mapa correspondente ao encontro.
4. No painel **Confrontos de Aethra**, clique em **Preparar encontro** e escolha uma opção disponível para o mapa atual.
5. Os inimigos rolam iniciativa e a IA atua automaticamente. O personagem indicado pode atacar um alvo, usar uma habilidade, defender, usar uma poção em si ou em outro integrante, ou encerrar o turno.
6. Chefes mudam de fase quando atingem os limites de vida indicados. Eventos ambientais são disparados no início da rodada configurada.
7. Após a vitória, o anfitrião clica em **Concluir encontro e distribuir recompensas**. O banco concede XP e moedas a todos os personagens da companhia uma única vez.

## Regras importantes

- O servidor Supabase é a autoridade do estado de combate: o navegador não escolhe resultados de D20, dano, iniciativa nem ações de monstros.
- Somente o anfitrião inicia encontros e distribui recompensas. Cada jogador só pode agir no turno do personagem associado à própria conta.
- Habilidades ativas desbloqueadas são limitadas a um uso por encontro nesta primeira implementação. Habilidades passivas continuam passivas; efeitos não mapeados para combate não aparecem como ações utilizáveis.
- A guarda reduz o próximo impacto em 3 pontos; poções de cura podem levantar um aliado com PV zero.
- Os eventos de campo e atributos dos monstros ficam no SQL. Os nomes e miniaturas públicas ficam no catálogo JSON do site.
- Este estágio implementa combate por turnos e tokens estáticos; não implementa movimentação em grade nem modelos tridimensionais interativos.

## Verificação local

Com Node.js 20 ou superior, dentro da pasta do projeto:

```bash
npm run check
```

Os testes validam sintaxe dos módulos JavaScript, regras de combate, presença dos recursos e consistência dos catálogos. Eles não substituem o teste real no Supabase do usuário.
