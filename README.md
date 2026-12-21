# Batalha por Aethra — v2.0.0

**RPG cooperativo de fantasia com Mestre Virtual.** A v2.0.0 fecha a integração estrutural das etapas 1.4 a 1.9 e acrescenta continuidade de campanha com snapshots, exportação, restauração e conclusão/reabertura controladas.

O projeto é independente de **Reino de Aethra — RPG de Mesa**. Não compartilha código de aplicação, banco de dados, campanhas ou credenciais com esse projeto.

## Sistemas integrados

- Contas, fichas, campanhas cooperativas, membros e presença em tempo real.
- Seis classes, atributos, perícias e rolagens D20.
- Mestre Virtual, cenas, votações, consequências, diário e Capítulo I.
- Dez mapas, pontos de interesse, investigação D20 e NPCs com diálogos ramificados.
- 32 monstros, sete encontros, chefes em fases, IA de combate e eventos ambientais.
- Lojas por localização, estoque, venda, forja, receitas e aprimoramento de equipamentos.
- Missões, XP, níveis, habilidades, recompensas e marcos de progressão.
- Central da Sessão com prontidão, presença, histórico e notas públicas/privadas.
- **Central da Campanha** com resumo dos módulos, backups, exportação e restauração.

## v2.0.0 — Campanha, salvamento e integração

A Central da Campanha mostra o estado da narrativa, mapa, combate, missões, sessões e último ponto de restauração. O anfitrião pode criar salvamentos manuais, consultar até 30 snapshots recentes, exportar um JSON e importar um arquivo compatível apenas na campanha original.

O snapshot abrange o estado narrativo da campanha, exploração, combate, missões e recompensas, votos pendentes, sessão corrente e dados dos personagens que ainda pertencem à companhia: ficha, XP, nível, recursos, moedas, talentos, inventário, equipamentos, habilidades e marcos de nível.

A restauração é transacional e sempre deixa a campanha pausada para conferência. Os registros append-only de auditoria, eventos e histórico de XP são preservados como trilha histórica. O elenco de participantes não é alterado. O anfitrião pode concluir a campanha quando não houver combate ou sessão ativa e reabri-la posteriormente.

**Limites conhecidos:** o conteúdo narrativo incluído nesta consolidação é o Capítulo I e os encontros/cenários já cadastrados. A v2.0.0 integra a estrutura dos sistemas existentes, mas não significa que todos os capítulos futuros estejam escritos. O tabuleiro tático com movimentação livre por células e regras completas de alcance/linha de visão permanece uma etapa futura.

## Instalação — executar as duas migrações

O banco precisa estar atualizado até a v1.8.0. Para instalar as duas etapas finais sem publicar pacotes intermediários:

1. Faça backup do banco Supabase e do repositório GitHub.
2. No projeto Supabase exclusivo de Batalha por Aethra, execute **primeiro** `supabase/migration-v1.9.0.sql`.
3. Se a v1.9.0 terminar sem erro, execute **depois** `supabase/migration-v2.0.0.sql`.
4. Extraia o ZIP v2.0.0 e mescle o conteúdo da pasta `Batalha-por-Aethra-v2.0.0` na raiz do repositório GitHub Pages.
5. Preserve seu `config.js`. Não publique chaves administrativas nem o seed privado dos NPCs.
6. Publique e recarregue com `Ctrl + F5` (computador) ou fechando e reabrindo a aba (celular).

Não execute novamente o schema inicial nem as migrações das versões anteriores. O ZIP v2.0.0 contém o histórico das migrações v1.9.0 e v2.0.0; os arquivos SQL separados também acompanham a entrega.

## Testes locais

Com Node.js 20 ou superior, dentro da pasta extraída:

```bash
npm run check
```

Os testes verificam sintaxe, recursos, catálogos, regras de personagem, combate, NPCs, comércio, missões, sessões e estrutura dos salvamentos. Eles não substituem a execução das migrações no seu Supabase nem o teste real com vários navegadores/dispositivos.

## Documentação

- `GUIA-DE-ATUALIZACAO-V1.9.0.md`
- `GUIA-DE-ATUALIZACAO-V2.0.0.md`
- `CHECKLIST-PUBLICACAO-V1.9.0.md`
- `CHECKLIST-PUBLICACAO-V2.0.0.md`
- `docs/SESSOES-E-COORDENACAO-V1.9.0.md`
- `docs/CAMPANHA-SALVAMENTO-E-INTEGRACAO-V2.0.0.md`

A biblioteca de livros digitais continua planejada para depois da conclusão dos módulos da plataforma.
