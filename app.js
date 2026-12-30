/* =====================================================================
 *  MonMa (formerly PF Tracker) — app.js  (v1.5.1)
 *  Mobile-first PWA that reads/writes the "Transaksi" sheet through
 *  the Apps Script API. No build step, no framework.
 * ===================================================================== */
(() => {
  'use strict';

  const APP_VERSION = '1.5.1';
  const CFG = Object.assign(
    { API_URL: '', DISPLAY_NAME: '', DEFAULT_CYCLE_START_DAY: 25, AUTO_LOCK_MINUTES: 5 },
    window.PF_CONFIG || {}
  );
  const DEMO = String(CFG.API_URL || '').trim().toUpperCase() === 'DEMO';

  const T_IN = 'Masuk', T_OUT = 'Keluar', T_TR = 'Transfer';
  const TYPE_LABEL = { [T_IN]: 'Income', [T_OUT]: 'Expense', [T_TR]: 'Transfer' };
  const LS = { vault: 'pf.vault', cache: 'pf.cache', outbox: 'pf.outbox', prefs: 'pf.prefs', fails: 'pf.pinFails' };
  const PIN_LEN = 6, PIN_MAX_FAILS = 10, PBKDF2_ITER = 210000;
  // Values the charts need in JavaScript; everything else is a token in styles.css.
  const PALETTE = {
    light: { bg: '#F5F8FD', gate: '#0B1F3A', ink: '#0B1F3A', income: '#0F9D7A', expense: '#2563EB', expenseHi: '#1D4ED8', avg: '#54677F', axis: '#54677F', grid: '#E6EDF7', base: '#C9D6E8', band: 'rgba(37,99,235,.14)', area: '11,31,58', warn: '#D97706', surface: '#FFFFFF', tip: 'rgba(11,31,58,.96)', tipInk: '#FFFFFF' },
    dark: { bg: '#071427', gate: '#0B1F3A', ink: '#DCE8FA', income: '#21A884', expense: '#4B8DF8', expenseHi: '#7DB0FF', avg: '#93A7C3', axis: '#93A7C3', grid: '#172A47', base: '#294064', band: 'rgba(96,165,250,.2)', area: '147,191,255', warn: '#F59E0B', surface: '#0D1E38', tip: 'rgba(28,52,92,.98)', tipInk: '#EEF4FC' },
  };
  const COLORS = Object.assign({}, PALETTE.light);
  const FONT_STACK = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  const KIND_ORDER = ['Tabungan', 'Giro', 'Deposito', 'E-Wallet', 'Investasi', 'Dana Pensiun', 'BPJS', 'Kartu Kredit', 'Pinjaman'];
  const KIND_LABEL = { Tabungan: 'Savings', Giro: 'Current accounts', Deposito: 'Time deposits', 'E-Wallet': 'E-wallets', Investasi: 'Investments', 'Dana Pensiun': 'Pension funds', BPJS: 'BPJS', 'Kartu Kredit': 'Credit cards', Pinjaman: 'Loans' };
  const motionQuery = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const reduced = () => motionQuery.matches;
  const finePointer = () => !!window.matchMedia && matchMedia('(hover: hover) and (pointer: fine) and (min-width: 720px)').matches;

  /* ------------------------------------------------------------------ icons */
  const ICONS = {
    home: '<path d="M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.8H9.2v5.8H5A1.5 1.5 0 0 1 3.5 19z"/>',
    list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.3" cy="6.5" r=".9"/><circle cx="4.3" cy="12" r=".9"/><circle cx="4.3" cy="17.5" r=".9"/>',
    insights: '<path d="M3.5 20.5h17"/><path d="m5 16.5 4.2-4.6 3.4 2.8L19 7.5"/><path d="M14.8 7.5H19v4.2"/>',
    budget: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6.2 5.8"/>',
    back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    wallet: '<path d="M4 7v11a2 2 0 0 0 2 2h13.5v-4.5"/><path d="M19.5 11.5V8H6a2 2 0 0 1 0-4h11.5v4"/><path d="M15.5 14h5v-3h-5a1.5 1.5 0 0 0 0 3z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="M9.6 6.2A9 9 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-2.7 3.4M6.3 7.8A16 16 0 0 0 2.5 12S6 18.2 12 18.2a9 9 0 0 0 4.3-1.1"/><path d="M10 10.1a2.8 2.8 0 0 0 3.9 3.9"/><path class="eye-slash" d="m4 4 16 16"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    refresh: '<path d="M20 11.5A8 8 0 1 0 17.7 17"/><path d="M20.5 5v6h-6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    filter: '<path d="M4 5.5h16l-6.2 7.2v5.6l-3.6 1.7v-7.3z"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrowIn: '<path d="M17 7 7 17"/><path d="M7 9.5V17h7.5"/>',
    arrowOut: '<path d="M7 17 17 7"/><path d="M9.5 7H17v7.5"/>',
    transfer: '<path d="M4.5 8.5h14L15 5"/><path d="M19.5 15.5h-14L9 19"/>',
    trash: '<path d="M4.5 7h15M10 11v5.5M14 11v5.5M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12M9.5 7V4.5h5V7"/>',
    edit: '<path d="M4.5 19.5h4l10.3-10.3a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4.5 15.5z"/><path d="m13.5 6.5 4 4"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    wifiOff: '<path d="M3 3l18 18"/><path d="M8.6 15.4a5 5 0 0 1 6.2-.5"/><path d="M5.2 12a10 10 0 0 1 4-2.4"/><path d="M14.7 9.5a10 10 0 0 1 4.1 2.5"/><path d="M2 8.6a15 15 0 0 1 3.6-2.4"/><path d="M10 5.1A15 15 0 0 1 22 8.6"/><circle cx="12" cy="19" r=".7"/>',
    check: '<path d="M5 12.5 10 17.5 19 7"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".7"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".7"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    backspace: '<path d="M21 6H8.5L3 12l5.5 6H21z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>',
    chevron: '<path d="m9.5 6 6 6-6 6"/>',
    up: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
    down: '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/>',
    repeat: '<path d="M4 10.5V9a3 3 0 0 1 3-3h12l-3-3"/><path d="M20 13.5V15a3 3 0 0 1-3 3H5l3 3"/>',
    coffee: '<path d="M4.5 9.5h12v4.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.5 11h1.5a2.5 2.5 0 0 1 0 5h-1.7"/><path d="M8.5 3.5v2.5M12.5 3.5v2.5"/>',
    mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M8.5 20.5h7"/>',
    receipt: '<path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.3"/>',
    image: '<rect x="4" y="4.5" width="16" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4.5 17 4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/>',
    minus: '<path d="M5 12h14"/>',
    flow: '<path d="M4 20.5h16"/><path d="M7 16.5v-6M12 16.5v-12M17 16.5v-8.5"/>',
    arrowUpRight: '<path d="M7 17 17 7"/><path d="M9.5 7H17v7.5"/>',
    arrowDownRight: '<path d="m7 7 10 10"/><path d="M17 9.5V17H9.5"/>',
    food: '<path d="M7 3.5v6a2.5 2.5 0 0 0 5 0v-6"/><path d="M9.5 3.5v17"/><path d="M17.5 20.5v-17c-2.2 1-3 4-3 6.7 0 1.6 1 2.8 3 2.8"/>',
    train: '<rect x="5" y="3.5" width="14" height="13" rx="3"/><path d="M5 10.5h14M12 3.5v7M9.5 16.5l-2 4M14.5 16.5l2 4"/>',
    bolt: '<path d="M13 3 5.5 13.5H11L10 21l7.5-10.5H12z"/>',
    bank: '<path d="M4 9.5 12 4.5l8 5z"/><path d="M6.5 12.5v5M10.2 12.5v5M13.8 12.5v5M17.5 12.5v5M4 20.5h16"/>',
    edu: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c1.5 1.6 3.4 2.3 5.5 2.3s4-.7 5.5-2.3v-5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    bag: '<path d="M5.5 8h13l1 12.5h-15z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>',
    play: '<rect x="3.5" y="5" width="17" height="12" rx="2.5"/><path d="M10.5 8.5v5l4-2.5zM8 20.5h8"/>',
    shield: '<path d="M12 3.5 5 6v5.5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z"/>',
    gift: '<rect x="4" y="9.5" width="16" height="11" rx="1.5"/><path d="M12 9.5v11"/><path d="M12 9.5C9 9.5 7 8.5 7 6.5S10 4 12 9.5zM12 9.5c3 0 5-1 5-3S14 4 12 9.5z"/>',
    briefcase: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17M12 11.5v2"/>',
    star: '<path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z"/>',
    tag: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h6L20 12.5 12.5 20 4 11.5z"/><circle cx="8.3" cy="8.3" r="1.1"/>',
    more: '<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    moon: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>',
    auto: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
    clip: '<path d="M16.5 8.5 9.8 15.2a1.9 1.9 0 0 1-2.7-2.7l7.3-7.3a3.3 3.3 0 0 1 4.7 4.7l-7.6 7.6a4.8 4.8 0 0 1-6.8-6.8L11 4.5"/>',
    logo: '<path d="M4 20.5h16"/><path d="m4.5 15.5 4.5-4.5 3.5 3L19.5 7"/><circle cx="19.5" cy="7" r="1.2" fill="currentColor"/>',
  };
  const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  // Type marker: small dot (green = income, blue = expense, sky = transfer). Labels always accompany it.
  function typeDot(type) {
    const k = type === 'Masuk' ? 'in' : type === 'Transfer' ? 'tr' : 'out';
    return `<i class="tdot tdot--${k}" aria-hidden="true"></i>`;
  }
  // App mark: MonMa "rising M" (same drawing as the home-screen icon)
  const logoSVG = () => `<svg class="logo-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="MonMa"><defs><linearGradient id="lg-b" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#3B82F6"/><stop offset=".45" stop-color="#1D4ED8"/><stop offset="1" stop-color="#0B1F3A"/></linearGradient><linearGradient id="lg-t" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#93C5FD"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs><rect width="100" height="100" rx="26" fill="url(#lg-b)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="10.5"><path d="M25 74V46L47 63L72 34" stroke="#fff"/><path d="M75 52V74" stroke="#fff"/><path d="M59 29.5L75 27.5L77.5 42" stroke="url(#lg-t)"/></g></svg>`;

  /* ---------------------------------------------------------------- helpers */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const NF = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const rp = (n, signed) => {
    const v = Math.round(Number(n) || 0);
    const sign = v < 0 ? '−' : signed && v > 0 ? '+' : '';
    return `${sign}Rp ${NF.format(Math.abs(v))}`;
  };
  const dec1 = (x) => (Math.round(x * 10) / 10).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const rpShort = (n) => {
    const a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a >= 1e9) return `${s}Rp ${(Math.round(a / 1e7) / 100).toLocaleString('id-ID')} M`;
    if (a >= 1e6) return `${s}Rp ${dec1(a / 1e6)} jt`;
    if (a >= 1e3) return `${s}Rp ${NF.format(Math.round(a / 1e3))} rb`;
    return `${s}Rp ${NF.format(Math.round(a))}`;
  };
  const axisShort = (n) => (n >= 1e9 ? `${dec1(n / 1e9)} M` : n >= 1e6 ? `${dec1(n / 1e6)} jt` : n >= 1e3 ? `${NF.format(n / 1e3)} rb` : NF.format(n));
  const pct = (x, d = 0) => `${(x * 100).toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: d })}%`;

  const pad2 = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dateOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (iso, n) => { const d = dateOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
  const today = () => isoOf(new Date());
  const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 86400000);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fmtD = (iso, o = {}) => {
    const d = dateOf(iso);
    let s = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    // the year only when it is needed: around New Year "24 Jan" is clear enough
    if (o.year || (d.getFullYear() !== new Date().getFullYear() && Math.abs(d - Date.now()) > 180 * 86400000)) s += ` ${d.getFullYear()}`;
    if (o.dow) s = `${DOW[d.getDay()]}, ${s}`;
    return s;
  };
  const fmtRange = (a, b) => {
    if (a === b) return fmtD(a, { year: true });
    const da = dateOf(a), db = dateOf(b);
    const left = da.getFullYear() === db.getFullYear() ? `${da.getDate()} ${MONTHS[da.getMonth()]}` : fmtD(a, { year: true });
    return `${left} – ${fmtD(b, { year: true })}`;
  };
  const dayLabel = (iso) => (iso === today() ? 'Today' : iso === addDays(today(), -1) ? 'Yesterday' : fmtD(iso, { dow: true }));
  const fmtStamp = (isoStr) => {
    const d = new Date(isoStr);
    if (isNaN(d)) return '';
    return `${fmtD(isoOf(d))}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => pad2(b.toString(16))).join('');

  /* --------------------------------------------------------------- storage */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const prefs = Object.assign(
    { cycleStart: Number(CFG.DEFAULT_CYCLE_START_DAY) || 25, autoLock: Number(CFG.AUTO_LOCK_MINUTES) || 5, name: CFG.DISPLAY_NAME || '', lastAcc: {}, lastTo: '', paretoBy: 'account', theme: 'auto', hideBal: false },
    JSON.parse(store.get(LS.prefs) || '{}')
  );
  prefs.cycleStart = Math.min(28, Math.max(1, Number(prefs.cycleStart) || 1));
  const savePrefs = () => store.set(LS.prefs, JSON.stringify(prefs));

  /* ---------------------------------------------------------------- crypto */
  const te = new TextEncoder(), td = new TextDecoder();
  function b64(buf) {
    const bytes = new Uint8Array(buf); let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) { const s = atob(str); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
  async function deriveKey(pin, salt) {
    const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: PBKDF2_ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
    return `${b64(iv)}.${b64(ct)}`;
  }
  async function unseal(key, str) {
    const [iv, ct] = String(str).split('.');
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct));
    return JSON.parse(td.decode(pt));
  }

  /* ----------------------------------------------------------------- state */
  const S = {
    unlocked: false, cryptoKey: null, accessKey: null,
    data: null, outbox: [], loadError: '',
    view: 'home', gate: null,
    period: { mode: 'month', from: '', to: '' },
    trend: 'daily',
    hist: { q: '', type: 'all', cat: '', acc: '', from: '', to: '', limit: 60 },
    syncing: false, flushing: false, lastSync: 0, hiddenAt: 0, charts: {}, startAdd: false, recAll: false, catAll: false, schAll: false, parAll: false, budAll: false, bopen: null,
  };
  let MEMO = null, AMEMO = null;
  const invalidate = () => { MEMO = null; AMEMO = null; };

  async function saveCache() {
    if (!S.cryptoKey || !S.data) return;
    if (!store.set(LS.cache, await seal(S.cryptoKey, { data: S.data, lastSync: S.lastSync }))) {
      console.warn('Offline copy could not be saved (storage full?)');
    }
  }
  async function loadCache() {
    const raw = store.get(LS.cache);
    if (!raw) return;
    try { const c = await unseal(S.cryptoKey, raw); S.data = c.data; S.lastSync = c.lastSync || 0; invalidate(); } catch (e) { store.del(LS.cache); }
  }
  async function saveOutbox() { if (S.cryptoKey) store.set(LS.outbox, await seal(S.cryptoKey, S.outbox)); invalidate(); }
  async function loadOutbox() {
    const raw = store.get(LS.outbox);
    S.outbox = [];
    if (raw) { try { S.outbox = await unseal(S.cryptoKey, raw); } catch (e) { S.outbox = []; } }
    invalidate();
  }

  /* ------------------------------------------------------------------- api */
  const apiError = (message, code, data) => Object.assign(new Error(message), { code, data });
  async function api(action, payload = {}, keyOverride) {
    const key = keyOverride || S.accessKey;
    if (DEMO) return window.PFDemo.handle(action, payload, key);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), /^(scan|reread)Receipt$/.test(action) ? 90000 : 30000); // receipts: upload + Google OCR
    let res;
    try {
      res = await fetch(CFG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // "simple" request → no CORS preflight
        body: JSON.stringify({ key, action, payload }),
        signal: ctrl.signal, cache: 'no-store', redirect: 'follow',
      });
    } catch (e) {
      throw apiError(e.name === 'AbortError' ? 'The server took too long to respond' : 'Cannot reach the server', 'NETWORK');
    } finally { clearTimeout(timer); }
    let json;
    try { json = await res.json(); } catch (e) {
      throw apiError('Unexpected response from the server. Check that the Web App is deployed with access “Anyone”.', 'SERVER');
    }
    if (!json.ok) throw apiError(json.error || 'Request failed', json.code || 'SERVER', json);
    return json;
  }

  /* ------------------------------------------------------------------ data */
  function setData(res) {
    if (S.bdraft && S.data && !bdChanges().length) S.bdraft = null;
    S.data = {
      meta: res.meta || {},
      accounts: res.accounts || [],
      categories: Object.assign({ all: [], income: [], expense: [], transfer: 'Transfer Antar Rekening' }, res.categories || {}),
      budgets: res.budgets || [],
      transactions: (res.transactions || []).map((t) => Object.assign({}, t, { m: Number(t.m) })),
      issues: res.issues || [],
    };
    invalidate();
  }
  const cmpTx = (a, b) => {
    if (a.d !== b.d) return a.d < b.d ? 1 : -1;
    if (!!a.pending !== !!b.pending) return a.pending ? -1 : 1;
    return (b.row || 0) - (a.row || 0);
  };
  function allTx() {
    if (MEMO) return MEMO;
    const pend = S.outbox.map((o) => ({
      id: o.id, d: o.tx.date, a: o.tx.account, t: o.tx.type, c: o.tx.category, n: o.tx.description || '',
      m: Number(o.tx.amount), to: o.tx.toAccount || '', r: o.tx.receipt || '', pending: true, failed: o.status === 'failed', error: o.error || '',
    }));
    MEMO = pend.concat(S.data ? S.data.transactions : []).sort(cmpTx);
    return MEMO;
  }
  const pickTx = (t) => ({ d: t.d, a: t.a, t: t.t, c: t.c, n: t.n, m: t.m, to: t.to || '' });

  function mergeServerTx(tx, accounts, opts = {}) {
    if (!S.data) return;
    const list = S.data.transactions;
    if (opts.shiftFrom) list.forEach((t) => { if (t.row >= opts.shiftFrom) t.row += opts.shiftBy; });
    const i = list.findIndex((t) => t.id === tx.id);
    const clean = { id: tx.id, d: tx.d, a: tx.a, t: tx.t, c: tx.c, n: tx.n || '', m: Number(tx.m), to: tx.to || '', r: tx.r || '', row: tx.row };
    if (i >= 0) list[i] = clean; else list.push(clean);
    if (accounts) S.data.accounts = accounts;
    invalidate();
  }

  /* --------------------------------------------------------------- periods */
  function cycleRangeOf(iso) {
    const s = prefs.cycleStart, d = dateOf(iso);
    let y = d.getFullYear(), m = d.getMonth();
    if (d.getDate() < s) m -= 1;
    const from = isoOf(new Date(y, m, s));
    const f = dateOf(from);
    return { from, to: isoOf(new Date(f.getFullYear(), f.getMonth() + 1, s - 1)) };
  }
  function cycleName(r) {
    const a = dateOf(r.from), b = dateOf(r.to);
    const d = prefs.cycleStart > 15 ? b : a;
    return MONTHS[d.getMonth()] + (a.getFullYear() !== new Date().getFullYear() || b.getFullYear() !== new Date().getFullYear() ? ` ${String(d.getFullYear()).slice(2)}` : '');
  }
  function periodRange(mode = S.period.mode) {
    const t = today();
    if (mode === 'today') return { mode, from: t, to: t, prevFrom: addDays(t, -1), prevTo: addDays(t, -1), sub: fmtD(t, { dow: true, year: true }), prevName: 'yesterday' };
    if (mode === 'week') {
      const dow = (dateOf(t).getDay() + 6) % 7;
      const from = addDays(t, -dow), to = addDays(from, 6);
      return { mode, from, to, prevFrom: addDays(from, -7), prevTo: addDays(from, -1), sub: fmtRange(from, to), prevName: 'last week' };
    }
    if (mode === 'month') {
      const r = cycleRangeOf(t), p = cycleRangeOf(addDays(r.from, -1));
      return { mode, from: r.from, to: r.to, prevFrom: p.from, prevTo: p.to, sub: fmtRange(r.from, r.to), prevName: 'last cycle' };
    }
    const from = S.period.from || t, to = S.period.to || t, len = daysBetween(from, to) + 1;
    return { mode, from, to, prevFrom: addDays(from, -len), prevTo: addDays(from, -1), sub: fmtRange(from, to), prevName: 'previous period' };
  }
  function periodMeta(P) {
    const t = today(), total = daysBetween(P.from, P.to) + 1;
    const elapsed = P.from > t ? 0 : Math.min(total, daysBetween(P.from, t) + 1);
    return { total, elapsed, open: P.from <= t && P.to >= t };
  }

  /* -------------------------------------------------------------- analytics */
  function summarize(list, from, to) {
    let inc = 0, exp = 0, n = 0, maxExp = null;
    const byCat = new Map(), cntCat = new Map(), byDay = new Map();
    for (const t of list) {
      if (t.d < from || t.d > to) continue;
      n++;
      if (t.t === T_IN) inc += t.m;
      else if (t.t === T_OUT) {
        exp += t.m;
        byCat.set(t.c, (byCat.get(t.c) || 0) + t.m);
        cntCat.set(t.c, (cntCat.get(t.c) || 0) + 1);
        byDay.set(t.d, (byDay.get(t.d) || 0) + t.m);
        if (!maxExp || t.m > maxExp.m) maxExp = t;
      }
    }
    return { inc, exp, net: inc - exp, n, byCat, cntCat, byDay, maxExp };
  }
  function insightsFor(P) {
    const list = allTx(), meta = periodMeta(P);
    const cur = summarize(list, P.from, P.to);
    const effDays = Math.max(1, meta.elapsed || meta.total);
    const like = meta.open && meta.elapsed < meta.total;
    const prevTo = like ? addDays(P.prevFrom, Math.max(0, meta.elapsed - 1)) : P.prevTo;
    const prev = summarize(list, P.prevFrom, prevTo < P.prevTo ? prevTo : P.prevTo);
    const top = [...cur.byCat.entries()].sort((a, b) => b[1] - a[1])[0];
    return {
      cur, prev, like, meta, effDays,
      avgDaily: cur.exp / effDays,
      projection: meta.open && meta.total > 1 ? (cur.exp / effDays) * meta.total : null,
      top: top ? { cat: top[0], v: top[1], share: cur.exp ? top[1] / cur.exp : 0, n: cur.cntCat.get(top[0]) } : null,
      savings: cur.inc > 0 ? cur.net / cur.inc : null,
    };
  }

  /* ----------------------------------------------------------------- toast */
  function toast(msg, type = 'info', opts = {}) {
    const root = $('#toast-root');
    while (root.children.length >= 2) root.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.innerHTML = `${icon(type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info', 'ic-sm')}<span>${esc(msg)}</span>${opts.action ? `<button class="toast-btn" type="button">${esc(opts.action)}</button>` : ''}`;
    root.appendChild(el);
    const kill = () => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 220); };
    if (opts.action) el.querySelector('.toast-btn').addEventListener('click', () => { kill(); opts.onAction && opts.onAction(); });
    setTimeout(kill, opts.duration || (type === 'error' ? 6000 : 3200));
    if (type === 'error' && navigator.vibrate) navigator.vibrate(40);
  }

  /* ---------------------------------------------------------------- sheets */
  const SHEETS = [];
  let guard = false, ignorePop = 0, guardTimer = null;
  // One history entry while a sheet is open or you are away from Home: Android's back button
  // closes the sheet, then returns to Home, and only then leaves the app.
  function syncGuard() {
    clearTimeout(guardTimer);
    guardTimer = setTimeout(() => {
      const need = SHEETS.length > 0 || (S.unlocked && !S.gate && S.view !== 'home');
      if (need && !guard) { try { history.pushState({ pf: 1 }, ''); guard = true; } catch (e) { /* sandboxed */ } }
      else if (!need && guard) { guard = false; ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
    }, 60);
  }
  window.addEventListener('popstate', () => {
    if (ignorePop > 0) { ignorePop--; return; }
    guard = false;
    if (SHEETS.length) destroyTopSheet(); else if (S.unlocked && !S.gate && S.view !== 'home') go('home');
    syncGuard();
  });
  /** Everything below the top sheet is inert, so focus and screen readers stay inside it. */
  function setInert() {
    const app = $('#app'); if (app) app.inert = SHEETS.length > 0;
    SHEETS.forEach((s, i) => { s.el.inert = i < SHEETS.length - 1; });
  }
  function openSheet(html, { layerCls = '', onClose, dialog = false } = {}) {
    const wrap = document.createElement('div'), isForm = layerCls.includes('form');
    wrap.className = `layer ${dialog ? 'layer--dialog' : ''} ${layerCls}`;
    wrap.innerHTML = `<div class="backdrop" data-action="sheet-close"></div><div class="sheet" role="${dialog ? 'alertdialog' : 'dialog'}" aria-modal="true" tabindex="-1">${dialog || isForm ? '' : '<div class="grabber" aria-hidden="true"></div>'}${html.includes('sheet-title') ? `<button class="icon-btn sheet-x" type="button" data-action="sheet-close" aria-label="Close">${icon('x')}</button>` : ''}${html}</div>`;
    if (isForm || !dialog) $$('.toast:not(.toast--error)').forEach((t) => t.remove());   // a note from before must not cover the new sheet
    const sheet = wrap.querySelector('.sheet'), h = sheet.querySelector('h2');
    if (h) sheet.setAttribute('aria-label', h.textContent);
    $('#overlay-root').appendChild(wrap);
    SHEETS.push({ el: wrap, onClose, opener: document.activeElement });
    setInert();
    document.body.classList.add('no-scroll');
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('is-open')));
    sheet.focus({ preventScroll: true });
    if (!dialog && !isForm) dragToClose(sheet);
    syncGuard();
    return sheet;
  }
  function destroyTopSheet() {
    const s = SHEETS.pop();
    if (!s) return;
    s.el.classList.remove('is-open');
    s.el.inert = true;
    setTimeout(() => s.el.remove(), 320);
    if (s.onClose) s.onClose();
    if (!SHEETS.length) document.body.classList.remove('no-scroll');
    setInert();
    if (s.opener && s.opener.isConnected && s.opener !== document.body && s.opener.focus) s.opener.focus({ preventScroll: true });
  }
  function closeSheet(n = 1) {
    for (let i = 0; i < n && SHEETS.length; i++) destroyTopSheet();
    syncGuard();
  }
  const closeAllSheets = () => closeSheet(SHEETS.length);
  /** Phone gesture: pull a bottom sheet down to close it. */
  function dragToClose(sheet) {
    let y0 = null, dy = 0, t0 = 0;
    sheet.addEventListener('touchstart', (e) => {
      if (innerWidth >= 720 || sheet.scrollTop > 0 || e.touches.length > 1 || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0; t0 = e.timeStamp;
    }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy < 0 || sheet.scrollTop > 0) { dy = 0; sheet.style.transform = ''; sheet.classList.remove('is-dragging'); return; }
      if (dy > 6) { sheet.classList.add('is-dragging'); sheet.style.transform = `translateY(${dy}px)`; }
    }, { passive: true });
    const end = (e) => {
      if (y0 === null) return;
      y0 = null; sheet.classList.remove('is-dragging');
      const fast = dy > 40 && dy / Math.max(1, e.timeStamp - t0) > 0.55;
      sheet.style.transform = '';
      if (dy > 110 || fast) closeSheet();
    };
    sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
  }

  function confirmDialog({ title, body, ok = 'OK', cancel = 'Cancel', danger = false }) {
    return new Promise((resolve) => {
      let done = false;
      const el = openSheet(
        `<h2 class="dlg-title">${esc(title)}</h2><div class="dlg-body">${body}</div>
         <div class="dlg-actions"><button class="btn btn-ghost" type="button" data-dlg="0">${esc(cancel)}</button>
         <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-dlg="1">${esc(ok)}</button></div>`,
        { dialog: true, onClose: () => { if (!done) { done = true; resolve(false); } } }
      );
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dlg]');
        if (!b) return;
        done = true;
        closeSheet();
        resolve(b.dataset.dlg === '1');
      });
    });
  }
  function setBusy(btn, busy) { if (!btn) return; btn.classList.toggle('is-busy', busy); btn.disabled = busy; }

  /* ------------------------------------------------------------ sync & save */
  function syncText() {
    if (S.syncing) return 'Syncing…';
    if (!navigator.onLine && !DEMO) return 'Offline';
    if (!S.lastSync) return 'Not synced yet';
    const m = Math.floor((Date.now() - S.lastSync) / 60000);
    if (m < 1) return 'Synced just now';
    if (m < 60) return `Synced ${m} min ago`;
    return `Synced ${fmtStamp(new Date(S.lastSync).toISOString())}`;
  }
  function setSyncUI() {
    const sub = $('#sync-sub'); if (sub) sub.textContent = syncText();
    const btn = $('#sync-btn'); if (btn) btn.classList.toggle('is-spinning', S.syncing);
  }

  async function sync({ silent = false } = {}) {
    if (!S.unlocked || S.syncing) return;
    S.syncing = true; setSyncUI();
    try {
      await flushOutbox({ quiet: true });
      const res = await api('bootstrap');
      setData(res);
      S.lastSync = Date.now(); S.loadError = '';
      await saveCache();
      render();
      if (!silent) toast('Up to date with your spreadsheet', 'success');
    } catch (e) {
      if (e.code === 'UNAUTHORIZED') return handleUnauthorized();
      S.loadError = e.message;
      if (!S.data) render();
      if (!silent || !S.data) toast(e.code === 'NETWORK' ? 'Can’t reach the server. Showing your last synced data.' : e.message, 'error');
    } finally {
      S.syncing = false; setSyncUI();
    }
  }
  let syncTimer = null;
  const scheduleSync = (ms = 2500) => { clearTimeout(syncTimer); syncTimer = setTimeout(() => sync({ silent: true }), ms); };

  async function flushOutbox({ quiet = false } = {}) {
    if (!S.outbox.length || S.flushing || !S.unlocked) return 0;
    S.flushing = true;
    let saved = 0;
    try {
      for (const item of S.outbox.slice()) {
        if (item.status === 'failed') continue;
        try {
          const res = await api('add', Object.assign({}, item.tx, { id: item.id }));
          S.outbox = S.outbox.filter((o) => o.id !== item.id);
          mergeServerTx(res.tx, res.accounts, res.duplicate ? {} : { shiftFrom: res.tx.row, shiftBy: 1 });
          saved++;
        } catch (e) {
          if (e.code === 'UNAUTHORIZED') { await saveOutbox(); handleUnauthorized(); return saved; }
          if (e.code === 'NETWORK' || e.code === 'BUSY' || e.code === 'SERVER') break;
          item.status = 'failed'; item.error = e.message;
        }
      }
    } finally {
      S.flushing = false;
      await saveOutbox(); await saveCache();
      if (!quiet) render();
    }
    return saved;
  }

  function handleUnauthorized() {
    S.syncing = false;
    closeAllSheets();
    toast('Your access key was changed. Enter the new key to continue.', 'error');
    S.gate = 'rekey';
    renderGate();
  }

  /* ----------------------------------------------------------------- theme */
  // 'auto' follows the phone. The first paint is handled by the small script in index.html.
  const darkQuery = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  const themeNow = () => (prefs.theme === 'light' || prefs.theme === 'dark' ? prefs.theme : darkQuery.matches ? 'dark' : 'light');
  function applyTheme() {
    const t = themeNow();
    document.documentElement.dataset.theme = t;
    Object.assign(COLORS, PALETTE[t]);
    if (window.Chart) Chart.defaults.color = COLORS.axis;
    const m = $('meta[name="theme-color"]');
    if (m) m.content = S.unlocked && !S.gate ? COLORS.bg : COLORS.gate;
    $$('[data-action="theme"]').forEach((b) => b.setAttribute('aria-checked', String(t === 'dark')));
    $$('[data-seg="theme"]').forEach((s) => setSeg(s, prefs.theme || 'auto'));
  }
  function redrawCharts() { if (Object.keys(S.charts).length) { destroyCharts(); if (AFTER[S.view]) AFTER[S.view](true); } }
  /** The new theme opens as a circle from the control you touched, so it reads as one continuous change. */
  function setTheme(mode, origin) {
    const before = themeNow();
    prefs.theme = mode; savePrefs();
    const swap = () => { applyTheme(); redrawCharts(); };
    if (themeNow() === before) { applyTheme(); return; }
    const root = document.documentElement;
    if (reduced() || !document.startViewTransition) {
      root.classList.add('theme-fade'); swap(); setTimeout(() => root.classList.remove('theme-fade'), 420);
      return;
    }
    const b = origin ? origin.getBoundingClientRect() : { left: innerWidth / 2, top: 0, width: 0, height: 0 };
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    root.style.setProperty('--tx', `${x}px`); root.style.setProperty('--ty', `${y}px`);
    root.style.setProperty('--tr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
    root.classList.add('theme-swap');
    document.startViewTransition(swap).finished.catch(() => {}).then(() => root.classList.remove('theme-swap'));
  }
  let maskId = 0;
  function themeButton(cls = 'icon-btn') {
    const id = `sm${++maskId}`;
    return `<button class="${cls} theme-btn" type="button" role="switch" aria-checked="${themeNow() === 'dark'}" data-action="theme" aria-label="Dark theme" data-tip="Light or dark"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><mask id="${id}"><rect width="24" height="24" fill="#fff"/><circle class="tb-bite" cx="12" cy="12" r="6.6" fill="#000"/></mask><circle class="tb-core" cx="12" cy="12" r="8" mask="url(#${id})"/><g class="tb-rays"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5"/></g></svg>${cls === 'icon-btn' ? '' : '<span>Dark theme</span>'}</button>`;
  }

  /* ---------------------------------------------------------------- motion */
  // Numbers, bars and segment thumbs move from the value you last saw to the new one.
  // Nothing moves when nothing changed, so repeat visits stay calm.
  const SEEN = new Map();
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  const FMT = { int: (v) => NF.format(Math.abs(Math.round(v))) };
  const countEl = (key, value) => `<span data-count="${Math.round(value)}" data-k="${esc(key)}">${FMT.int(value)}</span>`;
  const barEl = (key, share, cls = '') => `<i class="fill ${cls}" data-bar="${Math.max(0, Math.min(1, share || 0)).toFixed(4)}" data-k="${esc(key)}" style="width:${(Math.max(0, Math.min(1, share || 0)) * 100).toFixed(2)}%"></i>`;
  function settle(root = document) {
    const still = reduced();
    $$('[data-count]', root).forEach((el) => {
      const k = el.dataset.k, to = Number(el.dataset.count), from = SEEN.has(k) ? SEEN.get(k) : to * 0.92;
      SEEN.set(k, to);
      if (still || from === to || !to) return;
      const t0 = performance.now(), D = 560;
      el.textContent = FMT.int(from);
      const step = (t) => {
        if (!el.isConnected) return;
        const p = Math.min(1, Math.max(0, (t - t0) / D)), e = 1 - Math.pow(1 - p, 4);
        el.textContent = FMT.int(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(() => { if (el.isConnected) el.textContent = FMT.int(to); }, D + 120);   // always ends on the exact figure
    });
    $$('[data-bar]', root).forEach((el) => {
      const k = el.dataset.k, to = Number(el.dataset.bar), from = SEEN.has(k) ? SEEN.get(k) : 0;
      SEEN.set(k, to);
      if (still || from === to || !el.animate) return;
      el.animate([{ width: `${from * 100}%` }, { width: `${to * 100}%` }], { duration: 480, easing: EASE, delay: 80, fill: 'backwards' });
    });
    $$('.seg[data-seg]', root).forEach((el) => {
      const k = `seg:${el.dataset.seg}`, to = el.style.getPropertyValue('--i').trim();
      const from = SEEN.get(k); SEEN.set(k, to);
      if (still || from === undefined || from === to) return;
      el.style.setProperty('--i', from); void el.offsetWidth; el.style.setProperty('--i', to);
    });
    watchDraw(root);
  }
  // charts draw themselves the first time they scroll into view
  let drawIO = null;
  function watchDraw(root) {
    const els = $$('[data-draw]', root);
    if (!els.length || reduced() || !window.IntersectionObserver) return;
    if (!drawIO) drawIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-drawing'); drawIO.unobserve(e.target); } }), { threshold: 0.3 });
    els.forEach((el) => { const k = `draw:${el.dataset.draw}`; if (SEEN.has(k)) return; SEEN.set(k, 1); drawIO.observe(el); });
  }
  function seg(key, action, items, current, label, cls = '') {
    const i = Math.max(0, items.findIndex(([v]) => v === current));
    return `<div class="seg ${cls}" data-seg="${key}" role="group" aria-label="${esc(label)}" style="--n:${items.length};--i:${i}">${items.map(([v, l, pre = '']) => `<button class="seg-btn" type="button" data-action="${action}" data-v="${esc(v)}" aria-pressed="${v === current}">${pre}<span>${esc(l)}</span></button>`).join('')}</div>`;
  }
  function setSeg(el, value) {
    if (!el) return;
    $$('.seg-btn', el).forEach((b, i) => { const on = b.dataset.v === value; b.setAttribute('aria-pressed', String(on)); if (on) { el.style.setProperty('--i', i); SEEN.set(`seg:${el.dataset.seg}`, String(i)); } });
  }

  /* ----- sparklines: straight segments between real daily values, with a scrubber */
  const SPARKS = {};
  function spark(id, parts, { h = 72, mark = [], label = '', from = 0 } = {}) {
    const all = parts.flatMap((p) => p.pts), n = Math.max(1, all.reduce((m, p) => Math.max(m, p.i), 1));
    let lo = Math.min(...all.map((p) => p.v)), hi = Math.max(...all.map((p) => p.v));
    if (hi - lo < 1) { hi += 1; lo -= 1; }
    const X = (i) => (i / n) * 100, Y = (v) => 10 + (1 - (v - lo) / (hi - lo)) * 80;
    SPARKS[id] = { n, pts: all.map((p) => Object.assign({ x: X(p.i), y: Y(p.v) }, p)) };
    const line = (pts) => pts.map((p, j) => `${j ? 'L' : 'M'}${X(p.i).toFixed(2)} ${Y(p.v).toFixed(2)}`).join('');
    const body = parts.map((p) => `${p.area ? `<path class="sp-area" d="${line(p.pts)}L${X(p.pts[p.pts.length - 1].i).toFixed(2)} 100L${X(p.pts[0].i).toFixed(2)} 100Z"/>` : ''}<path class="sp-line ${p.cls || ''}" d="${line(p.pts)}"/>`).join('');
    const dots = mark.map((m) => `<i class="sp-dot ${m.cls || ''}" style="left:${X(m.i).toFixed(2)}%;top:${Y(m.v).toFixed(2)}%"></i>`).join('');
    return `<div class="spark" data-spark="${id}" data-draw="${id}${from}" style="height:${h}px" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${body}</svg>${dots}<span class="sp-cur" aria-hidden="true"></span><span class="sp-tip" aria-hidden="true"></span></div>`;
  }
  function onScrub(e) {
    const el = e.target.closest && e.target.closest('.spark');
    $$('.spark.is-scrubbing').forEach((s) => { if (s !== el || e.type !== 'pointermove') s.classList.remove('is-scrubbing'); });
    if (!el || e.type !== 'pointermove') return;
    const D = SPARKS[el.dataset.spark]; if (!D) return;
    const r = el.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 100;
    const p = D.pts.reduce((b, q) => (Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b), D.pts[0]);
    el.classList.add('is-scrubbing');
    const cur = $('.sp-cur', el), tip = $('.sp-tip', el);
    cur.style.left = `${p.x}%`; cur.style.setProperty('--y', `${p.y}%`);
    tip.textContent = `${fmtD(p.d)}  ${hidden() ? 'Rp ••••' : rpShort(p.v)}`;
    tip.style.left = `${Math.min(84, Math.max(16, p.x))}%`;
  }

  /* ---------------------------------------------------------------- render */
  const VIEWS = {}; const AFTER = {};
  const NAV = [['home', 'Home', 'home'], ['history', 'History', 'list'], ['budget', 'Budget', 'budget'], ['projection', 'Projection', 'insights'], ['flow', 'Cash flow', 'flow'], ['accounts', 'Accounts', 'wallet']];
  const PARENT = { flow: 'home', accounts: 'home' };      // on a phone these open from Home
  function destroyCharts() { Object.values(S.charts).forEach((c) => { try { c.destroy(); } catch (e) { /* ignore */ } }); S.charts = {}; }

  function ensureShell() {
    if ($('.shell')) return;
    const tab = ([v, l, i]) => `<button class="tab ${PARENT[v] ? 'tab--wide' : ''}" type="button" data-nav="${v}" data-tip="${l}">${icon(i)}<span>${l}</span></button>`;
    $('#app').innerHTML = `
      <div class="shell">
        <div class="ambient" aria-hidden="true"><i></i><i></i></div>
        <nav class="tabbar" aria-label="Main">
          <span class="nav-brand">${logoSVG()}<b>MonMa</b></span>
          <i class="tab-pill" aria-hidden="true"></i>
          ${tab(NAV[0])}${tab(NAV[1])}
          <button class="fab" type="button" data-action="add" aria-label="Add transaction" data-tip="Add transaction">${icon('plus')}<span>New transaction</span></button>
          ${NAV.slice(2).map(tab).join('')}
          <div class="nav-foot">${themeButton('tab')}<button class="tab" type="button" data-action="settings" data-tip="Settings">${icon('sliders')}<span>Settings</span></button></div>
        </nav>
        <main id="view" class="view" tabindex="-1"></main>
      </div>`;
  }
  function markNav() {
    let on = $(`.tab[data-nav="${S.view}"]`);
    if (on && !on.offsetParent) on = $(`.tab[data-nav="${PARENT[S.view] || 'home'}"]`);
    $$('.tab[data-nav]').forEach((t) => { if (t === on) t.setAttribute('aria-current', t.dataset.nav === S.view ? 'page' : 'true'); else t.removeAttribute('aria-current'); });
    const pill = $('.tab-pill');
    if (!pill || !on) return;
    pill.style.width = `${on.offsetWidth}px`; pill.style.height = `${on.offsetHeight}px`;
    pill.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    if (!pill.classList.contains('is-on')) requestAnimationFrame(() => pill.classList.add('is-on'));
  }
  // A re-render replaces the buttons, so put keyboard focus back on the same one.
  function focusKey() {
    const a = document.activeElement;
    if (!a || a.tagName !== 'BUTTON' || !a.closest('#view')) return '';
    if (a.id) return `#${a.id}`;
    return ['action', 'nav', 'v', 'cat', 'id', 'name'].filter((k) => a.dataset[k]).map((k) => `[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('');
  }
  let enterTimer = null;
  function render({ enter = false, dir = 0, still = false } = {}) {
    if (!S.unlocked || S.gate) return;
    if (!$('.shell')) enter = true;
    ensureShell();
    const v = $('#view'), key = enter ? '' : focusKey();
    if ($('[aria-busy]', v)) enter = true;                // skeleton → content
    destroyCharts();
    v.innerHTML = VIEWS[S.view]();
    v.dataset.view = S.view;
    if (enter) {
      clearTimeout(enterTimer);
      v.classList.remove('is-entering'); void v.offsetWidth;
      v.style.setProperty('--dx', `${dir * 18}px`);
      v.classList.add('is-entering');
      enterTimer = setTimeout(() => v.classList.remove('is-entering'), 900);
    }
    applyTheme(); markNav();
    if (AFTER[S.view]) AFTER[S.view](still);
    settle();
    onScroll();
    if (key) { const f = $(key, v); if (f) f.focus({ preventScroll: true }); }
  }
  function go(view) {
    if (view === S.view) { window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); return; }
    const at = (x) => NAV.findIndex((n) => n[0] === x);
    const dir = Math.sign(at(view) - at(S.view));
    S.view = view;
    window.scrollTo(0, 0);
    render({ enter: true, dir });
    syncGuard();
    const v = $('#view'); if (v) v.focus({ preventScroll: true });
  }

  /* ----- shared pieces */
  function greeting() {
    const h = new Date().getHours();
    const g = h < 11 ? 'Good morning' : h < 15 ? 'Good afternoon' : h < 19 ? 'Good evening' : 'Good night';
    return prefs.name ? `${g}, ${prefs.name}` : g;
  }
  function topbar(title, { settings = false, back = '', sub = '' } = {}) {
    return `<header class="topbar">${back ? `<button class="icon-btn topbar-back" type="button" data-nav="${back}" aria-label="Back">${icon('back')}</button>` : ''}
      <div class="topbar-text"><h1>${esc(title)}</h1>${sub ? `<p class="topbar-sub">${esc(sub)}</p>` : ''}</div>
      <div class="topbar-actions">
        <button class="sync ${S.syncing ? 'is-spinning' : ''}" id="sync-btn" type="button" data-action="sync" aria-label="Sync now" data-tip="Load the latest from your sheet">${icon('refresh', 'ic-sm')}<span id="sync-sub">${esc(syncText())}</span></button>
        ${settings ? `<span class="only-phone">${themeButton()}<button class="icon-btn" type="button" data-action="settings" aria-label="Settings" data-tip="Settings">${icon('sliders')}</button></span>` : ''}
      </div></header>`;
  }
  function banners() {
    const pend = S.outbox.filter((o) => o.status !== 'failed').length;
    const failed = S.outbox.length - pend;
    let h = '';
    if (!navigator.onLine && !DEMO) {
      h += `<div class="banner banner--off">${icon('wifiOff', 'ic-sm')}<span>You’re offline. ${pend ? `${plural(pend, 'new entry', 'new entries')} will sync when you’re back online.` : 'New entries are kept on this device until you’re back online.'}</span></div>`;
    } else if (pend) {
      h += `<div class="banner">${icon('clock', 'ic-sm')}<span>${plural(pend, 'entry', 'entries')} waiting to sync</span><button type="button" data-action="outbox-retry">Sync now</button></div>`;
    }
    if (failed) h += `<div class="banner banner--err">${icon('alert', 'ic-sm')}<span>${plural(failed, 'entry', 'entries')} couldn’t be saved</span><button type="button" data-action="outbox-review">Review</button></div>`;
    if (S.loadError && !S.data) h += `<div class="banner banner--err">${icon('alert', 'ic-sm')}<span>${esc(S.loadError)}</span><button type="button" data-action="sync">Retry</button></div>`;
    return h ? `<div class="banners">${h}</div>` : '';
  }
  const page = (name, html) => `<div class="page page-${name}">${html}</div>`;
  const secHead = (title, right = '', sub = '') => `<div class="sec-head"><div><h2>${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`;
  const navLink = (view, label) => `<button class="link" type="button" data-nav="${view}">${esc(label)}${icon('chevron', 'ic-xs')}</button>`;
  const figure = (key, value, { sign = '', cls = '' } = {}) => `<div class="figure ${cls}">${sign ? `<span class="sign">${sign}</span>` : ''}<span class="cur">Rp</span>${countEl(key, value)}</div>`;
  const facts = (list) => `<dl class="facts">${list.map(([k, v, cls = '']) => `<div><dt>${esc(k)}</dt><dd class="${cls}">${v}</dd></div>`).join('')}</dl>`;
  const signed = (v) => `${v > 0 ? '+' : ''}${rpShort(v)}`;

  /* ----- balances can be hidden with the eye button. Everything that comes from an account balance goes
     through these helpers. The mask is always the same width, so it says nothing about size or sign. */
  const hidden = () => !!prefs.hideBal;
  const MASK = 'Rp <bdi class="mask" role="img" aria-label="hidden"></bdi>';
  const bal = (v, fmt = rpShort) => `<bdi class="bal">${hidden() ? MASK : fmt(v)}</bdi>`;
  const balFull = (v) => bal(v, rp);
  const balFigure = (key, v, opts) => (hidden() ? `<div class="figure bal"><span class="cur">Rp</span><bdi class="mask mask--l" role="img" aria-label="hidden"></bdi></div>` : figure(key, v, Object.assign({}, opts, { cls: `bal ${(opts && opts.cls) || ''}` })));
  const eyeBtn = () => `<button class="tip-btn eye-btn" type="button" data-action="bal" aria-pressed="${hidden()}" aria-label="Hide balances" data-tip="${hidden() ? 'Show balances' : 'Hide balances'}">${icon(hidden() ? 'eyeOff' : 'eye', 'ic-sm')}</button>`;
  let balTimer = null;
  function toggleBalances() {
    const root = document.documentElement;
    prefs.hideBal = !hidden(); savePrefs();
    root.classList.add('bal-swap'); render({ still: true });
    clearTimeout(balTimer); balTimer = setTimeout(() => root.classList.remove('bal-swap'), 420);
  }
  function emptyState(title, text, action, ic = 'receipt') {
    return `<div class="empty"><span class="empty-ic">${icon(ic)}</span><h3>${esc(title)}</h3><p>${esc(text)}</p>${action || ''}</div>`;
  }
  const addBtn = (label = 'Add transaction') => `<button class="btn btn-primary btn-sm" type="button" data-action="add">${icon('plus', 'ic-sm')}${esc(label)}</button>`;
  function skeleton(title, name) {
    const row = '<div class="sk-row"><i class="sk sk-tile"></i><span><i class="sk" style="width:58%"></i><i class="sk" style="width:34%"></i></span><i class="sk" style="width:64px"></i></div>';
    const body = name === 'home' ? `<div class="sk sk-hero"></div><div><i class="sk" style="width:40%;height:16px"></i><i class="sk" style="height:12px;margin-top:20px"></i>${row}${row}</div><div class="sk sk-card"></div>` : `<div class="sk sk-card"></div><div>${row.repeat(6)}</div>`;
    return `${topbar(title, { settings: name === 'home' })}${banners()}<div class="page page-${name}" aria-busy="true"><span class="sr" role="status">Loading your spreadsheet</span>${body}</div>`;
  }

  /* ----- category icons: matched on words, so new categories in the sheet still get a fitting one */
  const CAT_ICONS = [
    [/makan|minum|kopi|resto|groceri|food|belanja harian/, 'food'], [/transport|bbm|bensin|parkir|\btol\b|ojek|travel/, 'train'],
    [/tagihan|utilit|listrik|internet|pulsa|\bair\b|bill/, 'bolt'], [/cicilan|kpr|kredit|pinjam|hutang|utang|loan/, 'bank'],
    [/anak|pendidik|sekolah|kuliah|kursus|educat/, 'edu'], [/sehat|obat|dokter|medis|health/, 'heart'],
    [/rumah|belanja|shopping|pakaian|perabot/, 'bag'], [/hibur|langgan|liburan|hobi|entertain/, 'play'],
    [/asuransi|proteksi|insur/, 'shield'], [/sumbang|donasi|zakat|sedekah|infak|hadiah|gift/, 'gift'],
    [/gaji|salary|upah|honor/, 'briefcase'], [/tunjang|bonus|thr|insentif/, 'star'], [/invest|bunga|dividen|kupon|bagi hasil/, 'insights'],
    [/pajak|tax/, 'receipt'], [/transfer/, 'transfer'], [/lain/, 'more'],
  ];
  function catIcon(cat, type) {
    const c = String(cat || '').toLowerCase(), hit = CAT_ICONS.find(([re]) => re.test(c));
    if (type === T_IN && (!hit || hit[1] === 'more')) return 'arrowIn';
    return hit ? hit[1] : 'tag';
  }
  const tile = (name, cls = '') => `<span class="tile ${cls}">${icon(name)}</span>`;

  /* ----- transaction rows */
  const txTitle = (t) => t.n || (t.t === T_TR ? 'Transfer' : t.c || 'Untitled');
  function txMeta(t) {
    if (t.failed) return `${icon('alert', 'ic-xs')}<span>Not saved. Tap to fix</span>`;
    if (t.pending) return `${icon('clock', 'ic-xs')}<span>Waiting to sync</span>`;
    return `<span>${t.t === T_TR ? `${esc(t.a)} to ${esc(t.to)}` : esc(t.a)}</span>`;
  }
  function txAmt(t) {
    if (t.t === T_IN) return { cls: 'is-in', txt: rp(t.m, true) };
    if (t.t === T_TR) return { cls: 'is-tr', txt: rp(t.m) };
    return { cls: '', txt: rp(-t.m) };
  }
  const txTile = (t) => tile(t.t === T_TR ? 'transfer' : catIcon(t.c, t.t), t.t === T_TR ? 'tile--tr' : t.t === T_IN ? 'tile--in' : '');
  function txRow(t) {
    const a = txAmt(t);
    return `<button class="row ${t.pending ? 'is-pending' : ''} ${t.failed ? 'is-failed' : ''}" type="button" data-action="tx-open" data-id="${esc(t.id)}">
      ${txTile(t)}<span class="row-main"><b>${esc(txTitle(t))}${t.r ? icon('clip', 'ic-xs tx-clip') : ''}</b><small>${txMeta(t)}</small></span>
      <span class="row-end ${a.cls}"><b>${a.txt}</b></span></button>`;
  }

  /* ================================================================ HOME */
  // Order agreed with the user: asset value → cash flow → budget watch → projection (summary)
  VIEWS.home = () => {
    if (!S.data) return skeleton(greeting(), 'home');
    return `${topbar(greeting(), { settings: true })}${banners()}${page('home', `${assetsHero()}${mixSection()}${cashCard()}${budgetWatch()}${projectionTeaser()}${recentSection()}`)}`;
  };

  /* ----- analytics (computed on the phone from the bootstrap data; cached until the data changes) */
  function analytics() {
    if (AMEMO) return AMEMO;
    const A = window.PFAnalytics;
    if (!A || !S.data) return null;
    const t = today();
    try {
      const data = { accounts: S.data.accounts, budgets: S.data.budgets, transactions: S.data.transactions };
      const R = A.recurring(data.transactions, t);
      const P = A.project(data, t, { recurring: R });
      const cyc = cycleRangeOf(t);
      AMEMO = { A, R, P, cyc, B: A.budgetOutlook(data, t, cyc, P), BP: A.budgetProposal(data, t, cycleRangeOf, R), today: t };
    } catch (e) {
      console.error('analytics', e);
      AMEMO = { error: e };
    }
    return AMEMO;
  }
  const historyDays = () => (S.data.transactions.length ? daysBetween(S.data.transactions.reduce((m, t) => (t.d < m ? t.d : m), today()), today()) : 0);

  /* ----- liquid assets first; non-liquid and total are supporting figures.
     The curve is the real daily balance of the last 30 days. */
  function assetsHero() {
    const A = window.PFAnalytics;
    if (!A) return '';
    const as = A.assets(S.data.accounts, 'account'), X = analytics();
    const past = X && !X.error && historyDays() >= 7 ? X.P.past : null;
    let trend = '';
    if (past) {
      const d = past[past.length - 1].v - past[0].v, last = past.length - 1;
      trend = `<p class="hero-delta">${hidden() ? 'Balances are hidden' : Math.abs(d) < 1 ? 'No change in the last 30 days' : `${icon(d > 0 ? 'arrowUpRight' : 'arrowDownRight', 'ic-xs')}<b class="bal">${d > 0 ? '+' : ''}${rpShort(d)}</b> in the last 30 days`}</p>
        ${spark('hero', [{ pts: past.map((p, i) => ({ i, v: p.v, d: p.d })), area: true }], { h: 72, mark: [{ i: last, v: past[last].v }], label: hidden() ? 'Liquid assets over the last 30 days, amounts hidden' : `Liquid assets over the last 30 days, from ${rpShort(past[0].v)} to ${rpShort(past[last].v)}` })}`;
    }
    return `<section class="hero" aria-label="Liquid assets">
      <div class="hero-top"><div class="hero-label"><h2>Liquid assets</h2>${eyeBtn()}</div><button class="hero-link" type="button" data-nav="accounts">${plural(S.data.accounts.length, 'account', 'accounts')}${icon('chevron', 'ic-xs')}</button></div>
      <div class="hero-value bal">${hidden() ? '' : as.liquid < 0 ? '−' : ''}<span class="cur">Rp</span>${hidden() ? '<bdi class="mask mask--l" role="img" aria-label="hidden"></bdi>' : countEl('liquid', as.liquid)}</div>
      ${trend}
      <dl class="hero-facts"><div><dt>Non-liquid</dt><dd>${bal(as.nonLiquid)}</dd></div><div><dt>Total assets</dt><dd>${bal(as.total)}</dd></div><div><dt>Owed</dt><dd>${bal(as.liab)}</dd></div></dl>
    </section>`;
  }

  /* ----- one bar for where the money sits; the full breakdown lives in Accounts */
  function mixSection() {
    const A = window.PFAnalytics;
    if (!A) return '';
    const as = A.assets(S.data.accounts, 'account', { liquidOnly: true });
    if (!as.rows.length) return '';
    const top = as.rows.slice(0, 3), rest = as.rows.slice(3), restV = sum(rest, (r) => r.value);
    const segs = top.map((r, i) => `<i class="m${i + 1}" style="flex-grow:${r.share.toFixed(4)}"></i>`).join('') + (restV ? `<i class="m0" style="flex-grow:${(1 - top[top.length - 1].cum).toFixed(4)}"></i>` : '');
    const rows = top.map((r, i) => `<button class="mix-row" type="button" data-action="acc-open" data-name="${esc(r.key)}"><i class="m${i + 1}"></i><span>${esc(r.key)}</span><b>${bal(r.value)}</b><small>${pct(r.share, r.share < 0.1 ? 1 : 0)}</small></button>`).join('');
    const other = restV ? `<button class="mix-row mix-row--rest" type="button" data-nav="accounts"><i class="m0"></i><span>${plural(rest.length, 'other account', 'other accounts')}</span><b>${bal(restV)}</b><small>${pct(restV / as.liquid, 0)}</small></button>` : '';
    return `<section class="sec sec-mix">${secHead('Where it sits', navLink('accounts', 'All accounts'))}
      <div class="mix" aria-hidden="true" data-draw="mix">${segs}</div><div class="mix-rows">${rows}${other}</div></section>`;
  }

  /* ----- this pay cycle: what is still free to spend */
  function cashNow() {
    const r = cycleRangeOf(today()), P = Object.assign({ mode: 'month', sub: fmtRange(r.from, r.to) }, r), meta = periodMeta(r);
    const s = summarize(allTx(), r.from, r.to), X = analytics();
    const budget = sum(S.data.budgets, (b) => b.amount || 0);
    const due = X && !X.error ? sum(X.B, (b) => b.due) : 0;
    const left = budget - s.exp, days = Math.max(1, meta.total - meta.elapsed + 1);
    // where the whole cycle is heading: every budgeted category at its pace, plus what was spent outside the budgets
    const inB = X && !X.error ? sum(X.B, (b) => b.spent) : 0;
    const proj = X && !X.error && X.B.length ? sum(X.B, (b) => b.projected) + Math.max(0, s.exp - inB) : 0;
    const used = budget ? s.exp / budget : 0, gone = meta.elapsed / meta.total;
    return { r, P, meta, s, budget, due, left, days, proj, used, gone, free: left - due, risk: budget > 0 && (used > 1 || (proj ? proj > budget * 1.005 : used > gone)) };
  }
  function paceBar(key, used, gone, { proj = 0, over = false, risk = false } = {}) {
    return `<div class="pace" aria-hidden="true"><div class="pace-track">${proj > used ? `<i class="fill fill--proj ${over ? 'is-over' : ''}" style="width:${Math.min(100, proj * 100).toFixed(2)}%"></i>` : ''}${barEl(key, used, risk ? 'is-over' : '')}</div><i class="pace-now" style="left:${(gone * 100).toFixed(2)}%"></i></div>`;
  }
  function cashCard() {
    const C = cashNow(), { s, meta } = C;
    const io = facts([['In', signed(s.inc), s.inc ? 'is-in' : ''], ['Out', rpShort(-s.exp)], ['Net', signed(s.net)]]);
    const head = (label, info) => `<div class="card-head"><h2>${label}${info ? `<button class="tip-btn" type="button" data-action="left-how" aria-label="How this is worked out" data-tip="How this is worked out">${icon('info', 'ic-sm')}</button>` : ''}</h2><span class="muted">Day ${meta.elapsed} of ${meta.total}</span></div>`;
    const foot = `<button class="card-foot" type="button" data-nav="flow"><span>See the full cash flow</span>${icon('chevron', 'ic-sm')}</button>`;
    if (!C.budget) {
      return `<section class="card card-cash" aria-label="Cash flow this cycle">${head('Net this cycle', false)}${figure('net', s.net, { sign: s.net < 0 ? '−' : s.net > 0 ? '+' : '' })}
        <p class="lead">${esc(C.P.sub)}. Set limits in Budget to see what is left to spend.</p>${io}${foot}</section>`;
    }
    const over = C.left < 0;
    const lead = over ? `<span class="is-warn">You have spent ${rpShort(-C.left)} more than this cycle’s budget.</span>`
      : C.free < 0 ? `<span class="is-warn">Bills of ${rpShort(C.due)} are still due, ${rpShort(-C.free)} more than what is left.</span>`
      : `About <b>${rpShort(C.free / C.days)} a day</b> until ${esc(fmtD(C.r.to))}${C.due ? `, after ${rpShort(C.due)} of scheduled bills` : ''}`;
    return `<section class="card card-cash" aria-label="Cash flow this cycle">${head(over ? 'Over budget' : 'Left to spend', true)}
      <div class="fig-row">${figure('left', C.left, { cls: over ? 'is-warn' : '' })}<span>of ${NF.format(C.budget)}</span></div><p class="lead">${lead}</p>
      ${paceBar('pace', C.used, C.gone, { risk: C.risk })}
      <p class="pace-cap"><b class="${C.risk ? 'is-warn' : 'is-in'}">${icon(C.risk ? 'alert' : 'check', 'ic-xs')}${over ? 'Over budget' : C.risk ? 'Heading over' : 'On track'}</b><span>${pct(C.used)} used, ${pct(C.gone)} of cycle gone</span></p>
      ${io}${foot}</section>`;
  }
  function openLeftHow() {
    const C = cashNow(), line = (k, v, b) => `<div class="calc ${b ? 'calc--sum' : ''}"><span>${k}</span><b>${v}</b></div>`;
    openSheet(`<h2 class="sheet-title">How “Left to spend” works</h2>
      ${line('Budget this cycle, from sheet Anggaran', rp(C.budget))}${line(`Spent since ${esc(fmtD(C.r.from))}`, rp(-C.s.exp))}${line('Left to spend', rp(C.left), true)}
      ${line(`Recurring bills still due by ${esc(fmtD(C.r.to))}`, rp(-C.due))}${line(`Free for ${plural(C.days, 'day', 'days')}, today included`, rp(C.free), true)}
      <p class="method">The line on the bar marks today. The label under the bar compares the budget with where this cycle is heading at your usual pace. Recurring bills are recognised from your history, at their usual amount.</p>
      <div class="sheet-actions sheet-actions--one"><button class="btn btn-primary" type="button" data-action="sheet-close">Got it</button></div>`);
  }

  /* ----- budget watch: only what needs a decision */
  const isRisk = (b) => b.status === 'over' || b.status === 'will-exceed';
  function budgetWatch() {
    const X = analytics();
    if (!X || X.error || !X.B.length) return '';
    const risk = X.B.filter(isRisk), head = secHead('Budget watch', navLink('budget', 'Open Budget'));
    if (!risk.length) return `<section class="sec sec-watch">${head}<p class="ok-line">${icon('check', 'ic-sm')}<span>All ${plural(X.B.length, 'budget is', 'budgets are')} on track for this cycle.</span></p></section>`;
    return `<section class="sec sec-watch">${head}<div class="rows">${risk.slice(0, 3).map((b) => `<button class="row" type="button" data-action="bd-goto" data-cat="${esc(b.category)}">${tile(catIcon(b.category), 'tile--warn')}
        <span class="row-main"><b>${esc(b.category)}</b><small>${b.status === 'over' ? `${rpShort(b.spent)} spent of ${axisShort(b.budget)}` : `Heading to ${rpShort(b.projected)} of ${axisShort(b.budget)}`}</small></span>
        <span class="row-end is-warn"><b>+${rpShort((b.status === 'over' ? b.spent : b.projected) - b.budget)}</b><small>${b.status === 'over' ? 'over now' : `by ${esc(fmtD(X.cyc.to))}`}</small></span></button>`).join('')}</div>
      ${risk.length > 3 ? `<button class="more-btn" type="button" data-nav="budget">See ${risk.length - 3} more</button>` : ''}</section>`;
  }

  /* ----- next 30 days, in one line and one curve */
  function lowText(P) {
    if (!P.lowest) return '';
    if (P.lowest.v < 0) return `<p class="note is-warn">${icon('alert', 'ic-sm')}<span>Your liquid balance may drop below zero around <b>${esc(fmtD(P.lowest.d))}</b>, to about <b>${bal(P.lowest.v)}</b>.</span></p>`;
    const nx = P.events.find((e) => e.d > P.lowest.d && e.amount > 0);
    return `<p class="note">${icon('calendar', 'ic-sm')}<span>Lowest around <b>${esc(fmtD(P.lowest.d))}</b> at <b>${bal(P.lowest.v)}</b>${nx ? `, just before ${esc(nx.label)} on ${esc(fmtD(nx.d))}` : ''}</span></p>`;
  }
  function projectionTeaser() {
    const X = analytics();
    if (!X || X.error || historyDays() < 21) return '';
    const P = X.P, L = P.lowest && P.days.findIndex((d) => d.d === P.lowest.d), n = P.days.length - 1;
    const mark = [{ i: n, v: P.days[n].mid, cls: 'sp-dot--end' }];
    if (L > 0 && L < n) mark.push({ i: L, v: P.days[L].mid, cls: P.lowest.v < 0 ? 'sp-dot--warn' : 'sp-dot--low' });
    return `<section class="sec sec-next">${secHead('Next 30 days', navLink('projection', 'Open Projection'))}
      <p class="next-fig"><b>${bal(P.endMid)}</b><span>expected on ${esc(fmtD(P.end))}</span></p>
      ${spark('next', [{ pts: P.days.map((d, i) => ({ i, v: d.mid, d: d.d })), cls: 'sp-line--dash', area: true }], { h: 88, mark, label: hidden() ? 'Projected liquid balance for the next 30 days, amounts hidden' : `Projected liquid balance, from ${rpShort(P.start)} today to ${rpShort(P.endMid)} on ${fmtD(P.end)}` })}
      <div class="spark-axis" aria-hidden="true"><span>Today</span><span>${esc(fmtD(P.end))}</span></div>${lowText(P)}</section>`;
  }
  function recentSection() {
    const list = allTx().slice(0, 6);
    if (!list.length) return `<section class="sec sec-recent">${emptyState('No transactions yet', 'Record your first income or expense and it appears here and in your sheet.', addBtn())}</section>`;
    return `<section class="sec sec-recent only-wide">${secHead('Latest', navLink('history', 'Open History'))}<div class="rows">${list.map(txRow).join('')}</div></section>`;
  }

  /* =========================================================== CASH FLOW */
  VIEWS.flow = () => {
    if (!S.data) return skeleton('Cash flow', 'flow');
    const P = periodRange(), s = summarize(allTx(), P.from, P.to), meta = periodMeta(P);
    const chip = s.inc > 0 ? (s.net >= 0 ? `${pct(s.net / s.inc)} of income kept` : `${pct(s.exp / s.inc)} of income spent`) : '';
    return `${topbar('Cash flow', { back: 'home' })}${banners()}${page('flow', `
      <div class="period">${seg('period', 'period', [['today', 'Today'], ['week', 'Week'], ['month', 'Cycle'], ['custom', 'Custom']], P.mode, 'Period')}
        <p class="period-sub">${esc(P.sub)}${meta.open && meta.total > 1 ? `, day ${meta.elapsed} of ${meta.total}` : ''}</p></div>
      <section class="sec sec-net" aria-label="Net cash flow"><p class="over">Net cash flow</p>${figure('flow-net', s.net, { sign: s.net < 0 ? '−' : s.net > 0 ? '+' : '', })}
        ${chip ? `<p class="lead">${chip}</p>` : ''}
        <div class="io"><div><span>${typeDot(T_IN)}Income</span><b>${rp(s.inc)}</b><div class="io-bar">${barEl('io-in', s.inc / Math.max(s.inc, s.exp, 1), 'is-in')}</div></div><div><span>${typeDot(T_OUT)}Expense</span><b>${rp(s.exp)}</b><div class="io-bar">${barEl('io-out', s.exp / Math.max(s.inc, s.exp, 1))}</div></div></div></section>
      ${trendCard(P)}${categorySection(P, s)}${statsSection(P)}`)}`;
  };
  AFTER.flow = (still) => { drawTrend(still); };

  function statsSection(P) {
    const I = insightsFor(P);
    const delta = (cur, prev) => {
      if (!prev) return cur ? 'New' : 'None';
      const d = (cur - prev) / prev;
      if (Math.abs(d) < 0.005) return 'No change';
      return `<span class="${d > 0 ? '' : 'is-in'}">${icon(d > 0 ? 'up' : 'down', 'ic-xs')}${d > 0 ? '+' : '−'}${pct(Math.abs(d))}</span>`;
    };
    const st = (k, v, sub) => `<div class="stat"><dt>${k}</dt><dd>${v}<small>${sub}</small></dd></div>`;
    return `<section class="sec sec-stats">${secHead('At a glance')}<dl class="stats">
      ${st('Biggest category', I.top ? esc(I.top.cat) : 'None yet', I.top ? `${rpShort(I.top.v)}, ${pct(I.top.share)} of spending` : 'No expenses in this period')}
      ${st('Daily average', rpShort(I.avgDaily), `Over ${plural(I.effDays, 'day', 'days')}`)}
      ${st(`Spending vs ${P.prevName}`, delta(I.cur.exp, I.prev.exp), `${rpShort(I.cur.exp)} vs ${rpShort(I.prev.exp)}${I.like ? ' at the same point' : ''}`)}
      ${st('Savings rate', I.savings !== null ? pct(I.savings, 1) : 'Not available', I.savings !== null ? `${rpShort(I.cur.net)} kept from ${rpShort(I.cur.inc)}` : 'No income in this period')}
    </dl></section>`;
  }
  function dailySeries(P) {
    let from = P.from;
    const to = P.to;
    if (P.mode === 'today') from = addDays(to, -6);
    const len = daysBetween(from, to) + 1;
    if (len > 62) return null;
    const days = Array.from({ length: len }, (_, i) => addDays(from, i));
    const s = summarize(allTx(), from, to);
    const t = today();
    const counted = days.filter((d) => d <= t).length || len;
    return { days, vals: days.map((d) => s.byDay.get(d) || 0), avg: s.exp / counted, total: s.exp, from, to };
  }
  function monthlySeries(n = 6) {
    const ranges = [];
    let r = cycleRangeOf(today());
    for (let i = 0; i < n; i++) { ranges.unshift(r); r = cycleRangeOf(addDays(r.from, -1)); }
    const list = allTx();
    let out = ranges.map((rg) => { const s = summarize(list, rg.from, rg.to); return { label: cycleName(rg), range: rg, inc: s.inc, exp: s.exp }; });
    while (out.length > 2 && !out[0].inc && !out[0].exp) out = out.slice(1);
    return out;
  }
  function trendCard(P) {
    const daily = S.trend === 'daily' && P.to && dailySeries(P);
    const title = daily ? 'Spending by day' : 'Income and expense by cycle';
    const sub = daily ? (P.mode === 'today' ? 'Last 7 days' : esc(P.sub)) : `Last ${monthlySeries().length} cycles, starting on day ${prefs.cycleStart}`;
    return `<section class="card card-trend" aria-label="${title}">
      <div class="card-head"><div><h2>${title}</h2><p>${sub}</p></div>${seg('trend', 'trend', [['daily', 'Days'], ['monthly', 'Cycles']], S.trend, 'Chart view', 'seg--sm')}</div>
      <div class="legend" id="trend-legend"></div>
      <div class="chart-box" id="trend-box"><canvas id="trend-canvas" role="img" aria-label="${title} chart"></canvas></div>
      <details class="fold"><summary>Show as table</summary><div id="trend-table"></div></details></section>`;
  }
  function chartBase(still) {
    return {
      responsive: true, maintainAspectRatio: false, animation: still || reduced() ? false : { duration: 480, easing: 'easeOutQuart' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          padding: 12, boxPadding: 4, caretSize: 5, titleColor: COLORS.tipInk, bodyColor: COLORS.tipInk, footerColor: COLORS.tipInk,
          titleFont: { weight: '700' }, bodyFont: { weight: '500' }, cornerRadius: 12, backgroundColor: COLORS.tip, displayColors: false,
        },
      },
      scales: {
        x: { grid: { display: false }, border: { display: true, color: COLORS.base, width: 1 }, ticks: { color: COLORS.axis, maxRotation: 0, autoSkip: true, maxTicksLimit: 8, font: { size: 12, weight: '500' } } },
        y: { beginAtZero: true, grid: { color: COLORS.grid }, border: { display: false }, ticks: { color: COLORS.axis, maxTicksLimit: 4, font: { size: 12 }, callback: (v) => axisShort(v) } },
      },
    };
  }
  function drawTrend(still) {
    const box = $('#trend-box'), legend = $('#trend-legend'), table = $('#trend-table');
    if (!box) return;
    if (!window.Chart) { box.innerHTML = '<div class="chart-empty">Chart library didn’t load. Reopen the app while online once.</div>'; return; }
    const P = periodRange();
    const ds = S.trend === 'daily' ? dailySeries(P) : null;
    const base = chartBase(still), bar = { borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: 'bottom' };
    let cfg;
    if (ds) {
      if (!ds.total) { box.innerHTML = `<div class="chart-empty">No spending recorded ${P.mode === 'today' ? 'in the last 7 days' : 'in this period'} yet.</div>`; legend.innerHTML = ''; table.innerHTML = ''; return; }
      legend.innerHTML = `<span class="lg">${typeDot(T_OUT)}Spent per day</span><span class="lg lg--dash"><i></i>Daily average ${rpShort(ds.avg)}</span>`;
      table.innerHTML = `<table class="dtable"><thead><tr><th>Date</th><th>Spent</th></tr></thead><tbody>${ds.days.map((d, i) => (ds.vals[i] ? `<tr><td>${fmtD(d, { dow: true })}</td><td>${rp(ds.vals[i])}</td></tr>` : '')).join('')}</tbody></table>`;
      base.plugins.tooltip.callbacks = {
        title: (items) => fmtD(ds.days[items[0].dataIndex], { dow: true, year: true }),
        label: (c) => (c.dataset.type === 'line' ? ` Daily average ${rp(c.raw)}` : ` Spent ${rp(c.raw)}`),
      };
      cfg = { type: 'bar', options: base, data: { labels: ds.days.map((d) => String(dateOf(d).getDate())), datasets: [
        Object.assign({ label: 'Spent', data: ds.vals, backgroundColor: COLORS.expense, hoverBackgroundColor: COLORS.expenseHi, maxBarThickness: 16, categoryPercentage: 0.82, barPercentage: 0.86 }, bar),
        { type: 'line', label: 'Daily average', data: ds.days.map(() => ds.avg), borderColor: COLORS.avg, borderDash: [5, 4], borderWidth: 2, pointRadius: 0, pointHoverRadius: 0, pointHitRadius: 0 },
      ] } };
    } else {
      const ms = monthlySeries(6);
      if (!ms.some((m) => m.inc || m.exp)) { box.innerHTML = '<div class="chart-empty">No income or expenses recorded in the last 6 cycles.</div>'; legend.innerHTML = ''; table.innerHTML = ''; return; }
      legend.innerHTML = `<span class="lg">${typeDot(T_IN)}Income</span><span class="lg">${typeDot(T_OUT)}Expense</span>`;
      table.innerHTML = `<table class="dtable"><thead><tr><th>Cycle</th><th>Income</th><th>Expense</th><th>Net</th></tr></thead><tbody>${ms.map((m) => `<tr><td>${esc(fmtRange(m.range.from, m.range.to))}</td><td>${rp(m.inc)}</td><td>${rp(m.exp)}</td><td>${rp(m.inc - m.exp)}</td></tr>`).join('')}</tbody></table>`;
      base.plugins.tooltip.callbacks = {
        title: (items) => fmtRange(ms[items[0].dataIndex].range.from, ms[items[0].dataIndex].range.to),
        label: (c) => ` ${c.dataset.label} ${rp(c.raw)}`,
        footer: (items) => `Net ${rp(ms[items[0].dataIndex].inc - ms[items[0].dataIndex].exp)}`,
      };
      cfg = { type: 'bar', options: base, data: { labels: ms.map((m) => m.label), datasets: [
        Object.assign({ label: 'Income', data: ms.map((m) => m.inc), backgroundColor: COLORS.income, maxBarThickness: 22, categoryPercentage: 0.7, barPercentage: 0.86 }, bar),
        Object.assign({ label: 'Expense', data: ms.map((m) => m.exp), backgroundColor: COLORS.expense, maxBarThickness: 22, categoryPercentage: 0.7, barPercentage: 0.86 }, bar),
      ] } };
    }
    S.charts.trend = new Chart($('#trend-canvas').getContext('2d'), cfg);
  }
  function categorySection(P, s) {
    const entries = [...s.byCat.entries()].sort((a, b) => b[1] - a[1]);
    const head = secHead('Where it went', '', entries.length ? `${rpShort(s.exp)} across ${plural(entries.length, 'category', 'categories')}` : '');
    if (!entries.length) return `<section class="sec sec-cats">${head}${emptyState('No expenses in this period', 'Expenses you add are grouped by category here.', addBtn('Add expense'), 'tag')}</section>`;
    const max = entries[0][1], LIM = 6, show = S.catAll ? entries : entries.slice(0, LIM), more = entries.length - show.length;
    return `<section class="sec sec-cats">${head}<div class="rows">${show.map(([c, v]) => `<button class="row row--bar" type="button" data-action="cat-drill" data-cat="${esc(c)}">${tile(catIcon(c))}
        <span class="row-main"><b>${esc(c)}</b><span class="minibar">${barEl(`cat:${c}`, v / max)}</span><small>${pct(v / s.exp, 1)}, ${plural(s.cntCat.get(c), 'transaction', 'transactions')}</small></span><span class="row-end"><b>${rpShort(v)}</b></span></button>`).join('')}</div>
      ${more > 1 || S.catAll ? `<button class="more-btn" type="button" data-action="cat-more">${S.catAll ? 'Show fewer' : `Show ${more} more`}</button>` : ''}</section>`;
  }

  /* =========================================================== PROJECTION */
  VIEWS.projection = () => {
    if (!S.data) return skeleton('Projection', 'projection');
    return `${topbar('Projection', { sub: 'Liquid balance, next 30 days' })}${banners()}${page('projection', `${projectionCard()}${scheduleSection()}${recurringSection()}${habitsSection()}`)}`;
  };
  AFTER.projection = (still) => { drawProjection(still); };
  function projectionCard() {
    const X = analytics();
    if (!X || X.error) return `<section class="sec">${emptyState('The projection isn’t available', 'Sync again. If it stays like this, check the dates and amounts in sheet Transaksi.', '<button class="btn btn-ghost btn-sm" type="button" data-action="sync">Sync now</button>', 'insights')}</section>`;
    const P = X.P;
    if (historyDays() < 21) return `<section class="sec">${emptyState('Not enough history yet', 'The projection needs about 3 weeks of transactions to learn your spending pattern.', addBtn(), 'insights')}</section>`;
    return `<section class="card card-proj" aria-label="30-day projection">
      <div class="card-head"><div class="head-eye"><h2>Expected on ${esc(fmtD(P.end))}</h2>${eyeBtn()}</div><button class="tip-btn" type="button" data-action="proj-how" aria-label="How the projection works" data-tip="How the projection works">${icon('info', 'ic-sm')}</button></div>
      ${balFigure('proj', P.endMid, { sign: P.endMid < 0 ? '−' : '', cls: P.endMid < 0 ? 'is-warn' : '' })}<p class="lead">${hidden() ? 'Balances are hidden. Dates and scheduled items stay visible.' : `Likely between ${rpShort(P.endLow)} and ${rpShort(P.endHigh)}`}</p>
      ${facts([['Coming in', signed(P.income), P.income ? 'is-in' : ''], ['Going out', rpShort(-P.out.p50)], ['Net', signed(P.net)]])}
      <div class="legend"><span class="lg"><i class="lg-line"></i>Actual</span><span class="lg"><i class="lg-line lg-line--dash"></i>Projected</span><span class="lg"><i class="lg-band"></i>Likely range</span><span class="lg"><i class="lg-pay"></i>Income</span></div>
      <div class="chart-box chart-box--proj"><canvas id="proj-canvas" role="img" aria-label="Liquid balance, last 30 days and projected next 30 days"></canvas></div>
      ${lowText(P)}
      <details class="fold"><summary>Show as table</summary><div id="proj-table"></div></details></section>`;
  }
  function scheduleSection() {
    const X = analytics();
    if (!X || X.error) return '';
    const P = X.P, head = secHead('Scheduled', '', `Recurring items expected by ${esc(fmtD(P.end))}`);
    if (!P.events.length) return `<section class="sec sec-sched">${head}<p class="muted">Nothing recurring is due in the next 30 days.</p></section>`;
    const LIM = 6, show = S.schAll ? P.events : P.events.slice(0, LIM), more = P.events.length - show.length;
    return `<section class="sec sec-sched">${head}
      <div class="rows">${show.map((e) => { const d = dateOf(e.d); return `<div class="row row--flat"><span class="datebox"><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()]}</small></span><span class="row-main"><b>${esc(e.label)}</b><small>${esc(e.cat || TYPE_LABEL[e.type] || '')}</small></span><span class="row-end ${e.amount > 0 ? 'is-in' : ''}"><b>${signed(e.amount)}</b></span></div>`; }).join('')}</div>
      ${more > 0 || S.schAll ? `<button class="more-btn" type="button" data-action="sch-more">${S.schAll ? 'Show fewer' : `Show ${more} more`}</button>` : ''}
      <p class="method">Transfers between your own liquid accounts aren’t listed, because they don’t change the balance.</p></section>`;
  }
  function drawProjection(still) {
    const box = $('#proj-canvas');
    const X = analytics();
    if (!box || !X || X.error) return;
    const P = X.P;
    const table = $('#proj-table');
    if (table) {
      const pick = P.days.filter((d) => d.k % 5 === 0 || d.k === P.horizon || (P.lowest && d.d === P.lowest.d));
      table.innerHTML = `<table class="dtable"><thead><tr><th>Date</th><th>Expected</th><th>Likely range</th></tr></thead><tbody>${pick.map((d) => `<tr><td>${esc(fmtD(d.d, { dow: true }))}</td><td>${balFull(d.mid)}</td><td>${hidden() ? bal(0) : `${rpShort(d.low)} – ${rpShort(d.high)}`}</td></tr>`).join('')}</tbody></table>`;
    }
    if (!window.Chart) { box.parentElement.innerHTML = '<div class="chart-empty">Chart library didn’t load. Reopen the app while online once.</div>'; return; }
    const past = P.past, fut = P.days.slice(1), nP = past.length;
    const labels = past.map((p) => p.d).concat(fut.map((d) => d.d));
    const join = (arr) => past.map((_, i) => (i === nP - 1 ? past[i].v : null)).concat(arr);
    const actual = past.map((p) => p.v).concat(fut.map(() => null));
    const mid = join(fut.map((d) => d.mid)), lo = join(fut.map((d) => d.low)), hi = join(fut.map((d) => d.high));
    const incDays = new Set(P.events.filter((e) => e.amount > 0).map((e) => e.d));
    const pay = labels.map((d, i) => (i >= nP && incDays.has(d) ? mid[i] : null));
    const pastIn = new Set(S.data.transactions.filter((t) => t.t === T_IN && t.m >= 1000000 && t.d > past[0].d && t.d <= P.today).map((t) => t.d));
    labels.forEach((d, i) => { if (i < nP && pastIn.has(d)) pay[i] = actual[i]; });
    const ticks = new Set();
    for (let i = 0; i < labels.length; i += 14) if (labels.length - 1 - i >= 8) ticks.add(i);
    ticks.add(labels.length - 1);
    const short = (iso) => { const d = dateOf(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
    const todayLine = {
      id: 'todayLine',
      afterDraw(c) {
        const x = c.scales.x.getPixelForValue(nP - 1), { top, bottom } = c.chartArea, g = c.ctx;
        g.save(); g.strokeStyle = COLORS.axis; g.globalAlpha = 0.6; g.setLineDash([2, 3]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
        g.fillStyle = COLORS.axis; g.font = `600 12px ${FONT_STACK}`; g.textAlign = 'center'; g.fillText('Today', x, top - 5); g.restore();
      },
    };
    const base = chartBase(still);
    base.layout = { padding: { top: 18, right: 2 } };
    base.scales.y.beginAtZero = false;
    base.scales.y.position = 'right';
    if (hidden()) base.scales.y.ticks.callback = () => '••••';
    base.scales.x.ticks = Object.assign(base.scales.x.ticks, { autoSkip: false, maxTicksLimit: undefined, callback: (v, i) => (ticks.has(i) ? short(labels[i]) : '') });
    base.plugins.tooltip.filter = (it) => it.datasetIndex >= 2 && it.raw !== null;
    base.plugins.tooltip.callbacks = {
      title: (items) => fmtD(labels[items[0].dataIndex], { dow: true, year: true }),
      label: (c) => {
        const i = c.dataIndex;
        if (hidden() && c.datasetIndex <= 3) return c.datasetIndex === 3 && i === nP - 1 ? null : c.datasetIndex === 2 ? ' Balance hidden' : ' Expected balance hidden';
        if (c.datasetIndex === 2) return ` Balance ${rp(c.raw)}`;
        if (c.datasetIndex === 3) return i === nP - 1 ? null : ` Expected ${rp(c.raw)} (likely ${rpShort(lo[i])} – ${rpShort(hi[i])})`;
        if (c.datasetIndex === 4) { const ev = P.events.filter((e) => e.d === labels[i] && e.amount > 0).map((e) => e.label); return ev.length ? ` ${ev.join(', ')}` : ' Income'; }
        return null;
      },
    };
    const fadeInk = (ctx) => { const a = ctx.chart.chartArea; if (!a) return 'transparent'; const gr = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); gr.addColorStop(0, `rgba(${COLORS.area},.10)`); gr.addColorStop(1, `rgba(${COLORS.area},0)`); return gr; };
    S.charts.proj = new Chart(box.getContext('2d'), {
      type: 'line',
      data: { labels, datasets: [
        { data: lo, borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: false },
        { data: hi, borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: '-1', backgroundColor: COLORS.band },
        { data: actual, borderColor: COLORS.ink, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, fill: 'start', backgroundColor: fadeInk },
        { data: mid, borderColor: COLORS.expense, borderWidth: 2, borderDash: [5, 4], pointRadius: 0, pointHoverRadius: 4 },
        { data: pay, showLine: false, pointRadius: 5, pointHoverRadius: 6, pointBackgroundColor: COLORS.income, pointBorderColor: COLORS.surface, pointBorderWidth: 2 },
      ] },
      options: base,
      plugins: [todayLine],
    });
  }
  function openProjectionHow() {
    const X = analytics();
    if (!X || X.error) return;
    const P = X.P, m = P.method;
    const one = m.oneOffs.slice(0, 5).map((t) => `<li>${esc(fmtD(t.d))}: ${esc(t.n || t.c)}, ${rp(t.m)}</li>`).join('');
    openSheet(`<h2 class="sheet-title">How the projection works</h2>
      <div class="prose">
        <p><b>Starting point.</b> ${balFull(P.start)}: every account marked <i>Aset</i> in sheet Rekening, minus what you owe on accounts marked <i>Liabilitas</i> (Saldo Final). Transfers between these accounts don’t change it.</p>
        <p><b>Recurring items.</b> ${plural(m.recurring, 'pattern', 'patterns')} from the last 6 months (listed below the chart) are placed on their next dates at their usual amount, the median of the last 3 times.</p>
        <p><b>Everyday spending.</b> Each future day borrows a real day from your last ${m.histDays} days that fell on the same weekday. This runs ${NF.format(m.sims)} times. The dashed line is the middle result, and the shaded band covers 8 out of 10 runs.</p>
        <p><b>Left out on purpose.</b> Income that doesn’t repeat, like bonuses or refunds, so the estimate stays on the safe side.${m.oneOffs.length ? ` Also ${plural(m.oneOffs.length, 'one-off purchase', 'one-off purchases')} above ${rp(m.oneOffCap)}, so they aren’t repeated:</p><ul>${one}</ul><p>` : ''}</p>
        <p class="muted">This is an estimate, not a bookkeeping figure. It updates every time the app syncs.</p>
      </div>
      <div class="sheet-actions sheet-actions--one"><button class="btn btn-primary" type="button" data-action="sheet-close">Got it</button></div>`);
  }

  /* ============================================================= HISTORY */
  const HTYPES = [['all', 'All'], [T_OUT, 'Expense'], [T_IN, 'Income'], [T_TR, 'Transfer']];
  VIEWS.history = () => {
    if (!S.data) return skeleton('History', 'history');
    const H = S.hist;
    const nFilters = (H.cat ? 1 : 0) + (H.acc ? 1 : 0) + (H.from || H.to ? 1 : 0);
    const active = [];
    if (H.cat) active.push(['cat', H.cat]);
    if (H.acc) active.push(['acc', H.acc]);
    if (H.from || H.to) active.push(['dates', H.from && H.to ? fmtRange(H.from, H.to) : H.from ? `From ${fmtD(H.from, { year: true })}` : `Until ${fmtD(H.to, { year: true })}`]);
    return `${topbar('History')}${banners()}${page('history', `
      <div class="hist-tools">
        <div class="search-row"><div class="search">${icon('search', 'ic-sm')}<input id="h-q" class="input" type="search" placeholder="Search notes or amounts" value="${esc(H.q)}" autocomplete="off" enterkeyhint="search" aria-label="Search transactions"></div>
          <button class="icon-btn icon-btn--line" type="button" data-action="h-filter" aria-label="Filters${nFilters ? `, ${nFilters} on` : ''}" data-tip="Filters">${icon('filter')}${nFilters ? `<span class="badge">${nFilters}</span>` : ''}</button></div>
        ${seg('htype', 'h-type', HTYPES, H.type, 'Type')}
        ${active.length ? `<div class="active-filters">${active.map(([k, l]) => `<button class="fchip" type="button" data-action="h-clear" data-k="${k}" aria-label="Remove filter ${esc(l)}"><span>${esc(l)}</span>${icon('x', 'ic-xs')}</button>`).join('')}</div>` : ''}
        <div id="h-sum"></div>${issuesCard()}
      </div>
      <div id="h-results" class="hist-list"></div>`)}`;
  };
  AFTER.history = () => renderHistResults();

  function filteredTx() {
    const H = S.hist, q = H.q.trim().toLowerCase(), qNum = q.replace(/[^\d]/g, '');
    return allTx().filter((t) =>
      (H.type === 'all' || t.t === H.type) &&
      (!H.cat || t.c === H.cat) &&
      (!H.acc || t.a === H.acc || t.to === H.acc) &&
      (!H.from || t.d >= H.from) && (!H.to || t.d <= H.to) &&
      (!q || `${t.n} ${t.c} ${t.a} ${t.to}`.toLowerCase().includes(q) || (qNum.length >= 3 && String(Math.round(t.m)).includes(qNum))));
  }
  function renderHistResults() {
    const box = $('#h-results'), sumBox = $('#h-sum');
    if (!box) return;
    const H = S.hist, list = filteredTx();
    const anyFilter = H.q || H.type !== 'all' || H.cat || H.acc || H.from || H.to;
    if (!list.length) {
      sumBox.innerHTML = '';
      box.innerHTML = anyFilter
        ? emptyState('No matching transactions', 'Try another keyword or clear the filters.', '<button class="btn btn-ghost btn-sm" type="button" data-action="h-reset">Clear search and filters</button>', 'search')
        : emptyState('No transactions yet', 'Everything you record appears here, newest first.', addBtn());
      return;
    }
    const inc = sum(list.filter((t) => t.t === T_IN), (t) => t.m), exp = sum(list.filter((t) => t.t === T_OUT), (t) => t.m);
    const shown = list.slice(0, H.limit);
    const groups = [];
    for (const t of shown) {
      const g = groups[groups.length - 1];
      if (g && g.d === t.d) g.items.push(t); else groups.push({ d: t.d, items: [t] });
    }
    sumBox.innerHTML = `${facts([['In', signed(inc), inc ? 'is-in' : ''], ['Out', rpShort(-exp)], ['Entries', NF.format(list.length)]])}<p class="hist-span">${esc(fmtRange(list[list.length - 1].d, list[0].d))}</p>`;
    box.innerHTML = `${groups.map((g) => {
      const net = sum(g.items, (t) => (t.t === T_IN ? t.m : t.t === T_OUT ? -t.m : 0));
      return `<section class="day"><h2 class="day-head"><span>${esc(dayLabel(g.d))}</span><span>${net ? rp(net, true) : ''}</span></h2><div class="rows">${g.items.map(txRow).join('')}</div></section>`;
    }).join('')}
      ${list.length > shown.length ? `<button class="btn btn-ghost btn-block mt" type="button" data-action="h-more">Show more (${NF.format(list.length - shown.length)} left)</button>` : ''}`;
  }
  function openHistFilter() {
    const H = S.hist, cats = S.data.categories.all, accs = S.data.accounts.map((a) => a.name);
    openSheet(`<h2 class="sheet-title">Filter transactions</h2>
      <label class="field"><span>Category</span><select class="input" id="hf-cat"><option value="">All categories</option>${cats.map((c) => `<option value="${esc(c)}" ${H.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label class="field"><span>Account</span><select class="input" id="hf-acc"><option value="">All accounts</option>${accs.map((a) => `<option value="${esc(a)}" ${H.acc === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
      <div class="field-row"><label class="field"><span>From</span><input class="input" type="date" id="hf-from" value="${esc(H.from)}"></label><label class="field"><span>To</span><input class="input" type="date" id="hf-to" value="${esc(H.to)}"></label></div>
      <div class="chips mt">${[['month', 'This cycle'], ['last', 'Last cycle'], ['7', 'Last 7 days'], ['all', 'All dates']].map(([v, l]) => `<button class="chip" type="button" data-action="hf-quick" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="f-err" id="hf-err" role="alert"></p>
      <div class="sheet-actions"><button class="btn btn-ghost" type="button" data-action="hf-reset">Reset</button><button class="btn btn-primary" type="button" data-action="hf-apply">Show results</button></div>`);
  }

  /* ============================================================== BUDGET */
  // This cycle's position first, categories that need a decision on top. The limit editor opens inside a row;
  // edits stay a plan on this device until they are saved to sheet Anggaran.
  VIEWS.budget = () => {
    if (!S.data) return skeleton('Budget', 'budget');
    const C = cashNow();
    const body = S.data.budgets.length ? `${budgetSummary(C)}<div class="bud-lists">${budgetGroups()}</div>${planSection()}${saveBar()}`
      : emptyState('No budgets in your sheet yet', 'Add categories and monthly amounts to sheet Anggaran, then sync. Limits can be adjusted here afterwards.', '<button class="btn btn-ghost btn-sm" type="button" data-action="sync">Sync now</button>', 'budget');
    return `${topbar('Budget', { sub: `${fmtRange(C.r.from, C.r.to)}, day ${C.meta.elapsed} of ${C.meta.total}` })}${banners()}${page('budget', body)}`;
  };
  function bdraft() {
    if (!S.bdraft) S.bdraft = Object.fromEntries(S.data.budgets.map((b) => [b.category, Math.round(b.amount || 0)]));
    return S.bdraft;
  }
  const bdChanges = () => { const D = bdraft(); return S.data.budgets.filter((b) => D[b.category] !== Math.round(b.amount || 0)); };
  function budgetRows() {
    const X = analytics(), r = cycleRangeOf(today()), s = summarize(allTx(), r.from, r.to);
    const out = new Map((X && !X.error ? X.B : []).map((b) => [b.category, b]));
    const rank = { over: 0, 'will-exceed': 1, close: 2, ok: 3, none: 4 };
    return S.data.budgets.map((b) => {
      const o = out.get(b.category), budget = Math.round(b.amount || 0);
      return { category: b.category, budget, spent: o ? o.spent : s.byCat.get(b.category) || 0, projected: o ? o.projected : 0, ratio: o ? o.ratio : 0, fixedShare: o ? o.fixedShare : 0, status: o ? o.status : budget > 0 ? 'ok' : 'none' };
    }).sort((a, b) => rank[a.status] - rank[b.status] || b.ratio - a.ratio || b.spent - a.spent);
  }
  function budgetSummary(C) {
    const { proj, risk } = C;
    return `<section class="card card-bud" aria-label="Budget this cycle"><div class="card-head"><h2>Used this cycle</h2><b class="bud-pct ${risk ? 'is-warn' : ''}">${C.budget ? pct(C.used) : 'No limits'}</b></div>
      ${figure('bud-used', C.s.exp)}<p class="lead">of ${rp(C.budget)}</p>
      ${paceBar('bud', C.used, C.gone, { proj: C.budget ? proj / C.budget : 0, over: proj > C.budget, risk })}
      ${proj ? `<p class="lead lead--tight">At this pace the cycle ends near <b class="${proj > C.budget ? 'is-warn' : ''}">${rpShort(proj)}</b>. The line marks today.</p>` : ''}</section>`;
  }
  function budgetGroups() {
    const rows = budgetRows(), risk = rows.filter(isRisk), rest = rows.filter((b) => !isRisk(b)), LIM = 5;
    const show = S.budAll || rest.length <= LIM + 1 || rest.slice(LIM).some((b) => b.category === S.bopen) ? rest : rest.slice(0, LIM), more = rest.length - show.length;
    return `${risk.length ? `<section class="sec sec-risk">${secHead('Needs attention', `<span class="count is-warn">${plural(risk.length, 'category', 'categories')}</span>`)}<div class="rows">${risk.map(budgetRow).join('')}</div></section>` : `<p class="ok-line">${icon('check', 'ic-sm')}<span>Every limit is on track at the current pace.</span></p>`}
      ${rest.length ? `<section class="sec sec-ok">${secHead(risk.length ? 'On track' : 'All categories')}<div class="rows">${show.map(budgetRow).join('')}</div>
        ${more > 0 || (S.budAll && rest.length > LIM + 1) ? `<button class="more-btn" type="button" data-action="bud-more">${more > 0 ? `Show ${more} more` : 'Show fewer'}</button>` : ''}</section>` : ''}`;
  }
  function budgetRow(b) {
    const risk = isRisk(b), open = S.bopen === b.category, max = Math.max(b.budget, b.projected, b.spent, 1), cyc = cycleRangeOf(today());
    const end = b.status === 'none' ? ['No limit', ''] : b.status === 'over' ? [`+${rpShort(b.spent - b.budget)}`, 'is-warn'] : b.status === 'will-exceed' ? [`+${rpShort(b.projected - b.budget)}`, 'is-warn'] : [`${rpShort(b.budget - b.spent)} left`, ''];
    const sub = b.status === 'none' ? (b.spent ? `${rpShort(b.spent)} spent` : 'Nothing spent yet')
      : b.status === 'over' ? `${rpShort(b.spent)} spent of ${rpShort(b.budget)}`
      : b.status === 'will-exceed' ? `Heading to ${rpShort(b.projected)} of ${axisShort(b.budget)}`
      : b.status === 'close' ? b.spent < b.budget * 0.5 && b.fixedShare > 0.5 ? `A fixed bill of ${rpShort(b.projected - b.spent)} is due` : `${rpShort(b.spent)} of ${axisShort(b.budget)} used`
      : `${rpShort(b.spent)} of ${axisShort(b.budget)} used`;
    const bar = b.budget > 0 ? `<span class="minibar minibar--bud">${b.projected > b.spent ? `<i class="fill fill--proj ${risk ? 'is-over' : ''}" style="width:${Math.min(100, (b.projected / max) * 100).toFixed(2)}%"></i>` : ''}${barEl(`bud:${b.category}`, b.spent / max, b.status === 'over' ? 'is-over' : '')}${risk ? `<i class="limit" style="left:${((b.budget / max) * 100).toFixed(2)}%"></i>` : ''}</span>` : '';
    return `<div class="bud ${open ? 'is-open' : ''}" data-bud="${esc(b.category)}"><button class="row row--bar" type="button" data-action="bd-open" data-cat="${esc(b.category)}" aria-expanded="${open}">${tile(catIcon(b.category), risk ? 'tile--warn' : '')}
        <span class="row-main"><b>${esc(b.category)}<span class="tag tag--edit" ${bdraft()[b.category] !== b.budget ? '' : 'hidden'}>Edited</span></b>${bar}<small>${sub}</small></span>
        <span class="row-end ${end[1]}"><b>${end[0]}</b></span>${icon('chevron', 'ic-sm bud-chev')}</button>
      <div class="bud-body"><div class="bud-in">${open ? planner(b.category) : ''}</div></div></div>`;
  }
  /** The limit editor of one category: what past cycles looked like, the suggestion, and the stepper. */
  function planner(cat) {
    const X = analytics(), BP = X && !X.error ? X.BP : null, r = BP && BP.rows.find((x) => x.category === cat);
    const now = Math.round((S.data.budgets.find((b) => b.category === cat) || {}).amount || 0), v = bdraft()[cat] || 0;
    let sug = '';
    if (r && BP.enough) {
      const max = Math.max(...r.cycles.map((c) => c.total), 1);
      const why = r.proposed ? `${r.everyday ? `Usual everyday spending ${rpShort(r.everyday)}` : ''}${r.fixed ? `${r.everyday ? ' plus ' : ''}${rpShort(r.fixed)} recurring (${esc(r.fixedItems.slice(0, 2).join(', '))}${r.fixedItems.length > 2 ? ', and more' : ''})` : ''}` : 'No spending in the last complete cycles';
      const one = r.oneOffs.length ? `<p class="plan-one">Left out as one-off: ${r.oneOffs.slice(0, 2).map((t) => `${esc(t.n || t.c)}, ${rpShort(t.m)} on ${esc(fmtD(t.d))}`).join('; ')}${r.oneOffs.length > 2 ? `, and ${r.oneOffs.length - 2} more` : ''}</p>` : '';
      sug = `<div class="plan-top"><div><p class="over">Suggested limit</p><p class="plan-v">${rp(r.proposed)}</p><p class="plan-why">${why}</p></div>
        <div class="plan-bars" role="img" aria-label="Past cycles: ${r.cycles.map((c) => `${esc(cycleName(c))} ${rpShort(c.total)}`).join(', ')}">${r.cycles.map((c, i) => `<span><b>${axisShort(c.total)}</b><i style="--h:${Math.max(4, (c.total / max) * 100).toFixed(0)}%;--d:${i * 60}ms"></i><small>${esc(cycleName(c))}</small></span>`).join('')}</div></div>${one}`;
    }
    return `<div class="plan">${sug}
      <div class="plan-ctl"><button class="step" type="button" data-action="bd-step" data-cat="${esc(cat)}" data-dir="-1" aria-label="Lower ${esc(cat)} by Rp 50.000">${icon('minus')}</button>
        <label class="money-in"><span>Rp</span><input class="bd-input" inputmode="numeric" autocomplete="off" data-change="bd-input" data-cat="${esc(cat)}" value="${NF.format(v)}" aria-label="Monthly limit for ${esc(cat)}"></label>
        <button class="step" type="button" data-action="bd-step" data-cat="${esc(cat)}" data-dir="1" aria-label="Raise ${esc(cat)} by Rp 50.000">${icon('plus')}</button></div>
      <div class="plan-foot"><span>In sheet now ${rp(now)}</span>${r && BP.enough && r.proposed ? `<button class="btn btn-soft btn-sm" type="button" data-action="bd-use" data-cat="${esc(cat)}" ${v === r.proposed ? 'disabled' : ''}>${v === r.proposed ? `${icon('check', 'ic-xs')}Suggestion used` : `Use ${rpShort(r.proposed)}`}</button>` : ''}</div>
      <button class="link plan-link" type="button" data-action="cat-drill" data-cat="${esc(cat)}" data-cycle="1">See this cycle’s transactions${icon('chevron', 'ic-xs')}</button></div>`;
  }
  function planSection() {
    const X = analytics();
    if (!X || X.error) return '';
    const BP = X.BP, D = bdraft(), total = sum(S.data.budgets, (b) => D[b.category] || 0), sug = sum(BP.rows, (r) => r.proposed), left = BP.income - total;
    const say = !BP.enough ? 'Suggestions need one complete pay cycle of transactions. You can still set limits yourself.'
      : BP.income > 0 ? (left >= 0 ? `Leaves about <b>${rpShort(left)}</b> a month for saving, ${pct(left / BP.income)} of your regular income of ${rpShort(BP.income)}.` : `<span class="is-warn">That is <b>${rpShort(-left)}</b> more than your regular income of ${rpShort(BP.income)}.</span>`) : '';
    return `<section class="sec sec-plan" id="bd-plan">${secHead('Monthly plan', BP.enough ? `<button class="tip-btn" type="button" data-action="bd-how" aria-label="How suggestions are made" data-tip="How suggestions are made">${icon('info', 'ic-sm')}</button>` : '')}
      <p class="plan-total"><b>${rp(total)}</b><span>for ${plural(S.data.budgets.length, 'category', 'categories')}</span></p>${say ? `<p class="lead">${say}</p>` : ''}
      ${BP.enough ? `<div class="plan-all"><span>Your spending trend suggests ${rpShort(sug)}</span><button class="btn btn-ghost btn-sm" type="button" data-action="bd-use-all">Use all suggestions</button></div>` : ''}</section>`;
  }
  function openPlanHow() {
    const BP = analytics().BP;
    openSheet(`<h2 class="sheet-title">How suggestions are made</h2><div class="prose">
      <p>Based on ${plural(BP.cycles.length, 'complete pay cycle', 'complete pay cycles')}, ${esc(fmtRange(BP.cycles[0].from, BP.cycles[BP.cycles.length - 1].to))}.</p>
      <p><b>Everyday spending.</b> The middle value of each category’s non-recurring spending over those cycles.</p>
      <p><b>Recurring bills.</b> Added on top at their usual amount. The total is rounded up to the next Rp 50.000.</p>
      <p><b>One-off purchases.</b> Anything above ${rpShort(BP.cap)} is left out and listed inside the category, so adjust for those yourself.</p>
      <p class="muted">Saving writes only column B (Anggaran Bulanan) of sheet Anggaran.</p></div>
      <div class="sheet-actions sheet-actions--one"><button class="btn btn-primary" type="button" data-action="sheet-close">Got it</button></div>`);
  }
  function saveBar() {
    const n = bdChanges().length;
    return `<div class="savebar ${n ? 'is-on' : ''}" id="bd-bar" ${n ? '' : 'inert'}><p><b>${plural(n, 'limit', 'limits')} changed</b><small>Not in your sheet yet</small></p><button class="btn btn-ghost btn-sm" type="button" data-action="bd-reset">Undo</button><button class="btn btn-primary btn-sm" type="button" data-action="bd-save">Save to sheet</button></div>`;
  }
  /** Update only what an edit touches, so the open row stays in place. */
  function patchBudget(cats) {
    const D = bdraft();
    for (const cat of cats) {
      const el = $(`[data-bud="${CSS.escape(cat)}"]`);
      if (!el) continue;
      const now = Math.round((S.data.budgets.find((b) => b.category === cat) || {}).amount || 0);
      $('.tag--edit', el).hidden = D[cat] === now;
      const inp = $('.bd-input', el);
      if (inp) {
        inp.value = NF.format(D[cat]);
        const btn = $('[data-action="bd-use"]', el), r = analytics().BP.rows.find((x) => x.category === cat);
        if (btn && r) { const same = D[cat] === r.proposed; btn.disabled = same; btn.innerHTML = same ? `${icon('check', 'ic-xs')}Suggestion used` : `Use ${rpShort(r.proposed)}`; }
      }
    }
    const plan = $('#bd-plan'); if (plan) plan.outerHTML = planSection();
    const bar = $('#bd-bar'), n = bdChanges().length;
    if (bar) { bar.classList.toggle('is-on', n > 0); bar.inert = !n; if (n) $('b', bar).textContent = `${plural(n, 'limit', 'limits')} changed`; }
  }
  function openBudget(cat) {
    const prev = S.bopen; S.bopen = prev === cat ? null : cat;
    for (const c of [prev, cat]) {
      const el = c && $(`[data-bud="${CSS.escape(c)}"]`); if (!el) continue;
      const on = S.bopen === c, box = $('.bud-in', el);
      if (on) box.innerHTML = planner(c);
      void el.offsetWidth;
      el.classList.toggle('is-open', on); $('.row', el).setAttribute('aria-expanded', String(on));
      if (!on) setTimeout(() => { if (S.bopen !== c) box.innerHTML = ''; }, 320);
    }
  }
  function bdSet(cat, v) { bdraft()[cat] = Math.max(0, Math.min(1e12, Math.round(Number(v) || 0))); patchBudget([cat]); }
  async function saveBudgets(btn) {
    const D = bdraft(), changes = bdChanges();
    if (!changes.length) return;
    if (!DEMO && !navigator.onLine) { toast('You’re offline. Limits are saved straight to the sheet, so connect first.', 'error'); return; }
    const list = changes.map((b) => `<div class="dlg-row"><span>${esc(b.category)}</span><span><s>${rpShort(b.amount)}</s> <b>${rpShort(D[b.category])}</b></span></div>`).join('');
    const ok = await confirmDialog({ title: `Save ${plural(changes.length, 'limit', 'limits')} to your sheet?`, body: `${list}<p class="muted small mt">Column B of sheet Anggaran will be updated.</p>`, ok: 'Save to sheet' });
    if (!ok) return;
    setBusy(btn, true);
    try {
      const res = await api('setBudgets', { items: changes.map((b) => ({ category: b.category, amount: D[b.category], expected: Math.round(b.amount || 0) })) });
      S.data.budgets = res.budgets || S.data.budgets;
      S.bdraft = null;
      invalidate(); saveCache();
      render();
      toast(`${plural(res.saved || changes.length, 'limit', 'limits')} saved to sheet Anggaran`, 'success');
    } catch (e) {
      setBusy(btn, false);
      if (e.code === 'CONFLICT') {
        const fresh = (e.data && e.data.budgets) || null;
        if (fresh) { S.data.budgets = fresh; invalidate(); render(); }
        toast('Some budgets were changed in the sheet. The app now shows the sheet values next to your plan. Review and save again.', 'error', { duration: 8000 });
        return;
      }
      if (e.code === 'BAD_REQUEST' && /unknown action/i.test(e.message || '')) {
        await confirmDialog({ title: 'Update Code.gs first', body: 'Saving budgets needs the new Code.gs (version 1.1.0) in Apps Script. Paste it, then Deploy → Manage deployments → Edit → Version: New version → Deploy. The Web App URL stays the same.', ok: 'OK', cancel: 'Close' });
        return;
      }
      handleWriteError(e);
    }
  }

  /* ----- recurring transactions & habits */
  const ORD = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function cadenceText(i) {
    if (i.cadence === 'monthly' && i.loose) return i.anchors.length === 1 ? `Monthly, usually around the ${ORD(i.anchors[0])}` : `Twice a month, around the ${ORD(i.anchors[0])} and ${ORD(i.anchors[1])}`;
    if (i.cadence === 'monthly') return i.anchors.length === 1 ? `Monthly on the ${ORD(i.anchors[0])}` : `${i.anchors.length} times a month (${i.anchors.join(', ')})`;
    if (i.cadence === 'weekly') return `Every ${DAY_NAMES[i.dow]}`;
    if (i.cadence === 'biweekly') return 'Every 2 weeks';
    return `About every ${i.every} days`;
  }
  function recRow(i) {
    const k = i.type === T_IN ? 'in' : i.type === T_TR ? 'tr' : 'out';
    return `<button class="row" type="button" data-action="rec-open" data-q="${esc(i.label)}" data-t="${esc(i.type)}">
      ${tile(k === 'tr' ? 'transfer' : catIcon(i.cat, i.type), k === 'in' ? 'tile--in' : k === 'tr' ? 'tile--tr' : '')}
      <span class="row-main"><b>${esc(i.label)}${i.confidence !== 'high' ? '<span class="tag">Likely</span>' : ''}</b><small>${esc(cadenceText(i))}</small></span>
      <span class="row-end ${k === 'in' ? 'is-in' : ''}"><b>${i.variable ? 'about ' : ''}${rpShort(i.amount)}</b><small>${i.next ? `Next ${esc(fmtD(i.next))}` : 'Next date unclear'}</small></span></button>`;
  }
  function recurringSection() {
    const X = analytics();
    if (!X || X.error) return '';
    const R = X.R, head = secHead('Recurring', '', R.items.length ? `${plural(R.items.length, 'pattern', 'patterns')} found in the last 6 months` : '');
    if (!R.items.length) return `<section class="sec sec-rec">${head}${emptyState('No recurring transactions yet', 'A payment appears here once it repeats on the same day of the month, or every week, at least 2 to 3 times.', '', 'repeat')}</section>`;
    const groups = [[T_IN, 'Money in'], [T_OUT, 'Bills and commitments'], [T_TR, 'Automatic transfers']];
    const mIn = sum(R.items.filter((i) => i.type === T_IN), (i) => i.monthly), mOut = sum(R.items.filter((i) => i.type === T_OUT), (i) => i.monthly);
    const LIM = 3;
    let hidden = 0;
    const body = groups.map(([t, l]) => {
      const items = R.items.filter((i) => i.type === t);
      if (!items.length) return '';
      const show = S.recAll ? items : items.slice(0, LIM);
      hidden += items.length - show.length;
      return `<h3 class="group-label"><span>${l}</span><span>${items.length}</span></h3><div class="rows">${show.map(recRow).join('')}</div>`;
    }).join('');
    return `<section class="sec sec-rec">${head}${facts([['In, monthly', rpShort(mIn), 'is-in'], ['Out, monthly', rpShort(mOut)], ['Out of income', mIn ? pct(mOut / mIn) : 'No income']])}
      ${body}${hidden || S.recAll ? `<button class="more-btn" type="button" data-action="rec-more">${S.recAll ? 'Show fewer' : `Show ${hidden} more`}</button>` : ''}
      <p class="method">A pattern needs 2 to 3 hits on about the same day each month, or a steady weekly rhythm, and must still be active. Record a payment with the same note each time so it is recognised.</p></section>`;
  }
  function habitsSection() {
    const X = analytics();
    if (!X || X.error || !X.R.habits.length) return '';
    const H = X.R.habits.slice(0, 5), max = Math.max(...H.map((h) => h.monthly)) || 1;
    return `<section class="sec sec-habits">${secHead('Habits', '', `Frequent, irregular spending over the last ${H[0].window} days`)}
      <div class="rows">${H.map((h) => `<button class="row row--bar" type="button" data-action="rec-open" data-q="${esc(h.label)}" data-t="${T_OUT}">${tile(catIcon(h.cat || h.label))}
        <span class="row-main"><b>${esc(h.label)}</b><span class="minibar">${barEl(`hab:${h.label}`, h.monthly / max)}</span><small>About ${dec1(h.perMonth)} a month, ${rpShort(h.avg)} each</small></span>
        <span class="row-end"><b>${rpShort(h.monthly)}</b><small>a month</small></span></button>`).join('')}</div></section>`;
  }
  function issuesCard() {
    const issues = S.data.issues || [];
    const tz = S.data.meta && S.data.meta.timeZone;
    const tzWarn = tz && tz !== 'Asia/Jakarta';
    const n = issues.length + (tzWarn ? 1 : 0);
    if (!n) return '';
    return `<details class="fold fold--box"><summary>${icon('alert', 'ic-sm')}<span>${plural(n, 'thing', 'things')} to fix in Google Sheets</span></summary>
      ${tzWarn ? `<p class="issue"><b>Time zone is ${esc(tz)}.</b> Set it to (GMT+07:00) Jakarta in File → Settings so TODAY() matches your day.</p>` : ''}
      ${issues.slice(0, 20).map((i) => `<p class="issue"><b>Transaksi row ${i.row}:</b> ${esc(i.problems.join('; '))}</p>`).join('')}
      ${issues.length > 20 ? `<p class="issue">…and ${issues.length - 20} more.</p>` : ''}</details>`;
  }

  /* ============================================================ ACCOUNTS */
  VIEWS.accounts = () => {
    if (!S.data) return skeleton('Accounts', 'accounts');
    const accs = S.data.accounts;
    const by = (n) => sum(accs.filter((a) => a.nature === n), (a) => a.balance);
    const liquid = by('Aset'), nonLiquid = by('Aset Non-Likuid'), liab = by('Liabilitas');
    const nw = liquid + nonLiquid - liab;
    const kinds = [...new Set(accs.map((a) => a.kind))].sort((a, b) => {
      const ia = KIND_ORDER.indexOf(a), ib = KIND_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const groups = kinds.map((k) => {
      const items = accs.filter((a) => a.kind === k).sort((a, b) => b.balance - a.balance);
      const debt = items.every((a) => a.nature === 'Liabilitas');
      return `<h3 class="group-label"><span>${esc(KIND_LABEL[k] || k || 'Other')}</span><span>${debt ? 'Owed ' : ''}${balFull(sum(items, (a) => a.balance))}</span></h3>
        <div class="rows">${items.map((a) => {
          const isDebt = a.nature === 'Liabilitas';
          return `<button class="row" type="button" data-action="acc-open" data-name="${esc(a.name)}"><span class="tile tile--txt" aria-hidden="true">${esc(initials(a))}</span>
            <span class="row-main"><b>${esc(a.name)}</b><small>${esc(a.bank || '')}${a.nature === 'Aset Non-Likuid' ? ', non-liquid' : ''}</small></span>
            <span class="row-end"><b>${balFull(a.balance)}</b>${isDebt && a.balance ? '<small>owed</small>' : ''}</span></button>`;
        }).join('')}</div>`;
    }).join('');
    return `${topbar('Accounts', { back: 'home' })}${banners()}${page('accounts', `
      <section class="sec sec-worth" aria-label="Net worth"><div class="head-eye"><p class="over">Net worth</p>${eyeBtn()}</div>${balFigure('worth', nw, { sign: nw < 0 ? '−' : '' })}${facts([['Liquid', bal(liquid)], ['Non-liquid', bal(nonLiquid)], ['Owed', bal(liab)]])}</section>
      ${paretoSection()}
      <section class="sec sec-accs">${secHead('All accounts', '', 'Balances follow Saldo Final in sheet Rekening')}${groups}</section>`)}`;
  };
  const initials = (a) => (a.bank || a.name).replace(/^Bank\s+/i, '').slice(0, 2).toUpperCase();

  /* ----- pareto: where the liquid assets sit, by account, type or bank */
  const PARETO_BY = [['account', 'Account'], ['kind', 'Type'], ['bank', 'Bank']];
  const PARETO_NOUN = { account: 'accounts', kind: 'types', bank: 'banks' };
  function paretoSection() {
    const A = window.PFAnalytics;
    if (!A) return '';
    const by = PARETO_NOUN[prefs.paretoBy] ? prefs.paretoBy : 'account';
    const as = A.assets(S.data.accounts, by, { liquidOnly: true });
    const head = `<div class="card-head"><h2>Where your liquid assets sit</h2>${seg('pareto', 'pareto-by', PARETO_BY, by, 'Group assets by', 'seg--sm')}</div>`;
    if (!as.rows.length) return `<section class="card card-pareto">${head}${emptyState('No liquid balances yet', 'Balances come from Saldo Final in sheet Rekening.', '', 'wallet')}</section>`;
    const label = (k) => (by === 'kind' ? KIND_LABEL[k] || k : k);
    const flags = by === 'bank' ? A.lpsFlags(S.data.accounts) : new Map();
    let n = Math.min(as.rows.length, S.parAll ? 99 : Math.max(5, Math.min(as.n80, 7)));
    if (as.rows.length - n === 1) n += 1;                       // never fold a single leftover row
    const shown = as.rows.slice(0, n), rest = as.rows.slice(n);
    let prev = 0;
    const rows = shown.map((r) => {
      const left = prev; prev = r.cum;
      const f = flags.get(r.key);
      const note = !f ? '' : `<p class="lps">${icon('alert', 'ic-xs')}<span>${f.type === 'non-bank' ? 'Not a bank, so the LPS deposit guarantee doesn’t apply' : hidden() ? 'Deposits are above the Rp 2 billion LPS limit' : `Deposits of ${rpShort(f.deposits)} are ${rpShort(f.over)} above the Rp 2 billion LPS limit`}</span></p>`;
      return `<div class="prow"><p><span>${esc(label(r.key))}</span><b>${bal(r.value)}</b><small>${pct(r.share, r.share < 0.1 ? 1 : 0)}</small></p>
        <div class="groove" aria-hidden="true"><i class="done" style="width:${(left * 100).toFixed(2)}%"></i><i class="pseg" style="left:${(left * 100).toFixed(2)}%;width:${Math.max(0.6, r.share * 100).toFixed(2)}%"></i><i class="t80"></i></div>${note}</div>`;
    }).join('');
    const top = as.rows[0];
    const lede = as.groups === 1 ? `All of it sits in <b>${esc(label(top.key))}</b>.` : `<b>${as.n80} of ${as.groups} ${PARETO_NOUN[by]}</b> hold 80% of your liquid assets. The largest, ${esc(label(top.key))}, holds ${pct(top.share)}.`;
    const restFlags = rest.filter((r) => flags.has(r.key)).map((r) => label(r.key));
    const foot = by === 'bank' ? 'LPS guarantees up to Rp 2 billion per depositor per bank for savings, current accounts and time deposits, as long as the interest you receive is not above the LPS guarantee rate. Interest rates aren’t in your sheet, so check those yourself.'
      : 'Each bar starts where the previous one ends, so together they reach 100%. The notch marks 80%.';
    return `<section class="card card-pareto">${head}<p class="lead">${lede}</p><div class="prows">${rows}</div>
      ${restFlags.length ? `<p class="lps">${icon('alert', 'ic-xs')}<span>Check LPS cover for ${esc(restFlags.join(', '))}</span></p>` : ''}
      ${rest.length || S.parAll ? `<button class="more-btn" type="button" data-action="par-more">${S.parAll ? 'Show fewer' : `Show ${rest.length} more, ${bal(sum(rest, (r) => r.value))}`}</button>` : ''}
      <p class="method">${foot}</p></section>`;
  }

  /* ======================================================= DETAIL / DELETE */
  let DETAIL = null;
  function openTx(id) {
    const t = allTx().find((x) => x.id === id);
    if (!t) { toast('This entry no longer exists. Pull the latest data.', 'error'); return; }
    DETAIL = t;
    const a = txAmt(t);
    const row = (k, v) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
    openSheet(`<div class="detail">
      <div class="detail-top">${txTile(t)}<div><h2>${esc(txTitle(t))}</h2><p>${typeDot(t.t)}${esc(TYPE_LABEL[t.t] || t.t)}</p></div>
        <button class="icon-btn" type="button" data-action="sheet-close" aria-label="Close">${icon('x')}</button></div>
      <p class="detail-amt ${a.cls}">${a.txt}</p>
      <dl class="dl">
        ${t.t !== T_TR ? row('Category', t.c) : ''}
        ${t.t === T_TR ? row('From', t.a) + row('To', t.to) : row(t.t === T_IN ? 'Received in' : 'Paid from', t.a)}
        ${row('Date', fmtD(t.d, { dow: true, year: true }))}
        ${t.r ? `<div><dt>Receipt</dt><dd><a class="dl-link" href="${esc(t.r)}" target="_blank" rel="noopener">${icon('receipt', 'ic-sm')}Open photo</a></dd></div>` : ''}
        ${t.pending ? row('Status', t.failed ? `Not saved: ${t.error}` : 'Waiting to sync') : row('Spreadsheet', `Sheet Transaksi, row ${t.row}`)}
      </dl>
      <div class="detail-actions">
        ${t.pending ? '<button class="btn btn-ghost-danger" type="button" data-action="tx-discard">Discard</button>'
          : `<button class="btn btn-ghost-danger" type="button" data-action="tx-delete">${icon('trash', 'ic-sm')}Delete</button>`}
        <button class="btn btn-primary" type="button" data-action="tx-edit">${icon('edit', 'ic-sm')}Edit</button></div>
      ${t.failed ? '<button class="btn btn-ghost btn-block mt" type="button" data-action="tx-retry">Try saving again</button>' : ''}</div>`,
    { onClose: () => { DETAIL = null; } });
  }
  async function deleteTx(t, btn) {
    const ok = await confirmDialog({
      title: t.pending ? 'Discard this entry?' : 'Delete this transaction?',
      body: `<b>${esc(txTitle(t))}</b>, ${esc(rp(t.m))} on ${esc(fmtD(t.d, { year: true }))}.<br>${t.pending ? 'It hasn’t reached your spreadsheet yet.' : 'The row will also be removed from your spreadsheet. This can’t be undone from the app.'}`,
      ok: t.pending ? 'Discard' : 'Delete', danger: true,
    });
    if (!ok) return;
    if (t.pending) {
      S.outbox = S.outbox.filter((o) => o.id !== t.id);
      await saveOutbox(); closeAllSheets(); render(); toast('Entry discarded', 'success');
      return;
    }
    if (!navigator.onLine && !DEMO) { toast('You’re offline. Deleting needs a connection.', 'error'); return; }
    setBusy(btn, true);
    try {
      const res = await api('delete', { id: t.id, expected: pickTx(t) });
      const removed = S.data.transactions.find((x) => x.id === t.id);
      S.data.transactions = S.data.transactions.filter((x) => x.id !== t.id);
      if (removed) S.data.transactions.forEach((x) => { if (x.row > removed.row) x.row -= 1; });
      if (res.accounts) S.data.accounts = res.accounts;
      invalidate(); await saveCache();
      closeAllSheets(); render(); toast('Transaction deleted', 'success');
    } catch (e) { handleWriteError(e); } finally { setBusy(btn, false); }
  }
  async function handleWriteError(e) {
    if (e.code === 'UNAUTHORIZED') return handleUnauthorized();
    if (e.code === 'CONFLICT') {
      const reload = await confirmDialog({
        title: 'Changed in the spreadsheet',
        body: 'This row was edited in Google Sheets after the app loaded it. Load the latest data, then try again.',
        ok: 'Load latest',
      });
      if (reload) { closeAllSheets(); sync({ silent: true }); }
      return;
    }
    if (e.code === 'NOT_FOUND') { closeAllSheets(); toast(e.message, 'error'); sync({ silent: true }); return; }
    if (e.code === 'NETWORK') { toast('No connection. Nothing was changed. Try again when you’re online.', 'error'); return; }
    toast(e.message || 'Something went wrong', 'error');
  }

  /* ================================================================ FORM */
  let F = null;
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'];
  function openForm(base) {
    if (!S.data) { toast('Still loading your spreadsheet. Try again in a moment.', 'info'); return; }
    const type = base ? base.t : T_OUT;
    F = {
      mode: base ? 'edit' : 'add',
      id: base ? base.id : null,
      pending: !!(base && base.pending),
      expected: base && !base.pending ? pickTx(base) : null,
      type,
      amount: base ? String(Math.round(base.m)) : '',
      amountExact: base ? base.m : 0,
      amountTouched: false,
      category: base ? (base.t === T_TR ? '' : base.c) : '',
      account: base ? base.a : (prefs.lastAcc[type] || ''),
      to: base ? base.to : '',
      date: base ? base.d : today(),
      desc: base ? base.n : '',
      catTouched: !!base, accTouched: !!base,
      receipt: null, receiptThumb: '', draft: null, look: {}, saved: false,
    };
    if (!F.account || !S.data.accounts.some((a) => a.name === F.account)) F.account = topAccounts(type)[0] || '';
    const el = openSheet(`<div class="form ${base || finePointer() ? 'pad-hidden' : ''}" id="form" data-type="${type}">
        <div class="form-head"><button class="icon-btn" type="button" data-action="sheet-close" aria-label="Close">${icon('x')}</button>
          <h2>${base ? 'Edit transaction' : 'New transaction'}</h2><span></span></div>
        <div class="form-body" id="f-body">
          <div class="form-in">
          ${seg('ftype', 'f-type', [T_OUT, T_IN, T_TR].map((t) => [t, TYPE_LABEL[t]]), type, 'Type')}
          <div class="amount-row">
            ${base ? '' : `<button class="cap-btn" type="button" data-action="cap-voice" aria-label="Speak the transaction">${icon('mic')}<span>Speak</span></button>`}
            <button class="amount" type="button" id="f-amount" data-action="f-pad-show" aria-label="Amount"><span class="amount-cur">Rp</span><span class="amount-val" id="f-amount-val">0</span><i class="amount-caret" aria-hidden="true"></i></button>
            ${base ? '' : `<button class="cap-btn" type="button" data-action="cap-receipt" aria-label="Scan a receipt">${icon('camera')}<span>Scan</span></button>`}
          </div>
          <p class="f-err f-err--mid" id="e-amount" role="alert"></p>
          <div id="f-draft"></div>
          <section class="fsec" id="sec-cat"><h3>Category<span id="f-cat-name"></span></h3><div class="catgrid" id="f-cats"></div><p class="f-err" id="e-cat" role="alert"></p></section>
          <div class="picks">
            <section class="fsec" id="sec-acc"><button class="pick" type="button" id="f-accs" data-action="f-pick" data-v="acc"></button><p class="f-err" id="e-acc" role="alert"></p></section>
            <section class="fsec" id="sec-to"><button class="pick" type="button" id="f-tos" data-action="f-pick" data-v="to"></button><p class="f-err" id="e-to" role="alert"></p></section>
            <section class="fsec" id="sec-date"><button class="pick" type="button" id="f-dates" data-action="f-pick" data-v="date"></button><p class="f-err" id="e-date" role="alert"></p></section>
          </div>
          <section class="fsec" id="sec-desc"><label class="note-in">${icon('edit', 'ic-sm')}<span class="sr">Note, optional</span>
            <input id="f-desc" list="f-desc-list" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="Note (optional)" value="${esc(F.desc)}"></label>
            <datalist id="f-desc-list"></datalist></section>
          </div>
        </div>
        <div class="form-dock">
          <div class="keypad" id="f-pad">${KEYS.map((k) => `<button class="key ${k === 'back' || k === '000' ? 'key--fn' : ''}" type="button" data-action="f-key" data-k="${k}" ${k === 'back' ? 'aria-label="Delete digit (hold to clear)"' : ''}>${k === 'back' ? icon('backspace') : k}</button>`).join('')}</div>
          <button class="btn btn-primary btn-block" type="button" id="f-save" data-action="f-save"></button></div>
      </div>`, { layerCls: 'layer--form', onClose: () => { if (F && F.receipt && !F.saved) discardReceipt(F.receipt); if (F && F.receiptThumb) URL.revokeObjectURL(F.receiptThumb); stopListening(); F = null; } });
    mountForm(el);
  }
  function mountForm(el) {
    renderAmount(); renderTypeParts(); renderDates();
    const desc = $('#f-desc', el);
    desc.addEventListener('focus', () => $('#form').classList.add('pad-hidden'));
    desc.addEventListener('input', () => { onDescInput(desc.value); lookDone('description'); });
    desc.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); desc.blur(); } });
    const counts = new Map();
    allTx().forEach((t) => { if (t.n && t.t !== T_TR) counts.set(t.n, (counts.get(t.n) || 0) + 1); });
    $('#f-desc-list', el).innerHTML = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([n]) => `<option value="${esc(n)}"></option>`).join('');
    const back = $('[data-k="back"]', el);
    let hold = null;
    back.addEventListener('pointerdown', () => { hold = setTimeout(() => { if (F) { F.amount = ''; F.amountTouched = true; renderAmount(); if (navigator.vibrate) navigator.vibrate(20); } }, 500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => back.addEventListener(ev, () => clearTimeout(hold)));
  }
  function renderAmount() {
    const v = $('#f-amount-val');
    if (!v || !F) return;
    const n = F.amountTouched || F.mode === 'add' ? Number(F.amount || 0) : F.amountExact, txt = NF.format(n);
    const box = $('#f-amount');
    if (v.textContent !== txt) { v.textContent = txt; v.classList.remove('is-tick'); void v.offsetWidth; v.classList.add('is-tick'); }
    box.classList.toggle('is-empty', !n);
    box.dataset.len = txt.length > 12 ? 'xl' : txt.length > 9 ? 'l' : '';
    box.setAttribute('aria-label', `Amount, ${rp(n)}`);
  }
  function renderTypeParts() {
    const form = $('#form');
    form.dataset.type = F.type;
    setSeg($('.seg', form), F.type);
    $('#sec-cat').hidden = F.type === T_TR;
    $('#sec-to').hidden = F.type !== T_TR;
    $('#f-save').textContent = F.mode === 'edit' ? 'Save changes' : `Save ${TYPE_LABEL[F.type].toLowerCase()}`;
    renderCats(); renderAccs(); renderTos();
  }
  /** Eight tiles: the seven categories you use most (in sheet order, so they stay put) and "More". */
  function renderCats() {
    if (F.type === T_TR) return;
    const cats = S.data.categories;
    let primary = (F.type === T_IN ? cats.income : cats.expense).slice();
    if (!primary.length) primary = cats.all.filter((c) => c !== cats.transfer);
    const all = primary.concat(cats.all.filter((c) => !primary.includes(c) && c !== cats.transfer));
    let show = all;
    if (!F.catAll && all.length > 8) {
      const since = addDays(today(), -120), use = new Map();
      for (const t of allTx()) if (t.t === F.type && t.d >= since) use.set(t.c, (use.get(t.c) || 0) + 1);
      const top = primary.slice().sort((a, b) => (use.get(b) || 0) - (use.get(a) || 0)).slice(0, 7);
      if (F.category && !top.includes(F.category)) top[top.length === 7 ? 6 : top.length] = F.category;
      show = all.filter((c) => top.includes(c));
    }
    $('#f-cat-name').textContent = F.category || '';
    $('#f-cats').innerHTML = show.map((c) => `<button class="cat" type="button" data-action="f-cat" data-v="${esc(c)}" aria-pressed="${F.category === c}">${icon(catIcon(c, F.type === T_IN && primary.includes(c) ? T_IN : ''))}<span>${esc(c)}</span></button>`).join('')
      + (show.length < all.length ? `<button class="cat cat--more" type="button" data-action="f-cat-all">${icon('more')}<span>More</span></button>` : '');
  }
  function topAccounts(type, field = 'a') {
    const since = addDays(today(), -120), counts = new Map();
    for (const t of allTx()) {
      if (t.d < since || (type && t.t !== type)) continue;
      const name = t[field];
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    }
    const names = S.data.accounts.map((a) => a.name);
    const ranked = names.filter((n) => counts.has(n)).sort((a, b) => counts.get(b) - counts.get(a));
    return ranked.concat(names.filter((n) => !counts.has(n)));
  }
  const pickBody = (ic, k, v) => `${icon(ic, 'ic-sm')}<span><small>${k}</small><b class="${v ? '' : 'is-empty'}">${esc(v || 'Choose')}</b></span>${icon('chevron', 'ic-xs')}`;
  const accLabel = () => (F.type === T_IN ? 'Received in' : F.type === T_TR ? 'From' : 'Paid from');
  function renderAccs() { $('#f-accs').innerHTML = pickBody('wallet', accLabel(), F.account); }
  function renderTos() { if (F.type === T_TR) $('#f-tos').innerHTML = pickBody('arrowIn', 'To', F.to); }
  function renderDates() {
    const t = today();
    $('#f-dates').innerHTML = pickBody('calendar', 'Date', F.date === t ? 'Today' : F.date === addDays(t, -1) ? 'Yesterday' : fmtD(F.date, { dow: true }));
  }
  /** Choosing an account or date: one tap on the row closes the list again. */
  function openPick(kind) {
    const d = $('#f-desc'); if (d) d.blur();
    const opt = (v, on, lead, title, sub, end = '') => `<button class="row opt" type="button" data-action="f-set" data-k="${kind}" data-v="${esc(v)}" aria-pressed="${on}">${lead}<span class="row-main"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${end ? `<span class="row-end"><small>${end}</small></span>` : ''}${icon('check', 'ic-sm opt-check')}</button>`;
    if (kind === 'date') {
      const t = today();
      const days = Array.from({ length: 7 }, (_, i) => addDays(t, -i));
      openSheet(`<h2 class="sheet-title">Date</h2><div class="rows">${days.map((iso, i) => opt(iso, F.date === iso, '', i === 0 ? 'Today' : i === 1 ? 'Yesterday' : DAY_NAMES[dateOf(iso).getDay()], '', esc(fmtD(iso)))).join('')}</div>
        <label class="field mt"><span>Another date</span><input class="input" type="date" data-change="f-date-pick" value="${esc(F.date)}"></label>`, { layerCls: 'layer--pick' });
      return;
    }
    const to = kind === 'to', cur = to ? F.to : F.account, not = to ? F.account : '';
    const ranked = (to ? topAccounts(T_TR, 'to') : topAccounts(F.type)).filter((n) => n !== not);
    const byName = new Map(S.data.accounts.map((a) => [a.name, a]));
    const row = (n) => { const a = byName.get(n) || {}; return opt(n, n === cur, `<span class="tile tile--txt" aria-hidden="true">${esc(initials(Object.assign({ name: n }, a)))}</span>`, n, a.bank || '', a.balance === undefined ? '' : bal(a.balance)); };
    const top = ranked.slice(0, 5), rest = ranked.slice(5).sort((a, b) => a.localeCompare(b));
    openSheet(`<h2 class="sheet-title">${to ? 'To account' : accLabel() === 'From' ? 'From account' : accLabel()}</h2><div class="rows">${top.map(row).join('')}</div>${rest.length ? `<h3 class="group-label"><span>Other accounts</span></h3><div class="rows">${rest.map(row).join('')}</div>` : ''}`, { layerCls: 'layer--pick' });
  }
  function setPick(kind, v) {
    if (!F) return;
    if (kind === 'date') { F.date = v; renderDates(); clearErr('date'); lookDone('date'); }
    else if (kind === 'to') { F.to = v; renderTos(); clearErr('to'); lookDone('to'); }
    else { F.account = v; F.accTouched = true; if (F.to === v) F.to = ''; renderAccs(); renderTos(); clearErr('acc'); lookDone('account'); }
  }
  function onDescInput(v) {
    F.desc = v;
    if (F.mode === 'edit') return;
    const key = v.trim().toLowerCase();
    if (!key) return;
    const match = allTx().find((t) => t.n && t.t !== T_TR && t.n.toLowerCase() === key);
    if (!match) return;
    if (!F.catTouched && match.t === F.type) { F.category = match.c; renderCats(); clearErr('cat'); }
    if (!F.accTouched) { F.account = match.a; renderAccs(); clearErr('acc'); }
  }
  function pressKey(k) {
    let s = F.amountTouched || F.mode === 'add' ? F.amount : String(Math.round(F.amountExact));
    if (k === 'back') s = s.slice(0, -1);
    else if (k === '000') { if (s && Number(s) > 0) s += '000'; }
    else s = (s === '0' ? '' : s) + k;
    s = s.replace(/^0+(?=\d)/, '');
    if (s.length > 13) { if (navigator.vibrate) navigator.vibrate(30); return; }
    F.amount = s; F.amountTouched = true;
    renderAmount(); clearErr('amount'); lookDone('amount');
  }
  function clearErr(k) { const e = $(`#e-${k}`); if (e) e.textContent = ''; }
  function showErrors(errs) {
    ['amount', 'cat', 'acc', 'to', 'date'].forEach((k) => { const e = $(`#e-${k}`); if (e) e.textContent = errs[k] || ''; });
    if (errs.amount) {
      const a = $('#f-amount'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake');
      $('#form').classList.remove('pad-hidden');
    } else {
      const first = ['cat', 'acc', 'to', 'date'].find((k) => errs[k]);
      if (first) $(`#e-${first}`).scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
    }
  }
  function formAmount() { return F.amountTouched || F.mode === 'add' ? Number(F.amount || 0) : F.amountExact; }
  function validateForm() {
    const errs = {};
    if (!(formAmount() > 0)) errs.amount = 'Enter an amount greater than 0';
    if (F.type !== T_TR && !F.category) errs.cat = 'Choose a category';
    if (!F.account) errs.acc = 'Choose an account';
    if (F.type === T_TR) { if (!F.to) errs.to = 'Choose the account receiving the money'; else if (F.to === F.account) errs.to = 'Choose a different account from the source'; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(F.date)) errs.date = 'Pick a valid date';
    return errs;
  }
  async function submitForm(btn) {
    const desc = $('#f-desc'); if (desc) F.desc = desc.value;
    const errs = validateForm();
    if (Object.keys(errs).length) { showErrors(errs); if (navigator.vibrate) navigator.vibrate(40); return; }
    const payload = {
      date: F.date, type: F.type,
      category: F.type === T_TR ? S.data.categories.transfer : F.category,
      account: F.account, toAccount: F.type === T_TR ? F.to : '',
      amount: formAmount(), description: (F.desc || '').trim(),
    };
    if (F.mode === 'add' && F.receipt) payload.receipt = F.receipt.url;
    prefs.lastAcc[F.type] = F.account; if (F.type === T_TR) prefs.lastTo = F.to; savePrefs();

    if (F.mode === 'add') {
      const id = newId();
      F.saved = true; // the receipt photo now belongs to this entry
      S.outbox.push({ id, tx: payload, status: 'pending', createdAt: Date.now() });
      await saveOutbox();
      closeSheet(); render();
      if (!navigator.onLine && !DEMO) { toast('Saved on this phone. It will sync when you’re back online.', 'info'); return; }
      await flushOutbox();
      const item = S.outbox.find((o) => o.id === id);
      if (!item) toast(`${TYPE_LABEL[payload.type]} saved to your spreadsheet`, 'success');
      else if (item.status === 'failed') toast(`Couldn’t save: ${item.error}`, 'error', { action: 'Review', onAction: () => openTx(id) });
      else toast('Saved on this phone. It will sync when the connection is back.', 'info');
      return;
    }
    if (F.pending) {
      const item = S.outbox.find((o) => o.id === F.id);
      if (item) { item.tx = Object.assign(payload, item.tx.receipt ? { receipt: item.tx.receipt } : {}); item.status = 'pending'; item.error = ''; }
      await saveOutbox(); closeAllSheets(); render();
      toast('Changes kept on this phone', 'success');
      flushOutbox();
      return;
    }
    if (!navigator.onLine && !DEMO) { toast('You’re offline. Editing needs a connection.', 'error'); return; }
    const oldDate = F.expected ? F.expected.d : payload.date;
    setBusy(btn, true);
    try {
      const res = await api('update', Object.assign({ id: F.id, expected: F.expected }, payload));
      mergeServerTx(res.tx, res.accounts);
      await saveCache();
      closeAllSheets(); render(); toast('Changes saved to your spreadsheet', 'success');
      if (payload.date !== oldDate) scheduleSync(); // row moved in the sheet → refresh row numbers
    } catch (e) { handleWriteError(e); } finally { setBusy(btn, false); }
  }


  /* ======================================================= VOICE & RECEIPT */
  // Speech or a receipt only FILLS the form. Nothing reaches the sheet until Save.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let REC = null, SCAN = null;
  const FIELD_LABEL = { amount: 'Amount', type: 'Type', account: 'Account', to: 'To account', category: 'Category', date: 'Date', description: 'Note' };
  const LOOK_SEL = { amount: '#f-amount', category: '#sec-cat', account: '#sec-acc', to: '#sec-to', date: '#sec-date', description: '#sec-desc' };
  const VOICE_ERR = {
    'not-allowed': 'Microphone access is blocked. In Chrome open Settings → Site settings → Microphone and allow this site.',
    'service-not-allowed': 'Voice input is turned off on this phone. Type it below instead.',
    'no-speech': 'Didn’t hear anything. Tap the microphone and try again.',
    'audio-capture': 'No microphone was found.',
    'network': 'Voice needs an internet connection. Type it below instead.',
    'language-not-supported': 'Indonesian voice input isn’t available on this phone. Type it below instead.',
  };
  function captureCtx() {
    return { accounts: S.data.accounts, categories: S.data.categories, transactions: allTx(), today: today() };
  }
  function applyDraft(dr) {
    if (!F || !dr) return;
    const cats = S.data.categories;
    F.type = dr.type;
    if (dr.amount > 0) { F.amount = String(Math.round(dr.amount)); F.amountTouched = true; }
    if (dr.type === T_TR) F.category = '';
    else if (dr.category) { F.category = dr.category; F.catTouched = true; }
    else if (!(dr.type === T_IN ? cats.income : cats.expense).includes(F.category)) F.category = '';
    if (dr.account) { F.account = dr.account; F.accTouched = true; }
    else if (!F.accTouched) F.account = prefs.lastAcc[dr.type] || topAccounts(dr.type)[0] || F.account;
    if (dr.type === T_TR) F.to = dr.toAccount || (prefs.lastTo && prefs.lastTo !== F.account ? prefs.lastTo : '');
    if (F.to === F.account) F.to = '';
    if (dr.date) F.date = dr.date;
    if (dr.description) { F.desc = dr.description; const d = $('#f-desc'); if (d) d.value = dr.description; }
    F.draft = dr;
    F.look = {};
    dr.checks.forEach((c) => { if (c.status !== 'ok' && LOOK_SEL[c.field]) F.look[c.field] = c.status; });
    ['amount', 'cat', 'acc', 'to', 'date'].forEach(clearErr);
    $('#form').classList.toggle('pad-hidden', dr.amount > 0 || finePointer());
    renderAmount(); renderTypeParts(); renderDates(); renderDraft();
    const body = $('#f-body'); if (body) body.scrollTop = 0;
    if (navigator.vibrate) navigator.vibrate(15);
  }
  function renderDraft() {
    const box = $('#f-draft');
    if (!box) return;
    const dr = F && F.draft;
    if (!dr) { box.innerHTML = ''; markLooks(); return; }
    const isR = dr.source === 'receipt';
    const lead = isR && F.receiptThumb
      ? `<button class="draft-thumb" type="button" data-action="cap-photo" aria-label="View the receipt photo"><img src="${F.receiptThumb}" alt=""></button>`
      : `<span class="draft-ic">${icon(isR ? 'receipt' : 'mic')}</span>`;
    const items = dr.checks.filter((c) => c.field !== 'type').map((c) => {
      const st = c.status === 'ok' || !LOOK_SEL[c.field] || F.look[c.field] ? c.status : 'done';
      const note = c.field === 'date' && dr.date ? `${fmtD(dr.date, { dow: true })}, ${c.note}` : c.note;
      return `<li class="dc dc--${st}" data-f="${c.field}">${icon(st === 'ok' || st === 'done' ? 'check' : st === 'check' ? 'alert' : 'info', 'ic-xs')}<b>${esc(FIELD_LABEL[c.field] || c.field)}</b><span>${esc(note)}</span></li>`;
    }).join('');
    const sub = isR ? 'Nothing is saved until you press Save. Check the marked fields against the photo.' : `“${dr.heard}”`;
    box.innerHTML = `<div class="draft">
        <div class="draft-head">${lead}<div class="draft-t"><b>${isR ? 'Filled from your receipt' : 'Filled from what you said'}</b><small>${esc(sub)}</small></div></div>
        <ul class="draft-list">${items}</ul>
        ${isR && dr.raw ? `<details class="draft-raw"><summary>Text Google read</summary><pre>${esc(dr.raw)}</pre></details>` : ''}
        <div class="draft-actions"><button class="link-sm" type="button" data-action="${isR ? 'cap-receipt' : 'cap-voice'}">${icon(isR ? 'camera' : 'mic', 'ic-xs')}${isR ? 'Scan again' : 'Speak again'}</button><button class="link-sm" type="button" data-action="cap-clear">Clear form</button></div>
      </div>`;
    markLooks();
  }
  function markLooks() {
    for (const [f, sel] of Object.entries(LOOK_SEL)) { const el = $(sel); if (el) el.classList.toggle('needs-look', !!(F && F.look && F.look[f])); }
  }
  /** The person has looked at / changed a field that the draft marked for checking. */
  function lookDone(field) {
    if (!F || !F.look || !F.look[field]) return;
    delete F.look[field];
    markLooks();
    const li = $(`#f-draft .dc[data-f="${field}"]`);
    if (li) { li.className = 'dc dc--done'; li.querySelector('svg').innerHTML = ICONS.check; }
  }

  /* ----- voice */
  function openVoice(autoStart) {
    if (!F) return;
    const el = openSheet(`<div class="voice">
        <h2 class="dlg-title">Say the transaction</h2>
        <p class="voice-hint">For example “Beli kopi 25 ribu pakai GoPay”, “Gaji masuk ke Mandiri 25 juta”, or “Top up GoPay 200 ribu dari BCA kemarin”.</p>
        ${SR ? `<button class="mic" type="button" id="v-mic" data-action="v-mic" aria-label="Start listening" aria-pressed="false">${icon('mic')}</button>
          <p class="voice-status" id="v-status" role="status">Tap the microphone and speak</p>`
        : '<p class="voice-status is-warn" id="v-status" role="status">Voice input isn’t available in this browser. Type it below, or use your keyboard’s microphone.</p>'}
        <textarea class="input voice-text" id="v-text" rows="2" maxlength="300" placeholder="Or type it here" autocomplete="off"></textarea>
        <div class="voice-preview" id="v-preview" aria-live="polite"></div>
        <div class="dlg-actions"><button class="btn btn-ghost" type="button" data-action="sheet-close">Cancel</button>
          <button class="btn btn-primary" type="button" data-action="v-fill" id="v-fill" disabled>Fill form</button></div>
      </div>`, { dialog: true, layerCls: 'layer--voice', onClose: stopListening });
    $('#v-text', el).addEventListener('input', (e) => voicePreview(e.target.value));
    if (SR && autoStart) startListening();
  }
  function setVoiceStatus(msg, warn) { const s = $('#v-status'); if (s) { s.textContent = msg; s.classList.toggle('is-warn', !!warn); } }
  function setMic(on) { const m = $('#v-mic'); if (m) { m.classList.toggle('is-on', on); m.setAttribute('aria-pressed', String(on)); m.setAttribute('aria-label', on ? 'Stop listening' : 'Start listening'); } }
  function voicePreview(txt) {
    const box = $('#v-preview'), btn = $('#v-fill');
    if (btn) btn.disabled = !txt.trim();
    if (!box) return;
    if (!txt.trim()) { box.innerHTML = ''; return; }
    const d = window.PFCapture.parseVoice(txt, captureCtx());
    const bits = [
      d.amount > 0 ? `<b>${esc(rp(d.amount))}</b>` : '<span class="vp-miss">no amount yet</span>',
      esc(TYPE_LABEL[d.type] || d.type),
      d.type === T_TR ? esc(`${d.account || '?'} to ${d.toAccount || '?'}`) : d.account ? esc(d.account) : '',
      d.category ? esc(d.category) : '',
      d.date !== today() ? esc(fmtD(d.date, { dow: true })) : '',
    ].filter(Boolean);
    box.innerHTML = bits.map((b) => `<span class="vp">${b}</span>`).join('');
  }
  function startListening() {
    if (!SR) return;
    if (!DEMO && !navigator.onLine) { setVoiceStatus(VOICE_ERR.network, true); return; }
    stopListening();
    const rec = new SR();
    rec.lang = 'id-ID'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let failed = false;
    rec.onstart = () => { setMic(true); setVoiceStatus('Listening… speak now'); };
    rec.onresult = (e) => {
      let txt = '';
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      const ta = $('#v-text');
      if (ta) { ta.value = txt.trim(); voicePreview(ta.value); }
    };
    rec.onerror = (e) => { if (e.error === 'aborted') return; failed = true; setVoiceStatus(VOICE_ERR[e.error] || 'Voice input stopped. Try again or type it below.', true); };
    rec.onend = () => {
      if (rec.cancelled) return;
      if (REC === rec) REC = null;
      setMic(false);
      const ta = $('#v-text');
      const txt = ta ? ta.value.trim() : '';
      if (failed) return;
      if (!txt) { setVoiceStatus('Didn’t catch that. Tap the microphone and try again.', true); return; }
      const dr = window.PFCapture.parseVoice(txt, captureCtx());
      if (dr.amount > 0) { closeSheet(); applyDraft(dr); return; }
      setVoiceStatus('No amount heard. Say it again, or add it to the text and tap Fill form.', true);
    };
    REC = rec;
    try { rec.start(); } catch (e) { REC = null; setVoiceStatus('Couldn’t start the microphone. Tap it to try again.', true); }
  }
  function stopListening() { if (REC) { const r = REC; REC = null; r.cancelled = true; try { r.abort(); } catch (e) { /* already stopped */ } } }

  /* ----- receipt */
  function openReceiptPick() {
    if (!F) return;
    if (!DEMO && !navigator.onLine) { toast('Reading a receipt needs a connection.', 'error'); return; }
    openSheet(`<h2 class="dlg-title">Scan a receipt</h2>
      <div class="dlg-body">The photo is saved in your Google Drive (folder “MonMa – Struk”) and read by Google’s text recognition. You check the details before anything is saved.<br><br>For the best result: lay it flat, fill the frame, avoid shadows, and hold the phone upright.</div>
      <div class="pick-row"><button class="pick-btn" type="button" data-action="cap-take">${icon('camera')}<span>Take a photo</span></button>
        <button class="pick-btn" type="button" data-action="cap-pick">${icon('image')}<span>Choose a photo</span></button></div>
      <div class="dlg-actions dlg-actions--one"><button class="btn btn-ghost" type="button" data-action="sheet-close">Cancel</button></div>`, { dialog: true });
  }
  function pickImage(useCamera) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    if (useCamera) inp.setAttribute('capture', 'environment');
    inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; if (f) onReceiptFile(f); });
    inp.click();
  }
  /** Phone photos are 3–12 MB. Google Drive's OCR wants sharp text and at most 2 MB, so aim just under that. */
  const OCR_MAX_BYTES = 1.9 * 1024 * 1024;
  async function shrinkImage(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
      src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    }
    const w0 = src.width, h0 = src.height;
    const k = Math.min(1, 3400 / Math.max(w0, h0), 1900 / Math.min(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
    if (src.close) src.close();
    return Object.assign(await encodeForOcr(c), { canvas: c });
  }
  async function encodeForOcr(canvas) {
    let c = canvas, blob = null;
    for (const [q, k] of [[0.9, 1], [0.8, 1], [0.7, 1], [0.75, 0.75], [0.7, 0.55]]) {
      if (k < 1) { c = document.createElement('canvas'); c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, c.width, c.height); }
      blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
      if (!blob) throw new Error('encode');
      if (blob.size <= OCR_MAX_BYTES) break;
    }
    const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
    return { b64, mime: 'image/jpeg', url: URL.createObjectURL(blob), size: blob.size };
  }
  /** Second reading: grey, shadows evened out, faded thermal print darkened; sideways photos turned upright. */
  async function cleanForOcr(canvas, turn) {
    const w = turn ? canvas.height : canvas.width, h = turn ? canvas.width : canvas.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (turn) { g.translate(w, 0); g.rotate(Math.PI / 2); }
    g.drawImage(canvas, 0, 0);
    if (turn) g.setTransform(1, 0, 0, 1, 0, 0);
    // paper brightness around each spot: brightest value per small tile, then smoothed by upscaling
    const T = Math.max(12, Math.round(Math.min(w, h) / 45));
    const tw = Math.ceil(w / T), th = Math.ceil(h / T);
    const im = g.getImageData(0, 0, w, h), d = im.data, n = w * h;
    const grey = new Uint8ClampedArray(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) grey[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
    const bg = new Float32Array(tw * th), hist = new Uint32Array(256);
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      hist.fill(0); let cnt = 0;
      for (let y = ty * T; y < Math.min(h, (ty + 1) * T); y++) for (let x = tx * T; x < Math.min(w, (tx + 1) * T); x++) { hist[grey[y * w + x]]++; cnt++; }
      let left = cnt * 0.15, v = 255; while (v > 0 && (left -= hist[v]) > 0) v--;
      bg[ty * tw + tx] = Math.max(40, v);
    }
    const at = (x, y) => bg[Math.min(th - 1, Math.max(0, y)) * tw + Math.min(tw - 1, Math.max(0, x))];
    for (let y = 0; y < h; y++) {
      const fy = y / T - 0.5, y0 = Math.floor(fy), ry = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = x / T - 0.5, x0 = Math.floor(fx), rx = fx - x0;
        const b = (at(x0, y0) * (1 - rx) + at(x0 + 1, y0) * rx) * (1 - ry) + (at(x0, y0 + 1) * (1 - rx) + at(x0 + 1, y0 + 1) * rx) * ry;
        const r = Math.min(1, grey[y * w + x] / b);                 // 1 = paper
        const v = r > 0.92 ? 255 : 255 * Math.pow(r / 0.92, 2.2);     // deepen faint print
        const p = (y * w + x) * 4; d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    return encodeForOcr(c);
  }
  function setReceipt(rc, thumb) {
    if (!F) return;
    if (F.receipt && F.receipt.id !== rc.id) discardReceipt(F.receipt);
    if (F.receiptThumb && F.receiptThumb !== thumb) URL.revokeObjectURL(F.receiptThumb);
    F.receipt = rc; F.receiptThumb = thumb;
  }
  /** A photo you didn't keep goes to the Drive trash (best effort). */
  function discardReceipt(rc) { if (rc && rc.id) api('discardReceipt', { id: rc.id }).catch(() => { /* stays in the folder; harmless */ }); }
  async function onReceiptFile(file) {
    if (!F) return;
    if (!/^image\//.test(file.type || 'image/')) { toast('Choose a photo (JPG or PNG).', 'error'); return; }
    const token = {};
    SCAN = token;
    const el = openSheet(`<div class="scan"><div class="scan-img"><img id="scan-img" alt="Your receipt"></div>
        <p class="scan-t"><span class="spin" aria-hidden="true"></span>Reading your receipt…</p><p class="scan-s">Usually 5–25 seconds.</p>
        <div class="dlg-actions dlg-actions--one"><button class="btn btn-ghost" type="button" data-action="sheet-close">Cancel</button></div></div>`,
    { dialog: true, onClose: () => { if (SCAN === token) SCAN = null; } });
    let img;
    try { img = await shrinkImage(file); } catch (e) {
      if (SCAN === token) { SCAN = null; closeSheet(); }
      toast('This photo couldn’t be opened. Try another one.', 'error'); return;
    }
    const im = $('#scan-img', el); if (im) im.src = img.url;
    try {
      const PC = window.PFCapture;
      let saved = null, reason = '';
      const texts = [];
      try {
        const res = await api('scanReceipt', { image: img.b64, mime: img.mime });
        saved = res.receipt; texts.push(res.text);
      } catch (e) {
        if (e.code !== 'OCR' || !(e.data && e.data.receipt)) throw e;
        saved = e.data.receipt; reason = e.data.reason || '';           // photo is safe; the second reading may still work
      }
      const alive = () => SCAN === token && F;
      if (alive() && (!texts.length || PC.receiptIsWeak(PC.parseReceipt(texts[0], captureCtx())))) {
        const t = $('.scan-t', el); if (t) t.lastChild.textContent = 'Reading once more, with clearer contrast…';
        try {
          const few = !texts.length || (texts[0].match(/\d[.,]\d{3}/g) || []).length < 2;
          const clean = await cleanForOcr(img.canvas, few && img.canvas.width > img.canvas.height * 1.15);
          URL.revokeObjectURL(clean.url);
          const again = await api('rereadReceipt', { image: clean.b64, mime: clean.mime });
          texts.push(again.text);
        } catch (e) { if (!texts.length) reason = (e.data && e.data.reason) || reason || e.message; }
      }
      img.canvas = null;
      if (!alive()) { discardReceipt(saved); URL.revokeObjectURL(img.url); return; } // cancelled
      if (!texts.length) throw apiError('The text couldn’t be read', 'OCR', { receipt: saved, reason });
      SCAN = null; closeSheet();
      setReceipt(saved, img.url);
      applyDraft(Object.assign(PC.bestReceipt(texts, captureCtx()), { raw: texts.join('\n\n----- 2nd reading -----\n') }));
    } catch (e) {
      const mine = SCAN === token && F;
      const rc = e.data && e.data.receipt;
      if (!mine) { if (rc) discardReceipt(rc); URL.revokeObjectURL(img.url); return; }
      SCAN = null; closeSheet();
      if (e.code === 'OCR' && rc) {
        setReceipt(rc, img.url);
        F.draft = { source: 'receipt', checks: [{ field: 'amount', status: 'missing', note: 'The text couldn’t be read. The photo is attached, so fill in the details.' }], raw: e.data.reason ? 'Google’s answer: ' + e.data.reason : '' };
        F.look = { amount: 'missing' };
        $('#form').classList.remove('pad-hidden');
        renderDraft();
        return;
      }
      URL.revokeObjectURL(img.url);
      if (e.code === 'SETUP') {
        await confirmDialog({ title: 'Turn on receipts first', body: 'In the Apps Script editor: <b>Services (+)</b> → <b>Drive API</b> → Add. Run <b>checkReceiptSetup</b> once and allow <b>every</b> permission. Then <b>Deploy → Manage deployments → Edit → Version: New version → Deploy</b>.' + (e.data && e.data.reason ? `<br><br><small>Google’s answer: ${esc(e.data.reason)}</small>` : ''), ok: 'OK', cancel: 'Close' });
        return;
      }
      if (e.code === 'BAD_REQUEST' && /unknown action/i.test(e.message || '')) {
        await confirmDialog({ title: 'Update Code.gs first', body: 'Scanning receipts needs Code.gs version 1.2.1 in Apps Script, plus the Drive API service. Paste it, then Deploy → Manage deployments → Edit → Version: New version → Deploy. The Web App URL stays the same.', ok: 'OK', cancel: 'Close' });
        return;
      }
      if (e.code === 'NETWORK') { toast('No connection, or the server took too long. Try again.', 'error'); return; }
      toast(e.message || 'Couldn’t read the receipt', 'error');
    }
  }
  function openReceiptPhoto() {
    if (!F || !F.receiptThumb) return;
    openSheet(`<div class="photo-view"><div class="photo-top"><h2 class="dlg-title">Receipt</h2><button class="icon-btn" type="button" data-action="sheet-close" aria-label="Close">${icon('x')}</button></div>
      <img src="${F.receiptThumb}" alt="Receipt photo">
      ${F.receipt && F.receipt.url ? `<a class="link-sm" href="${esc(F.receipt.url)}" target="_blank" rel="noopener">${icon('receipt', 'ic-xs')}Open in Google Drive</a>` : ''}</div>`);
  }

  /* ============================================================= SETTINGS */
  function cycleNote() {
    const s = prefs.cycleStart;
    if (s === 1) return 'Calendar month, 1st to last day';
    return `Day ${s} to day ${s - 1} of the next month`;
  }
  function openSettings() {
    const m = (S.data && S.data.meta) || {}, sec = m.security || {};
    const tzWarn = m.timeZone && m.timeZone !== 'Asia/Jakarta';
    openSheet(`<h2 class="sheet-title">Settings</h2>
      <h3 class="set-h">Appearance</h3>
      <div class="set-group set-group--pad">${seg('theme', 'set-theme', [['auto', 'Automatic', icon('auto', 'ic-xs')], ['light', 'Light', icon('sun', 'ic-xs')], ['dark', 'Dark', icon('moon', 'ic-xs')]], prefs.theme || 'auto', 'Theme')}<small>Automatic follows the light or dark setting of this device.</small></div>
      <h3 class="set-h">Preferences</h3>
      <div class="set-group">
        <label class="set-row"><span><b>Pay cycle starts on</b><small id="cyc-note">${esc(cycleNote())}</small></span>
          <select class="select" data-change="set-cycle" aria-label="Pay cycle starts on">${Array.from({ length: 28 }, (_, i) => i + 1).map((d) => `<option value="${d}" ${d === prefs.cycleStart ? 'selected' : ''}>Day ${d}</option>`).join('')}</select></label>
        <label class="set-row"><span><b>Your name</b><small>Shown in the greeting</small></span><input class="input input--sm" data-change="set-name" value="${esc(prefs.name)}" maxlength="24" aria-label="Your name"></label>
        <label class="set-row"><span><b>Auto-lock</b><small>After the app is in the background</small></span>
          <select class="select" data-change="set-autolock" aria-label="Auto-lock">${[1, 5, 15, 30].map((n) => `<option value="${n}" ${n === prefs.autoLock ? 'selected' : ''}>${n} min</option>`).join('')}</select></label>
      </div>
      <h3 class="set-h">Spreadsheet</h3>
      <div class="set-group">
        <div class="set-row"><span><b>${esc(m.spreadsheet || 'Not connected yet')}</b><small>${esc(syncText())}</small></span><button class="btn btn-ghost btn-sm" type="button" data-action="set-sync">Sync now</button></div>
        ${tzWarn ? `<div class="set-note">${icon('alert', 'ic-sm')}<span>Spreadsheet time zone is <b>${esc(m.timeZone)}</b>. Set it to <b>(GMT+07:00) Jakarta</b> in Google Sheets → File → Settings so formulas like TODAY() follow your day.</span></div>` : ''}
      </div>
      <h3 class="set-h">Security</h3>
      <div class="set-group">
        <button class="set-row" type="button" data-action="set-changepin"><span><b>Change PIN</b></span>${icon('chevron')}</button>
        <button class="set-row" type="button" data-action="set-lock"><span><b>Lock now</b></span>${icon('lock')}</button>
        <div class="set-row"><span><b>Server security log</b><small>${NF.format(sec.failedAttempts || 0)} failed key ${sec.failedAttempts === 1 ? 'attempt' : 'attempts'}${sec.lastFailedAt ? `, last ${esc(fmtStamp(sec.lastFailedAt))}` : ''}</small></span></div>
        <button class="set-row danger" type="button" data-action="set-remove"><span><b>Remove from this device</b><small>Deletes the saved key, PIN and offline copy here. Your spreadsheet is not touched.</small></span></button>
      </div>
      <p class="about">MonMa ${APP_VERSION}${DEMO ? ', demo mode with sample data' : ''}</p>`);
  }
  function openCustomPeriod() {
    const r = cycleRangeOf(today());
    const from = S.period.from || r.from, to = S.period.to || today();
    openSheet(`<h2 class="sheet-title">Custom period</h2>
      <div class="field-row"><label class="field"><span>From</span><input class="input" type="date" id="cp-from" value="${from}"></label>
      <label class="field"><span>To</span><input class="input" type="date" id="cp-to" value="${to}"></label></div>
      <p class="f-err" id="cp-err"></p>
      <div class="sheet-actions"><button class="btn btn-ghost" type="button" data-action="sheet-close">Cancel</button><button class="btn btn-primary" type="button" data-action="cp-apply">Apply</button></div>`);
  }

  /* ============================================================ GATE (PIN) */
  const PIN = { mode: 'unlock', value: '', first: '', pendingKey: '', busy: false };
  function renderGate() {
    destroyCharts(); applyTheme(); syncGuard();
    const app = $('#app');
    const g = S.gate;
    if (g === 'config') {
      app.innerHTML = `<div class="gate"><div class="gate-sky" aria-hidden="true"><i></i><i></i></div><div class="gate-mark">${logoSVG()}<b>MonMa</b></div><h1>One more step</h1>
        <p>Open <b>config.js</b> and paste your Apps Script Web App URL into <b>API_URL</b>, then upload it again. Use <b>'DEMO'</b> to try the app with sample data.</p></div>`;
      return;
    }
    if (g === 'key' || g === 'rekey') {
      app.innerHTML = `<div class="gate"><div class="gate-sky" aria-hidden="true"><i></i><i></i></div><div class="gate-mark">${logoSVG()}<b>MonMa</b></div>
        <h1>${g === 'rekey' ? 'Enter your new access key' : 'Connect your spreadsheet'}</h1>
        <p>${DEMO ? 'Demo mode: type <b>DEMO</b> to explore with sample data.' : 'Enter the access key shown when you ran <b>setup</b> in Apps Script (or from the spreadsheet menu PF Tracker → Create / reset access key).'}</p>
        <input class="input keyfield" id="key-input" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${DEMO ? 'DEMO' : 'XXXXX-XXXXX-XXXXX-XXXXX'}" maxlength="23" aria-label="Access key">
        <p class="pin-msg" id="key-msg" role="alert"></p>
        <button class="btn btn-primary" type="button" data-action="key-connect">Connect</button>
        <p class="gate-foot">The key is stored encrypted on this device and protected by your PIN.</p></div>`;
      setTimeout(() => { const i = $('#key-input'); if (i) i.focus(); }, 60);
      return;
    }
    const titles = {
      unlock: ['Enter your PIN', 'MonMa is locked.'],
      create: ['Create a 6-digit PIN', 'You’ll use it to open MonMa on this device.'],
      confirm: ['Enter the PIN again', 'Just to be sure.'],
      'change-old': ['Enter your current PIN', 'Then choose a new one.'],
      'change-new': ['Choose a new PIN', '6 digits.'],
      'change-confirm': ['Enter the new PIN again', 'Just to be sure.'],
    };
    const [title, sub] = titles[PIN.mode];
    const changing = PIN.mode.startsWith('change');
    app.innerHTML = `<div class="gate"><div class="gate-sky" aria-hidden="true"><i></i><i></i></div><div class="gate-mark">${logoSVG()}<b>MonMa</b></div><h1>${title}</h1><p>${sub}</p>
      <div class="pin-dots ${PIN.busy ? 'is-busy' : ''}" id="pin-dots" aria-label="PIN entered: ${PIN.value.length} of ${PIN_LEN}">${Array.from({ length: PIN_LEN }, (_, i) => `<i class="${i < PIN.value.length ? 'on' : ''}"></i>`).join('')}</div>
      <p class="pin-msg" id="pin-msg" role="alert"></p>
      <div class="pinpad">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => `<button class="pinkey" type="button" data-action="pin-key" data-k="${k}">${k}</button>`).join('')}
        ${changing ? '<button class="pinkey pinkey--ghost" type="button" data-action="pin-cancel" style="font-size:15px">Cancel</button>' : '<span></span>'}
        <button class="pinkey" type="button" data-action="pin-key" data-k="0">0</button>
        <button class="pinkey pinkey--ghost" type="button" data-action="pin-key" data-k="back" aria-label="Delete">${icon('backspace')}</button></div>
      ${PIN.mode === 'unlock' ? '<button class="link-btn" type="button" data-action="pin-forgot">Forgot PIN?</button>' : ''}</div>`;
  }
  function updateDots() {
    const dots = $('#pin-dots'); if (!dots) return;
    $$('i', dots).forEach((d, i) => d.classList.toggle('on', i < PIN.value.length));
    dots.classList.toggle('is-busy', PIN.busy);
  }
  function pinError(msg) {
    PIN.value = ''; updateDots();
    const m = $('#pin-msg'); if (m) m.textContent = msg;
    const dots = $('#pin-dots'); if (dots) { dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); }
    if (navigator.vibrate) navigator.vibrate(60);
  }
  async function pressPin(k) {
    if (PIN.busy) return;
    const m = $('#pin-msg'); if (m && PIN.value.length === 0 && k !== 'back') m.textContent = '';
    if (k === 'back') { PIN.value = PIN.value.slice(0, -1); updateDots(); return; }
    if (PIN.value.length >= PIN_LEN) return;
    PIN.value += k; updateDots();
    if (PIN.value.length === PIN_LEN) {
      const pin = PIN.value;
      PIN.busy = true; updateDots();
      try { await onPinComplete(pin); } finally { PIN.busy = false; updateDots(); }
    }
  }
  async function onPinComplete(pin) {
    switch (PIN.mode) {
      case 'unlock': return tryUnlock(pin);
      case 'create': PIN.first = pin; PIN.value = ''; PIN.mode = 'confirm'; return renderGate();
      case 'confirm':
        if (pin !== PIN.first) { PIN.mode = 'create'; PIN.first = ''; renderGate(); return pinError('The PINs didn’t match. Create it again.'); }
        return createVault(pin, PIN.pendingKey);
      case 'change-old': {
        const vault = JSON.parse(store.get(LS.vault) || 'null');
        try { await unseal(await deriveKey(pin, unb64(vault.salt)), vault.box); } catch (e) { return pinError('That’s not your current PIN.'); }
        PIN.mode = 'change-new'; PIN.value = ''; return renderGate();
      }
      case 'change-new': PIN.first = pin; PIN.value = ''; PIN.mode = 'change-confirm'; return renderGate();
      case 'change-confirm':
        if (pin !== PIN.first) { PIN.mode = 'change-new'; PIN.first = ''; renderGate(); return pinError('The PINs didn’t match. Choose the new PIN again.'); }
        await rekeyVault(pin);
        S.gate = null; PIN.value = ''; render(); toast('PIN changed', 'success');
        return undefined;
      default: return undefined;
    }
  }
  async function createVault(pin, accessKey) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(pin, salt);
    store.set(LS.vault, JSON.stringify({ v: 1, salt: b64(salt), box: await seal(key, { accessKey }) }));
    store.del(LS.fails); store.del(LS.cache); store.del(LS.outbox);
    Object.assign(S, { cryptoKey: key, accessKey, unlocked: true, gate: null, data: null, outbox: [] }); window.scrollTo(0, 0);
    PIN.value = ''; PIN.first = ''; PIN.pendingKey = '';
    invalidate(); render(); sync({ silent: true }).then(() => { if (S.data) toast('Connected to your spreadsheet', 'success'); });
  }
  async function rekeyVault(newPin) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(newPin, salt);
    store.set(LS.vault, JSON.stringify({ v: 1, salt: b64(salt), box: await seal(key, { accessKey: S.accessKey }) }));
    S.cryptoKey = key;
    await saveCache(); await saveOutbox();
  }
  async function tryUnlock(pin) {
    const vault = JSON.parse(store.get(LS.vault) || 'null');
    if (!vault) { S.gate = 'key'; return renderGate(); }
    let key, secret;
    try { key = await deriveKey(pin, unb64(vault.salt)); secret = await unseal(key, vault.box); } catch (e) {
      const fails = Number(store.get(LS.fails) || 0) + 1;
      store.set(LS.fails, String(fails));
      if (fails >= PIN_MAX_FAILS) {
        wipeLocal();
        S.gate = 'key'; renderGate();
        toast('Too many wrong PINs. MonMa was reset on this phone. Enter your access key to set it up again.', 'error', { duration: 9000 });
        return undefined;
      }
      const left = PIN_MAX_FAILS - fails;
      return pinError(left <= 3 ? `Wrong PIN. ${plural(left, 'try', 'tries')} left before the app resets.` : 'Wrong PIN. Try again.');
    }
    store.del(LS.fails);
    Object.assign(S, { cryptoKey: key, accessKey: secret.accessKey, unlocked: true, gate: null }); window.scrollTo(0, 0);
    PIN.value = '';
    await loadCache(); await loadOutbox();
    render();
    if (S.startAdd) {
      const how = S.startAdd; S.startAdd = false; openForm();
      if (how === 'voice') openVoice(true); else if (how === 'receipt') openReceiptPick();
    }
    sync({ silent: true });
    return undefined;
  }
  function lock() {
    if (!S.unlocked) return;
    closeAllSheets(); destroyCharts();
    Object.assign(S, { unlocked: false, cryptoKey: null, accessKey: null, data: null, outbox: [], gate: 'pin' });
    invalidate();
    PIN.mode = 'unlock'; PIN.value = '';
    renderGate();
  }
  function wipeLocal() { [LS.vault, LS.cache, LS.outbox, LS.fails].forEach((k) => store.del(k)); }

  async function connectKey(btn) {
    const input = $('#key-input'), msg = $('#key-msg');
    const raw = (input.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!DEMO && raw.length !== 20) { msg.textContent = 'The key has 20 characters (4 groups of 5).'; return; }
    if (DEMO && !raw) { msg.textContent = 'Type DEMO to continue.'; return; }
    const key = DEMO ? raw : raw.match(/.{5}/g).join('-');
    msg.textContent = ''; setBusy(btn, true);
    try {
      await api('ping', {}, key);
      if (S.gate === 'rekey' && S.cryptoKey) {
        const vault = JSON.parse(store.get(LS.vault));
        vault.box = await seal(S.cryptoKey, { accessKey: key });
        store.set(LS.vault, JSON.stringify(vault));
        S.accessKey = key; S.gate = null; S.unlocked = true;
        render(); toast('Access key updated', 'success'); sync({ silent: true });
        return;
      }
      PIN.pendingKey = key; PIN.mode = 'create'; PIN.value = ''; S.gate = 'pin';
      renderGate();
    } catch (e) {
      msg.textContent = e.code === 'UNAUTHORIZED' ? 'This key isn’t valid. Check for typos, or create a new key from the spreadsheet menu PF Tracker.'
        : e.code === 'NETWORK' ? 'Can’t reach the server. Check your connection and the API_URL in config.js.' : e.message;
    } finally { setBusy(btn, false); }
  }

  /* =============================================================== ACTIONS */
  const ACTIONS = {
    'add': () => openForm(),
    'sync': () => sync(),
    'settings': () => openSettings(),
    'sheet-close': () => closeSheet(),
    'bal': () => toggleBalances(),
    'theme': (el) => {
      setTheme(themeNow() === 'dark' ? 'light' : 'dark', el);
      if (!prefs.themeHint) { prefs.themeHint = 1; savePrefs(); toast('Theme saved. To follow this device again, choose Automatic in Settings.', 'info', { duration: 4500 }); }
    },
    'set-theme': (el) => { setSeg(el.closest('.seg'), el.dataset.v); setTheme(el.dataset.v, el); },
    'left-how': () => openLeftHow(),
    'period': (el) => {
      if (el.dataset.v === 'custom') return openCustomPeriod();
      S.period.mode = el.dataset.v; render();
      return undefined;
    },
    'cp-apply': () => {
      const from = $('#cp-from').value, to = $('#cp-to').value;
      if (!from || !to) { $('#cp-err').textContent = 'Pick both dates.'; return; }
      if (from > to) { $('#cp-err').textContent = '“From” must be on or before “To”.'; return; }
      S.period = { mode: 'custom', from, to }; closeSheet(); render();
    },
    'trend': (el) => { S.trend = el.dataset.v; render(); },
    'pareto-by': (el) => { prefs.paretoBy = el.dataset.v; savePrefs(); render(); },
    'par-more': () => { S.parAll = !S.parAll; render(); },
    'cat-more': () => { S.catAll = !S.catAll; render(); },
    'sch-more': () => { S.schAll = !S.schAll; render(); },
    'bud-more': () => { S.budAll = !S.budAll; render(); },
    'bd-open': (el) => openBudget(el.dataset.cat),
    'bd-goto': (el) => { S.bopen = el.dataset.cat; go('budget'); },
    'bd-how': () => openPlanHow(),
    'bd-step': (el) => { const st = (analytics() || {}).BP ? analytics().BP.step : 50000, cur = bdraft()[el.dataset.cat] || 0; bdSet(el.dataset.cat, Number(el.dataset.dir) > 0 ? Math.floor(cur / st) * st + st : Math.ceil(cur / st) * st - st); },
    'bd-use': (el) => { const r = analytics().BP.rows.find((x) => x.category === el.dataset.cat); if (r) bdSet(r.category, r.proposed); },
    'bd-use-all': () => { const D = bdraft(); analytics().BP.rows.forEach((r) => { D[r.category] = r.proposed; }); patchBudget(Object.keys(D)); toast('All suggestions are in your plan. Review them, then save.', 'info'); },
    'bd-reset': () => { S.bdraft = null; patchBudget(S.data.budgets.map((b) => b.category)); },
    'bd-save': (el) => saveBudgets(el),
    'proj-how': () => openProjectionHow(),
    'rec-more': () => { S.recAll = !S.recAll; render(); },
    'rec-open': (el) => { Object.assign(S.hist, { q: el.dataset.q || '', type: el.dataset.t || 'all', cat: '', acc: '', from: '', to: '', limit: 60 }); go('history'); },
    'cat-drill': (el) => {
      const P = el.dataset.cycle ? cycleRangeOf(today()) : periodRange();
      Object.assign(S.hist, { q: '', type: T_OUT, cat: el.dataset.cat, acc: '', from: P.from, to: P.to, limit: 60 });
      go('history');
    },
    'acc-open': (el) => { Object.assign(S.hist, { q: '', type: 'all', cat: '', acc: el.dataset.name, from: '', to: '', limit: 60 }); go('history'); },
    'tx-open': (el) => openTx(el.dataset.id),
    'tx-edit': () => { const t = DETAIL; if (t) openForm(t); },
    'tx-delete': (el) => { if (DETAIL) deleteTx(DETAIL, el); },
    'tx-discard': (el) => { if (DETAIL) deleteTx(DETAIL, el); },
    'tx-retry': async () => {
      const item = DETAIL && S.outbox.find((o) => o.id === DETAIL.id);
      if (!item) return;
      item.status = 'pending'; item.error = '';
      closeAllSheets();
      await flushOutbox();
      const still = S.outbox.find((o) => o.id === item.id);
      if (!still) toast('Saved to your spreadsheet', 'success');
      else if (still.status === 'failed') toast(`Couldn’t save: ${still.error}`, 'error');
    },
    'outbox-retry': async () => { const n = await flushOutbox(); if (n) toast(`${plural(n, 'entry', 'entries')} synced`, 'success'); else if (S.outbox.length) toast('Still can’t reach the server. Will retry automatically.', 'error'); },
    'outbox-review': () => { Object.assign(S.hist, { q: '', type: 'all', cat: '', acc: '', from: '', to: '' }); go('history'); },
    // history
    'h-type': (el) => { S.hist.type = el.dataset.v; S.hist.limit = 60; setSeg(el.closest('.seg'), el.dataset.v); renderHistResults(); },
    'h-filter': () => openHistFilter(),
    'h-clear': (el) => { const k = el.dataset.k; if (k === 'dates') { S.hist.from = ''; S.hist.to = ''; } else S.hist[k] = ''; render(); },
    'h-reset': () => { Object.assign(S.hist, { q: '', type: 'all', cat: '', acc: '', from: '', to: '', limit: 60 }); render(); },
    'h-more': () => { S.hist.limit += 60; renderHistResults(); },
    'hf-quick': (el) => {
      const v = el.dataset.v, t = today();
      let from = '', to = '';
      if (v === 'month') { const r = cycleRangeOf(t); from = r.from; to = r.to; }
      if (v === 'last') { const r = cycleRangeOf(addDays(cycleRangeOf(t).from, -1)); from = r.from; to = r.to; }
      if (v === '7') { from = addDays(t, -6); to = t; }
      $('#hf-from').value = from; $('#hf-to').value = to;
    },
    'hf-reset': () => { $('#hf-cat').value = ''; $('#hf-acc').value = ''; $('#hf-from').value = ''; $('#hf-to').value = ''; },
    'hf-apply': () => {
      const from = $('#hf-from').value, to = $('#hf-to').value;
      if (from && to && from > to) { $('#hf-err').textContent = '“From” must be on or before “To”.'; return; }
      Object.assign(S.hist, { cat: $('#hf-cat').value, acc: $('#hf-acc').value, from, to, limit: 60 });
      closeSheet(); render();
    },
    // form
    'f-type': (el) => {
      const v = el.dataset.v;
      if (v === F.type) return;
      F.type = v;
      const cats = S.data.categories;
      if (v === T_TR) F.category = '';
      else if (!F.catTouched || !cats.all.includes(F.category)) F.category = '';
      if (!F.accTouched) F.account = prefs.lastAcc[v] || topAccounts(v)[0] || F.account;
      if (v === T_TR && !F.to) F.to = prefs.lastTo && prefs.lastTo !== F.account ? prefs.lastTo : '';
      ['cat', 'acc', 'to'].forEach(clearErr);
      renderTypeParts();
    },
    'f-cat': (el) => { F.category = el.dataset.v; F.catTouched = true; renderCats(); clearErr('cat'); lookDone('category'); },
    'f-cat-all': () => { F.catAll = true; renderCats(); const n = $('.cat', $('#f-cats')); if (n) n.focus({ preventScroll: true }); },
    'f-pick': (el) => openPick(el.dataset.v),
    'f-set': (el) => { closeSheet(); setPick(el.dataset.k, el.dataset.v); },
    'f-key': (el) => pressKey(el.dataset.k),
    'f-pad-show': () => { const d = $('#f-desc'); if (d) d.blur(); $('#form').classList.remove('pad-hidden'); },
    'f-save': (el) => submitForm(el),
    // voice & receipt
    'cap-voice': () => openVoice(true),
    'cap-receipt': () => openReceiptPick(),
    'cap-take': () => { closeSheet(); pickImage(true); },
    'cap-pick': () => { closeSheet(); pickImage(false); },
    'cap-photo': () => openReceiptPhoto(),
    'cap-clear': () => { closeSheet(); openForm(); },
    'v-mic': () => { if (REC) { try { REC.stop(); } catch (e) { stopListening(); } } else startListening(); },
    'v-fill': () => {
      const txt = ($('#v-text') || {}).value || '';
      if (!txt.trim()) return;
      stopListening(); closeSheet();
      applyDraft(window.PFCapture.parseVoice(txt, captureCtx()));
    },
    // settings
    'set-sync': () => { closeSheet(); sync(); },
    'set-lock': () => lock(),
    'set-changepin': () => { closeAllSheets(); PIN.mode = 'change-old'; PIN.value = ''; S.gate = 'pin'; renderGate(); },
    'set-remove': async () => {
      const pend = S.outbox.length;
      const ok = await confirmDialog({
        title: 'Remove MonMa from this device?',
        body: `This deletes the saved key, PIN and offline copy on this device. Your spreadsheet is not changed.${pend ? `<br><b>${plural(pend, 'entry hasn’t', 'entries haven’t')} synced yet and will be lost.</b>` : ''}`,
        ok: 'Remove', danger: true,
      });
      if (!ok) return;
      wipeLocal(); closeAllSheets();
      Object.assign(S, { unlocked: false, cryptoKey: null, accessKey: null, data: null, outbox: [], gate: 'key' });
      renderGate();
    },
    // gate
    'pin-key': (el) => pressPin(el.dataset.k),
    'pin-cancel': () => { S.gate = null; PIN.value = ''; render(); },
    'pin-forgot': async () => {
      const ok = await confirmDialog({
        title: 'Reset MonMa on this device?',
        body: 'You’ll need your access key to set it up again. Entries that haven’t synced yet will be lost. Your spreadsheet is not changed.',
        ok: 'Reset', danger: true,
      });
      if (!ok) return;
      wipeLocal(); S.gate = 'key'; renderGate();
    },
    'key-connect': (el) => connectKey(el),
  };

  function onClick(e) {
    const nav = e.target.closest('[data-nav]');
    if (nav) { go(nav.dataset.nav); return; }
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = ACTIONS[el.dataset.action];
    if (fn) fn(el, e);
  }
  function onChange(e) {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const v = el.value;
    switch (el.dataset.change) {
      case 'f-date-pick': if (v) { closeSheet(); setPick('date', v); } break;
      case 'set-cycle': prefs.cycleStart = Number(v); savePrefs(); $('#cyc-note').textContent = cycleNote(); render(); break;
      case 'set-name': prefs.name = v.trim().slice(0, 24); savePrefs(); render(); break;
      case 'set-autolock': prefs.autoLock = Number(v); savePrefs(); break;
      case 'bd-input': bdSet(el.dataset.cat, String(v).replace(/[^\d]/g, '')); break;
      default: break;
    }
  }
  let searchTimer = null;
  function onInput(e) {
    if (e.target.id === 'h-q') {
      S.hist.q = e.target.value; S.hist.limit = 60;
      clearTimeout(searchTimer); searchTimer = setTimeout(renderHistResults, 120);
    } else if (e.target.id === 'key-input' && !DEMO) {
      const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
      e.target.value = (raw.match(/.{1,5}/g) || []).join('-');
    }
  }
  function onKey(e) {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    const typing = /INPUT|SELECT|TEXTAREA/.test(tag);
    if (S.gate === 'pin' && !typing) {
      if (/^\d$/.test(e.key)) pressPin(e.key);
      else if (e.key === 'Backspace') pressPin('back');
      return;
    }
    if (e.key === 'Enter' && e.target.id === 'key-input') { const b = $('[data-action="key-connect"]'); if (b) connectKey(b); return; }
    if (e.key === 'Escape' && SHEETS.length) { closeSheet(); return; }
    if (F && !typing && SHEETS.length && SHEETS[SHEETS.length - 1].el.classList.contains('layer--form')) {
      if (/^\d$/.test(e.key)) { pressKey(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { pressKey('back'); e.preventDefault(); }
      else if (e.key === 'Enter' && tag !== 'BUTTON') { submitForm($('#f-save')); e.preventDefault(); }
    }
  }
  // light feedback under the finger, for the controls you press most
  function onPress(e) {
    const el = e.target.closest && e.target.closest('.key, .pinkey, .step, .fab');
    if (!el || reduced()) return;
    el.classList.remove('is-hit'); void el.offsetWidth; el.classList.add('is-hit');
  }
  function onScroll() { const tb = $('.topbar'); if (tb) tb.classList.toggle('is-stuck', window.scrollY > 4); }

  /* ================================================================== INIT */
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function registerSW() {
    if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (nw) nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('A new version of MonMa is ready', 'info', { action: 'Reload', onAction: () => location.reload(), duration: 10000 });
        });
      });
    }).catch(() => { /* offline support unavailable */ });
  }
  function setupChart() {
    if (!window.Chart) return;
    Chart.defaults.font.family = FONT_STACK;
    Chart.defaults.color = COLORS.axis;
    // redraw charts once the self-hosted font has arrived, so axis labels use it
    if (document.fonts && document.fonts.load) document.fonts.load(`600 12px ${FONT_STACK}`).then(() => { if (S.unlocked) { markNav(); redrawCharts(); } }).catch(() => {});
  }

  async function init() {
    try { history.replaceState({ pf: 0 }, ''); } catch (e) { /* sandboxed */ }
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointermove', onScrub, { passive: true });
    document.addEventListener('pointerdown', (e) => { onPress(e); if (e.target.closest && e.target.closest('.spark')) onScrub({ target: e.target, clientX: e.clientX, type: 'pointermove' }); }, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => document.addEventListener(ev, onScrub, { passive: true }));
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', () => { if ((prefs.theme || 'auto') === 'auto') { applyTheme(); redrawCharts(); } });
    let navTimer = null;
    window.addEventListener('resize', () => { clearTimeout(navTimer); navTimer = setTimeout(markNav, 80); });
    applyTheme();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('online', () => { if (S.unlocked) { render(); sync({ silent: true }); } });
    window.addEventListener('offline', () => { if (S.unlocked) render(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { S.hiddenAt = Date.now(); return; }
      if (!S.unlocked) return;
      if (S.hiddenAt && Date.now() - S.hiddenAt > prefs.autoLock * 60000) { lock(); return; }
      if (Date.now() - S.lastSync > 60000) sync({ silent: true });
    });
    setInterval(setSyncUI, 30000);
    setupChart();
    registerSW();

    if (!window.crypto || !crypto.subtle) {
      $('#app').innerHTML = '<div class="gate"><h1>Secure connection needed</h1><p>Open MonMa from its https:// address.</p></div>';
      return;
    }
    if (DEMO) { try { await loadScript('demo.js'); } catch (e) { /* handled below */ } }
    if (!CFG.API_URL || /PASTE_YOUR/i.test(CFG.API_URL) || (DEMO && !window.PFDemo)) { S.gate = 'config'; renderGate(); return; }

    const params = new URLSearchParams(location.search);
    const addMode = params.get('add');
    if (addMode === '1' || addMode === 'voice' || addMode === 'receipt') { S.startAdd = addMode; try { history.replaceState({ pf: 0 }, '', location.pathname); } catch (e) { /* ignore */ } }

    if (!store.get(LS.vault)) { S.gate = 'key'; renderGate(); return; }
    S.gate = 'pin'; PIN.mode = 'unlock'; renderGate();
  }

  // test hook (harmless in production)
  window.PFApp = { go, setTheme, state: S, prefs, periodRange, summarize, allTx, cycleRangeOf, analytics };
  init();
})();
