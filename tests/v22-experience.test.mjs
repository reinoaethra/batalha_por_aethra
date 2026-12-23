import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const app = await readFile(join(root, 'app.js'), 'utf8');
const sql = await readFile(join(root, 'supabase/migration-v2.2.0.sql'), 'utf8');
const html = await readFile(join(root, 'index.html'), 'utf8');
const css = await readFile(join(root, 'styles.css'), 'utf8');

test('navegação pública, cadastro e biblioteca estão presentes', () => {
  for (const label of ['Início', 'Biblioteca', 'Campanha', 'Entrar', 'Cadastre-se']) assert.ok(html.includes(label));
  for (const category of ['Bestiário', 'NPCs', 'Classes', 'Reinos', 'Raças', 'Plataforma']) assert.ok(app.includes(category));
  assert.match(app, /function renderLanding/);
  assert.match(app, /function renderLibrary/);
});

test('a criação da companhia usa o nome da companhia e não pede capítulo', () => {
  assert.match(app, /NOME DA COMPANHIA/);
  const createModal = app.match(/function createCampaignModal\(\)[\s\S]*?function joinCampaignModal/)[0];
  assert.match(createModal, /name=\"title\"/);
  assert.doesNotMatch(createModal, /name=\"chapter|name=\"description/i);
});

test('campanha e aventura são iniciadas em momentos separados', () => {
  assert.match(app, /bpa_v21_start_campaign/);
  assert.match(app, /bpa_v22_start_adventure/);
  assert.match(app, /Iniciar Aventura/);
  assert.match(sql, /create or replace function public\.bpa_v22_start_adventure/);
});

test('narrativa usa confirmação por jogador e contador', () => {
  assert.match(app, /story-segment-ack/);
  assert.match(app, /Leitura da companhia/);
  assert.match(sql, /bpa_campaign_story_segment_acks_v22/);
  assert.match(sql, /bpa_v22_ack_story_segment/);
});

test('empate de votação narrativa usa D20 sequencial', () => {
  assert.match(app, /story-tiebreak-roll/);
  assert.match(app, /Rolar D20 agora/);
  assert.match(sql, /bpa_v22_record_tiebreak_roll/);
  assert.match(sql, /Aguarde sua vez/);
  assert.match(sql, /tie_users/);
});

test('solicitações privadas e públicas têm atributos, perícias e resultado', async () => {
  assert.match(app, /prompt-secret-warning/);
  assert.match(app, /attribute_label/);
  assert.match(app, /skill_label/);
  assert.match(sql, /p_attribute_label/);
  assert.match(sql, /p_skill_label/);
  const v21Sql = await readFile(join(root, 'supabase/migration-v2.1.0.sql'), 'utf8');
  assert.match(v21Sql, /p_visibility='secret' and p_target_user_id is null/);
  assert.match(sql, /bpa_v21_create_prompt\(p_campaign_id,p_event_type,p_visibility,p_target_user_id/);
});

test('propostas de mapa têm aprovação antes da votação da ação', () => {
  assert.match(app, /map-proposal-vote/);
  assert.match(sql, /status='action_vote'/);
  assert.match(sql, /status='rejected'/);
});

test('pedidos de ajuda do combate são respondidos por RPC', () => {
  assert.match(app, /Solicitar Ajuda ao Mestre/);
  assert.match(app, /bpa_v22_request_combat_help/);
  assert.match(app, /bpa_v22_respond_combat_help/);
  assert.match(sql, /v_host or r\.requester_id=auth\.uid\(\)/);
  assert.match(sql, /v_campaign\.created_by<>auth\.uid\(\) then raise exception 'Somente o anfitrião pode responder/);
  assert.match(app, /Solicitar uma rolagem de dados/);
  assert.match(app, /bpa_v22_respond_combat_help_full/);
  assert.match(sql, /create or replace function public\.bpa_v22_respond_combat_help_full/);
  assert.match(sql, /roll_prompt/);
});

test('versão publicada, cache e folha de estilo permanecem em v2.3.0', () => {
  assert.match(html, /v2\.3\.0/);
  assert.match(html, /styles\.css\?v=2\.3\.0/);
  assert.match(html, /app\.js\?v=2\.3\.0/);
  assert.match(css, /campaign-room-v22/);
});
