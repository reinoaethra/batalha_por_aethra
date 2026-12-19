# Batalha por Aethra — v1.4.0

**Um RPG cooperativo de fantasia em que a plataforma atua como Mestre Virtual.** O anfitrião controla a sala e a narrativa; os jogadores participam pelo navegador. Este é um projeto independente de **Reino de Aethra — RPG de Mesa**. Apenas recursos visuais podem ser reaproveitados entre os projetos; código, campanhas e bancos permanecem separados.

## Novidades da v1.4.0 — Exploração e interação com o mundo

- Dez cenários ilustrados integrados: Estrada de Eldoria, Acampamento dos Saqueadores, Bosque das Vozes, Forja de Valdora, Mina de Ferro Sombrio, Portão de Valdora, Praça do Mercado, Ruínas da Torre Partida, Santuário Submerso e Taverna Javali Dourado.
- Descrições detalhadas, categorias, grade 32 × 18, escala 1,5 m por célula e marcadores interativos nos pontos de interesse.
- Ações de observar, examinar, procurar e interagir.
- Investigação D20 com CDs, perícias, modificadores de atributo, proficiência de classe e bônus de equipamentos equipados.
- Descobertas ocultas, registros de exploração, flags narrativas e atualizações de progresso das missões.
- Doze NPCs com retratos individuais, tokens/miniaturas próprias na interface de exploração, localização, facção, informações públicas, diálogo inicial, serviços e tags.
- Notas privadas de NPC — personalidade, voz, motivação, segredo e orientações de confiança — protegidas no Supabase e consultáveis apenas pelo anfitrião.
- Troca de cenário pelo anfitrião e sincronização das descobertas com a companhia.

## Funcionalidades anteriores mantidas

- v1.0.0: autenticação, personagens, campanhas e salas cooperativas.
- v1.1.0: seis classes, ancestralidades, atributos, perícias, recursos derivados e rolagens D20.
- v1.2.0: progressão por XP, nível máximo 50, talentos, inventário, equipamentos, consumíveis e economia básica.
- v1.3.0: Mestre Virtual, Capítulo I — Ecos na Estrada, escolhas cooperativas, votos, consequências, missões e crônica da companhia.

## Estrutura de arquivos importante

```text
Batalha-por-Aethra-v1.4.0/
├── index.html
├── app.js
├── styles.css
├── dados.html
├── assets/
│   ├── exploration/maps.json        # mapas, descrições e marcadores públicos
│   ├── maps/imagens/                # 10 cenários ilustrados
│   ├── npcs/catalogo-publico.json   # apenas dados públicos dos NPCs
│   ├── npcs/retratos/               # 12 retratos individuais
│   ├── miniatures/classes/          # 9 miniaturas PNG de classes
│   ├── miniatures/monsters/         # 32 miniaturas PNG + SVGs vetoriais
│   ├── miniatures/npcs/             # 12 tokens individuais de NPC
│   └── miniatures/bosses/           # 4 SVGs de chefes
│   ├── js/                          # regras de personagem, aventura e dados 3D
│   └── dice/                        # modelos de dados
├── supabase/
│   ├── schema-v1.0.sql
│   ├── migration-v1.1.0.sql
│   ├── migration-v1.2.0.sql
│   ├── migration-v1.3.0.sql        # versão corrigida incluída para histórico
│   ├── migration-v1.4.0.sql        # nova migração de exploração
└── docs/                            # guias técnicos
```

## Instalação e atualização

Siga integralmente `GUIA-DE-ATUALIZACAO-V1.4.0.md`. A migração corrigida `supabase/migration-v1.4.0.sql` está incluída como referência. Como ela já foi executada com sucesso na atualização anterior, **não execute SQL novamente para instalar as miniaturas**. O pacote acrescenta arquivos estáticos e o campo público `miniature` no catálogo JSON; não há alteração de banco necessária.

Atenção: o arquivo separado `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` contém segredos narrativos e instruções privadas dos NPCs. Use-o somente no SQL Editor do Supabase; nunca o publique no GitHub Pages ou em repositório público. Ele não está dentro do ZIP público da atualização. O ZIP também não substitui seu `config.js` configurado.

No GitHub Pages, publique os arquivos do site e as pastas públicas `assets/exploration/`, `assets/maps/`, `assets/npcs/` e `assets/miniatures/`. Preserve o `config.js` existente e os assets anteriores.

## Segurança dos NPCs

Os segredos e as notas de interpretação não estão no JSON entregue ao navegador. O catálogo público omite personalidade, voz, motivação e segredo. O conteúdo privado fica em `bpa_npc_private_v14`, sem permissão de leitura direta para `anon` ou `authenticated`; a RPC `bpa_get_npc_master_notes_v14` confirma que o solicitante é o anfitrião da campanha antes de devolver as notas.

Não mova segredos para `campaigns.game_state`, nem acrescente campos privados ao `catalogo-publico.json`.

## Testes locais

Com Node.js instalado:

```bash
npm install
npm run check
```

O conjunto testa os motores de regras existentes e valida a estrutura dos catálogos de exploração, mapas, retratos, NPCs públicos e migração v1.4.0.

## Limites conhecidos da v1.4.0

- As imagens de mapa recebidas têm 1344 × 756 pixels (16:9). São utilizadas nesta etapa, mas uma resolução maior será preferível para zoom tático detalhado.
- As miniaturas PNG de classes e monstros estão organizadas em pastas próprias. Os 12 NPCs agora possuem tokens visuais no painel de exploração e na janela de diálogo. Os tokens foram derivados dos retratos oficiais; não são malhas 3D editáveis nem esculturas de corpo inteiro. A v1.4.0 ainda não implementa movimentação de miniaturas em combate no tabuleiro tático.
- A v1.4.0 não inclui combate automático, movimentação de miniaturas, lojas com transações completas ou improvisação livre por IA. Os serviços dos NPCs ficam cadastrados como interações narrativas para integração em etapas seguintes.
- A biblioteca de livros digitais continua adiada até a conclusão da plataforma, conforme o planejamento do projeto.

## Configuração Supabase

Use exclusivamente o projeto Supabase do Batalha por Aethra e a chave pública `publishable`/`anon` em `config.js`. Nunca coloque `service_role` ou chave secreta no código do navegador. As funções RPC desta versão validam associação à campanha e, nas ações privadas, a função de anfitrião.
