# Guia de atualização — Batalha por Aethra v1.4.0

Esta atualização parte da v1.3.0, incluindo a migração v1.3.0 corrigida que já foi executada com sucesso pelo usuário.

## 1. Antes de atualizar

1. Faça backup do repositório GitHub Pages.
2. Exporte um backup das campanhas importantes pela ferramenta de backup disponível na plataforma, se já utilizada.
3. Não altere nem substitua `config.js`; ele contém a URL e a chave pública do projeto Supabase.
4. Confirme que o banco utilizado é o do **Batalha por Aethra**, separado do Reino de Aethra — RPG de Mesa.

## 2. Supabase — situação desta atualização final

A migração v1.4.0 corrigida já foi executada com sucesso na atualização anterior. **Não execute novamente `migration-v1.4.0.sql` nem o seed privado se eles já foram executados com sucesso.** A inclusão de miniaturas é composta por arquivos estáticos e pelo campo `miniature` no catálogo público JSON, portanto não exige alterações no Supabase.

O arquivo `supabase/migration-v1.4.0.sql` incluído neste pacote contém a versão corrigida para referência/histórico. Ele não deve ser reexecutado em um banco já atualizado.

**Muito importante sobre o arquivo privado:** `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` contém motivações ocultas, segredos e orientações de confiança dos NPCs. Ele deve ser usado somente no SQL Editor. Não o envie ao GitHub Pages nem o mantenha em um repositório público. O arquivo é separado e não está incluído no ZIP público.

Não execute novamente `schema-v1.0.sql`, `migration-v1.1.0.sql`, `migration-v1.2.0.sql` ou `migration-v1.3.0.sql`. Essas migrações já pertencem às versões anteriores. A v1.3.0 corrigida está incluída apenas para manter o histórico técnico do pacote.

A migração v1.4.0 cria tabelas próprias para mapas, pontos de interesse, estado de exploração e notas privadas dos NPCs; cria as RPCs de leitura, troca de cenário, investigação D20 e diálogo; e tenta incluir as duas tabelas de estado/eventos na publicação `supabase_realtime`. Se a publicação não estiver disponível, habilite `bpa_campaign_exploration_v14` e `bpa_campaign_exploration_events_v14` em Database → Publications → `supabase_realtime`.

## 3. Atualizar o GitHub Pages

Extraia o pacote e copie para a raiz do repositório os arquivos e pastas da v1.4.0:

- `index.html`
- `app.js`
- `styles.css`
- `dados.html`
- `assets/exploration/`
- `assets/maps/imagens/`
- `assets/npcs/` (catálogo público e retratos)
- `assets/miniatures/` (miniaturas de classes, monstros, chefes e tokens dos NPCs)
- `supabase/migration-v1.4.0.sql` e demais arquivos públicos de documentação/histórico, se você mantém a pasta `supabase/` no repositório. Não envie o SQL privado separado.

Preserve `config.js` e as demais pastas `assets/` existentes, incluindo retratos antigos, dados 3D e regras de personagem. Não copie nem publique o arquivo SQL privado separado.

Publique o commit no GitHub Pages. No computador, recarregue com `Ctrl + F5`; no celular, feche a aba antiga e abra novamente.

## 4. Como usar a exploração

1. Entre na campanha e abra a sessão como anfitrião.
2. Inicie o Mestre Virtual e o Capítulo I, como na v1.3.0.
3. O painel **Exploração e Interação** será liberado e começará na Estrada de Eldoria.
4. Clique em um marcador do cenário ou selecione um ponto na lista.
5. Escolha **Observar**, **Examinar**, **Procurar** ou **Interagir**. Quando a ação tiver CD, a plataforma realiza o teste D20 com o personagem vinculado à conta.
6. Os resultados, descobertas e atualizações de missão são sincronizados com a companhia.
7. Use **Procurar pistas ocultas** para tentar revelar pontos secretos do cenário.
8. O anfitrião pode usar **Trocar cenário** para conduzir a companhia a outro dos dez mapas.
9. Em **Personagens neste local**, selecione **Conversar** para abrir as informações públicas e o diálogo inicial de um NPC.
10. O anfitrião pode abrir **Notas do Mestre** para consultar personalidade, voz, motivação, segredo e instruções de confiança. Essas notas não são mostradas aos jogadores.

## 5. Miniaturas incluídas

A aplicação agora carrega `npc.miniature` nos cartões de NPC e na janela de diálogo, com fallback automático para o retrato. As miniaturas de classes, monstros e chefes ficam organizadas em `assets/miniatures/` para uso pelos próximos módulos de combate. Os tokens dos NPCs são assets 2D derivados dos retratos existentes; não são modelos GLB/OBJ/STL.

## 6. Testes locais

Com Node.js instalado, execute:

```bash
npm install
npm run check
```

O teste valida os motores anteriores, os dez mapas, doze retratos e tokens de NPC, a organização das miniaturas de classes/monstros/chefes, a ausência de campos privados no JSON público e as RPCs da migração.

## 7. Observações dos assets enviados

- Os dez mapas mantêm a grade configurada em 32 colunas × 18 linhas e 1,5 m por célula.
- As imagens recebidas têm 1344 × 756 pixels. Elas são adequadas à exploração atual, mas imagens de maior resolução serão melhores se o mapa for ampliado futuramente para combate tático.
- Os retratos individuais dos doze NPCs permanecem em `assets/npcs/retratos/`.
- Os doze tokens de NPC ficam em `assets/miniatures/npcs/` e são mostrados nos cartões e nas janelas de diálogo.
- As miniaturas de classes e monstros foram organizadas para reaproveitamento nos próximos módulos. Esta versão ainda não implementa movimentação de peças nem combate tático.

## 8. Reversão

Se surgir um problema, restaure `index.html`, `app.js` e `styles.css` da versão anterior pelo histórico do GitHub. Preserve `config.js`, os assets antigos e os dados Supabase. Não remova as tabelas v1.4.0 sem exportar e avaliar o estado de exploração das campanhas.
