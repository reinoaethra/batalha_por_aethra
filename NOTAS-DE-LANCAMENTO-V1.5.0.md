# Notas de lançamento — Batalha por Aethra v1.5.0

A v1.5.0 entrega o primeiro módulo completo de encontros por turnos com monstros e chefes controlados pelo Mestre Virtual. O catálogo inicial oferece 32 criaturas e sete encontros associados aos mapas já existentes. O combate usa iniciativa D20, ataques, defesa, habilidades ativas desbloqueadas, poções, IA inimiga, fases de chefes, eventos ambientais por rodada e recompensas persistentes.

As mutações e rolagens críticas são executadas por funções `SECURITY DEFINER` no Supabase; a interface do navegador exibe o estado compartilhado e envia apenas a intenção da ação. O banco valida participante, personagem do usuário, turno ativo, alvo, recurso, inventário e autoridade do anfitrião.

A etapa não inclui movimentação em grade, linha de visão, alcance espacial nem miniaturas tridimensionais manipuláveis. Eventos sem dano são narrativos nesta versão; efeitos de terreno, cobertura e condições ficarão para uma etapa futura. Os PNGs são tokens estáticos. Essas capacidades podem ser construídas sobre o estado de combate criado nesta versão.
