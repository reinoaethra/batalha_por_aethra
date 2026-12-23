import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
// Batalha por Aethra v2.4.0 — raridades, introdução narrativa, dados flutuantes e correções de interface.
import { ATTRIBUTE_DEFS, ATTRIBUTE_KEYS, ATTRIBUTE_BUDGET, ATTRIBUTE_MIN, ATTRIBUTE_MAX, CLASS_OPTIONS, ANCESTRIES, SKILLS, PROFICIENCY_BONUS, modifier, formatModifier, validateAttributes, deriveStats, rollD20 } from './assets/js/character-rules.js';
import { xpProgress, formatXp, summarizeLoadout, equipmentAttributeBonus, questProgressPercent, questStatusLabel, levelMilestoneStatus } from './assets/js/adventure-rules.js';
import { availableStoryOptions } from './assets/js/narrative-rules.js';
import { clampPercent, actorIsCurrentPlayer, getActiveCombatActor, livingEntries, summarizeCombatLog, threatLabel } from './assets/js/combat-rules.js';
import { getNpcRelationship, getDialogueOptionStatus, buildNpcJournal } from './assets/js/npc-dialogue-rules.js';
import { getEquipmentUpgradePlan, calculateShopSalePrice, canAfford, hasRequiredMaterials } from './assets/js/economy-rules.js';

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
  rollDraft: null,
  adventureContext: null,
  storyStatus: null,
  storyError: null,
  explorationStatus: null,
  explorationError: null,
  explorationMaps: [],
  explorationNpcs: [],
  npcDialogueCatalog: { npcs: [] },
  combatCatalog: { monsters: [], encounters: [] },
  combatStatus: null,
  combatError: null,
  economyCatalog: { shops: [] },
  shopContext: null,
  questStatus: null,
  questError: null,
  sessionStatus: null,
  sessionError: null,
  campaignOverview: null,
  backupList: [],
  lobbyStatus: null,
  targetedPrompts: [],
  classArt: {},
  classArtOwner: null,
  lastStoryPopupKey: null,
  storySegmentStatus: null,
  tieBreakStatus: null,
  mapProposalStatus: null,
  lastMapPopupKey: null,
  lastCombatModalKey: null,
  combatHelpRequests: [],
  combatHelpError: null,
  lastCombatHelpPopupKey: null,
  skipNextCombatHelpPopup: false,
  lastTargetedPopupKey: null,
  page: 'home',
  promptError: null,
  settingsTab: 'connection',
  masterPopupDismissed: false,
  storyEventActivationBusy: false
};

async function loadExplorationAssets() {
  const [mapsResponse, npcsResponse, combatResponse, dialoguesResponse, economyResponse] = await Promise.all([
    fetch('./assets/exploration/maps.json?v=2.4.0'),
    fetch('./assets/npcs/catalogo-publico.json?v=2.4.0'),
    fetch('./assets/combat/catalog-v15.json?v=2.4.0'),
    fetch('./assets/npcs/dialogos-v16.json?v=2.4.0'),
    fetch('./assets/economy/shops-v17.json?v=2.4.0')
  ]);
  if (!mapsResponse.ok || !npcsResponse.ok || !combatResponse.ok || !dialoguesResponse.ok || !economyResponse.ok) throw new Error('Não foi possível carregar os catálogos de exploração, NPCs, combate e comércio.');
  const [mapsData, npcsData, combatData, dialoguesData, economyData] = await Promise.all([mapsResponse.json(), npcsResponse.json(), combatResponse.json(), dialoguesResponse.json(), economyResponse.json()]);
  state.explorationMaps = Array.isArray(mapsData.maps) ? mapsData.maps : [];
  state.explorationNpcs = Array.isArray(npcsData.npcs) ? npcsData.npcs : [];
  state.npcDialogueCatalog = { npcs: Array.isArray(dialoguesData.npcs) ? dialoguesData.npcs : [] };
  state.economyCatalog = { shops: Array.isArray(economyData.shops) ? economyData.shops : [] };
  state.combatCatalog = { monsters: Array.isArray(combatData.monsters) ? combatData.monsters : [], encounters: Array.isArray(combatData.encounters) ? combatData.encounters : [] };
  if (!state.explorationMaps.length || !state.explorationNpcs.length || !state.npcDialogueCatalog.npcs.length || !state.combatCatalog.encounters.length || !state.economyCatalog.shops.length) throw new Error('Um dos catálogos da plataforma está vazio ou incompleto.');
}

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
  if (modalRoot.querySelector('.master-story-modal')) state.masterPopupDismissed = true;
  modalRoot.classList.remove('open','combat-open');
  modalRoot.innerHTML = '';
  document.body.style.overflow = '';
  if (state.activeCampaign?.status === 'active') queueMicrotask(() => maybeShowTargetedPromptPopup());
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
function renderSettingsPanel(tab, theme, connected) {
  const themeOptions = [['ixalan','Ixalan bronze'],['aethra','Ouro de Aethra'],['obsidian','Obsidiana'],['glacial','Prata glacial'],['runes','Runas de Aethra'],['elvish','Numerais Élficos']];
  if (tab === 'connection') return `
    <section class="settings-pane" aria-labelledby="settings-pane-title">
      <div class="eyebrow">Conexão</div><h3 id="settings-pane-title">Conectar ao Supabase</h3>
      <p>Verifique a comunicação com o projeto da campanha e restaure a conexão deste navegador.</p>
      <div class="settings-connection-state ${connected ? 'is-connected' : 'is-disconnected'}"><i></i><span>${connected ? 'Conexão configurada neste navegador' : 'Conexão aguardando restabelecimento'}</span></div>
      <button class="button button-primary" type="button" data-action="settings-reconnect">${connected ? 'Reconectar / testar conexão' : 'Reconectar ao Supabase'}</button>
      <small class="field-hint">A plataforma utiliza a URL e a chave pública já configuradas. Nenhuma chave administrativa é solicitada aqui.</small>
    </section>`;
  if (tab === 'dice') return `
    <section class="settings-pane" aria-labelledby="settings-pane-title">
      <div class="eyebrow">Preferências pessoais</div><h3 id="settings-pane-title">Aparência dos dados</h3>
      <p>Escolha o tema que somente você verá nas suas rolagens. Os outros jogadores continuam usando seus próprios temas.</p>
      <div class="field"><label for="settings-dice-theme">TEMA DOS DADOS</label><select id="settings-dice-theme">${themeOptions.map(([id,label]) => `<option value="${id}" ${theme === id ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
      <div class="settings-dice-preview" data-theme="${esc(theme)}" aria-live="polite">
        <div class="settings-dice-preview-heading"><span>PRÉ-VISUALIZAÇÃO</span><small>${esc(themeOptions.find(x=>x[0]===theme)?.[1] || 'Tema selecionado')}</small></div>
        <div class="settings-dice-preview-stage"><div class="settings-die-shape settings-die-d20"><b>20</b><small>D20</small></div><div class="settings-die-shape settings-die-d12"><b>12</b><small>D12</small></div><div class="settings-die-shape settings-die-d6"><b>6</b><small>D6</small></div></div>
        <p>Os símbolos e numerais seguem o tema escolhido durante as rolagens animadas.</p>
      </div>
    </section>`;
  return `
    <section class="settings-pane settings-pane-danger" aria-labelledby="settings-pane-title">
      <div class="eyebrow">Conta</div><h3 id="settings-pane-title">Excluir conta</h3>
      <p>A exclusão remove permanentemente sua conta, os personagens de sua propriedade, sua participação em campanhas e as campanhas que você criou.</p>
      <div class="notice notice-danger">Esta ação não pode ser desfeita. Exporte os salvamentos das companhias antes de continuar.</div>
      <button class="button button-danger" type="button" data-action="delete-account">Excluir minha conta</button>
      <small class="field-hint">A exclusão utiliza a função segura <code>delete-account</code> publicada no Supabase.</small>
    </section>`;
}
function settingsModal(tab = state.settingsTab || 'connection') {
  state.settingsTab = ['connection','dice','account'].includes(tab) ? tab : 'connection';
  const theme = localStorage.getItem('bpa.dice.theme.v1') || 'ixalan';
  const tabs = [['connection','Conexão','⟳'],['dice','Dados','◇'],['account','Conta','♙']];
  openModal(`
    <div class="settings-modal-content settings-v24">
      <div class="settings-modal-heading"><div><div class="modal-kicker">Preferências pessoais</div><h2>Configurações</h2></div><span class="tag">${state.user ? 'Conta conectada' : 'Preferências do navegador'}</span></div>
      <div class="settings-layout">
        <nav class="settings-sidebar" aria-label="Seções das configurações">${tabs.map(([id,label,icon])=>`<button type="button" class="settings-tab ${state.settingsTab===id?'active':''}" data-settings-tab="${id}" aria-current="${state.settingsTab===id?'page':'false'}"><span>${icon}</span>${label}</button>`).join('')}</nav>
        <div class="settings-detail" id="settings-detail">${renderSettingsPanel(state.settingsTab, theme, Boolean(state.client))}</div>
      </div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Fechar</button></div>
    </div>
  `, true);
  modalRoot.querySelector('.modal-card')?.classList.add('settings-modal-card');
}

async function reconnectSavedConnection() {
  const saved = resolveConfig();
  if (!saved.url || !saved.key) throw new Error('Não há uma configuração de Supabase válida neste navegador. Confira o arquivo config.js publicado.');
  setConnection(false, 'Reconectando…');
  const health = await fetch(`${saved.url.replace(/\/$/, '')}/auth/v1/health`, { headers: { apikey: saved.key } });
  if (!health.ok) throw new Error(`Supabase respondeu com HTTP ${health.status}. Tente novamente quando a conexão estiver estável.`);
  const existingId = state.activeCampaign?.id || null;
  if (!state.client) initializeClient();
  else bindAuthEvents();
  if (!state.client) throw new Error('Não foi possível inicializar o cliente Supabase.');
  const { data, error } = await state.client.auth.getSession();
  if (error) throw error;
  state.session = data.session;
  state.user = data.session?.user || null;
  if (state.user) {
    await loadDashboard();
    if (existingId) await openCampaign(existingId);
    setConnection(true, 'Sala sincronizada');
  } else {
    setConnection(true, 'Supabase conectado');
    render();
  }
  showToast('Conexão restabelecida.');
  settingsModal('connection');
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
    <p class="modal-description">Nunca jogou RPG? Sem problema. Escolha uma classe e a plataforma já prepara uma distribuição de atributos recomendada. Você pode manter essa sugestão e criar a ficha; ajustar os atributos é opcional. Você pode editar a ficha enquanto a campanha estiver na sala de espera. Depois do início, os dados ficam protegidos para não alterar a aventura.</p>
    <form id="character-form" data-form="character" class="form-stack character-builder">
      <input type="hidden" name="character_id" value="${esc(existing?.id || '')}">
      <input type="hidden" name="class_key" id="character-class-key" value="${esc(selectedClass.id)}">
      <div class="form-row">
        <div class="field"><label for="character-name">NOME DO PERSONAGEM</label><input id="character-name" name="name" required maxlength="32" value="${esc(existing?.name || '')}" placeholder="Nome do aventureiro"></div>
        <div class="field"><label for="character-ancestry">ANCESTRALIDADE</label><select id="character-ancestry" name="ancestry_key">${ANCESTRIES.map(item => `<option value="${item.id}" ${item.id === (existing?.ancestry_key || 'humano') ? 'selected' : ''}>${item.name}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>ESCOLHA SUA CLASSE</label><div class="class-choice class-choice-eight" id="character-class-options">${CLASS_OPTIONS.map(item => `<button type="button" class="class-option ${item.id === selectedClass.id ? 'selected' : ''}" data-character-class="${item.id}" aria-pressed="${item.id === selectedClass.id}"><img src="${portraitFor(item.id)}" alt="Retrato de ${item.name}"><span><strong>${item.name}</strong><small>${item.role}</small></span></button>`).join('')}</div></div>
      <div class="class-feature-preview" id="class-feature-preview"></div>
      <div class="builder-section-heading"><div><strong>Personalizar atributos (opcional)</strong><small>A sugestão da classe já está preenchida. Ajuste somente se desejar.</small></div><span class="points-counter" id="attribute-points-counter">12 pontos distribuídos</span></div>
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

async function getCharacterAdventureData(characterId) {
  const [progressResult, inventoryResult, abilityResult, itemCatalogResult, abilityCatalogResult, levelRewardsResult] = await Promise.all([
    state.client.from('character_progression_v12').select('xp_total,gold,hp_current,resource_current,talent_points,updated_at').eq('character_id', characterId).single(),
    state.client.from('character_item_inventory_v12').select('id,item_key,slot_key,quantity,is_equipped,upgrade_level,acquired_at').eq('character_id', characterId).order('acquired_at', { ascending: true }),
    state.client.from('character_ability_unlocks_v12').select('ability_key,unlocked_at').eq('character_id', characterId),
    state.client.from('character_item_catalog_v12').select('item_key,name,description,item_type,rarity,slot_key,cost,sell_value,attack_bonus,armor_bonus,attribute_bonus,heal_amount,resource_restore,class_key,active').eq('active', true),
    state.client.from('character_ability_catalog_v12').select('ability_key,class_key,name,description,ability_type,level_required,point_cost,resource_cost,cooldown,effect').eq('active', true),
    state.client.rpc('bpa_v18_get_level_rewards', { p_character_id: characterId })
  ]);
  const failed = [progressResult, inventoryResult, abilityResult, itemCatalogResult, abilityCatalogResult].find(result => result.error);
  if (failed) throw new Error(failed.error.message || 'Não foi possível carregar a progressão. Execute a migração SQL v1.3.0.');
  const character = state.characters.find(item => item.id === characterId);
  const itemCatalog = itemCatalogResult.data || [];
  const inventory = inventoryResult.data || [];
  return {
    progress: progressResult.data,
    levelRewards: levelRewardsResult.error ? [] : (levelRewardsResult.data?.milestones || []),
    inventory,
    unlocked: abilityResult.data || [],
    itemCatalog,
    abilityCatalog: (abilityCatalogResult.data || []).filter(item => item.class_key === character?.class_key),
    loadout: summarizeLoadout(inventory, itemCatalog)
  };
}

async function refreshCharacter(characterId) {
  const result = await state.client.from('characters').select('*').eq('id', characterId).single();
  if (result.error) throw result.error;
  const index = state.characters.findIndex(item => item.id === characterId);
  if (index >= 0) state.characters[index] = result.data;
  return result.data;
}

async function characterSheetModal(characterId) {
  const character = state.characters.find(item => item.id === characterId);
  if (!character) return showToast('Personagem não encontrado.', 'error');
  const characterClass = CLASS_OPTIONS.find(item => item.id === character.class_key) || CLASS_OPTIONS[0];
  const attrs = validateAttributes(character.attributes).valid ? character.attributes : characterClass.preset;
  const stats = deriveStats(character.class_key, attrs);
  const ancestry = ANCESTRIES.find(item => item.id === character.ancestry_key)?.name || 'Humano';
  const saves = characterClass.saves.map(key => ATTRIBUTE_DEFS.find(def => def.key === key)?.short || key).join(' · ');
  let adventure = null;
  try { adventure = await getCharacterAdventureData(characterId); } catch (error) { console.warn('Progressão v1.2 indisponível:', error); }
  const hpMax = Number(character.derived_stats?.hp_max || stats.hp_max);
  const hpCurrent = Number(adventure?.progress.hp_current ?? character.derived_stats?.hp_current ?? hpMax);
  const resourceMax = Number(character.derived_stats?.resource_max || stats.resource_max);
  const resourceCurrent = Number(adventure?.progress.resource_current ?? character.derived_stats?.resource_current ?? resourceMax);
  const defense = stats.armor_class + Number(adventure?.loadout.armorBonus || 0);
  const xp = adventure ? xpProgress(adventure.progress.xp_total) : null;
  openModal(`
    <div class="modal-kicker">Ficha de aventureiro · Nível ${Number(character.level || 1)}</div>
    <div class="sheet-identity"><img src="${portraitFor(character.class_key)}" alt="Retrato de ${esc(character.name)}"><div><h2>${esc(character.name)}</h2><p>${esc(characterClass.name)} · ${esc(ancestry)}</p><small>${esc(character.origin || 'Uma nova história começa em Aethra.')}</small></div></div>
    <div class="sheet-resource-grid"><div><small>VIDA</small><strong>${hpCurrent}/${hpMax}</strong></div><div><small>DEFESA</small><strong>${defense}</strong>${adventure?.loadout.armorBonus ? `<small>+${adventure.loadout.armorBonus} do equipamento</small>` : ''}</div><div><small>${esc(stats.resource_name.toUpperCase())}</small><strong>${resourceCurrent}/${resourceMax}</strong></div><div><small>INICIATIVA</small><strong>${formatModifier(stats.initiative)}</strong></div></div>
    ${adventure ? `<div class="sheet-progression-brief"><div class="sheet-progression-line"><strong>Nível ${xp.level}</strong><span>${formatXp(adventure.progress.xp_total)} XP · ${formatXp(adventure.progress.gold)} moedas de ouro</span></div><div class="xp-track"><span style="width:${xp.progress}%"></span></div><small>${xp.level >= 50 ? 'Nível máximo alcançado' : `${formatXp(xp.xpToNext)} XP para o próximo nível`} · ${adventure.progress.talent_points} ponto(s) de talento</small><small>Equipamento: ataque +${adventure.loadout.attackBonus} · defesa +${adventure.loadout.armorBonus} · ${adventure.inventory.length} item(ns)</small></div>` : '<div class="notice error">Progressão v1.2 indisponível. Execute supabase/migration-v1.3.0.sql para habilitar XP e equipamentos.</div>'}
    <div class="builder-section-heading"><div><strong>Atributos</strong><small>Bônus aplicados aos testes D20</small></div><span class="tag">Proficiência +${PROFICIENCY_BONUS}</span></div>
    <div class="sheet-attribute-grid">${ATTRIBUTE_DEFS.map(def => `<button class="sheet-attribute" type="button" data-action="roll-check" data-id="${character.id}" data-attribute="${def.key}"><small>${def.short}</small><strong>${attrs[def.key]}</strong><span>${formatModifier(modifier(attrs[def.key]) + Number(adventure?.loadout.attributeBonus?.[def.key] || 0))}</span></button>`).join('')}</div>
    <div class="sheet-details"><div><small>TESTES DE RESISTÊNCIA</small><strong>${esc(saves)}</strong></div><div><small>HABILIDADES DA CLASSE</small><strong>${characterClass.skills.map(key => SKILLS.find(skill => skill.id === key)?.name || key).join(', ')}</strong></div><div><small>TRAÇO DE CLASSE</small><strong>${esc(characterClass.feature)} — ${esc(characterClass.featureDesc)}</strong></div><div><small>PASSADO</small><strong>${esc(character.background || 'Ainda não registrado.')}</strong></div></div>
    <section class="sheet-history"><div class="builder-section-heading"><div><strong>Histórico recente</strong><small>Últimas rolagens desta ficha</small></div></div><div id="character-roll-history" class="roll-history-list"><span>Carregando histórico…</span></div></section>
    <div class="modal-actions modal-actions-wrap"><button class="button button-outline" type="button" data-action="edit-character" data-id="${character.id}">Editar ficha</button><button class="button button-outline" type="button" data-action="character-adventure" data-id="${character.id}">Habilidades e inventário</button><button class="button button-primary" type="button" data-action="roll-check" data-id="${character.id}" data-attribute="forca">Rolar D20</button></div>
  `, true);
  void loadCharacterRollHistory(characterId);
}

async function characterAdventureModal(characterId, tab = 'abilities') {
  const character = state.characters.find(item => item.id === characterId);
  if (!character) return showToast('Personagem não encontrado.', 'error');
  state.adventureContext = { characterId, tab };
  openModal('<div class="modal-kicker">Registro do aventureiro</div><h2>Preparando seu legado…</h2><p class="modal-description">Carregando progressão, habilidades e inventário.</p>', true);
  let data;
  try { data = await getCharacterAdventureData(characterId); }
  catch (error) {
    openModal(`<div class="modal-kicker">Atualização necessária</div><h2>Progressão indisponível</h2><div class="notice error">${esc(error.message)}<br>Execute <code>supabase/migration-v1.3.0.sql</code> no Supabase e recarregue.</div>`, true);
    return;
  }
  const xp = xpProgress(data.progress.xp_total);
  const unlockedSet = new Set(data.unlocked.map(item => item.ability_key));
  const tabButtons = `<div class="adventure-tabs"><button type="button" data-action="adventure-tab" data-tab="abilities" data-id="${characterId}" class="${tab === 'abilities' ? 'active' : ''}">Habilidades</button><button type="button" data-action="adventure-tab" data-tab="inventory" data-id="${characterId}" class="${tab === 'inventory' ? 'active' : ''}">Inventário e equipamentos</button></div>`;
  let body = '';
  if (tab === 'abilities') {
    const milestoneCards = (data.levelRewards || []).map(item => {
      const milestoneStatus = levelMilestoneStatus(item, character.level);
      const action = milestoneStatus === 'claimable' ? `<button class="button button-primary button-small" data-action="claim-level-milestone" data-id="${characterId}" data-level="${Number(item.level_required)}">Resgatar marco</button>` : milestoneStatus === 'claimed' ? '<span class="ability-unlocked">✓ Resgatada</span>' : `<small class="ability-locked">Disponível no nível ${Number(item.level_required)}</small>`;
      return `<article class="level-milestone-card"><div><span class="tag">Nível ${Number(item.level_required)}</span><strong>${esc(item.title)}</strong><p>${esc(item.description)}</p><small>${formatXp(item.gold_reward)} moedas${item.item_name ? ` · ${Number(item.reward_item_quantity)}× ${esc(item.item_name)}` : ''}</small></div>${action}</article>`;
    }).join('');
    const cards = data.abilityCatalog.sort((a,b) => a.level_required-b.level_required || a.name.localeCompare(b.name)).map(item => {
      const unlocked = unlockedSet.has(item.ability_key);
      const available = Number(character.level) >= item.level_required && Number(data.progress.talent_points) >= item.point_cost && !unlocked;
      const type = ({ passive:'Passiva', active:'Ativa', spell:'Magia', support:'Suporte' })[item.ability_type] || item.ability_type;
      return `<article class="ability-card ${unlocked ? 'unlocked' : ''}"><div class="ability-card-top"><span class="tag">${type}</span><span class="ability-level">Nível ${item.level_required}</span></div><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p><div class="ability-meta"><span>${item.point_cost ? `${item.point_cost} ponto(s)` : 'Habilidade inicial'}</span><span>${item.resource_cost} ${esc(character.derived_stats?.resource_name || 'recurso')}</span><span>${esc(item.cooldown)}</span></div>${unlocked ? '<span class="ability-unlocked">✓ Desbloqueada</span>' : available ? `<button class="button button-primary button-small" type="button" data-action="unlock-ability" data-id="${characterId}" data-ability="${item.ability_key}">Desbloquear</button>` : `<small class="ability-locked">${Number(character.level)<item.level_required ? `Requer nível ${item.level_required}` : `Requer ${item.point_cost} ponto(s) de talento`}</small>`}</article>`;
    }).join('');
    body = `<div class="progression-banner"><div><span class="eyebrow">Progressão da classe</span><h3>${esc(className(character.class_key))} · Nível ${xp.level}</h3><p>${formatXp(data.progress.xp_total)} XP acumulados · ${data.progress.talent_points} ponto(s) disponíveis</p></div><strong>${xp.level}/50</strong><div class="xp-track"><span style="width:${xp.progress}%"></span></div><small>${xp.level >= 50 ? 'Você alcançou o nível máximo.' : `${formatXp(xp.xpToNext)} XP para o nível ${xp.level+1}.`}</small></div><div class="adventure-section-title"><div><h3>Marcos de nível</h3><p>Ao alcançar os níveis especiais, resgate uma recompensa adicional uma única vez.</p></div></div><div class="level-milestone-list">${milestoneCards || '<p class="muted-copy">Execute a migração v2.1.0 para liberar os marcos de nível.</p>'}</div><div class="adventure-section-title"><div><h3>Árvore de habilidades</h3><p>Escolha como desenvolver seu estilo de aventura. Habilidades ativas desbloqueadas podem ser usadas nos encontros de combate, respeitando custo de recurso e limite por encontro.</p></div></div><div class="ability-grid">${cards}</div>`;
  } else {
    const itemMap = new Map(data.itemCatalog.map(item => [item.item_key,item]));
    const rows = data.inventory.map(inv => ({ ...inv, item: itemMap.get(inv.item_key) })).filter(row => row.item);
    const inventoryCards = rows.length ? rows.map(row => {
      const item = row.item;
      const upgradeBadge = Number(row.upgrade_level || 0) > 0 ? `<span class="inventory-upgrade-level">+${Number(row.upgrade_level)} aprim.</span>` : '';
      const actions = [
        item.slot_key ? `<button class="button ${row.is_equipped ? 'button-outline' : 'button-primary'} button-small" data-action="toggle-equipment" data-id="${characterId}" data-inventory="${row.id}" data-equipped="${row.is_equipped ? 'false' : 'true'}">${row.is_equipped ? 'Desequipar' : 'Equipar'}</button>` : '',
        item.item_type === 'consumable' ? `<button class="button button-outline button-small" data-action="use-consumable" data-id="${characterId}" data-inventory="${row.id}">Usar</button>` : ''
      ].filter(Boolean).join('');
      return `<article class="inventory-card"><div class="inventory-card-icon">${({weapon:'⚔',armor:'🛡',accessory:'✧',consumable:'⚗',material:'◈',quest:'✦'})[item.item_type] || '◇'}</div><div class="inventory-card-main"><div class="inventory-card-heading"><strong>${esc(item.name)} ${upgradeBadge}</strong><span class="rarity rarity-${item.rarity}">${({common:'Comum',uncommon:'Incomum',rare:'Raro',epic:'Épico',legendary:'Lendário'})[item.rarity] || item.rarity}</span></div><p>${esc(item.description)}</p><small>${row.quantity > 1 ? `Quantidade: ${row.quantity} · ` : ''}${row.is_equipped ? 'Equipado' : item.item_type === 'consumable' ? 'Consumível' : item.slot_key ? 'Não equipado' : item.item_type === 'material' ? 'Material de fabricação' : 'Item guardado'}</small><div class="inventory-card-actions">${actions}</div></div></article>`;
    }).join('') : '<div class="empty-state">O inventário está vazio.</div>';
    body = `<div class="inventory-summary"><div><small>MOEDAS</small><strong>${formatXp(data.progress.gold)} <span>ouro</span></strong></div><div><small>ITENS</small><strong>${rows.reduce((sum,row)=>sum+row.quantity,0)}</strong></div><div><small>ATAQUE</small><strong>+${data.loadout.attackBonus}</strong></div><div><small>DEFESA</small><strong>+${data.loadout.armorBonus}</strong></div></div><div class="adventure-section-title"><div><h3>Seus pertences</h3><p>Equipe uma arma, uma armadura e um acessório. Aprimoramentos de forja aparecem ao lado do equipamento.</p></div></div><div class="inventory-list">${inventoryCards}</div><div class="notice">O comércio agora depende da localização. Visite Tovin, Ilyra, Bram ou Edrik para comprar e vender. Para criar e aprimorar equipamentos, visite Maelis na Forja de Valdora.</div>`;
  }
  const footer = '<small class="adventure-footnote">O anfitrião concede XP aos integrantes pela sala da campanha após encontros e missões.</small>'; 
  openModal(`<div class="modal-kicker">${esc(character.name)} · Nível ${xp.level}</div><h2>Desenvolvimento do aventureiro</h2>${tabButtons}<div class="adventure-resource-strip"><span>${formatXp(data.progress.xp_total)} XP</span><span>${data.progress.talent_points} talento(s)</span><span>${formatXp(data.progress.gold)} moedas</span></div>${body}<div class="modal-actions modal-actions-wrap"><button class="button button-quiet" data-action="back-character-sheet" data-id="${characterId}">Voltar à ficha</button>${footer}</div>`, true);
}

const SHOP_TYPE_LABELS = { market: 'Mercado', forge: 'Forja', apothecary: 'Boticário', relic: 'Coleção de relíquias', mining: 'Entreposto de mineração' };
const ITEM_TYPE_LABELS = { weapon: 'Arma', armor: 'Armadura', accessory: 'Acessório', consumable: 'Consumível', material: 'Material', quest: 'Missão' };
const RARITY_LABELS = { common: 'Comum', rare: 'Raro', epic: 'Épico', legendary: 'Lendário' };


function itemMaterialSummary(requirements, itemMap, inventoryMap) {
  return Object.entries(requirements || {}).map(([key, amount]) => {
    const item = itemMap.get(key);
    const owned = Number(inventoryMap.get(key)?.quantity || 0);
    return `${item?.name || key}: ${owned}/${amount}`;
  }).join(' · ');
}

async function openNpcShopModal(npcKey) {
  if (!state.activeCampaign || !state.explorationStatus?.started) throw new Error('Entre em uma campanha e inicie a exploração antes de visitar um comerciante.');
  if (state.activeCampaign.status !== 'active') throw new Error('Abra a sessão da campanha para realizar compras, vendas ou serviços da forja.');
  const npc = state.explorationNpcs.find(item => item.key === npcKey);
  if (!npc) throw new Error('Comerciante não encontrado no catálogo de NPCs.');
  const shopInfo = state.economyCatalog.shops.find(item => item.npcKey === npcKey);
  if (!shopInfo) throw new Error('Este NPC não possui estabelecimento nesta versão.');
  const characterId = explorationMemberCharacter();
  if (!characterId) throw new Error('Sua conta ainda não possui um personagem nesta companhia.');
  const activeCharacter = state.characters.find(c => c.id === characterId);
  const characterLevel = Math.max(1, Number(activeCharacter?.level || 1));
  const [shopResult, progressResult, inventoryResult, catalogResult] = await Promise.all([
    state.client.from('bpa_shops_v17').select('shop_key,npc_key,map_key,name,description,shop_type,sell_rate,buys_items').eq('shop_key',shopInfo.shopKey).eq('active', true).maybeSingle(),
    state.client.from('character_progression_v12').select('gold').eq('character_id', characterId).single(),
    state.client.from('character_item_inventory_v12').select('id,item_key,slot_key,quantity,is_equipped,upgrade_level').eq('character_id', characterId),
    state.client.from('character_item_catalog_v12').select('item_key,name,description,item_type,rarity,slot_key,cost,sell_value,attack_bonus,armor_bonus,attribute_bonus,heal_amount,resource_restore,class_key,active').eq('active', true)
  ]);
  const failed = [shopResult, progressResult, inventoryResult, catalogResult].find(result => result.error);
  if (failed) throw new Error(failed.error.message || 'Não foi possível carregar o estabelecimento. Confirme se a migração v1.7.0 foi executada.');
  const shop = shopResult.data;
  if (!shop || shop.map_key !== state.explorationStatus.active_map_key) throw new Error('Este comerciante não está no cenário atual.');
  const stockResult = await state.client.from('bpa_shop_stock_v17').select('item_key,unit_price,stock_quantity,min_level').eq('shop_key', shop.shop_key).eq('active', true).lte('min_level', characterLevel).order('unit_price');
  if (stockResult.error) throw stockResult.error;
  const recipeResult = shop.shop_type === 'forge'
    ? await state.client.from('bpa_forge_recipes_v17').select('recipe_key,name,description,result_item_key,result_quantity,gold_cost,required_materials,min_level,sort_order').eq('shop_key', shop.shop_key).eq('active', true).lte('min_level', characterLevel).order('sort_order')
    : { data: [], error: null };
  if (recipeResult.error) throw recipeResult.error;
  state.shopContext = { npcKey, shopKey: shop.shop_key, characterId };
  const itemMap = new Map((catalogResult.data || []).map(item => [item.item_key, item]));
  const inventoryMap = new Map((inventoryResult.data || []).map(item => [item.item_key, item]));
  const stockCards = (stockResult.data || []).map(stock => {
    const item = itemMap.get(stock.item_key);
    if (!item) return '';
    const compatible = !item.class_key || item.class_key === activeCharacter?.class_key;
    const enoughLevel = characterLevel >= Number(stock.min_level || 1);
    const stockLabel = stock.stock_quantity === null ? 'Estoque contínuo' : `${stock.stock_quantity} disponível(is)`;
    const stockEmpty = stock.stock_quantity !== null && Number(stock.stock_quantity) === 0;
    const alreadyOwnsGear = Boolean(item.slot_key && inventoryMap.has(item.item_key));
    const disabled = !compatible || !enoughLevel || alreadyOwnsGear || stockEmpty;
    const reason = !compatible ? 'Incompatível com sua classe' : alreadyOwnsGear ? 'Você já possui este equipamento' : stockEmpty ? 'Sem estoque' : stockLabel;
    return `<article class="economy-item-card"><div class="economy-item-top"><span class="tag">${ITEM_TYPE_LABELS[item.item_type] || item.item_type}</span><span class="rarity rarity-${item.rarity}">${RARITY_LABELS[item.rarity] || item.rarity}</span></div><h4>${esc(item.name)}</h4><p>${esc(item.description)}</p><div class="economy-item-meta"><strong>${formatXp(stock.unit_price)} moedas</strong><small>${esc(reason)}</small></div><form data-form="shop-purchase" class="economy-buy-form"><input type="hidden" name="character_id" value="${characterId}"><input type="hidden" name="shop_key" value="${esc(shop.shop_key)}"><input type="hidden" name="npc_key" value="${esc(npcKey)}"><input type="hidden" name="item_key" value="${esc(item.item_key)}"><label>Quantidade <input type="number" name="quantity" min="1" max="20" value="1" ${disabled ? 'disabled' : ''}></label><button class="button button-primary button-small" type="submit" ${disabled ? 'disabled' : ''}>Comprar</button></form></article>`;
  }).join('') || `<p class="muted-copy">Nenhum item está disponível para seu nível atual (nível ${characterLevel}). Continue evoluindo para desbloquear novas mercadorias.</p>`;
  const inventoryRows = (inventoryResult.data || []).map(inv => ({ ...inv, item: itemMap.get(inv.item_key) })).filter(row => row.item);
  const saleCards = inventoryRows.filter(row => !row.is_equipped && row.item.item_type !== 'quest' && Number(row.item.sell_value) > 0).map(row => {
    const unit = calculateShopSalePrice(row.item.sell_value, shop.sell_rate);
    return `<div class="economy-sale-row"><div><strong>${esc(row.item.name)}</strong><small>${row.quantity} unidade(s) · ${unit} moedas cada</small></div><button class="button button-quiet button-small" data-action="shop-sell" data-inventory="${row.id}" data-shop-key="${esc(shop.shop_key)}" data-npc-key="${esc(npcKey)}">Vender 1</button></div>`;
  }).join('') || '<p class="muted-copy">Não há itens comuns disponíveis para venda. Itens equipados e objetos de missão não podem ser vendidos.</p>';
  let forgeSections = '';
  if (shop.shop_type === 'forge') {
    const recipeCards = (recipeResult.data || []).map(recipe => {
      const requirements = itemMaterialSummary(recipe.required_materials, itemMap, inventoryMap);
      const materialsOk = hasRequiredMaterials(recipe.required_materials, inventoryResult.data || []);
      const output = itemMap.get(recipe.result_item_key);
      const levelOk = Number(state.characters.find(c => c.id === characterId)?.level || 1) >= Number(recipe.min_level || 1);
      const classOk = !output?.class_key || output.class_key === state.characters.find(c => c.id === characterId)?.class_key;
      const goldOk = canAfford(progressResult.data.gold, recipe.gold_cost || 0);
      const disabled = !materialsOk || !levelOk || !goldOk || !classOk;
      return `<article class="economy-recipe-card"><div class="economy-item-top"><span class="tag">Receita · Nv. ${recipe.min_level}</span><strong>${formatXp(recipe.gold_cost)} ouro</strong></div><h4>${esc(recipe.name)}</h4><p>${esc(recipe.description)}</p><small>Produz: ${esc(output?.name || recipe.result_item_key)} × ${recipe.result_quantity}</small><small>Materiais: ${esc(requirements)}</small><button class="button button-primary button-small" data-action="forge-craft" data-recipe-key="${esc(recipe.recipe_key)}" data-shop-key="${esc(shop.shop_key)}" data-npc-key="${esc(npcKey)}" ${disabled ? 'disabled' : ''}>Forjar item</button></article>`;
    }).join('') || '<p class="muted-copy">Ainda não há receitas nesta estação.</p>';
    const upgradeCards = inventoryRows.filter(row => row.is_equipped && row.item.slot_key).map(row => {
      const level = Number(row.upgrade_level || 0);
      const plan = getEquipmentUpgradePlan(level);
      const nextLabel = level >= 5 ? 'Aprimoramento máximo' : `Próximo nível +${level + 1}`;
      const costs = plan ? `${formatXp(plan.gold)} ouro · ${itemMaterialSummary(plan.materials, itemMap, inventoryMap)}` : 'Não disponível';
      const materialsOk = plan && hasRequiredMaterials(plan.materials, inventoryResult.data || []);
      const upgradeReady = level < 5 && materialsOk && canAfford(progressResult.data.gold, plan?.gold || 0);
      return `<div class="economy-upgrade-row"><div><strong>${esc(row.item.name)} · +${level}</strong><small>${esc(nextLabel)} · ${esc(costs)}</small></div><button class="button button-outline button-small" data-action="forge-upgrade" data-inventory="${row.id}" data-shop-key="${esc(shop.shop_key)}" data-npc-key="${esc(npcKey)}" ${upgradeReady ? '' : 'disabled'}>${level >= 5 ? 'No máximo' : 'Aprimorar'}</button></div>`;
    }).join('') || '<p class="muted-copy">Equipe uma arma, armadura ou acessório para habilitar o aprimoramento.</p>';
    forgeSections = `<section class="economy-section"><div class="panel-title"><div><h3>Receitas da forja</h3><small>Materiais e moedas são consumidos após validação no Supabase.</small></div></div><div class="economy-grid">${recipeCards}</div></section><section class="economy-section"><div class="panel-title"><div><h3>Aprimorar equipamentos</h3><small>Até +5. Armas recebem ataque, armaduras recebem defesa e acessórios fortalecem seus atributos.</small></div></div><div class="economy-sale-list">${upgradeCards}</div></section>`;
  }
  openModal(`<div class="npc-dialogue-head"><img class="npc-dialogue-miniature" src="${esc(npc.miniature || npc.portrait)}" alt="${esc(npc.name)}"><div><div class="modal-kicker">${esc(SHOP_TYPE_LABELS[shop.shop_type] || 'Comércio')} · ${esc(npc.name)}</div><h2>${esc(shop.name)}</h2><small>${esc(state.explorationMaps.find(map => map.key === shop.map_key)?.name || shop.map_key)}</small></div></div><p class="modal-description">${esc(shop.description)}</p><div class="economy-wallet"><span>Saldo do personagem · Nível ${characterLevel}</span><strong>${formatXp(progressResult.data.gold)} moedas</strong></div><p class="shop-level-note">A loja mostra somente os itens liberados para o nível atual. Novas raridades serão descobertas conforme você evoluir.</p><section class="economy-section"><div class="panel-title"><div><h3>Mercadorias</h3><small>Estoque e preço definidos por este estabelecimento.</small></div></div><div class="economy-grid">${stockCards}</div></section>${forgeSections}<section class="economy-section"><div class="panel-title"><div><h3>Vender mercadorias</h3><small>Este comerciante paga ${Math.round(Number(shop.sell_rate)*100)}% do valor de venda indicado no catálogo.</small></div></div><div class="economy-sale-list">${saleCards}</div></section><div class="modal-actions"><button class="button button-outline" data-action="close-modal">Fechar estabelecimento</button></div>`, true);
}

async function sellAtShop(inventoryId, shopKey, npcKey) {
  const result = await state.client.rpc('bpa_sell_to_shop_v17', {
    p_campaign_id: state.activeCampaign.id, p_character_id: explorationMemberCharacter(), p_shop_key: shopKey, p_inventory_id: inventoryId, p_quantity: 1
  });
  if (result.error) throw result.error;
  showToast(`Venda concluída: +${formatXp(result.data.gold_received)} moedas.`);
  await openNpcShopModal(npcKey);
}

async function forgeCraft(recipeKey, shopKey, npcKey) {
  const result = await state.client.rpc('bpa_forge_craft_v17', {
    p_campaign_id: state.activeCampaign.id, p_character_id: explorationMemberCharacter(), p_shop_key: shopKey, p_recipe_key: recipeKey
  });
  if (result.error) throw result.error;
  showToast(`${result.data.item_name} foi produzido na forja.`);
  await refreshCharacter(explorationMemberCharacter());
  await openNpcShopModal(npcKey);
}

async function forgeUpgrade(inventoryId, shopKey, npcKey) {
  const result = await state.client.rpc('bpa_upgrade_equipment_v17', {
    p_campaign_id: state.activeCampaign.id, p_character_id: explorationMemberCharacter(), p_shop_key: shopKey, p_inventory_id: inventoryId
  });
  if (result.error) throw result.error;
  showToast(`${result.data.item_name} aprimorado para +${result.data.upgrade_level}.`);
  await refreshCharacter(explorationMemberCharacter());
  await openNpcShopModal(npcKey);
}

function openXpAwardModal(characterId) {
  const member = state.members.find(item => item.character_id === characterId);
  const character = state.characters.find(item => item.id === characterId) || member?.character_summary;
  if (!character || !member) return showToast('Personagem não encontrado nesta companhia.', 'error');
  if (!state.activeCampaign || state.activeCampaign.created_by !== state.user?.id || !['active','paused'].includes(state.activeCampaign.status)) {
    return showToast('Somente o anfitrião de uma campanha ativa ou pausada pode conceder XP.', 'error');
  }
  openModal(`<div class="modal-kicker">Controle do anfitrião</div><h2>Conceder experiência</h2><p class="modal-description">Recompensa para <strong>${esc(character.name || 'Aventureiro')}</strong>. O banco valida sua função de anfitrião e calcula automaticamente o nível e os pontos de talento.</p><form class="form-stack" data-form="xp-award"><input type="hidden" name="character_id" value="${characterId}"><div class="field"><label for="xp-amount">EXPERIÊNCIA A CONCEDER</label><input id="xp-amount" name="amount" type="number" min="1" max="5000" value="50" required></div><div class="field"><label for="xp-reason">MOTIVO / ENCONTRO</label><input id="xp-reason" name="reason" maxlength="120" placeholder="Ex.: Vitória contra os saqueadores"></div><div id="xp-feedback"></div><div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Conceder XP</button></div></form>`, true);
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

async function rollCheckModal(characterId, attributeKey = 'forca') {
  const character = state.characters.find(item => item.id === characterId);
  if (!character) return showToast('Personagem não encontrado.', 'error');
  const characterClass = CLASS_OPTIONS.find(item => item.id === character.class_key) || CLASS_OPTIONS[0];
  const attrs = validateAttributes(character.attributes).valid ? character.attributes : characterClass.preset;
  let loadout = null;
  try {
    const invResult = await state.client.from('character_item_inventory_v12').select('item_key,is_equipped').eq('character_id', characterId).eq('is_equipped', true);
    if (invResult.error) throw invResult.error;
    const keys = (invResult.data || []).map(row => row.item_key);
    const catalogResult = keys.length ? await state.client.from('character_item_catalog_v12').select('item_key,attack_bonus,armor_bonus,attribute_bonus').in('item_key', keys) : { data: [], error: null };
    if (catalogResult.error) throw catalogResult.error;
    loadout = summarizeLoadout(invResult.data || [], catalogResult.data || []);
  } catch (error) { console.warn('Bônus de equipamento indisponíveis:', error); }
  state.rollDraft = { characterId, attributeKey, attributes: attrs, classKey: character.class_key, loadout };
  const gearBonus = equipmentAttributeBonus(loadout, attributeKey);
  const theme = localStorage.getItem('bpa.dice.theme.v1') || 'ixalan';
  openModal(`
    <div class="modal-kicker">Rolagem de dados · Teste de atributo</div>
    <h2>Realizar teste D20</h2>
    <p class="modal-description">A rolagem usa o modificador do atributo, bônus do equipamento (${gearBonus >= 0 ? '+' : ''}${gearBonus}) e, quando aplicável, a proficiência da classe. Um 20 natural é sucesso crítico; um 1 natural é falha crítica. <span id="roll-gear-bonus">Bônus do equipamento neste atributo: ${formatModifier(gearBonus)}.</span></p>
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

// Arte padrão distribuída junto do site. As imagens enviadas pelo usuário/anfitrião
// no Storage continuam podendo substituir estes padrões sem alterar a campanha.
const CLASS_ART_DEFAULTS = Object.fromEntries(CLASS_OPTIONS.map(item => [item.id, {
  profile: `./assets/classes/${item.id}/profile.jpg`,
  miniature: `./assets/classes/${item.id}/miniature.png`
}]));
function className(key) { return CLASS_OPTIONS.find(item => item.id === key)?.name || 'Aventureiro'; }
function classArtUrl(key, kind = 'profile') {
  // As artes oficiais fornecidas e distribuídas com o jogo são a fonte única das classes.
  return CLASS_ART_DEFAULTS[key]?.[kind] || './assets/miniatures/classes/warrior.png';
}
function portraitFor(key) { return classArtUrl(key, 'profile'); }
function miniatureFor(key) { return classArtUrl(key, 'miniature'); }
function getDisplayName() {
  return state.user?.user_metadata?.display_name || state.user?.email?.split('@')[0] || 'Aventureiro';
}

function createCampaignModal() {
  openModal(`
    <div class="modal-kicker">Formar uma companhia</div>
    <h2>Criar campanha</h2>
    <p class="modal-description">Você será o anfitrião. A campanha começa em uma sala de espera para que todos criem ou escolham seus personagens antes da aventura.</p>
    <form id="campaign-form" data-form="create-campaign" class="form-stack">
      <div class="field"><label for="campaign-title">NOME DA COMPANHIA</label><input id="campaign-title" name="title" maxlength="48" required placeholder="Ex.: Companhia da Aurora"></div>
      <div class="notice">Você também poderá criar sua ficha na sala de espera. O capítulo e a história serão apresentados pelo Mestre Virtual depois que todos estiverem prontos.</div>
      <div id="campaign-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Criar companhia</button></div>
    </form>
  `);
}
function joinCampaignModal() {
  openModal(`
    <div class="modal-kicker">Reunir-se à companhia</div>
    <h2>Entrar em uma campanha</h2>
    <p class="modal-description">Digite o código compartilhado pelo anfitrião. Você entrará na sala de espera e poderá criar sua ficha lá.</p>
    <form id="join-form" data-form="join-campaign" class="form-stack">
      <div class="field"><label for="invite-code">CÓDIGO DE CONVITE</label><input id="invite-code" name="code" required maxlength="20" placeholder="BPA-XXXXXXXX" autocapitalize="characters"></div>
      <div class="notice">Na sala de espera, você poderá criar, editar ou escolher um personagem antes de marcar Pronto.</div>
      <div id="join-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Entrar na sala de espera</button></div>
    </form>
  `);
}

function renderLanding() {
  app.innerHTML = `
    <section class="hero hero-v22">
      <div class="hero-ornament" aria-hidden="true"><span>✦</span></div>
      <div class="hero-copy">
        <div class="eyebrow">RPG cooperativo · Mestre Virtual</div>
        <h1>Batalha por Aethra<br><em>Uma companhia. Um destino.</em></h1>
        <p class="hero-description">Reúna seus amigos, crie seus personagens e descubra um mundo de fantasia. O Mestre Virtual apresenta a história, organiza as decisões e conduz os desafios para que todos possam jogar, mesmo sem experiência anterior em RPG.</p>
        <div class="hero-actions"><button class="button button-primary" data-action="auth-register">Cadastre-se</button><button class="button button-outline" data-action="auth-login">Entrar na plataforma</button><button class="button button-quiet" data-action="open-campaign-options">Acessar campanha</button></div>
        <p class="hero-footnote">✦ Salas cooperativas · Personagens salvos · História conduzida pela plataforma</p>
      </div>
    </section>
    <section class="lore-panel"><div class="eyebrow">A história de Aethra</div><h2>Um mundo à espera de novos heróis</h2><p>Há eras, uma guerra entre forças divinas e criaturas ancestrais mudou o destino dos reinos. A deusa que protegia Aethra foi capturada por um dragão antigo, e seu chamado atravessou fronteiras e gerações. Agora, aventureiros de diferentes origens são reunidos para investigar os sinais de uma ameaça que volta a despertar.</p><p>Suas escolhas determinarão quais aliados encontrarão, quais segredos descobrirão e que caminhos permanecerão abertos.</p></section>
    <section class="feature-grid" aria-label="Como funciona o jogo">
      <article class="feature-card"><div class="feature-icon">♜</div><h3>Crie sua companhia</h3><p>Entre por um código, prepare seu personagem e marque Pronto na sala de espera.</p></article>
      <article class="feature-card"><div class="feature-icon">✧</div><h3>O Mestre Virtual conduz</h3><p>A história aparece em etapas simples, com votações, rolagens e consequências compartilhadas.</p></article>
      <article class="feature-card"><div class="feature-icon">⚔</div><h3>Explore e enfrente desafios</h3><p>Converse com NPCs, descubra pistas, visite lojas e participe de combates por turnos.</p></article>
    </section>
    <section class="home-next-step"><div><div class="eyebrow">Comece sua aventura</div><h2>Você não precisa conhecer RPG para jogar.</h2><p>A plataforma explica cada etapa e informa quando votar, conversar ou rolar um dado.</p></div><button class="button button-primary" data-action="open-campaign-options">Ir para Campanha</button></section>
  `;
}

function renderLibrary() {
  const books = [
    ['♜','Bestiário','32 criaturas e chefes, seus tamanhos, características e regiões prováveis.','bestiario-aethra-v2.4.0.pdf'],
    ['♙','NPCs','12 personagens conhecidos de Aethra, suas funções, aparência e origem.','npcs-aethra-v2.4.0.pdf'],
    ['⚔','Classes','As oito classes, seus pontos fortes, limitações e ancestralidades indicadas.','classes-aethra-v2.4.0.pdf'],
    ['♜','Reinos','Os cinco grandes territórios, suas origens, lideranças e características.','reinos-aethra-v2.4.0.pdf'],
    ['✧','Raças','As cinco ancestralidades disponíveis para os aventureiros.','racas-aethra-v2.4.0.pdf'],
    ['▤','Plataforma','Manual ilustrado de acesso, campanhas, fichas, sessões e recursos.','manual-plataforma-aethra-v2.4.0.pdf']
  ];
  app.innerHTML = `<section class="page-heading"><div class="eyebrow">Biblioteca de Aethra</div><h1>Conhecimento para a companhia</h1><p>Consulte os volumes antes ou durante a aventura. Cada livro pode ser aberto em uma nova aba ou salvo em PDF.</p></section><section class="library-grid">${books.map(([icon,title,description,file])=>`<article class="library-card library-book-ready"><div class="library-icon">${icon}</div><div><h2>${title}</h2><p>${description}</p><a class="button button-primary button-small" href="./assets/library/${file}" target="_blank" rel="noopener">Abrir livro PDF</a></div></article>`).join('')}</section><div class="notice">Os volumes podem ser consultados sem sair da campanha. As informações narrativas reservadas do Mestre não fazem parte dos livros públicos.</div>`;
}

function renderDashboard() {
  const campaigns = state.campaigns.map(item => item.campaign).filter(Boolean);
  const uniqueCampaigns = [...new Map(campaigns.map(c => [c.id, c])).values()];
  app.innerHTML = `
    <div class="dashboard-head">
      <div><div class="eyebrow">Campanha</div><h1>Bem-vindo, ${esc(getDisplayName())}.</h1><p>Crie uma companhia ou entre em uma usando o código de convite.</p></div>
      <div class="dashboard-actions"><button class="button button-primary" data-action="create-campaign">＋ Criar campanha</button><button class="button button-outline" data-action="join-campaign">Entrar com código</button></div>
    </div>
    <div class="stats-row">
      <div class="stat-card"><small>Personagens</small><strong>${state.characters.length}</strong></div>
      <div class="stat-card"><small>Campanhas</small><strong>${uniqueCampaigns.length}</strong></div>
      <div class="stat-card"><small>Conexão</small><strong style="font-size:14px">${state.client ? 'Pronta' : 'Pendente'}</strong></div>
    </div>
    <div class="dashboard-grid">
      <section class="panel">
        <div class="panel-title"><div><h2>Minhas companhias</h2><small>Campanhas das quais você participa</small></div><span class="tag">${uniqueCampaigns.length} registrada(s)</span></div>
        ${uniqueCampaigns.length ? `<div class="card-list">${uniqueCampaigns.map(c => {
          const membership = state.campaigns.find(x => x.campaign_id === c.id);
          return `<article class="list-card"><div class="feature-icon">⚑</div><div class="list-card-main"><strong>${esc(c.title)}</strong><span>${membership?.role === 'host' ? 'Anfitrião' : 'Integrante'} · ${esc(c.code)} · ${formatDate(c.created_at)}</span></div><span class="tag ${c.status === 'active' ? 'tag-green' : 'tag-muted'}">${c.status === 'active' ? 'Ativa' : 'Sala aberta'}</span><div class="list-card-actions"><button class="button button-outline button-small" data-action="open-campaign" data-id="${c.id}">Abrir companhia</button></div></article>`;
        }).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">⚑</div><h3>Nenhuma campanha ainda</h3><p>Crie uma sala e convide seus amigos ou entre usando um código de convite.</p><button class="button button-primary button-small" data-action="create-campaign">Criar primeira campanha</button></div>`}
      </section>
      <section class="panel">
        <div class="panel-title"><div><h2>Seus aventureiros</h2><small>Fichas pessoais</small></div><button class="button button-outline button-small" data-action="create-character">＋ Novo</button></div>
        ${state.characters.length ? `<div class="card-list">${state.characters.map(c => { const locked=state.campaigns.some(m=>m.character_id===c.id && m.campaign?.status!=='lobby'); return `<article class="list-card character-list-card"><img src="${portraitFor(c.class_key)}" alt="Retrato de ${esc(c.name)}"><div class="list-card-main"><strong>${esc(c.name)}</strong><span>${esc(className(c.class_key))} · Nível ${c.level}</span></div><span class="tag">Nv. ${c.level}</span><div class="list-card-actions"><button class="button button-outline button-small" data-action="character-sheet" data-id="${c.id}">Ficha</button><button class="button button-quiet button-small" data-action="edit-character" data-id="${c.id}" ${locked?'disabled title="Ficha bloqueada enquanto participa de campanha iniciada"':''}>${locked?'Ficha bloqueada':'Editar'}</button></div></article>`; }).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">♙</div><h3>Sua história começa aqui</h3><p>Crie o primeiro personagem para poder iniciar ou entrar em uma campanha.</p><button class="button button-primary button-small" data-action="create-character">Criar personagem</button></div>`}
      </section>
    </div>
    <div class="section-heading"><div><h2>Recursos da sua aventura</h2><p>Todos os módulos compartilham o progresso da mesma campanha.</p></div></div>
    <section class="feature-grid">
      <article class="feature-card"><div class="feature-icon">⌖</div><h3>Exploração e missões</h3><p>Descubra lugares, converse com NPCs, investigue pistas e conclua objetivos.</p></article>
      <article class="feature-card"><div class="feature-icon">⚔</div><h3>Combates por turnos</h3><p>Use habilidades, dados e miniaturas para enfrentar monstros e chefes.</p></article>
      <article class="feature-card"><div class="feature-icon">⚒</div><h3>Lojas, forja e evolução</h3><p>Encontre equipamentos, fabrique itens, ganhe experiência e suba de nível.</p></article>
    </section>
    <p style="margin-top:20px"><a class="dice-lab-link" href="./dados.html">Abrir laboratório de dados 3D</a></p>
  `;
}

function missionStatusLabel(status) {
  return ({ available: 'Disponível', active: 'Em andamento', completed: 'Concluída', failed: 'Falhou' })[status] || 'Disponível';
}

function currentExplorationMap() {
  const key = state.explorationStatus?.active_map_key || 'estrada-de-eldoria';
  return state.explorationMaps.find(item => item.key === key) || state.explorationMaps[0] || null;
}
function explorationMemberCharacter() {
  return state.members.find(member => member.user_id === state.user?.id)?.character_id || null;
}
function renderExplorationPanel() {
  if (!state.activeCampaign || !state.storyStatus?.started) return '';
  const campaign = state.activeCampaign;
  const isHost = campaign.created_by === state.user.id;
  if (state.explorationError) {
    return `<section class="panel exploration-panel"><div class="panel-title"><div><div class="eyebrow">Exploração · v1.7.0</div><h2>O mundo aguarda configuração</h2></div><span class="tag">Sistema de exploração</span></div><div class="notice error">${esc(state.explorationError.message || 'Não foi possível carregar a exploração.')}<br>Execute <code>supabase/migration-v1.4.0.sql</code> e, em seguida, o SQL privado de NPCs fornecido separadamente no Supabase. Atualize a sala.</div></section>`;
  }
  if (!state.explorationStatus?.started) {
    return `<section class="panel exploration-panel"><div class="eyebrow">Exploração do mundo</div><h2>Preparando os caminhos de Aethra…</h2><p class="muted-copy">O cenário e os pontos de interesse serão sincronizados com a companhia.</p></section>`;
  }
  const map = currentExplorationMap();
  if (!map) return '';
  const explorationState = state.explorationStatus.state || {};
  const discovered = new Set(explorationState.discovered_points || []);
  const revealed = Array.isArray(explorationState.revealed_markers) ? explorationState.revealed_markers : [];
  const markers = [...(map.markers || []), ...revealed.filter(item => !map.markers.some(marker => marker.key === item.key))];
  const markerButtons = markers.map(marker => `<button class="exploration-marker ${discovered.has(marker.key) ? 'is-discovered' : ''}" style="left:${Number(marker.x)}%;top:${Number(marker.y)}%" data-action="open-map-point" data-point-key="${esc(marker.key)}" title="${esc(marker.title)}"><span>${esc(marker.icon || '⌕')}</span><small>${esc(marker.title)}</small></button>`).join('');
  const discoveredN = discovered.size;
  const npcTalked = new Set(explorationState.npc_talked || []);
  const npcs = state.explorationNpcs.filter(npc => npc.mapKey === map.key);
  const npcCards = npcs.map(npc => {
    const relation = getNpcRelationship(explorationState, npc.key);
    const trustLabel = relation.trust >= 30 ? 'Confiança alta' : relation.trust >= 8 ? 'Confiança crescente' : relation.trust <= -10 ? 'Desconfiança' : 'Conhecendo a companhia';
    const shopInfo = state.economyCatalog.shops.find(shop => shop.npcKey === npc.key);
    const shopButton = shopInfo ? `<button class="button button-outline button-small" data-action="visit-shop" data-npc-key="${esc(npc.key)}">${esc(shopInfo.buttonLabel)}</button>` : '';
    return `<article class="exploration-npc-card"><img class="exploration-npc-miniature" src="${esc(npc.miniature || npc.portrait)}" alt="Miniatura de ${esc(npc.name)}" loading="lazy"><div class="exploration-npc-copy"><span class="eyebrow">${esc(npc.role)}</span><strong>${esc(npc.name)}</strong><small>${esc(npc.faction || npc.location)}</small><p>${esc(npc.publicInfo)}</p><div class="npc-trust-inline"><span>${esc(trustLabel)}</span><strong>${relation.trust}/100</strong></div><div class="npc-trust-track"><i style="width:${Math.max(0,Math.min(100,(relation.trust+100)/2))}%"></i></div><div class="exploration-npc-actions"><button class="button button-primary button-small" data-action="npc-talk" data-npc-key="${esc(npc.key)}">${npcTalked.has(npc.key) ? 'Retomar conversa' : 'Conversar'}</button>${shopButton}${isHost ? `<button class="button button-quiet button-small" data-action="npc-master-notes" data-npc-key="${esc(npc.key)}">Notas do Mestre</button>` : ''}</div></div></article>`;
  }).join('');
  const npcJournal = buildNpcJournal(explorationState);
  const questRows = npcJournal.quests.map(quest => `<article class="npc-journal-entry"><span class="tag">Missão secundária</span><strong>${esc(quest.title)}</strong><small>Origem: ${esc(quest.npc_name || 'NPC')} · ${esc(quest.status === 'active' ? 'Em andamento' : quest.status)}</small><p>${esc(quest.description)}</p></article>`).join('');
  const discoveryRows = npcJournal.discoveries.map(item => `<article class="npc-journal-entry"><span class="tag">Pista descoberta</span><strong>${esc(item.title)}</strong><small>${esc(item.npc_name || 'NPC')} · ${esc(state.explorationMaps.find(m => m.key === item.map_key)?.name || 'Aethra')}</small><p>${esc(item.description)}</p></article>`).join('');
  const markerList = markers.map(marker => `<button class="exploration-point-row" data-action="open-map-point" data-point-key="${esc(marker.key)}"><span class="exploration-point-icon">${esc(marker.icon || '⌕')}</span><span><strong>${esc(marker.title)}</strong><small>${discovered.has(marker.key) ? 'Investigado' : esc(marker.kind || 'Ponto de interesse')}</small></span><span class="exploration-point-arrow">›</span></button>`).join('');
  const recentEvents = (state.explorationStatus.events || []).slice(0,4).map(event => `<li><span>${esc(event.payload?.message || event.payload?.title || (event.event_type === 'npc_choice_v16' ? `${event.payload?.npc_name || 'NPC'}: ${event.payload?.label || 'diálogo registrado'}` : event.event_type === 'npc_dialogue' ? 'Conversa com NPC' : event.event_type === 'map_changed' ? 'Cenário alterado' : 'Investigação realizada'))}</span><small>${formatDate(event.created_at)}</small></li>`).join('');
  return `<section class="panel exploration-panel">
    <div class="exploration-heading"><div><div class="eyebrow">Mestre Virtual · mundo vivo</div><h2>Exploração e Interação</h2><p>Observe, examine e procure sinais. As descobertas e os resultados de D20 ficam registrados para toda a companhia.</p></div><div class="exploration-heading-actions"><span class="tag tag-green">${discoveredN} descoberta(s)</span>${isHost ? `<button class="button button-outline button-small" data-action="select-exploration-map">Trocar cenário</button>` : ''}</div></div>
    <div class="exploration-map-title"><div><span class="tag">${esc(map.category)}</span><h3>${esc(map.name)}</h3><p>${esc(map.description)}</p></div><div class="exploration-scale"><strong>${Number(map.grid?.columns || 32)} × ${Number(map.grid?.rows || 18)}</strong><small>células · ${Number(map.grid?.metersPerCell || 1.5).toLocaleString('pt-BR')} m/célula</small></div></div>
    <div class="exploration-map-stage"><img src="${esc(map.image)}" alt="Mapa de ${esc(map.name)}" loading="lazy">${markerButtons}<div class="exploration-map-caption"><span>${esc(map.name)}</span><span>Selecione um marcador para interagir</span></div></div>
    <div class="exploration-toolbar"><button class="button button-primary" data-action="search-exploration-area">⌕ Procurar pistas ocultas</button><span>As buscas usam Percepção ou Investigação e podem revelar novos marcadores.</span></div>
    <div class="exploration-lower-grid"><section><div class="panel-title"><div><h3>Pontos do cenário</h3><small>Referências permanentes e descobertas</small></div></div><div class="exploration-point-list">${markerList || '<p class="muted-copy">Nenhum ponto cadastrado neste cenário.</p>'}</div></section><section><div class="panel-title"><div><h3>Registro de exploração</h3><small>Acontecimentos recentes da companhia</small></div></div><ol class="exploration-event-list">${recentEvents || '<li><span>Nenhuma investigação registrada ainda.</span></li>'}</ol></section></div>
    <section class="exploration-npcs"><div class="panel-title"><div><h3>Personagens neste local</h3><small>Converse, desenvolva confiança e descubra novas possibilidades</small></div></div><div class="exploration-npc-grid">${npcCards || '<p class="muted-copy">Nenhum NPC cadastrado neste cenário.</p>'}</div></section>
    <section class="npc-journal"><div class="panel-title"><div><h3>Caderno de descobertas e pedidos</h3><small>${npcJournal.activeQuestCount} missão(ões) recebida(s) · ${npcJournal.discoveries.length} pista(s) de NPC</small></div></div><div class="npc-journal-grid"><div><h4>Pedidos da companhia</h4>${questRows || '<p class="muted-copy">Nenhum pedido de NPC registrado ainda.</p>'}</div><div><h4>Pistas anotadas</h4>${discoveryRows || '<p class="muted-copy">Ainda não há pistas descobertas em conversas.</p>'}</div></div></section>
  </section>`;
}
function findExplorationMarker(pointKey) {
  const map = currentExplorationMap();
  if (!map) return null;
  const hidden = state.explorationStatus?.state?.revealed_markers || [];
  return [...(map.markers || []), ...hidden].find(item => item.key === pointKey) || null;
}
async function openExplorationPointModal(pointKey) {
  const marker=findExplorationMarker(pointKey);
  if(!marker) throw new Error('Este ponto não está disponível no cenário atual.');
  if(!state.activeCampaign || state.activeCampaign.status!=='active') throw new Error('A campanha precisa estar ativa para propor uma interação.');
  const {error}=await state.client.rpc('bpa_v22_create_map_proposal',{p_campaign_id:state.activeCampaign.id,p_map_key:state.explorationStatus?.active_map_key,p_point_key:pointKey});
  if(error) throw error;
  await refreshMapProposalStatus(state.activeCampaign.id);
  showToast(`Proposta para acessar ${marker.title} enviada à companhia.`);
}

async function refreshMapProposalStatus(campaignId){
  state.mapProposalStatus=null;
  const {data,error}=await state.client.rpc('bpa_v22_get_map_proposal',{p_campaign_id:campaignId});
  if(error){console.warn('Proposta do mapa:',error);return;}
  state.mapProposalStatus=data||null;
  maybeShowMapProposalPopup();
}

function maybeShowMapProposalPopup(){
  const data=state.mapProposalStatus; const p=data?.proposal;
  if(!p || !state.activeCampaign) return;
  if(p.status==='approval' && p.proposer_id===state.user?.id) {
    // O jogador que clicou no ponto já manifestou interesse; sua aprovação é registrada no servidor.
    // Ele não precisa receber uma janela pedindo que aprove a própria proposta.
    return;
  }
  if(['resolved','rejected'].includes(p.status)){
    const key=`${p.id}:${p.status}`; if(state.lastMapPopupKey===key)return; state.lastMapPopupKey=key;
    const result=p.result||{};
    openModal(`<div class="modal-kicker">Mestre Virtual · exploração</div><h2>${esc(p.point_title)}</h2><div class="notice ${p.status==='resolved'?'':'error'}">${esc(result.message|| (p.status==='resolved'?'A companhia concluiu a interação.':'A companhia decidiu não acessar este ponto.'))}</div><div class="modal-actions"><button class="button button-primary" data-action="close-modal">Continuar</button></div>`);
    return;
  }
  const key=`${p.id}:${p.status}:${JSON.stringify(data.approval_counts||{})}:${JSON.stringify(data.action_counts||{})}:${data.my_approval||''}:${data.my_action||''}`;
  if(state.lastMapPopupKey===key)return; state.lastMapPopupKey=key;
  const memberCount=Number(data.member_count||state.members.length||1);
  if(p.status==='approval'){
    const yes=Number(data.approval_counts?.approve||0), no=Number(data.approval_counts?.deny||0);
    openModal(`<div class="modal-kicker">Mestre Virtual · proposta de interação</div><h2>${esc(p.point_title)}</h2><p class="modal-description">${esc(p.proposer_name||'Um jogador')} deseja acessar este ponto do cenário. Você concorda?</p><div class="map-vote-counters"><span>Concordo <b>${yes}</b></span><span>Nego <b>${no}</b></span></div>${data.my_approval?`<div class="notice">Seu voto foi registrado: ${data.my_approval==='approve'?'concordo':'nego'}.</div>`:`<div class="modal-actions"><button class="button button-primary" data-action="map-proposal-vote" data-vote-kind="approval" data-vote-value="approve">Concordo</button><button class="button button-outline" data-action="map-proposal-vote" data-vote-kind="approval" data-vote-value="deny">Nego</button></div>`}<small class="field-hint">A proposta é aprovada quando mais da metade dos jogadores ativos concorda.</small>`,true);
  } else if(p.status==='action_vote'){
    const counts=data.action_counts||{};
    const options=(p.action_options||[]).map(o=>`<button class="story-popup-option ${data.my_action===o.key?'selected':''}" data-action="map-proposal-vote" data-vote-kind="action" data-vote-value="${esc(o.key)}"><span><strong>${esc(o.label||o.key)}</strong></span><b class="vote-count-badge">${Number(counts[o.key]||0)}</b></button>`).join('');
    openModal(`<div class="modal-kicker">Mestre Virtual · ação da companhia</div><h2>${esc(p.point_title)}</h2><p class="modal-description">A companhia aprovou o acesso. O que desejam fazer?</p><div class="story-popup-options">${options}</div><small class="field-hint">Cada integrante pode escolher uma ação. A opção com mais votos será executada.</small>`,true);
  } else if(p.status==='action_tie'){
    const counts=data.action_counts||{};const vals=Object.values(counts).map(Number);const max=Math.max(0,...vals);
    const options=(p.action_options||[]).filter(o=>Number(counts[o.key]||0)===max).map(o=>`<button class="story-popup-option" data-action="map-proposal-host-tie" data-vote-value="${esc(o.key)}"><span><strong>${esc(o.label||o.key)}</strong></span><b class="vote-count-badge">${Number(counts[o.key]||0)}</b></button>`).join('');
    const host=state.activeCampaign.created_by===state.user.id;
    openModal(`<div class="modal-kicker">Mestre Virtual · decisão de empate</div><h2>${esc(p.point_title)}</h2><p>As ações receberam a mesma quantidade de votos. ${host?'Como anfitrião, escolha qual será realizada.':'Aguardando o anfitrião resolver o empate.'}</p>${host?`<div class="story-popup-options">${options}</div>`:''}`,true);
  }
}

async function openCombatBoardModal(){
  const panel=renderCombatPanel();
  if(!panel) return;
  openModal(`<div class="combat-board-modal-head"><div><div class="eyebrow">Batalha por Aethra · tabuleiro compartilhado</div><h2>Combate da companhia</h2></div><button class="button button-quiet button-small" data-action="close-modal">Fechar tabuleiro</button></div>${panel}`,true);
  modalRoot.classList.add('combat-open');
}
function openExplorationMapModal() {
  if (state.activeCampaign?.created_by !== state.user?.id) throw new Error('Somente o anfitrião pode trocar o cenário compartilhado.');
  const options = state.explorationMaps.map(map => `<button class="exploration-map-choice ${map.key === state.explorationStatus?.active_map_key ? 'current' : ''}" data-action="set-exploration-map" data-map-key="${esc(map.key)}"><img src="${esc(map.image)}" alt=""><span><strong>${esc(map.name)}</strong><small>${esc(map.category)} · ${esc(map.description.slice(0,105))}…</small></span>${map.key === state.explorationStatus?.active_map_key ? '<em>Atual</em>' : ''}</button>`).join('');
  openModal(`<div class="modal-kicker">Controle do anfitrião</div><h2>Escolher cenário</h2><p class="modal-description">A mudança de mapa é sincronizada com todos os integrantes da companhia.</p><div class="exploration-map-choice-list">${options}</div>`, true);
}
function openNpcDialogueModal(npc) {
  const explorationState = state.explorationStatus?.state || {};
  const relation = getNpcRelationship(explorationState, npc.key);
  const dialogue = state.npcDialogueCatalog.npcs.find(item => item.key === npc.key);
  const options = dialogue?.options || [];
  const optionHtml = options.map(option => {
    const status = getDialogueOptionStatus(option, relation);
    const locked = !status.available;
    const method = option.skill ? `Teste D20 · ${option.skill} · CD ${option.dc}` : (option.hasQuest ? 'Pedido / missão' : 'Conversa');
    return `<button class="npc-dialogue-option ${locked ? 'is-locked' : ''}" data-action="npc-choice" data-npc-key="${esc(npc.key)}" data-choice-key="${esc(option.key)}" ${locked ? 'disabled' : ''}><span class="npc-dialogue-option-copy"><strong>${esc(option.label)}</strong><small>${esc(option.prompt)}</small><em>${esc(locked ? status.reason : method)}</em></span><span class="npc-dialogue-option-arrow">${locked ? '⌑' : '›'}</span></button>`;
  }).join('');
  const trustPercent=Math.max(0,Math.min(100,(relation.trust+100)/2));
  const publicDetails = `<details class="npc-dialogue-public-details"><summary>Conheça melhor este personagem</summary><div><strong>Espécie e idade aparente</strong><p>${esc(npc.species || 'Não informado.')}</p><strong>Aparência</strong><p>${esc(npc.appearance || 'Não informada.')}</p><strong>Serviços e interações</strong><p>${esc(npc.services || 'Nenhum serviço cadastrado.')}</p><strong>Identificadores</strong><p>${esc(Array.isArray(npc.tags) ? npc.tags.join(' · ') : '')}</p></div></details>`;
  openModal(`<div class="npc-dialogue-head"><img class="npc-dialogue-miniature" src="${esc(npc.miniature || npc.portrait)}" alt="Miniatura de ${esc(npc.name)}"><div><div class="modal-kicker">${esc(npc.role)} · ${esc(npc.faction || '')}</div><h2>${esc(npc.name)}</h2><small>${esc(npc.location)}</small><div class="npc-trust-inline npc-trust-modal"><span>Confiança</span><strong>${relation.trust}/100</strong></div><div class="npc-trust-track"><i style="width:${trustPercent}%"></i></div></div></div><div class="npc-dialogue-quote">“${esc(npc.openingDialogue)}”</div>${publicDetails}<h3>Escolha como conversar</h3><p class="modal-description">Suas decisões afetam a relação com este personagem. Algumas conversas exigem testes D20; assuntos delicados podem depender da confiança conquistada. Cada assunto pode ser abordado uma única vez nesta versão.</p><div class="npc-dialogue-options">${optionHtml || '<p class="muted-copy">Este personagem ainda não possui tópicos de conversa cadastrados.</p>'}</div><div class="modal-actions"><button class="button button-outline" data-action="close-modal">Encerrar conversa</button></div>`, true);
}
function openNpcDialogueResultModal(npc, result) {
  const relation = getNpcRelationship(state.explorationStatus?.state || {}, npc.key);
  const change = Number(result.trust_delta || 0);
  const trustText = change === 0 ? 'A relação permaneceu estável.' : `${change > 0 ? 'Confiança aumentou' : 'Confiança diminuiu'} em ${Math.abs(change)} ponto(s).`;
  const discovery = result.discovery && result.discovery.key ? `<div class="npc-outcome-note"><span class="tag">Nova pista</span><strong>${esc(result.discovery.title)}</strong><p>${esc(result.discovery.description)}</p></div>` : '';
  const quest = result.quest && result.quest.key ? `<div class="npc-outcome-note quest"><span class="tag">Missão recebida</span><strong>${esc(result.quest.title)}</strong><p>${esc(result.quest.description)}</p></div>` : '';
  const roll = result.roll ? `<div class="exploration-result ${result.success ? 'success' : 'failure'}"><strong>${result.success ? 'Teste bem-sucedido' : 'Teste não alcançou a CD'}</strong><p>${esc(result.roll.character_name)} · D20 ${result.roll.natural} ${result.roll.bonus >= 0 ? '+' : ''}${result.roll.bonus} = ${result.roll.total} / CD ${result.roll.dc}</p></div>` : '';
  openModal(`<div class="modal-kicker">Resposta de ${esc(npc.name)}</div><h2>${esc(result.label || 'Conversa concluída')}</h2><div class="npc-dialogue-quote">“${esc(result.response || 'O personagem responde com cautela.')}”</div>${roll}<div class="npc-relationship-result"><strong>Confiança: ${relation.trust}/100</strong><span>${esc(trustText)}</span></div>${discovery}${quest}<div class="modal-actions"><button class="button button-primary" data-action="npc-reopen" data-npc-key="${esc(npc.key)}">Continuar conversando</button><button class="button button-outline" data-action="close-modal">Encerrar conversa</button></div>`, true);
}
function openNpcMasterNotesModal(npc, notes) {
  openModal(`<div class="modal-kicker">Conteúdo reservado · somente anfitrião</div><h2>${esc(npc.name)} — Notas do Mestre</h2><div class="npc-private-note"><strong>Personalidade</strong><p>${esc(notes.personality)}</p></div><div class="npc-private-note"><strong>Voz e maneira de falar</strong><p>${esc(notes.voice)}</p></div><div class="npc-private-note"><strong>Motivação / objetivo</strong><p>${esc(notes.goal)}</p></div><div class="npc-private-note secret"><strong>Segredo — não revelar espontaneamente</strong><p>${esc(notes.secret)}</p></div><div class="npc-private-note"><strong>Como conquistar confiança</strong><p>${esc(notes.trust_guide)}</p></div><div class="modal-actions"><button class="button button-primary" data-action="close-modal">Fechar notas</button></div>`, true);
}
async function refreshExplorationStatus(campaignId) {
  state.explorationStatus = null;
  if (!state.explorationMaps.length || !state.explorationNpcs.length) {
    state.explorationError = state.explorationError || new Error('Os catálogos locais de mapas e NPCs não foram carregados.');
    return;
  }
  state.explorationError = null;
  if (!state.storyStatus?.started) { state.explorationStatus = { started: false }; return; }
  const { data, error } = await state.client.rpc('bpa_get_exploration_status_v14', { p_campaign_id: campaignId });
  if (error) { state.explorationError = error; return; }
  state.explorationStatus = data || { started: false };
}
async function refreshCombatStatus(campaignId) {
  state.combatError = null;
  const { data, error } = await state.client.rpc('bpa_get_combat_status_v15', { p_campaign_id: campaignId });
  if (error) {
    state.combatStatus = null;
    state.combatError = error;
    return;
  }
  state.combatStatus = data || { started: false, status: 'none' };
  if(state.combatStatus?.started && state.combatStatus?.status==='active' && state.activeCampaign?.status==='active'){
    const key=`${campaignId}:${state.combatStatus.state?.round||1}:${state.combatStatus.state?.current_turn_index||0}`;
    if(modalRoot.classList.contains('combat-open') || state.lastCombatModalKey!==key){state.lastCombatModalKey=key; openCombatBoardModal();}
  } else if(state.combatStatus?.status!=='active') state.lastCombatModalKey=null;
}


async function refreshCombatHelpRequests(campaignId) {
  state.combatHelpRequests = [];
  state.combatHelpError = null;
  if (!state.client || !campaignId) return;
  const { data, error } = await state.client.rpc('bpa_v22_get_combat_help_requests', { p_campaign_id: campaignId });
  if (error) { state.combatHelpError = error; console.warn('Pedidos de ajuda durante o combate:', error); return; }
  state.combatHelpRequests = Array.isArray(data) ? data : [];
  const answered = state.combatHelpRequests.find(item => item.status === 'answered' && item.requester_id === state.user?.id && item.response_text);
  if (answered) {
    const key = `${answered.id}:${answered.answered_at || answered.response_text}`;
    if (state.skipNextCombatHelpPopup) { state.skipNextCombatHelpPopup = false; state.lastCombatHelpPopupKey = key; }
    else if (state.lastCombatHelpPopupKey !== key) {
      const content = `<div class="modal-kicker">Mestre Virtual · resposta à sua solicitação</div><h2>O Mestre respondeu</h2><p>${esc(answered.response_text)}</p>`;
      if (modalRoot.classList.contains('combat-open')) {
        const card = modalRoot.querySelector('.modal-card');
        if (card && !card.querySelector('.combat-floating-help-response')) {
          const floating = document.createElement('section'); floating.className = 'combat-floating-help-response'; floating.dataset.helpId = answered.id;
          floating.innerHTML = content + `<button class="combat-floating-close" type="button" data-action="dismiss-combat-help-popup" aria-label="Fechar resposta">×</button>`;
          card.append(floating); state.lastCombatHelpPopupKey = key;
        }
      } else if (!modalRoot.classList.contains('open')) {
        state.lastCombatHelpPopupKey = key;
        openModal(`${content}<div class="modal-actions"><button class="button button-primary" data-action="close-modal">Entendi</button></div>`);
      }
    }
  }
}

function openCombatHelpModal() {
  if (!state.combatStatus?.started || state.combatStatus.status !== 'active') throw new Error('A ajuda ao Mestre está disponível durante um combate ativo.');
  openModal(`<div class="modal-kicker">Mestre Virtual · ajuda durante o combate</div><h2>O que seu personagem deseja tentar?</h2><p class="modal-description">Descreva sua ideia. O anfitrião verá o pedido e poderá responder com uma condição especial, uma rolagem ou uma orientação.</p><form class="form-stack" data-form="combat-help"><label class="field"><span>DESCREVA SUA IDEIA</span><textarea name="request_text" rows="4" minlength="4" maxlength="400" required placeholder="Ex.: Quero derrubar uma coluna para bloquear a passagem dos monstros."></textarea></label><div class="notice">O pedido será visível apenas para você e para o anfitrião.</div><div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Enviar pedido ao Mestre</button></div></form>`);
}

function openCombatHelpResponseModal(requestId) {
  const request = state.combatHelpRequests.find(item => item.id === requestId);
  if (!request) throw new Error('Pedido de ajuda não encontrado. Atualize o tabuleiro.');
  openModal(`<div class="modal-kicker">Central do Mestre · pedido de ajuda</div><h2>${esc(request.character_name || 'Aventureiro')}</h2><div class="notice">${esc(request.request_text)}</div><form class="form-stack" data-form="combat-help-response"><input type="hidden" name="request_id" value="${esc(request.id)}"><input type="hidden" name="target_user_id" value="${esc(request.requester_id)}"><label class="field"><span>RESPOSTA DO MESTRE VIRTUAL</span><textarea name="response_text" rows="4" maxlength="800" minlength="2" required placeholder="Explique a condição, teste ou consequência que será aplicada."></textarea></label><details class="combat-help-test-fields"><summary>Solicitar uma rolagem de dados (opcional)</summary><label class="field"><span>INSTRUÇÃO QUE O JOGADOR RECEBERÁ</span><textarea name="roll_instruction" rows="2" maxlength="500" placeholder="Ex.: Você tenta atingir o ponto vital. Role Sorte para descobrir se consegue."></textarea></label><div class="form-row"><label class="field"><span>DADO</span><select name="die_sides"><option>4</option><option>6</option><option>8</option><option>10</option><option>12</option><option selected>20</option><option>100</option></select></label><label class="field"><span>DIFICULDADE / CD</span><input type="number" name="difficulty" min="1" max="100" value="10"></label></div><div class="form-row"><label class="field"><span>ATRIBUTO</span><select name="attribute_label"><option>Força</option><option>Destreza</option><option>Constituição</option><option>Inteligência</option><option>Sabedoria</option><option>Carisma</option><option selected>Sorte</option></select></label><label class="field"><span>PERÍCIA (OPCIONAL)</span><input name="skill_label" maxlength="50" placeholder="Ex.: Atletismo"></label></div><small class="field-hint">A rolagem será enviada em segredo somente ao jogador que pediu ajuda.</small></details><div class="modal-actions"><button class="button button-quiet" type="button" data-action="combat-help-dismiss" data-request-id="${esc(request.id)}">Arquivar pedido</button><button class="button button-primary" type="submit">Enviar resposta ao jogador</button></div></form>`);
}

async function submitCombatHelp(form) {
  const formData = new FormData(form);
  const message = String(formData.get('request_text') || '').trim();
  const { error } = await state.client.rpc('bpa_v22_request_combat_help', { p_campaign_id: state.activeCampaign.id, p_message: message });
  if (error) throw error;
  closeModal();
  state.lastCombatModalKey = null;
  await fetchCampaignData(state.activeCampaign.id);
  showToast('Seu pedido foi enviado somente ao anfitrião.');
}

async function submitCombatHelpResponse(form) {
  const formData = new FormData(form);
  const requestId = String(formData.get('request_id') || '');
  const targetUserId = String(formData.get('target_user_id') || '');
  const response = String(formData.get('response_text') || '').trim();
  const rollInstruction = String(formData.get('roll_instruction') || '').trim();
  const asksRoll = Boolean(rollInstruction);
  const { error } = await state.client.rpc('bpa_v22_respond_combat_help_full', {
    p_request_id: requestId, p_response: response, p_roll_instruction: rollInstruction || null,
    p_die_sides: Number(formData.get('die_sides') || 20), p_difficulty: Number(formData.get('difficulty') || 10),
    p_attribute_label: String(formData.get('attribute_label') || 'Sorte'),
    p_skill_label: String(formData.get('skill_label') || '').trim() || null
  });
  if (error) throw error;
  if (asksRoll) state.skipNextCombatHelpPopup = true;
  closeModal();
  state.lastCombatModalKey = null;
  await fetchCampaignData(state.activeCampaign.id);
  showToast(asksRoll ? 'Resposta enviada e rolagem secreta solicitada ao jogador.' : 'Resposta enviada em particular ao jogador.');
}

async function dismissCombatHelp(requestId) {
  const { error } = await state.client.rpc('bpa_v22_respond_combat_help', { p_request_id: requestId, p_response: null, p_dismiss: true });
  if (error) throw error;
  closeModal();
  state.lastCombatModalKey = null;
  await fetchCampaignData(state.activeCampaign.id);
  showToast('Pedido arquivado.');
}

function combatEncounterForKey(key) {
  return state.combatCatalog.encounters.find(item => item.key === key) || null;
}

function openCombatEncountersModal() {
  const campaign = state.activeCampaign;
  if (!campaign || campaign.created_by !== state.user?.id) throw new Error('Somente o anfitrião pode preparar encontros.');
  if (campaign.status !== 'active') throw new Error('Abra a sessão da campanha antes de iniciar um encontro.');
  const map = currentExplorationMap();
  const encounters = state.combatCatalog.encounters.filter(item => item.mapKey === map?.key);
  if (!encounters.length) {
    openModal(`<div class="modal-kicker">Preparação de encontro</div><h2>Nenhum encontro neste mapa</h2><p class="modal-description">Ainda não há um encontro preparado para ${esc(map?.name || 'este cenário')}. Troque para um cenário com encontro cadastrado ou avance para uma próxima atualização.</p>`);
    return;
  }
  const cards = encounters.map(item => `<article class="combat-encounter-choice"><div><span class="tag">Ameaça ${esc(threatLabel(item.threat))}</span><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p><small>Grupo recomendado: ${item.recommendedParty} aventureiro(s)</small></div><button class="button button-primary button-small" data-action="start-combat" data-encounter-key="${esc(item.key)}">Iniciar</button></article>`).join('');
  openModal(`<div class="modal-kicker">Controle do anfitrião · Mestre Virtual</div><h2>Escolher encontro</h2><p class="modal-description">Os inimigos terão iniciativa própria, priorizarão aventureiros vulneráveis e ativarão habilidades especiais. Chefes mudam de fase quando perdem vida. O progresso será sincronizado e salvo no Supabase.</p><div class="combat-encounter-list">${cards}</div>`, true);
}

async function startCombat(encounterKey) {
  if (!state.activeCampaign) throw new Error('Abra uma campanha antes de iniciar um encontro.');
  const result = await state.client.rpc('bpa_start_combat_v15', { p_campaign_id: state.activeCampaign.id, p_encounter_key: encounterKey });
  if (result.error) throw result.error;
  closeModal();
  await refreshCombatStatus(state.activeCampaign.id);
  render();
  showToast('Encontro iniciado. A inteligência de combate assumiu os turnos dos inimigos.');
}

async function performCombatAction(action, targetId = null, abilityKey = null) {
  if (!state.activeCampaign) throw new Error('Nenhuma campanha aberta.');
  const { error } = await state.client.rpc('bpa_combat_player_action_v15', {
    p_campaign_id: state.activeCampaign.id, p_action: action, p_target_id: targetId, p_ability_key: abilityKey
  });
  if (error) throw error;
  await refreshCombatStatus(state.activeCampaign.id);
  render();
}

async function claimCombatRewards() {
  if (!state.activeCampaign) throw new Error('Nenhuma campanha aberta.');
  const { data, error } = await state.client.rpc('bpa_claim_combat_rewards_v15', { p_campaign_id: state.activeCampaign.id });
  if (error) throw error;
  await refreshCombatStatus(state.activeCampaign.id);
  render();
  showToast(`Recompensas distribuídas: ${data.xp_per_character} XP e ${data.gold_per_character} moedas por personagem.`);
}

function renderCombatPanel() {
  if (!state.activeCampaign || !state.storyStatus?.started || !state.explorationStatus?.started) return '';
  const campaign = state.activeCampaign;
  const isHost = campaign.created_by === state.user.id;
  if (state.combatError) {
    return `<section class="panel combat-panel"><div class="panel-title"><div><div class="eyebrow">Etapa 1.5 · Combate</div><h2>Combates aguardando configuração</h2></div><span class="tag">v1.5.0</span></div><div class="notice error">O módulo de combate ainda não está disponível no banco. Execute <code>supabase/migration-v1.5.0.sql</code> no projeto Batalha por Aethra e recarregue a sala.</div></section>`;
  }
  const result = state.combatStatus || { started: false, status: 'none' };
  if (!result.started) {
    const map = currentExplorationMap();
    const available = state.combatCatalog.encounters.some(item => item.mapKey === map?.key);
    return `<section class="panel combat-panel combat-ready-panel"><div class="combat-panel-heading"><div><div class="eyebrow">Etapa 1.5 · Encontros e inteligência de combate</div><h2>Confrontos de Aethra</h2><p>Monstros têm perfis táticos; chefes possuem fases especiais; eventos ambientais podem alterar a batalha a cada rodada.</p></div><span class="tag">${state.combatCatalog.monsters.length} criaturas</span></div><div class="combat-ready-body"><div><strong>${esc(map?.name || 'Cenário atual')}</strong><small>${available ? 'Há encontro(s) preparado(s) para este mapa.' : 'Não há encontro preparado para este mapa.'}</small></div>${isHost ? `<button class="button button-primary" data-action="open-combat-encounters" ${campaign.status === 'active' && available ? '' : 'disabled'}>⚔ Preparar encontro</button>` : '<span class="muted-copy">Aguardando o anfitrião preparar um encontro.</span>'}</div><div class="combat-feature-strip"><span>✦ Iniciativa D20</span><span>♜ IA inimiga</span><span>♛ Fases de chefes</span><span>⚡ Eventos de campo</span></div></section>`;
  }
  const combat = result.state || {};
  const actor = getActiveCombatActor(combat);
  const combatActive = result.status === 'active';
  const ownTurn = combatActive && actorIsCurrentPlayer(combat, state.user.id);
  const ownCharacterId = explorationMemberCharacter();
  const ownParticipant = (combat.participants || []).find(item => item.character_id === ownCharacterId);
  const enemies = combat.enemies || [];
  const participants = combat.participants || [];
  const aliveEnemies = livingEntries(enemies);
  const threat = threatLabel(combat.threat);
  const enemyCards = enemies.map(enemy => {
    const health = clampPercent(enemy.hp_current, enemy.hp_max);
    const phase = Number(enemy.phase || 1);
    const bossBadge = enemy.is_boss ? `<span class="tag tag-boss">Chefe · Fase ${phase}</span>` : `<span class="tag">Nível de ameaça ${Number(enemy.tier || 1)}</span>`;
    const ability = enemy.is_boss && enemy.special_name ? `<small class="combat-special">Especial: ${esc(enemy.special_name)}</small>` : '';
    const currentTurnCount = Number(ownParticipant?.turn_count || 0);
    const abilityReady = item => Number((ownParticipant?.ability_cooldowns || {})[item.ability_key] || 0) <= currentTurnCount;
    const actions = ownTurn && Number(enemy.hp_current) > 0 ? `<div class="combat-target-actions"><button class="button button-primary button-small" data-action="combat-action" data-combat-action="attack" data-target-id="${esc(enemy.id)}">Atacar</button>${(ownParticipant?.abilities || []).filter(item => Number(item.effect?.damage || 0)>0 && item.ability_type !== 'passive' && abilityReady(item)).map(item => `<button class="button button-outline button-small" data-action="combat-action" data-combat-action="ability" data-target-id="${esc(enemy.id)}" data-ability-key="${esc(item.ability_key)}" title="${esc(item.description)} · Custa ${Number(item.resource_cost || 0)} recurso(s)">${esc(item.name)}</button>`).join('')}</div>` : '';
    return `<article class="combatant-card ${enemy.is_boss ? 'combatant-boss' : ''} ${Number(enemy.hp_current)<=0 ? 'combatant-defeated' : ''}"><div class="combatant-image-wrap"><img src="${esc(enemy.miniature || './assets/miniatures/monsters/monster-goblin.png')}" alt="${esc(enemy.name)}" loading="lazy"></div><div class="combatant-details"><div class="combatant-title"><strong>${esc(enemy.name)}</strong>${bossBadge}</div><div class="combat-health-line"><span>PV ${Math.max(0,Number(enemy.hp_current)||0)} / ${Number(enemy.hp_max)||1}</span><span>CA ${Number(enemy.armor_class)||10}</span></div><div class="combat-health-track"><i style="width:${health}%"></i></div>${ability}${Number(enemy.hp_current)<=0 ? '<small class="combat-defeated-label">Derrotado</small>' : actions}</div></article>`;
  }).join('');
  const ownAbilities = ownTurn ? (ownParticipant?.abilities || []).filter(item => item.ability_type !== 'passive' && Number((ownParticipant?.ability_cooldowns || {})[item.ability_key] || 0) <= Number(ownParticipant?.turn_count || 0)) : [];
  const supportAbilities = ownAbilities.filter(item => {
    const effect = item.effect || {};
    return Number(effect.heal || effect.healing || effect.shield || effect.damage_reduction || effect.attack_bonus || 0) > 0
      || effect.guard_ally === true || effect.advantage_next_defense === true;
  });
  const playerCards = participants.map(player => {
    const health = clampPercent(player.hp_current, player.hp_max);
    const resourcePct = clampPercent(player.resource_current, player.resource_max || 1);
    const current = actor?.kind === 'player' && actor.actor_id === player.character_id;
    const isOwn = player.character_id === ownParticipant?.character_id;
    const potionAction = ownTurn && !isOwn && Number(player.hp_current) < Number(player.hp_max)
      ? `<button class="button button-quiet button-small" data-action="combat-action" data-combat-action="potion" data-target-id="${esc(player.character_id)}">Usar poção neste aliado</button>` : '';
    const allyAbilities = ownTurn && !isOwn ? supportAbilities.filter(item => {
      const effect = item.effect || {};
      if (effect.self_only === true) return false;
      const healing = Number(effect.heal || effect.healing || 0) > 0;
      const healingTargetValid = healing && (effect.revive === true ? Number(player.hp_current) <= 0 : Number(player.hp_current) > 0);
      const protection = Number(effect.shield || effect.damage_reduction || 0) > 0 || effect.guard_ally === true;
      return healingTargetValid || (protection && Number(player.hp_current) > 0);
    }).map(item => `<button class="button button-outline button-small" data-action="combat-action" data-combat-action="ability" data-ability-key="${esc(item.ability_key)}" data-target-id="${esc(player.character_id)}">${esc(item.name)}</button>`).join('') : '';
    return `<article class="combat-party-card ${current ? 'is-current-turn' : ''} ${Number(player.hp_current)<=0 ? 'combatant-defeated' : ''}"><div class="combat-party-heading"><div class="combat-player-figure"><img class="combat-player-miniature" src="${esc(miniatureFor(player.class_key))}" alt="Miniatura de ${esc(className(player.class_key))}" loading="lazy"></div><div class="combat-party-ident"><strong>${esc(player.name)}</strong><span>${esc(className(player.class_key))} · Nv. ${Number(player.level)||1}</span></div></div><div class="combat-health-line"><span>PV ${Math.max(0,Number(player.hp_current)||0)} / ${Number(player.hp_max)||1}</span><span>CA ${Number(player.armor_class)||10}</span></div><div class="combat-health-track"><i style="width:${health}%"></i></div><div class="combat-resource-line"><span>Recurso ${Number(player.resource_current)||0}/${Number(player.resource_max)||0}</span><div class="combat-resource-track"><i style="width:${resourcePct}%"></i></div></div>${Number(player.hp_current)<=0 ? `<small class="combat-defeated-label">Caído</small>${potionAction}${allyAbilities ? `<div class="combat-target-actions">${allyAbilities}</div>` : ''}` : `${potionAction}${allyAbilities ? `<div class="combat-target-actions">${allyAbilities}</div>` : ''}`}</article>`;
  }).join('');
  const abilityActions = supportAbilities.filter(item => item.effect?.revive !== true).map(item => `<button class="button button-outline button-small" data-action="combat-action" data-combat-action="ability" data-ability-key="${esc(item.ability_key)}" data-target-id="${esc(ownParticipant.character_id)}" title="${esc(item.description)} · Custa ${Number(item.resource_cost || 0)} recurso(s)">${esc(item.name)}</button>`).join('');
  const ownPotionAction = ownTurn && ownParticipant && Number(ownParticipant.hp_current) < Number(ownParticipant.hp_max)
    ? `<button class="button button-quiet button-small" data-action="combat-action" data-combat-action="potion" data-target-id="${esc(ownParticipant.character_id)}">Usar poção em si</button>` : '';
  const ownActionBar = ownTurn ? `<div class="combat-action-bar"><div><span class="eyebrow">Seu turno</span><strong>Escolha uma ação para ${esc(ownParticipant?.name || 'seu personagem')}.</strong><small>Habilidades e poções podem consumir recursos ou itens. Cada habilidade ativa retorna após cinco turnos do próprio personagem.</small></div><div class="combat-action-buttons">${abilityActions}${ownPotionAction}<button class="button button-outline button-small" data-action="combat-open-inventory">Inventário</button><button class="button button-outline button-small" data-action="combat-help">Solicitar Ajuda ao Mestre</button><button class="button button-outline button-small" data-action="combat-action" data-combat-action="defend">Defender</button><button class="button button-quiet button-small" data-action="combat-action" data-combat-action="pass">Encerrar turno</button></div></div>` : combatActive ? `<div class="notice">${actor?.kind === 'monster' ? 'A inteligência de combate está agindo…' : `Turno de ${esc(participants.find(item => item.character_id === actor?.actor_id)?.name || 'outro aventureiro')}. Aguarde.`}</div>` : '';
  const log = summarizeCombatLog(combat.log || [], 8).map(item => `<li class="combat-log-${esc(item.type || 'event')}"><span>${esc(item.message || 'Acontecimento')}</span><small>Rodada ${Number(item.round)||1}</small></li>`).join('');
  const helpRows = (state.combatHelpRequests || []).map(req => {
    if (isHost) return `<article class="combat-help-row"><div><strong>${esc(req.character_name || 'Aventureiro')}</strong><p>${esc(req.request_text)}</p><small>${req.status === 'open' ? 'Aguardando resposta' : req.status === 'answered' ? `Respondido: ${esc(req.response_text || '')}` : 'Arquivado'}</small></div>${req.status === 'open' ? `<button class="button button-primary button-small" data-action="combat-help-respond" data-request-id="${esc(req.id)}">Responder</button>` : ''}</article>`;
    if (req.requester_id === state.user.id) return `<article class="combat-help-row"><div><strong>Seu pedido ao Mestre</strong><p>${esc(req.request_text)}</p><small>${req.status === 'open' ? 'Aguardando resposta do anfitrião' : req.status === 'answered' ? `Resposta: ${esc(req.response_text || '')}` : 'Pedido arquivado pelo anfitrião'}</small></div></article>`;
    return '';
  }).join('');
  const helpPanel = (isHost || state.combatHelpRequests.length) ? `<section class="combat-help-queue"><div class="combat-section-heading"><h3>${isHost ? 'Pedidos de ajuda ao Mestre' : 'Seu pedido ao Mestre'}</h3><small>${isHost ? state.combatHelpRequests.filter(r=>r.status==='open').length+' aguardando' : 'Visível apenas para você e o anfitrião'}</small></div>${helpRows || '<p class="muted-copy">Nenhum pedido pendente.</p>'}</section>` : '';
  const statusMessage = result.status === 'won' ? `<div class="combat-result combat-result-win"><strong>Vitória da companhia!</strong><span>${combat.reward_claimed ? 'As recompensas já foram distribuídas.' : `Recompensa: ${Number(combat.xp_reward)||0} XP e ${Number(combat.gold_reward)||0} moedas por personagem.`}</span>${isHost && !combat.reward_claimed ? '<button class="button button-primary" data-action="claim-combat-rewards">Concluir encontro e distribuir recompensas</button>' : ''}${isHost && combat.reward_claimed && campaign.status === 'active' ? '<button class="button button-outline" data-action="open-combat-encounters">Preparar próximo encontro</button>' : ''}</div>` : result.status === 'lost' ? `<div class="combat-result combat-result-loss"><strong>A companhia foi derrotada.</strong><span>O estado do encontro e os pontos de vida restantes foram salvos. Recupere os aventureiros antes de iniciar outro encontro.</span>${isHost && campaign.status === 'active' ? '<button class="button button-outline" data-action="open-combat-encounters">Preparar outro encontro</button>' : ''}</div>` : '';
  return `<section class="panel combat-panel combat-active-panel"><div class="combat-panel-heading"><div><div class="eyebrow">Etapa 1.5 · ${esc(combat.encounter_title || 'Encontro')}</div><h2>${esc(combat.encounter_title || 'Combate em andamento')}</h2><p>${esc(combat.description || '')}</p></div><div class="combat-round-stamp"><strong>${Number(combat.round)||1}</strong><small>Rodada</small><span>${esc(threat)}</span></div></div><div class="combat-current-actor"><span class="tag ${ownTurn ? 'tag-green' : ''}">${ownTurn ? 'Sua vez' : result.status === 'won' ? 'Vitória' : result.status === 'lost' ? 'Derrota' : 'Turno da companhia'}</span><strong>${!combatActive ? 'Encontro encerrado' : actor?.kind === 'monster' ? 'Ação inimiga' : esc(participants.find(item => item.character_id === actor?.actor_id)?.name || 'Aguardando turno')}</strong><small>Iniciativa por D20 · turnos validados pelo banco</small></div>${statusMessage}<div class="combat-section-heading"><h3>Inimigos</h3><small>${aliveEnemies.length} ativo(s) de ${enemies.length}</small></div><div class="combatant-grid">${enemyCards}</div><div class="combat-section-heading"><h3>Companhia</h3><small>${livingEntries(participants).length} aventureiro(s) em combate</small></div><div class="combat-party-grid">${playerCards}</div>${ownActionBar}${helpPanel}<div class="combat-history"><div class="combat-section-heading"><h3>Relato do combate</h3><small>Eventos recentes sincronizados</small></div><ol>${log || '<li>O combate começou.</li>'}</ol></div></section>`;
}

async function showFloatingDieRoll({ sides = 20, value, title = 'Rolagem de dados', kicker = 'MESTRE VIRTUAL', resultHtml = '', theme = null, seed = null }) {
  const overlay = document.createElement('div');
  overlay.className = 'dice-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `Dado D${sides} lançado: ${value}`);
  document.body.append(overlay);
  const selectedTheme = theme || localStorage.getItem('bpa.dice.theme.v1') || 'ixalan';
  try {
    const diceModule = await import('./assets/js/aethra-dice-3d.js?v=2.4.0');
    const rolledValue = Math.max(1, Math.min(Number(sides) || 20, Number(value) || 1));
    const visualDice = Number(sides) === 100
      ? [
          { sides: 10, value: Math.floor((rolledValue - 1) / 10) + 1 },
          { sides: 10, value: ((rolledValue - 1) % 10) + 1 }
        ]
      : [{ sides: Number(sides), value: rolledValue }];
    await diceModule.play(overlay, {
      dice: visualDice,
      theme: selectedTheme,
      title: esc(title),
      kicker: Number(sides) === 100 ? `${String(kicker).toUpperCase()} · D100 (DOIS D10)` : String(kicker).toUpperCase(),
      seed: seed ?? ((Date.now() ^ Number(value) * 997) >>> 0),
      resultHtml: `${resultHtml || `<div class="v426-universal-final"><span>RESULTADO</span><strong>${rolledValue}</strong><small>D${Number(sides)}</small></div>`}`
    });
  } catch (error) {
    console.error('Animação de dados indisponível:', error);
    overlay.innerHTML = `<div class="dice-result-fallback"><span>RESULTADO DO DADO</span><strong>${Number(value)}</strong><p>D${Number(sides)} · ${esc(title)}</p><button class="button button-primary" data-action="dismiss-roll">Continuar</button></div>`;
  }
}

async function playExplorationDice(result, title) {
  const roll = result.roll;
  if (!roll) return;
  const successLabel = roll.critical === 'success' ? 'SUCESSO CRÍTICO' : roll.critical === 'failure' ? 'FALHA CRÍTICA' : roll.success ? 'SUCESSO' : 'FALHA';
  const resultHtml = `<div class="v426-universal-final"><span>${successLabel}</span><strong>${roll.total}</strong><small>D20 ${roll.natural} · Bônus ${formatModifier(roll.bonus)} · ${esc(roll.skill_key || 'Perícia')} · CD ${roll.dc}</small></div>`;
  await showFloatingDieRoll({ sides:20, value:Number(roll.natural), title:title||'Investigação', kicker:`${roll.skill_key||'Perícia'} · ${roll.character_name||'Aventureiro'}`, resultHtml });
}
async function performExplorationAction(pointKey, actionKey) {
  if (!state.activeCampaign) throw new Error('Abra uma campanha primeiro.');
  const { data, error } = await state.client.rpc('bpa_explore_action_v14', {
    p_campaign_id: state.activeCampaign.id,
    p_map_key: state.explorationStatus?.active_map_key,
    p_point_key: pointKey,
    p_action_key: actionKey,
    p_character_id: explorationMemberCharacter()
  });
  if (error) throw error;
  closeModal();
  await refreshExplorationStatus(state.activeCampaign.id);
  if (state.storyStatus?.started) await refreshStoryStatus(state.activeCampaign.id);
  render();
  const label = data.success ? 'Resultado da exploração' : 'Investigação inconclusiva';
  openModal(`<div class="modal-kicker">${data.roll ? 'Teste D20 registrado' : 'Interação com o cenário'}</div><h2>${esc(data.title || 'Ponto investigado')}</h2><div class="exploration-result ${data.success ? 'success' : 'failure'}"><strong>${label}</strong><p>${esc(data.message || 'A companhia concluiu a interação.')}</p>${data.roll ? `<small>${esc(data.roll.character_name)} · D20 ${data.roll.natural} ${data.roll.bonus >= 0 ? '+' : ''}${data.roll.bonus} = ${data.roll.total} / CD ${data.roll.dc}</small>` : ''}</div>${data.revealed_marker ? '<div class="notice">Um novo marcador foi revelado no mapa. A companhia pode examiná-lo agora.</div>' : ''}<div class="modal-actions"><button class="button button-primary" data-action="close-modal">Continuar</button></div>`, true);
  if (data.roll) await playExplorationDice(data, data.title);
}
async function performAreaSearch() {
  await performExplorationAction('__area_search__','procurar');
}
async function talkToNpc(npcKey) {
  const npc = state.explorationNpcs.find(item => item.key === npcKey);
  if (!npc) throw new Error('NPC não encontrado no catálogo público.');
  const { error } = await state.client.rpc('bpa_record_npc_talk_v14',{p_campaign_id:state.activeCampaign.id,p_npc_key:npcKey});
  if (error) throw error;
  await refreshExplorationStatus(state.activeCampaign.id);
  render();
  openNpcDialogueModal(npc);
}
async function chooseNpcDialogue(npcKey, choiceKey) {
  const npc = state.explorationNpcs.find(item => item.key === npcKey);
  if (!npc) throw new Error('NPC não encontrado.');
  const { data, error } = await state.client.rpc('bpa_choose_npc_dialogue_v16', {
    p_campaign_id: state.activeCampaign.id,
    p_npc_key: npcKey,
    p_choice_key: choiceKey,
    p_character_id: explorationMemberCharacter()
  });
  if (error) throw error;
  closeModal();
  await refreshExplorationStatus(state.activeCampaign.id);
  if (state.storyStatus?.started) await refreshStoryStatus(state.activeCampaign.id);
  await refreshQuestStatus(state.activeCampaign.id);
  render();
  openNpcDialogueResultModal(npc, data);
  if (data.roll) await playExplorationDice({roll:data.roll}, data.label || 'Conversa com NPC');
}
async function showNpcMasterNotes(npcKey) {
  const npc = state.explorationNpcs.find(item => item.key === npcKey);
  if (!npc) throw new Error('NPC não encontrado.');
  const { data, error } = await state.client.rpc('bpa_get_npc_master_notes_v14',{p_campaign_id:state.activeCampaign.id,p_npc_key:npcKey});
  if (error) throw error;
  openNpcMasterNotesModal(npc,data);
}

function renderQuestPanel() {
  if (!state.activeCampaign || !state.storyStatus?.started) return '';
  const isHost = state.activeCampaign.created_by === state.user?.id;
  if (state.questError) {
    return `<section class="panel quest-panel"><div class="panel-title"><div><div class="eyebrow">Etapa 1.8 · Progressão</div><h2>Missões e recompensas</h2></div><span class="tag">v2.1.0</span></div><div class="notice error">${esc(state.questError.message || 'Não foi possível carregar as missões.')}<br>Execute <code>supabase/migration-v2.1.0.sql</code> e recarregue a campanha.</div></section>`;
  }
  if (!state.questStatus?.started) return '';
  const missions = Array.isArray(state.questStatus.missions) ? state.questStatus.missions : [];
  const main = missions.filter(item => item.quest_type === 'main');
  const side = missions.filter(item => item.quest_type === 'side');
  const bounties = missions.filter(item => item.quest_type === 'bounty');
  const card = mission => {
    const current = Number(mission.progress_count || 0);
    const target = Number(mission.objective_count || 1);
    const pct = questProgressPercent(current, target);
    const rewardItem = Number(mission.reward_item_quantity || 0) > 0 ? ` · ${Number(mission.reward_item_quantity)}× ${mission.reward_item_key}` : '';
    let action = '';
    if (isHost && mission.status === 'available') action = `<button class="button button-outline button-small" data-action="quest-activate" data-quest-key="${esc(mission.quest_key)}">Aceitar missão</button>`;
    if (isHost && mission.status === 'active') action = `<button class="button button-primary button-small" data-action="quest-progress" data-quest-key="${esc(mission.quest_key)}">Registrar objetivo +1</button>`;
    if (isHost && mission.status === 'completed') action = `<button class="button button-primary button-small" data-action="quest-claim" data-quest-key="${esc(mission.quest_key)}">Distribuir recompensas</button>`;
    return `<article class="quest-card quest-status-${esc(mission.status)}"><div class="quest-card-top"><span class="tag ${mission.quest_type === 'main' ? 'tag-green' : ''}">${mission.quest_type === 'main' ? 'Missão principal' : mission.quest_type === 'bounty' ? 'Contrato' : 'Missão secundária'}</span><span class="quest-state-label">${esc(questStatusLabel(mission.status))}</span></div><h3>${esc(mission.title)}</h3><p>${esc(mission.description)}</p><div class="quest-objective"><div><strong>${esc(mission.objective_label || 'Objetivo')}</strong><span>${current}/${target}</span></div><div class="quest-progress-track"><i style="width:${pct}%"></i></div></div><div class="quest-rewards"><span>✦ ${formatXp(mission.xp_reward)} XP</span><span>◈ ${formatXp(mission.gold_reward)} moedas</span>${rewardItem ? `<span>${esc(rewardItem)}</span>` : ''}</div>${action ? `<div class="quest-card-actions">${action}</div>` : mission.status === 'active' && !isHost ? '<small class="muted-copy">O anfitrião registra o avanço dos objetivos conforme a companhia progride.</small>' : ''}</article>`;
  };
  const group = (title, rows, empty) => `<section class="quest-group"><div class="panel-title"><div><h3>${title}</h3><small>${rows.filter(item => ['active','completed','claimed'].includes(item.status)).length} de ${rows.length} iniciada(s) ou concluída(s)</small></div></div><div class="quest-card-grid">${rows.map(card).join('') || `<p class="muted-copy">${empty}</p>`}</div></section>`;
  const eventLabels = { accepted: 'missão aceita', progress: 'objetivo atualizado', completed: 'missão concluída', rewarded: 'recompensas distribuídas' };
  const history = (state.questStatus.events || []).map(event => `<li><div><strong>${esc(event.quest_title || event.quest_key)}</strong><span>${esc(eventLabels[event.event_type] || 'atualização')}</span></div><small>${Number(event.progress_after || 0)} etapa(s) · ${event.created_at ? new Date(event.created_at).toLocaleString('pt-BR') : ''}</small></li>`).join('');
  return `<section class="panel quest-panel"><div class="quest-panel-heading"><div><div class="eyebrow">Etapa 1.8 · Jornada, experiência e recompensas</div><h2>Diário de missões</h2><p>Missões compartilhadas, objetivos registrados pelo anfitrião e recompensas distribuídas para todos os personagens participantes.</p></div><div class="quest-summary"><strong>${Number(state.questStatus.completed_count || 0)}</strong><small>concluída(s)</small><strong>${Number(state.questStatus.claimed_count || 0)}</strong><small>recompensa(s) entregue(s)</small></div></div>${group('Jornada principal',main,'As missões principais serão liberadas conforme a narrativa avançar.')}${group('Missões secundárias',side,'Converse com os NPCs para receber pedidos e missões.')}${bounties.length ? group('Contratos e desafios',bounties,'Nenhum contrato disponível.') : ''}<section class="quest-history"><div class="panel-title"><div><h3>Histórico da companhia</h3><small>Últimas atualizações de missões</small></div></div><ol>${history || '<li class="muted-copy">As atualizações aparecerão aqui conforme as missões avançarem.</li>'}</ol></section><div class="quest-host-note">${isHost ? 'Como anfitrião, registre cada etapa somente depois que a companhia cumprir o objetivo na história. A recompensa é distribuída uma única vez a todos os personagens da campanha.' : 'O progresso é compartilhado por toda a companhia. As recompensas são distribuídas pelo anfitrião após a conclusão.'}</div></section>`;
}

async function runQuestAction(rpcName, args, successMessage) {
  const { data, error } = await state.client.rpc(rpcName, args);
  if (error) throw error;
  await refreshQuestStatus(state.activeCampaign.id);
  render();
  if (successMessage) showToast(successMessage);
  return data;
}

async function claimLevelMilestone(characterId, levelRequired) {
  const { data, error } = await state.client.rpc('bpa_v18_claim_level_reward', { p_character_id: characterId, p_level_required: Number(levelRequired) });
  if (error) throw error;
  showToast(`Marco de nível ${levelRequired} resgatado: ${data.gold_received} moedas${data.item_quantity ? ` e ${data.item_quantity} item(ns)` : ''}.`);
  await refreshCharacter(characterId);
  await characterAdventureModal(characterId, 'abilities');
}

function renderStoryPanel() {
  const campaign = state.activeCampaign;
  if (!campaign) return '';
  const isHost = campaign.created_by === state.user.id;
  const canAct = campaign.status === 'active';
  if (state.storyError) {
    return `<section class="panel story-panel"><div class="panel-title"><div><div class="eyebrow">Mestre Virtual</div><h2>A narrativa aguarda configuração</h2></div><span class="tag">v1.3.0</span></div><div class="notice error">Não foi possível carregar o módulo narrativo. Execute <code>supabase/migration-v1.3.0.sql</code> no banco Batalha por Aethra e recarregue a sala.</div></section>`;
  }
  const status = state.storyStatus || { started: false };
  if (!status.started) {
    return `<section class="panel story-panel"><div class="panel-title"><div><div class="eyebrow">Mestre Virtual</div><h2>A jornada ainda não começou</h2><small>Capítulos preparados, escolhas com consequências e continuidade automática.</small></div><span class="tag">Narrativa preparada</span></div><p class="story-intro">A plataforma conduzirá a história com cenas previamente estruturadas. Cada integrante poderá votar nas decisões da companhia; a opção mais votada definirá o próximo acontecimento.</p>${isHost ? `<button class="button button-primary" data-action="start-story" ${canAct ? '' : 'disabled'}>✦ Iniciar Mestre Virtual</button>` : '<div class="notice">Aguardando o anfitrião iniciar a jornada narrativa.</div>'}</section>`;
  }
  const narrative = status.narrative || {};
  const node = status.node || {};
  const stage = narrative.stage || 'scene';
  const votes = status.vote_counts || {};
  const voteCount = Number(status.vote_count || 0);
  const memberCount = Number(status.member_count || state.members.length || 0);
  const tieOptions = Array.isArray(narrative.tie_options) ? narrative.tie_options : [];
  const rawOptions = Array.isArray(node.options) ? node.options : [];
  const options = availableStoryOptions(rawOptions, stage, tieOptions);
  const missions = Object.entries(narrative.missions || {}).map(([key, value]) => ({ key, ...value }));
  const storyOptions = options.map(option => {
    const count = Number(votes[option.key] || 0);
    const selected = status.my_vote === option.key;
    const canVote = stage === 'voting' || stage === 'tie_break';
    const action = stage === 'host_tiebreak' ? 'story-host-tie' : 'story-vote';
    return `<article class="story-option ${selected ? 'selected' : ''}"><div class="story-option-copy"><strong>${esc(option.label)}</strong><p>${esc(option.description || '')}</p><small>${count} voto(s)</small></div>${canVote ? `<button class="button ${selected ? 'button-outline' : 'button-primary'} button-small" data-action="${action}" data-option-key="${esc(option.key)}" ${canAct ? '' : 'disabled'}>${selected ? 'Seu voto' : 'Votar'}</button>` : stage === 'host_tiebreak' && isHost ? `<button class="button button-primary button-small" data-action="story-host-tie" data-option-key="${esc(option.key)}" ${canAct ? '' : 'disabled'}>Escolher</button>` : ''}</article>`;
  }).join('');
  const lastChoice = narrative.last_choice;
  let stageContent = '';
  if (stage === 'voting' || stage === 'tie_break') {
    stageContent = `<div class="story-prompt"><span class="eyebrow">${stage === 'tie_break' ? 'Rodada de desempate' : 'Decisão da companhia'}</span><h3>${esc(node.prompt || 'Qual será a próxima decisão?')}</h3><p>${voteCount} de ${memberCount} voto(s) registrado(s) · ${status.my_vote ? 'Você já votou e pode alterar sua escolha.' : 'Registre seu voto.'}</p></div><div class="story-options">${storyOptions}</div>${isHost ? `<div class="story-host-controls"><button class="button button-primary" data-action="resolve-story-vote" ${canAct && voteCount > 0 ? '' : 'disabled'}>${stage === 'tie_break' ? 'Concluir desempate' : 'Encerrar votação'}</button><small>A votação se resolve automaticamente quando todos votarem; o anfitrião também pode encerrá-la antes.</small></div>` : ''}`;
  } else if (stage === 'host_tiebreak') {
    stageContent = `<div class="notice">A votação permaneceu empatada após a rodada de desempate. O anfitrião deverá escolher uma das opções empatadas.</div>${isHost ? `<div class="story-options">${storyOptions}</div>` : '<p class="muted-copy">Aguardando o desempate final do anfitrião.</p>'}`;
  } else if (stage === 'scene') {
    stageContent = `<div class="story-scene-copy"><p>${esc(node.narration || '')}</p>${lastChoice ? `<div class="story-outcome"><strong>Consequência da escolha anterior</strong><span>${esc(lastChoice.result_text || '')}</span></div>` : ''}</div>${isHost ? `<div class="story-host-controls"><button class="button button-primary" data-action="advance-story" ${canAct ? '' : 'disabled'}>Continuar a história <span aria-hidden="true">→</span></button><small>Somente o anfitrião avança a cena para todos.</small></div>` : '<div class="notice">A companhia acompanha a cena. O anfitrião continuará a história quando todos estiverem prontos.</div>'}`;
  } else if (stage === 'chapter_complete') {
    stageContent = `<div class="story-complete"><div class="feature-icon">✦</div><h3>Capítulo concluído</h3><p>${esc(node.narration || 'O capítulo foi encerrado. O progresso da companhia está salvo.')}</p><span class="tag tag-green">Progresso salvo</span></div>`;
  }
  const missionCards = missions.map(mission => `<article class="story-mission"><span class="tag ${mission.status === 'completed' ? 'tag-green' : ''}">${mission.type === 'side' ? 'Secundária' : 'Principal'}</span><strong>${esc(mission.title || mission.key)}</strong><small>${esc(mission.description || '')}</small><span class="mission-status">${missionStatusLabel(mission.status)} · ${Number(mission.progress || 0)} progresso</span></article>`).join('');
  const eventNames = { story_started: 'A jornada começou', vote_cast: 'Voto registrado', vote_tie: 'Votação empatada', vote_resolved: 'Escolha da companhia definida', tie_resolved: 'Desempate concluído', scene_advanced: 'A narrativa avançou', chapter_completed: 'Capítulo concluído' };
  const eventList = (status.events || []).slice(0,5).map(item => `<li><span>${esc(eventNames[item.event_type] || 'Acontecimento')}</span><small>${formatDate(item.created_at)}</small></li>`).join('');
  return `<section class="panel story-panel"><div class="story-panel-heading"><div><div class="eyebrow">Mestre Virtual · ${esc(narrative.chapter_key || '')}</div><h2>${esc(narrative.chapter_title || 'A jornada de Aethra')}</h2><p>${esc(narrative.chapter_subtitle || '')}</p></div><span class="tag ${canAct ? 'tag-green' : 'tag-muted'}">${canAct ? 'Narrativa ativa' : 'Sessão pausada'}</span></div><div class="story-scene-heading"><div><span class="eyebrow">${esc(node.location || 'Aethra')}</span><h3>${esc(node.title || 'Cena narrativa')}</h3></div><span class="story-stage-mark">${stage === 'voting' ? '⚖ Votação' : stage === 'scene' ? '✧ Narração' : stage === 'tie_break' ? '⚖ Desempate' : stage === 'host_tiebreak' ? '♛ Decisão final' : '✦ Concluído'}</span></div>${stageContent}<div class="story-lower-grid"><section><div class="panel-title"><div><h3>Diário de missões</h3><small>Objetivos registrados pela narrativa</small></div></div><div class="story-missions">${missionCards || '<p class="muted-copy">Nenhuma missão registrada.</p>'}</div></section><section><div class="panel-title"><div><h3>Crônica da companhia</h3><small>Últimos acontecimentos salvos</small></div></div><ol class="story-event-list">${eventList || '<li><span>Aguardando acontecimentos</span></li>'}</ol></section></div></section>`;
}

async function refreshLobbyStatus(campaignId) {
  state.lobbyStatus = null;
  if (!state.client || !campaignId) return;
  const { data, error } = await state.client.rpc('bpa_v21_get_lobby_status', { p_campaign_id: campaignId });
  if (error) { state.lobbyStatus = null; console.warn('Sala de espera:', error); return; }
  state.lobbyStatus = data || null;
}

async function refreshTargetedPrompts(campaignId) {
  state.targetedPrompts = [];
  state.promptError = null;
  if (!state.client || !campaignId) return;
  const { data, error } = await state.client.rpc('bpa_v22_get_prompts', { p_campaign_id: campaignId });
  if (error) { state.promptError = error; return; }
  state.targetedPrompts = Array.isArray(data) ? data : [];
}

function renderWaitingRoomPanel() {
  const campaign = state.activeCampaign;
  if (!campaign || campaign.status !== 'lobby') return '';
  const lobby = state.lobbyStatus || {};
  const members = lobby.members || state.members.map(m => ({...m,lobby_ready:false}));
  const myMember = members.find(m => m.user_id === state.user.id);
  const isHost = campaign.created_by === state.user.id;
  const ready = Number(lobby.ready_count || 0);
  const total = Number(lobby.member_count || state.members.length);
  const allReady = total > 0 && ready === total && Number(lobby.assigned_count || 0) === total;
  const ownCharacters = state.characters.map(c => `<option value="${c.id}" ${c.id===myMember?.character_id?'selected':''}>${esc(c.name)} · ${esc(className(c.class_key))} · Nv. ${c.level}</option>`).join('');
  const memberCards = members.map(m => {
    const summary = m.character_summary || {};
    const isSelf = m.user_id === state.user.id;
    const readyLabel = m.lobby_ready ? 'Pronto' : m.character_id ? 'Preparando' : 'Sem ficha';
    return `<article class="lobby-ready-member"><img class="lobby-ready-avatar-img" src="${esc(summary.class_key?miniatureFor(summary.class_key):'./assets/portraits/hero-navigator.webp')}" alt="Miniatura de ${esc(className(summary.class_key))}"><div class="lobby-ready-copy"><strong>${esc(summary.name || 'Aventureiro sem ficha')}${isSelf?' · Você':''}</strong><small>${m.character_id ? `${esc(className(summary.class_key))} · Nível ${Number(summary.level || 1)}` : 'Ainda não vinculou personagem'}</small><small class="lobby-member-role">${m.role === 'host' ? 'Anfitrião' : 'Jogador'}</small></div><span class="lobby-ready-status ${m.lobby_ready?'is-ready':'is-preparing'}">${readyLabel}</span></article>`;
  }).join('');
  let selfControls='';
  if (!myMember?.character_id) {
    selfControls=`<div class="lobby-character-assign"><p>Crie uma ficha ou selecione um personagem que ainda não esteja em outra campanha.</p>${state.characters.length?`<div class="field"><label for="lobby-character-select">SELECIONAR PERSONAGEM</label><select id="lobby-character-select">${ownCharacters}</select></div>`:''}<div class="lobby-character-actions">${state.characters.length?'<button class="button button-outline button-small" data-action="assign-lobby-character">Vincular personagem</button>':''}<button class="button button-primary button-small" data-action="create-character">Criar minha ficha</button></div></div>`;
  } else {
    const linked=state.characters.find(c=>c.id===myMember.character_id);
    selfControls=`<div class="lobby-character-current"><div class="lobby-linked-summary"><span class="eyebrow">Sua ficha vinculada</span><strong>${esc(linked?.name || myMember.character_summary?.name || 'Personagem')}</strong><small>${esc(className(linked?.class_key || myMember.character_summary?.class_key))} · Nível ${Number(linked?.level || myMember.character_summary?.level || 1)}</small></div><div class="lobby-character-actions"><button class="button button-outline button-small" data-action="edit-character" data-id="${myMember.character_id}">Editar ficha</button><button class="button button-quiet button-small" data-action="delete-lobby-character" data-id="${myMember.character_id}">Excluir ficha</button><button class="button ${myMember.lobby_ready?'button-outline':'button-primary'} button-small" data-action="lobby-ready" data-ready="${myMember.lobby_ready?'false':'true'}">${myMember.lobby_ready?'Cancelar prontidão':'Estou pronto'}</button></div></div>${state.characters.filter(c=>c.id!==myMember.character_id).length?`<div class="field"><label for="lobby-character-select">TROCAR PERSONAGEM</label><select id="lobby-character-select"><option value="">Manter personagem atual</option>${state.characters.filter(c=>c.id!==myMember.character_id).map(c=>`<option value="${c.id}">${esc(c.name)} · ${esc(className(c.class_key))} · Nv. ${c.level}</option>`).join('')}</select></div><div class="lobby-character-actions"><button class="button button-outline button-small" data-action="assign-lobby-character">Trocar personagem</button></div>`:''}`;
  }
  return `<section class="panel waiting-room-panel"><div class="waiting-room-heading"><div><div class="eyebrow">Sala de espera · ${esc(campaign.title)}</div><h2>Prepare seu personagem</h2><p>Todos podem criar ou editar suas fichas aqui. Quando estiver satisfeito, marque Estou pronto.</p></div><div class="waiting-room-counter"><strong>${ready}/${total}</strong><small>prontos</small></div></div><div class="waiting-room-progress"><i style="width:${total?ready/total*100:0}%"></i></div><div class="waiting-room-columns"><div class="waiting-room-members">${memberCards || '<p class="muted-copy">Aguardando integrantes.</p>'}</div><div class="waiting-room-self">${selfControls}</div></div>${isHost?`<div class="waiting-room-host"><button class="button button-primary" data-action="lobby-start-campaign" ${allReady?'':'disabled'}>Iniciar campanha</button><small>${allReady?'Todos estão prontos. A aventura ainda não começa até você escolher Iniciar Aventura.':'Aguarde todos criarem/vincularem uma ficha e marcarem Pronto.'}</small></div>`:'<div class="notice">Aguardando o anfitrião iniciar a campanha quando todos estiverem preparados.</div>'}</section>`;
}

function renderTargetedPromptPanel() {
  if (!state.activeCampaign || state.activeCampaign.status !== 'active') return '';
  const prompts = state.targetedPrompts || [];
  if (state.promptError) return `<section class="panel prompt-panel"><div class="eyebrow">Mestre Virtual · desafios e escolhas</div><h2>Solicitações especiais indisponíveis</h2><div class="notice error">Execute a migração <code>migration-v2.1.0.sql</code> para ativar votações individuais e testes direcionados.</div></section>`;
  const isHost = state.activeCampaign.created_by === state.user.id;
  const cards = prompts.map(p => {
    const targetName = state.members.find(m => m.user_id === p.target_user_id)?.character_summary?.name || 'jogador selecionado';
    const secret = p.visibility === 'secret';
    const result = p.result_json || {};
    const options = Array.isArray(p.options) ? p.options : [];
    let action = '';
    if (p.status === 'open' && !p.my_response && (!p.target_user_id || p.target_user_id === state.user.id)) {
      action = p.event_type === 'vote'
        ? `<div class="prompt-options">${options.map(o => `<button class="button button-outline button-small" data-action="prompt-vote" data-prompt-id="${p.id}" data-option-key="${esc(o.key)}">${esc(o.label)}</button>`).join('')}</div>`
        : `<button class="button button-primary button-small" data-action="prompt-roll-open" data-prompt-id="${p.id}">Rolar D${Number(p.die_sides)}</button>`;
    } else if (p.status === 'open' && p.target_user_id && p.target_user_id !== state.user.id) action = `<small class="field-hint">Somente ${esc(targetName)} pode responder. Você acompanha o resultado.</small>`;
    else if (p.my_response) action = '<small class="tag tag-green">Sua resposta registrada</small>';
    let outcome = '';
    if (p.status === 'tie') outcome = '<div class="notice">A votação terminou empatada. O anfitrião poderá decidir como prosseguir.</div>';
    else if (p.status === 'resolved' && p.event_type === 'vote') outcome = `<div class="prompt-result">Escolha vencedora: <strong>${esc(options.find(o => o.key === result.winner)?.label || result.winner || 'ver resultado')}</strong></div>`;
    else if (p.status === 'resolved' && p.event_type === 'roll' && result.rolls) outcome = `<div class="prompt-result">Resultado: ${result.rolls.map(r => `Dado ${r.roll} · ${r.success ? 'sucesso' : 'falha'}`).join(' | ')}</div>`;
    const targetLabel = p.target_user_id ? `Direcionado a ${esc(targetName)}` : 'Toda a companhia';
    const countBadges = p.event_type === 'vote' && p.status === 'open' ? `<div class="prompt-live-counts">${options.map(o=>`<span>${esc(o.label)} <b>${Number(p.vote_counts?.[o.key]||0)}</b></span>`).join('')}</div>` : '';
    return `<article class="prompt-card ${secret ? 'prompt-secret' : ''}"><div class="prompt-card-top"><span class="tag">${p.event_type === 'vote' ? 'Votação especial' : `Teste D${Number(p.die_sides)}`}</span><span class="tag ${secret ? 'tag-secret' : 'tag-muted'}">${secret ? 'SEGREDO' : targetLabel}</span></div>${secret ? '<p class="prompt-secret-warning">SEGREDO — apenas você deve saber. Não diga em voz alta nem compartilhe com os demais.</p>' : ''}<h3>${esc(p.prompt)}</h3>${p.event_type === 'roll' ? `<p class="muted-copy">${esc(p.attribute_label||'Atributo')} ${p.skill_label?`· ${esc(p.skill_label)}`:''} · Dado D${Number(p.die_sides)} · dificuldade ${Number(p.difficulty)}+ para obter sucesso.</p>` : countBadges}${action}${outcome}<small>${formatDate(p.created_at)}</small></article>`;
  }).join('');
  return `<section class="panel prompt-panel"><div class="panel-title"><div><div class="eyebrow">Mestre Virtual · decisões especiais</div><h2>Chamados da aventura</h2><small>Votações e testes para toda a companhia ou para um aventureiro específico.</small></div>${isHost ? '<button class="button button-primary button-small" data-action="prompt-create">Nova solicitação</button>' : ''}</div><div class="prompt-grid">${cards || '<p class="muted-copy">Nenhuma votação ou rolagem especial em aberto.</p>'}</div></section>`;
}


function maybeShowTargetedPromptPopup() {
  if (!state.activeCampaign || !state.user || state.activeCampaign.status !== 'active') return;
  const existing = modalRoot.querySelector('.targeted-prompt-popup[data-prompt-id]');
  const floatingExisting = modalRoot.querySelector('.combat-floating-prompt .targeted-prompt-popup[data-prompt-id]');
  const existingPromptId = existing?.dataset.promptId || floatingExisting?.dataset.promptId || null;
  const openPrompt = (state.targetedPrompts || []).find(p => p.status === 'open');
  const prompt = openPrompt || (existingPromptId ? (state.targetedPrompts || []).find(p => p.id === existingPromptId) : null);
  if (!prompt) return;
  const isAlreadyOpen = Boolean(existingPromptId);
  if (prompt.status !== 'open' && !isAlreadyOpen) return;

  const canRespond = !prompt.target_user_id || prompt.target_user_id === state.user.id;
  const targetName = state.members.find(m => m.user_id === prompt.target_user_id)?.character_summary?.name || 'jogador selecionado';
  const key = `${prompt.id}:${prompt.status}:${Boolean(prompt.my_response)}:${JSON.stringify(prompt.vote_counts || {})}:${JSON.stringify(prompt.result_json || {})}`;
  if (state.lastTargetedPopupKey === key) return;
  const secretWarning = prompt.visibility === 'secret'
    ? '<p class="prompt-secret-warning">SEGREDO — somente você deve saber. Não fale em voz alta nem comunique aos demais jogadores.</p>'
    : '';
  const targetLabel = prompt.target_user_id ? `Direcionado a ${esc(targetName)}` : 'Toda a companhia';
  const options = Array.isArray(prompt.options) ? prompt.options : [];
  let action = '';
  let result = '';

  if (prompt.status === 'resolved') {
    const payload = prompt.result_json || {};
    if (prompt.event_type === 'vote') {
      const winnerKey = payload.winner || payload.winners?.[0];
      const winner = options.find(o => o.key === winnerKey)?.label || winnerKey || 'Resultado registrado';
      result = `<div class="prompt-result"><strong>Decisão registrada</strong><p>Resultado: ${esc(winner)}</p></div>`;
    } else {
      const rolls = Array.isArray(payload.rolls) ? payload.rolls : [];
      const rollText = rolls.length
        ? rolls.map(r => `D${Number(prompt.die_sides)}: ${Number(r.roll ?? r.roll_value ?? 0)} — ${r.success ? 'sucesso' : 'falha'}`).join(' · ')
        : (payload.roll ? `Resultado: ${Number(payload.roll)}` : 'O teste foi concluído.');
      result = `<div class="prompt-result"><strong>Teste concluído</strong><p>${esc(rollText)}</p></div>`;
    }
  } else if (prompt.status === 'tie') {
    const winners = prompt.result_json?.winners || [];
    result = `<div class="notice">A solicitação terminou empatada${winners.length ? ` entre ${winners.map(k => options.find(o => o.key === k)?.label || k).map(esc).join(' e ')}` : ''}. O anfitrião deverá resolver o resultado.</div>`;
  } else if (canRespond && !prompt.my_response) {
    if (prompt.event_type === 'vote') {
      action = `<div class="story-popup-options">${options.map(o => `<button class="story-popup-option" data-action="prompt-vote" data-prompt-id="${esc(prompt.id)}" data-option-key="${esc(o.key)}"><span><strong>${esc(o.label)}</strong></span><b class="vote-count-badge">${Number(prompt.vote_counts?.[o.key] || 0)}</b></button>`).join('')}</div>`;
    } else {
      action = `<div class="notice">Atributo: ${esc(prompt.attribute_label || 'Atributo')} ${prompt.skill_label ? `· Perícia: ${esc(prompt.skill_label)}` : ''} · D${Number(prompt.die_sides)} · CD ${Number(prompt.difficulty)} · resultado mínimo ${Number(prompt.difficulty)}.</div><button class="button button-primary button-large" data-action="prompt-roll-open" data-prompt-id="${esc(prompt.id)}">Rolar D${Number(prompt.die_sides)}</button>`;
    }
  } else if (prompt.my_response) {
    action = '<div class="notice">Sua resposta já foi registrada. Aguarde a companhia.</div>';
  } else {
    action = `<div class="notice">Esta solicitação foi direcionada a ${esc(targetName)}. Você pode acompanhar, mas não responder.</div>`;
  }

  const counts = prompt.event_type === 'vote' && prompt.status === 'open'
    ? `<div class="prompt-live-counts">${options.map(o => `<span>${esc(o.label)} <b>${Number(prompt.vote_counts?.[o.key] || 0)}</b></span>`).join('')}</div>`
    : '';
  const html = `<div class="targeted-prompt-popup" data-prompt-id="${esc(prompt.id)}"><div class="modal-kicker">Mestre Virtual · ${prompt.visibility === 'secret' ? 'mensagem reservada' : 'solicitação da aventura'}</div><h2>${prompt.status === 'resolved' ? 'Resultado da solicitação' : prompt.status === 'tie' ? 'Solicitação empatada' : prompt.event_type === 'vote' ? 'A companhia precisa decidir' : 'O Mestre solicita uma rolagem'}</h2><span class="tag ${prompt.visibility === 'secret' ? 'tag-secret' : 'tag-muted'}">${prompt.visibility === 'secret' ? 'SEGREDO' : targetLabel}</span>${secretWarning}<p class="modal-description">${esc(prompt.prompt)}</p>${counts}${action}${result}</div>`;

  if (modalRoot.classList.contains('combat-open')) {
    const card = modalRoot.querySelector('.modal-card');
    if (!card) return;
    const old = card.querySelector('.combat-floating-prompt');
    if (old) old.remove();
    const float = document.createElement('section');
    float.className = 'combat-floating-prompt';
    float.innerHTML = html + `<button class="combat-floating-close" type="button" data-action="dismiss-targeted-popup" aria-label="Fechar aviso">×</button>`;
    card.append(float);
  } else if (modalRoot.classList.contains('open')) {
    if (!existing) return; // Não interrompe uma ficha, inventário ou outra janela aberta.
    openModal(`${html}<div class="modal-actions"><button class="button button-quiet" data-action="close-modal">Fechar</button></div>`, true);
  } else {
    openModal(`${html}<div class="modal-actions"><button class="button button-quiet" data-action="close-modal">Fechar</button></div>`, true);
  }
  state.lastTargetedPopupKey = key;
}

function openPromptCreateModal() {
  const targets = state.members.map(m => `<option value="${m.user_id}">${esc(m.character_summary?.name || 'Jogador sem ficha')}</option>`).join('');
  openModal(`<div class="modal-kicker">Mestre Virtual · nova solicitação</div><h2>Votação ou teste de dados</h2><form class="form-stack" data-form="prompt-create"><div class="field"><label>TIPO</label><select name="event_type" id="prompt-type"><option value="vote">Votação</option><option value="roll">Rolagem de dados</option></select></div><div class="field"><label>QUEM PODE RESPONDER?</label><select name="target_user_id"><option value="">Toda a companhia</option>${targets}</select></div><div class="field"><label>VISIBILIDADE</label><select name="visibility"><option value="public">Pública</option><option value="secret">Secreta — somente o jogador selecionado</option></select></div><div class="field"><label>INSTRUÇÃO DO MESTRE VIRTUAL</label><textarea name="prompt" rows="3" maxlength="500" required placeholder="Ex.: Você percebe um símbolo escondido na parede..."></textarea></div><div id="prompt-vote-fields"><div class="field"><label>OPÇÕES (uma por linha, 2 a 5 opções)</label><textarea name="options" rows="4" placeholder="Examinar a parede\nChamar os companheiros\nDeixar o local"></textarea></div></div><div id="prompt-roll-fields" hidden><div class="form-row"><div class="field"><label>DADO</label><select name="die_sides"><option>4</option><option selected>6</option><option>8</option><option>10</option><option>12</option><option>20</option><option>100</option></select></div><div class="field"><label>DIFICULDADE (RESULTADO MÍNIMO)</label><input name="difficulty" type="number" min="1" max="100" value="4"></div></div><div class="form-row"><div class="field"><label>ATRIBUTO</label><select name="attribute_label"><option>Força</option><option>Destreza</option><option>Constituição</option><option>Inteligência</option><option>Sabedoria</option><option>Carisma</option><option>Sorte</option></select></div><div class="field"><label>PERÍCIA (OPCIONAL)</label><input name="skill_label" maxlength="50" placeholder="Ex.: Investigação"></div></div></div><div class="notice">Uma solicitação secreta será exibida apenas ao jogador selecionado, começando com o aviso para não revelar a informação.</div><div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Enviar solicitação</button></div></form>`, true);
}

async function assignLobbyCharacter() {
  const characterId = $('#lobby-character-select')?.value;
  if (!characterId) throw new Error('Selecione um personagem.');
  const { error } = await state.client.rpc('bpa_v22_assign_lobby_character', { p_campaign_id: state.activeCampaign.id, p_character_id: characterId });
  if (error) throw error;
  await fetchCampaignData(state.activeCampaign.id);
  showToast('Personagem vinculado à sala de espera. Confira a ficha e marque Pronto.');
}

async function respondToPrompt(promptId, optionKey = null) {
  const { data, error } = await state.client.rpc('bpa_v21_respond_to_prompt', { p_prompt_id: promptId, p_option_key: optionKey });
  if (error) throw error;
  closeModal();
  await refreshTargetedPrompts(state.activeCampaign.id);
  state.lastTargetedPopupKey = null;
  render();
  if (state.combatStatus?.started && state.combatStatus?.status === 'active') {
    state.lastCombatModalKey = null;
    await refreshCombatStatus(state.activeCampaign.id);
  }
  if (data.my_roll) {
    const prompt = state.targetedPrompts.find(p => p.id === promptId);
    await showPromptDiceResult(data.my_roll, prompt);
  } else showToast(data.status === 'resolved' ? 'Todos responderam. O Mestre Virtual já recebeu o resultado.' : 'Sua resposta foi registrada.');
}

async function showPromptDiceResult(value, prompt) {
  closeModal();
  const sides=Number(prompt?.die_sides || 20);
  const success=Number(value)>=Number(prompt?.difficulty || 1);
  const isTiebreak=prompt?.purpose==='tie';
  const label=isTiebreak?'ROLAGEM DE DESEMPATE':success?'SUCESSO':'FALHA';
  const resultHtml=`<div class="v426-universal-final"><span>${label}</span><strong>${Number(value)}</strong><small>${esc(prompt?.attribute_label||'Atributo')} ${prompt?.skill_label?`· ${esc(prompt.skill_label)} `:''}· D${sides}${isTiebreak?' · resultado comparado entre jogadores':` · dificuldade ${Number(prompt?.difficulty||1)}+`}</small></div>`;
  await showFloatingDieRoll({sides,value:Number(value),title:prompt?.prompt||'Rolagem solicitada pelo Mestre Virtual',kicker:isTiebreak?'DESEMPATE DA COMPANHIA':'DESAFIO DA AVENTURA',resultHtml});
}
function splitNarrativeSegments(text) {
  const source=String(text||'').replace(/\s+/g,' ').trim();
  if(!source) return ['A companhia observa o cenário em silêncio.'];
  const sentences=source.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[source];
  const segments=[]; let current='';
  for(const raw of sentences){
    const sentence=raw.trim();
    if(!sentence) continue;
    if(current && (current.length+sentence.length+1>360 || current.split(/\s+/).length>62)){
      segments.push(current.trim()); current='';
    }
    current+=(current?' ':'')+sentence;
  }
  if(current) segments.push(current.trim());
  return segments.length?segments:[source];
}

function maybeShowNarrativePopup() {
  const status=state.storyStatus;
  if(!status?.started || !status.node || !state.activeCampaign || state.activeCampaign.status !== 'active') return;
  if(state.combatStatus?.started && state.combatStatus?.status==='active') return;
  const narrative=status.narrative||{};
  const pendingEvent=narrative.pending_event||{};
  if(['open','active'].includes(pendingEvent.status)) return;
  const node=status.node;
  const stage=narrative.stage||'scene';
  const segments=splitNarrativeSegments(node.narration||'');
  const seg=state.storySegmentStatus||{segment_index:0,ack_count:0,member_count:status.member_count||state.members.length,my_ack:false,segments_complete:false};
  const segmentIndex=Math.min(Math.max(0,Number(seg.segment_index||0)),segments.length-1);
  const segmentComplete=Boolean(seg.segments_complete);
  const isHost=state.activeCampaign.created_by===state.user.id;
  const active=state.activeCampaign.status==='active';
  let body='';
  if((stage==='scene'||stage==='voting') && !segmentComplete){
    const ackCount=Number(seg.ack_count||0); const memberCount=Number(seg.member_count||state.members.length||1);
    const progress=Math.min(100,memberCount?ackCount/memberCount*100:0);
    body=`<div class="narrative-popup-copy">${esc(segments[segmentIndex])}</div><div class="story-ack-progress"><div class="story-ack-line"><span>Leitura da companhia</span><strong>${ackCount}/${memberCount}</strong></div><div class="story-ack-track"><i style="width:${progress}%"></i></div><div class="story-ack-bubbles">${Array.from({length:Math.min(memberCount,6)},(_,i)=>`<span class="story-ack-bubble ${i<ackCount?'done':''}">${i+1}</span>`).join('')}</div></div><div class="modal-actions">${seg.my_ack?'<button class="button button-outline" disabled>Você confirmou · aguardando a companhia</button>':`<button class="button button-primary" data-action="story-segment-ack" data-segment-index="${segmentIndex}" data-segment-count="${segments.length}" ${active?'':'disabled'}>Continuar · ${ackCount}/${memberCount}</button>`}${isHost && ackCount<memberCount?'<button class="button button-quiet button-small" data-action="story-segment-skip">Avançar sem todos</button>':''}</div>`;
  } else if(stage==='voting'){
    const counts=status.vote_counts||{}; const options=(node.options||[]).filter(o=>!narrative.tie_options?.length||narrative.tie_options.includes(o.key));
    const total=Number(status.vote_count||0); const members=Number(status.member_count||state.members.length||0);
    body=`<div class="story-vote-prompt"><p>${esc(node.prompt||'A companhia precisa decidir.')}</p><small>${total}/${members} votos registrados</small></div><div class="story-popup-options">${options.map(o=>{const n=Number(counts[o.key]||0);const selected=status.my_vote===o.key;return `<button class="story-popup-option ${selected?'selected':''}" data-action="story-vote" data-option-key="${esc(o.key)}" ${active?'':'disabled'}><span><strong>${esc(o.label)}</strong><small>${esc(o.description||'')}</small></span><b class="vote-count-badge">${n}</b></button>`;}).join('')}</div>${isHost?`<div class="modal-actions"><button class="button button-outline button-small" data-action="resolve-story-vote" ${total>0&&active?'':'disabled'}>Encerrar votação</button></div>`:''}`;
  } else if(stage==='tie_break'){
    const tie=state.tieBreakStatus||{}; const rolls=tie.rolls||[]; const next=tie.next_user_id; const nextMember=state.members.find(m=>m.user_id===next);
    const rollRows=rolls.map(r=>`<div class="tie-roll-row"><span>${esc(r.name||'Aventureiro')} · ${esc((node.options||[]).find(o=>o.key===r.option_key)?.label||'Opção')}</span><strong>D20 ${Number(r.roll)}</strong></div>`).join('');
    body=`<div class="story-vote-prompt"><p>Empate! Todos os integrantes rolarão um D20, um por vez. A escolha original do jogador com o maior resultado será a vencedora.</p><small>Rodada ${Number(tie.tie_round||1)} · ${rolls.length}/${Number(tie.member_count||state.members.length)} rolagens</small></div><div class="tie-roll-list">${rollRows||'<p class="muted-copy">As rolagens ainda não começaram.</p>'}</div>${tie.is_my_turn?`<button class="button button-primary button-large story-roll-button" data-action="story-tiebreak-roll" ${active?'':'disabled'}>Rolar D20 agora</button>`:`<div class="notice">${nextMember?`Aguardando ${esc(nextMember.character_summary?.name||'o próximo jogador')} rolar o D20.`:'Aguardando a próxima rolagem.'}</div>`}`;
  } else if(stage==='host_tiebreak'){
    const counts=status.vote_counts||{}; const options=(node.options||[]).filter(o=>narrative.tie_options?.includes(o.key));
    body=`<div class="notice">A votação continua empatada. O anfitrião fará a decisão final entre as opções com a maior contagem.</div>${isHost?`<div class="story-popup-options">${options.map(o=>`<button class="story-popup-option" data-action="story-host-tie" data-option-key="${esc(o.key)}"><span><strong>${esc(o.label)}</strong></span><b class="vote-count-badge">${Number(counts[o.key]||0)}</b></button>`).join('')}</div>`:'<p class="muted-copy">Aguardando a decisão final do anfitrião.</p>'}`;
  } else if(stage==='scene' && segmentComplete){
    const outcome=narrative.last_choice?.result_text;
    body=`<div class="notice">Todos terminaram de acompanhar esta parte da história.</div>${outcome?`<div class="story-outcome"><strong>Consequência da decisão anterior</strong><p>${esc(outcome)}</p></div>`:''}${isHost?`<div class="modal-actions"><button class="button button-primary" data-action="advance-story" ${active?'':'disabled'}>Continuar a aventura</button></div>`:'<div class="modal-actions"><span class="tag">Aguardando o anfitrião</span></div>'}`;
  } else if(stage==='chapter_complete'){
    body=`<div class="story-complete"><div class="feature-icon">✦</div><h3>Capítulo concluído</h3><p>${esc(node.narration||'O capítulo foi encerrado. O progresso da companhia está salvo.')}</p><span class="tag tag-green">Progresso salvo</span>${isHost?'<div class="modal-actions"><button class="button button-primary" data-action="start-next-chapter">Iniciar próximo capítulo</button></div>':'<p class="muted-copy">Aguardando o anfitrião iniciar o próximo capítulo.</p>'}</div>`;
  } else return;
  const key=[state.activeCampaign.id,narrative.node_key,stage,segmentIndex,seg.ack_count,seg.segments_complete,status.vote_count,JSON.stringify(status.vote_counts||{}),tieKey(state.tieBreakStatus),pendingEvent.event_key||'none',pendingEvent.status||'none'].join(':');
  if(state.lastStoryPopupKey!==key){ state.lastStoryPopupKey=key; state.masterPopupDismissed=false; }
  if(state.masterPopupDismissed) return;
  openModal(`<div class="modal-kicker">Mestre Virtual · ${esc(node.location||'Aethra')}</div><h2>${esc(node.title||'A aventura continua')}</h2>${body}`,true);
  modalRoot.querySelector('.modal-card')?.classList.add('master-story-modal');
}
function tieKey(tie){return tie?`${tie.tie_round||0}-${(tie.rolls||[]).length}-${tie.next_user_id||''}`:'none';}

function renderSessionPanel() {
  const campaign = state.activeCampaign;
  if (!campaign || campaign.status === 'lobby') return '';
  const isHost = campaign.created_by === state.user.id;
  const status = state.sessionStatus || { started:false, members:[], events:[], history:[] };
  if (state.sessionError) return `<section class="panel session-panel"><div class="eyebrow">Central da sessão · v2.1.0</div><h2>Gestão de sessão indisponível</h2><div class="notice error">${esc(state.sessionError.message || 'Não foi possível carregar a central.')}<br>Execute <code>migration-v2.1.0.sql</code> e atualize a sala.</div></section>`;
  const session = status.current_session;
  const members = (status.members || []).map(m => `<div class="session-member-row"><div class="session-member-avatar">${m.ready ? '✓' : '·'}</div><div class="session-member-copy"><strong>${esc(m.character_name || 'Aventureiro')}</strong><small>${m.role === 'host' ? 'Anfitrião' : 'Jogador'} · Nv. ${Number(m.level || 1)}</small></div><span class="tag ${m.ready ? 'tag-green' : 'tag-muted'}">${m.ready ? 'Pronto' : m.present ? 'Aguardando' : 'Ausente'}</span></div>`).join('');
  const events = (status.events || []).slice(0,8).map(e => {
    const p=e.payload||{};
    const label=e.event_type==='session_started'?'Sessão iniciada':e.event_type==='session_paused'?'Sessão pausada':e.event_type==='session_resumed'?'Sessão retomada':e.event_type==='session_ended'?'Sessão encerrada':e.event_type==='ready_changed'?(p.ready?'Jogador marcou presença':'Jogador retirou prontidão'):e.event_type==='note'?(p.title || 'Anotação'): 'Atualização de sessão';
    return `<li><div><strong>${esc(label)}</strong>${e.event_type==='note'?`<p>${esc(p.body||'')}</p>`:''}</div><small>${formatDate(e.created_at)}${e.visibility==='host'?' · Nota privada':''}</small></li>`;
  }).join('');
  const history = (status.history || []).map(s => `<li><span><strong>Sessão ${Number(s.session_no)} · ${esc(s.title)}</strong><small>${formatDate(s.opened_at)}${s.ended_at?' – encerrada':''}</small></span><span class="tag ${s.status==='completed'?'tag-muted':s.status==='active'?'tag-green':''}">${s.status==='active'?'Ativa':s.status==='paused'?'Pausada':'Concluída'}</span></li>`).join('');
  const canReady = session?.status === 'active';
  const myMember = (status.members||[]).find(m=>m.user_id===state.user.id);
  const readyButton = !isHost && canReady ? `<button class="button ${myMember?.ready?'button-outline':'button-primary'} button-small" data-action="session-ready" data-ready="${myMember?.ready?'false':'true'}">${myMember?.ready?'Cancelar prontidão':'Estou pronto'}</button>` : '';
  const hostControls = isHost ? (!session || session.status==='completed'
    ? `<button class="button button-primary" data-action="session-start">${session?'Iniciar próxima sessão':'Iniciar sessão'}</button>`
    : session.status==='active'
      ? `<div class="session-host-actions"><button class="button button-outline button-small" data-action="session-note">Registrar anotação</button><button class="button button-outline button-small" data-action="session-pause">Pausar sessão</button><button class="button button-danger button-small" data-action="session-end">Encerrar sessão</button></div>`
      : `<div class="session-host-actions"><button class="button button-outline button-small" data-action="session-note">Registrar anotação</button><button class="button button-primary button-small" data-action="session-resume">Retomar sessão</button><button class="button button-danger button-small" data-action="session-end">Encerrar sessão</button></div>`) : '';
  return `<section class="panel session-panel"><div class="session-panel-heading"><div><div class="eyebrow">Mestre Virtual · coordenação da companhia</div><h2>Central da Sessão</h2><p>Prontidão, presença, histórico e anotações compartilhadas em todos os dispositivos.</p></div><span class="tag ${session?.status==='active'?'tag-green':''}">${session?.status==='active'?'Em andamento':session?.status==='paused'?'Pausada':session?'Sessão encerrada':'Ainda não iniciada'}</span></div>
    ${session?`<div class="session-current"><div><small>SESSÃO ${Number(session.session_no)}</small><strong>${esc(session.title)}</strong><span>Iniciada em ${formatDate(session.opened_at)}</span></div><div class="session-readiness"><strong>${Number(status.ready_count||0)}/${Number(status.member_count||state.members.length)}</strong><small>prontos</small></div></div>`:`<div class="notice">A campanha ainda não possui uma sessão registrada. O anfitrião pode iniciar a primeira quando a companhia estiver reunida.</div>`}
    <div class="session-columns"><section><div class="panel-title"><div><h3>Companhia</h3><small>Prontidão para começar ou continuar</small></div>${readyButton}</div><div class="session-member-list">${members||'<p class="muted-copy">Os integrantes aparecerão aqui quando a sessão começar.</p>'}</div></section><section><div class="panel-title"><div><h3>Diário da sessão</h3><small>Últimas movimentações e notas</small></div></div><ol class="session-event-list">${events||'<li><span>Nenhum acontecimento registrado nesta sessão.</span></li>'}</ol></section></div>
    ${hostControls?`<div class="session-controls">${hostControls}<small>Somente o anfitrião controla o estado da sessão. Encerrar uma sessão não encerra nem apaga a campanha.</small></div>`:''}
    ${history?`<details class="session-history"><summary>Histórico de sessões (${(status.history||[]).length})</summary><ol>${history}</ol></details>`:''}
  </section>`;
}

function openSessionNoteModal() {
  openModal(`<div class="modal-kicker">Central da sessão</div><h2>Registrar anotação</h2><p class="modal-description">Registre um resumo ou lembrete para a companhia. Notas privadas ficam visíveis somente ao anfitrião.</p><form class="form-stack" data-form="session-note"><label class="field"><span>Título</span><input name="title" maxlength="100" required placeholder="Ex.: A pista na torre"></label><label class="field"><span>Anotação</span><textarea name="body" rows="5" maxlength="4000" required placeholder="Registre o acontecimento ou lembrete..."></textarea></label><label class="field"><span>Visibilidade</span><select name="visibility"><option value="public">Companhia inteira</option><option value="host">Somente o Mestre</option></select></label><div class="modal-actions"><button class="button button-primary" type="submit">Salvar anotação</button></div></form>`, true);
}

async function submitSessionNote(form) {
  const data=new FormData(form);
  const {data:result,error}=await state.client.rpc('bpa_v19_add_session_note',{p_campaign_id:state.activeCampaign.id,p_title:String(data.get('title')||''),p_body:String(data.get('body')||''),p_visibility:String(data.get('visibility')||'public')});
  if(error) throw error;
  state.sessionStatus=result; closeModal(); render(); showToast('Anotação registrada na sessão.');
}

function renderCampaignControlPanel() {
  const campaign=state.activeCampaign;
  if(!campaign) return '';
  const host=campaign.created_by===state.user.id;
  const o=state.campaignOverview||{};
  const status=campaign.status;
  const map=state.explorationMaps.find(m=>m.key===o.active_map_key)?.name || 'Ainda não iniciado';
  const systemRows=[
    ['Mestre Virtual',o.story_started?'Iniciado':'Preparado'],
    ['Exploração',map],
    ['Combate',o.combat_status==='active'?'Em combate':o.combat_status==='won'?'Vitória':o.combat_status==='lost'?'Derrota':'Sem combate ativo'],
    ['Missões',`${Number(o.active_quests||0)} ativa(s) · ${Number(o.completed_quests||0)} concluída(s)`],
    ['Sessões',String(Number(o.session_count||0))],
    ['Integrantes',String(Number(o.member_count||state.members.length))]
  ];
  return `<section class="panel campaign-control-panel"><div class="campaign-control-head"><div><div class="eyebrow">Continuidade · v2.1.0</div><h2>Central da Campanha</h2><p>Resumo integrado dos módulos e pontos de restauração para preservar a jornada entre sessões e dispositivos.</p></div><span class="tag ${status==='completed'?'tag-green':status==='active'?'tag-green':'tag-muted'}">${status==='completed'?'Concluída':status==='active'?'Ativa':'Pausada / Lobby'}</span></div>
    <div class="campaign-system-grid">${systemRows.map(([label,value])=>`<div class="campaign-system-cell"><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`).join('')}</div>
    ${o.latest_backup?`<div class="campaign-last-save"><span><small>ÚLTIMO SALVAMENTO</small><strong>${esc(o.latest_backup.label)}</strong><em>${formatDate(o.latest_backup.created_at)} · ${Math.max(1,Math.round(Number(o.latest_backup.byte_size||0)/1024))} KB</em></span><span class="tag tag-green">Protegido</span></div>`:`<div class="notice">Ainda não existe um ponto de restauração manual. A campanha já é persistida no Supabase; crie uma cópia para poder voltar a este estado futuramente.</div>`}
    <div class="campaign-control-actions">${host?`<button class="button button-primary" data-action="campaign-create-backup">Criar salvamento agora</button><button class="button button-outline" data-action="campaign-backups">Gerenciar / importar salvamentos</button>${status==='completed'?`<button class="button button-outline" data-action="campaign-reopen">Reabrir campanha</button>`:`<button class="button button-danger" data-action="campaign-complete">Concluir campanha</button>`}<button class="button button-danger button-small" data-action="delete-campaign">Excluir campanha</button>`:'<p class="muted-copy">O anfitrião gerencia os pontos de restauração e o encerramento da campanha.</p>'}</div>
    <small class="campaign-control-footnote">A restauração reverte estado narrativo, mapa, combate, missões, XP, moedas, habilidades, equipamentos e inventário dos personagens que ainda pertencem à companhia. O histórico de auditoria é preservado. A campanha é pausada automaticamente após a restauração.</small>
  </section>`;
}

function downloadCampaignJson(snapshot, label='batalha-por-aethra-backup') {
  const blob=new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url; anchor.download=`${label.replace(/[^a-z0-9_-]+/gi,'-').toLowerCase()}.json`;
  document.body.append(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function createCampaignBackup(label='Salvamento manual') {
  const {data,error}=await state.client.rpc('bpa_v20_create_backup',{p_campaign_id:state.activeCampaign.id,p_label:label});
  if(error) throw error;
  downloadCampaignJson(data.snapshot,`batalha-por-aethra-${state.activeCampaign.code}-backup-${data.id}`);
  await refreshCampaignOverview(state.activeCampaign.id);
  render();
  showToast('Ponto de restauração salvo no Supabase e arquivo JSON exportado.');
  return data;
}

async function loadCampaignBackupList() {
  const {data,error}=await state.client.rpc('bpa_v20_list_backups',{p_campaign_id:state.activeCampaign.id});
  if(error) throw error;
  state.backupList=Array.isArray(data)?data:[];
  return state.backupList;
}

function renderBackupManagerModal() {
  const rows=state.backupList.map(b=>`<article class="backup-row"><div><strong>${esc(b.label)}</strong><small>${formatDate(b.created_at)} · ${Math.max(1,Math.round(Number(b.byte_size||0)/1024))} KB</small></div><div class="backup-row-actions"><button class="button button-outline button-small" data-action="campaign-export-backup" data-backup-id="${b.id}">Exportar</button><button class="button button-danger button-small" data-action="campaign-restore-backup" data-backup-id="${b.id}">Restaurar</button></div></article>`).join('');
  openModal(`<div class="modal-kicker">Central da Campanha</div><h2>Salvamentos e restauração</h2><p class="modal-description">Cada salvamento é armazenado no Supabase e pode ser exportado como JSON. Restaure somente depois de confirmar que escolheu o ponto correto.</p><div class="backup-manager-actions"><form class="backup-create-inline" data-form="backup-create"><input name="label" maxlength="100" placeholder="Nome do salvamento" value="Salvamento manual"><button class="button button-primary" type="submit">Salvar agora</button></form><label class="button button-outline backup-import-label" for="backup-import-file">Importar arquivo JSON</label><input id="backup-import-file" type="file" accept="application/json,.json" hidden></div><div class="backup-list">${rows||'<div class="empty-state">Nenhum salvamento criado ainda.</div>'}</div><div class="notice">Ao restaurar, a campanha será pausada para conferência. Os registros de auditoria anteriores não serão apagados.</div>`,true);
}

async function openBackupManagerModal() {
  await loadCampaignBackupList();
  renderBackupManagerModal();
}

async function restoreCampaignBackup(backupId) {
  if(!window.confirm('Restaurar este ponto? O progresso atual da campanha e dos personagens participantes será substituído pelo estado salvo. A operação não pode ser desfeita sem outro backup.')) return;
  const {data,error}=await state.client.rpc('bpa_v20_restore_backup',{p_campaign_id:state.activeCampaign.id,p_backup_id:backupId});
  if(error) throw error;
  closeModal();
  await fetchCampaignData(state.activeCampaign.id);
  showToast(`Restauração concluída: ${data.restored_characters} personagem(ns) e ${data.restored_quests} missão(ões). A campanha está pausada.`);
}

async function exportCampaignBackup(backupId) {
  const {data,error}=await state.client.rpc('bpa_v20_export_backup',{p_campaign_id:state.activeCampaign.id,p_backup_id:backupId});
  if(error) throw error;
  downloadCampaignJson(data,`batalha-por-aethra-${state.activeCampaign.code}-backup-exportado`);
  showToast('Arquivo JSON exportado.');
}

async function importCampaignBackup(file) {
  const raw=await file.text();
  let snapshot;
  try { snapshot=JSON.parse(raw); } catch { throw new Error('O arquivo selecionado não contém JSON válido.'); }
  if(snapshot?.application!=='Batalha por Aethra' || Number(snapshot?.snapshot_version)!==1) throw new Error('Este não é um backup compatível do Batalha por Aethra v2.1.0.');
  if(snapshot?.campaign_id!==state.activeCampaign.id) throw new Error('O arquivo pertence a outra campanha. Para proteger a companhia, a importação exige o mesmo ID de campanha.');
  if(!window.confirm('Importar e restaurar este arquivo? O estado atual será substituído. A campanha ficará pausada após a operação.')) return;
  const {data,error}=await state.client.rpc('bpa_v20_import_backup',{p_campaign_id:state.activeCampaign.id,p_snapshot:snapshot});
  if(error) throw error;
  closeModal(); await fetchCampaignData(state.activeCampaign.id);
  showToast(`Arquivo importado: ${data.restored_characters} personagem(ns) restaurado(s).`);
}

async function setCampaignCompletion(action) {
  if(action==='complete' && !window.confirm('Concluir esta campanha? Ela ficará marcada como concluída. Você poderá reabri-la depois.')) return;
  const rpc=action==='complete'?'bpa_v20_complete_campaign':'bpa_v20_reopen_campaign';
  const {error}=await state.client.rpc(rpc,{p_campaign_id:state.activeCampaign.id});
  if(error) throw error;
  await fetchCampaignData(state.activeCampaign.id);
  showToast(action==='complete'?'Campanha concluída. O histórico e os salvamentos foram preservados.':'Campanha reaberta e pausada. O anfitrião pode iniciar uma nova sessão.');
}

function renderCompanyRoster() {
  const rows=state.members.map(m=>{
    const c=m.character_summary||{};
    return `<article class="company-member-card"><div class="company-member-miniature"><img src="${esc(c.class_key?miniatureFor(c.class_key):'./assets/portraits/hero-navigator.webp')}" alt="Miniatura ${esc(className(c.class_key))}"></div><div class="company-member-info"><strong>${esc(c.name||'Aventureiro sem ficha')}</strong><span>${esc(className(c.class_key))} · Nível ${Number(c.level||1)}</span><small>${m.role==='host'?'Anfitrião':'Integrante'}</small></div></article>`;
  }).join('');
  return `<section class="panel company-hub"><div class="panel-title"><div><div class="eyebrow">Central da Companhia</div><h2>${esc(state.activeCampaign?.title||'Companhia')}</h2><small>Todos os integrantes e seus aventureiros</small></div><span class="tag">${state.members.length}/6</span></div><div class="company-member-grid">${rows||'<p class="muted-copy">Aguardando integrantes.</p>'}</div></section>`;
}

function renderCampaignRoom() {
  const campaign=state.activeCampaign;
  const isHost=campaign.created_by===state.user.id;
  const storyStarted=Boolean(state.storyStatus?.started);
  const paused=campaign.status==='paused';
  const completed=campaign.status==='completed';
  const combatActive=state.combatStatus?.started && state.combatStatus?.status==='active';
  return `<div class="campaign-room-v22">
    <div class="campaign-room-top"><div><a href="#" class="dice-lab-link" data-action="back-dashboard">← Voltar para Campanha</a><div class="eyebrow">Área dedicada da campanha</div><h1>${esc(campaign.title)}</h1><p>${esc(campaign.code)} · ${paused?'Pausada':completed?'Concluída':'Em andamento'}</p></div><div class="campaign-room-top-actions"><button class="button button-outline button-small" data-action="copy-code">Copiar convite</button>${isHost?'<button class="button button-danger button-small" data-action="delete-campaign">Excluir campanha</button>':''}<button class="icon-button" type="button" data-action="settings" aria-label="Configurações">⚙</button></div></div>
    ${isHost?`<section class="host-control-surface"><div class="eyebrow">Área exclusiva do anfitrião</div><h2>Central da Sessão</h2><p>Pause, retome, encerre a sessão e cuide dos salvamentos da companhia.</p>${renderSessionPanel()}${renderCampaignControlPanel()}</section>`:''}
    ${renderCompanyRoster()}
    <section class="panel campaign-adventure-panel"><div class="eyebrow">Campanha</div>${!storyStarted?`<h2>A companhia está reunida.</h2><p>${isHost?'Quando estiver pronto, inicie a aventura. O Mestre Virtual apresentará a história em etapas.':'Aguardando o anfitrião iniciar a aventura.'}</p>${isHost?`<button class="button button-primary button-large" data-action="start-story" ${paused||completed?'disabled':''}>✦ Iniciar Aventura</button>`:'<div class="notice">A aventura começará quando o anfitrião clicar em Iniciar Aventura.</div>'}`:`<h2>${esc(state.storyStatus?.narrative?.chapter_title||'A aventura está em andamento')}</h2><p>${esc(state.storyStatus?.node?.title||'O Mestre Virtual está conduzindo a companhia.')}</p><div class="campaign-adventure-actions">${combatActive?'<button class="button button-primary" data-action="open-combat-board">Abrir tabuleiro de combate</button>':''}<button class="button button-outline button-small" data-action="reopen-master-popup" ${paused||completed?'disabled':''}>Abrir Mestre Virtual</button><span class="tag ${paused?'tag-muted':'tag-green'}">${paused?'Sessão pausada':'Mestre Virtual ativo'}</span></div>`}</section>
    ${storyStarted && !combatActive ? renderExplorationPanel() : ''}
    ${combatActive?`<section class="panel combat-launch-panel"><div><div class="eyebrow">Combate em andamento</div><h2>O tabuleiro está pronto</h2><p>O tabuleiro compartilhado abre automaticamente para os integrantes. Se precisar, você pode abri-lo novamente.</p></div><button class="button button-primary" data-action="open-combat-board">Abrir tabuleiro</button></section>`:''}
    <details class="campaign-tools-details"><summary>Diário, missões e outras ferramentas</summary>${renderTargetedPromptPanel()}${renderQuestPanel()}${storyStarted?renderCombatPanel():''}</details>
  </div>`;
}

function renderLobby() {
  const campaign=state.activeCampaign;
  const isHost=campaign.created_by===state.user.id;
  if (campaign.status!=='lobby') { app.innerHTML=renderCampaignRoom(); return; }
  const onlineCount=state.online.length;
  app.innerHTML=`<div class="waiting-room-page"><div class="campaign-room-top"><div><a href="#" class="dice-lab-link" data-action="back-dashboard">← Voltar para Campanha</a><div class="eyebrow">Sala de espera</div><h1>${esc(campaign.title)}</h1><p>Reúna sua companhia antes de iniciar a aventura.</p></div><div class="campaign-room-top-actions"><button class="button button-outline" data-action="copy-code">Copiar convite</button>${isHost?'<button class="button button-danger button-small" data-action="delete-campaign">Excluir companhia</button>':'<button class="button button-quiet button-small" data-action="leave-campaign">Sair</button>'}</div></div><section class="lobby-banner"><div class="eyebrow">Código de acesso</div><h2>${isHost?'Convide seus amigos para a companhia.':'Você entrou na companhia.'}</h2><p>${isHost?'Compartilhe o código para que os demais jogadores participem da sala de espera.':'Crie sua ficha e aguarde o anfitrião iniciar.'}</p><div class="lobby-meta"><span class="tag">${state.members.length}/6 integrantes</span><span class="tag">${onlineCount} conectado(s)</span></div><div class="copy-row"><div class="code-display">${esc(campaign.code)}</div><button class="button button-primary" data-action="copy-code">Copiar código</button></div></section>${renderWaitingRoomPanel()}${renderCompanyRoster()}</div>`;
}

function render() {
  const authenticated=Boolean(state.session&&state.user);
  topAccount.textContent=authenticated?'Sair':'Entrar';
  topAccount.dataset.action=authenticated?'sign-out':'auth-login';
  const navRegister=$('#top-register');
  if(navRegister) navRegister.hidden=authenticated;
  const navCampaign=$('#nav-campaign');
  if(navCampaign) navCampaign.textContent='Campanha';
  if(state.activeCampaign) { renderLobby(); return; }
  if(state.page==='library') { renderLibrary(); return; }
  if(state.page==='campaigns') { if(authenticated) renderDashboard(); else renderLanding(); return; }
  if(authenticated) renderDashboard(); else renderLanding();
}

async function loadDashboard() {
  if (!state.client || !state.user) return;
  setConnection(true, 'Conectado');
  const [charactersResult, membershipsResult] = await Promise.all([
    state.client.from('characters').select('*').order('created_at', { ascending: false }),
    state.client.from('campaign_members').select('campaign_id, role, character_id, campaign:campaigns(id,title,code,status,created_by,game_state,revision,created_at)').order('joined_at', { ascending: false })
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
  if (state.activeCampaign.status !== 'active' && (modalRoot.querySelector('.master-story-modal, .targeted-prompt-popup, .map-proposal-popup') || modalRoot.classList.contains('combat-open'))) closeModal();
  await refreshLobbyStatus(campaignId);
  await refreshTargetedPrompts(campaignId);
  await refreshStoryStatus(campaignId);
  await refreshExplorationStatus(campaignId);
  await refreshMapProposalStatus(campaignId);
  await refreshCombatStatus(campaignId);
  await refreshCombatHelpRequests(campaignId);
  await refreshQuestStatus(campaignId);
  await refreshSessionStatus(campaignId);
  await refreshCampaignOverview(campaignId);
  render();
  maybeShowTargetedPromptPopup();
}

async function refreshStoryStatus(campaignId) {
  state.storyStatus = null;
  state.storyError = null;
  const { data, error } = await state.client.rpc('bpa_get_story_status_v13', { p_campaign_id: campaignId });
  if (error) {
    state.storyError = error;
    return;
  }
  state.storyStatus = data || { started: false };
  state.storySegmentStatus=null; state.tieBreakStatus=null;
  if(state.storyStatus?.started){
    const segment=await state.client.rpc('bpa_v22_get_story_segment_status',{p_campaign_id:campaignId});
    if(!segment.error) state.storySegmentStatus=segment.data;
    if(state.storyStatus?.narrative?.stage==='tie_break'){
      const tie=await state.client.rpc('bpa_v22_get_tiebreak_status',{p_campaign_id:campaignId});
      if(!tie.error) state.tieBreakStatus=tie.data;
    }
  }

  // O anfitrião ativa eventos narrativos armazenados no banco somente depois
  // que todos confirmaram a leitura do segmento. Os detalhes privados do evento
  // nunca são enviados ao navegador; a RPC devolve apenas o estado público.
  const isHost=state.activeCampaign?.created_by===state.user?.id;
  const canActivate=isHost && state.activeCampaign?.status==='active' &&
    state.storyStatus?.started && state.storySegmentStatus?.segments_complete &&
    state.storyStatus?.node?.node_key && !state.storyEventActivationBusy;
  if(canActivate){
    state.storyEventActivationBusy=true;
    try{
      const activation=await state.client.rpc('bpa_v24_activate_story_node_event',{p_campaign_id:campaignId});
      if(activation.error){
        console.warn('Evento narrativo preparado:',activation.error);
      } else if(activation.data?.pending_event){
        const pending=activation.data.pending_event;
        state.storyStatus.narrative={...(state.storyStatus.narrative||{}),pending_event:pending};
        if(['open','active'].includes(pending.status)){
          // Suspende a janela narrativa enquanto o evento específico está em curso.
          if(modalRoot.querySelector('.master-story-modal')){
            modalRoot.classList.remove('open','combat-open');
            modalRoot.innerHTML=''; document.body.style.overflow='';
          }
          if(pending.type==='prompt'){
            await refreshTargetedPrompts(campaignId);
            state.lastTargetedPopupKey=null;
            maybeShowTargetedPromptPopup();
          } else if(pending.type==='combat') {
            state.lastCombatModalKey=null;
            await refreshCombatStatus(campaignId);
          }
        }
      }
    } finally { state.storyEventActivationBusy=false; }
  }
  maybeShowNarrativePopup();
}

async function refreshQuestStatus(campaignId) {
  state.questStatus = null;
  state.questError = null;
  const { data, error } = await state.client.rpc('bpa_v18_get_quest_status', { p_campaign_id: campaignId });
  if (error) { state.questError = error; return; }
  state.questStatus = data || { started: false, missions: [] };
}

async function refreshSessionStatus(campaignId) {
  state.sessionError = null;
  const { data, error } = await state.client.rpc('bpa_v19_get_session_status', { p_campaign_id: campaignId });
  if (error) { state.sessionStatus = null; state.sessionError = error; return; }
  state.sessionStatus = data || { started: false, members: [], events: [], history: [] };
}

async function refreshCampaignOverview(campaignId) {
  const { data, error } = await state.client.rpc('bpa_v20_get_campaign_overview', { p_campaign_id: campaignId });
  if (error) { console.error('Resumo integrado da campanha:', error); state.campaignOverview = null; return; }
  state.campaignOverview = data || null;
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
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bpa_campaign_exploration_v14', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await fetchCampaignData(campaignId); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bpa_campaign_exploration_events_v14', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await fetchCampaignData(campaignId); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bpa_campaign_combats_v15', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await fetchCampaignData(campaignId); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bpa_campaign_combat_events_v15', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshCombatStatus(campaignId); await refreshStoryStatus(campaignId); render(); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bpa_campaign_quests_v18', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshQuestStatus(campaignId); render(); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bpa_campaign_quest_events_v18', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshQuestStatus(campaignId); render(); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bpa_campaign_prompts_v21', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshTargetedPrompts(campaignId); await refreshStoryStatus(campaignId); render(); maybeShowTargetedPromptPopup(); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bpa_campaign_sessions_v19', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshSessionStatus(campaignId); render(); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bpa_campaign_session_members_v19', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshSessionStatus(campaignId); render(); } catch (error) { console.error(error); }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bpa_campaign_session_events_v19', filter: `campaign_id=eq.${campaignId}` }, async () => {
      try { await refreshSessionStatus(campaignId); render(); } catch (error) { console.error(error); }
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
    state.explorationStatus = null;
    showToast(error.message || 'Não foi possível abrir esta campanha.', 'error');
    await loadDashboard();
  }
}
async function leaveActiveView() {
  if (state.channel) await state.client.removeChannel(state.channel);
  state.channel = null;
  state.activeCampaign = null;
  state.campaignOverview = null;
  state.backupList = [];
  state.storyStatus = null;
  state.storyError = null;
  state.explorationStatus = null;
  state.explorationError = null;
  state.combatStatus = null;
  state.combatError = null;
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
  if (state.activeCampaign?.status === 'lobby') {
    const assigned = await state.client.rpc('bpa_v22_assign_lobby_character', { p_campaign_id: state.activeCampaign.id, p_character_id: saved.id });
    if (assigned.error) throw assigned.error;
    closeModal();
    await fetchCampaignData(state.activeCampaign.id);
    showToast('Ficha salva e vinculada à sala de espera. Confira os detalhes e marque Estou pronto.');
  } else {
    closeModal(); render(); showToast('Ficha salva. Atributos e recursos iniciais foram calculados.');
  }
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
  const gearBonus = equipmentAttributeBonus(draft.loadout, attributeKey);
  const attributeBonus = modifier(draft.attributes[attributeKey]) + gearBonus;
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
  const resultHtml = `<div class="v426-universal-final"><span>${naturalLabel}</span><strong>${result.total}</strong><small>D20 ${rollsLabel} · Atributo ${formatModifier(modifier(draft.attributes[attributeKey]))} · Equipamento ${formatModifier(gearBonus)}${proficient ? ` · Proficiência +${PROFICIENCY_BONUS}` : ''} · CD ${result.dc}</small></div>`;
  await showFloatingDieRoll({
    sides:20, value:result.natural, theme:String(data.get('theme') || 'ixalan'),
    title:context || `Teste de ${skillName}`, kicker:`${attrName} · ${skillName}`,
    seed:result.rolls.reduce((seed,value,index)=>(seed+value*(index+17)*997)>>>0,Date.now()>>>0),
    resultHtml
  });
  state.rollDraft = null;
}


async function reloadAdventure(characterId, tab = 'abilities') {
  await refreshCharacter(characterId);
  await characterAdventureModal(characterId, tab);
}

async function unlockCharacterAbility(characterId, abilityKey) {
  const result = await state.client.rpc('bpa_unlock_ability_v12', { p_character_id: characterId, p_ability_key: abilityKey });
  if (result.error) throw result.error;
  showToast('Habilidade desbloqueada.');
  await reloadAdventure(characterId, 'abilities');
}

async function toggleCharacterEquipment(characterId, inventoryId, equipped) {
  const result = await state.client.rpc('bpa_equip_item_v12', { p_character_id: characterId, p_inventory_id: inventoryId, p_equipped: equipped });
  if (result.error) throw result.error;
  showToast(equipped ? 'Equipamento vestido.' : 'Equipamento guardado.');
  await reloadAdventure(characterId, 'inventory');
}

async function useCharacterConsumable(characterId, inventoryId) {
  const result = await state.client.rpc('bpa_use_consumable_v12', { p_character_id: characterId, p_inventory_id: inventoryId });
  if (result.error) throw result.error;
  const restored = result.data || {};
  showToast(`Consumível utilizado: +${restored.hp_restored || 0} vida, +${restored.resource_restored || 0} recurso.`);
  await reloadAdventure(characterId, 'inventory');
}

async function sellCharacterItem(characterId, inventoryId) {
  if (!window.confirm('Vender uma unidade deste item pelo valor indicado?')) return;
  const result = await state.client.rpc('bpa_sell_item_v12', { p_character_id: characterId, p_inventory_id: inventoryId, p_quantity: 1 });
  if (result.error) throw result.error;
  showToast(`Item vendido por ${result.data.gold_received} moedas.`);
  await reloadAdventure(characterId, 'inventory');
}

async function submitXpAward(form) {
  const data = new FormData(form);
  const characterId = String(data.get('character_id'));
  const amount = Number(data.get('amount'));
  const reason = String(data.get('reason') || '').trim().slice(0,120);
  const feedback = $('#xp-feedback', form);
  const button = form.querySelector('button[type="submit"]');
  if (!Number.isInteger(amount) || amount < 1 || amount > 5000) {
    feedback.innerHTML = '<div class="notice error">Informe uma recompensa entre 1 e 5.000 XP.</div>'; return;
  }
  button.disabled = true; button.textContent = 'Registrando experiência…';
  const result = await state.client.rpc('bpa_award_xp_v12', { p_character_id: characterId, p_amount: amount, p_reason: reason });
  if (result.error) {
    feedback.innerHTML = `<div class="notice error">${esc(result.error.message)}</div>`;
    button.disabled = false; button.textContent = 'Conceder XP'; return;
  }
  const outcome = result.data || {};
  const isOwnCharacter = state.characters.some(item => item.id === characterId);
  closeModal();
  if (isOwnCharacter) await refreshCharacter(characterId);
  if (state.activeCampaign) await fetchCampaignData(state.activeCampaign.id);
  const levelMessage = outcome.levels_gained ? ` Avançou ${outcome.levels_gained} nível(is) e recebeu ${outcome.talent_points_gained} ponto(s) de talento.` : '';
  showToast(`${amount} XP concedidos.${levelMessage}`);
  if (isOwnCharacter) await characterAdventureModal(characterId, 'abilities');
}

async function submitItemPurchase(form) {
  const data = new FormData(form);
  const characterId = String(data.get('character_id'));
  const itemKey = String(data.get('item_key') || '');
  const quantity = Number(data.get('quantity'));
  if (!itemKey || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Error('Selecione um item e uma quantidade válida.');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Concluindo compra…';
  const result = await state.client.rpc('bpa_purchase_item_v12', { p_character_id: characterId, p_item_key: itemKey, p_quantity: quantity });
  if (result.error) {
    const note = document.createElement('div'); note.className = 'notice error'; note.textContent = result.error.message;
    form.prepend(note); button.disabled = false; button.textContent = 'Comprar item'; return;
  }
  showToast(`Compra concluída. Saldo: ${formatXp(result.data.gold_remaining)} moedas.`);
  await reloadAdventure(characterId, 'inventory');
}

async function submitShopPurchase(form) {
  const data = new FormData(form);
  const characterId = String(data.get('character_id') || '');
  const shopKey = String(data.get('shop_key') || '');
  const npcKey = String(data.get('npc_key') || '');
  const itemKey = String(data.get('item_key') || '');
  const quantity = Number(data.get('quantity'));
  if (!characterId || !shopKey || !itemKey || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Error('Confira o item e a quantidade da compra.');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Concluindo…';
  const result = await state.client.rpc('bpa_purchase_from_shop_v17', {
    p_campaign_id: state.activeCampaign.id, p_character_id: characterId, p_shop_key: shopKey, p_item_key: itemKey, p_quantity: quantity
  });
  if (result.error) {
    const note = document.createElement('div'); note.className = 'notice error'; note.textContent = result.error.message;
    form.prepend(note); button.disabled = false; button.textContent = 'Comprar'; return;
  }
  showToast(`Compra concluída: ${result.data.item_name} × ${result.data.quantity}. Saldo: ${formatXp(result.data.gold_remaining)} moedas.`);
  await openNpcShopModal(npcKey);
}

async function submitCreateCampaign(form) {
  const data = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Criando companhia…';
  const result = await state.client.rpc('create_campaign', {
    p_title: String(data.get('title') || '').trim(),
    p_character_id: null
  });
  if (result.error) {
    $('#campaign-feedback', form).innerHTML = `<div class="notice error">${esc(result.error.message)}</div>`;
    button.disabled = false; button.textContent = 'Criar companhia';
    return;
  }
  const created = Array.isArray(result.data) ? result.data[0] : result.data;
  closeModal();
  await loadDashboard();
  await openCampaign(created.campaign_id);
  showToast(`Companhia criada. Código: ${created.invite_code}`);
}

async function submitJoinCampaign(form) {
  const data = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Entrando…';
  const result = await state.client.rpc('bpa_v21_join_campaign_waiting', { p_code: String(data.get('code') || '').trim().toUpperCase() });
  if (result.error) {
    $('#join-feedback', form).innerHTML = `<div class="notice error">${esc(result.error.message)}</div>`;
    button.disabled = false; button.textContent = 'Entrar na companhia';
    return;
  }
  const joined = Array.isArray(result.data) ? result.data[0] : result.data;
  closeModal();
  await loadDashboard();
  await openCampaign(joined.campaign_id);
  showToast('Você entrou na sala de espera. Crie sua ficha e marque Pronto.');
}

async function checkConnectionFromSettings() {
  const form = $('#settings-form', modalRoot);
  const feedback = $('#settings-feedback', modalRoot);
  const url = String(new FormData(form).get('url') || '').trim().replace(/\/$/, '');
  const key = String(new FormData(form).get('key') || '').trim();
  if (!/^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(url) || key.length < 20 || /service_role|secret/i.test(key)) {
    feedback.innerHTML = '<div class="notice error">Informe URL e chave pública válidas para testar a conexão.</div>'; return;
  }
  const button = form.querySelector('[data-action="check-connection"]');
  button.disabled = true; button.textContent = 'Testando…';
  try {
    const health = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key } });
    if (!health.ok) throw new Error(`Servidor Supabase respondeu com HTTP ${health.status}. Confira a URL e a chave pública.`);
    const previousConfig = resolveConfig();
    const canCheckProtectedData = url === previousConfig.url && Boolean(state.session?.access_token);
    if (canCheckProtectedData) {
      const testClient = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${state.session.access_token}` } }
      });
      const { error: tableError } = await testClient.from('campaigns').select('id').limit(1);
      if (tableError) throw new Error(`Servidor acessível, mas a consulta autenticada ao banco falhou: ${tableError.message}`);
      feedback.innerHTML = '<div class="notice notice-success">Conexão estabelecida. Auth e banco de campanhas responderam usando sua sessão atual.</div>';
    } else {
      feedback.innerHTML = '<div class="notice notice-success">Servidor Supabase acessível. Salve a configuração e entre na conta para validar as tabelas protegidas.</div>';
    }
  } catch (error) {
    feedback.innerHTML = `<div class="notice error">Falha no teste de conexão: ${esc(error.message || 'Não foi possível alcançar o Supabase.')}</div>`;
  } finally { button.disabled = false; button.textContent = 'Testar conexão'; }
}

async function deleteOwnAccount() {
  if (!state.client || !state.user) throw new Error('Entre na sua conta antes de solicitar a exclusão.');
  const phrase = window.prompt('Esta ação é permanente. Para confirmar, digite EXCLUIR MINHA CONTA:');
  if (phrase !== 'EXCLUIR MINHA CONTA') return;
  const result = await state.client.functions.invoke('delete-account', { body: {} });
  if (result.error) throw new Error(`A função segura delete-account não concluiu: ${result.error.message}. Confira a publicação da Edge Function no Supabase.`);
  await state.client.auth.signOut();
  state.session=null; state.user=null; state.characters=[]; state.campaigns=[]; state.activeCampaign=null; state.members=[];
  closeModal(); setConnection(false,'Conta excluída'); render(); showToast('Conta e dados vinculados excluídos.');
}

async function submitPromptCreate(form) {
  const data = new FormData(form);
  const type = String(data.get('event_type') || 'vote');
  const options = type === 'vote' ? String(data.get('options') || '').split('\n').map(x=>x.trim()).filter(Boolean).map((label,i)=>({key:`choice_${i+1}`,label})) : [];
  const targetRaw = String(data.get('target_user_id') || '').trim();
  const { error } = await state.client.rpc('bpa_v22_create_prompt', {
    p_campaign_id: state.activeCampaign.id, p_event_type: type,
    p_visibility: String(data.get('visibility') || 'public'), p_target_user_id: targetRaw || null,
    p_prompt: String(data.get('prompt') || '').trim(), p_options: options,
    p_die_sides: Number(data.get('die_sides') || 20), p_difficulty: Number(data.get('difficulty') || 10),
    p_attribute_label: String(data.get('attribute_label')||'').trim() || null,
    p_skill_label: String(data.get('skill_label')||'').trim() || null
  });
  if (error) throw error;
  closeModal(); await refreshTargetedPrompts(state.activeCampaign.id); render(); showToast('Solicitação enviada pelo Mestre Virtual.');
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
  const previousConfig = resolveConfig();
  const activeCampaignId = state.activeCampaign?.id || null;
  const sameProject = url === previousConfig.url;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ url, key }));
  closeModal();
  if (state.channel && state.client) await state.client.removeChannel(state.channel);
  state.channel = null;
  if (!sameProject) {
    state.session = null; state.user = null; state.characters = []; state.campaigns = [];
    state.activeCampaign = null; state.members = [];
  }
  state.client = null;
  initializeClient();
  if (!state.client) { render(); showToast('Configuração salva, mas a conexão ainda não está pronta.', 'error'); return; }
  const { data: sessionData, error: sessionError } = await state.client.auth.getSession();
  if (sessionError) throw sessionError;
  state.session = sessionData.session;
  state.user = sessionData.session?.user || null;
  if (state.user) {
    await loadDashboard();
    if (sameProject && activeCampaignId) await openCampaign(activeCampaignId);
    showToast(sameProject ? 'Conexão restabelecida. Sua sessão foi mantida.' : 'Conexão configurada. Você já pode entrar e criar sua sala.');
  } else {
    render();
    showToast('Conexão configurada. Entre na sua conta para continuar.');
  }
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

async function runStoryAction(rpcName, args, successMessage) {
  if (!state.activeCampaign) throw new Error('Abra uma campanha primeiro.');
  const result = await state.client.rpc(rpcName, args);
  if (result.error) throw result.error;
  // Recarrega o snapshot completo após cada voto/avanço; isso busca a cena,
  // contagens, confirmações de leitura e desempate já confirmados pelo banco.
  await fetchCampaignData(state.activeCampaign.id);
  if (state.storyError) throw new Error(state.storyError.message || 'Não foi possível atualizar a etapa da história.');
  render();
  if (successMessage) showToast(successMessage);
  return result.data;
}

async function handleAction(action, button) {
  switch (action) {
    case 'auth-login': authModal('login'); break;
    case 'auth-register': authModal('register'); break;
    case 'top-register': authModal('register'); break;
    case 'settings': settingsModal(); break;
    case 'settings-reconnect': await reconnectSavedConnection(); break;
    case 'navigate-home': state.page='home'; if(state.activeCampaign) await leaveActiveView(); else render(); break;
    case 'navigate-library': state.page='library'; if(state.activeCampaign) await leaveActiveView(); else render(); break;
    case 'navigate-campaigns': state.page='campaigns'; if(state.activeCampaign) await leaveActiveView(); else if(state.user) await loadDashboard(); else {render(); authModal('login');} break;
    case 'open-campaign-options': state.page='campaigns'; if(!state.user) authModal('login'); else await loadDashboard(); break;
    case 'close-modal': closeModal(); break;
    case 'dismiss-roll': button.closest('.dice-overlay')?.remove(); break;
    case 'create-character': if (!state.user) authModal('register'); else createCharacterModal(); break;
    case 'character-sheet': await characterSheetModal(button.dataset.id); break;
    case 'character-adventure': await characterAdventureModal(button.dataset.id, 'abilities'); break;
    case 'adventure-tab': await characterAdventureModal(button.dataset.id, button.dataset.tab || 'abilities'); break;
    case 'back-character-sheet': await characterSheetModal(button.dataset.id); break;
    case 'open-xp-award': openXpAwardModal(button.dataset.id); break;
    case 'claim-level-milestone': await claimLevelMilestone(button.dataset.id, button.dataset.level); break;
    case 'quest-activate': await runQuestAction('bpa_v18_activate_quest', { p_campaign_id: state.activeCampaign.id, p_quest_key: button.dataset.questKey }, 'Missão aceita pela companhia.'); break;
    case 'quest-progress': { const result = await runQuestAction('bpa_v18_advance_quest', { p_campaign_id: state.activeCampaign.id, p_quest_key: button.dataset.questKey, p_delta: 1 }, null); showToast(result.status === 'completed' ? 'Objetivo concluído! A missão está pronta para receber recompensas.' : `Progresso registrado: ${result.progress_count}/${result.objective_count}.`); break; }
    case 'quest-claim': { const result = await runQuestAction('bpa_v18_claim_quest_rewards', { p_campaign_id: state.activeCampaign.id, p_quest_key: button.dataset.questKey }, null); showToast(`Recompensas distribuídas para ${result.characters} personagem(ns): ${result.xp_per_character} XP e ${result.gold_per_character} moedas por personagem.`); await fetchCampaignData(state.activeCampaign.id); break; }
    case 'unlock-ability': await unlockCharacterAbility(button.dataset.id, button.dataset.ability); break;
    case 'toggle-equipment': await toggleCharacterEquipment(button.dataset.id, button.dataset.inventory, button.dataset.equipped === 'true'); break;
    case 'use-consumable': await useCharacterConsumable(button.dataset.id, button.dataset.inventory); break;
    case 'sell-item': await sellCharacterItem(button.dataset.id, button.dataset.inventory); break;
    case 'visit-shop': await openNpcShopModal(button.dataset.npcKey); break;
    case 'shop-sell': await sellAtShop(button.dataset.inventory, button.dataset.shopKey, button.dataset.npcKey); break;
    case 'forge-craft': await forgeCraft(button.dataset.recipeKey, button.dataset.shopKey, button.dataset.npcKey); break;
    case 'forge-upgrade': await forgeUpgrade(button.dataset.inventory, button.dataset.shopKey, button.dataset.npcKey); break;
    case 'edit-character': if (!state.user) authModal('login'); else createCharacterModal(button.dataset.id); break;
    case 'roll-check': await rollCheckModal(button.dataset.id, button.dataset.attribute || 'forca'); break;
    case 'create-campaign': if (!state.user) authModal('login'); else createCampaignModal(); break;
    case 'join-campaign': if (!state.user) authModal('login'); else joinCampaignModal(); break;
    case 'open-campaign': state.page='campaigns'; await openCampaign(button.dataset.id); break;
    case 'back-dashboard': state.page='campaigns'; if (state.channel) await state.client.removeChannel(state.channel); state.channel = null; state.activeCampaign = null; state.storyStatus = null; state.storyError = null; state.explorationStatus = null; state.explorationError = null; state.combatStatus = null; state.combatError = null; state.questStatus = null; state.questError = null; await loadDashboard(); break;
    case 'copy-code':
      try { await navigator.clipboard.writeText(state.activeCampaign.code); showToast('Código copiado. Compartilhe com os jogadores.'); }
      catch { showToast(`Código da campanha: ${state.activeCampaign.code}`); }
      break;
    case 'start-session': await updateCampaignStatus('active'); break;
    case 'pause-session': await updateCampaignStatus('paused'); break;
    case 'session-start': { const {data,error}=await state.client.rpc('bpa_v19_start_session',{p_campaign_id:state.activeCampaign.id,p_title:null}); if(error) throw error; state.sessionStatus=data; await fetchCampaignData(state.activeCampaign.id); showToast('Sessão retomada.'); break; }
    case 'lobby-ready': { const {data,error}=await state.client.rpc('bpa_v21_set_lobby_ready',{p_campaign_id:state.activeCampaign.id,p_ready:button.dataset.ready==='true'}); if(error) throw error; state.lobbyStatus=data; render(); showToast(button.dataset.ready==='true'?'Você está pronto para começar.':'Prontidão cancelada.'); break; }
    case 'assign-lobby-character': await assignLobbyCharacter(); break;
    case 'delete-lobby-character': { if(!window.confirm('Excluir esta ficha? Ela será removida da sala de espera e não poderá ser recuperada.')) break; const {error}=await state.client.rpc('bpa_v22_delete_lobby_character',{p_campaign_id:state.activeCampaign.id,p_character_id:button.dataset.id}); if(error) throw error; await loadDashboard(); await fetchCampaignData(state.activeCampaign.id); showToast('Ficha excluída da sala de espera.'); break; }
    case 'lobby-start-campaign': { const {data,error}=await state.client.rpc('bpa_v21_start_campaign',{p_campaign_id:state.activeCampaign.id}); if(error) throw error; await fetchCampaignData(state.activeCampaign.id); showToast('Sala da companhia iniciada. O anfitrião pode clicar em Iniciar Aventura quando desejar.'); break; }
    case 'session-pause': { const {data,error}=await state.client.rpc('bpa_v19_control_session',{p_campaign_id:state.activeCampaign.id,p_action:'pause',p_summary:''}); if(error) throw error; state.sessionStatus=data; await fetchCampaignData(state.activeCampaign.id); showToast('Sessão pausada com o progresso preservado.'); break; }
    case 'session-resume': { const {data,error}=await state.client.rpc('bpa_v19_control_session',{p_campaign_id:state.activeCampaign.id,p_action:'resume',p_summary:''}); if(error) throw error; state.sessionStatus=data; state.masterPopupDismissed=false; state.lastStoryPopupKey=null; await fetchCampaignData(state.activeCampaign.id); showToast('Sessão retomada.'); break; }
    case 'session-end': { if(!window.confirm('Encerrar esta sessão? A campanha continuará salva e poderá receber uma nova sessão.')) break; const {data,error}=await state.client.rpc('bpa_v19_control_session',{p_campaign_id:state.activeCampaign.id,p_action:'end',p_summary:''}); if(error) throw error; state.sessionStatus=data; await fetchCampaignData(state.activeCampaign.id); showToast('Sessão encerrada. A campanha permanece salva.'); break; }
    case 'session-ready': { const {data,error}=await state.client.rpc('bpa_v19_set_ready',{p_campaign_id:state.activeCampaign.id,p_ready:button.dataset.ready==='true'}); if(error) throw error; state.sessionStatus=data; render(); showToast(button.dataset.ready==='true'?'Prontidão registrada.':'Prontidão removida.'); break; }
    case 'prompt-create': openPromptCreateModal(); break;
    case 'prompt-vote': await respondToPrompt(button.dataset.promptId, button.dataset.optionKey); break;
    case 'prompt-roll-open': { const p=state.targetedPrompts.find(item=>item.id===button.dataset.promptId); if(!p) throw new Error('Solicitação não encontrada.'); openModal(`<div class="modal-kicker">Mestre Virtual · rolagem solicitada</div><h2>Prepare seu dado D${Number(p.die_sides)}</h2><p class="modal-description">${esc(p.prompt)}</p><div class="notice">Atributo: ${esc(p.attribute_label||'Atributo indicado pelo Mestre')} · Perícia: ${esc(p.skill_label||'Sem perícia adicional')} · Dado: D${Number(p.die_sides)} · CD ${Number(p.difficulty)} · resultado mínimo ${Number(p.difficulty)}.</div>${p.visibility==='secret'?'<p class="prompt-secret-warning">SEGREDO — apenas você deve saber. Não diga em voz alta nem compartilhe com os demais.</p>':''}<div class="modal-actions"><button class="button button-quiet" data-action="close-modal">Cancelar</button><button class="button button-primary" data-action="prompt-roll" data-prompt-id="${p.id}">Rolar D${Number(p.die_sides)}</button></div>`); break; }
    case 'prompt-roll': await respondToPrompt(button.dataset.promptId); break;
    case 'check-connection': await checkConnectionFromSettings(); break;
    case 'delete-account': await deleteOwnAccount(); break;
    case 'session-note': openSessionNoteModal(); break;
    case 'campaign-create-backup': await createCampaignBackup(); break;
    case 'campaign-backups': await openBackupManagerModal(); break;
    case 'campaign-export-backup': await exportCampaignBackup(button.dataset.backupId); break;
    case 'campaign-restore-backup': await restoreCampaignBackup(button.dataset.backupId); break;
    case 'campaign-complete': await setCampaignCompletion('complete'); break;
    case 'campaign-reopen': await setCampaignCompletion('reopen'); break;
    case 'reopen-master-popup': { state.masterPopupDismissed=false; state.lastStoryPopupKey=null; await refreshStoryStatus(state.activeCampaign.id); break; }
    case 'start-story': { const {error}=await state.client.rpc('bpa_v22_start_adventure',{p_campaign_id:state.activeCampaign.id}); if(error) throw error; state.masterPopupDismissed=false; state.lastStoryPopupKey=null; await fetchCampaignData(state.activeCampaign.id); showToast('A aventura começou. Acompanhem a primeira parte da narrativa.'); break; }
    case 'start-next-chapter': { const {data,error}=await state.client.rpc('bpa_v24_start_next_chapter',{p_campaign_id:state.activeCampaign.id}); if(error) throw error; state.masterPopupDismissed=false; state.lastStoryPopupKey=null; await fetchCampaignData(state.activeCampaign.id); showToast(data?.message || 'O próximo capítulo começou.'); break; }
    case 'story-segment-ack': { const {error}=await state.client.rpc('bpa_v22_ack_story_segment',{p_campaign_id:state.activeCampaign.id,p_segment_index:Number(button.dataset.segmentIndex),p_segment_count:Number(button.dataset.segmentCount)}); if(error) throw error; await refreshStoryStatus(state.activeCampaign.id); break; }
    case 'story-segment-skip': { const {error}=await state.client.rpc('bpa_v22_host_skip_story_segment',{p_campaign_id:state.activeCampaign.id}); if(error) throw error; await refreshStoryStatus(state.activeCampaign.id); showToast('O anfitrião avançou a leitura da narrativa.'); break; }
    case 'story-tiebreak-roll': { const {data,error}=await state.client.rpc('bpa_v22_record_tiebreak_roll',{p_campaign_id:state.activeCampaign.id}); if(error) throw error; await fetchCampaignData(state.activeCampaign.id); await showPromptDiceResult(data.roll,{die_sides:20,difficulty:1,purpose:'tie',prompt:'Seu resultado será comparado aos demais jogadores para decidir o caminho da companhia.'}); if(data.status==='resolved') showToast(`Desempate concluído: ${data.maximum} no D20. A opção do jogador vencedor será seguida.`); else if(data.status==='reroll') showToast('Empate no maior resultado. Somente os jogadores empatados rolarão novamente.'); else showToast(`Você rolou ${data.roll} no D20. Aguarde os próximos jogadores.`); break; }
    case 'story-vote': { const outcome = await runStoryAction('bpa_vote_story_option_v13', { p_campaign_id: state.activeCampaign.id, p_option_key: button.dataset.optionKey }, null); showToast(outcome.status === 'auto_resolved' ? 'Todos votaram. O Mestre Virtual aplicou a opção mais votada.' : outcome.status === 'tie_break' ? 'Empate! Uma nova votação foi aberta.' : outcome.status === 'host_tiebreak' ? 'O empate persistiu. O anfitrião fará a decisão final.' : 'Seu voto foi registrado.'); break; }
    case 'resolve-story-vote': { const outcome = await runStoryAction('bpa_resolve_story_vote_v13', { p_campaign_id: state.activeCampaign.id }, null); showToast(outcome.status === 'resolved' ? 'A escolha mais votada foi aplicada.' : outcome.status === 'tie_break' ? 'Empate! Uma nova votação foi aberta.' : 'Empate persistente. O anfitrião decidirá.'); break; }
    case 'story-host-tie': await runStoryAction('bpa_resolve_story_tie_v13', { p_campaign_id: state.activeCampaign.id, p_option_key: button.dataset.optionKey }, 'Desempate resolvido.'); break;
    case 'advance-story': await runStoryAction('bpa_advance_story_scene_v13', { p_campaign_id: state.activeCampaign.id }, 'A história avançou.'); break;
    case 'select-exploration-map': openExplorationMapModal(); break;
    case 'open-combat-encounters': openCombatEncountersModal(); break;
    case 'start-combat': await startCombat(button.dataset.encounterKey); break;
    case 'open-combat-board': await openCombatBoardModal(); break;
    case 'combat-open-inventory': { const id=explorationMemberCharacter(); if(!id) throw new Error('Sua ficha não está vinculada à companhia.'); await characterAdventureModal(id,'inventory'); break; }
    case 'combat-help': openCombatHelpModal(); break;
    case 'combat-help-respond': openCombatHelpResponseModal(button.dataset.requestId); break;
    case 'combat-help-dismiss': await dismissCombatHelp(button.dataset.requestId); break;
    case 'dismiss-targeted-popup': button.closest('.combat-floating-prompt')?.remove(); break;
    case 'dismiss-combat-help-popup': button.closest('.combat-floating-help-response')?.remove(); break;
    case 'combat-action': await performCombatAction(button.dataset.combatAction, button.dataset.targetId || null, button.dataset.abilityKey || null); break;
    case 'claim-combat-rewards': await claimCombatRewards(); break;
    case 'set-exploration-map': {
      const result = await state.client.rpc('bpa_set_exploration_map_v14',{p_campaign_id:state.activeCampaign.id,p_map_key:button.dataset.mapKey});
      if (result.error) throw result.error;
      state.explorationStatus = result.data; closeModal(); render(); showToast('O cenário da companhia foi atualizado.');
      break;
    }
    case 'open-map-point': await openExplorationPointModal(button.dataset.pointKey); break;
    case 'map-proposal-vote': { const {error}=await state.client.rpc('bpa_v22_vote_map_proposal',{p_proposal_id:state.mapProposalStatus?.proposal?.id,p_vote_kind:button.dataset.voteKind,p_vote_value:button.dataset.voteValue}); if(error) throw error; await refreshMapProposalStatus(state.activeCampaign.id); showToast('Voto de interação registrado.'); break; }
    case 'map-proposal-host-tie': { const {error}=await state.client.rpc('bpa_v22_resolve_map_action_tie',{p_proposal_id:state.mapProposalStatus?.proposal?.id,p_action_key:button.dataset.voteValue}); if(error) throw error; await fetchCampaignData(state.activeCampaign.id); showToast('Empate resolvido. A ação escolhida foi realizada.'); break; }
    case 'explore-point': await performExplorationAction(button.dataset.pointKey,button.dataset.exploreAction); break;
    case 'search-exploration-area': await performAreaSearch(); break;
    case 'npc-talk': await talkToNpc(button.dataset.npcKey); break;
    case 'npc-choice': await chooseNpcDialogue(button.dataset.npcKey, button.dataset.choiceKey); break;
    case 'npc-reopen': { const npc = state.explorationNpcs.find(item => item.key === button.dataset.npcKey); if (!npc) throw new Error('NPC não encontrado.'); openNpcDialogueModal(npc); break; }
    case 'npc-master-notes': await showNpcMasterNotes(button.dataset.npcKey); break;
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
      state.session = null; state.user = null; state.characters = []; state.campaigns = []; state.activeCampaign = null; state.storyStatus = null; state.storyError = null; state.explorationStatus = null; state.explorationError = null; state.combatStatus = null; state.combatError = null; state.questStatus = null; state.questError = null; state.sessionStatus=null; state.sessionError=null; state.campaignOverview=null; state.backupList=[];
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
  if (!state.client && !['settings','check-connection','settings-reconnect'].includes(target.dataset.action)) {
    settingsModal(); showToast('Configure a conexão com o Supabase primeiro.'); return;
  }
  if (state.busy) return;
  state.busy = true;
  try { await handleAction(target.dataset.action, target); }
  catch (error) { console.error(error); showToast(error.message || 'Ocorreu um erro inesperado.', 'error'); }
  finally { state.busy = false; }
});
document.querySelector('.site-nav')?.addEventListener('click', async event => {
  const button=event.target.closest('[data-nav-action]'); if(!button) return;
  event.preventDefault(); const action=button.dataset.navAction;
  try { await handleAction(action,button); } catch(error){ console.error(error); showToast(error.message||'Não foi possível abrir esta área.','error'); }
});
$('#top-register')?.addEventListener('click',()=>authModal('register'));
$('#top-settings')?.addEventListener('click',()=>settingsModal());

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
  if (actionTarget.hasAttribute('data-settings-tab')) { settingsModal(actionTarget.dataset.settingsTab); return; }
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
  if (['character-adventure','adventure-tab','back-character-sheet','open-xp-award','unlock-ability','toggle-equipment','use-consumable','sell-item','roll-check','open-map-point','map-proposal-vote','map-proposal-host-tie','story-segment-ack','story-segment-skip','story-tiebreak-roll','open-combat-board','combat-open-inventory','combat-help','combat-help-respond','combat-help-dismiss','dismiss-targeted-popup','dismiss-combat-help-popup','delete-lobby-character','select-exploration-map','set-exploration-map','explore-point','search-exploration-area','npc-talk','npc-choice','npc-reopen','npc-master-notes','start-combat','visit-shop','shop-sell','forge-craft','forge-upgrade','campaign-export-backup','campaign-restore-backup','story-vote','story-host-tie','resolve-story-vote','advance-story','start-story','start-next-chapter','reopen-master-popup','combat-open-inventory','combat-help','combat-help-respond','lobby-ready','assign-lobby-character','lobby-start-campaign','prompt-create','prompt-vote','prompt-roll-open','prompt-roll','check-connection','settings-reconnect','delete-account','session-start','session-pause','session-resume','session-end','session-ready','session-note','campaign-create-backup','campaign-backups','campaign-complete','campaign-reopen'].includes(action)) {
    if (state.busy) return;
    state.busy = true;
    try { await handleAction(action, actionTarget); } catch (error) { console.error(error); showToast(error.message || 'Não foi possível concluir a operação.', 'error'); }
    finally { state.busy = false; }
    return;
  }
  if (action === 'close-modal') closeModal();
  else if (action === 'auth-login') authModal('login');
  else if (action === 'auth-register') authModal('register');
  else if (action === 'settings') settingsModal();
  else if (action === 'character-sheet') await characterSheetModal(actionTarget.dataset.id);
  else if (action === 'edit-character') { const id = actionTarget.dataset.id; closeModal(); createCharacterModal(id); }
  else if (action === 'roll-check') { const id = actionTarget.dataset.id; const attr = actionTarget.dataset.attribute || 'forca'; closeModal(); await rollCheckModal(id, attr); }
  else if (action === 'dismiss-roll') actionTarget.closest('.dice-overlay')?.remove();
  else if (action === 'prompt-roll') { if(state.busy) return; state.busy=true; try { await handleAction('prompt-roll', actionTarget); } catch(e){showToast(e.message,'error')} finally {state.busy=false;} }
});
modalRoot.addEventListener('change', async event => {
  if (event.target?.id === 'settings-dice-theme') {
    localStorage.setItem('bpa.dice.theme.v1', event.target.value);
    const preview = modalRoot.querySelector('.settings-dice-preview');
    if (preview) {
      preview.dataset.theme = event.target.value;
      const labels = {ixalan:'Ixalan bronze',aethra:'Ouro de Aethra',obsidian:'Obsidiana',glacial:'Prata glacial',runes:'Runas de Aethra',elvish:'Numerais Élficos'};
      const label = preview.querySelector('.settings-dice-preview-heading small');
      if (label) label.textContent = labels[event.target.value] || 'Tema selecionado';
    }
    showToast('Tema dos dados salvo neste dispositivo.');
    return;
  }
  if (event.target?.id === 'prompt-type') {
    const voteFields = $('#prompt-vote-fields', modalRoot); const rollFields = $('#prompt-roll-fields', modalRoot);
    if (voteFields) voteFields.hidden = event.target.value !== 'vote';
    if (rollFields) rollFields.hidden = event.target.value !== 'roll';
    return;
  }
  if(event.target?.id==='backup-import-file' && event.target.files?.[0]) {
    if(state.busy) return;
    state.busy=true;
    try { await importCampaignBackup(event.target.files[0]); }
    catch(error) { console.error(error); showToast(error.message||'Não foi possível importar o salvamento.','error'); }
    finally { state.busy=false; event.target.value=''; }
    return;
  }
  if (event.target?.id !== 'roll-attribute' || !state.rollDraft) return;
  const skillSelect = $('#roll-skill', modalRoot);
  const classInfo = CLASS_OPTIONS.find(item => item.id === state.rollDraft.classKey) || CLASS_OPTIONS[0];
  const key = event.target.value;
  if (!skillSelect) return;
  skillSelect.innerHTML = `<option value="">Somente atributo</option>${SKILLS.filter(skill => skill.attribute === key).map(skill => `<option value="${skill.id}">${skill.name}${classInfo.skills.includes(skill.id) ? ' · Proficiente' : ''}</option>`).join('')}`;
  const gearNote = $('#roll-gear-bonus', modalRoot);
  if (gearNote) gearNote.textContent = `Bônus do equipamento neste atributo: ${formatModifier(equipmentAttributeBonus(state.rollDraft.loadout, key))}.`;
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
      case 'prompt-create': await submitPromptCreate(form); break;
      case 'character': await submitCharacter(form); break;
      case 'roll-check': await submitRollCheck(form); break;
      case 'xp-award': await submitXpAward(form); break;
      case 'buy-item': await submitItemPurchase(form); break;
      case 'shop-purchase': await submitShopPurchase(form); break;
      case 'create-campaign': await submitCreateCampaign(form); break;
      case 'join-campaign': await submitJoinCampaign(form); break;
      case 'session-note': await submitSessionNote(form); break;
      case 'combat-help': await submitCombatHelp(form); break;
      case 'combat-help-response': await submitCombatHelpResponse(form); break;
      case 'backup-create': { const data=new FormData(form); await createCampaignBackup(String(data.get('label')||'Salvamento manual')); await openBackupManagerModal(); break; }
    }
  } catch (error) { console.error(error); showToast(error.message || 'Não foi possível concluir a operação.', 'error'); }
  finally { state.busy = false; }
});

async function boot() {
  try { await loadExplorationAssets(); } catch (error) { console.error(error); state.explorationError = error; }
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
