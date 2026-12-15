# Guia de atualização — Batalha por Aethra v1.1.0

A v1.1.0 é incremental sobre a v1.0.0. Mantenha o mesmo repositório GitHub Pages e o mesmo projeto Supabase exclusivo de Batalha por Aethra.

## 1. Atualizar os arquivos do site

Substitua pelos arquivos deste pacote:

- `index.html`
- `app.js`
- `styles.css`
- `dados.html`

Adicione:

- `assets/js/character-rules.js`
- `supabase/migration-v1.1.0.sql`
- `tests/character-rules.test.mjs`
- `package.json`
- documentação v1.1.0

Preserve:

- `config.js` já configurado com a URL e chave pública do Supabase.
- `supabase/schema-v1.0.sql` como referência histórica.
- Toda a pasta `assets/`, incluindo retratos, miniaturas reservadas, dados STL, metadados, numerais e motor 3D.

O pacote completo contém os arquivos atualizados e cópias dos assets, mas não apague outros recursos que você tenha adicionado ao seu repositório.

## 2. Executar a migração SQL

No Supabase usado exclusivamente pelo Batalha por Aethra:

1. Abra SQL Editor.
2. Crie uma nova consulta.
3. Abra `supabase/migration-v1.1.0.sql`.
4. Copie e execute todo o conteúdo.
5. Confirme que a execução terminou sem erro.

Não execute novamente `schema-v1.0.sql`. A migração v1.1.0 é incremental e mantém contas, campanhas e participantes já criados.

## 3. Publicar

Envie os arquivos atualizados para a raiz do repositório, mantendo os caminhos indicados. Faça commit na branch publicada pelo GitHub Pages. Depois de publicar, atualize a página com recarga forçada ou feche e reabra a aba no celular.

## 4. Testar criação de personagem

1. Entre com uma conta de teste.
2. Crie um personagem.
3. Escolha uma das seis classes e confira a descrição do traço de classe.
4. Redistribua os atributos: cada atributo deve ficar entre 8 e 15 e a soma deve ser 60.
5. Confira vida, defesa, iniciativa e recurso de classe.
6. Salve e reabra a ficha.
7. Edite o personagem e salve novamente.
8. Confirme que o personagem continua na mesma conta e que campanhas anteriores ainda aparecem.

## 5. Testar D20

1. Abra a ficha de um personagem.
2. Toque em um atributo.
3. Informe CD, condição e motivo.
4. Faça uma rolagem normal, uma com vantagem e outra com desvantagem.
5. Confira se o palco 3D mostra o valor calculado e o total com bônus.
6. Troque entre Ixalan bronze, Ouro de Aethra, Obsidiana, Prata glacial, Runas de Aethra e Numerais Élficos.
7. Feche e reabra a ficha: as rolagens recentes devem aparecer no histórico.

## 6. Testes locais opcionais

Com Node.js 20 ou superior instalado na máquina de desenvolvimento, execute na raiz do pacote:

```bash
npm run check
```

O site publicado não precisa de Node.js nem de etapa de build.

## Limites

O histórico é privado por conta e personagem. Nesta versão os testes ainda não são eventos públicos de campanha e não alteram combate; isso será ligado ao Mestre Virtual nas versões seguintes. Faça a validação final no Supabase e no GitHub Pages reais, pois os testes locais não substituem esses serviços.
