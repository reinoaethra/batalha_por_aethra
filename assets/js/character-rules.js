/* Batalha por Aethra · Regras de personagem v1.1.0
 * Módulo puro: regras compartilhadas pelo criador de fichas, testes e testes automatizados.
 */
export const ATTRIBUTE_DEFS = [
  { key: 'forca', label: 'Força', short: 'FOR', icon: '⚔', description: 'Poder físico, esforço e golpes corpo a corpo.' },
  { key: 'destreza', label: 'Destreza', short: 'DES', icon: '➶', description: 'Agilidade, reflexos, precisão e furtividade.' },
  { key: 'constituicao', label: 'Constituição', short: 'CON', icon: '⬟', description: 'Resistência, saúde e vigor.' },
  { key: 'inteligencia', label: 'Inteligência', short: 'INT', icon: '✧', description: 'Conhecimento, raciocínio e magia arcana.' },
  { key: 'sabedoria', label: 'Sabedoria', short: 'SAB', icon: '☼', description: 'Percepção, intuição e conexão espiritual.' },
  { key: 'carisma', label: 'Carisma', short: 'CAR', icon: '♛', description: 'Presença, persuasão e força de personalidade.' }
];

export const ATTRIBUTE_KEYS = ATTRIBUTE_DEFS.map(item => item.key);
export const ATTRIBUTE_BUDGET = 60;
export const ATTRIBUTE_MIN = 8;
export const ATTRIBUTE_MAX = 15;

export const CLASS_OPTIONS = [
  {
    id: 'guardiao', name: 'Guardião', role: 'Defensor', portrait: 'hero-forgemaster.webp',
    desc: 'A linha de frente da companhia. Protege aliados, suporta golpes e mantém os inimigos ocupados.',
    feature: 'Postura Defensiva', featureDesc: 'Uma vez por cena, reduz em 2 o dano recebido de um ataque.',
    hp: 14, ac: 14, resource: 'Vigor', resourceBase: 4, resourceAttribute: 'forca',
    saves: ['forca', 'constituicao'], skills: ['atletismo', 'intimidacao'],
    preset: { forca: 14, destreza: 8, constituicao: 14, inteligencia: 8, sabedoria: 8, carisma: 8 }
  },
  {
    id: 'arcanista', name: 'Arcanista', role: 'Conjurador', portrait: 'hero-arcanist.webp',
    desc: 'Estudioso das forças arcanas. Resolve mistérios e transforma conhecimento em poder.',
    feature: 'Pulso Arcano', featureDesc: 'Uma vez por cena, recebe vantagem em um teste de conhecimento mágico.',
    hp: 10, ac: 10, resource: 'Essência', resourceBase: 6, resourceAttribute: 'inteligencia',
    saves: ['inteligencia', 'sabedoria'], skills: ['arcanismo', 'historia', 'investigacao'],
    preset: { forca: 8, destreza: 8, constituicao: 8, inteligencia: 14, sabedoria: 14, carisma: 8 }
  },
  {
    id: 'explorador', name: 'Explorador', role: 'Especialista', portrait: 'hero-navigator.webp',
    desc: 'Batedor versátil, perito em rastrear, encontrar caminhos e atacar à distância.',
    feature: 'Olhar Atento', featureDesc: 'Uma vez por cena, recebe vantagem em um teste de percepção ou sobrevivência.',
    hp: 12, ac: 12, resource: 'Foco', resourceBase: 4, resourceAttribute: 'destreza',
    saves: ['destreza', 'sabedoria'], skills: ['furtividade', 'investigacao', 'percepcao', 'sobrevivencia'],
    preset: { forca: 8, destreza: 14, constituicao: 10, inteligencia: 8, sabedoria: 12, carisma: 8 }
  },
  {
    id: 'oraculo', name: 'Oráculo', role: 'Suporte', portrait: 'hero-oracle.webp',
    desc: 'Guardião de antigos presságios. Sustenta a companhia e percebe aquilo que outros ignoram.',
    feature: 'Presságio', featureDesc: 'Uma vez por cena, pode repetir um teste de sabedoria recém-realizado.',
    hp: 11, ac: 11, resource: 'Essência', resourceBase: 6, resourceAttribute: 'sabedoria',
    saves: ['sabedoria', 'carisma'], skills: ['intuicao', 'medicina', 'percepcao', 'persuasao'],
    preset: { forca: 8, destreza: 8, constituicao: 8, inteligencia: 10, sabedoria: 14, carisma: 12 }
  },
  {
    id: 'duelista', name: 'Duelista', role: 'Combatente ágil', portrait: 'hero-navigator.webp',
    desc: 'Especialista em precisão e mobilidade. Procura a abertura perfeita para cada golpe.',
    feature: 'Ritmo de Combate', featureDesc: 'Uma vez por cena, recebe vantagem em um teste de destreza ligado a combate ou movimento.',
    hp: 12, ac: 12, resource: 'Ímpeto', resourceBase: 4, resourceAttribute: 'destreza',
    saves: ['forca', 'destreza'], skills: ['acrobacia', 'atletismo', 'enganacao'],
    preset: { forca: 12, destreza: 14, constituicao: 10, inteligencia: 8, sabedoria: 8, carisma: 8 }
  },
  {
    id: 'artifice', name: 'Artífice', role: 'Técnico', portrait: 'hero-forgemaster.webp',
    desc: 'Artesão de engenhos e relíquias. Combina conhecimento, ferramentas e soluções improvisadas.',
    feature: 'Ferramenta Preparada', featureDesc: 'Uma vez por cena, recebe vantagem em um teste para desarmar, reparar ou compreender um mecanismo.',
    hp: 11, ac: 11, resource: 'Engenho', resourceBase: 6, resourceAttribute: 'inteligencia',
    saves: ['constituicao', 'inteligencia'], skills: ['arcanismo', 'investigacao', 'natureza', 'prestidigitacao'],
    preset: { forca: 8, destreza: 10, constituicao: 8, inteligencia: 14, sabedoria: 12, carisma: 8 }
  }
];

export const ANCESTRIES = [
  { id: 'humano', name: 'Humano', desc: 'Adaptável, ambicioso e presente em muitos povos de Aethra.' },
  { id: 'elfo', name: 'Elfo', desc: 'De sentidos aguçados e ligação profunda com antigas tradições.' },
  { id: 'anao', name: 'Anão', desc: 'Resistente, determinado e herdeiro de tradições artesãs.' },
  { id: 'draconato', name: 'Draconato', desc: 'Descendente de linhagens dracônicas e marcado por uma presença incomum.' },
  { id: 'meio_elfo', name: 'Meio-elfo', desc: 'Entre culturas, reúne curiosidade, adaptação e sensibilidade.' }
];

export const SKILLS = [
  { id: 'acrobacia', name: 'Acrobacia', attribute: 'destreza' },
  { id: 'arcanismo', name: 'Arcanismo', attribute: 'inteligencia' },
  { id: 'atletismo', name: 'Atletismo', attribute: 'forca' },
  { id: 'atuacao', name: 'Atuação', attribute: 'carisma' },
  { id: 'enganacao', name: 'Enganação', attribute: 'carisma' },
  { id: 'furtividade', name: 'Furtividade', attribute: 'destreza' },
  { id: 'historia', name: 'História', attribute: 'inteligencia' },
  { id: 'intimidacao', name: 'Intimidação', attribute: 'carisma' },
  { id: 'intuicao', name: 'Intuição', attribute: 'sabedoria' },
  { id: 'investigacao', name: 'Investigação', attribute: 'inteligencia' },
  { id: 'medicina', name: 'Medicina', attribute: 'sabedoria' },
  { id: 'natureza', name: 'Natureza', attribute: 'inteligencia' },
  { id: 'percepcao', name: 'Percepção', attribute: 'sabedoria' },
  { id: 'persuasao', name: 'Persuasão', attribute: 'carisma' },
  { id: 'prestidigitacao', name: 'Prestidigitação', attribute: 'destreza' },
  { id: 'sobrevivencia', name: 'Sobrevivência', attribute: 'sabedoria' }
];

export const PROFICIENCY_BONUS = 2;

export function modifier(score) {
  const value = Number(score);
  if (!Number.isInteger(value)) return 0;
  return Math.floor((value - 10) / 2);
}

export function formatModifier(value) {
  const n = Number(value) || 0;
  return n >= 0 ? `+${n}` : String(n);
}

export function validateAttributes(attributes) {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) return { valid: false, reason: 'Distribuição de atributos inválida.' };
  const keys = Object.keys(attributes).sort();
  const expected = [...ATTRIBUTE_KEYS].sort();
  if (keys.length !== expected.length || keys.some((key, index) => key !== expected[index])) return { valid: false, reason: 'Todos os seis atributos precisam estar definidos.' };
  for (const key of ATTRIBUTE_KEYS) {
    const value = Number(attributes[key]);
    if (!Number.isInteger(value) || value < ATTRIBUTE_MIN || value > ATTRIBUTE_MAX) return { valid: false, reason: 'Cada atributo deve ficar entre 8 e 15.' };
  }
  const total = ATTRIBUTE_KEYS.reduce((sum, key) => sum + Number(attributes[key]), 0);
  if (total !== ATTRIBUTE_BUDGET) return { valid: false, reason: `A soma dos atributos precisa ser ${ATTRIBUTE_BUDGET}.` };
  return { valid: true, total, pointsSpent: total - ATTRIBUTE_MIN * ATTRIBUTE_KEYS.length };
}

export function deriveStats(classKey, attributes) {
  const characterClass = CLASS_OPTIONS.find(item => item.id === classKey);
  if (!characterClass) throw new Error('Classe desconhecida.');
  const conMod = modifier(attributes.constituicao);
  const dexMod = modifier(attributes.destreza);
  const resourceMod = modifier(attributes[characterClass.resourceAttribute]);
  const hpMax = Math.max(1, characterClass.hp + conMod * 2);
  const armorClass = Math.max(characterClass.ac - 1, Math.min(characterClass.ac + 3, characterClass.ac + dexMod));
  const resourceMax = Math.max(1, characterClass.resourceBase + (['arcanista', 'oraculo', 'artifice'].includes(classKey) ? resourceMod * 2 : resourceMod));
  return {
    hp_max: hpMax,
    hp_current: hpMax,
    armor_class: armorClass,
    initiative: dexMod,
    speed: 9,
    resource_name: characterClass.resource,
    resource_max: resourceMax,
    resource_current: resourceMax,
    proficiency_bonus: PROFICIENCY_BONUS,
    saving_throws: [...characterClass.saves]
  };
}

export function secureRandomInt(maxExclusive, cryptoSource = globalThis.crypto) {
  const max = Math.floor(Number(maxExclusive));
  if (!Number.isInteger(max) || max < 1 || max > 0x100000000) throw new RangeError('Limite de rolagem inválido.');
  if (cryptoSource?.getRandomValues) {
    const range = 0x100000000;
    const limit = Math.floor(range / max) * max;
    const value = new Uint32Array(1);
    do { cryptoSource.getRandomValues(value); } while (value[0] >= limit);
    return value[0] % max;
  }
  return Math.floor(Math.random() * max);
}

export function rollD20({ bonus = 0, dc = 10, mode = 'normal', rng = secureRandomInt } = {}) {
  if (!['normal', 'advantage', 'disadvantage'].includes(mode)) throw new Error('Modo de rolagem inválido.');
  const first = rng(20) + 1;
  const second = mode === 'normal' ? null : rng(20) + 1;
  const natural = second === null ? first : mode === 'advantage' ? Math.max(first, second) : Math.min(first, second);
  const total = natural + Number(bonus || 0);
  const difficulty = Math.max(1, Math.min(40, Math.floor(Number(dc) || 10)));
  const critical = natural === 20 ? 'success' : natural === 1 ? 'failure' : null;
  const success = critical === 'success' || (critical !== 'failure' && total >= difficulty);
  return { rolls: second === null ? [first] : [first, second], natural, bonus: Number(bonus || 0), total, dc: difficulty, success, critical, mode };
}
