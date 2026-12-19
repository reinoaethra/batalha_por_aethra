# Combate e Inteligência — v1.5.0

## Estrutura de um encontro

Um encontro é vinculado a um mapa da exploração. O catálogo SQL determina criaturas, quantidade, ameaça, recompensas e eventos ambientais. Ao iniciar, o banco cria uma fotografia do grupo (PV, CA, atributos, recurso, habilidades ativas desbloqueadas e bônus de equipamento) e instancia cada monstro com seus atributos próprios.

## Ordem de iniciativa

Cada aventureiro e monstro recebe iniciativa D20 + modificador de Destreza (aventureiros) ou bônus de iniciativa (monstros). A ordem é armazenada no estado do encontro. A função de ação aceita comandos somente do usuário associado ao personagem cujo turno está ativo.

## Ações de aventureiros

- **Atacar:** D20 + bônus de ataque contra a CA do inimigo. Um acerto aplica dano aleatório e um 20 natural dobra o dano.
- **Defender:** reduz em 3 o próximo impacto recebido; a guarda é consumida no primeiro impacto.
- **Habilidade:** ativa habilidades desbloqueadas com custo de recurso. O primeiro módulo suporta ataques especiais, cura, proteção e bônus temporário de precisão. Algumas propriedades mais avançadas (como áreas, condições e invocações) ainda não alteram as regras do combate. Cada habilidade pode ser ativada uma vez por encontro.
- **Poção:** consome uma poção de cura do inventário do personagem ativo e aplica a um membro da companhia, inclusive alguém caído.
- **Encerrar turno:** passa a vez sem outra ação.

## Inteligência dos monstros

O banco resolve automaticamente turnos inimigos. Perfis de comportamento escolhem prioridades diferentes: **agressivos** perseguem quem está com a menor fração de PV; **caçadores** finalizam quem tem menos PV; **emboscadores** procuram alvos com menor CA; **conjuradores** priorizam aventureiros com maior reserva de recurso; **guardiões** e **chefes** pressionam quem representa maior ameaça ofensiva; **brutos** tentam superar os personagens com maior CA. Monstros fazem testes D20 contra a CA, podem acertar criticamente e aplicam ataques especiais conforme sua ficha e o ritmo configurado.

## Chefes e fases

Chefes usam três fases. A fase 2 é ativada ao atingir o limiar de vida configurado (por padrão 66%); a fase 3 começa no segundo limiar (por padrão 33%). Ao avançar de fase, o diário registra a transição; o dano especial é ampliado na fase 2 e duplicado na fase 3. Cada chefe possui nome próprio de habilidade especial, valores de vida, defesa, bônus de ataque e recompensas específicas.

## Eventos ambientais

O encontro pode registrar eventos por rodada. No início exato da rodada indicada — tanto após o último turno de aventureiro quanto após o último turno inimigo — o evento é aplicado a toda a companhia (quando houver dano) e incluído no relato sincronizado. Cada evento é marcado como resolvido para não se repetir. A guarda reduz parte do dano de campo. Eventos sem dano acrescentam uma mensagem narrativa ao histórico; efeitos mecânicos de terreno, cobertura e condições do cenário ficam para uma etapa posterior.

## Persistência e recompensas

O estado da batalha fica em `bpa_campaign_combats_v15`; o histórico de notificações fica em `bpa_campaign_combat_events_v15`. O Supabase persiste PV e recurso dos personagens na tabela de progressão ao final de cada ação. A vitória encerra o combate, mas a distribuição de XP e ouro depende de ação explícita do anfitrião e só pode ocorrer uma vez.

## Segurança

As tabelas de catálogo não são graváveis pelo navegador. Os jogadores leem o estado da própria campanha, mas ações passam por RPCs que bloqueiam comandos fora do turno, ações de outro personagem, inventário alheio, recursos insuficientes e tentativas de iniciar encontros ou distribuir recompensas sem ser anfitrião.
