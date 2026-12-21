# Batalha por Aethra — v1.9.0

**RPG cooperativo de fantasia com Mestre Virtual.** A v1.9.0 acrescenta organização de sessões de jogo sobre os sistemas já existentes de narrativa, exploração, combate, NPCs, comércio e progressão.

O projeto é independente de **Reino de Aethra — RPG de Mesa**. Não compartilha código de aplicação, banco de dados, campanhas ou credenciais com esse projeto.

## Funcionalidades da plataforma

- Contas, fichas, campanhas cooperativas e salas sincronizadas.
- Seis classes, atributos, perícias e rolagens D20.
- Progressão até o nível 50, habilidades, inventário e equipamentos.
- Mestre Virtual com cenas, votações, consequências e diário narrativo.
- Dez mapas, pontos de interesse, investigação D20 e 12 NPCs com diálogos ramificados.
- 32 monstros, sete encontros, chefes em fases, perfis de IA e eventos ambientais.
- Cinco lojas, receitas de forja e aprimoramentos de equipamentos até +5.
- Missões, XP, recompensas e marcos de nível.
- **Central da Sessão** com prontidão, presença, histórico e anotações públicas/privadas.

## v1.9.0 — Central da Sessão

O anfitrião pode abrir, pausar, retomar e encerrar sessões sem concluir a campanha. Os jogadores registram a própria prontidão e acompanham a presença dos integrantes. A central mantém o histórico das últimas sessões e um diário de eventos. As anotações podem ser públicas ou exclusivas do anfitrião; as notas privadas são filtradas no RPC e protegidas por RLS.

Encerrar uma sessão deixa a campanha salva e pausada, pronta para uma nova sessão. Concluir a campanha permanece uma ação separada, reservada ao anfitrião.

## Instalação da v1.9.0

1. Faça backup do repositório e do banco.
2. Confirme que o Supabase está atualizado até a v1.8.0 e que o seed privado de NPCs da v1.4.0 foi executado.
3. No projeto Supabase exclusivo de Batalha por Aethra, execute uma única vez `supabase/migration-v1.9.0.sql`.
4. Extraia o ZIP e mescle o conteúdo da pasta `Batalha-por-Aethra-v1.9.0` na raiz do repositório GitHub Pages.
5. Preserve seu `config.js`. Não publique chaves administrativas nem o seed privado de NPCs.
6. Publique e recarregue o navegador com `Ctrl + F5` (computador) ou fechando e reabrindo a aba (celular).

Não execute novamente o schema inicial nem as migrações anteriores.

## Testes locais

Com Node.js 20 ou superior, dentro da pasta extraída:

```bash
npm run check
```

Os testes verificam sintaxe JavaScript, estrutura dos recursos e regras de sessão. Eles não substituem a execução do SQL no Supabase nem o teste real com vários navegadores/dispositivos.

## Documentação

- `GUIA-DE-ATUALIZACAO-V1.9.0.md`
- `CHECKLIST-PUBLICACAO-V1.9.0.md`
- `NOTAS-DE-LANCAMENTO-V1.9.0.md`
- `docs/SESSOES-E-COORDENACAO-V1.9.0.md`

A biblioteca de livros digitais continua planejada para depois da conclusão dos módulos da plataforma.
