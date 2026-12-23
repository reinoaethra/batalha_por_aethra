# Guia de atualização — Batalha por Aethra v2.1.1

## O que muda

- Integra oito retratos de perfil e oito miniaturas de corpo inteiro com fundo transparente.
- Usa os retratos no seletor de classe, fichas e sala da companhia.
- Exibe as miniaturas dos personagens na formação da companhia durante o combate.
- Usa as imagens oficiais locais por padrão; imagens personalizadas antigas do Storage só são usadas quando a opção correspondente for ativada em Configurações. Enviar uma imagem personalizada ativa essa opção neste navegador.
- Mantém as chaves internas das classes e os dados dos personagens.

## Instalação no GitHub Pages

1. Faça uma cópia do repositório atual.
2. Extraia `Batalha-por-Aethra-v2.1.1.zip`.
3. Copie e mescle o conteúdo da pasta `Batalha-por-Aethra-v2.1.1` para a raiz do repositório.
4. Substitua os arquivos correspondentes.
5. Preserve `config.js` sem alterações.
6. Faça commit/publicação e recarregue o site com `Ctrl + F5`.

## Supabase

**Não há migração SQL nesta atualização.** Não execute novamente `migration-v2.1.0.sql` nem qualquer migração anterior. A v2.1.1 usa os mesmos registros e buckets existentes; as imagens padrão agora são servidas diretamente pelo GitHub Pages.

## Como conferir

1. Abra a criação de personagem e percorra as oito classes.
2. Confirme que cada classe mostra seu retrato exclusivo.
3. Abra uma ficha existente e confira o retrato correspondente.
4. Entre em campanha com dois personagens de classes diferentes.
5. Inicie um encontro e confira as miniaturas na seção **Companhia** do painel de combate.
6. Em Configurações → Imagens das classes, deixe desmarcada a opção de imagens personalizadas para conferir os novos padrões. Marque-a para usar imagens armazenadas no Supabase. O envio de uma nova imagem ativa essa opção automaticamente neste navegador.

## Nota sobre o tabuleiro

O pacote integra as miniaturas à formação visual da companhia no combate. A versão-base ainda não implementa movimentação em grade, posicionamento manual, alcance ou linha de visão; esse tabuleiro tático é um módulo separado.
