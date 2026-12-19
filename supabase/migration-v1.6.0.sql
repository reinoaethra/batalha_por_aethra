-- BATALHA POR AETHRA · MIGRAÇÃO INCREMENTAL v1.6.0
-- NPCs, diálogos ramificados, confiança, pistas e tarefas de exploração.
-- Pré-requisito: migrações v1.0.0 a v1.5.0 executadas no banco exclusivo Batalha por Aethra.
-- Execute UMA VEZ no SQL Editor. Não execute SQL do projeto Reino de Aethra.
-- Não inclui segredos novos; notas reservadas continuam na tabela privada v1.4.0.

create table if not exists public.bpa_npc_dialogue_options_v16 (
  npc_key text not null references public.bpa_npc_private_v14(npc_key) on delete cascade,
  choice_key text not null,
  label text not null,
  prompt text not null default '',
  skill_key text check (skill_key is null or skill_key in ('acrobacia','arcanismo','atletismo','atuacao','enganacao','furtividade','historia','intimidacao','intuicao','investigacao','medicina','natureza','percepcao','persuasao','prestidigitacao','sobrevivencia')),
  dc integer check (dc is null or dc between 1 and 40),
  required_trust integer not null default 0 check (required_trust between -100 and 100),
  trust_success integer not null default 0 check (trust_success between -50 and 50),
  trust_failure integer not null default 0 check (trust_failure between -50 and 50),
  response_success text not null,
  response_failure text not null,
  success_flag text,
  discovery_key text,
  discovery_title text,
  discovery_description text,
  quest_key text,
  quest_title text,
  quest_description text,
  once_only boolean not null default true,
  active boolean not null default true,
  primary key (npc_key,choice_key),
  check ((skill_key is null and dc is null) or (skill_key is not null and dc is not null))
);

-- The v1.4 private NPC seed is a prerequisite: it supplies authoritative NPC location/name rows.
-- It must remain private and must never be copied to the GitHub Pages repository.
do $$
begin
  if (select count(*) from public.bpa_npc_private_v14 where active=true) < 12 then
    raise exception 'Seed privado de NPCs incompleto. Execute Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql no SQL Editor antes da migração v1.6.0.';
  end if;
end;
$$;

-- Trust and conversation progress are stored inside the already synchronized exploration state.
-- This avoids a second independently replicated state store and keeps all players on one conversation history.

alter table public.bpa_npc_dialogue_options_v16 enable row level security;
revoke all on public.bpa_npc_dialogue_options_v16 from public,anon,authenticated;

insert into public.bpa_npc_dialogue_options_v16
(npc_key,choice_key,label,prompt,skill_key,dc,required_trust,trust_success,trust_failure,response_success,response_failure,success_flag,discovery_key,discovery_title,discovery_description,quest_key,quest_title,quest_description,once_only,active)
values
('aldren-voss','relatar-pistas','Relatar as pistas encontradas','Apresentar evidências da estrada, da carroça ou dos desaparecimentos.','persuasao',12,0,8,-3,'Aldren confere os detalhes e reconhece que a companhia está reunindo provas confiáveis. Ele registra o relato e manda reforçar uma patrulha.','Aldren cruza os braços. “Uma suspeita não é uma prova. Voltem quando puderem sustentar essa história.”','aldren-evidencias','aldren-evidencias','Relatório de evidências','O capitão registrou formalmente as evidências apresentadas à guarda.',null,null,null,true,true),
('aldren-voss','perguntar-patrulhas','Perguntar sobre as patrulhas','Descobrir quais rotas estão sendo observadas e onde há lacunas na vigilância.','investigacao',11,0,5,0,'Aldren aponta no mapa os turnos de patrulha e indica um trecho da estrada onde os guardas perderam contato com um mensageiro.','As anotações não revelam um padrão claro. Aldren encerra o assunto até que surjam informações melhores.','patrulhas-alteradas','patrulhas-alteradas','Rotas de patrulha','Há uma lacuna de vigilância ao norte de Valdora.',null,null,null,true,true),
('aldren-voss','pedir-autorizacao','Solicitar acesso a áreas restritas','Pedir autorização para examinar registros e locais sob responsabilidade da guarda.','persuasao',14,0,6,-5,'Aldren concede uma autorização limitada. A companhia poderá consultar o posto e retornar com novas provas.','Aldren nega o pedido. “Não vou abrir arquivos da guarda por mera curiosidade.”','autorizacao-guarda','autorizacao-guarda','Autorização da guarda','A companhia recebeu permissão limitada para consultar o posto da guarda.',null,null,null,true,true),
('aldren-voss','oferecer-patrulha','Oferecer ajuda em uma patrulha','Com confiança suficiente, oferecer apoio a uma ronda perigosa ao norte.','persuasao',13,8,10,-4,'Aldren aceita a proposta e entrega os detalhes de uma patrulha que precisa verificar um posto isolado.','Aldren agradece, mas decide não envolver a companhia nesta ronda.','patrulha-norte','patrulha-norte','Patrulha do Norte','Acompanhe a guarda até o posto isolado e descubra por que a comunicação foi interrompida.','patrulha-do-norte','Patrulha do Norte','Acompanhe a guarda até o posto isolado e descubra por que a comunicação foi interrompida.',true,true),
('maelis-thorn','avaliar-equipamento','Pedir avaliação de equipamento','Mostrar uma arma ou armadura e perguntar como reconhecer danos e materiais incomuns.',null,null,0,5,0,'Maelis examina a peça com cuidado e explica quais marcas são desgaste normal e quais parecem ter sido feitas por energia incomum.','Maelis não encontra nada que mereça atenção especial, mas recomenda cuidar melhor do equipamento.','avaliacao-maelis','avaliacao-maelis','Avaliação da ferreira','Maelis identificou marcas incomuns em equipamentos encontrados pela companhia.',null,null,null,true,true),
('maelis-thorn','perguntar-simbolos','Perguntar sobre símbolos antigos','Descrever ou apresentar um símbolo gravado em metal antigo.','arcanismo',12,0,8,-2,'Maelis reconhece a técnica de gravação: o símbolo foi feito para conduzir energia, não apenas decorar a peça.','A gravação é antiga, mas a fuligem e o desgaste impedem uma leitura segura.','simbolo-metal','simbolo-metal','Gravação condutora','Um símbolo antigo parece fazer parte de um mecanismo mágico.',null,null,null,true,true),
('maelis-thorn','falar-minerio','Conversar sobre o Ferro Sombrio','Descobrir por que o minério da mina é diferente dos metais comuns.','natureza',12,0,6,0,'Maelis explica que o minério absorve calor e vibra quando exposto a certas ligas. Ela precisa de uma amostra limpa para testar uma combinação.','Maelis não confirma a hipótese. Será preciso trazer uma amostra melhor.','ferro-sombrio','ferro-sombrio','Propriedades do minério','A ferreira precisa de uma amostra limpa de Ferro Sombrio para testar uma liga.',null,null,null,true,true),
('maelis-thorn','aceitar-liga','Aceitar a encomenda da liga','Com a confiança da ferreira, aceitar buscar uma amostra adequada na mina.','persuasao',12,8,10,-3,'Maelis entrega um pequeno recipiente de amostras e explica como retirar o minério sem contaminá-lo.','Maelis decide esperar até ter certeza de que a companhia sabe lidar com o material.','amostra-ferro-sombrio','amostra-ferro-sombrio','Amostra de Ferro Sombrio','Encontre uma amostra limpa do minério na Mina de Ferro Sombrio e leve-a a Maelis.','amostra-de-ferro-sombrio','Amostra de Ferro Sombrio','Encontre uma amostra limpa do minério na Mina de Ferro Sombrio e leve-a a Maelis.',true,true),
('tovin-pinhafina','pedir-rumores','Perguntar pelos rumores do mercado','Ouvir o que comerciantes e viajantes comentam sobre a estrada.','persuasao',11,0,7,-2,'Tovin baixa a voz: algumas caixas foram desviadas antes de chegar à praça, e alguém pagou para que ninguém perguntasse pelo destino.','Tovin muda de assunto e começa a falar de preços. Talvez a pergunta tenha sido direta demais.','rumor-carga','rumor-carga','Rumor da carga','Uma carga desaparecida pode ter sido desviada antes de chegar ao mercado.',null,null,null,true,true),
('tovin-pinhafina','examinar-registros','Examinar os registros de venda','Comparar datas, pesos e recibos para localizar uma encomenda suspeita.','investigacao',12,0,8,-2,'Os registros mostram uma entrega sem destinatário claro, marcada com um símbolo semelhante ao da Torre Partida.','As anotações estão incompletas e Tovin recolhe os papéis antes que a análise avance.','registro-entrega','registro-entrega','Registro de entrega','Um recibo incompleto liga uma entrega suspeita à Torre Partida.',null,null,null,true,true),
('tovin-pinhafina','negociar-informacao','Negociar informações por um favor','Oferecer ajuda comercial em troca de detalhes sobre a mercadoria desaparecida.','persuasao',13,0,8,-4,'Tovin revela que uma caixa foi levada para fora da cidade e oferece dividir a recompensa caso a companhia a recupere.','Tovin acha a proposta arriscada e prefere não compartilhar nomes ou valores.','favor-tovin','favor-tovin','Favor do mercador','Recupere uma caixa de mercadorias desviada e retorne ao mercado.','caixa-desviada','Favor do mercador','Recupere uma caixa de mercadorias desviada e retorne ao mercado.',true,true),
('tovin-pinhafina','aceitar-recuperacao','Aceitar a recuperação da caixa','Com a confiança do mercador, assumir a tarefa de localizar a caixa desaparecida.','persuasao',12,8,10,-3,'Tovin entrega uma etiqueta de carga e descreve o último carroceiro que transportou a caixa.','Tovin decide procurar outro grupo para cuidar da encomenda.','etiqueta-carga','etiqueta-carga','Etiqueta da encomenda','Localize a caixa com a etiqueta de Tovin e descubra quem desviou a carga.','recuperar-caixa-de-tovin','Recuperar a caixa de Tovin','Localize a caixa com a etiqueta de Tovin e descubra quem desviou a carga.',true,true),
('serena-vale','perguntar-hospedes','Perguntar sobre hóspedes recentes','Descobrir quem passou pela taverna pouco antes dos ataques na estrada.','persuasao',11,0,7,-2,'Serena lembra de dois viajantes que chegaram cobertos de lama e partiram antes do amanhecer sem tomar café.','Serena não quer espalhar boatos sobre os hóspedes e evita responder.','hospedes-madrugada','hospedes-madrugada','Hóspedes da madrugada','Dois viajantes partiram antes do amanhecer, levando uma bolsa pesada.',null,null,null,true,true),
('serena-vale','observar-salao','Observar quem frequenta o salão','Ler o comportamento dos clientes sem chamar atenção.','percepcao',12,0,6,0,'Você nota que um cliente evita olhar para o quadro de avisos e reage quando alguém menciona a Torre Partida.','O movimento da taverna é intenso demais para identificar um padrão.','cliente-reservado','cliente-reservado','Cliente reservado','Um cliente da taverna parece reagir ao nome da Torre Partida.',null,null,null,true,true),
('serena-vale','perguntar-guardas','Perguntar sobre os guardas fora de serviço','Descobrir quais patrulheiros costumam conversar com Serena.','intuicao',11,0,6,-2,'Serena conta que um guarda retornou nervoso de uma ronda e pediu para não ser escalado novamente na estrada norte.','Serena percebe a tentativa de extrair nomes e encerra o assunto.','guarda-nervoso','guarda-nervoso','Guarda nervoso','Um patrulheiro voltou abalado de uma ronda ao norte.',null,null,null,true,true),
('serena-vale','aceitar-recado','Aceitar levar um recado discreto','Com a confiança de Serena, levar uma mensagem a um viajante que não retornou.','persuasao',12,8,9,-3,'Serena confia à companhia um bilhete lacrado e informa onde o destinatário foi visto pela última vez.','Serena guarda o bilhete. Não quer colocar outra pessoa em risco.','bilhete-serena','bilhete-serena','Bilhete lacrado','Localize o destinatário do bilhete de Serena e descubra por que ele não voltou.','recado-de-serena','Recado de Serena','Localize o destinatário do bilhete de Serena e descubra por que ele não voltou.',true,true),
('ilyra-nascente','identificar-erva','Identificar uma erva desconhecida','Descrever folhas e resíduos encontrados durante a exploração.','natureza',12,0,8,-2,'Ilyra identifica a planta como uma erva de sombra, comum perto de água parada e útil para reconhecer trilhas contaminadas.','Sem uma amostra preservada, Ilyra não consegue confirmar a espécie.','erva-de-sombra','erva-de-sombra','Erva de sombra','Uma planta incomum cresce perto de água parada no Bosque das Vozes.',null,null,null,true,true),
('ilyra-nascente','pedir-tratamento','Pedir orientação para ferimentos e venenos','Perguntar como reconhecer sintomas de toxinas e preparar primeiros cuidados.','medicina',11,0,7,0,'Ilyra ensina sinais básicos de intoxicação e prepara um pequeno estojo de ervas de primeiros socorros.','Ilyra recomenda repouso e pede uma amostra antes de indicar um tratamento.','guia-toxinas','guia-toxinas','Guia de toxinas','Ilyra compartilhou um método para reconhecer sinais de veneno.',null,null,null,true,true),
('ilyra-nascente','investigar-riacho','Perguntar sobre o riacho e a água','Descobrir se a água do bosque foi alterada por alguma influência externa.','percepcao',12,0,6,-1,'Ilyra confirma que há um odor mineral incomum perto de uma das curvas do riacho.','O cheiro é fraco e se confunde com a vegetação úmida.','agua-alterada','agua-alterada','Água alterada','Há sinais de contaminação mineral perto do riacho.',null,null,null,true,true),
('ilyra-nascente','aceitar-coleta','Aceitar a coleta de ervas raras','Com confiança suficiente, recolher ingredientes em uma área perigosa do bosque.','sobrevivencia',13,8,10,-3,'Ilyra entrega um pequeno estojo e marca uma clareira segura para a coleta.','Ilyra prefere não enviar a companhia sem garantir uma rota de retorno.','coleta-ervas','coleta-ervas','Coleta para Ilyra','Recolha ervas raras na clareira indicada e entregue-as à curandeira.','coleta-de-ervas','Coleta para Ilyra','Recolha ervas raras na clareira indicada e entregue-as à curandeira.',true,true),
('bram-cordaferro','perguntar-tuneis','Perguntar pelos túneis antigos','Descobrir quais galerias foram abandonadas e por quê.','investigacao',12,0,8,-2,'Bram desenha um trecho de galeria que não aparece nos mapas recentes. Os pilares foram reforçados depois de um desabamento.','As lembranças de Bram não bastam para identificar a galeria com segurança.','mapa-galeria','mapa-galeria','Mapa parcial da galeria','Um túnel antigo permanece fora dos mapas recentes da mina.',null,null,null,true,true),
('bram-cordaferro','ouvir-ruidos','Perguntar sobre ruídos subterrâneos','Comparar os sons descritos pelos mineiros com os sinais de desabamento.','percepcao',11,0,6,0,'Bram distingue três ruídos: pedra cedendo, trilhos vibrando e um eco ritmado que vem de uma galeria lacrada.','Bram não consegue separar os ruídos da atividade normal da mina.','eco-galeria','eco-galeria','Eco na galeria','Um ruído ritmado vem de uma galeria lacrada.',null,null,null,true,true),
('bram-cordaferro','pedir-acesso','Solicitar acesso a uma galeria restrita','Convencer Bram de que a companhia pode investigar sem comprometer os mineiros.','persuasao',14,0,7,-4,'Bram entrega uma marca de acesso provisório e alerta sobre duas áreas instáveis.','Bram recusa o acesso. Não arriscará a vida de outros trabalhadores.','acesso-mina','acesso-mina','Acesso provisório','A companhia recebeu orientação para uma galeria de acesso restrito.',null,null,null,true,true),
('bram-cordaferro','aceitar-resgate','Aceitar procurar os mineiros desaparecidos','Com confiança suficiente, ajudar Bram a localizar trabalhadores que não retornaram.','investigacao',13,8,10,-3,'Bram marca os últimos pontos de trabalho e entrega uma lista dos mineiros que faltam.','Bram decide reunir mais trabalhadores antes de iniciar uma busca.','busca-mineiros','busca-mineiros','Mineiros desaparecidos','Investigue a galeria lacrada e procure sinais dos trabalhadores desaparecidos.','buscar-mineiros','Mineiros desaparecidos','Investigue a galeria lacrada e procure sinais dos trabalhadores desaparecidos.',true,true),
('neris','perguntar-atalhos','Perguntar sobre atalhos','Conhecer caminhos secundários entre Valdora e os postos do norte.','sobrevivencia',11,0,7,-1,'Neris descreve uma trilha que contorna a estrada principal e evita um trecho vigiado.','As rotas mudam com as chuvas e Neris não recomenda seguir sem novos sinais.','atalho-norte','atalho-norte','Atalho do Norte','Existe uma trilha secundária entre Valdora e os postos do norte.',null,null,null,true,true),
('neris','verificar-selo','Examinar um selo de correspondência','Verificar se uma mensagem foi aberta ou substituída durante o transporte.','investigacao',12,0,8,-2,'O selo foi refeito com cera diferente. A mensagem provavelmente foi lida antes de chegar ao destino.','A cera está danificada demais para identificar a adulteração.','mensagem-adulterada','mensagem-adulterada','Mensagem adulterada','Uma correspondência foi aberta e selada novamente durante o transporte.',null,null,null,true,true),
('neris','perguntar-interceptacao','Investigar a interceptação de mensagens','Tentar descobrir quem conhece os horários das entregas.','intuicao',13,0,8,-3,'Neris suspeita que alguém acompanha os mensageiros a partir do mercado e muda seus horários para despistar o observador.','Neris não quer acusar ninguém sem evidências.','observador-rotas','observador-rotas','Observador das rotas','Alguém pode estar observando os mensageiros perto do mercado.',null,null,null,true,true),
('neris','aceitar-escolta','Aceitar escoltar uma entrega urgente','Com confiança, acompanhar Neris por uma rota que deixou de ser segura.','persuasao',13,8,10,-3,'Neris entrega o destino e o horário da entrega. A carga deve chegar intacta antes do anoitecer.','Neris escolhe outro mensageiro. A rota está arriscada demais para uma equipe sem preparo.','escolta-neris','escolta-neris','Entrega urgente','Escolte uma entrega de Neris até o posto do norte e descubra quem segue os mensageiros.','escolta-da-mensageira','Entrega urgente','Escolte uma entrega de Neris até o posto do norte e descubra quem segue os mensageiros.',true,true),
('irmao-caldus','ler-inscricoes','Pedir ajuda para ler as inscrições','Comparar símbolos do altar com inscrições conhecidas do santuário.','historia',13,0,8,-2,'Caldus identifica uma advertência: o altar não deve ser ativado enquanto os canais estiverem inundados.','As inscrições estão gastas e exigem uma cópia mais nítida.','advertencia-altar','advertencia-altar','Advertência do altar','Uma inscrição alerta contra ativar o altar com os canais inundados.',null,null,null,true,true),
('irmao-caldus','perguntar-guardioes','Perguntar sobre os antigos guardiões','Conhecer as responsabilidades e os juramentos dos guardiões.','persuasao',12,0,6,-2,'Caldus explica que os guardiões protegiam uma câmara inferior e que o juramento exigia preservar o selo.','Caldus considera o assunto reservado e prefere não falar sobre antigos juramentos.','juramento-guardioes','juramento-guardioes','Juramento dos guardiões','Os guardiões do santuário protegiam um selo em uma câmara inferior.',null,null,null,true,true),
('irmao-caldus','examinar-altar','Examinar os sinais no altar','Identificar marcas recentes sobre os mosaicos e o mecanismo central.','arcanismo',14,0,9,-3,'A energia do altar foi drenada em etapas. Alguém tentou abrir a câmara sem compreender o mecanismo.','O fluxo mágico é instável. A leitura não oferece uma conclusão segura.','altar-drenado','altar-drenado','Altar drenado','O altar foi manipulado recentemente por alguém que desconhecia seu mecanismo.',null,null,null,true,true),
('irmao-caldus','aceitar-reliquia','Aceitar recuperar uma relíquia perdida','Com confiança suficiente, buscar um objeto guardado em uma sala lateral inundada.','investigacao',13,8,10,-3,'Caldus descreve a relíquia e indica a sala lateral onde o último guardião a escondeu.','Caldus não entrega a localização sem uma demonstração maior de cuidado.','reliquia-perdida','reliquia-perdida','Relíquia do santuário','Recupere a relíquia escondida na sala lateral e devolva-a a Irmão Caldus.','reliquia-do-santuario','Relíquia do santuário','Recupere a relíquia escondida na sala lateral e devolva-a a Irmão Caldus.',true,true),
('vexa-cinzafolha','ler-rastros','Pedir leitura dos rastros','Comparar pegadas recentes com trilhas naturais do bosque.','sobrevivencia',12,0,8,-2,'Vexa identifica rastros de criaturas que evitam o riacho e se aproximam de uma clareira ao anoitecer.','A chuva recente apagou as marcas mais importantes.','rastros-clareira','rastros-clareira','Rastros na clareira','Criaturas estão evitando o riacho e se reunindo perto de uma clareira.',null,null,null,true,true),
('vexa-cinzafolha','perguntar-armadilhas','Perguntar sobre armadilhas','Aprender a reconhecer fios, laços e sinais de trilhas falsas.','percepcao',12,0,7,0,'Vexa mostra um fio quase invisível preso entre duas raízes e explica como identificar armadilhas semelhantes.','A armadilha foi removida e não há material suficiente para demonstrar o mecanismo.','sinais-armadilha','sinais-armadilha','Sinais de armadilha','Há armadilhas discretas nas trilhas do bosque.',null,null,null,true,true),
('vexa-cinzafolha','confiar-na-batedora','Pedir que Vexa conduza a companhia','Demonstrar respeito pelo conhecimento da batedora e solicitar uma rota segura.','persuasao',13,0,8,-3,'Vexa concorda em indicar uma rota, desde que a companhia respeite seus sinais e não se afaste do caminho.','Vexa não confia o bastante para assumir a responsabilidade pelo grupo.','rota-vexa','rota-vexa','Rota segura de Vexa','Vexa conhece uma rota que evita os pontos de emboscada.',null,null,null,true,true),
('vexa-cinzafolha','aceitar-rastreamento','Aceitar rastrear a origem das criaturas','Com confiança suficiente, seguir os rastros até o local de onde as criaturas vêm.','sobrevivencia',14,8,10,-4,'Vexa marca uma trilha até um covil secundário e indica sinais de vigias nas árvores.','Vexa recomenda esperar por melhores condições antes de seguir o rastro.','covil-secundario','covil-secundario','Rastrear o covil','Siga a trilha marcada por Vexa e descubra de onde as criaturas estão saindo.','rastrear-covil','Rastrear o covil','Siga a trilha marcada por Vexa e descubra de onde as criaturas estão saindo.',true,true),
('garruk','negociar-comida','Oferecer comida em troca de respostas','Falar sem ameaças e oferecer algo que Garruk possa aceitar.','persuasao',11,0,8,-1,'Garruk relaxa e conta que os vigias trocam de posição quando uma tocha azul é acesa.','Garruk desconfia que a comida esteja envenenada e mantém silêncio.','sinal-tocha-azul','sinal-tocha-azul','Sinal da tocha azul','Os vigias mudam de posição quando uma tocha azul é acesa.',null,null,null,true,true),
('garruk','perguntar-pagamento','Perguntar quem paga os saqueadores','Tentar descobrir quem fornece moedas e ordens ao acampamento.','intuicao',12,0,8,-3,'Garruk menciona um intermediário que nunca mostra o rosto e usa luvas claras.','Garruk inventa uma história confusa para evitar responder.','intermediario-luvas','intermediario-luvas','Intermediário de luvas claras','Um intermediário desconhecido paga parte dos saqueadores.',null,null,null,true,true),
('garruk','intimidar-garruk','Intimidar Garruk','Usar uma postura ameaçadora para obter uma resposta rápida.','intimidacao',13,0,-4,-8,'Garruk revela a localização de um depósito menor, mas fica amedrontado e não aceita ajudar novamente.','Garruk se fecha e passa a evitar a companhia.','deposito-menor','deposito-menor','Depósito menor','Garruk revelou a localização de um depósito secundário.',null,null,null,true,true),
('garruk','propor-liberdade','Oferecer liberdade em troca de ajuda','Com confiança suficiente, negociar a libertação de Garruk como informante.','persuasao',13,8,10,-5,'Garruk aceita ajudar temporariamente e descreve um caminho usado pelos vigias para chegar ao acampamento.','Garruk não acredita na promessa e permanece em silêncio.','aliado-garruk','aliado-garruk','Garruk como informante','Decida o destino de Garruk e use sua informação para localizar a rota dos vigias.','informante-garruk','Garruk como informante','Decida o destino de Garruk e use sua informação para localizar a rota dos vigias.',true,true),
('dama-odrana','pedir-audiencia','Solicitar uma audiência formal','Apresentar o propósito da companhia sem exageros ou acusações.','persuasao',14,0,8,-4,'Dama Odrana aceita ouvir um relatório e indica um horário reservado para a companhia retornar.','A nobre considera o pedido prematuro e recomenda que tragam provas verificáveis.','audiencia-odrana','audiencia-odrana','Audiência reservada','Dama Odrana aceitou ouvir a companhia em uma audiência formal.',null,null,null,true,true),
('dama-odrana','falar-desaparecimentos','Perguntar sobre os desaparecimentos','Sondar o que a nobreza sabe sobre as pessoas desaparecidas.','investigacao',13,0,7,-3,'Odrana revela que algumas famílias receberam pedidos de resgate que nunca foram entregues à guarda.','Odrana não confirma a informação sem evidências sobre as mensagens.','resgates-silenciosos','resgates-silenciosos','Resgates silenciosos','Famílias de Valdora podem ter recebido pedidos de resgate clandestinos.',null,null,null,true,true),
('dama-odrana','demonstrar-discricao','Demonstrar discrição e lealdade','Mostrar que a companhia sabe proteger nomes e documentos sensíveis.','intuicao',12,0,7,-2,'Odrana percebe a discrição do grupo e compartilha um contato que pode confirmar a origem de uma carta.','Odrana conclui que ainda não pode confiar documentos ao grupo.','contato-nobre','contato-nobre','Contato da nobreza','Um contato pode confirmar a origem de uma carta ligada aos desaparecimentos.',null,null,null,true,true),
('dama-odrana','aceitar-investigacao','Aceitar investigar uma carta anônima','Com confiança, examinar uma correspondência que ameaça uma família de Valdora.','investigacao',14,8,10,-4,'Odrana entrega uma cópia da carta e pede que a companhia descubra quem a escreveu sem alarmar a cidade.','Odrana decide suspender a investigação até que surjam novas provas.','carta-anonima','carta-anonima','Carta anônima','Descubra a origem de uma carta anônima que ameaça uma família influente.','carta-anonima','Carta anônima','Descubra a origem de uma carta anônima que ameaça uma família influente.',true,true),
('edrik-sem-sombra','avaliar-fragmento','Pedir avaliação de um fragmento','Apresentar uma peça antiga e perguntar de que período ela pode ser.','historia',13,0,8,-2,'Edrik reconhece marcas de uma oficina anterior à queda da Torre Partida. O fragmento fazia parte de um conjunto maior.','O fragmento está incompleto e pode ter sido alterado depois de ser encontrado.','fragmento-antigo','fragmento-antigo','Fragmento da Torre','O fragmento pertence a um conjunto ligado à antiga Torre Partida.',null,null,null,true,true),
('edrik-sem-sombra','comparar-simbolos','Comparar símbolos e inscrições','Investigar se os sinais do fragmento aparecem em documentos conhecidos.','arcanismo',14,0,8,-3,'Edrik encontra correspondência com um selo de contenção usado em câmaras subterrâneas.','A semelhança pode ser apenas decorativa. Edrik pede uma inscrição completa.','selo-contencao','selo-contencao','Selo de contenção','Os símbolos lembram um selo usado para conter algo em uma câmara subterrânea.',null,null,null,true,true),
('edrik-sem-sombra','perguntar-camara','Perguntar sobre a câmara sob a torre','Descobrir o que os registros antigos dizem sobre os níveis inferiores.','investigacao',13,0,7,-2,'Edrik mostra uma planta incompleta. Há uma escada que não aparece nas ruínas visíveis.','Os mapas que possui são contraditórios e não permitem indicar uma entrada.','planta-subterranea','planta-subterranea','Planta subterrânea','Uma planta antiga indica uma escada oculta sob a Torre Partida.',null,null,null,true,true),
('edrik-sem-sombra','aceitar-busca-reliquia','Aceitar procurar a peça que falta','Com confiança suficiente, procurar a parte complementar do fragmento na torre.','investigacao',14,8,10,-4,'Edrik entrega uma cópia do mapa e explica como reconhecer a peça complementar.','Edrik guarda o mapa até ter certeza de que a companhia sabe preservar a relíquia.','peca-complementar','peca-complementar','A peça complementar','Localize a peça complementar do fragmento nas Ruínas da Torre Partida.','peca-complementar-da-torre','A peça complementar','Localize a peça complementar do fragmento nas Ruínas da Torre Partida.',true,true)
on conflict(npc_key,choice_key) do update set label=excluded.label,prompt=excluded.prompt,skill_key=excluded.skill_key,dc=excluded.dc,
 required_trust=excluded.required_trust,trust_success=excluded.trust_success,trust_failure=excluded.trust_failure,
 response_success=excluded.response_success,response_failure=excluded.response_failure,success_flag=excluded.success_flag,
 discovery_key=excluded.discovery_key,discovery_title=excluded.discovery_title,discovery_description=excluded.discovery_description,
 quest_key=excluded.quest_key,quest_title=excluded.quest_title,quest_description=excluded.quest_description,
 once_only=excluded.once_only,active=true;

create or replace function public.bpa_choose_npc_dialogue_v16(
  p_campaign_id uuid,p_npc_key text,p_choice_key text,p_character_id uuid default null
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_exp public.bpa_campaign_exploration_v14%rowtype;
  v_npc public.bpa_npc_private_v14%rowtype;
  v_choice public.bpa_npc_dialogue_options_v16%rowtype;
  v_state jsonb; v_relationships jsonb; v_relation jsonb; v_used jsonb;
  v_trust integer:=0; v_delta integer:=0; v_success boolean:=true;
  v_character public.characters%rowtype; v_attribute text; v_bonus integer:=0; v_gear integer:=0;
  v_roll integer; v_total integer; v_critical text; v_roll_json jsonb:='null'::jsonb;
  v_discoveries jsonb; v_discovery jsonb:='null'::jsonb;
  v_quests jsonb; v_quest jsonb:='null'::jsonb;
  v_flags jsonb; v_narrative jsonb; v_message text; v_met boolean;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then
    raise exception 'Acesso restrito aos integrantes da companhia.';
  end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.status<>'active' then raise exception 'A sessão precisa estar ativa para conversar com NPCs.'; end if;
  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id for update;
  if not found then raise exception 'A exploração ainda não foi iniciada.'; end if;
  select * into v_npc from public.bpa_npc_private_v14 where npc_key=p_npc_key and active=true;
  if not found then raise exception 'NPC não encontrado ou indisponível.'; end if;
  if v_npc.map_key<>v_exp.active_map_key then raise exception 'Este NPC não está no cenário atual.'; end if;
  select * into v_choice from public.bpa_npc_dialogue_options_v16
    where npc_key=p_npc_key and choice_key=p_choice_key and active=true;
  if not found then raise exception 'Escolha de diálogo inválida ou indisponível.'; end if;

  v_state:=coalesce(v_exp.state,'{}'::jsonb);
  v_relationships:=coalesce(v_state->'npc_relationships','{}'::jsonb);
  v_relation:=coalesce(v_relationships->p_npc_key,'{}'::jsonb);
  v_trust:=greatest(-100,least(100,coalesce((v_relation->>'trust')::integer,0)));
  v_used:=coalesce(v_relation->'used_choices','[]'::jsonb);
  if v_trust<v_choice.required_trust then
    raise exception 'Este assunto exige mais confiança. Confiança atual: %; necessária: %.',v_trust,v_choice.required_trust;
  end if;
  if v_choice.once_only and v_used @> jsonb_build_array(p_choice_key) then
    raise exception 'A companhia já abordou esse assunto com este NPC.';
  end if;

  if v_choice.skill_key is not null then
    if p_character_id is null then raise exception 'Selecione um personagem para realizar o teste D20.'; end if;
    select c.* into v_character from public.characters c
      join public.campaign_members cm on cm.character_id=c.id
      where cm.campaign_id=p_campaign_id and cm.user_id=auth.uid()
        and cm.character_id=p_character_id and c.owner_id=auth.uid();
    if not found then raise exception 'O personagem selecionado não pertence a você nesta companhia.'; end if;
    v_attribute:=case v_choice.skill_key
      when 'atletismo' then 'forca'
      when 'acrobacia' then 'destreza' when 'furtividade' then 'destreza' when 'prestidigitacao' then 'destreza'
      when 'arcanismo' then 'inteligencia' when 'historia' then 'inteligencia' when 'investigacao' then 'inteligencia' when 'natureza' then 'inteligencia'
      when 'medicina' then 'sabedoria' when 'percepcao' then 'sabedoria' when 'intuicao' then 'sabedoria' when 'sobrevivencia' then 'sabedoria'
      when 'atuacao' then 'carisma' when 'enganacao' then 'carisma' when 'intimidacao' then 'carisma' when 'persuasao' then 'carisma'
      else 'sabedoria' end;
    v_bonus:=floor(((v_character.attributes->>v_attribute)::numeric-10)/2)::integer;
    if
      (v_character.class_key='guardiao' and v_choice.skill_key in ('atletismo','intimidacao'))
      or (v_character.class_key='arcanista' and v_choice.skill_key in ('arcanismo','historia','investigacao'))
      or (v_character.class_key='explorador' and v_choice.skill_key in ('furtividade','investigacao','percepcao','sobrevivencia'))
      or (v_character.class_key='oraculo' and v_choice.skill_key in ('intuicao','medicina','percepcao','persuasao'))
      or (v_character.class_key='duelista' and v_choice.skill_key in ('acrobacia','atletismo','enganacao'))
      or (v_character.class_key='artifice' and v_choice.skill_key in ('arcanismo','investigacao','natureza','prestidigitacao'))
    then v_bonus:=v_bonus+2; end if;
    begin
      select coalesce(sum(coalesce((cat.attribute_bonus->>v_attribute)::integer,0)),0)::integer into v_gear
      from public.character_item_inventory_v12 inv
      join public.character_item_catalog_v12 cat on cat.item_key=inv.item_key
      where inv.character_id=p_character_id and inv.owner_id=auth.uid() and inv.is_equipped=true;
    exception when undefined_table then v_gear:=0; end;
    v_bonus:=greatest(-10,least(20,v_bonus+coalesce(v_gear,0)));
    v_roll:=floor(random()*20)::integer+1;
    v_total:=v_roll+v_bonus;
    v_success:=(v_roll=20) or (v_roll<>1 and v_total>=v_choice.dc);
    v_critical:=case when v_roll=20 then 'success' when v_roll=1 then 'failure' else null end;
    insert into public.character_rolls(character_id,user_id,attribute_key,skill_key,rolls,natural_result,bonus,total,dc,success,critical,mode,context)
    values(p_character_id,auth.uid(),v_attribute,v_choice.skill_key,array[v_roll],v_roll,v_bonus,v_total,v_choice.dc,v_success,v_critical,'normal',left('Diálogo: '||v_npc.display_name||' / '||v_choice.label,120));
    v_roll_json:=jsonb_build_object('natural',v_roll,'bonus',v_bonus,'total',v_total,'dc',v_choice.dc,'skill_key',v_choice.skill_key,'attribute_key',v_attribute,'success',v_success,'critical',v_critical,'character_name',v_character.name);
  end if;

  v_delta:=case when v_success then v_choice.trust_success else v_choice.trust_failure end;
  v_trust:=greatest(-100,least(100,v_trust+v_delta));
  if v_choice.once_only and not (v_used @> jsonb_build_array(p_choice_key)) then v_used:=v_used||jsonb_build_array(p_choice_key); end if;
  v_relation:=v_relation||jsonb_build_object('trust',v_trust,'used_choices',v_used,
    'conversation_count',coalesce((v_relation->>'conversation_count')::integer,0)+1,'updated_at',now());
  v_relationships:=jsonb_set(v_relationships,array[p_npc_key],v_relation,true);
  v_state:=jsonb_set(v_state,'{npc_relationships}',v_relationships,true);

  if v_success and v_choice.success_flag is not null then
    v_flags:=coalesce(v_state->'npc_flags','{}'::jsonb)||jsonb_build_object(v_choice.success_flag,true);
    v_state:=jsonb_set(v_state,'{npc_flags}',v_flags,true);
  end if;
  if v_success and v_choice.discovery_key is not null then
    v_discoveries:=coalesce(v_state->'npc_discoveries','[]'::jsonb);
    if not exists(select 1 from jsonb_array_elements(v_discoveries) d(value) where d.value->>'key'=v_choice.discovery_key) then
      v_discovery:=jsonb_build_object('key',v_choice.discovery_key,'npc_key',p_npc_key,'npc_name',v_npc.display_name,
        'title',v_choice.discovery_title,'description',v_choice.discovery_description,'map_key',v_exp.active_map_key,'created_at',now());
      v_discoveries:=v_discoveries||jsonb_build_array(v_discovery);
      v_state:=jsonb_set(v_state,'{npc_discoveries}',v_discoveries,true);
    end if;
  end if;
  if v_success and v_choice.quest_key is not null then
    v_quests:=coalesce(v_state->'npc_quests','{}'::jsonb);
    if not (v_quests ? v_choice.quest_key) then
      v_quest:=jsonb_build_object('key',v_choice.quest_key,'npc_key',p_npc_key,'npc_name',v_npc.display_name,
        'title',v_choice.quest_title,'description',v_choice.quest_description,'status','active','created_at',now());
      v_quests:=jsonb_set(v_quests,array[v_choice.quest_key],v_quest,true);
      v_state:=jsonb_set(v_state,'{npc_quests}',v_quests,true);
    end if;
  end if;

  update public.bpa_campaign_exploration_v14 set state=v_state,updated_at=now() where campaign_id=p_campaign_id;
  v_message:=case when v_success then v_choice.response_success else v_choice.response_failure end;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),'npc_choice_v16',v_exp.active_map_key,p_npc_key,
    jsonb_build_object('npc_key',p_npc_key,'npc_name',v_npc.display_name,'choice_key',p_choice_key,'label',v_choice.label,
      'success',v_success,'message',v_message,'trust',v_trust,'trust_delta',v_delta,
      'discovery',v_discovery,'quest',v_quest,'roll',v_roll_json));
  return jsonb_build_object('ok',true,'npc_key',p_npc_key,'choice_key',p_choice_key,'label',v_choice.label,
    'success',v_success,'response',v_message,'trust',v_trust,'trust_delta',v_delta,
    'discovery',v_discovery,'quest',v_quest,'roll',v_roll_json);
end; $$;

revoke all on function public.bpa_choose_npc_dialogue_v16(uuid,text,text,uuid) from public,anon;
grant execute on function public.bpa_choose_npc_dialogue_v16(uuid,text,text,uuid) to authenticated;

comment on table public.bpa_npc_dialogue_options_v16 is 'Catálogo autoritativo de escolhas de diálogo públicas da v1.6.0. Segredos permanecem isolados em bpa_npc_private_v14.';
comment on function public.bpa_choose_npc_dialogue_v16(uuid,text,text,uuid) is 'Valida escolhas de diálogo, aplica testes D20, confiança, pistas e missões em estado de exploração compartilhado.';
