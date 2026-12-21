# Campanha, salvamento e integração — v2.0.0

A v2.0.0 fecha a infraestrutura integrada das etapas 1.0–1.9: personagens, campanha, Mestre Virtual, exploração, NPCs, combate, economia, missões, progressão e coordenação das sessões passam a ser exibidos em uma Central da Campanha unificada.

## Continuidade já persistente

O estado corrente continua salvo no Supabase nas tabelas de cada módulo, sem depender de manter o navegador do anfitrião aberto. O navegador é a interface de controle; o banco é a persistência compartilhada. Entrar em outra máquina com a mesma conta permite retomar a campanha conforme as permissões da sala.

## Salvamentos versionados

O anfitrião pode criar até 30 pontos de restauração por campanha. Cada ponto fica no Supabase e também pode ser exportado como JSON. É possível importar um arquivo JSON, mas apenas na campanha original (o ID da campanha precisa coincidir).

O snapshot cobre: estado principal da campanha/narrativa, mapa e descobertas, combate atual, missões e recompensas, votos pendentes e estado dos personagens da companhia (nível, XP, moedas, vida/recurso, inventário, equipamentos, aprimoramentos, habilidades e marcos resgatados).

A restauração não altera o elenco de participantes e só restaura personagens que ainda pertencem à campanha e continuam sob o mesmo proprietário. A campanha fica pausada após restaurar, para conferência do anfitrião. Diários de eventos e histórico de XP são mantidos como trilha de auditoria e não são apagados por uma restauração.

## Encerramento

O anfitrião pode concluir a campanha quando não houver combate nem sessão ativa. A campanha pode ser reaberta posteriormente; a reabertura deixa a campanha pausada para que o anfitrião inicie uma nova sessão.

## Limites conhecidos

O snapshot não copia os arquivos estáticos do GitHub Pages, assets do navegador, segredos privados estáticos dos NPCs nem o estoque global dos comerciantes (catálogos compartilhados). Ele salva o estado dinâmico da campanha e dos personagens participantes. O arquivo JSON destina-se à restauração da campanha com o mesmo ID, não à clonagem para uma campanha diferente.

A narrativa entregue até esta versão inclui o Capítulo I e os sistemas conectados; a expansão de capítulos adicionais e o tabuleiro tático com movimentação por células permanecem expansões de conteúdo posteriores, não são declarados concluídos pela v2.0.0.
