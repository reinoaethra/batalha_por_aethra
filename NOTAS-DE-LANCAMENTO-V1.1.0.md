# Batalha por Aethra — Notas de lançamento v1.1.0

## Tema da versão

Criação completa de personagens, atributos, recursos derivados e testes D20 com apresentação tridimensional.

## Novidades

- Criador de personagens em janela ampliada, com seis classes iniciais: Guardião, Arcanista, Explorador, Oráculo, Duelista e Artífice.
- Cinco ancestralidades narrativas: Humano, Elfo, Anão, Draconato e Meio-elfo. Nesta versão, elas não concedem modificadores mecânicos.
- Distribuição de 12 pontos entre seis atributos, com valores de 8 a 15 e orçamento total 60.
- Presets de atributos recomendados por classe, editáveis pelo jogador.
- Prévia automática de vida, defesa, iniciativa e recurso de classe.
- Ficha detalhada com testes de resistência, perícias proficientes e traço de classe.
- Edição de personagens existentes, mantendo o proprietário e o nível.
- Rolagens D20 normais, com vantagem e desvantagem, CD configurável e sucesso/falha críticos.
- Rolagem apresentada no palco tridimensional com os seis temas herdados: Ixalan bronze, Ouro de Aethra, Obsidiana, Prata glacial, Runas de Aethra e Numerais Élficos.
- Histórico pessoal das oito rolagens mais recentes de cada ficha.
- Motor de regras puro separado da interface, com testes automatizados.
- Migração incremental do Supabase, sem apagar campanhas existentes.

## Regras iniciais

- Atributos começam em 8. O jogador distribui 12 pontos; o valor final dos seis atributos soma 60.
- Modificador: arredondar para baixo `(atributo - 10) / 2`.
- Bônus de proficiência inicial: +2.
- CD de teste: de 1 a 40.
- Vantagem: rolar dois D20 e usar o maior. Desvantagem: usar o menor.
- 20 natural: sucesso crítico. 1 natural: falha crítica.
- Atributos e recursos iniciais são validados novamente pelo banco de dados.

## Migração Supabase

1. Não execute novamente `schema-v1.0.sql` se já foi aplicado.
2. Execute uma vez `supabase/migration-v1.1.0.sql` no SQL Editor do projeto Supabase de Batalha por Aethra.
3. A migração amplia classes e campos da ficha, cria RPC de salvamento, funções de cálculo e tabela privada de histórico D20.
4. Não requer mudanças em chaves públicas nem no projeto Supabase de Reino de Aethra.

## Arquivos principais

- `app.js`
- `styles.css`
- `index.html`
- `assets/js/character-rules.js`
- `supabase/migration-v1.1.0.sql`
- `tests/character-rules.test.mjs`

## Validação realizada

- Sintaxe JavaScript verificada.
- Testes unitários das regras de atributos, modificadores, recursos e D20 aprovados.
- Teste estrutural do pacote e dos quatro modelos STL aprovado.
- O teste real de autenticação, RLS e histórico deve ser realizado no projeto Supabase do usuário após a migração.
- A renderização WebGL deve ser conferida no GitHub Pages em computador e celular.

## Limites conhecidos

- As ancestralidades são narrativas nesta versão; seus traços mecânicos serão definidos no módulo de exploração.
- O histórico D20 é pessoal nesta versão. Os testes publicados para toda a companhia serão ligados ao Mestre Virtual e à autoridade do anfitrião em uma etapa posterior.
- A animação 3D depende de WebGL e de carregamento dos módulos externos do mecanismo visual. Se WebGL falhar, o resultado já calculado continua aparecendo em uma janela alternativa.
- As seis classes usam quatro retratos-base disponíveis; retratos e miniaturas exclusivos poderão ser acrescentados posteriormente sem alterar as fichas.
