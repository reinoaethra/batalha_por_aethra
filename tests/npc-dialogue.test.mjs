import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import {
  clampNpcTrust,
  getNpcRelationship,
  getDialogueOptionStatus,
  buildNpcJournal
} from '../assets/js/npc-dialogue-rules.js';

const root = resolve(new URL('..', import.meta.url).pathname);
const readJson = async file => JSON.parse(await readFile(join(root, file), 'utf8'));

test('catálogo possui 12 NPCs com quatro diálogos únicos cada', async () => {
  const [npcs, dialogues] = await Promise.all([
    readJson('assets/npcs/catalogo-publico.json'),
    readJson('assets/npcs/dialogos-v16.json')
  ]);
  assert.equal(npcs.npcs.length, 12);
  assert.equal(dialogues.npcs.length, 12);
  const publicKeys = new Set(npcs.npcs.map(npc => npc.key));
  assert.equal(publicKeys.size, 12);
  for (const entry of dialogues.npcs) {
    assert.ok(publicKeys.has(entry.key), `NPC de diálogo sem cadastro público: ${entry.key}`);
    assert.equal(entry.options.length, 4, `Esperadas quatro opções para ${entry.key}`);
    assert.equal(new Set(entry.options.map(option => option.key)).size, 4);
    for (const option of entry.options) {
      assert.ok(option.key && option.label && option.prompt);
      if (option.skill) {
        assert.ok(Number.isInteger(option.dc) && option.dc >= 1 && option.dc <= 40);
      } else {
        assert.equal(option.dc, null);
      }
      assert.ok(Number.isInteger(option.requiredTrust));
    }
  }
});


test('cada diálogo público possui uma consequência autoritativa no SQL', async () => {
  const [catalog, sql] = await Promise.all([
    readJson('assets/npcs/dialogos-v16.json'),
    readFile(join(root, 'supabase/migration-v1.6.0.sql'), 'utf8')
  ]);
  const expected = new Set(catalog.npcs.flatMap(npc => npc.options.map(option => `${npc.key}|${option.key}`)));
  const seedBlock = sql.split('values\n', 2)[1]?.split('\non conflict', 1)[0] || '';
  const actual = new Set([...seedBlock.matchAll(/\('([^']+)','([^']+)'/g)].map(match => `${match[1]}|${match[2]}`));
  assert.equal(expected.size, 48);
  assert.deepEqual([...actual].sort(), [...expected].sort());
});

test('todos os NPCs têm mapa e miniatura existentes', async () => {
  const [npcs, maps] = await Promise.all([
    readJson('assets/npcs/catalogo-publico.json'),
    readJson('assets/exploration/maps.json')
  ]);
  const mapKeys = new Set(maps.maps.map(map => map.key));
  for (const npc of npcs.npcs) {
    assert.ok(mapKeys.has(npc.mapKey), `Mapa ausente para ${npc.key}`);
    assert.ok(npc.miniature?.includes('/assets/miniatures/npcs/'));
    await readFile(join(root, npc.miniature.replace(/^\.\//, '')));
    assert.ok(npc.publicInfo && npc.openingDialogue && npc.services);
  }
});

test('catálogo público não inclui campos reservados do Mestre', async () => {
  const [npcs, dialogues] = await Promise.all([
    readJson('assets/npcs/catalogo-publico.json'),
    readJson('assets/npcs/dialogos-v16.json')
  ]);
  const publicText = JSON.stringify({ npcs, dialogues }).toLowerCase();
  for (const forbidden of ['trust_guide', 'personality', 'goal', 'secret']) {
    assert.ok(!publicText.includes(`"${forbidden}"`), `Campo reservado vazou: ${forbidden}`);
  }
});

test('confiança é limitada entre -100 e +100', () => {
  assert.equal(clampNpcTrust(140), 100);
  assert.equal(clampNpcTrust(-140), -100);
  assert.equal(clampNpcTrust('17'), 17);
  assert.equal(clampNpcTrust('invalido'), 0);
});

test('estado de relação normaliza confiança e assuntos usados', () => {
  const relation = getNpcRelationship({ npc_relationships: {
    'aldren-voss': { trust: 18, used_choices: ['relatar-pistas'], conversation_count: 3 }
  } }, 'aldren-voss');
  assert.equal(relation.trust, 18);
  assert.deepEqual(relation.usedChoices, ['relatar-pistas']);
  assert.equal(relation.conversationCount, 3);
});

test('opções respeitam requisito de confiança e bloqueiam repetição', () => {
  const option = { key: 'pedido-reservado', requiredTrust: 8 };
  assert.equal(getDialogueOptionStatus(option, { trust: 0, usedChoices: [] }).available, false);
  assert.equal(getDialogueOptionStatus(option, { trust: 8, usedChoices: [] }).available, true);
  const used = getDialogueOptionStatus(option, { trust: 20, usedChoices: ['pedido-reservado'] });
  assert.equal(used.available, false);
  assert.match(used.reason, /já abordado/i);
});

test('caderno ordena pistas e pedidos e conta apenas pedidos ativos', () => {
  const journal = buildNpcJournal({
    npc_quests: {
      one: { key: 'one', status: 'active', created_at: '2026-01-01T00:00:00Z' },
      two: { key: 'two', status: 'completed', created_at: '2026-02-01T00:00:00Z' }
    },
    npc_discoveries: [
      { key: 'older', created_at: '2026-01-01T00:00:00Z' },
      { key: 'newer', created_at: '2026-02-01T00:00:00Z' }
    ]
  });
  assert.equal(journal.activeQuestCount, 1);
  assert.equal(journal.quests[0].key, 'two');
  assert.equal(journal.discoveries[0].key, 'newer');
});

test('migração faz validação autoritativa e mantém segredo fora da resposta', async () => {
  const sql = await readFile(join(root, 'supabase/migration-v1.6.0.sql'), 'utf8');
  assert.match(sql, /create table if not exists public\.bpa_npc_dialogue_options_v16/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on public\.bpa_npc_dialogue_options_v16 from public,anon,authenticated/i);
  assert.match(sql, /create or replace function public\.bpa_choose_npc_dialogue_v16/i);
  assert.match(sql, /language plpgsql security definer/i);
  assert.match(sql, /public\.is_campaign_member\(p_campaign_id\)/i);
  assert.match(sql, /v_npc\.map_key<>v_exp\.active_map_key/i);
  assert.match(sql, /v_choice\.required_trust/i);
  assert.match(sql, /character_rolls/i);
  assert.match(sql, /npc_discoveries/i);
  assert.match(sql, /npc_quests/i);
  assert.match(sql, /npc_choice_v16/i);
  assert.match(sql, /seed privado de NPCs incompleto/i);
  assert.doesNotMatch(sql, /return jsonb_build_object\([^;]*secret/i);
});
