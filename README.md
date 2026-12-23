# Batalha por Aethra — v2.4.0

Atualização incremental sobre a v2.3.0. O pacote de publicação delta contém somente os arquivos alterados e novos; mantenha todos os demais arquivos já publicados no GitHub Pages, em especial `config.js`.

## O que muda na v2.4.0

- Configurações com menu lateral e painel único para Conexão, Dados e Conta.
- Janelas narrativas e solicitações dirigidas respeitam o estado pausado; o Mestre Virtual volta a aparecer somente após Retomar.
- Atualização completa do snapshot após votações, para exibir a próxima etapa sem depender de estado antigo.
- Corrige instalações onde faltava a tabela `public.character_rolls`, usada no histórico de rolagens D20 da exploração.
- Publica seis livros PDF na Biblioteca: Bestiário, NPCs, Classes, Reinos, Raças e Manual da Plataforma.
- A campanha ganha capítulos adicionais, testes dirigidos e encontros automáticos quando o anfitrião avança a narrativa, conforme o roteiro cadastrado na migração.

A biblioteca de livros reúne os seis PDFs públicos da v2.4.0: Bestiário, NPCs, Classes, Reinos, Raças e Manual da Plataforma.

## Instalação

1. Faça backup do repositório e do Supabase.
2. No SQL Editor do projeto exclusivo de Batalha por Aethra, execute uma única vez `Batalha-por-Aethra-migration-v2.4.0.sql`.
3. Extraia `Batalha-por-Aethra-v2.4.0-ARQUIVOS-ATUALIZACAO.zip` e mescle o conteúdo na raiz do repositório.
4. Preserve `config.js`. Não publique o PDF privado `Caderno-do-Mestre-Campanha-v2.4.0.pdf` nem o arquivo SQL fora do painel administrativo.
5. Faça commit e atualize o navegador com `Ctrl + F5`.

Consulte `GUIA-DE-ATUALIZACAO-V2.4.0.md` e `CHECKLIST-PUBLICACAO-V2.4.0.md`.
