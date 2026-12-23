import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const app = await readFile(new URL('app.js', root), 'utf8');
const characterRules = await readFile(new URL('assets/js/character-rules.js', root), 'utf8');
const sql = await readFile(new URL('supabase/migration-v2.1.0.sql', root), 'utf8');
const edge = await readFile(new URL('supabase/functions/delete-account/index.ts', root), 'utf8');

test('v2.2 mantém a criação de campanha antes da ficha e exige prontidão na sala de espera', () => {
  assert.match(app, /NOME DA COMPANHIA/);
  assert.match(app, /Criar ficha na sala de espera|Você também poderá criar sua ficha na sala de espera/);
  assert.match(sql, /create or replace function public\.create_campaign\(p_title text, p_character_id uuid default null\)/);
  assert.match(sql, /alter table public\.campaign_members alter column character_id drop not null/);
  assert.match(sql, /todos devem criar ou selecionar/iu);
  assert.match(sql, /bpa_v21_start_campaign/);
  assert.match(sql, /lobby_ready=false/);
});

test('as classes preservam chaves internas e mostram os oito nomes pedidos', () => {
  for (const label of ['Guerreiro','Paladino','Arcano','Patrulheiro','Assassino','Clérigo','Invocador','Druida']) assert.ok(characterRules.includes(`name: '${label}'`), label);
  assert.match(app, /class-choice-eight/);
});

test('as imagens oficiais de perfil e miniatura são distribuídas com a plataforma', () => {
  assert.match(app, /assets\/classes\/\$\{item\.id\}\/profile\.jpg/);
  assert.match(app, /assets\/classes\/\$\{item\.id\}\/miniature\.png/);
  assert.doesNotMatch(app, /data-class-art-upload|settings-class-art-use-custom|Imagens personalizadas das classes/);
  assert.match(sql, /create table if not exists public\.bpa_class_art_v21/); // legado preservado, sem UI de upload
});

test('Clérigo possui cura própria, cura de aliados e ressurreição protegidas', () => {
  assert.match(sql, /oracle_self_mending/);
  assert.match(sql, /oracle_resurrection/);
  assert.match(sql, /self_only/);
  assert.match(sql, /Ressurreição só pode ser usada em um aliado caído/);
  assert.match(sql, /Use Ressurreição em um aliado caído/);
  assert.match(sql, /select c\.id,c\.owner_id,'oracle_self_mending'/);
});

test('habilidades ativas usam recarga de cinco turnos próprios', () => {
  assert.match(sql, /v_turn\+5/);
  assert.match(app, /ability_cooldowns/);
  assert.match(app, /turn_count/);
});

test('popups e decisões narrativas podem acionar votos dentro da janela modal', () => {
  for (const action of ['story-vote','story-host-tie','resolve-story-vote','advance-story','prompt-vote','prompt-roll','lobby-ready','lobby-start-campaign']) {
    assert.ok(app.includes(`'${action}'`), action);
  }
});

test('configurações ligam conexão, tema pessoal e exclusão de conta sem upload de artes', () => {
  for (const action of ['check-connection','delete-account']) assert.ok(app.includes(`data-action="${action}"`), action);
  assert.match(app, /bpa\.dice\.theme\.v1/);
  assert.doesNotMatch(app, /uploadClassArt|data-class-art-upload|Imagens personalizadas das classes/);
  assert.match(app, /functions\.invoke\('delete-account'/);
});

test('Edge Function verifica sessão e não expõe service role no navegador', () => {
  assert.match(edge, /auth\.getUser\(token\)/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /auth\.admin\.deleteUser\(userId\)/);
  assert.match(edge, /campaign_members/);
  assert.match(edge, /bpa_campaign_session_members_v19/);
  assert.doesNotMatch(app, /SUPABASE_SERVICE_ROLE_KEY|service_role\s*[:=]/i);
});

test('os dois PDFs de prompts estão incluídos na pasta de documentação', async () => {
  const profile = new URL('docs/prompts/Batalha-por-Aethra-Prompts-IA-Perfis-das-Classes-v2.1.0.pdf', root);
  const miniature = new URL('docs/prompts/Batalha-por-Aethra-Prompts-IA-Miniaturas-3D-das-Classes-v2.1.0.pdf', root);
  assert.ok((await stat(profile)).size > 10000);
  assert.ok((await stat(miniature)).size > 10000);
  assert.equal((await readFile(profile)).subarray(0, 4).toString(), '%PDF');
  assert.equal((await readFile(miniature)).subarray(0, 4).toString(), '%PDF');
});

test('teste de conexão verifica o endpoint de saúde e reconecta mantendo a sessão no mesmo projeto', () => {
  assert.match(app, /\/auth\/v1\/health/);
  assert.match(app, /state\.session\.access_token/);
  assert.match(app, /const sameProject = url === previousConfig\.url/);
  assert.match(app, /Conexão restabelecida\. Sua sessão foi mantida\./);
  assert.doesNotMatch(app, /state\.client\.auth\.signOut\(\);\s*initializeClient\(\)/);
});

test('ações do Clérigo aparecem somente para alvos compatíveis no tabuleiro', () => {
  assert.match(app, /if \(effect\.self_only === true\) return false/);
  assert.match(app, /effect\.revive === true \? Number\(player\.hp_current\) <= 0/);
  assert.match(app, /supportAbilities\.filter\(item => item\.effect\?\.revive !== true\)/);
});
