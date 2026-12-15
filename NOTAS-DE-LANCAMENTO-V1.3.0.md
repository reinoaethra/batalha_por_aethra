# Notas de lançamento — Batalha por Aethra v1.3.0

## Mestre Virtual

- Painel narrativo integrado à sala da campanha.
- Início do primeiro capítulo pelo anfitrião.
- Cenas narrativas, escolhas estruturadas e caminhos ramificados.
- Votação individual por integrante com possibilidade de alterar o próprio voto antes do encerramento.
- Resultado calculado e validado no banco de dados.
- Rodada adicional de desempate e decisão final do anfitrião se o empate persistir.
- Transição automática para a próxima cena cadastrada após aplicar uma escolha.
- Avanço de cenas narrativas controlado exclusivamente pelo anfitrião.

## Capítulo I — Ecos na Estrada

- Cena inicial: A carroça sob a chuva.
- Três caminhos: investigar as pegadas, seguir a voz de socorro ou examinar a carroça.
- Cenas de consequência específicas para cada rota.
- Convergência na entrada de Valdora.
- Segunda decisão: relatar tudo aos guardas, ocultar as pistas ou investigar o símbolo da torre partida.
- Encerramento da primeira parte da campanha.

## Missões e continuidade

- Missão principal: Descobrir o destino dos comerciantes.
- Missão secundária: Recuperar a carga perdida.
- Flags narrativas persistentes, progresso/status de missões e escolha anterior salvos no estado da campanha.
- Diário append-only de início, votos, empates, decisões, avanço de cenas e conclusão de capítulo.
- Reabertura da sala recupera o ponto narrativo salvo.

## Banco e segurança

- Novas tabelas de capítulos, cenas, missões, votos e eventos.
- RPCs próprias para leitura do estado, iniciar capítulo, votar, resolver votação, resolver desempate e avançar cena.
- Catálogo completo e diário não recebem leitura direta do cliente; o snapshot RPC entrega apenas a cena atual aos membros. Votos e eventos não recebem escrita direta do cliente.
- Mutação validada por associação autenticada e, nas ações de controle, pelo anfitrião da campanha.
- A cada voto o banco incrementa a revisão da campanha para notificar participantes via Realtime.

## Validação executada

- Sintaxe JavaScript verificada com `node --check`.
- Testes de personagem, progressão e inventário herdados executados.
- Novos testes de totalização, empate, rodadas restritas e autoridade para encerrar votação.
- Verificação estática da presença dos arquivos e das RPCs narrativas no pacote.

## Limites conhecidos

- Esta entrega contém o primeiro capítulo de demonstração, não a campanha inteira.
- Narrativa e consequências são pré-escritas; não há dependência de API externa de IA.
- Ações digitadas livremente, investigação com rolagem de perícia, diálogos livres, combate e efeitos mecânicos das habilidades ainda serão integrados em etapas posteriores.
- Integração ao banco do usuário e teste multi-dispositivo dependem da configuração Supabase real.
