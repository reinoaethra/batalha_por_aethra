import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTRIBUTE_KEYS, ATTRIBUTE_BUDGET, CLASS_OPTIONS, modifier, validateAttributes,
  deriveStats, rollD20, formatModifier
} from '../assets/js/character-rules.js';

const scripted = (...values) => {
  let index = 0;
  return () => values[index++];
};

test('as oito classes começam com distribuição válida de 12 pontos', () => {
  for (const characterClass of CLASS_OPTIONS) {
    const result = validateAttributes(characterClass.preset);
    assert.equal(result.valid, true, `${characterClass.name} precisa ter distribuição válida`);
    assert.equal(result.total, ATTRIBUTE_BUDGET);
  }
});

test('validação rejeita atributos ausentes, extras e orçamento incorreto', () => {
  const valid = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, carisma: 10 };
  assert.equal(validateAttributes(valid).valid, true);
  assert.equal(validateAttributes({ ...valid, carisma: 9 }).valid, false);
  assert.equal(validateAttributes({ ...valid, sorte: 10 }).valid, false);
  const { carisma, ...missing } = valid;
  assert.equal(validateAttributes(missing).valid, false);
});

test('modificadores usam arredondamento para baixo e exibem sinal', () => {
  assert.equal(modifier(8), -1);
  assert.equal(modifier(10), 0);
  assert.equal(modifier(12), 1);
  assert.equal(modifier(15), 2);
  assert.equal(formatModifier(-1), '-1');
  assert.equal(formatModifier(2), '+2');
});

test('recursos derivados existem para todas as classes e respeitam limites', () => {
  for (const characterClass of CLASS_OPTIONS) {
    const stats = deriveStats(characterClass.id, characterClass.preset);
    assert.ok(stats.hp_max >= 1);
    assert.ok(stats.armor_class >= 1);
    assert.ok(stats.resource_max >= 1);
    assert.equal(stats.proficiency_bonus, 2);
    assert.deepEqual(stats.hp_current, stats.hp_max);
    assert.deepEqual(stats.resource_current, stats.resource_max);
  }
});

test('D20 normal reconhece falha e sucesso críticos', () => {
  const failure = rollD20({ bonus: 20, dc: 5, rng: scripted(0) });
  assert.equal(failure.natural, 1);
  assert.equal(failure.success, false);
  assert.equal(failure.critical, 'failure');
  const critical = rollD20({ bonus: -3, dc: 40, rng: scripted(19) });
  assert.equal(critical.natural, 20);
  assert.equal(critical.success, true);
  assert.equal(critical.critical, 'success');
});

test('vantagem guarda o maior D20 e desvantagem guarda o menor', () => {
  const advantage = rollD20({ mode: 'advantage', rng: scripted(2, 17), bonus: 1, dc: 15 });
  assert.deepEqual(advantage.rolls, [3, 18]);
  assert.equal(advantage.natural, 18);
  assert.equal(advantage.total, 19);
  const disadvantage = rollD20({ mode: 'disadvantage', rng: scripted(17, 2), bonus: 1, dc: 15 });
  assert.equal(disadvantage.natural, 3);
  assert.equal(disadvantage.total, 4);
});

test('atributos exportados cobrem exatamente seis chaves', () => {
  assert.equal(ATTRIBUTE_KEYS.length, 6);
  assert.equal(new Set(ATTRIBUTE_KEYS).size, 6);
});


test('as oito classes visíveis têm os nomes simplificados', () => {
  assert.deepEqual(CLASS_OPTIONS.map(item => item.name), ['Guerreiro','Paladino','Arcano','Patrulheiro','Assassino','Clérigo','Invocador','Druida']);
});

test('o Clérigo é descrito como curandeiro com cura própria, de aliados e ressurreição', () => {
  const cleric = CLASS_OPTIONS.find(item => item.id === 'oraculo');
  assert.ok(cleric);
  assert.match(cleric.desc, /curar a si mesmo e aliados/i);
  assert.match(cleric.desc, /ressuscitar um aliado caído/i);
});
