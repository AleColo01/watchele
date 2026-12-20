/* ele. — watch & play
   Same Supabase project, tables and columns as before:
   - movies: title, type, season, poster_url, voto_*, personaggio_preferito, risiguarderebbe
   - activities: activity_name, winner, activity_icon
   Only the interface and experience changed. */
// ============== SUPABASE CONFIGURATION ==============
const SUPABASE_URL = 'https://jtqgvgjvewoloveyrnln.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cWd2Z2p2ZXdvbG92ZXlybmxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNjA4MzEsImV4cCI6MjA5MTkzNjgzMX0.MzjwHlzDgh223DACNzDLb403-YcB5jBdpnrQk_E1xNc';

// ============== TMDB API CONFIGURATION ==============
// Ottieni la chiave gratuita da: https://www.themoviedb.org/settings/api
// Clicca "Sign Up" → Crea account gratuito → Copia "API Read Access Token (v4)"
const TMDB_API_KEY = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI1MjIxZTZkZGFmNDYxMzdiMGQyZjJjZGQxNTg5ODk4ZiIsIm5iZiI6MTc3NjM3MDY1Ni45OTMsInN1YiI6IjY5ZTE0M2UwNmM4ZTUzMmI3OGNiMTQ4NiIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.1u2ZP1QuKgsiXnJQUCbsn6FhFNtkzNo-d4dv7PM5MeE';
const TMDB_API_URL = 'https://api.themoviedb.org/3';

// Initialize Supabase client
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const RATING_FIELDS = [
  { key: 'voto_inizio', label: 'Inizio' },
  { key: 'voto_fine', label: 'Fine' },
  { key: 'voto_tecnico', label: 'Tecnico' },
  { key: 'voto_sceneggiatura', label: 'Sceneggiatura' },
  { key: 'voto_attori', label: 'Attori' },
];

const state = {
  page: 'watch',
  items: [],
  activities: [],
  filter: 'all',
  search: '',
  sort: 'recent',
  addType: 'movie',
  watchView: 'diary',
  watchlist: [],
  addMode: 'diary',
  pendingWatchlistId: null,
  winner: 'ELE',
  selectedPosterUrl: null,
  detailId: null,
};

const $ = (id) => document.getElementById(id);
const els = {
  syncDot: $('syncDot'), syncText: $('syncText'),
  watchStats: $('watchStats'), playStats: $('playStats'),
  itemsList: $('itemsList'), watchEmpty: $('watchEmpty'), watchEmptySub: $('watchEmptySub'),
  watchError: $('watchError'), watchErrorText: $('watchErrorText'),
  activitiesList: $('activitiesList'), playEmpty: $('playEmpty'),
  playError: $('playError'), playErrorText: $('playErrorText'),
  scoreboard: $('scoreboard'), featured: $('featured'),
  watchHeading: $('watchHeading'), viewSwitch: $('viewSwitch'),
  watchToolbar: $('watchToolbar'), watchlistBlock: $('watchlistBlock'),
  watchlistList: $('watchlistList'), watchlistEmpty: $('watchlistEmpty'),
  watchlistCount: $('watchlistCount'), addEyebrow: $('addEyebrow'),
  addTitle: $('addTitle'), ratingsField: $('ratingsField'),
  personaggioField: $('personaggioField'), rewatchRow: $('rewatchRow'),
  searchInput: $('searchInput'), sortSelect: $('sortSelect'), filterChips: $('filterChips'),
  fab: $('fab'), fabLabel: $('fabLabel'),
  detailBackdrop: $('detailBackdrop'), detailContent: $('detailContent'),
  addBackdrop: $('addBackdrop'), addForm: $('addForm'), addError: $('addError'), addSubmit: $('addSubmit'),
  title: $('title'), seasonField: $('seasonField'), season: $('season'),
  personaggio: $('personaggio'), risiguarderebbe: $('risiguarderebbe'),
  tmdbSuggestions: $('tmdbSuggestions'), posterPreview: $('posterPreview'),
  posterPreviewImage: $('posterPreviewImage'),
  activityBackdrop: $('activityBackdrop'), addActivityForm: $('addActivityForm'),
  activityName: $('activityName'), activityError: $('activityError'), activitySubmit: $('activitySubmit'),
  confirmBackdrop: $('confirmBackdrop'), confirmTitle: $('confirmTitle'), confirmText: $('confirmText'),
  toast: $('toast'),
};

/* ---------------- utilities ---------------- */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}
function average(item) {
  const vals = RATING_FIELDS.map(f => item[f.key]).filter(v => Number.isFinite(v));
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
function formatAvg(item) {
  const a = average(item);
  return a === null ? '—' : a.toFixed(1).replace('.', ',');
}
function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d)) return '';
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
}
function typeLabel(item) {
  return item.type === 'series'
    ? `Serie${item.season ? ` · Stagione ${item.season}` : ''}`
    : 'Film';
}
function posterAt(url, size) {
  if (!url) return '';
  return url.replace(/\/w(92|185|342|500|780)\//, '/' + size + '/');
}
let toastTimer = null;
function toast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3200);
}
function setSync(mode, text) {
  els.syncDot.className = 'sync-dot' + (mode ? ' ' + mode : '');
  els.syncText.textContent = text;
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/* Supabase free projects can take a while to wake up: retry a few times
   instead of showing an empty list at the first failure. */
async function queryWithRetry(run, attempts = 3) {
  let lastError = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const { data, error } = await run();
      if (error) throw error;
      return data || [];
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) {
        setSync('busy', 'Risveglio del database…');
        await sleep(1600 * (i + 1));
      }
    }
  }
  throw lastError;
}

/* ---------------- navigation ---------------- */
function showPage(page) {
  state.page = page;
  document.querySelectorAll('.page').forEach(s => s.classList.remove('active'));
  $(page + '-section').classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.page === page));
  els.fabLabel.textContent = page !== 'watch' ? 'Nuova sfida'
    : state.watchView === 'watchlist' ? 'Aggiungi alla watchlist' : 'Aggiungi titolo';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelectorAll('.nav-btn').forEach(b =>
  b.addEventListener('click', () => showPage(b.dataset.page)));
$('wordmark').addEventListener('click', (e) => { e.preventDefault(); showPage('watch'); });
els.fab.addEventListener('click', () => {
  if (state.page !== 'watch') return openSheet(els.activityBackdrop);
  openAdd(state.watchView === 'watchlist' ? 'watchlist' : 'diary');
});

/* ---------------- sheets ---------------- */
function openSheet(backdrop) {
  backdrop.hidden = false;
  document.body.style.overflow = 'hidden';
  const first = backdrop.querySelector('input[type="text"], input[type="number"]');
  if (first && window.matchMedia('(min-width: 640px)').matches) {
    setTimeout(() => first.focus(), 120);
  }
}
function closeSheet(backdrop) {
  backdrop.hidden = true;
  if (!document.querySelector('.sheet-backdrop:not([hidden])')) {
    document.body.style.overflow = '';
  }
}
document.querySelectorAll('.sheet-backdrop').forEach(backdrop => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) closeSheet(backdrop);
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.sheet-backdrop:not([hidden])')
    .forEach(b => closeSheet(b));
});

/* confirm dialog (promise-based) */
let confirmResolve = null;
function askConfirm(title, text) {
  els.confirmTitle.textContent = title;
  els.confirmText.textContent = text;
  openSheet(els.confirmBackdrop);
  return new Promise(resolve => { confirmResolve = resolve; });
}
$('confirmCancel').addEventListener('click', () => {
  closeSheet(els.confirmBackdrop); confirmResolve?.(false);
});
$('confirmOk').addEventListener('click', () => {
  closeSheet(els.confirmBackdrop); confirmResolve?.(true);
});

/* ---------------- watch: load & render ---------------- */
function skeletons(n = 6) {
  els.itemsList.innerHTML = Array.from({ length: n }, () => `
    <div class="card skeleton" aria-hidden="true">
      <div class="poster"></div>
      <div class="sk-line"></div><div class="sk-line short"></div>
    </div>`).join('');
}

async function loadItems() {
  els.watchError.hidden = true;
  if (!state.items.length) skeletons();
  try {
    state.items = await queryWithRetry(() => supabaseClient
      .from('movies').select('*').order('created_at', { ascending: false }));
    setSync('ok', 'Sincronizzato');
    renderItems();
  } catch (err) {
    console.error('WatchEle fetch error:', err);
    setSync('err', 'Non connesso');
    els.itemsList.innerHTML = '';
    els.watchEmpty.hidden = true;
    els.watchErrorText.textContent =
      'Non riesco a raggiungere il database. Controlla la connessione e riprova: i tuoi dati sono al sicuro.';
    els.watchError.hidden = false;
    els.watchStats.textContent = 'Collezione non caricata.';
  }
}
$('watchRetry').addEventListener('click', loadItems);

function visibleItems() {
  let list = [...state.items];
  if (state.filter === 'movie' || state.filter === 'series') {
    list = list.filter(i => i.type === state.filter);
  } else if (state.filter === 'rewatch') {
    list = list.filter(i => i.risiguarderebbe);
  }
  const q = state.search.trim().toLowerCase();
  if (q) list = list.filter(i => (i.title || '').toLowerCase().includes(q));
  if (state.sort === 'rating') list.sort((a, b) => (average(b) ?? -1) - (average(a) ?? -1));
  else if (state.sort === 'title') list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'it'));
  else list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return list;
}

function renderItems() {
  const total = state.items.length;
  const films = state.items.filter(i => i.type === 'movie').length;
  const series = total - films;
  const avgs = state.items.map(average).filter(v => v !== null);
  const mean = avgs.length ? (avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(1).replace('.', ',') : '—';
  els.watchStats.innerHTML = total
    ? `<strong>${total} titoli</strong> nel diario · ${films} film · ${series} serie · voto medio <strong>${mean}</strong>${state.watchlist.length ? ` · <strong>${state.watchlist.length}</strong> da guardare` : ''}`
    : 'Il diario è ancora vuoto: il primo titolo è tutto da scegliere.';

  renderFeatured();
  const list = visibleItems();
  els.watchEmpty.hidden = list.length > 0;
  if (!list.length) {
    els.watchEmptySub.textContent = state.search || state.filter !== 'all'
      ? 'Nessun titolo corrisponde alla ricerca o al filtro.'
      : 'Aggiungi il primo titolo con il pulsante in basso.';
  }
  els.itemsList.innerHTML = list.map(item => `
    <button class="card" data-open-item="${item.id}" aria-label="Apri ${escapeHtml(item.title)}">
      <span class="poster">
        ${item.poster_url
          ? `<img src="${escapeHtml(posterAt(item.poster_url, 'w500'))}"
               srcset="${escapeHtml(posterAt(item.poster_url, 'w342'))} 342w, ${escapeHtml(posterAt(item.poster_url, 'w500'))} 500w, ${escapeHtml(posterAt(item.poster_url, 'w780'))} 780w"
               sizes="(min-width: 960px) 170px, (min-width: 640px) 24vw, 31vw"
               alt="" loading="lazy" decoding="async">`
          : `<span class="poster-fallback">${escapeHtml(item.title)}</span>`}
        <span class="rating-badge">${formatAvg(item)}<small> /10</small></span>
        ${item.risiguarderebbe ? `<span class="rewatch-dot" title="Da rivedere">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>
        </span>` : ''}
      </span>
      <span class="card-title">${escapeHtml(item.title)}</span>
      <span class="card-meta">${escapeHtml(typeLabel(item))}${item.created_at ? ' · ' + formatDate(item.created_at) : ''}</span>
    </button>`).join('');
}

els.itemsList.addEventListener('click', (e) => {
  const card = e.target.closest('[data-open-item]');
  if (card) openDetail(Number(card.dataset.openItem));
});
els.searchInput.addEventListener('input', () => { state.search = els.searchInput.value; renderItems(); });
els.sortSelect.addEventListener('change', () => { state.sort = els.sortSelect.value; renderItems(); });
els.filterChips.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  state.filter = chip.dataset.filter;
  els.filterChips.querySelectorAll('.chip').forEach(c =>
    c.classList.toggle('active', c === chip));
  renderItems();
});

/* ---------------- watchlist ---------------- */
function setWatchView(view) {
  state.watchView = view;
  els.viewSwitch.querySelectorAll('.seg').forEach(b =>
    b.classList.toggle('active', b.dataset.view === view));
  const wl = view === 'watchlist';
  els.watchHeading.textContent = wl ? 'Da guardare' : 'Diario';
  els.watchlistBlock.hidden = !wl;
  els.watchToolbar.hidden = wl;
  els.filterChips.hidden = wl;
  els.itemsList.hidden = wl;
  if (wl) { els.featured.hidden = true; els.watchEmpty.hidden = true; renderWatchlist(); }
  else renderItems();
  els.fabLabel.textContent = wl ? 'Aggiungi alla watchlist' : 'Aggiungi titolo';
}
els.viewSwitch.addEventListener('click', (e) => {
  const seg = e.target.closest('.seg');
  if (seg) setWatchView(seg.dataset.view);
});

async function loadWatchlist() {
  try {
    state.watchlist = await queryWithRetry(() => supabaseClient
      .from('watchlist').select('*').order('created_at', { ascending: false }));
  } catch (err) {
    console.error('Watchlist fetch error:', err);
    state.watchlist = [];
  }
  renderWatchlist();
  if (state.watchView === 'diary') renderItems();
}

function renderWatchlist() {
  const n = state.watchlist.length;
  els.watchlistCount.hidden = !n;
  els.watchlistCount.textContent = n;
  if (state.watchView === 'watchlist') {
    els.watchStats.innerHTML = n
      ? `<strong>${n} ${n === 1 ? 'titolo' : 'titoli'}</strong> in coda per le vostre serate.`
      : 'Niente in coda: aggiungete il prossimo film o la prossima serie.';
  }
  els.watchlistEmpty.hidden = n > 0;
  els.watchlistList.innerHTML = state.watchlist.map(item => `
    <div class="card wl-card">
      <span class="poster">
        ${item.poster_url
          ? `<img src="${escapeHtml(posterAt(item.poster_url, 'w500'))}"
               srcset="${escapeHtml(posterAt(item.poster_url, 'w342'))} 342w, ${escapeHtml(posterAt(item.poster_url, 'w500'))} 500w, ${escapeHtml(posterAt(item.poster_url, 'w780'))} 780w"
               sizes="(min-width: 960px) 170px, (min-width: 640px) 24vw, 31vw"
               alt="" loading="lazy" decoding="async">`
          : `<span class="poster-fallback">${escapeHtml(item.title)}</span>`}
      </span>
      <span class="card-title">${escapeHtml(item.title)}</span>
      <span class="card-meta">${escapeHtml(typeLabel(item))}</span>
      <span class="wl-actions">
        <button class="btn-visto" data-watched="${item.id}" aria-label="Segna ${escapeHtml(item.title)} come visto">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 9.5 18 20 6.5"/></svg>
          Visto
        </button>
        <button class="btn-wl-remove" data-remove-watch="${item.id}" aria-label="Togli ${escapeHtml(item.title)} dalla watchlist">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </span>
    </div>`).join('');
}

els.watchlistList.addEventListener('click', async (e) => {
  const watched = e.target.closest('[data-watched]');
  const remove = e.target.closest('[data-remove-watch]');
  if (watched) {
    const item = state.watchlist.find(i => i.id === Number(watched.dataset.watched));
    if (item) openAdd('diary', item);
  } else if (remove) {
    const item = state.watchlist.find(i => i.id === Number(remove.dataset.removeWatch));
    if (!item) return;
    const ok = await askConfirm('Togliere dalla watchlist?',
      `“${item.title}” verrà rimosso dai titoli da guardare.`);
    if (!ok) return;
    try {
      const { error } = await supabaseClient.from('watchlist').delete().eq('id', item.id);
      if (error) throw error;
      toast('Tolto dalla watchlist');
      await loadWatchlist();
    } catch (err) {
      console.error(err);
      toast('Rimozione non riuscita: riprova');
    }
  }
});

/* ---------------- featured ---------------- */
function renderFeatured() {
  const withPoster = state.items.filter(i => i.poster_url);
  if (!withPoster.length) { els.featured.hidden = true; return; }
  const item = [...withPoster].sort((a, b) =>
    (average(b) ?? -1) - (average(a) ?? -1))[0];
  els.featured.hidden = false;
  els.featured.innerHTML = `
    <img class="bg" src="${escapeHtml(posterAt(item.poster_url, 'w780'))}"
      srcset="${escapeHtml(posterAt(item.poster_url, 'w780'))} 780w, ${escapeHtml(posterAt(item.poster_url, 'w1280'))} 1280w"
      sizes="100vw" alt="" decoding="async">
    <div class="featured-body">
      <p class="eyebrow">Il vostro preferito</p>
      <h2>${escapeHtml(item.title)}</h2>
      <div class="featured-meta">
        <span class="featured-rating">${formatAvg(item)} / 10</span>
        <span>${escapeHtml(typeLabel(item))}</span>
        ${item.personaggio_preferito ? `<span>Personaggio: ${escapeHtml(item.personaggio_preferito)}</span>` : ''}
      </div>
      <div class="featured-actions">
        <button class="btn btn-light" data-open-item="${item.id}">Dettagli</button>
      </div>
    </div>`;
}
els.featured.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-open-item]');
  if (btn) openDetail(Number(btn.dataset.openItem));
});

/* ---------------- detail ---------------- */
function openDetail(id) {
  const item = state.items.find(i => i.id === id);
  if (!item) return;
  state.detailId = id;
  els.detailContent.innerHTML = `
    <div class="detail-poster">
      ${item.poster_url
        ? `<img src="${escapeHtml(posterAt(item.poster_url, 'w1280'))}" alt="Copertina di ${escapeHtml(item.title)}">`
        : `<div class="poster-fallback">${escapeHtml(item.title)}</div>`}
    </div>
    <div class="detail-body">
      <p class="detail-meta">${escapeHtml(typeLabel(item))}</p>
      <h2 class="detail-title" id="detailTitle">${escapeHtml(item.title)}</h2>
      <div class="detail-avg">
        <span class="num">${formatAvg(item)}</span><span class="of">voto medio / 10</span>
        ${item.risiguarderebbe ? '<span class="rewatch-tag">Da rivedere</span>' : ''}
      </div>
      <div class="rating-rows">
        ${RATING_FIELDS.map(f => `
          <div class="rating-row">
            <span class="r-name">${f.label}</span>
            <span class="r-bar"><i style="width:${(item[f.key] || 0) * 10}%"></i></span>
            <span class="r-val">${item[f.key] ?? '—'}</span>
          </div>`).join('')}
      </div>
      ${item.personaggio_preferito ? `
        <div class="detail-note">
          <p class="n-label">Personaggio preferito</p>
          <p class="n-value">${escapeHtml(item.personaggio_preferito)}</p>
        </div>` : ''}
      ${item.created_at ? `<p class="detail-date">Aggiunto il ${formatDate(item.created_at)}</p>` : ''}
      <div class="edit-title-row" id="editTitleRow" hidden>
        <input id="editTitleInput" type="text" value="${escapeHtml(item.title)}" aria-label="Nuovo titolo">
        <button class="btn btn-primary" id="editTitleSave">Salva</button>
      </div>
      <div class="detail-actions">
        <button class="btn" id="detailEdit">Modifica titolo</button>
        <button class="btn btn-ghost-danger" id="detailDelete">Elimina</button>
      </div>
    </div>`;
  openSheet(els.detailBackdrop);

  $('detailEdit').addEventListener('click', () => {
    const row = $('editTitleRow');
    row.hidden = !row.hidden;
    if (!row.hidden) $('editTitleInput').focus();
  });
  $('editTitleSave').addEventListener('click', () => saveTitle(item));
  $('detailDelete').addEventListener('click', () => deleteItem(item));
}

async function saveTitle(item) {
  const newTitle = $('editTitleInput').value.trim();
  if (!newTitle || newTitle === item.title) { closeSheet(els.detailBackdrop); return; }
  const btn = $('editTitleSave');
  btn.disabled = true; btn.textContent = 'Salvo…';
  try {
    const posterUrl = await fetchPosterUrl(newTitle);
    const { error } = await supabaseClient.from('movies')
      .update({ title: newTitle, poster_url: posterUrl }).eq('id', item.id);
    if (error) throw error;
    closeSheet(els.detailBackdrop);
    toast('Titolo aggiornato');
    await loadItems();
  } catch (err) {
    console.error(err);
    toast('Non sono riuscito a salvare: riprova');
    btn.disabled = false; btn.textContent = 'Salva';
  }
}

async function deleteItem(item) {
  const ok = await askConfirm('Eliminare questo titolo?',
    `“${item.title}” verrà rimosso dal diario. L'operazione non si può annullare.`);
  if (!ok) return;
  try {
    const { error } = await supabaseClient.from('movies').delete().eq('id', item.id);
    if (error) throw error;
    closeSheet(els.detailBackdrop);
    toast('Titolo eliminato');
    await loadItems();
  } catch (err) {
    console.error(err);
    toast('Eliminazione non riuscita: riprova');
  }
}

/* ---------------- add title / watchlist ---------------- */
function openAdd(mode, prefill = null) {
  state.addMode = mode;
  state.pendingWatchlistId = prefill ? prefill.id : null;
  const wl = mode === 'watchlist';
  els.addEyebrow.textContent = wl ? 'Watchlist' : 'Watch';
  els.addTitle.textContent = wl ? 'Da guardare' : prefill ? 'Visto! Votatelo' : 'Nuovo titolo';
  els.ratingsField.hidden = wl;
  els.personaggioField.hidden = wl;
  els.rewatchRow.hidden = wl;
  els.addSubmit.textContent = wl ? 'Aggiungi alla watchlist' : 'Salva nel diario';
  els.addError.hidden = true;
  if (!prefill) {
    els.addForm.reset();
    RATING_FIELDS.forEach(f => { $('rating-' + f.key).value = 7; $('out-' + f.key).textContent = '7'; });
    clearPosterSelection();
    const seg = $('typeSegmented').querySelector('[data-type="movie"]');
    if (seg) seg.click();
  } else {
    els.title.value = prefill.title;
    const seg = $('typeSegmented').querySelector(`[data-type="${prefill.type}"]`);
    if (seg) seg.click();
    els.season.value = prefill.season || '';
    state.selectedPosterUrl = prefill.poster_url || null;
    if (state.selectedPosterUrl) {
      els.posterPreviewImage.src = state.selectedPosterUrl;
      els.posterPreview.hidden = false;
    } else clearPosterSelection();
    els.personaggio.value = '';
    els.risiguarderebbe.checked = false;
  }
  openSheet(els.addBackdrop);
}

const ratingFieldsEl = $('ratingFields');
ratingFieldsEl.innerHTML = RATING_FIELDS.map(f => `
  <div class="rating-field">
    <label for="rating-${f.key}">${f.label}</label>
    <input type="range" id="rating-${f.key}" min="1" max="10" step="1" value="7">
    <output id="out-${f.key}">7</output>
  </div>`).join('');
RATING_FIELDS.forEach(f => {
  const input = $('rating-' + f.key);
  input.addEventListener('input', () => { $('out-' + f.key).textContent = input.value; });
});

$('typeSegmented').addEventListener('click', (e) => {
  const seg = e.target.closest('.seg');
  if (!seg) return;
  state.addType = seg.dataset.type;
  $('typeSegmented').querySelectorAll('.seg').forEach(s =>
    s.classList.toggle('active', s === seg));
  els.seasonField.hidden = state.addType !== 'series';
});

function clearPosterSelection() {
  state.selectedPosterUrl = null;
  els.posterPreview.hidden = true;
  els.posterPreviewImage.src = '';
}
$('clearPosterSelection').addEventListener('click', clearPosterSelection);

let suggestionTimer = null;
els.title.addEventListener('input', () => {
  clearPosterSelection();
  const q = els.title.value.trim();
  clearTimeout(suggestionTimer);
  if (q.length < 3) { hideSuggestions(); return; }
  suggestionTimer = setTimeout(() => fetchSuggestions(q), 300);
});
function hideSuggestions() { els.tmdbSuggestions.hidden = true; els.tmdbSuggestions.innerHTML = ''; }
document.addEventListener('click', (e) => {
  if (!e.target.closest('.title-wrap')) hideSuggestions();
});

async function fetchSuggestions(query) {
  if (!TMDB_API_KEY) return;
  try {
    const res = await fetch(
      `${TMDB_API_URL}/search/multi?query=${encodeURIComponent(query)}&language=it-IT&page=1`,
      { headers: { Authorization: `Bearer ${TMDB_API_KEY}`, accept: 'application/json' } });
    if (!res.ok) return hideSuggestions();
    const data = await res.json();
    const results = (data.results || [])
      .filter(r => r.media_type === 'movie' || r.media_type === 'tv').slice(0, 6);
    if (!results.length) {
      els.tmdbSuggestions.innerHTML = '<div class="suggestion-empty">Nessun risultato su TMDb: puoi salvare comunque.</div>';
    } else {
      els.tmdbSuggestions.innerHTML = results.map(r => {
        const title = r.title || r.name || 'Senza titolo';
        const year = (r.release_date || r.first_air_date || '').slice(0, 4);
        const type = r.media_type === 'movie' ? 'movie' : 'series';
        const poster = r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : '';
        return `<button type="button" class="suggestion"
            data-title="${escapeHtml(title)}" data-type="${type}" data-poster="${escapeHtml(poster)}">
          ${poster ? `<img src="https://image.tmdb.org/t/p/w92${r.poster_path}" alt="" loading="lazy">` : '<span class="s-noimg"></span>'}
          <span><span class="s-title">${escapeHtml(title)}</span>
          <span class="s-meta" style="display:block">${type === 'movie' ? 'Film' : 'Serie'}${year ? ' · ' + year : ''}</span></span>
        </button>`;
      }).join('');
    }
    els.tmdbSuggestions.hidden = false;
  } catch (err) {
    console.error('TMDb suggestions error:', err);
    hideSuggestions();
  }
}
els.tmdbSuggestions.addEventListener('click', (e) => {
  const btn = e.target.closest('.suggestion');
  if (!btn) return;
  els.title.value = btn.dataset.title;
  state.selectedPosterUrl = btn.dataset.poster || null;
  const seg = $('typeSegmented').querySelector(`[data-type="${btn.dataset.type}"]`);
  if (seg) seg.click();
  if (state.selectedPosterUrl) {
    els.posterPreviewImage.src = state.selectedPosterUrl;
    els.posterPreview.hidden = false;
  }
  hideSuggestions();
});

async function fetchPosterUrl(title) {
  if (!TMDB_API_KEY) return null;
  try {
    const res = await fetch(
      `${TMDB_API_URL}/search/multi?query=${encodeURIComponent(title)}&language=it-IT&page=1`,
      { headers: { Authorization: `Bearer ${TMDB_API_KEY}`, accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const hit = (data.results || []).find(r => r.poster_path);
    return hit ? `https://image.tmdb.org/t/p/w342${hit.poster_path}` : null;
  } catch { return null; }
}

els.addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = els.title.value.trim();
  const season = state.addType === 'series' ? parseInt(els.season.value, 10) : null;
  els.addError.hidden = true;
  if (!title) {
    els.addError.textContent = 'Serve almeno il titolo.';
    els.addError.hidden = false; els.title.focus(); return;
  }
  if (state.addType === 'series' && (!Number.isFinite(season) || season < 1)) {
    els.addError.textContent = 'Indica la stagione della serie.';
    els.addError.hidden = false; els.season.focus(); return;
  }
  els.addSubmit.disabled = true;
  els.addSubmit.textContent = 'Salvataggio…';
  try {
    const posterUrl = state.selectedPosterUrl || await fetchPosterUrl(title);
    if (state.addMode === 'watchlist') {
      const { error } = await supabaseClient.from('watchlist').insert([{
        title, type: state.addType, season, poster_url: posterUrl,
      }]).select();
      if (error) throw error;
      closeSheet(els.addBackdrop);
      toast(`“${title}” aggiunto alla watchlist`);
      await loadWatchlist();
      return;
    }
    const payload = {
      title,
      type: state.addType,
      season,
      personaggio_preferito: els.personaggio.value.trim() || null,
      poster_url: posterUrl,
      risiguarderebbe: els.risiguarderebbe.checked,
    };
    RATING_FIELDS.forEach(f => { payload[f.key] = parseInt($('rating-' + f.key).value, 10); });
    const { error } = await supabaseClient.from('movies').insert([payload]).select();
    if (error) throw error;
    els.addForm.reset();
    RATING_FIELDS.forEach(f => { $('rating-' + f.key).value = 7; $('out-' + f.key).textContent = '7'; });
    clearPosterSelection();
    if (state.pendingWatchlistId) {
      await supabaseClient.from('watchlist').delete().eq('id', state.pendingWatchlistId);
      state.pendingWatchlistId = null;
    }
    closeSheet(els.addBackdrop);
    toast(`“${title}” aggiunto al diario`);
    await loadItems();
    await loadWatchlist();
  } catch (err) {
    console.error(err);
    els.addError.textContent = 'Salvataggio non riuscito. Riprova tra un attimo: ' + (err.message || err);
    els.addError.hidden = false;
  } finally {
    els.addSubmit.disabled = false;
    els.addSubmit.textContent = state.addMode === 'watchlist'
      ? 'Aggiungi alla watchlist' : 'Salva nel diario';
  }
});

/* ---------------- play ---------------- */
const activityIcons = {
  calcio: '⚽', nuoto: '🏊', tennis: '🎾', pallavolo: '🏐', basket: '🏀',
  corsa: '🏃', ciclismo: '🚴', sci: '⛷️', pattinaggio: '⛸️', boxe: '🥊',
  wrestling: '🤼', karate: '🥋', golf: '⛳', escursione: '🥾', scalata: '🧗',
  disegno: '🎨', pittura: '🖼️', musica: '🎵', canto: '🎤', danza: '💃',
  recitazione: '🎭', fotografia: '📷', video: '🎬', cucina: '👨‍🍳', lettura: '📚',
  scrittura: '✍️', videogioco: '🎮', gioco: '🎲', scacchi: '♟️', puzzle: '🧩',
  cinema: '🍿', serie: '📺', lingua: '🗣️', programmazione: '💻',
  matematica: '🧮', studio: '📖', giardinaggio: '🌱', viaggio: '✈️',
  shopping: '🛍️', meditazione: '🧘', yoga: '🧘', fitness: '💪',
  bowling: '🎳', biliardo: '🎱', freccette: '🎯', ping: '🏓', carte: '🃏', scopa: '🃏',
};
function iconFor(name, stored) {
  if (stored) return stored;
  const lower = (name || '').toLowerCase();
  for (const [key, icon] of Object.entries(activityIcons)) {
    if (lower.includes(key)) return icon;
  }
  return '⭐';
}

async function loadActivities() {
  els.playError.hidden = true;
  try {
    state.activities = await queryWithRetry(() => supabaseClient
      .from('activities').select('*').order('created_at', { ascending: false }));
    setSync('ok', 'Sincronizzato');
    renderActivities();
  } catch (err) {
    console.error('PlayEle fetch error:', err);
    setSync('err', 'Non connesso');
    els.playErrorText.textContent =
      'Non riesco a raggiungere il database. Controlla la connessione e riprova.';
    els.playError.hidden = false;
    els.playStats.textContent = 'Sfide non caricate.';
  }
}
$('playRetry').addEventListener('click', loadActivities);

function renderActivities() {
  const wins = { ELE: 0, ALE: 0 };
  state.activities.forEach(a => { if (wins[a.winner] !== undefined) wins[a.winner]++; });
  const total = state.activities.length;
  const leader = wins.ELE === wins.ALE ? null : (wins.ELE > wins.ALE ? 'Ele' : 'Ale');
  els.playStats.innerHTML = total
    ? `<strong>${total} sfide</strong> registrate${leader ? ` · in testa <strong>${leader}</strong>` : ' · perfetta parità'}`
    : 'Nessuna sfida ancora: la rivalità è tutta da scrivere.';

  const pct = total ? Math.round((wins.ELE / total) * 100) : 50;
  els.scoreboard.innerHTML = `
    <div class="score-row">
      <div class="score-person"><p class="score-name ele">Ele</p><p class="score-num">${wins.ELE}</p></div>
      <div class="score-vs">vs</div>
      <div class="score-person"><p class="score-name ale">Ale</p><p class="score-num">${wins.ALE}</p></div>
    </div>
    <div class="score-bar" aria-hidden="true">
      <span class="bar-ele" style="width:${pct}%"></span>
      <span class="bar-ale" style="width:${100 - pct}%"></span>
    </div>
    <p class="score-note">${total
      ? (leader ? `${leader} conduce ${Math.max(wins.ELE, wins.ALE)} a ${Math.min(wins.ELE, wins.ALE)}` : 'Parità assoluta: serve uno spareggio')
      : 'Il tabellone è pronto, mancano solo le sfide'}</p>`;

  els.playEmpty.hidden = total > 0;
  els.activitiesList.innerHTML = state.activities.map(a => `
    <div class="activity">
      <span class="activity-icon" aria-hidden="true">${escapeHtml(iconFor(a.activity_name, a.activity_icon))}</span>
      <span class="activity-main">
        <span class="activity-name" style="display:block">${escapeHtml(a.activity_name)}</span>
        <span class="activity-meta" style="display:block">${a.created_at ? formatDate(a.created_at) : ''}</span>
      </span>
      <span class="winner-pill ${a.winner === 'ELE' ? 'ele' : 'ale'}">${a.winner === 'ELE' ? 'Ele' : 'Ale'}</span>
      <button class="icon-btn" data-delete-activity="${a.id}" aria-label="Elimina ${escapeHtml(a.activity_name)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7"/></svg>
      </button>
    </div>`).join('');
}

els.activitiesList.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-delete-activity]');
  if (!btn) return;
  const activity = state.activities.find(a => a.id === Number(btn.dataset.deleteActivity));
  const ok = await askConfirm('Eliminare questa sfida?',
    `“${activity?.activity_name || 'Sfida'}” verrà rimossa dal tabellone.`);
  if (!ok) return;
  try {
    const { error } = await supabaseClient.from('activities')
      .delete().eq('id', activity.id);
    if (error) throw error;
    toast('Sfida eliminata');
    await loadActivities();
  } catch (err) {
    console.error(err);
    toast('Eliminazione non riuscita: riprova');
  }
});

$('winnerSegmented').addEventListener('click', (e) => {
  const seg = e.target.closest('.seg');
  if (!seg) return;
  state.winner = seg.dataset.winner;
  $('winnerSegmented').querySelectorAll('.seg').forEach(s =>
    s.classList.toggle('active', s === seg));
});

els.addActivityForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = els.activityName.value.trim();
  els.activityError.hidden = true;
  if (!name) {
    els.activityError.textContent = 'Dai un nome alla sfida.';
    els.activityError.hidden = false; els.activityName.focus(); return;
  }
  els.activitySubmit.disabled = true;
  els.activitySubmit.textContent = 'Registrazione…';
  try {
    const { error } = await supabaseClient.from('activities').insert([{
      activity_name: name,
      winner: state.winner,
      activity_icon: iconFor(name),
      created_at: new Date().toISOString(),
    }]).select();
    if (error) throw error;
    els.addActivityForm.reset();
    closeSheet(els.activityBackdrop);
    toast(`Vittoria di ${state.winner === 'ELE' ? 'Ele' : 'Ale'} registrata`);
    await loadActivities();
  } catch (err) {
    console.error(err);
    els.activityError.textContent = 'Registrazione non riuscita: ' + (err.message || err);
    els.activityError.hidden = false;
  } finally {
    els.activitySubmit.disabled = false;
    els.activitySubmit.textContent = 'Registra la vittoria';
  }
});

/* ---------------- init ---------------- */
setSync('busy', 'Connessione…');
loadItems();
loadWatchlist();
loadActivities();
