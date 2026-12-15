# Batalha por Aethra — Guia de atualização v1.2.0

## Antes de atualizar

A v1.2.0 é incremental sobre a v1.1.0. Faça uma cópia do repositório atual. Preserve `config.js`, toda a pasta `assets/`, os arquivos SQL já executados e a configuração do GitHub Pages.

## Arquivos do site

Envie para a raiz do repositório, substituindo os anteriores:

- `index.html`
- `app.js`
- `styles.css`
- `README.md`
- `package.json`
- `assets/js/adventure-rules.js` (arquivo novo)
- `tests/adventure-rules.test.mjs` (arquivo novo)
- `tests/verificar-pacote.mjs` (atualizado)

Envie também `GUIA-DE-ATUALIZACAO-V1.2.0.md`, `NOTAS-DE-LANCAMENTO-V1.2.0.md` e `CHECKLIST-PUBLICACAO-V1.2.0.md` para documentação. Preserve integralmente `assets/dice/`, `assets/js/aethra-dice-3d.js`, `assets/js/character-rules.js`, retratos, `dados.html` e demais recursos existentes.

## Supabase

1. Abra o projeto Supabase exclusivo de Batalha por Aethra.
2. Entre em **SQL Editor**.
3. Execute somente `supabase/migration-v1.2.0.sql` caso já tenha executado o schema v1.0 e a migration v1.1.
4. Não execute novamente `schema-v1.0.sql` nem `migration-v1.1.0.sql`.
5. Se estiver montando um banco novo, execute os três arquivos em ordem: schema v1.0, migration v1.1 e migration v1.2.

A migração é construída para poder ser repetida sem duplicar os catálogos ou kits iniciais. Mesmo assim, trate a execução como uma migração de banco: faça backup e revise o resultado no projeto Supabase correto.

## Testes no site

1. Entre com uma conta existente e abra uma ficha.
2. Abra **Habilidades e inventário**; confirme o nível, XP, moedas, pontos de talento e habilidade inicial.
3. Confira o kit inicial: arma da classe, casaco reforçado e duas poções de cura.
4. Equipe e desequipe uma arma e uma armadura; confira os bônus de ataque/defesa.
5. Compre um item, tente comprar sem moedas suficientes e confira que a compra é recusada.
6. Use uma poção com vida incompleta e depois tente usá-la com os recursos cheios.
7. Venda um item não equipado e confira o aumento de moedas.
8. Equipe um acessório com bônus de atributo e realize um teste D20 desse atributo; o bônus deve aparecer no cálculo.
9. Como anfitrião de uma campanha ativa ou pausada, abra a ficha de um participante e conceda XP. Confira nível e pontos de talento.
10. Entre como jogador comum e confirme que a tentativa de conceder XP não é autorizada pelo banco.
11. Use uma poção e confira que a vida/recurso e o resumo exibido na companhia foram atualizados.
12. Repita operações de compra, venda e consumo em sequência para confirmar que o saldo e as quantidades permanecem corretos.
13. Desbloqueie uma habilidade no nível requerido e confirme que pontos insuficientes ou nível insuficiente são recusados.
14. Repita em computador e celular.

## Regras importantes

- XP: nível 2 = 100 XP; nível 3 = 300 XP; nível 4 = 600 XP; nível 50 = 122.500 XP.
- Cada nível alcançado concede um ponto de talento.
- Cada classe começa com uma habilidade inicial gratuita.
- Equipamentos ocupam um único espaço por categoria: arma, armadura ou acessório.
- Equipamentos compatíveis aplicam bônus de atributo em testes D20, além de bônus de ataque/defesa visíveis no inventário.
- Consumíveis restauram vida/recurso até o máximo do personagem.
- A concessão de XP é validada no banco: somente o anfitrião de uma campanha ativa ou pausada da qual o personagem seja membro pode concedê-la.

## Limites desta etapa

As habilidades já têm requisitos e efeitos estruturados, mas ainda não são executadas em encontros, porque o combate automatizado não foi implementado. O catálogo de itens permite compra e venda na ficha, mas ainda não existem mercadores ligados a NPCs ou localização e não há forja. A aplicação de bônus de arma no cálculo de ataque será conectada quando o sistema de combate for criado.
