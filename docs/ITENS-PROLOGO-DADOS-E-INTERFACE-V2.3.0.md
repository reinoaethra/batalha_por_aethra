# Itens, prólogo, dados e correções de interface — v2.3.0

## Raridades e disponibilidade

A economia passa a usar quatro raridades: Comum, Raro, Épico e Lendário. O catálogo antigo que usava `uncommon` é convertido para Comum. O nível mínimo fica no estoque individual de cada loja (`bpa_shop_stock_v17.min_level`) e nas receitas da forja (`bpa_forge_recipes_v17.min_level`). O cliente consulta somente os registros em que `min_level <= nível do personagem`, e a função de compra existente valida novamente o requisito no banco.

Itens de referência adicionados:

- Raros: Sabre da Aurora, Couraça da Vigília e Ferro estelar.
- Épicos: Lança do Trovão, Olho do Dragão e Escama de dragão.
- Lendários: Lâmina de Aethra, Égide da Aurora, Coração de Aethra, Lágrimas da Fênix e Núcleo ancestral.

## Prólogo do Capítulo I

Novas campanhas iniciam por três nós de cena:

1. **A guerra que feriu o céu** — contextualiza a guerra entre a divindade e o dragão ancestral, os cinco reinos e o aprisionamento da divindade.
2. **O chamado dos escolhidos** — explica como os aventureiros receberam o mesmo sinal e decidiram atender ao chamado.
3. **A viagem até Eldoria** — explica o encontro dos aventureiros, a entrada na caravana e a chegada à estrada onde começa o primeiro dilema.

O terceiro nó conduz a `roadside_wreck`, mantendo as votações e consequências já existentes. Campanhas que já têm `game_state.narrative` não têm o estado narrativo substituído pela migração.

## Dado flutuante

O dado usa um elemento fixo anexado ao `document.body`, com z-index superior aos modais. O WebGL continua com alpha/transparência e a mesa visual foi removida. Um sombreado radial leve preserva a leitura de profundidade sem criar uma base sólida. O D100 é representado por dois D10, enquanto o resultado verdadeiro aparece como um número percentual.

## Interface corrigida

- Configurações tem três seções em uma estrutura vertical contida no mesmo modal: Conexão, Dados e Conta.
- A seleção de imagem personalizada foi removida da interface. Retratos e miniaturas oficiais incluídos no pacote são a fonte única do jogo.
- Sala de espera usa cartões compactos com estado Preparando/Pronto e controles em linha.
- Central da Companhia limita a miniatura e organiza os dados do integrante ao lado dela.
- Votações usam fundo escuro e texto claro com foco/seleção destacados.
- O proponente do ponto de interesse recebe automaticamente o voto Concordo no servidor e não vê a própria janela de aprovação.
- Excluir campanha aparece também na Central de controle do anfitrião.
