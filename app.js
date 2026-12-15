import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
// Batalha por Aethra v1.1.0 — fichas, atributos e testes D20.
import { ATTRIBUTE_DEFS, ATTRIBUTE_KEYS, ATTRIBUTE_BUDGET, ATTRIBUTE_MIN, ATTRIBUTE_MAX, CLASS_OPTIONS, ANCESTRIES, SKILLS, PROFICIENCY_BONUS, modifier, formatModifier, validateAttributes, deriveStats, rollD20 } from './assets/js/character-rules.js';

const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app');
const modalRoot = $('#modal-root');
const toastRoot = $('#toast-root');
const connectionState = $('#connection-state');
const topAccount = $('#top-account');
const STORAGE_KEY = 'batalha-por-aethra.supabase.v1';

const state = {
  client: null,
  authSubscription: null,
  session: null,
  user: null,
  characters: [],
  campaigns: [],
  activeCampaign: null,
  members: [],
  online: [],
  channel: null,
  busy: false,
  characterDraft: null,
  rollDraft: null
};

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function formatDate(value) {
  if (!value) return 'Criada recentemente';
  try { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(value)); }
  catch { return 'Criada recentemente'; }
}
function showToast(message, type = 'normal') {
  const element = document.createElement('div');
  element.className = `toast${type === 'error' ? ' toast-error' : ''}`;
  element.textContent = message;
  toastRoot.append(element);
  window.setTimeout(() => element.remove(), 4200);
}
function setConnection(online, text) {
  connectionState.classList.toggle('online', Boolean(online));
  const label = connectionState.querySelector('span');
  if (label) label.textContent = text;
}
function getSavedConfig() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
  catch { return {}; }
}
function resolveConfig() {
  const saved = getSavedConfig();
  return {
    url: String(saved.url || SUPABASE_URL || '').trim(),
    key: String(saved.key || SUPABASE_ANON_KEY || '').trim()
  };
}
function initializeClient() {
  const config = resolveConfig();
  if (!config.url || !config.key || !/^https:\/\//i.test(config.url)) {
    state.client = null;
    setConnection(false, 'Configuração pendente');
    return false;
  }
  try {
    state.client = createClient(config.url, config.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      realtime: { params: { eventsPerSecond: 8 } }
    });
    bindAuthEvents();
    return true;
  } catch (error) {
    console.error(error);
    state.client = null;
    setConnection(false, 'Falha na configuração');
    return false;
  }
}

function bindAuthEvents() {
  if (!state.client) return;
  state.authSubscription?.unsubscribe?.();
  const { data } = state.client.auth.onAuthStateChange((event, session) => {
    state.session = session;
    state.user = session?.user || null;
    if (!session) {
      state.characters = [];
      state.campaigns = [];
      state.activeCampaign = null;
      state.members = [];
      state.online = [];
      setConnection(false, 'Desconectado');
      render();
    } else if (event !== 'INITIAL_SESSION') {
      void loadDashboard();
    }
  });
  state.authSubscription = data?.subscription || null;
}

function openModal(content, wide = false) {
  modalRoot.innerHTML = `<div class="modal-card${wide ? ' modal-wide' : ''}" role="dialog" aria-modal="true">${content}<button class="modal-close" type="button" data-action="close-modal" aria-label="Fechar">×</button></div>`;
  modalRoot.classList.add('open');
  document.body.style.overflow = 'hidden';
  const first = modalRoot.querySelector('input:not([type="hidden"]),select,button:not(.modal-close)');
  first?.focus({ preventScroll: true });
}
function closeModal() {
  modalRoot.classList.remove('open');
  modalRoot.innerHTML = '';
  document.body.style.overflow = '';
}
function authModal(mode = 'login') {
  const registering = mode === 'register';
  openModal(`
    <div class="modal-kicker">Acesso à companhia</div>
    <h2>${registering ? 'Criar uma conta' : 'Entrar em Aethra'}</h2>
    <p class="modal-description">Sua conta guarda personagens e campanhas para que você possa continuar em outros dispositivos.</p>
    <form id="auth-form" data-form="auth" data-mode="${mode}" class="form-stack">
      ${registering ? `<div class="field"><label for="display-name">NOME DE AVENTUREIRO</label><input id="display-name" name="display_name" maxlength="36" required autocomplete="nickname" placeholder="Como a companhia conhece você?"></div>` : ''}
      <div class="field"><label for="auth-email">E-MAIL</label><input id="auth-email" name="email" type="email" required autocomplete="email" placeholder="seu@email.com"></div>
      <div class="field"><label for="auth-password">SENHA</label><input id="auth-password" name="password" type="password" required minlength="8" autocomplete="${registering ? 'new-password' : 'current-password'}" placeholder="Mínimo de 8 caracteres"></div>
      <div id="auth-feedback"></div>
      <button class="button button-primary button-block" type="submit">${registering ? 'Criar minha conta' : 'Entrar na plataforma'}</button>
    </form>
    <p class="field-hint" style="margin:14px 0 0">${registering ? 'Já possui uma conta?' : 'Ainda não possui uma conta?'} <a href="#" class="dice-lab-link" data-action="${registering ? 'auth-login' : 'auth-register'}">${registering ? 'Entrar' : 'Criar conta'}</a></p>
  `);
}
function settingsModal() {
  const saved = getSavedConfig();
  openModal(`
    <div class="modal-kicker">Conexão da plataforma</div>
    <h2>Configurações do Supabase</h2>
    <p class="modal-description">A plataforma publicada no GitHub Pages precisa da URL do seu projeto Supabase e de uma chave pública <strong>publishable/anon</strong>. O arquivo <code>config.js</code> também pode ser preenchido antes da publicação.</p>
    <form id="settings-form" data-form="settings" class="form-stack">
      <div class="field"><label for="supabase-url">URL DO PROJETO</label><input id="supabase-url" name="url" type="url" required placeholder="https://seu-projeto.supabase.co" value="${esc(saved.url || SUPABASE_URL || '')}"></div>
      <div class="field"><label for="supabase-key">CHAVE PÚBLICA (PUBLISHABLE / ANON)</label><textarea id="supabase-key" name="key" required rows="3" placeholder="sb_publishable_... ou chave anon antiga">${esc(saved.key || SUPABASE_ANON_KEY || '')}</textarea></div>
      <div class="notice">Nunca informe a chave <strong>service_role</strong> nem uma chave <strong>secret</strong>. A chave pública só é segura com as políticas RLS do SQL deste pacote habilitadas.</div>
      <div id="settings-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar conexão</button></div>
    </form>
  `);
}
function createCharacterModal(characterId = null) {
  const existing = characterId ? state.characters.find(item => item.id === characterId) : null;
  const selectedClass = CLASS_OPTIONS.find(item => item.id === (existing?.class_key || 'guardiao')) || CLASS_OPTIONS[0];
  const attributes = existing?.attributes && validateAttributes(existing.attributes).valid
    ? { ...existing.attributes }
    : { ...selectedClass.preset };
  state.characterDraft = {
    id: existing?.id || null,
    class_key: selectedClass.id,
    attributes
  };
  openModal(`
    <div class="modal-kicker">Registro de aventureiro · ${existing ? 'Editar ficha' : 'Nova ficha'}</div>
    <h2>${existing ? 'Reescrever sua lenda' : 'Criar personagem'}</h2>
    <p class="modal-description">Defina a identidade do aventureiro, escolha uma classe e distribua 12 pontos entre os seis atributos. A ficha calcula automaticamente seus recursos iniciais.</p>
    <form id="character-form" data-form="character" class="form-stack character-builder">
      <input type="hidden" name="character_id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="class_key" id="character-class-key" value="${esc(selectedClass.id)}">
      <div class="form-row">
        <div class="field"><label for="character-name">NOME DO PERSONAGEM</label><input id="character-name" name="name" required maxlength="32" value="${esc(existing?.name || '')}" placeholder="Nome do aventureiro"></div>
        <div class="field"><label for="character-ancestry">ANCESTRALIDADE</label><select id="character-ancestry" name="ancestry_key">${ANCESTRIES.map(item => `<option value="${item.id}" ${item.id === (existing?.ancestry_key || 'humano') ? 'selected' : ''}>${item.name}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>ESCOLHA SUA CLASSE</label><div class="class-choice class-choice-six" id="character-class-options">${CLASS_OPTIONS.map(item => `<button type="button" class="class-option ${item.id === selectedClass.id ? 'selected' : ''}" data-character-class="${item.id}" aria-pressed="${item.id === selectedClass.id}"><img src="./assets/portraits/${item.portrait}" alt=""><span><strong>${item.name}</strong><small>${item.role}</small></span></button>`).join('')}</div></div>
      <div class="class-feature-preview" id="class-feature-preview"></div>
      <div class="builder-section-heading"><div><strong>Distribuição de atributos</strong><small>Base 8 · limite 15 · orçamento total 60</small></div><span class="points-counter" id="attribute-points-counter">12 pontos livres</span></div>
      <div class="attribute-builder-grid" id="attribute-builder-grid"></div>
      <div class="attribute-budget-track"><span id="attribute-budget-fill"></span></div>
      <div class="derived-preview-grid" id="derived-preview-grid"></div>
      <div class="form-row">
        <div class="field"><label for="character-origin">ORIGEM / HISTÓRIA</label><textarea id="character-origin" name="origin" maxlength="500" placeholder="De onde veio? Qual promessa, perda ou objetivo o trouxe a Aethra?">${esc(existing?.origin || '')}</textarea></div>
        <div class="field"><label for="character-background">OFÍCIO OU PASSADO</label><textarea id="character-background" name="background" maxlength="180" placeholder="Ex.: aprendiz de ferreiro, guardião de uma aldeia…">${esc(existing?.background || '')}</textarea></div>
      </div>
      <div class="notice">As ancestralidades são escolhas narrativas nesta versão. Suas características mecânicas serão adicionadas junto do sistema de exploração. A distribuição de atributos já é validada novamente pelo Supabase ao salvar.</div>
      <div id="character-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" id="save-character-button" type="submit">${existing ? 'Salvar alterações' : 'Criar personagem'}</button></div>
    </form>
  `, true);
  updateCharacterBuilder();
}

function updateCharacterBuilder() {
  const draft = state.characterDraft;
  if (!draft || !modalRoot.classList.contains('open')) return;
  const characterClass = CLASS_OPTIONS.find(item => item.id === draft.class_key) || CLASS_OPTIONS[0];
  const total = ATTRIBUTE_KEYS.reduce((sum, key) => sum + Number(draft.attributes[key] || ATTRIBUTE_MIN), 0);
  const remaining = ATTRIBUTE_BUDGET - total;
  const hiddenClass = $('#character-class-key', modalRoot);
  if (hiddenClass) hiddenClass.value = draft.class_key;
  modalRoot.querySelectorAll('[data-character-class]').forEach(button => {
    const selected = button.dataset.characterClass === draft.class_key;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  const feature = $('#class-feature-preview', modalRoot);
  if (feature) feature.innerHTML = `<div><span class="eyebrow">${esc(characterClass.role)}</span><strong>${esc(characterClass.feature)}</strong><p>${esc(characterClass.desc)}</p><small>${esc(characterClass.featureDesc)}</small></div><span class="class-resource-chip">${esc(characterClass.resource)}</span>`;
  const grid = $('#attribute-builder-grid', modalRoot);
  if (grid) grid.innerHTML = ATTRIBUTE_DEFS.map(def => {
    const score = Number(draft.attributes[def.key]);
    const mod = modifier(score);
    return `<div class="attribute-control"><div class="attribute-control-heading"><strong>${def.short}</strong><span>${def.label}</span></div><div class="attribute-control-stepper"><button type="button" data-attribute-change="-1" data-attribute="${def.key}" aria-label="Diminuir ${def.label}" ${score <= ATTRIBUTE_MIN ? 'disabled' : ''}>−</button><strong>${score}</strong><button type="button" data-attribute-change="1" data-attribute="${def.key}" aria-label="Aumentar ${def.label}" ${score >= ATTRIBUTE_MAX || remaining <= 0 ? 'disabled' : ''}>＋</button></div><small>${formatModifier(mod)} · ${esc(def.description)}</small></div>`;
  }).join('');
  const counter = $('#attribute-points-counter', modalRoot);
  if (counter) {
    counter.textContent = remaining === 0 ? 'Distribuição completa' : `${remaining} ponto(s) ${remaining > 0 ? 'disponíveis' : 'acima do limite'}`;
    counter.classList.toggle('complete', remaining === 0);
    counter.classList.toggle('invalid', remaining < 0);
  }
  const fill = $('#attribute-budget-fill', modalRoot);
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, ((total - ATTRIBUTE_MIN * 6) / (ATTRIBUTE_BUDGET - ATTRIBUTE_MIN * 6)) * 100))}%`;
  const preview = $('#derived-preview-grid', modalRoot);
  if (preview) {
    const valid = validateAttributes(draft.attributes).valid;
    if (!valid) preview.innerHTML = '<div class="derived-preview-placeholder">Distribua todos os 12 pontos para visualizar os recursos iniciais.</div>';
    else {
      const stats = deriveStats(draft.class_key, draft.attributes);
      preview.innerHTML = `<div><small>VIDA INICIAL</small><strong>${stats.hp_max}</strong></div><div><small>DEFESA</small><strong>${stats.armor_class}</strong></div><div><small>INICIATIVA</small><strong>${formatModifier(stats.initiative)}</strong></div><div><small>${esc(stats.resource_name.toUpperCase())}</small><strong>${stats.resource_max}</strong></div>`;
    }
  }
  const saveButton = $('#save-character-button', modalRoot);
  if (saveButton) saveButton.disabled = !validateAttributes(draft.attributes).valid;
}

function characterSheetModal(characterId) {
  const character = state.characters.find(item => item.id === characterId);
  if (!character) return showToast('Personagem não encontrado.', 'error');
  const characterClass = CLASS_OPTIONS.find(item => item.id === character.class_key) || CLASS_OPTIONS[0];
  const attrs = validateAttributes(character.attributes).valid ? character.attributes : characterClass.preset;
  const stats = deriveStats(character.class_key, attrs);
  const ancestry = ANCESTRIES.find(item => item.id === character.ancestry_key)?.name || 'Humano';
  const saves = characterClass.saves.map(key => ATTRIBUTE_DEFS.find(def => def.key === key)?.short || key).join(' · ');
  openModal(`
    <div class="modal-kicker">Ficha de aventureiro · Nível ${Number(character.level || 1)}</div>
    <div class="sheet-identity"><img src="${portraitFor(character.class_key)}" alt="Retrato de ${esc(character.name)}"><div><h2>${esc(character.name)}</h2><p>${esc(characterClass.name)} · ${esc(ancestry)}</p><small>${esc(character.origin || 'Uma nova história começa em Aethra.')}</small></div></div>
    <div class="sheet-resource-grid"><div><small>VIDA</small><strong>${stats.hp_current}/${stats.hp_max}</strong></div><div><small>DEFESA</small><strong>${stats.armor_class}</strong></div><div><small>${esc(stats.resource_name.toUpperCase())}</small><strong>${stats.resource_current}/${stats.resource_max}</strong></div><div><small>INICIATIVA</small><strong>${formatModifier(stats.initiative)}</strong></div></div>
    <div class="builder-section-heading"><div><strong>Atributos</strong><small>Bônus aplicados aos testes D20</small></div><span class="tag">Proficiência +${PROFICIENCY_BONUS}</span></div>
    <div class="sheet-attribute-grid">${ATTRIBUTE_DEFS.map(def => `<button class="sheet-attribute" type="button" data-action="roll-check" data-id="${character.id}" data-attribute="${def.key}"><small>${def.short}</small><strong>${attrs[def.key]}</strong><span>${formatModifier(modifier(attrs[def.key]))}</span></button>`).join('')}</div>
    <div class="sheet-details"><div><small>TESTES DE RESISTÊNCIA</small><strong>${esc(saves)}</strong></div><div><small>HABILIDADES DA CLASSE</small><strong>${characterClass.skills.map(key => SKILLS.find(skill => skill.id === key)?.name || key).join(', ')}</strong></div><div><small>TRAÇO DE CLASSE</small><strong>${esc(characterClass.feature)} — ${esc(characterClass.featureDesc)}</strong></div><div><small>PASSADO</small><strong>${esc(character.background || 'Ainda não registrado.')}</strong></div></div>
    <section class="sheet-history"><div class="builder-section-heading"><div><strong>Histórico recente</strong><small>Últimas rolagens desta ficha</small></div></div><div id="character-roll-history" class="roll-history-list"><span>Carregando histórico…</span></div></section>
    <div class="notice">Toque em um atributo para realizar um teste D20. Os resultados desta versão ficam registrados no histórico pessoal da ficha. Os testes compartilhados dentro da campanha serão integrados ao Mestre Virtual nas próximas etapas.</div>
    <div class="modal-actions"><button class="button button-outline" type="button" data-action="edit-character" data-id="${character.id}">Editar ficha</button><button class="button button-primary" type="button" data-action="roll-check" data-id="${character.id}" data-attribute="forca">Rolar D20</button></div>
  `, true);
  void loadCharacterRollHistory(characterId);
}

async function loadCharacterRollHistory(characterId) {
  const host = $('#character-roll-history', modalRoot);
  if (!host || !state.client) return;
  const result = await state.client.from('character_rolls').select('natural_result,bonus,total,dc,success,critical,mode,context,created_at,skill_key').eq('character_id', characterId).order('created_at', { ascending: false }).limit(8);
  if (!host.isConnected) return;
  if (result.error) { host.innerHTML = '<span>Histórico indisponível. Confira a migração SQL v1.1.</span>'; return; }
  if (!result.data?.length) { host.innerHTML = '<span>Nenhuma rolagem registrada ainda.</span>'; return; }
  host.innerHTML = result.data.map(item => {
    const status = item.critical === 'success' ? 'Crítico' : item.critical === 'failure' ? 'Falha crítica' : item.success ? 'Sucesso' : 'Falha';
    const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(item.created_at));
    return `<div class="roll-history-row"><div><strong>${esc(item.context || 'Teste D20')}</strong><small>${date} · D20 ${item.natural_result} ${formatModifier(item.bonus)} · CD ${item.dc}</small></div><span class="roll-history-total ${item.success ? 'good' : 'bad'}">${item.total}<small>${status}</small></span></div>`;
  }).join('');
}

function rollCheckModal(characterId, attributeKey = 'forca') {
  const character = state.characters.find(item => item.id === characterId);
  if (!character) return showToast('Personagem não encontrado.', 'error');
  const characterClass = CLASS_OPTIONS.find(item => item.id === character.class_key) || CLASS_OPTIONS[0];
  const attrs = validateAttributes(character.attributes).valid ? character.attributes : characterClass.preset;
  state.rollDraft = { characterId, attributeKey, attributes: attrs, classKey: character.class_key };
  const theme = localStorage.getItem('bpa.dice.theme.v1') || 'ixalan';
  openModal(`
    <div class="modal-kicker">Rolagem de dados · Teste de atributo</div>
    <h2>Realizar teste D20</h2>
    <p class="modal-description">A rolagem usa o modificador do atributo e, quando aplicável, a proficiência da classe. Um 20 natural é sucesso crítico; um 1 natural é falha crítica.</p>
    <form data-form="roll-check" class="form-stack">
      <input type="hidden" name="character_id" value="${character.id}">
      <div class="form-row"><div class="field"><label for="roll-attribute">ATRIBUTO</label><select id="roll-attribute" name="attribute">${ATTRIBUTE_DEFS.map(def => `<option value="${def.key}" ${def.key === attributeKey ? 'selected' : ''}>${def.label} (${formatModifier(modifier(attrs[def.key]))})</option>`).join('')}</select></div><div class="field"><label for="roll-skill">HABILIDADE (OPCIONAL)</label><select id="roll-skill" name="skill"><option value="">Somente atributo</option>${SKILLS.filter(skill => skill.attribute === attributeKey).map(skill => `<option value="${skill.id}">${skill.name}${characterClass.skills.includes(skill.id) ? ' · Proficiente' : ''}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="field"><label for="roll-dc">DIFICULDADE (CD)</label><input id="roll-dc" name="dc" type="number" min="1" max="40" value="12" required></div><div class="field"><label for="roll-mode">CONDIÇÃO</label><select id="roll-mode" name="mode"><option value="normal">Normal · 1 D20</option><option value="advantage">Vantagem · 2 D20, maior</option><option value="disadvantage">Desvantagem · 2 D20, menor</option></select></div></div>
      <div class="field"><label for="roll-context">MOTIVO DO TESTE</label><input id="roll-context" name="context" maxlength="120" placeholder="Ex.: Investigar o símbolo na porta"></div>
      <div class="field"><label for="roll-theme">APARÊNCIA DOS DADOS</label><select id="roll-theme" name="theme">${[['ixalan','Ixalan bronze'],['aethra','Ouro de Aethra'],['obsidian','Obsidiana'],['glacial','Prata glacial'],['runes','Runas de Aethra'],['elvish','Numerais Élficos']].map(([id,label]) => `<option value="${id}" ${id === theme ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
      <div id="roll-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Rolar os dados</button></div>
    </form>
  `);
}

function className(key) { return CLASS_OPTIONS.find(item => item.id === key)?.name || 'Aventureiro'; }
function portraitFor(key) { return `./assets/portraits/${CLASS_OPTIONS.find(item => item.id === key)?.portrait || 'hero-navigator.webp'}`; }
function getDisplayName() {
  return state.user?.user_metadata?.display_name || state.user?.email?.split('@')[0] || 'Aventureiro';
}

function createCampaignModal() {
  if (!state.characters.length) {
    showToast('Crie um personagem antes de iniciar uma campanha.');
    createCharacterModal();
    return;
  }
  openModal(`
    <div class="modal-kicker">Formar uma companhia</div>
    <h2>Criar campanha</h2>
    <p class="modal-description">Você será o anfitrião e a autoridade da sessão. Os outros aventureiros poderão entrar usando o código de convite.</p>
    <form id="campaign-form" data-form="create-campaign" class="form-stack">
      <div class="field"><label for="campaign-title">NOME DA CAMPANHA</label><input id="campaign-title" name="title" maxlength="48" required placeholder="Ex.: Ecos da Coroa Partida"></div>
      <div class="field"><label for="host-character">SEU PERSONAGEM</label><select id="host-character" name="character_id" required>${state.characters.map(c => `<option value="${c.id}">${esc(c.name)} · ${esc(className(c.class_key))} · Nv. ${c.level}</option>`).join('')}</select></div>
      <div class="notice">A campanha será salva na nuvem. O computador do anfitrião será a autoridade da sessão; nesta primeira versão, a sincronização da sala usa Supabase Realtime.</div>
      <div id="campaign-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Criar campanha</button></div>
    </form>
  `);
}
function joinCampaignModal() {
  if (!state.characters.length) {
    showToast('Crie um personagem antes de entrar em uma campanha.');
    createCharacterModal();
    return;
  }
  openModal(`
    <div class="modal-kicker">Reunir-se à companhia</div>
    <h2>Entrar em uma campanha</h2>
    <p class="modal-description">Digite o código compartilhado pelo anfitrião e escolha qual personagem participará da aventura.</p>
    <form id="join-form" data-form="join-campaign" class="form-stack">
      <div class="field"><label for="invite-code">CÓDIGO DE CONVITE</label><input id="invite-code" name="code" required maxlength="20" placeholder="BPA-XXXXXXXX" autocapitalize="characters"></div>
      <div class="field"><label for="join-character">SEU PERSONAGEM</label><select id="join-character" name="character_id" required>${state.characters.map(c => `<option value="${c.id}">${esc(c.name)} · ${esc(className(c.class_key))} · Nv. ${c.level}</option>`).join('')}</select></div>
      <div id="join-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Entrar na companhia</button></div>
    </form>
  `);
}
function renderLanding() {
  topAccount.textContent = 'Entrar';
  topAccount.dataset.action = 'auth-login';
  app.innerHTML = `
    <section class="hero">
      <div class="hero-ornament" aria-hidden="true"><span>✦</span></div>
      <div class="hero-copy">
        <div class="eyebrow">RPG cooperativo · Mestre Virtual</div>
        <h1>A lenda de Aethra<br><em>começa com vocês.</em></h1>
        <p class="hero-description">Reúna sua companhia, tome decisões em conjunto e atravesse um mundo de fantasia no qual a própria plataforma conduz a aventura. Nenhum mestre humano é necessário.</p>
        <div class="hero-actions"><button class="button button-primary" data-action="auth-register">Criar minha conta</button><button class="button button-outline" data-action="auth-login">Já tenho uma conta</button></div>
        <p class="hero-footnote">✦ Personagens e campanhas salvos entre dispositivos · Salas cooperativas · Publicação pelo GitHub Pages</p>
      </div>
    </section>
    <section class="feature-grid" aria-label="Recursos da plataforma">
      <article class="feature-card"><div class="feature-icon">♜</div><h3>Uma companhia, muitas escolhas</h3><p>Os jogadores participam das decisões e ajudam a determinar o rumo da narrativa por votação.</p></article>
      <article class="feature-card"><div class="feature-icon">✧</div><h3>Mestre Virtual</h3><p>A plataforma apresenta cenas, NPCs, desafios e acontecimentos conforme o estado da campanha.</p></article>
      <article class="feature-card"><div class="feature-icon">⚔</div><h3>Combates táticos</h3><p>Encontros com turnos, dados, miniaturas e comportamentos próprios para cada criatura.</p></article>
    </section>
    <div class="section-heading"><div><h2>O primeiro passo da jornada</h2><p>Crie sua conta para registrar personagens e campanhas.</p></div><span class="tag">Versão 1.1 · Personagens e dados</span></div>
    <div class="notice">Agora você pode montar fichas completas, distribuir atributos, consultar recursos derivados e realizar testes D20 com dados tridimensionais. O Mestre Virtual narrativo, votações e combates serão adicionados nas etapas seguintes.</div>
  `;
}
function renderDashboard() {
  topAccount.textContent = 'Sair';
  topAccount.dataset.action = 'sign-out';
  const campaigns = state.campaigns.map(item => item.campaign).filter(Boolean);
  const uniqueCampaigns = [...new Map(campaigns.map(c => [c.id, c])).values()];
  app.innerHTML = `
    <div class="dashboard-head">
      <div><div class="eyebrow">Salão da companhia</div><h1>Bem-vindo, ${esc(getDisplayName())}.</h1><p>Prepare seus aventureiros ou reúna-se a uma campanha existente.</p></div>
      <div class="dashboard-actions"><button class="button button-primary" data-action="create-campaign">＋ Criar campanha</button><button class="button button-outline" data-action="join-campaign">Entrar com código</button></div>
    </div>
    <div class="stats-row">
      <div class="stat-card"><small>Personagens</small><strong>${state.characters.length}</strong></div>
      <div class="stat-card"><small>Campanhas</small><strong>${uniqueCampaigns.length}</strong></div>
      <div class="stat-card"><small>Conexão</small><strong style="font-size:14px">${state.client ? 'Pronta' : 'Pendente'}</strong></div>
    </div>
    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-title"><div><h2>Minhas campanhas</h2><small>Salas e jornadas</small></div><span class="tag">${uniqueCampaigns.length} registrada(s)</span></div>
        ${uniqueCampaigns.length ? `<div class="card-list">${uniqueCampaigns.map(c => {
          const membership = state.campaigns.find(x => x.campaign_id === c.id);
          return `<article class="list-card"><div class="feature-icon">⚑</div><div class="list-card-main"><strong>${esc(c.title)}</strong><span>${membership?.role === 'host' ? 'Anfitrião' : 'Jogador'} · ${esc(c.code)} · ${formatDate(c.created_at)}</span></div><span class="tag ${c.status === 'active' ? 'tag-green' : 'tag-muted'}">${c.status === 'active' ? 'Ativa' : 'Sala aberta'}</span><div class="list-card-actions"><button class="button button-outline button-small" data-action="open-campaign" data-id="${c.id}">Abrir sala</button></div></article>`;
        }).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">⚑</div><h3>Nenhuma campanha ainda</h3><p>Crie uma sala e convide seus amigos ou entre usando um código de convite.</p><button class="button button-primary button-small" data-action="create-campaign">Criar primeira campanha</button></div>`}
      </section>
      <section class="panel">
        <div class="panel-title"><div><h2>Seus aventureiros</h2><small>Fichas pessoais</small></div><button class="button button-outline button-small" data-action="create-character">＋ Novo</button></div>
        ${state.characters.length ? `<div class="card-list">${state.characters.map(c => `<article class="list-card character-list-card"><img src="${portraitFor(c.class_key)}" alt="Retrato de ${esc(c.name)}"><div class="list-card-main"><strong>${esc(c.name)}</strong><span>${esc(className(c.class_key))} · Nível ${c.level}</span></div><span class="tag">Nv. ${c.level}</span><div class="list-card-actions"><button class="button button-outline button-small" data-action="character-sheet" data-id="${c.id}">Ficha</button><button class="button button-quiet button-small" data-action="edit-character" data-id="${c.id}">Editar</button></div></article>`).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">♙</div><h3>Sua história começa aqui</h3><p>Crie o primeiro personagem para poder iniciar ou entrar em uma campanha.</p><button class="button button-primary button-small" data-action="create-character">Criar personagem</button></div>`}
      </section>
    </div>
    <div class="section-heading"><div><h2>Uma plataforma em construção</h2><p>Os próximos módulos serão conectados à mesma estrutura de campanha.</p></div></div>
    <section class="feature-grid">
      <article class="feature-card"><div class="feature-icon">⌖</div><h3>Exploração</h3><p>Locais, investigações, diálogos e objetos interativos.</p></article>
      <article class="feature-card"><div class="feature-icon">⚔</div><h3>Tabuleiro tático</h3><p>Janela de combate ampla, ocupando quase toda a tela útil, quando a batalha começar.</p></article>
      <article class="feature-card"><div class="feature-icon">⚒</div><h3>Comércio e forja</h3><p>Mercadores, equipamentos, melhorias e economia dos aventureiros.</p></article>
    </section>
    <p style="margin-top:20px"><a class="dice-lab-link" href="./dados.html">Abrir laboratório de dados 3D</a></p>
  `;
}

function renderLobby() {
  const campaign = state.activeCampaign;
  const isHost = campaign.created_by === state.user.id;
  const code = campaign.code;
  const memberRows = state.members.map(m => {
    const summary = m.character_summary || {};
    const portrait = summary.portrait || './assets/portraits/hero-navigator.webp';
    return `<div class="member-row"><img src="${esc(portrait)}" alt=""><div><strong>${esc(summary.name || 'Aventureiro')}</strong><small>${esc(className(summary.class_key))} · Nível ${Number(summary.level || 1)}</small></div><span class="tag ${m.role === 'host' ? 'tag-green' : ''}">${m.role === 'host' ? 'Anfitrião' : 'Jogador'}</span></div>`;
  }).join('');
  const onlineCount = state.online.length;
  app.innerHTML = `
    <div class="dashboard-head"><div><a href="#" class="dice-lab-link" data-action="back-dashboard">← Voltar ao salão</a><div class="eyebrow" style="margin-top:13px">Sala da companhia</div><h1>${esc(campaign.title)}</h1><p>Campanha criada em ${formatDate(campaign.created_at)}.</p></div><div class="dashboard-actions"><button class="button button-outline" data-action="copy-code">Copiar convite</button>${isHost ? `<button class="button button-danger" data-action="delete-campaign">Excluir campanha</button>` : `<button class="button button-quiet" data-action="leave-campaign">Sair da campanha</button>`}</div></div>
    <section class="lobby-banner"><div class="eyebrow">Código de reunião</div><h1>${isHost ? 'Sua companhia está reunida.' : 'Você chegou à companhia.'}</h1><p>${isHost ? 'Compartilhe o código para que seus amigos entrem nesta sala.' : 'Aguarde o anfitrião preparar o início da aventura.'}</p><div class="lobby-meta"><span class="tag ${campaign.status === 'active' ? 'tag-green' : ''}">${campaign.status === 'active' ? 'Sessão aberta' : 'Aguardando início'}</span><span class="tag">${state.members.length}/6 aventureiros</span><span class="tag">${onlineCount} conectado(s) agora</span></div><div class="copy-row" style="margin-top:19px"><div class="code-display">${esc(code)}</div><button class="button button-primary" data-action="copy-code">Copiar código</button></div></section>
    <div class="lobby-columns">
      <section class="panel"><div class="panel-title"><div><h2>Integrantes da companhia</h2><small>Personagens registrados nesta campanha</small></div><span class="tag">${state.members.length} / 6</span></div>${memberRows || '<div class="empty-state">Nenhum integrante registrado.</div>'}</section>
      <section class="panel"><div class="panel-title"><div><h2>Estado da campanha</h2><small>Controle do anfitrião</small></div></div>
        <div class="notice">${campaign.status === 'active' ? 'A sala foi marcada como ativa. O próximo módulo adicionará a narrativa automática do Mestre Virtual.' : 'A sala está pronta para receber os jogadores. A abertura da sessão ficará sob controle do anfitrião.'}</div>
        ${isHost && campaign.status !== 'active' ? `<button class="button button-primary button-block" style="margin-top:15px" data-action="start-session">Abrir sessão da campanha</button>` : ''}
        ${isHost && campaign.status === 'active' ? `<button class="button button-outline button-block" style="margin-top:15px" data-action="pause-session">Pausar sessão</button>` : ''}
        <div style="margin-top:17px"><small style="color:#93866e;line-height:1.7">Anfitrião: ${esc(getDisplayName())}<br>Autoridade da sala: navegador do anfitrião<br>Sincronização desta versão: Supabase Realtime</small></div>
      </section>
    </div>
  `;
}

function render() {
  if (state.session && state.user) {
    topAccount.textContent = 'Sair';
    topAccount.dataset.action = 'sign-out';
    if (state.activeCampaign) renderLobby(); else renderDashboard();
  } else renderLanding();
}

async function loadDashboard() {
  if (!state.client || !state.user) return;
  setConnection(true, 'Conectado');
  const [charactersResult, membershipsResult] = await Promise.all([
    state.client.from('characters').select('*').order('created_at', { ascending: false }),
    state.client.from('campaign_members').select('campaign_id, role, campaign:campaigns(id,title,code,status,created_by,game_state,revision,created_at)').order('joined_at', { ascending: false })
  ]);
  if (charactersResult.error) console.error('Falha ao carregar personagens:', charactersResult.error);
  if (membershipsResult.error) console.error('Falha ao carregar campanhas:', membershipsResult.error);
  state.characters = charactersResult.data || [];
  state.campaigns = membershipsResult.data || [];
  render();
}

async function fetchCampaignData(campaignId) {
  const [campaignResult, membersResult] = await Promise.all([
    state.client.from('campaigns').select('*').eq('id', campaignId).single(),
    state.client.from('campaign_members').select('*').eq('campaign_id', campaignId).order('joined_at', { ascending: true })
  ]);
  if (campaignResult.error) throw campaignResult.error;
  if (membersResult.error) throw membersResult.error;
  state.activeCampaign = campaignResult.data;
  state.members = membersResult.data || [];
  render();
}
async function subscribeCampaign(campaignId) {
  if (state.channel) await state.client.removeChannel(state.channel);
  state.online = [];
  state.channel = state.client.channel(`bpa-campaign-${campaignId}`, { config: { private: true, presence: { key: state.user.id } } })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'campaigns', filter: `id=eq.${campaignId}` }, async () => {
      try { await fetchCampaignData(campaignId); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'campaign_members', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await fetchCampaignData(campaignId); } catch (error) { console.error(error); }
    })
    .on('presence', { event: 'sync' }, () => {
      const presence = state.channel?.presenceState() || {};
      state.online = Object.values(presence).flat();
      if (state.activeCampaign?.id === campaignId) {
        void fetchCampaignData(campaignId).catch(error => console.error(error));
      } else render();
    })
    .subscribe(async status => {
      if (status === 'SUBSCRIBED') {
        setConnection(true, 'Sala sincronizada');
        await state.channel.track({ user_id: state.user.id, display_name: getDisplayName(), online_at: new Date().toISOString() });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setConnection(false, 'Reconectando');
      }
    });
}
async function openCampaign(campaignId) {
  if (!state.client) return settingsModal();
  try {
    await fetchCampaignData(campaignId);
    await subscribeCampaign(campaignId);
    await fetchCampaignData(campaignId);
  } catch (error) {
    console.error(error);
    state.activeCampaign = null;
    showToast(error.message || 'Não foi possível abrir esta campanha.', 'error');
    await loadDashboard();
  }
}
async function leaveActiveView() {
  if (state.channel) await state.client.removeChannel(state.channel);
  state.channel = null;
  state.activeCampaign = null;
  state.members = [];
  state.online = [];
  await loadDashboard();
}

async function submitAuth(form) {
  if (!state.client) {
    closeModal(); settingsModal();
    showToast('Configure primeiro a conexão com o Supabase.');
    return;
  }
  const data = new FormData(form);
  const mode = form.dataset.mode;
  const email = String(data.get('email') || '').trim();
  const password = String(data.get('password') || '');
  const feedback = $('#auth-feedback', form);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Conectando…';
  try {
    let result;
    if (mode === 'register') {
      const displayName = String(data.get('display_name') || '').trim();
      result = await state.client.auth.signUp({ email, password, options: { data: { display_name: displayName } } });
      if (result.error) throw result.error;
      if (!result.data.session) {
        feedback.innerHTML = '<div class="notice">Conta criada. Confira seu e-mail para confirmar o cadastro e depois entre na plataforma.</div>';
        button.disabled = false; button.textContent = 'Criar minha conta';
        return;
      }
    } else {
      result = await state.client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
    }
    state.session = result.data.session;
    state.user = result.data.user;
    closeModal();
    await loadDashboard();
    showToast(mode === 'register' ? 'Conta criada. Bem-vindo a Aethra!' : 'Acesso realizado. Boa jornada!');
  } catch (error) {
    feedback.innerHTML = `<div class="notice error">${esc(error.message || 'Não foi possível autenticar.')}</div>`;
    button.disabled = false; button.textContent = mode === 'register' ? 'Criar minha conta' : 'Entrar na plataforma';
  }
}

async function submitCharacter(form) {
  const data = new FormData(form);
  const draft = state.characterDraft;
  const attributes = { ...draft?.attributes };
  const validation = validateAttributes(attributes);
  if (!validation.valid) {
    $('#character-feedback', form).innerHTML = `<div class="notice error">${esc(validation.reason)}</div>`;
    return;
  }
  const classKey = String(data.get('class_key') || draft?.class_key || 'guardiao');
  if (!CLASS_OPTIONS.some(item => item.id === classKey)) throw new Error('Classe inválida.');
  const ancestryKey = String(data.get('ancestry_key') || 'humano');
  if (!ANCESTRIES.some(item => item.id === ancestryKey)) throw new Error('Ancestralidade inválida.');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Salvando ficha…';
  const result = await state.client.rpc('save_character_v11', {
    p_character_id: String(data.get('character_id') || '') || null,
    p_name: String(data.get('name') || '').trim(),
    p_class_key: classKey,
    p_ancestry_key: ancestryKey,
    p_origin: String(data.get('origin') || '').trim(),
    p_background: String(data.get('background') || '').trim(),
    p_attributes: attributes
  });
  if (result.error) {
    $('#character-feedback', form).innerHTML = `<div class="notice error">${esc(result.error.message || 'Não foi possível salvar a ficha. Confira se a migração SQL v1.1 foi executada.')}</div>`;
    button.disabled = false; button.textContent = draft?.id ? 'Salvar alterações' : 'Criar personagem';
    return;
  }
  const saved = result.data;
  if (!saved?.id) throw new Error('O Supabase não retornou a ficha salva.');
  const index = state.characters.findIndex(item => item.id === saved.id);
  if (index >= 0) state.characters[index] = saved; else state.characters.unshift(saved);
  state.characters.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  state.characterDraft = null;
  closeModal(); render(); showToast('Ficha salva. Atributos e recursos iniciais foram calculados.');
}

async function submitRollCheck(form) {
  const draft = state.rollDraft;
  if (!draft) throw new Error('A ficha da rolagem não está disponível.');
  const data = new FormData(form);
  const attributeKey = String(data.get('attribute') || draft.attributeKey);
  const skillKey = String(data.get('skill') || '');
  const skill = SKILLS.find(item => item.id === skillKey);
  if (skill && skill.attribute !== attributeKey) {
    $('#roll-feedback', form).innerHTML = '<div class="notice error">A habilidade selecionada não utiliza o atributo escolhido.</div>';
    return;
  }
  const characterClass = CLASS_OPTIONS.find(item => item.id === draft.classKey) || CLASS_OPTIONS[0];
  const attributeBonus = modifier(draft.attributes[attributeKey]);
  const proficient = Boolean(skill && characterClass.skills.includes(skill.id));
  const bonus = attributeBonus + (proficient ? PROFICIENCY_BONUS : 0);
  const dc = Number(data.get('dc'));
  if (!Number.isInteger(dc) || dc < 1 || dc > 40) {
    $('#roll-feedback', form).innerHTML = '<div class="notice error">A CD deve ficar entre 1 e 40.</div>';
    return;
  }
  const mode = String(data.get('mode') || 'normal');
  const result = rollD20({ bonus, dc, mode });
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Registrando resultado…';
  const context = String(data.get('context') || '').trim().slice(0, 120);
  const log = {
    character_id: draft.characterId,
    attribute_key: attributeKey,
    skill_key: skillKey || null,
    rolls: result.rolls,
    natural_result: result.natural,
    bonus: result.bonus,
    total: result.total,
    dc: result.dc,
    success: result.success,
    critical: result.critical,
    mode: result.mode,
    context
  };
  const saved = await state.client.from('character_rolls').insert(log).select('id,created_at').single();
  if (saved.error) showToast('Rolagem calculada, mas o histórico não foi salvo. Verifique a migração SQL v1.1.', 'error');
  else showToast('Resultado registrado no histórico da ficha.');
  localStorage.setItem('bpa.dice.theme.v1', String(data.get('theme') || 'ixalan'));
  closeModal();
  const attrName = ATTRIBUTE_DEFS.find(item => item.key === attributeKey)?.label || attributeKey;
  const skillName = skill?.name || 'Teste de atributo';
  const naturalLabel = result.critical === 'success' ? 'SUCESSO CRÍTICO' : result.critical === 'failure' ? 'FALHA CRÍTICA' : result.success ? 'SUCESSO' : 'FALHA';
  const rollsLabel = result.rolls.join(' · ');
  const resultHtml = `<div class="v426-universal-final"><span>${naturalLabel}</span><strong>${result.total}</strong><small>D20 ${rollsLabel} · Bônus ${formatModifier(result.bonus)} · CD ${result.dc}${proficient ? ' · Proficiência aplicada' : ''}</small></div>`;
  const overlay = document.createElement('div');
  overlay.className = 'dice-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Resultado de teste: ${naturalLabel}`);
  document.body.append(overlay);
  try {
    const diceModule = await import('./assets/js/aethra-dice-3d.js?v=1.1.0');
    await diceModule.play(overlay, {
      dice: result.rolls.map(value => ({ sides: 20, value })),
      theme: String(data.get('theme') || 'ixalan'),
      title: esc(context || `Teste de ${skillName}`),
      kicker: `${attrName.toUpperCase()} · ${skillName.toUpperCase()}`,
      seed: result.rolls.reduce((seed, value, index) => (seed + value * (index + 17) * 997) >>> 0, Date.now() >>> 0),
      resultHtml
    });
  } catch (error) {
    console.error('Animação 3D indisponível:', error);
    overlay.innerHTML = `<div class="dice-result-fallback"><span>${naturalLabel}</span><strong>${result.total}</strong><p>D20 ${rollsLabel} + ${formatModifier(result.bonus)} contra CD ${result.dc}.</p><button class="button button-primary" data-action="dismiss-roll">Continuar</button></div>`;
    overlay.querySelector('[data-action="dismiss-roll"]')?.addEventListener('click', () => overlay.remove());
  }
  state.rollDraft = null;
}

async function submitCreateCampaign(form) {
  const data = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Criando sala…';
  const result = await state.client.rpc('create_campaign', {
    p_title: String(data.get('title') || '').trim(),
    p_character_id: String(data.get('character_id'))
  });
  if (result.error) {
    $('#campaign-feedback', form).innerHTML = `<div class="notice error">${esc(result.error.message)}</div>`;
    button.disabled = false; button.textContent = 'Criar campanha';
    return;
  }
  const created = Array.isArray(result.data) ? result.data[0] : result.data;
  closeModal();
  await loadDashboard();
  await openCampaign(created.campaign_id);
  showToast(`Campanha criada. Código: ${created.invite_code}`);
}

async function submitJoinCampaign(form) {
  const data = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Entrando…';
  const result = await state.client.rpc('join_campaign', {
    p_code: String(data.get('code') || '').trim().toUpperCase(),
    p_character_id: String(data.get('character_id'))
  });
  if (result.error) {
    $('#join-feedback', form).innerHTML = `<div class="notice error">${esc(result.error.message)}</div>`;
    button.disabled = false; button.textContent = 'Entrar na companhia';
    return;
  }
  const joined = Array.isArray(result.data) ? result.data[0] : result.data;
  closeModal();
  await loadDashboard();
  await openCampaign(joined.campaign_id);
  showToast('Você entrou na companhia.');
}

async function saveSettings(form) {
  const data = new FormData(form);
  const url = String(data.get('url') || '').trim().replace(/\/$/, '');
  const key = String(data.get('key') || '').trim();
  const feedback = $('#settings-feedback', form);
  if (!/^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(url)) {
    feedback.innerHTML = '<div class="notice error">Informe a URL válida do projeto Supabase.</div>'; return;
  }
  if (key.length < 20 || /service_role|secret/i.test(key)) {
    feedback.innerHTML = '<div class="notice error">Use apenas a chave pública publishable/anon. Não utilize chaves secret ou service_role.</div>'; return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ url, key }));
  closeModal();
  const wasSignedIn = Boolean(state.session);
  if (state.channel && state.client) await state.client.removeChannel(state.channel);
  state.channel = null; state.activeCampaign = null;
  if (!wasSignedIn) {
    initializeClient();
    if (state.client) {
      const { data, error } = await state.client.auth.getSession();
      if (!error && data.session) { state.session = data.session; state.user = data.session.user; await loadDashboard(); }
      else render();
    }
  } else {
    showToast('Configuração salva. Entre novamente para usar a nova conexão.');
    await state.client.auth.signOut();
    state.session = null; state.user = null; state.characters = []; state.campaigns = [];
    initializeClient(); render();
  }
  showToast('Conexão Supabase configurada neste navegador.');
}

async function updateCampaignStatus(status) {
  const campaign = state.activeCampaign;
  if (!campaign || campaign.created_by !== state.user.id) return;
  const nextState = { ...(campaign.game_state || {}), phase: status === 'active' ? 'session_open' : 'lobby', last_status_change: new Date().toISOString() };
  const result = await state.client.rpc('update_campaign_state', { p_campaign_id: campaign.id, p_game_state: nextState, p_status: status });
  if (result.error) { showToast(result.error.message, 'error'); return; }
  await fetchCampaignData(campaign.id);
  showToast(status === 'active' ? 'Sala aberta. A companhia pode se preparar.' : 'Sala pausada.');
}

async function handleAction(action, button) {
  switch (action) {
    case 'auth-login': authModal('login'); break;
    case 'auth-register': authModal('register'); break;
    case 'settings': settingsModal(); break;
    case 'close-modal': closeModal(); break;
    case 'dismiss-roll': button.closest('.dice-overlay')?.remove(); break;
    case 'create-character': if (!state.user) authModal('register'); else createCharacterModal(); break;
    case 'character-sheet': characterSheetModal(button.dataset.id); break;
    case 'edit-character': if (!state.user) authModal('login'); else createCharacterModal(button.dataset.id); break;
    case 'roll-check': rollCheckModal(button.dataset.id, button.dataset.attribute || 'forca'); break;
    case 'create-campaign': if (!state.user) authModal('login'); else createCampaignModal(); break;
    case 'join-campaign': if (!state.user) authModal('login'); else joinCampaignModal(); break;
    case 'open-campaign': await openCampaign(button.dataset.id); break;
    case 'back-dashboard': if (state.channel) await state.client.removeChannel(state.channel); state.channel = null; state.activeCampaign = null; await loadDashboard(); break;
    case 'copy-code':
      try { await navigator.clipboard.writeText(state.activeCampaign.code); showToast('Código copiado. Compartilhe com os jogadores.'); }
      catch { showToast(`Código da campanha: ${state.activeCampaign.code}`); }
      break;
    case 'start-session': await updateCampaignStatus('active'); break;
    case 'pause-session': await updateCampaignStatus('paused'); break;
    case 'leave-campaign': {
      const result = await state.client.rpc('leave_campaign', { p_campaign_id: state.activeCampaign.id });
      if (result.error) showToast(result.error.message, 'error'); else { await leaveActiveView(); showToast('Você saiu da campanha.'); }
      break;
    }
    case 'delete-campaign': {
      if (!window.confirm('Excluir esta campanha e remover seus participantes? Esta ação não pode ser desfeita.')) break;
      const result = await state.client.rpc('delete_campaign', { p_campaign_id: state.activeCampaign.id });
      if (result.error) showToast(result.error.message, 'error'); else { await leaveActiveView(); showToast('Campanha excluída.'); }
      break;
    }
    case 'sign-out':
      if (state.channel) await state.client.removeChannel(state.channel);
      state.channel = null;
      await state.client.auth.signOut();
      state.session = null; state.user = null; state.characters = []; state.campaigns = []; state.activeCampaign = null;
      setConnection(false, 'Desconectado'); render(); showToast('Sessão encerrada.');
      break;
  }
}

app.addEventListener('click', async event => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  event.preventDefault();
  if (target.dataset.action === 'auth-login' || target.dataset.action === 'auth-register' || target.dataset.action === 'settings' || target.dataset.action === 'close-modal') {
    await handleAction(target.dataset.action, target); return;
  }
  if (!state.client && !['settings'].includes(target.dataset.action)) {
    settingsModal(); showToast('Configure a conexão com o Supabase primeiro.'); return;
  }
  if (state.busy) return;
  state.busy = true;
  try { await handleAction(target.dataset.action, target); }
  catch (error) { console.error(error); showToast(error.message || 'Ocorreu um erro inesperado.', 'error'); }
  finally { state.busy = false; }
});
topAccount.addEventListener('click', async event => {
  const action = event.currentTarget.dataset.action || 'auth-login';
  if (action === 'sign-out') await handleAction('sign-out', event.currentTarget);
  else authModal('login');
});
modalRoot.addEventListener('click', async event => {
  if (event.target === modalRoot) { closeModal(); return; }
  const actionTarget = event.target.closest('[data-action], [data-character-class], [data-attribute-change]');
  if (!actionTarget) return;
  event.preventDefault();
  const action = actionTarget.dataset.action;
  if (actionTarget.hasAttribute('data-character-class')) {
    const classKey = actionTarget.dataset.characterClass;
    const chosen = CLASS_OPTIONS.find(item => item.id === classKey);
    if (chosen && state.characterDraft) { state.characterDraft.class_key = classKey; state.characterDraft.attributes = { ...chosen.preset }; updateCharacterBuilder(); }
    return;
  }
  if (actionTarget.hasAttribute('data-attribute-change')) {
    const key = actionTarget.dataset.attribute;
    const delta = Number(actionTarget.dataset.attributeChange);
    if (state.characterDraft && ATTRIBUTE_KEYS.includes(key) && [-1,1].includes(delta)) {
      const current = state.characterDraft.attributes[key];
      const total = ATTRIBUTE_KEYS.reduce((sum, item) => sum + Number(state.characterDraft.attributes[item]), 0);
      if (delta < 0 && current > ATTRIBUTE_MIN) state.characterDraft.attributes[key] = current - 1;
      if (delta > 0 && current < ATTRIBUTE_MAX && total < ATTRIBUTE_BUDGET) state.characterDraft.attributes[key] = current + 1;
      updateCharacterBuilder();
    }
    return;
  }
  if (action === 'close-modal') closeModal();
  else if (action === 'auth-login') authModal('login');
  else if (action === 'auth-register') authModal('register');
  else if (action === 'settings') settingsModal();
  else if (action === 'character-sheet') characterSheetModal(actionTarget.dataset.id);
  else if (action === 'edit-character') { const id = actionTarget.dataset.id; closeModal(); createCharacterModal(id); }
  else if (action === 'roll-check') { const id = actionTarget.dataset.id; const attr = actionTarget.dataset.attribute || 'forca'; closeModal(); rollCheckModal(id, attr); }
  else if (action === 'dismiss-roll') actionTarget.closest('.dice-overlay')?.remove();
});
modalRoot.addEventListener('change', event => {
  if (event.target?.id !== 'roll-attribute' || !state.rollDraft) return;
  const skillSelect = $('#roll-skill', modalRoot);
  const classInfo = CLASS_OPTIONS.find(item => item.id === state.rollDraft.classKey) || CLASS_OPTIONS[0];
  const key = event.target.value;
  if (!skillSelect) return;
  skillSelect.innerHTML = `<option value="">Somente atributo</option>${SKILLS.filter(skill => skill.attribute === key).map(skill => `<option value="${skill.id}">${skill.name}${classInfo.skills.includes(skill.id) ? ' · Proficiente' : ''}</option>`).join('')}`;
});

modalRoot.addEventListener('submit', async event => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  if (state.busy) return;
  state.busy = true;
  try {
    switch (form.dataset.form) {
      case 'auth': await submitAuth(form); break;
      case 'settings': await saveSettings(form); break;
      case 'character': await submitCharacter(form); break;
      case 'roll-check': await submitRollCheck(form); break;
      case 'create-campaign': await submitCreateCampaign(form); break;
      case 'join-campaign': await submitJoinCampaign(form); break;
    }
  } catch (error) { console.error(error); showToast(error.message || 'Não foi possível concluir a operação.', 'error'); }
  finally { state.busy = false; }
});

async function boot() {
  if (!initializeClient()) { render(); return; }
  setConnection(false, 'Verificando conta');
  const { data, error } = await state.client.auth.getSession();
  if (error) {
    console.error(error); setConnection(false, 'Falha de autenticação'); render(); return;
  }
  state.session = data.session;
  state.user = data.session?.user || null;
  if (state.session) await loadDashboard(); else { setConnection(false, 'Não conectado'); render(); }
}

boot().catch(error => {
  console.error(error);
  app.innerHTML = `<div class="panel"><h2>Não foi possível iniciar a plataforma</h2><p>${esc(error.message || 'Verifique a configuração e recarregue a página.')}</p><button class="button button-primary" data-action="settings">Configurar Supabase</button></div>`;
});
