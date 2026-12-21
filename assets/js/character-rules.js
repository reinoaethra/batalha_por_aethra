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
    id: 'guardiao', name: 'Guerreiro', role: 'Combatente · linha de frente', portrait: 'warrior.png', miniature: 'warrior.png',
    desc: 'Fácil de aprender. Protege a companhia, resiste aos golpes e causa dano consistente com armas.',
    feature: 'Postura de Combate', featureDesc: 'Uma vez por cena, reduz em 2 o próximo dano recebido.',
    hp: 14, ac: 14, resource: 'Vigor', resourceBase: 4, resourceAttribute: 'forca',
    saves: ['forca', 'constituicao'], skills: ['atletismo', 'intimidacao'],
    preset: { forca: 14, destreza: 10, constituicao: 12, inteligencia: 8, sabedoria: 8, carisma: 8 }
  },
  {
    id: 'paladino', name: 'Paladino', role: 'Defensor sagrado · suporte', portrait: 'paladin.png', miniature: 'paladin.png',
    desc: 'Um protetor juramentado. Combina resistência, golpes sagrados e proteção de aliados.',
    feature: 'Juramento Protetor', featureDesc: 'Uma vez por cena, concede proteção extra a si ou a um aliado.',
    hp: 13, ac: 13, resource: 'Fé', resourceBase: 5, resourceAttribute: 'carisma',
    saves: ['forca', 'carisma'], skills: ['atletismo', 'medicina', 'persuasao'],
    preset: { forca: 12, destreza: 8, constituicao: 12, inteligencia: 8, sabedoria: 10, carisma: 10 }
  },
  {
    id: 'arcanista', name: 'Arcano', role: 'Conjurador · magia', portrait: 'arcane.png', miniature: 'arcane.png',
    desc: 'Manipula energia mágica para atacar, proteger e resolver enigmas.',
    feature: 'Pulso Arcano', featureDesc: 'Recebe vantagem em um teste de Arcanismo por cena.',
    hp: 10, ac: 10, resource: 'Essência', resourceBase: 6, resourceAttribute: 'inteligencia',
    saves: ['inteligencia', 'sabedoria'], skills: ['arcanismo', 'historia', 'investigacao'],
    preset: { forca: 8, destreza: 10, constituicao: 8, inteligencia: 15, sabedoria: 11, carisma: 8 }
  },
  {
    id: 'explorador', name: 'Patrulheiro', role: 'Batedor · distância', portrait: 'ranger.png', miniature: 'ranger.png',
    desc: 'Especialista em rastrear, perceber perigos e atacar de longe. Ajuda a companhia a encontrar caminhos.',
    feature: 'Olhar Atento', featureDesc: 'Recebe vantagem em um teste de Percepção ou Sobrevivência por cena.',
    hp: 12, ac: 12, resource: 'Foco', resourceBase: 4, resourceAttribute: 'destreza',
    saves: ['destreza', 'sabedoria'], skills: ['furtividade', 'investigacao', 'percepcao', 'sobrevivencia'],
    preset: { forca: 10, destreza: 14, constituicao: 10, inteligencia: 8, sabedoria: 10, carisma: 8 }
  },
  {
    id: 'duelista', name: 'Assassino', role: 'Especialista · precisão', portrait: 'assassin.png', miniature: 'assassin.png',
    desc: 'Age com rapidez, discrição e precisão. Ideal para surpreender inimigos e superar obstáculos.',
    feature: 'Ataque Oportuno', featureDesc: 'Recebe vantagem em um teste de Destreza ligado a furtividade ou mobilidade por cena.',
    hp: 11, ac: 12, resource: 'Ímpeto', resourceBase: 4, resourceAttribute: 'destreza',
    saves: ['destreza', 'inteligencia'], skills: ['acrobacia', 'enganacao', 'furtividade', 'prestidigitacao'],
    preset: { forca: 15, destreza: 13, constituicao: 8, inteligencia: 8, sabedoria: 8, carisma: 8 }
  },
  {
    id: 'oraculo', name: 'Clérigo', role: 'Curandeiro · suporte', portrait: 'cleric.png', miniature: 'cleric.png',
    desc: 'Apoia toda a companhia. Pode curar a si mesmo e aliados e, ao desbloquear a habilidade adequada, ressuscitar um aliado caído durante o combate.',
    feature: 'Prece Restauradora', featureDesc: 'Possui acesso a curas próprias e de aliados; a Ressurreição é desbloqueada em nível avançado.',
    hp: 12, ac: 11, resource: 'Fé', resourceBase: 6, resourceAttribute: 'sabedoria',
    saves: ['sabedoria', 'carisma'], skills: ['intuicao', 'medicina', 'percepcao', 'persuasao'],
    preset: { forca: 8, destreza: 8, constituicao: 12, inteligencia: 10, sabedoria: 14, carisma: 8 }
  },
  {
    id: 'artifice', name: 'Invocador', role: 'Conjurador · criaturas', portrait: 'summoner.png', miniature: 'summoner.png',
    desc: 'Chama entidades e criaturas auxiliares para pressionar inimigos e proteger companheiros.',
    feature: 'Vínculo Invocado', featureDesc: 'Recebe vantagem em um teste de Arcanismo para reconhecer ou controlar uma invocação por cena.',
    hp: 11, ac: 11, resource: 'Essência', resourceBase: 6, resourceAttribute: 'inteligencia',
    saves: ['constituicao', 'inteligencia'], skills: ['arcanismo', 'investigacao', 'natureza'],
    preset: { forca: 8, destreza: 8, constituicao: 10, inteligencia: 14, sabedoria: 12, carisma: 8 }
  },
  {
    id: 'druida', name: 'Druida', role: 'Natureza · cura e controle', portrait: 'druid.png', miniature: 'druid.png',
    desc: 'Canaliza as forças naturais para curar, controlar o terreno e enfraquecer criaturas hostis.',
    feature: 'Senso da Natureza', featureDesc: 'Recebe vantagem em um teste de Natureza ou Sobrevivência por cena.',
    hp: 11, ac: 11, resource: 'Essência', resourceBase: 6, resourceAttribute: 'sabedoria',
    saves: ['sabedoria', 'inteligencia'], skills: ['medicina', 'natureza', 'percepcao', 'sobrevivencia'],
    preset: { forca: 8, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 14, carisma: 8 }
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
  const resourceMax = Math.max(1, characterClass.resourceBase + (['arcanista', 'oraculo', 'artifice', 'druida'].includes(classKey) ? resourceMod * 2 : resourceMod));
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
