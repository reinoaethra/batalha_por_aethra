# Batalha por Aethra — v2.1.1

Atualização visual sobre a v2.1.0. Integra as oito imagens oficiais recebidas para as classes, sem modificar o banco de dados.

## Miniaturas e perfis padrão

- Guerreiro, Paladino, Arcano e Invocador: apresentação masculina.
- Patrulheiro, Assassino, Clérigo e Druida: apresentação feminina.
- Os oito retratos são usados no seletor de classe, fichas e sala da companhia.
- As oito miniaturas PNG transparentes são usadas nas peças visuais dos participantes no painel de combate.
- Por padrão, os novos retratos e tokens locais são exibidos para todos.
- Em Configurações, é possível ativar imagens personalizadas armazenadas no Supabase; o envio de uma nova imagem ativa essa opção automaticamente neste navegador.

Os PNGs são renders 2D com aparência de estatuetas e pedestal. Não são modelos geométricos STL/OBJ/GLB.

## Instalação

1. Faça backup do repositório.
2. Extraia o ZIP v2.1.1 e mescle o conteúdo desta pasta na raiz do repositório GitHub Pages.
3. Preserve `config.js` e a conexão existente do Supabase.
4. **Não execute SQL:** esta atualização contém apenas arquivos estáticos, JavaScript, CSS e documentação; não há alteração de schema, RPC, RLS ou Storage.
5. Publique e atualize com `Ctrl + F5`.

## Limite do tabuleiro

A v2.1.1 passa a exibir as peças oficiais na formação da companhia no painel de combate. A versão-base ainda não possui tabuleiro tático em células com posicionamento e movimentação livre; as novas imagens já estão no resolvedor central para serem reutilizadas quando esse módulo for desenvolvido.

## Testes

A suíte verifica os oito pares de imagens, dimensões, transparência dos PNGs, mapeamento dos gêneros de apresentação, caminhos locais padrão e uso das miniaturas no painel de combate. Os testes locais não substituem uma conferência visual no GitHub Pages.

A biblioteca de livros digitais continua planejada para depois da conclusão dos módulos da plataforma.
