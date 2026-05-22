const STORAGE_KEYS = {
  apiUrl: 'pokesleep-app-api-url',
  userKey: 'pokesleep-app-user-key',
};

const state = {
  tab: 'pokemon',
  master: [],
  ownedMap: {},
  current: null,
  filters: {
    search: '',
    type: '',
    specialty: '',
    ownedOnly: false,
  },
};

const el = {};

document.addEventListener('DOMContentLoaded', () => {
  bindElements();
  bindEvents();
  loadSettings();
  boot();
});

function bindElements() {
  el.reloadBtn = document.getElementById('reloadBtn');
  el.searchInput = document.getElementById('searchInput');
  el.typeFilter = document.getElementById('typeFilter');
  el.specialtyFilter = document.getElementById('specialtyFilter');
  el.ownedOnly = document.getElementById('ownedOnly');
  el.apiUrlInput = document.getElementById('apiUrlInput');
  el.userKeyInput = document.getElementById('userKeyInput');
  el.saveSettingsBtn = document.getElementById('saveSettingsBtn');
  el.statusText = document.getElementById('statusText');
  el.loadingPanel = document.getElementById('loadingPanel');
  el.emptyState = document.getElementById('emptyState');
  el.cardGrid = document.getElementById('cardGrid');

  el.ownedSpecies = document.getElementById('ownedSpecies');
  el.ownedCount = document.getElementById('ownedCount');
  el.shinyCount = document.getElementById('shinyCount');
  el.favoriteCount = document.getElementById('favoriteCount');

  el.modal = document.getElementById('editorModal');
  el.closeModalBtn = document.getElementById('closeModalBtn');
  el.modalNo = document.getElementById('modalNo');
  el.modalTitle = document.getElementById('modalTitle');
  el.modalImage = document.getElementById('modalImage');
  el.modalType = document.getElementById('modalType');
  el.modalSpecialty = document.getElementById('modalSpecialty');
  el.modalSkill = document.getElementById('modalSkill');
  el.modalFrequency = document.getElementById('modalFrequency');
  el.modalIngRate = document.getElementById('modalIngRate');
  el.modalSkillRate = document.getElementById('modalSkillRate');
  el.ownedCountInput = document.getElementById('ownedCountInput');
  el.shinyCountInput = document.getElementById('shinyCountInput');
  el.levelInput = document.getElementById('levelInput');
  el.caughtDateInput = document.getElementById('caughtDateInput');
  el.favoriteInput = document.getElementById('favoriteInput');
  el.raisedInput = document.getElementById('raisedInput');
  el.noteInput = document.getElementById('noteInput');
  el.saveBtn = document.getElementById('saveBtn');
  el.deleteBtn = document.getElementById('deleteBtn');
}

function bindEvents() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
      render();
    });
  });

  el.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value.trim().toLowerCase();
    render();
  });
  el.typeFilter.addEventListener('change', (e) => {
    state.filters.type = e.target.value;
    render();
  });
  el.specialtyFilter.addEventListener('change', (e) => {
    state.filters.specialty = e.target.value;
    render();
  });
  el.ownedOnly.addEventListener('change', (e) => {
    state.filters.ownedOnly = e.target.checked;
    render();
  });

  el.reloadBtn.addEventListener('click', () => boot(true));
  el.saveSettingsBtn.addEventListener('click', () => {
    saveSettings();
    boot(true);
  });

  el.closeModalBtn.addEventListener('click', () => el.modal.close());
  el.saveBtn.addEventListener('click', saveCurrentRecord);
  el.deleteBtn.addEventListener('click', clearCurrentRecord);
}

function loadSettings() {
  const cfg = window.APP_CONFIG || {};
  el.apiUrlInput.value = localStorage.getItem(STORAGE_KEYS.apiUrl) || cfg.apiUrl || '';
  el.userKeyInput.value = localStorage.getItem(STORAGE_KEYS.userKey) || cfg.userKey || 'my-box';
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.apiUrl, el.apiUrlInput.value.trim());
  localStorage.setItem(STORAGE_KEYS.userKey, el.userKeyInput.value.trim() || 'my-box');
  setStatus('設定を保存しました');
}

async function boot(forceReload = false) {
  const apiUrl = el.apiUrlInput.value.trim();
  const userKey = el.userKeyInput.value.trim() || 'my-box';

  if (!apiUrl || apiUrl.includes('YOUR_APPS_SCRIPT_WEBAPP_URL')) {
    setStatus('API URL を設定してください', true);
    el.loadingPanel.classList.remove('hidden');
    el.loadingPanel.textContent = 'API URL を設定するとデータを読み込めます。';
    el.cardGrid.innerHTML = '';
    return;
  }

  try {
    setStatus('同期中...');
    el.loadingPanel.classList.remove('hidden');
    el.loadingPanel.textContent = 'データ読み込み中...';

    const payload = await apiGet('bootstrap', { userKey, force: forceReload ? '1' : '0' });
    state.master = Array.isArray(payload.master) ? payload.master : [];
    state.ownedMap = payload.ownedMap || {};

    populateFilters();
    render();
    setStatus(`同期完了: ${state.master.length}件`);
  } catch (err) {
    console.error(err);
    setStatus('読み込み失敗: ' + err.message, true);
    el.loadingPanel.classList.remove('hidden');
    el.loadingPanel.textContent = 'データの読み込みに失敗しました。Apps Script 側の設定を確認してください。';
  }
}

function populateFilters() {
  const types = [...new Set(state.master.map((p) => p['タイプ']).filter(Boolean))].sort();
  const specialties = [...new Set(state.master.map((p) => p['得意']).filter(Boolean))].sort();

  refillSelect(el.typeFilter, 'タイプ: すべて', types, state.filters.type);
  refillSelect(el.specialtyFilter, '得意: すべて', specialties, state.filters.specialty);
}

function refillSelect(select, firstLabel, values, selectedValue) {
  select.innerHTML = '';
  const first = document.createElement('option');
  first.value = '';
  first.textContent = firstLabel;
  select.appendChild(first);

  values.forEach((v) => {
    const opt = document.createElement('option');
    opt.value = v;
    opt.textContent = v;
    if (v === selectedValue) opt.selected = true;
    select.appendChild(opt);
  });
}

function render() {
  renderSummary();

  const list = filteredList();

  el.loadingPanel.classList.add('hidden');
  el.emptyState.classList.toggle('hidden', list.length > 0);
  el.cardGrid.innerHTML = '';

  if (!list.length) return;

  const fragment = document.createDocumentFragment();
  list.forEach((pokemon) => fragment.appendChild(renderCard(pokemon)));
  el.cardGrid.appendChild(fragment);
}

function filteredList() {
  return state.master.filter((p) => {
    const owned = state.ownedMap[p.key] || emptyOwnedRecord_(p.key);
    const q = state.filters.search;
    const text = [p['ポケモン名'], p['英名'], p['タイプ'], p['得意'], p['メインスキル']].join(' ').toLowerCase();

    if (state.tab === 'box' && !isOwnedRecord_(owned)) return false;
    if (state.filters.ownedOnly && !isOwnedRecord_(owned)) return false;
    if (q && !text.includes(q)) return false;
    if (state.filters.type && p['タイプ'] !== state.filters.type) return false;
    if (state.filters.specialty && p['得意'] !== state.filters.specialty) return false;
    return true;
  });
}

function renderSummary() {
  const ownedRecords = Object.values(state.ownedMap).filter(isOwnedRecord_);
  const species = ownedRecords.filter((r) => Number(r.ownedCount || 0) > 0).length;
  const totalOwned = ownedRecords.reduce((sum, r) => sum + Number(r.ownedCount || 0), 0);
  const shiny = ownedRecords.reduce((sum, r) => sum + Number(r.shinyCount || 0), 0);
  const fav = ownedRecords.filter((r) => String(r.favorite) === 'true').length;

  el.ownedSpecies.textContent = species;
  el.ownedCount.textContent = totalOwned;
  el.shinyCount.textContent = shiny;
  el.favoriteCount.textContent = fav;
}

function renderCard(pokemon) {
  const owned = state.ownedMap[pokemon.key] || emptyOwnedRecord_(pokemon.key);
  const card = document.createElement('article');
  card.className = 'card';

  const ownedChips = [];
  if (Number(owned.ownedCount || 0) > 0) ownedChips.push(`<span class="chip state-chip">所持 ${escapeHtml(String(owned.ownedCount))}</span>`);
  if (Number(owned.shinyCount || 0) > 0) ownedChips.push(`<span class="chip state-chip">色違い ${escapeHtml(String(owned.shinyCount))}</span>`);
  if (String(owned.favorite) === 'true') ownedChips.push('<span class="chip state-chip">お気に入り</span>');

  card.innerHTML = `
    <div class="card-head">
      <img class="card-image" src="${escapeAttr(pokemon['画像URL'] || '')}" alt="${escapeAttr(pokemon['ポケモン名'] || '')}" loading="lazy">
      <div class="card-title-wrap">
        <p class="card-no">No.${escapeHtml(String(pokemon['No'] || '-'))}</p>
        <h3 class="card-title">${escapeHtml(pokemon['ポケモン名'] || '-') }</h3>
        <div class="badge-row">
          <span class="chip type-chip">${escapeHtml(pokemon['タイプ'] || '-')}</span>
          <span class="chip specialty-chip">${escapeHtml(pokemon['得意'] || '-')}</span>
        </div>
      </div>
    </div>
    <div class="card-body">
      <div class="card-skill">${escapeHtml(pokemon['メインスキル'] || '-')}</div>
      <div class="card-meta"><span>食材確率 ${escapeHtml(String(pokemon['食材確率'] || '-'))}</span><span>スキル確率 ${escapeHtml(String(pokemon['スキル確率'] || '-'))}</span></div>
      <div class="badge-row">${ownedChips.join('')}</div>
      <div class="card-actions">
        <button class="secondary-btn">詳細 / 編集</button>
      </div>
    </div>
  `;

  card.querySelector('button').addEventListener('click', () => openEditor(pokemon));
  return card;
}

function openEditor(pokemon) {
  state.current = pokemon;
  const owned = state.ownedMap[pokemon.key] || emptyOwnedRecord_(pokemon.key);

  el.modalNo.textContent = `No.${pokemon['No'] || '-'}`;
  el.modalTitle.textContent = pokemon['ポケモン名'] || pokemon['英名'] || 'ポケモン';
  el.modalImage.src = pokemon['画像URL'] || '';
  el.modalImage.alt = pokemon['ポケモン名'] || 'pokemon';
  el.modalType.textContent = pokemon['タイプ'] || '-';
  el.modalSpecialty.textContent = pokemon['得意'] || '-';
  el.modalSkill.textContent = pokemon['メインスキル'] || '-';
  el.modalFrequency.textContent = pokemon['おてつだい間隔'] || '-';
  el.modalIngRate.textContent = pokemon['食材確率'] || '-';
  el.modalSkillRate.textContent = pokemon['スキル確率'] || '-';

  el.ownedCountInput.value = Number(owned.ownedCount || 0);
  el.shinyCountInput.value = Number(owned.shinyCount || 0);
  el.levelInput.value = Number(owned.level || 1);
  el.caughtDateInput.value = owned.caughtDate || '';
  el.favoriteInput.checked = String(owned.favorite) === 'true';
  el.raisedInput.checked = String(owned.raised) === 'true';
  el.noteInput.value = owned.note || '';

  if (typeof el.modal.showModal === 'function') {
    el.modal.showModal();
  }
}

async function saveCurrentRecord() {
  if (!state.current) return;
  const apiUrl = el.apiUrlInput.value.trim();
  const userKey = el.userKeyInput.value.trim() || 'my-box';
  if (!apiUrl) return;

  const payload = {
    userKey,
    key: state.current.key,
    ownedCount: clampNum_(el.ownedCountInput.value, 0, 999),
    shinyCount: clampNum_(el.shinyCountInput.value, 0, 999),
    level: clampNum_(el.levelInput.value, 1, 100),
    caughtDate: el.caughtDateInput.value || '',
    favorite: el.favoriteInput.checked ? 'true' : 'false',
    raised: el.raisedInput.checked ? 'true' : 'false',
    note: (el.noteInput.value || '').slice(0, 300),
  };

  try {
    setStatus('保存中...');
    const result = await apiGet('save', payload);
    state.ownedMap[state.current.key] = result.record;
    render();
    setStatus('保存しました');
    el.modal.close();
  } catch (err) {
    console.error(err);
    setStatus('保存失敗: ' + err.message, true);
  }
}

async function clearCurrentRecord() {
  if (!state.current) return;
  const confirmed = confirm('このポケモンの入力をクリアしますか？');
  if (!confirmed) return;

  try {
    setStatus('クリア中...');
    const result = await apiGet('delete', {
      userKey: el.userKeyInput.value.trim() || 'my-box',
      key: state.current.key,
    });
    state.ownedMap[state.current.key] = result.record;
    render();
    setStatus('入力をクリアしました');
    el.modal.close();
  } catch (err) {
    console.error(err);
    setStatus('クリア失敗: ' + err.message, true);
  }
}

function apiGet(action, params = {}) {
  const apiUrl = el.apiUrlInput.value.trim();
  if (!apiUrl) return Promise.reject(new Error('API URL が未設定です'));

  return jsonp(apiUrl, { action, ...params });
}

function jsonp(baseUrl, params) {
  return new Promise((resolve, reject) => {
    const callbackName = `jsonp_cb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const url = new URL(baseUrl);
    Object.entries({ ...params, callback: callbackName }).forEach(([k, v]) => {
      url.searchParams.set(k, v == null ? '' : String(v));
    });

    const script = document.createElement('script');
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('API 応答がタイムアウトしました'));
    }, 20000);

    function cleanup() {
      clearTimeout(timeout);
      script.remove();
      delete window[callbackName];
    }

    window[callbackName] = (data) => {
      cleanup();
      if (data && data.ok === false) {
        reject(new Error(data.message || 'API error'));
      } else {
        resolve(data);
      }
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('API 読み込みに失敗しました'));
    };

    script.src = url.toString();
    document.body.appendChild(script);
  });
}

function emptyOwnedRecord_(key) {
  return {
    key,
    ownedCount: 0,
    shinyCount: 0,
    level: 1,
    caughtDate: '',
    favorite: 'false',
    raised: 'false',
    note: '',
  };
}

function isOwnedRecord_(record) {
  return Number(record.ownedCount || 0) > 0 || Number(record.shinyCount || 0) > 0 || String(record.favorite) === 'true' || String(record.raised) === 'true' || Boolean(record.note);
}

function clampNum_(value, min, max) {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function setStatus(text, isError = false) {
  el.statusText.textContent = text;
  el.statusText.style.color = isError ? '#d9485f' : '';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str || '');
}
