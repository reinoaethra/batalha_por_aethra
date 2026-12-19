# Batalha por Aethra — v1.7.0

**RPG cooperativo de fantasia com Mestre Virtual.** Esta versão acrescenta comércio por localização, lojas vinculadas a NPCs, forja com receitas, venda de mercadorias e aprimoramento de equipamentos até +5. O projeto permanece independente de **Reino de Aethra — RPG de Mesa**: não reutiliza código, banco de dados, campanhas ou credenciais desse projeto.

## Funcionalidades atuais — v1.7.0

- **12 NPCs integrados** aos mapas existentes, com retrato/miniatura, função, facção, espécie e idade aparente, aparência, informações públicas, diálogo inicial, serviços e tags.
- **48 escolhas de diálogo** (quatro por NPC), com respostas narrativas específicas para sucesso e falha, assuntos únicos e requisitos de confiança em conversas delicadas.
- **Relação e confiança** por NPC, de -100 a +100. Conversas podem melhorar ou prejudicar a relação; assuntos que exigem confiança ficam bloqueados até que o grupo conquiste a condição necessária.
- **Testes sociais e de investigação D20** quando uma conversa exige perícia. O servidor calcula a rolagem, atributo, proficiência de classe, bônus de equipamento, CD e resultado; o teste entra no histórico da ficha usada.
- **Pistas registradas** no estado compartilhado da exploração e exibidas no Caderno de descobertas.
- **Pedidos e missões secundárias recebidos de NPCs**, registrados no Caderno da companhia, com origem, descrição e estado inicial “Em andamento”. Nesta versão, o recebimento e o registro estão implementados; a conclusão automática, objetivos por etapas e premiações desses pedidos serão aprofundados em uma etapa posterior.
- **Histórico de conversas** nos eventos recentes da exploração, sincronizado para os integrantes da campanha.
- **Notas do Mestre preservadas:** personalidade, voz, objetivo, segredo e orientação para conquistar confiança continuam restritos ao anfitrião pela RPC privada da v1.4.0. Nenhum segredo foi copiado para os catálogos públicos ou para a interface dos jogadores.
- **Exploração preservada:** dez mapas, pontos permanentes, investigação D20, busca por marcadores ocultos e troca de cenário pelo anfitrião continuam funcionando.

## Funcionalidades preservadas

- v1.0.0: autenticação, fichas, campanhas e salas cooperativas.
- v1.1.0: seis classes, atributos, perícias, recursos derivados e rolagens D20.
- v1.2.0: progressão, nível máximo 50, talentos, inventário, equipamentos e consumíveis.
- v1.3.0: Mestre Virtual, Capítulo I, escolhas cooperativas, consequências, missões e crônica.
- v1.4.0: dez mapas ilustrados, investigação D20, pontos de interesse, NPCs e notas privadas do Mestre.
- v1.5.0: 32 monstros, sete encontros, cinco chefes em fases, IA de combate, eventos ambientais e recompensas.

A **biblioteca de livros digitais** permanece planejada para depois da conclusão dos módulos da plataforma, conforme o escopo atual do projeto.

## Estrutura principal

```text
Batalha-por-Aethra-v1.7.0/
├── index.html / app.js / styles.css / dados.html
├── assets/
│   ├── exploration/maps.json
│   ├── npcs/catalogo-publico.json
│   ├── npcs/dialogos-v16.json
│   ├── miniatures/                 # classes, monstros, chefes e NPCs
│   └── js/npc-dialogue-rules.js
├── supabase/migration-v1.6.0.sql
├── supabase/migration-v1.7.0.sql
├── docs/NPCS-DIALOGOS-E-EXPLORACAO-V1.6.0.md
├── docs/LOJAS-FORJA-INVENTARIO-E-EQUIPAMENTOS-V1.7.0.md
├── GUIA-DE-ATUALIZACAO-V1.6.0.md
├── CHECKLIST-PUBLICACAO-V1.6.0.md
└── tests/
```

## Atualização do Supabase

Pré-requisito: o banco exclusivo de **Batalha por Aethra** deve estar atualizado até a v1.5.0. Execute uma única vez `supabase/migration-v1.6.0.sql`.

**Pré-requisito importante do seed privado:** a migração v1.6.0 precisa encontrar os 12 registros de NPC em `bpa_npc_private_v14`. Se o arquivo `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` ainda não foi executado, execute-o no SQL Editor antes da v1.6.0. O seed é privado: não o coloque no GitHub Pages, não o inclua no ZIP público e não compartilhe seu conteúdo com jogadores.

Não execute novamente `schema-v1.0.sql` nem as migrações v1.1.0 a v1.5.0. A v1.6.0 não cria uma nova tabela de Realtime: ela atualiza o registro compartilhado da exploração v1.4.0 e grava eventos na tabela que já é utilizada pelo módulo.

## Publicação no GitHub Pages

1. Faça backup do repositório atual.
2. Extraia o ZIP da v1.6.0 e copie o conteúdo da pasta para a raiz do repositório, mesclando pastas e substituindo os arquivos correspondentes.
3. **Preserve `config.js`** e quaisquer arquivos privados ou configurações próprias do seu repositório. O `config.js` não é substituído pelo pacote.
4. Publique o commit.
5. No computador, atualize com `Ctrl + F5`; no celular, feche a aba antiga e reabra o endereço.

## Como testar os diálogos

1. Abra uma campanha como anfitrião, inicie a sessão e o Mestre Virtual.
2. Mude para um cenário que tenha NPCs; por exemplo, Portão de Valdora, Mercado, Forja, Taverna, Bosque ou Mina.
3. Entre como jogador com um personagem vinculado à sua conta e escolha **Conversar**.
4. Leia o diálogo inicial e abra **Conheça melhor este personagem** para consultar os dados públicos e serviços.
5. Escolha uma das opções. Quando houver perícia e CD, o personagem vinculado à sua conta fará o teste D20.
6. Confira a resposta, a alteração de confiança e, se houver, a pista ou o pedido recebido.
7. Abra o Caderno de descobertas e pedidos; confirme que os registros aparecem para toda a companhia.
8. Tente repetir o mesmo assunto: escolhas de diálogo são de uso único nesta versão.
9. Entre como anfitrião e abra **Notas do Mestre**. Confirme que segredos e objetivos privados continuam visíveis apenas para o anfitrião.

## Regras e limites desta etapa

- Cada NPC possui quatro tópicos públicos de conversa; o quarto assunto de cada NPC exige confiança mínima 8.
- A confiança é compartilhada pela companhia e limitada entre -100 e +100.
- As escolhas e seus resultados são validados no Supabase. O navegador não envia respostas, CDs, rolagens nem variações de confiança para decidir o resultado.
- O teste D20 exige um personagem vinculado à conta que está realizando a escolha. Opções sem teste podem ser usadas sem uma ficha selecionada.
- O caderno registra pistas e pedidos. O pedido começa como “Em andamento”; a conclusão objetiva e o pagamento de recompensas ficam para uma etapa futura.
- Segredos de NPC não são enviados ao catálogo público. Apenas o anfitrião consulta as notas privadas pela função já existente na v1.4.0.
- Os diálogos são ramificados por opções e resultados programados; não são conversas livres geradas por IA nesta versão.

## Verificação local

Com Node.js 20 ou superior, dentro da pasta do projeto:

```bash
npm run check
```

Os testes verificam sintaxe JS, catálogos, vínculos dos 12 NPCs, 48 escolhas, regras de confiança, registro de pistas e estrutura da migração. Eles não substituem um teste real no Supabase do usuário, com mestre e jogadores conectados em navegadores distintos.


## v1.7.0 — Lojas, forjas, inventário e equipamentos

A v1.7.0 transforma o inventário e a compra básica da v1.2 em um sistema de comércio por localização. Os estabelecimentos são vinculados aos NPCs e mapas ativos da campanha:

- Tovin — Mercado da Praça de Valdora: suprimentos, armas e venda de mercadorias.
- Maelis — Forja de Valdora: equipamentos, receitas e aprimoramento de peças.
- Ilyra — Banca de ervas do Bosque das Vozes: poções, antídotos e reagentes.
- Bram — Entreposto da Mina de Ferro Sombrio: minério, barras e materiais.
- Edrik — Coleção das Ruínas da Torre Partida: relíquias e acessórios raros.

A economia inclui estoque por estabelecimento, preços específicos, limite de quantidade, restrição por nível/classe, venda de itens não equipados, fabricação por receitas e aprimoramento de equipamento de +1 até +5. Armas recebem bônus de ataque, armaduras recebem defesa e acessórios melhoram atributos em patamares de aprimoramento.

### Atualizar do Supabase v1.6.0 para v1.7.0

1. Faça backup do banco.
2. Confirme que as migrações até v1.6.0 foram concluídas e que o seed privado de NPCs da v1.4.0 já foi aplicado.
3. Execute uma única vez `supabase/migration-v1.7.0.sql` no SQL Editor do projeto exclusivo de Batalha por Aethra.
4. Não execute novamente as migrações anteriores.

O SQL cria tabelas próprias de lojas, estoque e receitas. As operações passam por RPCs `SECURITY DEFINER`, que verificam o personagem, a participação na campanha, a sessão ativa e o mapa atual. Não é necessário criar novas tabelas no Realtime; as compras e serviços são registrados no histórico de exploração já sincronizado.

### Atualizar o GitHub Pages

Extraia o pacote v1.7.0 e mescle seu conteúdo na raiz do repositório. Substitua os arquivos correspondentes e preserve `config.js`. Não publique chaves administrativas ou seeds privados.

### Fluxo de uso

Abra uma sessão e inicie a exploração. Vá ao mapa onde o comerciante se encontra e clique em **Visitar mercado**, **Abrir forja**, **Visitar boticário**, **Ver entreposto** ou **Ver relíquias** no cartão do NPC. Compras e vendas atualizam o ouro e o inventário; na forja, reúna materiais e ouro para produzir ou aprimorar equipamentos.
