import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app');
const modalRoot = $('#modal-root');
const toastRoot = $('#toast-root');
const connectionState = $('#connection-state');
const topAccount = $('#top-account');
const STORAGE_KEY = 'batalha-por-aethra.supabase.v1';

const CLASS_OPTIONS = [
  { id: 'guardiao', name: 'Guardião', desc: 'Resiste e protege a companhia.', portrait: 'hero-forgemaster.webp', role: 'Defensor' },
  { id: 'arcanista', name: 'Arcanista', desc: 'Domina forças mágicas e antigas.', portrait: 'hero-arcanist.webp', role: 'Conjurador' },
  { id: 'explorador', name: 'Explorador', desc: 'Rastreia, investiga e ataca à distância.', portrait: 'hero-navigator.webp', role: 'Especialista' },
  { id: 'oraculo', name: 'Oráculo', desc: 'Apoia aliados e conhece antigos mistérios.', portrait: 'hero-oracle.webp', role: 'Suporte' }
];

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
  busy: false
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
  const first = modalRoot.querySelector('input,select,button');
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
function createCharacterModal() {
  openModal(`
    <div class="modal-kicker">Registro de aventureiro</div>
    <h2>Criar personagem</h2>
    <p class="modal-description">Escolha uma classe inicial. Atributos, habilidades e equipamentos detalhados serão ampliados nas próximas etapas.</p>
    <form id="character-form" data-form="character" class="form-stack">
      <div class="field"><label for="character-name">NOME DO PERSONAGEM</label><input id="character-name" name="name" required maxlength="32" placeholder="Nome do aventureiro"></div>
      <div class="field"><label for="character-class">CLASSE</label><select id="character-class" name="class_key" required>${CLASS_OPTIONS.map(c => `<option value="${c.id}">${c.name} — ${c.role}</option>`).join('')}</select></div>
      <div class="field"><label for="character-origin">ORIGEM OU BREVE HISTÓRIA (OPCIONAL)</label><textarea id="character-origin" name="origin" maxlength="240" placeholder="De onde veio? O que o trouxe até Aethra?"></textarea></div>
      <div class="notice">Todo personagem começa no nível 1. Os atributos iniciais serão definidos pelas regras do sistema de personagens.</div>
      <div id="character-feedback"></div>
      <div class="modal-actions"><button class="button button-quiet" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar personagem</button></div>
    </form>
  `);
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
function className(key) { return CLASS_OPTIONS.find(c => c.id === key)?.name || 'Aventureiro'; }
function portraitFor(key) { return `./assets/portraits/${CLASS_OPTIONS.find(c => c.id === key)?.portrait || 'hero-navigator.webp'}`; }
function getDisplayName() {
  return state.user?.user_metadata?.display_name || state.user?.email?.split('@')[0] || 'Aventureiro';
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
    <div class="section-heading"><div><h2>O primeiro passo da jornada</h2><p>Crie sua conta para registrar personagens e campanhas.</p></div><span class="tag">Versão 1.0 · Fundação</span></div>
    <div class="notice">Esta versão estabelece contas, fichas, campanhas e salas compartilhadas. O Mestre Virtual narrativo, votações e combates serão adicionados nas etapas seguintes.</div>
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
        ${state.characters.length ? `<div class="card-list">${state.characters.map(c => `<article class="list-card"><img src="${portraitFor(c.class_key)}" alt="Retrato de ${esc(c.name)}"><div class="list-card-main"><strong>${esc(c.name)}</strong><span>${esc(className(c.class_key))} · Nível ${c.level}</span></div><span class="tag">Nv. ${c.level}</span></article>`).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">♙</div><h3>Sua história começa aqui</h3><p>Crie o primeiro personagem para poder iniciar ou entrar em uma campanha.</p><button class="button button-primary button-small" data-action="create-character">Criar personagem</button></div>`}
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
  const classKey = String(data.get('class_key'));
  const row = {
    owner_id: state.user.id,
    name: String(data.get('name') || '').trim(),
    class_key: classKey,
    origin: String(data.get('origin') || '').trim(),
    level: 1,
    portrait: portraitFor(classKey).replace('./', '')
  };
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Salvando…';
  const result = await state.client.from('characters').insert(row).select('*').single();
  if (result.error) {
    $('#character-feedback', form).innerHTML = `<div class="notice error">${esc(result.error.message)}</div>`;
    button.disabled = false; button.textContent = 'Salvar personagem';
    return;
  }
  state.characters.unshift(result.data);
  closeModal(); render(); showToast('Personagem salvo na sua conta.');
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
    case 'create-character': if (!state.user) authModal('register'); else createCharacterModal(); break;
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
  const actionTarget = event.target.closest('[data-action]');
  if (!actionTarget) return;
  event.preventDefault();
  const action = actionTarget.dataset.action;
  if (action === 'close-modal') closeModal();
  else if (action === 'auth-login') authModal('login');
  else if (action === 'auth-register') authModal('register');
  else if (action === 'settings') settingsModal();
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
