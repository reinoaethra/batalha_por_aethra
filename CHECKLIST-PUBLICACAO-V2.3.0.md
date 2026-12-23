# Checklist de publicação — Batalha por Aethra v2.3.0

## Supabase

- [ ] Banco está atualizado até v2.2.0.
- [ ] Backup JSON e cópia do repositório guardados.
- [ ] Executado integralmente `supabase/migration-v2.3.0.sql` uma única vez.
- [ ] SQL terminou sem erro.
- [ ] Verificados quatro valores de raridade: common, rare, epic e legendary.
- [ ] Verificado `intro_01_war` como início do capítulo 01.
- [ ] Confirmado que `bpa_v22_create_map_proposal` concede o primeiro voto de aprovação ao proponente.

## GitHub Pages

- [ ] Conteúdo do ZIP v2.3.0 publicado na raiz do repositório.
- [ ] `config.js` antigo preservado.
- [ ] Nenhum arquivo com chave administrativa publicado.
- [ ] Site recarregado sem cache.

## Testes da experiência

- [ ] Loja nível 1 não mostra itens bloqueados.
- [ ] Itens raros aparecem no nível 5 ou superior, conforme estoque.
- [ ] Itens épicos aparecem no nível 12 ou superior, conforme estoque.
- [ ] Itens lendários aparecem no nível 20/25 ou superior, conforme estoque.
- [ ] Compra de item bloqueado é recusada pelo banco.
- [ ] Novas campanhas exibem os três segmentos de prólogo antes da primeira votação.
- [ ] Campanhas antigas iniciadas não são reiniciadas.
- [ ] Dado fica acima de qualquer modal, sem fundo sólido ou mesa.
- [ ] D100 usa dois D10 visualmente e informa o total correto.
- [ ] Runas de Aethra e Numerais Élficos funcionam.
- [ ] Configurações exibe Conexão, Dados e Conta; não exibe imagens personalizadas.
- [ ] Sala de espera exibe miniatura pequena, nome, classe, nível e prontidão.
- [ ] Cartões da Central da Companhia usam miniaturas compactas.
- [ ] Opções de votação têm texto legível e estado selecionado evidente.
- [ ] Proponente de ponto do mapa não recebe a própria janela de aprovação.
- [ ] Demais integrantes recebem a janela e conseguem votar.
- [ ] Anfitrião vê Excluir campanha na área de controle.

## Limites do teste

Os testes automatizados locais verificam estrutura, sintaxe, regras e conteúdo SQL. A validação final de Supabase, Storage, WebGL e sincronização multiusuário deve ser feita no navegador após a publicação.
