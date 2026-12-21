# Notas de lançamento — Batalha por Aethra v2.0.0

- Central da Campanha com visão integrada de narrativa, exploração, combate, missões, sessões e salvamento.
- Até 30 snapshots manuais por campanha, com exportação JSON.
- Importação e restauração limitadas à campanha original, validada pelo UUID no servidor.
- Restauração transacional do estado narrativo, exploração, combate, missões, recompensas, votos e dados dos personagens que ainda integram a campanha.
- Restauração inclui XP, nível, recursos, moedas, talentos, inventário, equipamentos, habilidades e marcos de nível.
- Sessão aberta no snapshot é recriada como continuação pausada; sessões posteriores são fechadas sem apagar eventos históricos.
- Restauração pausa a campanha para conferência e preserva logs append-only.
- Conclusão e reabertura da campanha são controladas pelo anfitrião e bloqueiam encerramento com combate/sessão ativa.
- Duas migrações finais: v1.9.0 primeiro, v2.0.0 depois.
