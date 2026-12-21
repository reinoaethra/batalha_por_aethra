# Batalha por Aethra — v2.1.0

**RPG cooperativo de fantasia com Mestre Virtual.** Esta atualização deixa a entrada de novos jogadores mais simples, acrescenta personalização visual das classes e reforça os fluxos da sala de espera, narrativa, votações e combate.

## Destaques da v2.1.0

- Oito classes: Guerreiro, Paladino, Arcano, Patrulheiro, Assassino, Clérigo, Invocador e Druida.
- Clérigo com cura própria, cura de aliados e Ressurreição de aliado caído.
- Anfitrião pode criar campanha antes de criar personagem; todos concluem suas fichas na sala de espera e marcam Pronto.
- Upload separado de imagem de perfil e miniatura de corpo inteiro para cada classe.
- Dois PDFs com prompts de IA para os perfis e imagens de corpo inteiro das oito classes.
- Popups de narrativa e ações de votação direcionada integrados ao controlador principal.
- Habilidades ativas com recarga de cinco turnos próprios.
- Configurações para testar/reconectar ao Supabase mantendo a sessão no mesmo projeto, tema pessoal dos dados e exclusão segura da conta.

## Instalação

1. Faça backup do repositório e do Supabase.
2. No SQL Editor do projeto **Batalha por Aethra**, execute uma única vez `supabase/migration-v2.1.0.sql`.
3. Atualize o GitHub Pages com o conteúdo desta pasta, mesclando pastas e substituindo arquivos correspondentes.
4. Preserve `config.js` com a URL e a chave pública publishable/anon do projeto. O arquivo não acompanha o ZIP.
5. Publique o repositório e atualize o navegador com `Ctrl + F5`.
6. Publique a Edge Function `delete-account` pelo painel Supabase, usando `supabase/functions/delete-account/index.ts`. O passo a passo está em `GUIA-DE-ATUALIZACAO-V2.1.0.md`.

A migração v2.1.0 parte de um banco já atualizado até v2.0.0. Não execute migrações antigas novamente.

## Documentos principais

- `GUIA-DE-ATUALIZACAO-V2.1.0.md`
- `CHECKLIST-PUBLICACAO-V2.1.0.md`
- `NOTAS-DE-LANCAMENTO-V2.1.0.md`
- `docs/CLASSES-E-IMAGENS-V2.1.0.md`
- `docs/prompts/Batalha-por-Aethra-Prompts-IA-Perfis-das-Classes-v2.1.0.pdf`
- `docs/prompts/Batalha-por-Aethra-Prompts-IA-Miniaturas-3D-das-Classes-v2.1.0.pdf`

## Sobre a exclusão de conta

A exclusão usa uma Edge Function porque operações administrativas nunca devem ser executadas diretamente pelo navegador. O arquivo TypeScript do pacote deve ser publicado no projeto Supabase com o nome `delete-account`. Não coloque `service_role` no `config.js`, `app.js` ou no GitHub Pages.

## Escopo adiado

A biblioteca de livros digitais continua planejada para depois da conclusão e validação dos módulos principais da plataforma.

## Limites

O Mestre Virtual usa cenas, diálogos e consequências estruturadas na plataforma; esta versão não adiciona um modelo generativo de conversação livre. Os PDFs produzem referências em imagem; a geração de uma malha 3D editável requer ferramenta de imagem-para-3D e revisão da geometria. Os testes automatizados locais não substituem a validação real no Supabase e entre dispositivos.
