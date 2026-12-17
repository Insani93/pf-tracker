/* =====================================================================
 *  MonMa (formerly PF Tracker) — app.js  (v1.3.0)
 *  Mobile-first PWA that reads/writes the "Transaksi" sheet through
 *  the Apps Script API. No build step, no framework.
 * ===================================================================== */
(() => {
  'use strict';

  const APP_VERSION = '1.4.0';
  const CFG = Object.assign(
    { API_URL: '', DISPLAY_NAME: '', DEFAULT_CYCLE_START_DAY: 25, AUTO_LOCK_MINUTES: 5 },
    window.PF_CONFIG || {}
  );
  const DEMO = String(CFG.API_URL || '').trim().toUpperCase() === 'DEMO';

  const T_IN = 'Masuk', T_OUT = 'Keluar', T_TR = 'Transfer';
  const TYPE_LABEL = { [T_IN]: 'Income', [T_OUT]: 'Expense', [T_TR]: 'Transfer' };
  const LS = { vault: 'pf.vault', cache: 'pf.cache', outbox: 'pf.outbox', prefs: 'pf.prefs', fails: 'pf.pinFails' };
  const PIN_LEN = 6, PIN_MAX_FAILS = 10, PBKDF2_ITER = 210000;
  const COLORS = { ink: '#1C1E1D', income: '#2D6A4F', expense: '#1C1E1D', transfer: '#96BCA6', grid: '#EFEBE4', axis: '#6F726E', avg: '#2D6A4F', warn: '#D97757' };
  const FONT_STACK = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  const KIND_ORDER = ['Tabungan', 'Giro', 'Deposito', 'E-Wallet', 'Investasi', 'Dana Pensiun', 'BPJS', 'Kartu Kredit', 'Pinjaman'];
  const KIND_LABEL = { Tabungan: 'Savings', Giro: 'Current accounts', Deposito: 'Time deposits', 'E-Wallet': 'E-wallets', Investasi: 'Investments', 'Dana Pensiun': 'Pension funds', BPJS: 'BPJS', 'Kartu Kredit': 'Credit cards', Pinjaman: 'Loans' };
  const REDUCED_MOTION = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ icons */
  const ICONS = {
    home: '<path d="M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.8H9.2v5.8H5A1.5 1.5 0 0 1 3.5 19z"/>',
    list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.3" cy="6.5" r=".9"/><circle cx="4.3" cy="12" r=".9"/><circle cx="4.3" cy="17.5" r=".9"/>',
    insights: '<path d="M3.5 20.5h17"/><path d="m5 16.5 4.2-4.6 3.4 2.8L19 7.5"/><path d="M14.8 7.5H19v4.2"/>',
    budget: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6.2 5.8"/>',
    back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    wallet: '<path d="M4 7v11a2 2 0 0 0 2 2h13.5v-4.5"/><path d="M19.5 11.5V8H6a2 2 0 0 1 0-4h11.5v4"/><path d="M15.5 14h5v-3h-5a1.5 1.5 0 0 0 0 3z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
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
    clip: '<path d="M16.5 8.5 9.8 15.2a1.9 1.9 0 0 1-2.7-2.7l7.3-7.3a3.3 3.3 0 0 1 4.7 4.7l-7.6 7.6a4.8 4.8 0 0 1-6.8-6.8L11 4.5"/>',
    logo: '<path d="M4 20.5h16"/><path d="m4.5 15.5 4.5-4.5 3.5 3L19.5 7"/><circle cx="19.5" cy="7" r="1.2" fill="currentColor"/>',
  };
  const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  // Type marker: small tactile dot (sage = income, charcoal = expense, light sage = transfer). Labels always accompany it.
  function shape(type) {
    const k = type === 'Masuk' ? 'in' : type === 'Transfer' ? 'tr' : 'out';
    return `<i class="tdot tdot--${k}" aria-hidden="true"></i>`;
  }
  // App mark: MonMa "rising M" (same drawing as the home-screen icon)
  const logoSVG = () => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="MonMa"><defs> <linearGradient id="lgt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#ECE7DF"/></linearGradient> <linearGradient id="lgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4C8669"/><stop offset="1" stop-color="#22513C"/></linearGradient> <filter id="lgf" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="1.4" dy="2.6" stdDeviation="2.2" flood-color="#6B5A3E" flood-opacity=".35"/></filter></defs> <rect width="100" height="100" rx="24" fill="url(#lgt)"/><rect x=".75" y=".75" width="98.5" height="98.5" rx="23.3" fill="none" stroke="#E2DCD2" stroke-width="1.5"/> <g transform="translate(50 50) scale(1) translate(-50 -50)"><g filter="url(#lgf)" fill="none" stroke="url(#lgs)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"> <path d="M25 76V47L47 64L74 33V76"/><path d="M61 30.5L74 28.5L76.5 41.5"/></g> <path d="M25 76V47L47 64L74 33" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(-1.5 -2)"/></g></svg>`;
  function coinMark(size = 54) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 54 54" aria-hidden="true"><defs><linearGradient id="cm-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E7EFEA"/></linearGradient></defs>
      <circle cx="28" cy="29" r="22" fill="#2D6A4F" opacity=".16"/><circle cx="27" cy="27" r="22" fill="url(#cm-g)" stroke="#BDD5C7" stroke-width="1.5"/>
      <text x="27" y="33" text-anchor="middle" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-weight="800" font-size="16" fill="#2D6A4F">Rp</text></svg>`;
  }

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
    if (o.year || d.getFullYear() !== new Date().getFullYear()) s += ` ${d.getFullYear()}`;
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
    { cycleStart: Number(CFG.DEFAULT_CYCLE_START_DAY) || 25, autoLock: Number(CFG.AUTO_LOCK_MINUTES) || 5, name: CFG.DISPLAY_NAME || '', lastAcc: {}, lastTo: '', paretoBy: 'account' },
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
    syncing: false, flushing: false, lastSync: 0, hiddenAt: 0, charts: {}, startAdd: false, recAll: false,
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
    const timer = setTimeout(() => ctrl.abort(), action === 'scanReceipt' ? 90000 : 30000); // receipts: upload + Google OCR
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
      return { mode, from: r.from, to: r.to, prevFrom: p.from, prevTo: p.to, sub: fmtRange(r.from, r.to), prevName: 'last month' };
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
  let guard = false, ignorePop = 0;
  // A history entry per open sheet lets Android's back button close it instead of leaving the app.
  function pushGuard() { if (!guard) { try { history.pushState({ pf: 1 }, ''); guard = true; } catch (e) { /* sandboxed */ } } }
  function dropGuard() { if (guard) { guard = false; ignorePop++; try { history.back(); } catch (e) { ignorePop--; } } }
  window.addEventListener('popstate', () => {
    if (ignorePop > 0) { ignorePop--; return; }
    guard = false;
    if (SHEETS.length) { destroyTopSheet(); if (SHEETS.length) pushGuard(); }
  });
  function openSheet(html, { layerCls = '', onClose, dialog = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = `layer ${dialog ? 'layer--dialog' : ''} ${layerCls}`;
    wrap.innerHTML = `<div class="backdrop" data-action="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true">${dialog || layerCls.includes('form') ? '' : '<div class="grabber"></div>'}${html}</div>`;
    $('#overlay-root').appendChild(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('is-open')));
    SHEETS.push({ el: wrap, onClose });
    document.body.classList.add('no-scroll');
    pushGuard();
    return wrap.querySelector('.sheet');
  }
  function destroyTopSheet() {
    const s = SHEETS.pop();
    if (!s) return;
    s.el.classList.remove('is-open');
    setTimeout(() => s.el.remove(), 280);
    if (s.onClose) s.onClose();
    if (!SHEETS.length) document.body.classList.remove('no-scroll');
  }
  function closeSheet(n = 1) {
    for (let i = 0; i < n && SHEETS.length; i++) destroyTopSheet();
    if (!SHEETS.length) dropGuard();
  }
  const closeAllSheets = () => closeSheet(SHEETS.length);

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

  /* ---------------------------------------------------------------- render */
  const VIEWS = {}; const AFTER = {};
  function destroyCharts() { Object.values(S.charts).forEach((c) => { try { c.destroy(); } catch (e) { /* ignore */ } }); S.charts = {}; }

  function ensureShell() {
    if ($('.shell')) return;
    $('#app').innerHTML = `
      <div class="shell">
        <div class="ambient" aria-hidden="true"></div>
        <main id="view" class="view"></main>
        <nav class="tabbar" aria-label="Main">
          <button class="tab" type="button" data-nav="home">${icon('home')}<span>Home</span></button>
          <button class="tab" type="button" data-nav="history">${icon('list')}<span>History</span></button>
          <button class="fab" type="button" data-action="add" aria-label="Add transaction">${icon('plus')}</button>
          <button class="tab" type="button" data-nav="budget">${icon('budget')}<span>Budget</span></button>
          <button class="tab" type="button" data-nav="projection">${icon('insights')}<span>Projection</span></button>
        </nav>
      </div>`;
  }
  function render() {
    if (!S.unlocked || S.gate) return;
    ensureShell();
    destroyCharts();
    $('#view').innerHTML = VIEWS[S.view]();
    $$('.tab').forEach((t) => t.setAttribute('aria-current', t.dataset.nav === S.view ? 'page' : 'false'));
    if (AFTER[S.view]) AFTER[S.view]();
    onScroll();
  }
  function go(view) {
    if (view === S.view) { window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' }); return; }
    S.view = view;
    window.scrollTo(0, 0);
    render();
  }

  /* ----- shared pieces */
  function greeting() {
    const h = new Date().getHours();
    const g = h < 11 ? 'Good morning' : h < 15 ? 'Good afternoon' : h < 19 ? 'Good evening' : 'Good night';
    return prefs.name ? `${g}, ${prefs.name}` : g;
  }
  function topbar(title, { settings = false, extra = '', back = '' } = {}) {
    return `<header class="topbar">${back ? `<button class="icon-btn" type="button" data-nav="${back}" aria-label="Back">${icon('back')}</button>` : ''}
      <div class="topbar-text"><h1>${esc(title)}</h1><p class="sub" id="sync-sub">${esc(syncText())}</p></div>
      <div class="topbar-actions">${extra}
        <button class="icon-btn ${S.syncing ? 'is-spinning' : ''}" id="sync-btn" type="button" data-action="sync" aria-label="Sync now">${icon('refresh')}</button>
        ${settings ? `<button class="icon-btn" type="button" data-action="settings" aria-label="Settings">${icon('sliders')}</button>` : ''}
      </div></header>`;
  }
  function banners() {
    const pend = S.outbox.filter((o) => o.status !== 'failed').length;
    const failed = S.outbox.length - pend;
    let h = '';
    if (!navigator.onLine && !DEMO) {
      h += `<div class="banner banner--off">${icon('wifiOff', 'ic-sm')}<span>You’re offline. ${pend ? `${plural(pend, 'new entry', 'new entries')} will sync when you’re back online.` : 'New entries are kept on this phone until you’re back online.'}</span></div>`;
    } else if (pend) {
      h += `<div class="banner">${icon('clock', 'ic-sm')}<span>${plural(pend, 'entry', 'entries')} waiting to sync</span><button type="button" data-action="outbox-retry">Sync now</button></div>`;
    }
    if (failed) h += `<div class="banner banner--err">${icon('alert', 'ic-sm')}<span>${plural(failed, 'entry', 'entries')} couldn’t be saved</span><button type="button" data-action="outbox-review">Review</button></div>`;
    if (S.loadError && !S.data) h += `<div class="banner banner--err">${icon('alert', 'ic-sm')}<span>${esc(S.loadError)}</span><button type="button" data-action="sync">Retry</button></div>`;
    return h;
  }
  function periodControl(P) {
    const meta = periodMeta(P);
    const modes = [['today', 'Today'], ['week', 'Week'], ['month', 'Month'], ['custom', 'Custom']];
    return `<div class="period">
      <div class="seg" role="tablist" aria-label="Period">${modes.map(([m, l]) => `<button class="seg-btn" type="button" role="tab" data-action="period" data-mode="${m}" aria-selected="${S.period.mode === m}">${l}</button>`).join('')}</div>
      <p class="period-sub">${esc(P.sub)}${meta.open && meta.total > 1 ? ` · day ${meta.elapsed} of ${meta.total}` : ''}</p></div>`;
  }
  function emptyState(title, text, action) {
    return `<div class="empty"><div class="empty-ic">${coinMark()}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action || ''}</div>`;
  }
  const addBtn = (label = 'Add transaction') => `<button class="btn btn-primary btn-sm" type="button" data-action="add">${icon('plus', 'ic-sm')} ${esc(label)}</button>`;
  function skeleton(title) {
    return `${topbar(title)}${banners()}<div class="sk" style="height:46px;margin-top:8px"></div><div class="sk" style="height:200px;margin-top:16px"></div><div class="sk" style="height:240px;margin-top:14px"></div>`;
  }

  /* ----- transaction rows */
  const txTitle = (t) => t.n || (t.t === T_TR ? 'Transfer' : t.c || 'Untitled');
  function txMeta(t) {
    if (t.failed) return `${icon('alert', 'ic-xs')}<span>Not saved — tap to fix</span>`;
    if (t.pending) return `${icon('clock', 'ic-xs')}<span>Waiting to sync</span>`;
    if (t.t === T_TR) return `<span>${esc(t.a)} to ${esc(t.to)}</span>`;
    return `<span>${t.n ? `${esc(t.c)} · ` : ''}${esc(t.a)}</span>`;
  }
  function txAmt(t) {
    if (t.t === T_IN) return { cls: 'tx-amt--in', txt: rp(t.m, true) };
    if (t.t === T_TR) return { cls: 'tx-amt--tr', txt: rp(t.m) };
    return { cls: '', txt: rp(-t.m) };
  }
  function txIcon(t) {
    if (t.t === T_TR) return `<span class="tx-ic tx-ic--tr">${icon('transfer', 'ic-sm')}</span>`;
    return `<span class="tx-ic ${t.t === T_IN ? 'tx-ic--in' : ''}">${esc((t.c || '?').trim().charAt(0).toUpperCase())}</span>`;
  }
  function txRow(t) {
    const a = txAmt(t);
    return `<button class="tx ${t.pending ? 'is-pending' : ''} ${t.failed ? 'is-failed' : ''}" type="button" data-action="tx-open" data-id="${esc(t.id)}">
      ${txIcon(t)}<span class="tx-main"><span class="tx-title">${esc(txTitle(t))}${t.r ? icon('clip', 'ic-xs tx-clip') : ''}</span><span class="tx-meta">${txMeta(t)}</span></span>
      <span class="tx-amt ${a.cls}">${a.txt}</span></button>`;
  }

  /* ================================================================ HOME */
  // Order agreed with the user: asset value → cash flow → budget watch → projection (summary)
  VIEWS.home = () => {
    if (!S.data) return skeleton(greeting());
    const P = periodRange(), s = summarize(allTx(), P.from, P.to);
    return `${topbar(greeting(), { settings: true })}${banners()}
      ${assetsHero()}${paretoCard()}
      <h2 class="section-h">Cash flow</h2>${periodControl(P)}
      ${flowCard(P, s)}${statsGrid(P)}${trendCard(P)}${categoryCard(P, s)}
      ${budgetWatchCard()}${projectionCard('summary')}`;
  };
  AFTER.home = () => { drawTrend(); };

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

  /* ----- liquid assets first; non-liquid and total are supporting figures */
  function assetsHero() {
    const A = window.PFAnalytics;
    if (!A) return '';
    const as = A.assets(S.data.accounts, 'account');
    return `<section class="hero" aria-label="Liquid assets">
      <div class="hero-top"><span class="hero-label">Liquid assets</span><button class="pchip" type="button" data-nav="accounts">${plural(S.data.accounts.length, 'account', 'accounts')}</button></div>
      <div class="hero-value">${as.liquid < 0 ? '−' : ''}<span class="cur">Rp</span>${NF.format(Math.abs(Math.round(as.liquid)))}</div>
      <p class="hero-sub">Savings, deposits, e-wallets and investments marked <i>Aset</i> in sheet Rekening</p>
      <div class="tray"><div><span>Non-liquid</span><b>${rpShort(as.nonLiquid)}</b></div><div><span>Total assets</span><b>${rpShort(as.total)}</b></div><div><span>Owed</span><b>${rpShort(as.liab)}</b></div></div>
    </section>`;
  }

  /* ----- pareto: where the assets sit */
  const PARETO_BY = [['account', 'Account'], ['kind', 'Type'], ['bank', 'Bank']];
  const PARETO_NOUN = { account: 'accounts', kind: 'types', bank: 'banks' };
  const RAMP = ['#1D4734', '#2D6A4F', '#3E7A5E', '#528A6F', '#689B81', '#80AC94', '#99BDA8', '#B2CDBC'];
  function paretoCard() {
    const A = window.PFAnalytics;
    if (!A) return '';
    const by = PARETO_NOUN[prefs.paretoBy] ? prefs.paretoBy : 'account';
    const as = A.assets(S.data.accounts, by, { liquidOnly: true });
    const nonLiquid = A.assets(S.data.accounts, 'account').nonLiquid;
    const head = `<div class="card-head"><h2 class="card-title">Where your liquid assets sit</h2>
      <div class="mini-seg" role="group" aria-label="Group assets by">${PARETO_BY.map(([k, l]) => `<button type="button" data-action="pareto-by" data-v="${k}" aria-pressed="${by === k}">${l}</button>`).join('')}</div></div>`;
    if (!as.rows.length) return `<section class="card">${head}${emptyState('No liquid balances yet', 'Balances come from Saldo Final in sheet Rekening.')}</section>`;
    const label = (k) => (by === 'kind' ? KIND_LABEL[k] || k : k);
    const flags = by === 'bank' ? A.lpsFlags(S.data.accounts) : new Map();
    let n = Math.min(as.rows.length, Math.max(6, Math.min(as.n80, 8)));
    if (as.rows.length - n === 1) n += 1;                       // never fold a single leftover row
    const shown = as.rows.slice(0, n), rest = as.rows.slice(n);
    const bar = (left, share, bg) => `<div class="groove" aria-hidden="true"><i class="done" style="width:${(left * 100).toFixed(2)}%"></i>
        <i class="pseg" style="left:${(left * 100).toFixed(2)}%;width:${(share * 100).toFixed(2)}%;background:${bg}"></i><i class="t80"></i></div>`;
    let prev = 0;
    const rows = shown.map((r, i) => {
      const left = prev; prev = r.cum;
      const f = flags.get(r.key);
      const note = !f ? '' : f.type === 'non-bank'
        ? `<p class="lps">${icon('alert', 'ic-xs')}<span>Not a bank, so the LPS deposit guarantee doesn’t apply</span></p>`
        : `<p class="lps">${icon('alert', 'ic-xs')}<span>Deposits of ${rpShort(f.deposits)} are ${rpShort(f.over)} above the Rp2 billion LPS limit</span></p>`;
      return `<div class="prow"><div class="prow-top"><span class="pname">${esc(label(r.key))}${by !== 'bank' && r.illiquidShare > 0.5 ? '<em>Non-liquid</em>' : ''}</span>
          <span class="pval">${rpShort(r.value)}<b>${pct(r.share, r.share < 0.1 ? 1 : 0)}</b></span></div>
        ${bar(left, r.share, `linear-gradient(90deg, ${RAMP[Math.min(i, 6)]}, ${RAMP[Math.min(i + 1, 7)]})`)}${note}</div>`;
    }).join('');
    const restV = sum(rest, (r) => r.value);
    const restFlags = rest.filter((r) => flags.has(r.key)).map((r) => label(r.key));
    const other = rest.length ? `<div class="prow"><div class="prow-top"><span class="pname pname--muted">${plural(rest.length, `other ${PARETO_NOUN[by].slice(0, -1)}`, `other ${PARETO_NOUN[by]}`)}</span>
          <span class="pval">${rpShort(restV)}<b>${pct(1 - prev, 1)}</b></span></div>${bar(prev, Math.max(0.006, 1 - prev), 'linear-gradient(90deg, #CFC8BB, #BBB4A7)')}
        ${restFlags.length ? `<p class="lps">${icon('alert', 'ic-xs')}<span>Check LPS cover for ${esc(restFlags.join(', '))}</span></p>` : ''}</div>` : '';
    const top = as.rows[0];
    const lede = as.groups === 1 ? `All of it sits in <b>${esc(label(top.key))}</b>.`
      : `<b>${as.n80} of ${as.groups} ${PARETO_NOUN[by]}</b> hold 80% of your liquid assets. The largest, ${esc(label(top.key))}, holds ${pct(top.share)}.`;
    const foot = by === 'bank'
      ? '<p class="axis-note">LPS guarantees up to Rp2 billion per depositor per bank for savings, current accounts and time deposits, as long as the interest you receive is not above the LPS guarantee rate. Interest rates aren’t in your sheet, so check those yourself.</p>'
      : '<p class="axis-note">Each bar starts where the previous one ends, so together they reach 100%. The notch marks 80%.</p>';
    const nlNote = nonLiquid > 0 ? `<p class="axis-note">Not included: non-liquid assets such as pension funds, ${rpShort(nonLiquid)}.</p>` : '';
    return `<section class="card">${head}<p class="lede">${lede}</p><div class="prows">${rows}${other}</div>
      <div class="axis80" aria-hidden="true"><span>0%</span><span class="a80">80%</span><span>100%</span></div>${foot}${nlNote}</section>`;
  }

  /* ----- 30-day projection: 'summary' on Home, 'full' in the Projection tab */
  function projectionCard(mode = 'full') {
    const X = analytics();
    if (!X || X.error) return '';
    const P = X.P, full = mode === 'full';
    const head = `<div class="card-head"><div><h2 class="card-title">Next 30 days</h2><p class="card-sub">Projected liquid balance, ${esc(fmtD(addDays(P.today, 1)))} – ${esc(fmtD(P.end))}</p></div>
      ${full ? `<button class="icon-btn icon-btn--sm" type="button" data-action="proj-how" aria-label="How the projection works">${icon('info', 'ic-sm')}</button>` : `<span class="icon-well">${icon('insights', 'ic-sm')}</span>`}</div>`;
    const firstTx = S.data.transactions.reduce((m, t) => (t.d < m ? t.d : m), P.today);
    if (daysBetween(firstTx, P.today) < 21) return `<section class="card">${head}${emptyState('Not enough history yet', 'The projection needs about 3 weeks of transactions to learn your spending pattern.')}</section>`;
    const lowNote = P.lowest ? (() => {
      if (P.lowest.v < 0) return `<div class="callout callout--warn">${icon('alert', 'ic-sm')}<span>Your liquid balance may drop below zero around <b>${esc(fmtD(P.lowest.d))}</b>. Lowest point about <b>${rpShort(P.lowest.v)}</b>.</span></div>`;
      const nx = P.events.find((e) => e.d > P.lowest.d && e.amount > 0);
      return `<div class="callout">${icon('calendar', 'ic-sm')}<span>Tightest day is <b>${esc(fmtD(P.lowest.d))}</b> at about <b>${rpShort(P.lowest.v)}</b>${nx ? `, just before ${esc(nx.label)} on ${esc(fmtD(nx.d))}` : ''}.</span></div>`;
    })() : '';
    const incomeEv = P.events.filter((e) => e.amount > 0).sort((a, b) => b.amount - a.amount)[0];
    const top = `<div class="proj-big"><span class="v">${rpShort(P.endMid)}</span><span class="k">expected on ${esc(fmtD(P.end))}</span></div>
      <p class="range">Likely between ${rpShort(P.endLow)} and ${rpShort(P.endHigh)}</p>
      <div class="tray tray--flows"><div><span>Coming in</span><b class="is-in">${P.income ? '+' : ''}${rpShort(P.income)}</b></div><div><span>Going out</span><b>${rpShort(-P.out.p50)}</b></div>
        <div><span>Net</span><b class="${P.net < 0 ? 'is-neg' : ''}">${P.net > 0 ? '+' : ''}${rpShort(P.net)}</b></div></div>`;
    if (!full) {
      return `<section class="card" aria-label="30-day projection summary">${head}${top}${lowNote}
        <p class="method">${incomeEv ? `Includes ${esc(incomeEv.label)} on ${esc(fmtD(incomeEv.d))} and ${plural(P.events.length - 1, 'other scheduled item', 'other scheduled items')}.` : `Includes ${plural(P.events.length, 'scheduled item', 'scheduled items')}.`}</p>
        <button class="btn btn-ghost btn-block mt" type="button" data-nav="projection">Open projection</button></section>`;
    }
    return `<section class="card" aria-label="30-day projection">${head}${top}
      <div class="chart-box chart-box--proj"><canvas id="proj-canvas" role="img" aria-label="Liquid balance, last 30 days and projected next 30 days"></canvas></div>
      <div class="legend"><span class="lg"><i class="lg-line"></i>Actual</span><span class="lg"><i class="lg-line lg-line--dash"></i>Projected</span><span class="lg"><i class="lg-band"></i>Likely range</span><span class="lg"><i class="lg-pay"></i>Income</span></div>
      ${lowNote}
      <details class="table-toggle"><summary>Show as table</summary><div id="proj-table"></div></details>
      <p class="method">Built from ${plural(P.method.recurring, 'recurring item', 'recurring items')} on their next dates, plus ${NF.format(P.method.sims)} simulations of your everyday spending over the last ${P.method.histDays} days. Irregular income is left out. <button class="link link--inline" type="button" data-action="proj-how">How it works</button></p>
    </section>`;
  }
  function scheduleCard() {
    const X = analytics();
    if (!X || X.error) return '';
    const P = X.P;
    const head = `<div class="card-head"><div><h2 class="card-title">Scheduled</h2><p class="card-sub">Recurring items expected by ${esc(fmtD(P.end))}, at their usual amount</p></div><span class="icon-well">${icon('calendar', 'ic-sm')}</span></div>`;
    if (!P.events.length) return `<section class="card">${head}<p class="muted">Nothing recurring is due in the next 30 days.</p></section>`;
    const inSum = sum(P.events.filter((e) => e.amount > 0), (e) => e.amount), outSum = -sum(P.events.filter((e) => e.amount < 0), (e) => e.amount);
    return `<section class="card">${head}
      <div class="tray tray--flows"><div><span>Coming in</span><b class="is-in">+${rpShort(inSum)}</b></div><div><span>Going out</span><b>${rpShort(-outSum)}</b></div><div><span>Items</span><b>${P.events.length}</b></div></div>
      <div class="events">${P.events.map((e) => `<div class="ev"><span class="ev-d">${esc(fmtD(e.d))}</span><span class="ev-n">${esc(e.label)}</span><span class="ev-a ${e.amount > 0 ? 'is-in' : ''}">${e.amount > 0 ? '+' : ''}${rpShort(e.amount)}</span></div>`).join('')}</div>
      <p class="method">Transfers between your own liquid accounts aren’t listed, because they don’t change the balance. Something missing? Record it with the same description each time, so it is recognised as recurring.</p></section>`;
  }
  VIEWS.projection = () => {
    if (!S.data) return skeleton('Projection');
    return `${topbar('Projection')}${banners()}${projectionCard('full')}${scheduleCard()}${recurringCard()}${habitsCard()}`;
  };
  AFTER.projection = () => { drawProjection(); };

  /* ----- quick statistics for the selected period (formerly in Insights) */
  function statsGrid(P) {
    const I = insightsFor(P);
    const stat = (k, v, sub) => `<div class="stat"><span class="stat-k">${k}</span><span class="stat-v">${v}</span><span class="stat-s">${sub}</span></div>`;
    const delta = (cur, prev, spending) => {
      if (!prev) return cur ? 'New' : '—';
      const d = (cur - prev) / prev, up = d > 0;
      if (Math.abs(d) < 0.005) return 'No change';
      const good = spending ? !up : up;
      return `<span class="delta ${good ? 'delta--good' : 'delta--bad'}">${icon(up ? 'up' : 'down')}${up ? '+' : '−'}${pct(Math.abs(d))}</span>`;
    };
    return `<div class="stats">
      ${stat('Biggest category', I.top ? esc(I.top.cat) : '—', I.top ? `${rpShort(I.top.v)}, ${pct(I.top.share)} of spending` : 'No expenses in this period')}
      ${stat('Daily average', rpShort(I.avgDaily), `Spending over ${plural(I.effDays, 'day', 'days')}`)}
      ${stat(`Spending vs ${P.prevName}`, delta(I.cur.exp, I.prev.exp, true), `${rpShort(I.cur.exp)} vs ${rpShort(I.prev.exp)}${I.like ? ' at the same point' : ''}`)}
      ${stat('Savings rate', I.savings !== null ? pct(I.savings, 1) : '—', I.savings !== null ? `${rpShort(I.cur.net)} kept from ${rpShort(I.cur.inc)}` : 'No income in this period')}
    </div>`;
  }

  function drawProjection() {
    const box = $('#proj-canvas');
    const X = analytics();
    if (!box || !X || X.error) return;
    const P = X.P;
    const table = $('#proj-table');
    if (table) {
      const pick = P.days.filter((d) => d.k % 5 === 0 || d.k === P.horizon || (P.lowest && d.d === P.lowest.d));
      table.innerHTML = `<table class="dtable"><thead><tr><th>Date</th><th>Expected</th><th>Likely range</th></tr></thead><tbody>${pick.map((d) => `<tr><td>${esc(fmtD(d.d, { dow: true }))}</td><td>${rp(d.mid)}</td><td>${rpShort(d.low)} – ${rpShort(d.high)}</td></tr>`).join('')}</tbody></table>`;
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
        g.save(); g.strokeStyle = '#B9B3A8'; g.setLineDash([2, 3]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#545854'; g.font = `600 11px ${FONT_STACK}`; g.textAlign = 'center'; g.fillText('Today', x, top - 5); g.restore();
      },
    };
    const base = chartBase();
    base.layout = { padding: { top: 16, right: 2 } };
    base.scales.y.beginAtZero = false;
    base.scales.y.position = 'right';
    base.scales.x.ticks = Object.assign(base.scales.x.ticks, { autoSkip: false, maxTicksLimit: undefined, callback: (v, i) => (ticks.has(i) ? short(labels[i]) : '') });
    base.plugins.tooltip.filter = (it) => it.datasetIndex >= 2 && it.raw !== null;
    base.plugins.tooltip.callbacks = {
      title: (items) => fmtD(labels[items[0].dataIndex], { dow: true, year: true }),
      label: (c) => {
        const i = c.dataIndex;
        if (c.datasetIndex === 2) return ` Balance ${rp(c.raw)}`;
        if (c.datasetIndex === 3) return i === nP - 1 ? null : ` Expected ${rp(c.raw)} (likely ${rpShort(lo[i])} – ${rpShort(hi[i])})`;
        if (c.datasetIndex === 4) { const ev = P.events.filter((e) => e.d === labels[i] && e.amount > 0).map((e) => e.label); return ev.length ? ` ${ev.join(', ')}` : ' Income'; }
        return null;
      },
    };
    const fadeInk = (ctx) => { const a = ctx.chart.chartArea; if (!a) return 'transparent'; const gr = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); gr.addColorStop(0, 'rgba(28,30,29,.09)'); gr.addColorStop(1, 'rgba(28,30,29,0)'); return gr; };
    S.charts.proj = new Chart(box.getContext('2d'), {
      type: 'line',
      data: { labels, datasets: [
        { data: lo, borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: false },
        { data: hi, borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: '-1', backgroundColor: 'rgba(110,159,132,.28)' },
        { data: actual, borderColor: COLORS.ink, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.2, fill: 'start', backgroundColor: fadeInk },
        { data: mid, borderColor: COLORS.income, borderWidth: 2.2, borderDash: [5, 4], pointRadius: 0, pointHoverRadius: 4, tension: 0.2 },
        { data: pay, showLine: false, pointRadius: 5, pointHoverRadius: 6, pointBackgroundColor: COLORS.income, pointBorderColor: '#fff', pointBorderWidth: 2 },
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
        <p><b>Starting point.</b> ${rp(P.start)}: every account marked <i>Aset</i> in sheet Rekening, minus what you owe on accounts marked <i>Liabilitas</i> (Saldo Final). Transfers between these accounts don’t change it.</p>
        <p><b>Recurring items.</b> ${plural(m.recurring, 'pattern', 'patterns')} from the last 6 months (listed below the chart) are placed on their next dates at their usual amount, the median of the last 3 times.</p>
        <p><b>Everyday spending.</b> Each future day borrows a real day from your last ${m.histDays} days that fell on the same weekday. This runs ${NF.format(m.sims)} times. The dashed line is the middle result; the shaded band covers 8 out of 10 runs.</p>
        <p><b>Left out on purpose.</b> Income that doesn’t repeat, like bonuses or refunds, so the estimate stays on the safe side.${m.oneOffs.length ? ` Also ${plural(m.oneOffs.length, 'one-off purchase', 'one-off purchases')} above ${rp(m.oneOffCap)}, so they aren’t repeated:</p><ul>${one}</ul><p>` : ''}</p>
        <p class="muted">This is an estimate, not a bookkeeping figure. It updates every time the app syncs.</p>
      </div>
      <div class="sheet-actions sheet-actions--one"><button class="btn btn-primary" type="button" data-action="sheet-close">Got it</button></div>`);
  }

  /* ----- budget watch */
  function budgetRow(b, cyc) {
    const scale = Math.max(b.projected, b.budget, 1) * 1.08;
    const risk = b.status === 'over' || b.status === 'will-exceed';
    const w = (v) => `${Math.max(0, Math.min(100, (v / scale) * 100)).toFixed(1)}%`;
    const note = b.status === 'over' ? `${icon('alert', 'ic-xs')}<span>Already over by ${rpShort(b.spent - b.budget)}</span>`
      : b.status === 'will-exceed' ? `${icon('alert', 'ic-xs')}<span>On track to go over by ${rpShort(b.projected - b.budget)}</span>`
      : b.status === 'close' ? `<span>${pct(b.ratio)} of budget by ${esc(fmtD(cyc.to))}${b.fixedShare > 0.5 ? ', mostly a fixed bill' : ''}</span>`
      : `${icon('check', 'ic-xs')}<span>${rpShort(b.budget - b.projected)} left at this pace</span>`;
    return `<div class="brow"><div class="brow-top"><span class="brow-name">${esc(b.category)}</span><span class="brow-val">${rpShort(b.projected)} of ${rpShort(b.budget)}</span></div>
      <div class="bgroove" aria-hidden="true"><i class="proj ${risk ? 'is-risk' : ''}" style="left:${w(b.spent)};width:${w(Math.max(0, b.projected - b.spent))}"></i>
        <i class="spent" style="width:${b.spent > 0 ? `max(8px, ${w(b.spent)})` : '0'}"></i><i class="limit" style="left:${w(b.budget)}"></i></div>
      <div class="brow-st ${risk ? 'st--crit' : b.status === 'ok' ? 'st--good' : ''}">${note}</div></div>`;
  }
  function budgetWatchCard() {
    const X = analytics();
    if (!X || X.error || !X.B.length) return '';
    const risk = X.B.filter((b) => b.status === 'over' || b.status === 'will-exceed');
    const close = X.B.filter((b) => b.status === 'close');
    const head = `<div class="card-head"><div><h2 class="card-title">Budget watch</h2><p class="card-sub">Where each budget lands by ${esc(fmtD(X.cyc.to))} at your current pace</p></div>
      ${risk.length ? `<span class="warn-badge">${icon('alert', 'ic-xs')}${risk.length} at risk</span>` : ''}</div>`;
    if (!risk.length && !close.length) return `<section class="card">${head}<p class="ok-line">${icon('check', 'ic-sm')}<span>All ${plural(X.B.length, 'budget', 'budgets')} are on track for this cycle.</span></p></section>`;
    const list = risk.concat(close);
    return `<section class="card ${risk.length ? 'card--warn' : ''}">${head}${list.slice(0, 4).map((b) => budgetRow(b, X.cyc)).join('')}
      <button class="link" type="button" data-nav="budget">${list.length > 4 ? `See all ${list.length} in Budget` : 'Open Budget'}</button></section>`;
  }

  /* ----- cash flow for the selected period */
  function flowCard(P, s) {
    const meta = periodMeta(P);
    const budgetTotal = sum(S.data.budgets, (b) => b.amount);
    let chip = '';
    if (s.inc > 0) chip = s.net >= 0 ? `Saved ${pct(s.net / s.inc)} of income` : `Spent ${pct(s.exp / s.inc)} of income`;
    let pace = '';
    if (P.mode === 'month' && meta.open && budgetTotal > 0) {
      const tp = meta.elapsed / meta.total, bp = s.exp / budgetTotal;
      const st = bp > 1 ? 'crit' : bp > tp ? 'warn' : 'good';
      const msg = bp > 1 ? `Over the monthly budget by ${rp(s.exp - budgetTotal)}.`
        : bp > tp ? `Spending is ahead of budget pace: ${rp(budgetTotal - s.exp)} left for ${plural(meta.total - meta.elapsed, 'day', 'days')}.`
        : `On pace. ${rp(budgetTotal - s.exp)} of budget left this month.`;
      pace = `<div class="pace">
        <div class="pace-line"><span>Month elapsed</span><b>${pct(tp)}</b></div>
        <div class="track track--time"><i style="width:${Math.min(100, tp * 100)}%"></i></div>
        <div class="pace-line"><span>Budget used, ${rpShort(s.exp)} of ${rpShort(budgetTotal)}</span><b>${pct(bp)}</b></div>
        <div class="track track--${st}"><i style="width:${Math.min(100, bp * 100)}%"></i></div>
        <p class="pace-note st--${st}">${icon(st === 'good' ? 'check' : 'alert', 'ic-sm')}<span>${esc(msg)}</span></p></div>`;
    }
    return `<section class="card flow" aria-label="Cash flow for ${esc(P.sub)}">
      <div class="flow-top"><span class="flow-label">Net cash flow</span>${chip ? `<span class="flow-chip">${chip}</span>` : ''}</div>
      <div class="flow-value ${s.net < 0 ? 'is-neg' : ''}">${s.net < 0 ? '−' : s.net > 0 ? '+' : ''}<span class="cur">Rp</span>${NF.format(Math.abs(Math.round(s.net)))}</div>
      <div class="flow-split">
        <div class="split split--in"><span class="split-ic">${icon('arrowIn', 'ic-sm')}</span><div><div class="split-k">Income</div><div class="split-v">${rp(s.inc)}</div></div></div>
        <div class="split split--out"><span class="split-ic">${icon('arrowOut', 'ic-sm')}</span><div><div class="split-k">Expense</div><div class="split-v">${rp(s.exp)}</div></div></div>
      </div>${pace}</section>`;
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
    const mode = daily ? 'daily' : 'monthly';
    const title = mode === 'daily' ? 'Daily spending' : 'Income vs expense';
    const sub = mode === 'daily'
      ? (P.mode === 'today' ? 'Last 7 days' : P.sub)
      : `Last ${monthlySeries().length} months · month starts on day ${prefs.cycleStart}`;
    return `<section class="card" aria-label="${title}">
      <div class="card-head"><div><h2 class="card-title">${title}</h2><p class="card-sub">${esc(sub)}</p></div>
        <div class="mini-seg" role="group" aria-label="Chart view">
          <button type="button" data-action="trend" data-v="daily" aria-pressed="${S.trend === 'daily'}">Daily</button>
          <button type="button" data-action="trend" data-v="monthly" aria-pressed="${S.trend === 'monthly'}">Monthly</button></div></div>
      <div class="legend" id="trend-legend"></div>
      <div class="chart-box" id="trend-box"><canvas id="trend-canvas" role="img" aria-label="${title} chart"></canvas></div>
      <details class="table-toggle"><summary>Show as table</summary><div id="trend-table"></div></details></section>`;
  }
  function chartBase() {
    return {
      responsive: true, maintainAspectRatio: false, animation: REDUCED_MOTION ? false : { duration: 450 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          padding: 10, boxPadding: 4,
          titleFont: { weight: '700' }, bodyFont: { weight: '500' }, cornerRadius: 12, backgroundColor: 'rgba(28,30,29,.94)', displayColors: false,
        },
      },
      scales: {
        x: { grid: { display: false }, border: { display: true, color: '#E4DFD6', width: 1 }, ticks: { color: COLORS.axis, maxRotation: 0, autoSkip: true, maxTicksLimit: 8, font: { size: 11.5, weight: '600' } } },
        y: { beginAtZero: true, grid: { color: COLORS.grid }, border: { display: false }, ticks: { color: COLORS.axis, maxTicksLimit: 4, font: { size: 11.5 }, callback: (v) => axisShort(v) } },
      },
    };
  }
  // vertical gradient for bars: lighter at the top, like a lit, raised surface
  const barFill = (top, bottom) => (ctx) => {
    const a = ctx.chart.chartArea;
    if (!a) return bottom;
    const g = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    return g;
  };
  function drawTrend() {
    const box = $('#trend-box'), legend = $('#trend-legend'), table = $('#trend-table');
    if (!box) return;
    if (!window.Chart) { box.innerHTML = '<div class="chart-empty">Chart library didn’t load. Reopen the app while online once.</div>'; return; }
    const P = periodRange();
    const ds = S.trend === 'daily' ? dailySeries(P) : null;
    const base = chartBase();
    let cfg;
    if (ds) {
      if (!ds.total) { box.innerHTML = `<div class="chart-empty">No spending recorded ${P.mode === 'today' ? 'in the last 7 days' : 'in this period'} yet.</div>`; legend.innerHTML = ''; table.innerHTML = ''; return; }
      legend.innerHTML = `<span class="lg">${shape(T_OUT)}Spent per day</span><span class="lg lg--dash"><i></i>Daily average ${rp(ds.avg)}</span>`;
      table.innerHTML = `<table class="dtable"><thead><tr><th>Date</th><th>Spent</th></tr></thead><tbody>${ds.days.map((d, i) => (ds.vals[i] ? `<tr><td>${fmtD(d, { dow: true })}</td><td>${rp(ds.vals[i])}</td></tr>` : '')).join('')}</tbody></table>`;
      base.plugins.tooltip.callbacks = {
        title: (items) => fmtD(ds.days[items[0].dataIndex], { dow: true, year: true }),
        label: (c) => (c.dataset.type === 'line' ? ` Daily average ${rp(c.raw)}` : ` Spent ${rp(c.raw)}`),
      };
      cfg = {
        type: 'bar',
        data: {
          labels: ds.days.map((d) => String(dateOf(d).getDate())),
          datasets: [
            { label: 'Spent', data: ds.vals, backgroundColor: barFill('#5B5F5C', COLORS.expense), borderRadius: { topLeft: 5, topRight: 5 }, borderSkipped: 'bottom', maxBarThickness: 16, categoryPercentage: 0.82, barPercentage: 0.86 },
            { type: 'line', label: 'Daily average', data: ds.days.map(() => ds.avg), borderColor: COLORS.avg, borderDash: [5, 4], borderWidth: 2, pointRadius: 0, pointHoverRadius: 0, pointHitRadius: 0 },
          ],
        },
        options: base,
      };
    } else {
      const ms = monthlySeries(6);
      if (!ms.some((m) => m.inc || m.exp)) { box.innerHTML = '<div class="chart-empty">No income or expenses recorded in the last 6 months.</div>'; legend.innerHTML = ''; table.innerHTML = ''; return; }
      legend.innerHTML = `<span class="lg">${shape(T_IN)}Income</span><span class="lg">${shape(T_OUT)}Expense</span>`;
      table.innerHTML = `<table class="dtable"><thead><tr><th>Month</th><th>Income</th><th>Expense</th><th>Net</th></tr></thead><tbody>${ms.map((m) => `<tr><td>${esc(fmtRange(m.range.from, m.range.to))}</td><td>${rp(m.inc)}</td><td>${rp(m.exp)}</td><td>${rp(m.inc - m.exp)}</td></tr>`).join('')}</tbody></table>`;
      base.plugins.tooltip.callbacks = {
        title: (items) => fmtRange(ms[items[0].dataIndex].range.from, ms[items[0].dataIndex].range.to),
        label: (c) => ` ${c.dataset.label} ${rp(c.raw)}`,
        footer: (items) => `Net ${rp(ms[items[0].dataIndex].inc - ms[items[0].dataIndex].exp)}`,
      };
      cfg = {
        type: 'bar',
        data: {
          labels: ms.map((m) => m.label),
          datasets: [
            { label: 'Income', data: ms.map((m) => m.inc), backgroundColor: barFill('#4C8669', COLORS.income), borderRadius: { topLeft: 6, topRight: 6 }, borderSkipped: 'bottom', maxBarThickness: 22, categoryPercentage: 0.7, barPercentage: 0.86 },
            { label: 'Expense', data: ms.map((m) => m.exp), backgroundColor: barFill('#5B5F5C', COLORS.expense), borderRadius: { topLeft: 6, topRight: 6 }, borderSkipped: 'bottom', maxBarThickness: 22, categoryPercentage: 0.7, barPercentage: 0.86 },
          ],
        },
        options: base,
      };
    }
    S.charts.trend = new Chart($('#trend-canvas').getContext('2d'), cfg);
  }

  function categoryCard(P, s) {
    const entries = [...s.byCat.entries()].sort((a, b) => b[1] - a[1]);
    const head = `<div class="card-head"><div><h2 class="card-title">Where it went</h2><p class="card-sub">${entries.length ? `${rp(s.exp)} across ${plural(entries.length, 'category', 'categories')}` : esc(P.sub)}</p></div></div>`;
    if (!entries.length) return `<section class="card">${head}${emptyState('No expenses in this period', 'Expenses you add will be grouped by category here.', addBtn('Add expense'))}</section>`;
    const max = entries[0][1];
    const top = entries.slice(0, 6), rest = entries.slice(6);
    const rows = top.map(([c, v]) => `<button class="catbar" type="button" data-action="cat-drill" data-cat="${esc(c)}">
        <div class="catbar-top"><span class="catbar-name">${esc(c)}</span><span class="catbar-val">${rp(v)}</span></div>
        <div class="track"><i style="width:${Math.max(2, (v / max) * 100)}%"></i></div>
        <div class="catbar-sub">${pct(v / s.exp, 1)} of spending · ${plural(s.cntCat.get(c), 'transaction', 'transactions')}</div></button>`).join('');
    const restV = sum(rest, (e) => e[1]);
    const other = rest.length ? `<div class="catbar catbar--other"><div class="catbar-top"><span class="catbar-name">Other (${plural(rest.length, 'category', 'categories')})</span><span class="catbar-val">${rp(restV)}</span></div>
        <div class="track"><i style="width:${Math.max(2, (restV / max) * 100)}%"></i></div><div class="catbar-sub">${pct(restV / s.exp, 1)} of spending</div></div>` : '';
    return `<section class="card">${head}${rows}${other}</section>`;
  }
  function recentCard() {
    const list = allTx().slice(0, 5);
    if (!list.length) return `<section class="card">${emptyState('No transactions yet', 'Tap + to record your first income or expense.', addBtn())}</section>`;
    return `<section class="card card--flush"><div class="card-head"><h2 class="card-title">Recent</h2><button class="link" type="button" data-nav="history">See all</button></div>
      <div class="list">${list.map(txRow).join('')}</div></section>`;
  }

  /* ============================================================= HISTORY */
  VIEWS.history = () => {
    if (!S.data) return skeleton('History');
    const H = S.hist;
    const nFilters = (H.cat ? 1 : 0) + (H.acc ? 1 : 0) + (H.from || H.to ? 1 : 0);
    const filterBtn = `<button class="icon-btn" type="button" data-action="h-filter" aria-label="Filters">${icon('filter')}${nFilters ? `<span class="badge">${nFilters}</span>` : ''}</button>`;
    const types = [['all', 'All'], [T_OUT, 'Expense'], [T_IN, 'Income'], [T_TR, 'Transfer']];
    const active = [];
    if (H.cat) active.push(['cat', H.cat]);
    if (H.acc) active.push(['acc', H.acc]);
    if (H.from || H.to) active.push(['dates', H.from && H.to ? fmtRange(H.from, H.to) : H.from ? `From ${fmtD(H.from, { year: true })}` : `Until ${fmtD(H.to, { year: true })}`]);
    return `${topbar('History', { extra: filterBtn })}${banners()}
      <div class="search">${icon('search')}<input id="h-q" class="input" type="search" placeholder="Search notes, categories, accounts, amounts" value="${esc(H.q)}" autocomplete="off" enterkeyhint="search" aria-label="Search transactions"></div>
      <div class="chips scroll hist-types">${types.map(([v, l]) => `<button class="chip" type="button" data-action="h-type" data-v="${v}" aria-pressed="${H.type === v}">${l}</button>`).join('')}</div>
      ${active.length ? `<div class="active-filters">${active.map(([k, l]) => `<button class="fchip" type="button" data-action="h-clear" data-k="${k}" aria-label="Remove filter ${esc(l)}"><span>${esc(l)}</span>${icon('x', 'ic-xs')}</button>`).join('')}</div>` : ''}
      ${issuesCard()}<div id="h-results"></div>`;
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
    const box = $('#h-results');
    if (!box) return;
    const H = S.hist, list = filteredTx();
    const anyFilter = H.q || H.type !== 'all' || H.cat || H.acc || H.from || H.to;
    if (!list.length) {
      box.innerHTML = anyFilter
        ? emptyState('No matching transactions', 'Try another keyword or clear the filters.', '<button class="btn btn-ghost btn-sm" type="button" data-action="h-reset">Clear search & filters</button>')
        : emptyState('No transactions yet', 'Everything you record will appear here, newest first.', addBtn());
      return;
    }
    const inc = sum(list.filter((t) => t.t === T_IN), (t) => t.m), exp = sum(list.filter((t) => t.t === T_OUT), (t) => t.m);
    const shown = list.slice(0, H.limit);
    const groups = [];
    for (const t of shown) {
      const g = groups[groups.length - 1];
      if (g && g.d === t.d) g.items.push(t); else groups.push({ d: t.d, items: [t] });
    }
    box.innerHTML = `<p class="hist-summary"><span><b>${NF.format(list.length)}</b> ${list.length === 1 ? 'transaction' : 'transactions'}</span><span>In <b>${rp(inc)}</b></span><span>Out <b>${rp(exp)}</b></span></p>
      ${groups.map((g) => {
        const net = sum(g.items, (t) => (t.t === T_IN ? t.m : t.t === T_OUT ? -t.m : 0));
        return `<section class="day"><div class="day-head"><span>${esc(dayLabel(g.d))}</span><span>${net ? rp(net, true) : ''}</span></div><div class="card card--flush">${g.items.map(txRow).join('')}</div></section>`;
      }).join('')}
      ${list.length > shown.length ? `<button class="btn btn-ghost btn-block mt" type="button" data-action="h-more">Show more (${NF.format(list.length - shown.length)} left)</button>` : ''}`;
  }
  function openHistFilter() {
    const H = S.hist, cats = S.data.categories.all, accs = S.data.accounts.map((a) => a.name);
    openSheet(`<h2 class="sheet-title">Filter transactions</h2>
      <label class="field"><span>Category</span><select class="input" id="hf-cat"><option value="">All categories</option>${cats.map((c) => `<option value="${esc(c)}" ${H.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label class="field"><span>Account</span><select class="input" id="hf-acc"><option value="">All accounts</option>${accs.map((a) => `<option value="${esc(a)}" ${H.acc === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
      <div class="field-row"><label class="field"><span>From</span><input class="input" type="date" id="hf-from" value="${esc(H.from)}"></label><label class="field"><span>To</span><input class="input" type="date" id="hf-to" value="${esc(H.to)}"></label></div>
      <div class="chips wrap mt">${[['month', 'This month'], ['last', 'Last month'], ['7', 'Last 7 days'], ['all', 'All dates']].map(([v, l]) => `<button class="chip" type="button" data-action="hf-quick" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="f-err" id="hf-err"></p>
      <div class="sheet-actions"><button class="btn btn-ghost" type="button" data-action="hf-reset">Reset</button><button class="btn btn-primary" type="button" data-action="hf-apply">Show results</button></div>`);
  }

  /* ============================================================== BUDGET */
  // Budget tab: this cycle's position + a proposal from the trend that you can adjust and save to sheet Anggaran.
  VIEWS.budget = () => {
    if (!S.data) return skeleton('Budget');
    return `${topbar('Budget')}${banners()}${budgetCard()}${proposalCard()}`;
  };
  function bdraft() {
    if (!S.bdraft) S.bdraft = Object.fromEntries(S.data.budgets.map((b) => [b.category, Math.round(b.amount || 0)]));
    return S.bdraft;
  }
  const bdChanges = () => { const D = bdraft(); return S.data.budgets.filter((b) => D[b.category] !== Math.round(b.amount || 0)); };
  function proposalCard() {
    const X = analytics();
    if (!X || X.error || !S.data.budgets.length) return '';
    const BP = X.BP, D = bdraft();
    const head = `<div class="card-head"><div><h2 class="card-title">Plan your monthly budget</h2><p class="card-sub">${BP.cycles.length
      ? `Proposed from ${plural(BP.cycles.length, 'complete pay cycle', 'complete pay cycles')}, ${esc(fmtRange(BP.cycles[0].from, BP.cycles[BP.cycles.length - 1].to))}`
      : 'Proposals need one complete pay cycle of data'}</p></div><span class="icon-well">${icon('budget', 'ic-sm')}</span></div>`;
    if (!BP.enough) return `<section class="card">${head}${emptyState('Not enough history yet', 'A proposal needs at least one complete pay cycle of transactions. You can still set amounts yourself below.')}${BP.rows.map((r) => bpRow(r, D, false)).join('')}${bpFoot()}</section>`;
    const draftTotal = sum(BP.rows, (r) => D[r.category] || 0), sheetTotal = sum(BP.rows, (r) => r.current), propTotal = sum(BP.rows, (r) => r.proposed);
    const left = BP.income - draftTotal;
    const incomeLine = BP.income > 0
      ? (left >= 0
        ? `<p class="ok-line">${icon('check', 'ic-sm')}<span>This plan leaves about <b>${rpShort(left)}</b> a month (${pct(left / BP.income)}) of your regular income for saving.</span></p>`
        : `<div class="callout callout--warn">${icon('alert', 'ic-sm')}<span>This plan is <b>${rpShort(-left)}</b> above your regular income each month.</span></div>`)
      : '';
    return `<section class="card" id="bp-card">${head}
      <div class="tray"><div><span>Your plan</span><b>${rpShort(draftTotal)}</b></div><div><span>Proposed</span><b>${rpShort(propTotal)}</b></div><div><span>In sheet now</span><b>${rpShort(sheetTotal)}</b></div></div>
      ${BP.income > 0 ? `<p class="method">Regular income detected: ${rpShort(BP.income)} a month (salary and other recurring income).</p>` : ''}
      ${incomeLine}
      <div class="bp-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="bd-use-all">Use all proposals</button><button class="btn btn-ghost btn-sm" type="button" data-action="bd-reset">Back to sheet values</button></div>
      ${BP.rows.map((r) => bpRow(r, D, true)).join('')}
      ${bpFoot()}
      <p class="method">How the proposal works: the middle value (median) of each category’s everyday spending over the complete pay cycles, plus its recurring bills, rounded up to the next Rp50.000. One-off purchases above ${rpShort(BP.cap)} are left out and listed, so adjust for those yourself.</p>
    </section>`;
  }
  function bpRow(r, D, withProposal) {
    const v = D[r.category] || 0, changed = v !== Math.round(r.current);
    const cyc = r.cycles.map((c) => `<span>${esc(fmtRange(c.from, c.to))}: <b>${rpShort(c.total)}</b></span>`).join('');
    const why = withProposal ? `Proposal ${rp(r.proposed)} = everyday ${rpShort(r.everyday)}${r.fixed ? ` + recurring ${rpShort(r.fixed)} (${esc(r.fixedItems.slice(0, 3).join(', '))}${r.fixedItems.length > 3 ? ', …' : ''})` : ''}` : '';
    const one = r.oneOffs.length ? `<p class="bprow-note">${icon('info', 'ic-xs')}<span>Left out as one-off: ${r.oneOffs.slice(0, 2).map((t) => `${esc(t.n || t.c)} ${rpShort(t.m)} (${esc(fmtD(t.d))})`).join('; ')}${r.oneOffs.length > 2 ? '; …' : ''}</span></p>` : '';
    return `<div class="bprow ${changed ? 'is-changed' : ''}">
      <div class="bprow-top"><span class="bprow-name">${esc(r.category)}</span>${changed ? '<span class="tag tag--edit">Edited</span>' : ''}</div>
      ${withProposal && cyc ? `<p class="bprow-hist">${cyc}</p>` : ''}
      ${why ? `<p class="bprow-why">${why}</p>` : ''}${one}
      <div class="bprow-ctl">
        <button class="step" type="button" data-action="bd-step" data-cat="${esc(r.category)}" data-dir="-1" aria-label="Lower ${esc(r.category)} by Rp50.000">−</button>
        <label class="money-in"><span>Rp</span><input class="bd-input" inputmode="numeric" autocomplete="off" data-change="bd-input" data-cat="${esc(r.category)}" value="${NF.format(v)}" aria-label="Monthly budget for ${esc(r.category)}"></label>
        <button class="step" type="button" data-action="bd-step" data-cat="${esc(r.category)}" data-dir="1" aria-label="Raise ${esc(r.category)} by Rp50.000">+</button>
      </div>
      <div class="bprow-foot"><span>In sheet ${rp(r.current)}</span>${withProposal ? (v !== r.proposed ? `<button class="link" type="button" data-action="bd-use" data-cat="${esc(r.category)}">Use ${rpShort(r.proposed)}</button>` : `<span class="st--good">${icon('check', 'ic-xs')} Matches proposal</span>`) : ''}</div>
    </div>`;
  }
  function bpFoot() {
    const n = bdChanges().length;
    return `<div class="bp-save"><button class="btn btn-primary btn-block" type="button" data-action="bd-save" ${n ? '' : 'disabled'}>${n ? `Save ${plural(n, 'change', 'changes')} to sheet Anggaran` : 'No changes to save'}</button>
      <p class="method">Saving writes only column B (Anggaran Bulanan) of sheet Anggaran. Everything else in the sheet stays as it is.</p></div>`;
  }
  function bdSet(cat, v) {
    const D = bdraft();
    D[cat] = Math.max(0, Math.min(1e12, Math.round(Number(v) || 0)));
    render();
  }
  async function saveBudgets(btn) {
    const D = bdraft(), changes = bdChanges();
    if (!changes.length) return;
    if (!DEMO && !navigator.onLine) { toast('You’re offline. Budgets are saved straight to the sheet, so connect first.', 'error'); return; }
    const list = changes.map((b) => `<div class="dlg-row"><span>${esc(b.category)}</span><span>${rpShort(b.amount)} → <b>${rpShort(D[b.category])}</b></span></div>`).join('');
    const ok = await confirmDialog({ title: `Save ${plural(changes.length, 'budget', 'budgets')} to the sheet?`, body: `${list}<p class="muted small mt">Column B of sheet Anggaran will be updated.</p>`, ok: 'Save to sheet' });
    if (!ok) return;
    setBusy(btn, true);
    try {
      const res = await api('setBudgets', { items: changes.map((b) => ({ category: b.category, amount: D[b.category], expected: Math.round(b.amount || 0) })) });
      S.data.budgets = res.budgets || S.data.budgets;
      S.bdraft = null;
      invalidate(); saveCache();
      render();
      toast(`${plural(res.saved || changes.length, 'budget', 'budgets')} saved to sheet Anggaran`, 'success');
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
    return `<button class="rec" type="button" data-action="rec-open" data-q="${esc(i.label)}" data-t="${esc(i.type)}">
      <span class="tx-ic ${k === 'in' ? 'tx-ic--in' : k === 'tr' ? 'tx-ic--tr' : ''}">${icon(k === 'in' ? 'arrowIn' : k === 'tr' ? 'transfer' : 'arrowOut', 'ic-sm')}</span>
      <span class="tx-main"><span class="tx-title">${esc(i.label)}${i.confidence !== 'high' ? '<span class="tag">Likely</span>' : ''}</span><span class="tx-meta"><span>${esc(cadenceText(i))}</span></span></span>
      <span class="rec-r"><span class="tx-amt ${k === 'in' ? 'tx-amt--in' : ''}">${i.variable ? '≈ ' : ''}${rpShort(i.amount)}</span><span class="rec-next">${i.next ? `Next ${esc(fmtD(i.next))}` : 'Next date unclear'}</span></span></button>`;
  }
  function recurringCard() {
    const X = analytics();
    if (!X || X.error) return '';
    const R = X.R;
    const head = `<div class="card-head"><div><h2 class="card-title">Recurring</h2><p class="card-sub">${R.items.length ? `${plural(R.items.length, 'pattern', 'patterns')} found in the last 6 months` : 'Repeating payments in the last 6 months'}</p></div><span class="icon-well">${icon('repeat', 'ic-sm')}</span></div>`;
    if (!R.items.length) return `<section class="card">${head}${emptyState('No recurring transactions yet', 'A payment appears here once it repeats on the same day of the month, or every week, at least 2 to 3 times.')}</section>`;
    const groups = [[T_IN, 'Money in'], [T_OUT, 'Bills and commitments'], [T_TR, 'Transfers on autopilot']];
    const mIn = sum(R.items.filter((i) => i.type === T_IN), (i) => i.monthly), mOut = sum(R.items.filter((i) => i.type === T_OUT), (i) => i.monthly);
    const LIM = 4;
    let hidden = 0;
    const body = groups.map(([t, l]) => {
      const items = R.items.filter((i) => i.type === t);
      if (!items.length) return '';
      const show = S.recAll ? items : items.slice(0, LIM);
      hidden += items.length - show.length;
      return `<div class="group-label"><span>${l}</span><span>${items.length}</span></div><div class="list">${show.map(recRow).join('')}</div>`;
    }).join('');
    return `<section class="card">${head}
      <div class="tray"><div><span>In, monthly</span><b class="is-in">${rpShort(mIn)}</b></div><div><span>Out, monthly</span><b>${rpShort(mOut)}</b></div><div><span>Out vs in</span><b>${mIn ? pct(mOut / mIn) : '—'}</b></div></div>
      ${body}${hidden || S.recAll ? `<button class="more-btn" type="button" data-action="rec-more">${S.recAll ? 'Show fewer' : `Show ${hidden} more`}</button>` : ''}
      <p class="method">A pattern needs 2 to 3 hits on about the same day each month, or a steady weekly rhythm, and must still be active. Similar descriptions such as “Gaji” and “Gaji Bulanan” count as one. Tap a row to see its history.</p></section>`;
  }
  function habitsCard() {
    const X = analytics();
    if (!X || X.error || !X.R.habits.length) return '';
    const H = X.R.habits.slice(0, 5), max = Math.max(...H.map((h) => h.monthly)) || 1;
    return `<section class="card"><div class="card-head"><div><h2 class="card-title">Habits</h2><p class="card-sub">Frequent, irregular spending over the last ${H[0].window} days</p></div><span class="icon-well">${icon('coffee', 'ic-sm')}</span></div>
      <div class="list">${H.map((h) => `<button class="habit" type="button" data-action="rec-open" data-q="${esc(h.label)}" data-t="${T_OUT}">
        <span class="habit-main"><span class="tx-title">${esc(h.label)}</span><span class="tx-meta"><span>${dec1(h.perMonth)} times a month, about ${rpShort(h.avg)} each</span></span>
          <span class="hbar" aria-hidden="true"><i style="width:${((h.monthly / max) * 100).toFixed(1)}%"></i></span></span>
        <span class="rec-r"><span class="tx-amt">${rpShort(h.monthly)}</span><span class="rec-next">per month</span></span></button>`).join('')}</div></section>`;
  }

  function budgetCard() {
    const budgets = S.data.budgets;
    if (!budgets.length) return '';
    const X = analytics();
    const r = cycleRangeOf(today());
    const s = summarize(allTx(), r.from, r.to);
    const totalB = sum(budgets, (b) => b.amount);
    const totalS = sum(budgets, (b) => s.byCat.get(b.category) || 0);
    const outlook = X && !X.error ? X.B : [];
    const unbudgeted = budgets.filter((b) => !(b.amount > 0) && (s.byCat.get(b.category) || 0) > 0)
      .map((b) => `<div class="brow"><div class="brow-top"><span class="brow-name">${esc(b.category)}</span><span class="brow-val">${rpShort(s.byCat.get(b.category))} spent</span></div>
        <div class="brow-st">${icon('info', 'ic-xs')}<span>No budget set in sheet Anggaran</span></div></div>`).join('');
    const projTotal = sum(outlook, (b) => b.projected);
    return `<section class="card"><div class="card-head"><div><h2 class="card-title">This pay cycle</h2><p class="card-sub">${esc(fmtRange(r.from, r.to))}, against sheet Anggaran</p></div></div>
      <div class="budget-total"><span>${rp(totalS)} of ${rp(totalB)}</span><b>${totalB ? pct(totalS / totalB) : '—'}</b></div>
      <div class="track ${totalS > totalB ? 'track--crit' : ''}"><i style="width:${totalB ? Math.min(100, (totalS / totalB) * 100) : 0}%"></i></div>
      ${outlook.length ? `<p class="muted small mt">At your current pace, budgeted categories end the cycle at about ${rpShort(projTotal)}. The lighter part of each bar is that projection.</p>` : ''}
      ${outlook.map((b) => budgetRow(b, r)).join('')}${unbudgeted}
      ${!outlook.length && !unbudgeted ? '<p class="muted mt">No spending yet this month.</p>' : ''}</section>`;
  }
  function largestCard(P) {
    const top = allTx().filter((t) => t.t === T_OUT && t.d >= P.from && t.d <= P.to).sort((a, b) => b.m - a.m).slice(0, 3);
    if (!top.length) return '';
    return `<section class="card card--flush"><div class="card-head"><div><h2 class="card-title">Largest expenses</h2><p class="card-sub">${esc(P.sub)}</p></div></div><div class="list">${top.map(txRow).join('')}</div></section>`;
  }
  function issuesCard() {
    const issues = S.data.issues || [];
    const tz = S.data.meta && S.data.meta.timeZone;
    const tzWarn = tz && tz !== 'Asia/Jakarta';
    if (!issues.length && !tzWarn) return '';
    return `<section class="card"><div class="card-head"><div><h2 class="card-title">Spreadsheet checks</h2><p class="card-sub">Things to fix in Google Sheets</p></div></div>
      ${tzWarn ? `<div class="issue">${icon('alert', 'ic-xs')} <b>Time zone is ${esc(tz)}.</b> Set it to (GMT+07:00) Jakarta in File → Settings so TODAY() matches your day.</div>` : ''}
      ${issues.slice(0, 20).map((i) => `<div class="issue"><b>Transaksi row ${i.row}:</b> ${esc(i.problems.join('; '))}</div>`).join('')}
      ${issues.length > 20 ? `<p class="muted mt">…and ${issues.length - 20} more.</p>` : ''}</section>`;
  }

  /* ============================================================ ACCOUNTS */
  VIEWS.accounts = () => {
    if (!S.data) return skeleton('Accounts');
    const accs = S.data.accounts;
    const by = (n) => sum(accs.filter((a) => a.nature === n), (a) => a.balance);
    const liquid = by('Aset'), nonLiquid = by('Aset Non-Likuid'), liab = by('Liabilitas');
    const nw = liquid + nonLiquid - liab;
    const kinds = [...new Set(accs.map((a) => a.kind))].sort((a, b) => {
      const ia = KIND_ORDER.indexOf(a), ib = KIND_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const groups = kinds.map((k) => {
      const items = accs.filter((a) => a.kind === k);
      const debt = items.every((a) => a.nature === 'Liabilitas');
      return `<div class="acc-group-head"><span>${esc(KIND_LABEL[k] || k || 'Other')}</span><span>${debt ? 'Owed ' : ''}${rp(sum(items, (a) => a.balance))}</span></div>
        <div class="card card--flush" style="margin-top:0">${items.map((a) => {
          const isDebt = a.nature === 'Liabilitas';
          return `<button class="acc" type="button" data-action="acc-open" data-name="${esc(a.name)}">
            <span class="acc-ic">${esc((a.bank || a.name).replace(/^Bank\s+/i, '').slice(0, 2).toUpperCase())}</span>
            <span class="acc-main"><span class="acc-name">${esc(a.name)}</span><span class="acc-bank">${esc(a.bank || '')}${a.nature === 'Aset Non-Likuid' ? ', non-liquid' : ''}</span></span>
            <span class="acc-bal ${isDebt && a.balance ? 'acc-bal--debt' : ''}">${isDebt && a.balance ? `Owed ${rp(a.balance)}` : rp(a.balance)}</span></button>`;
        }).join('')}</div>`;
    }).join('');
    return `${topbar('Accounts', { back: 'home' })}${banners()}
      <section class="hero" aria-label="Net worth"><div class="hero-top"><span class="hero-label">Net worth</span><span class="pchip">${plural(accs.length, 'account', 'accounts')}</span></div>
        <div class="hero-value">${nw < 0 ? '−' : ''}<span class="cur">Rp</span>${NF.format(Math.abs(Math.round(nw)))}</div>
        <div class="tray"><div><span>Liquid</span><b>${rpShort(liquid)}</b></div><div><span>Non-liquid</span><b>${rpShort(nonLiquid)}</b></div><div><span>Owed</span><b>${rpShort(liab)}</b></div></div></section>
      <p class="note">Balances follow <b>Saldo Final</b> in sheet Rekening and refresh on every sync.</p>${groups}`;
  };

  /* ======================================================= DETAIL / DELETE */
  let DETAIL = null;
  function openTx(id) {
    const t = allTx().find((x) => x.id === id);
    if (!t) { toast('This entry no longer exists. Pull the latest data.', 'error'); return; }
    DETAIL = t;
    const a = txAmt(t);
    const row = (k, v) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
    openSheet(`<div class="detail">
      <div class="detail-top"><span class="pill">${shape(t.t, 12)}${esc(TYPE_LABEL[t.t] || t.t)}</span>
        <button class="icon-btn" type="button" data-action="sheet-close" aria-label="Close">${icon('x')}</button></div>
      <div class="detail-amt ${a.cls}">${a.txt}</div>
      <div class="detail-title">${esc(txTitle(t))}</div>
      <dl class="dl">
        ${t.t !== T_TR ? row('Category', t.c) : ''}
        ${t.t === T_TR ? row('From', t.a) + row('To', t.to) : row(t.t === T_IN ? 'Received in' : 'Paid from', t.a)}
        ${row('Date', fmtD(t.d, { dow: true, year: true }))}
        ${t.r ? `<div><dt>Receipt</dt><dd><a class="dl-link" href="${esc(t.r)}" target="_blank" rel="noopener">${icon('receipt', 'ic-sm')}Open photo</a></dd></div>` : ''}
        ${t.pending ? row('Status', t.failed ? `Not saved — ${t.error}` : 'Waiting to sync') : row('Spreadsheet', `Transaksi · row ${t.row}`)}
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
      body: `<b>${esc(txTitle(t))}</b> · ${esc(rp(t.m))} · ${esc(fmtD(t.d, { year: true }))}<br>${t.pending ? 'It hasn’t reached your spreadsheet yet.' : 'The row will also be removed from your spreadsheet. This can’t be undone from the app.'}`,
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
    if (e.code === 'NETWORK') { toast('No connection. Nothing was changed — try again when you’re online.', 'error'); return; }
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
    const el = openSheet(`<div class="form ${base ? 'pad-hidden' : ''}" id="form" data-type="${type}">
        <div class="form-head"><button class="icon-btn" type="button" data-action="sheet-close" aria-label="Close">${icon('x')}</button>
          <h2>${base ? 'Edit transaction' : 'New transaction'}</h2><span></span></div>
        ${base ? '' : `<div class="capture" id="f-capture"><button class="cap-btn" type="button" data-action="cap-voice">${icon('mic')}Speak</button><button class="cap-btn" type="button" data-action="cap-receipt">${icon('receipt')}Scan receipt</button></div>`}
        <div class="seg" role="group" aria-label="Type">${[T_OUT, T_IN, T_TR].map((t) => `<button class="seg-btn" type="button" data-action="f-type" data-v="${t}" aria-pressed="${t === type}">${shape(t, 11)}${TYPE_LABEL[t]}</button>`).join('')}</div>
        <button class="amount" type="button" id="f-amount" data-action="f-pad-show" aria-label="Amount"><span class="amount-cur">Rp</span><span class="amount-val" id="f-amount-val">0</span></button>
        <p class="f-err" id="e-amount" role="alert"></p>
        <div class="form-body" id="f-body">
          <div id="f-draft"></div>
          <section class="fsec" id="sec-cat"><h3>Category</h3><div class="chips rows2" id="f-cats"></div><p class="f-err" id="e-cat" role="alert"></p></section>
          <section class="fsec" id="sec-acc"><h3 id="lbl-acc">Paid from</h3><div class="chips scroll" id="f-accs"></div><p class="f-err" id="e-acc" role="alert"></p></section>
          <section class="fsec" id="sec-to"><h3>To account</h3><div class="chips scroll" id="f-tos"></div><p class="f-err" id="e-to" role="alert"></p></section>
          <section class="fsec" id="sec-date"><h3>Date</h3><div class="chips wrap" id="f-dates"></div><p class="f-err" id="e-date" role="alert"></p></section>
          <section class="fsec" id="sec-desc"><h3>Note <span class="opt">· optional</span></h3>
            <input class="input" id="f-desc" list="f-desc-list" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="What was it for?" value="${esc(F.desc)}">
            <datalist id="f-desc-list"></datalist></section>
        </div>
        <div class="keypad" id="f-pad">${KEYS.map((k) => `<button class="key ${k === 'back' || k === '000' ? 'key--fn' : ''}" type="button" data-action="f-key" data-k="${k}" ${k === 'back' ? 'aria-label="Delete digit (hold to clear)"' : ''}>${k === 'back' ? icon('backspace') : k}</button>`).join('')}</div>
        <div class="form-foot"><button class="btn btn-primary btn-block" type="button" id="f-save" data-action="f-save"></button></div>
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
    const n = F.amountTouched || F.mode === 'add' ? Number(F.amount || 0) : F.amountExact;
    v.textContent = NF.format(n);
    $('#f-amount').classList.toggle('is-empty', !n);
  }
  function renderTypeParts() {
    const form = $('#form');
    form.dataset.type = F.type;
    $$('[data-action="f-type"]', form).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === F.type)));
    $('#sec-cat').hidden = F.type === T_TR;
    $('#sec-to').hidden = F.type !== T_TR;
    $('#lbl-acc').textContent = F.type === T_IN ? 'Received in' : F.type === T_TR ? 'From account' : 'Paid from';
    $('#f-save').textContent = F.mode === 'edit' ? 'Save changes' : `Save ${TYPE_LABEL[F.type].toLowerCase()}`;
    renderCats(); renderAccs(); renderTos();
  }
  const chipBtn = (action, v, on, label = v) => `<button class="chip" type="button" data-action="${action}" data-v="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  const moreSelect = (change, options, label = 'More…') => (options.length
    ? `<span class="chip chip--select">${esc(label)}<select data-change="${change}" aria-label="${esc(label)}"><option value="">${esc(label)}</option>${options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select></span>` : '');
  function renderCats() {
    if (F.type === T_TR) return;
    const cats = S.data.categories;
    let primary = (F.type === T_IN ? cats.income : cats.expense).slice();
    if (!primary.length) primary = cats.all.filter((c) => c !== cats.transfer);
    if (F.category && !primary.includes(F.category)) primary.push(F.category);
    const rest = cats.all.filter((c) => !primary.includes(c) && c !== cats.transfer);
    $('#f-cats').innerHTML = primary.map((c) => chipBtn('f-cat', c, F.category === c)).join('') + moreSelect('f-cat-more', rest, F.type === T_IN ? 'Other (e.g. refund)…' : 'More…');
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
  function accChips(boxId, action, selected, ranked, exclude) {
    let top = ranked.filter((n) => n !== exclude).slice(0, 5);
    if (selected && !top.includes(selected)) top = [selected].concat(top.slice(0, 4));
    const rest = S.data.accounts.map((a) => a.name).filter((n) => !top.includes(n) && n !== exclude);
    $(boxId).innerHTML = top.map((n) => chipBtn(action, n, selected === n)).join('') + moreSelect(`${action}-more`, rest, 'All accounts…');
  }
  function renderAccs() { accChips('#f-accs', 'f-acc', F.account, topAccounts(F.type), ''); }
  function renderTos() { if (F.type === T_TR) accChips('#f-tos', 'f-to', F.to, topAccounts(T_TR, 'to'), F.account); }
  function renderDates() {
    const t = today(), y = addDays(t, -1);
    const custom = F.date !== t && F.date !== y;
    $('#f-dates').innerHTML = chipBtn('f-date', t, F.date === t, 'Today') + chipBtn('f-date', y, F.date === y, 'Yesterday') +
      `<span class="chip chip--select ${custom ? 'chip--picked' : ''}">${icon('calendar', 'ic-sm')}${custom ? esc(fmtD(F.date, { dow: true, year: true })) : 'Pick a date'}<input type="date" data-change="f-date-pick" value="${esc(F.date)}" aria-label="Pick a date" style="position:absolute;inset:0;opacity:0;width:100%;height:100%"></span>`;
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
      if (first) $(`#e-${first}`).scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'center' });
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
    $('#form').classList.toggle('pad-hidden', dr.amount > 0);
    renderAmount(); renderTypeParts(); renderDates(); renderDraft();
    const cap = $('#f-capture'); if (cap) cap.hidden = true;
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
      const note = c.field === 'date' && dr.date ? `${fmtD(dr.date, { dow: true })} · ${c.note}` : c.note;
      return `<li class="dc dc--${st}" data-f="${c.field}">${icon(st === 'ok' || st === 'done' ? 'check' : st === 'check' ? 'alert' : 'info', 'ic-xs')}<b>${esc(FIELD_LABEL[c.field] || c.field)}</b><span>${esc(note)}</span></li>`;
    }).join('');
    const sub = isR ? 'Nothing is saved until you press Save. Check the marked fields against the photo.' : `“${dr.heard}”`;
    box.innerHTML = `<div class="draft">
        <div class="draft-head">${lead}<div class="draft-t"><b>${isR ? 'Filled from your receipt' : 'Filled from what you said'}</b><small>${esc(sub)}</small></div></div>
        <ul class="draft-list">${items}</ul>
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
      d.type === T_TR ? esc(`${d.account || '?'} → ${d.toAccount || '?'}`) : d.account ? esc(d.account) : '',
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
      <div class="dlg-body">The photo is saved in your Google Drive (folder “MonMa – Struk”) and read by Google’s text recognition. You check the details before anything is saved.</div>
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
  /** Phone photos are 3–12 MB; OCR reads a ~1500 px JPEG just as well and it uploads in seconds. */
  async function shrinkImage(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
      src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    }
    const w0 = src.width, h0 = src.height;
    const k = Math.min(1, 2200 / Math.max(w0, h0), 1500 / Math.min(w0, h0));
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(src, 0, 0, w, h);
    if (src.close) src.close();
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.84));
    if (!blob) throw new Error('encode');
    const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
    return { b64, mime: 'image/jpeg', url: URL.createObjectURL(blob), size: blob.size };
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
        <p class="scan-t"><span class="spin" aria-hidden="true"></span>Reading your receipt…</p><p class="scan-s">Usually 5–15 seconds.</p>
        <div class="dlg-actions dlg-actions--one"><button class="btn btn-ghost" type="button" data-action="sheet-close">Cancel</button></div></div>`,
    { dialog: true, onClose: () => { if (SCAN === token) SCAN = null; } });
    let img;
    try { img = await shrinkImage(file); } catch (e) {
      if (SCAN === token) { SCAN = null; closeSheet(); }
      toast('This photo couldn’t be opened. Try another one.', 'error'); return;
    }
    const im = $('#scan-img', el); if (im) im.src = img.url;
    try {
      const res = await api('scanReceipt', { image: img.b64, mime: img.mime });
      if (SCAN !== token || !F) { discardReceipt(res.receipt); URL.revokeObjectURL(img.url); return; } // cancelled
      SCAN = null; closeSheet();
      setReceipt(res.receipt, img.url);
      applyDraft(window.PFCapture.parseReceipt(res.text, captureCtx()));
    } catch (e) {
      const mine = SCAN === token && F;
      const rc = e.data && e.data.receipt;
      if (!mine) { if (rc) discardReceipt(rc); URL.revokeObjectURL(img.url); return; }
      SCAN = null; closeSheet();
      if (e.code === 'OCR' && rc) {
        setReceipt(rc, img.url);
        F.draft = { source: 'receipt', checks: [{ field: 'amount', status: 'missing', note: 'The text couldn’t be read. The photo is attached — fill in the details.' }] };
        F.look = { amount: 'missing' };
        $('#form').classList.remove('pad-hidden');
        renderDraft(); const cap = $('#f-capture'); if (cap) cap.hidden = true;
        return;
      }
      URL.revokeObjectURL(img.url);
      if (e.code === 'SETUP') {
        await confirmDialog({ title: 'Turn on receipts first', body: 'In the Apps Script editor: <b>Services (+)</b> → <b>Drive API</b> → Add. Run <b>checkReceiptSetup</b> once and allow access. Then <b>Deploy → Manage deployments → Edit → Version: New version → Deploy</b>.', ok: 'OK', cancel: 'Close' });
        return;
      }
      if (e.code === 'BAD_REQUEST' && /unknown action/i.test(e.message || '')) {
        await confirmDialog({ title: 'Update Code.gs first', body: 'Scanning receipts needs Code.gs version 1.2.0 in Apps Script, plus the Drive API service. Paste it, then Deploy → Manage deployments → Edit → Version: New version → Deploy. The Web App URL stays the same.', ok: 'OK', cancel: 'Close' });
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
    if (s === 1) return 'Calendar month (1st to last day)';
    return `Your month runs from day ${s} to day ${s - 1} of the next month`;
  }
  function openSettings() {
    const m = (S.data && S.data.meta) || {}, sec = m.security || {};
    const tzWarn = m.timeZone && m.timeZone !== 'Asia/Jakarta';
    openSheet(`<h2 class="sheet-title">Settings</h2>
      <h3 class="set-h">Preferences</h3>
      <div class="set-group">
        <label class="set-row"><span><b>Month starts on</b><small id="cyc-note">${esc(cycleNote())}</small></span>
          <select class="select" data-change="set-cycle" aria-label="Month starts on">${Array.from({ length: 28 }, (_, i) => i + 1).map((d) => `<option value="${d}" ${d === prefs.cycleStart ? 'selected' : ''}>Day ${d}</option>`).join('')}</select></label>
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
        <div class="set-row"><span><b>Server security log</b><small>${NF.format(sec.failedAttempts || 0)} failed key attempt(s)${sec.lastFailedAt ? ` · last ${esc(fmtStamp(sec.lastFailedAt))}` : ''}</small></span></div>
        <button class="set-row danger" type="button" data-action="set-remove"><span><b>Remove from this phone</b><small>Deletes the saved key, PIN and offline copy here. Your spreadsheet is not touched.</small></span></button>
      </div>
      <p class="about">MonMa ${APP_VERSION}${DEMO ? ' · demo mode with sample data' : ''}</p>`);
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
    destroyCharts();
    const app = $('#app');
    const g = S.gate;
    if (g === 'config') {
      app.innerHTML = `<div class="gate"><div class="logo">${logoSVG()}</div><div class="brand">MonMa</div><h1>One more step</h1>
        <p>Open <b>config.js</b> and paste your Apps Script Web App URL into <b>API_URL</b>, then upload it again. Use <b>'DEMO'</b> to try the app with sample data.</p></div>`;
      return;
    }
    if (g === 'key' || g === 'rekey') {
      app.innerHTML = `<div class="gate"><div class="logo">${logoSVG()}</div><div class="brand">MonMa</div>
        <h1>${g === 'rekey' ? 'Enter your new access key' : 'Connect your spreadsheet'}</h1>
        <p>${DEMO ? 'Demo mode: type <b>DEMO</b> to explore with sample data.' : 'Enter the access key shown when you ran <b>setup</b> in Apps Script (or from the spreadsheet menu PF Tracker → Create / reset access key).'}</p>
        <input class="input keyfield" id="key-input" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${DEMO ? 'DEMO' : 'XXXXX-XXXXX-XXXXX-XXXXX'}" maxlength="23" aria-label="Access key">
        <p class="pin-msg" id="key-msg" role="alert"></p>
        <button class="btn btn-primary" type="button" data-action="key-connect">Connect</button>
        <p class="gate-foot">The key is stored encrypted on this phone and protected by your PIN.</p></div>`;
      setTimeout(() => { const i = $('#key-input'); if (i) i.focus(); }, 60);
      return;
    }
    const titles = {
      unlock: ['Enter your PIN', 'MonMa is locked.'],
      create: ['Create a 6-digit PIN', 'You’ll use it to open MonMa on this phone.'],
      confirm: ['Enter the PIN again', 'Just to be sure.'],
      'change-old': ['Enter your current PIN', 'Then choose a new one.'],
      'change-new': ['Choose a new PIN', '6 digits.'],
      'change-confirm': ['Enter the new PIN again', 'Just to be sure.'],
    };
    const [title, sub] = titles[PIN.mode];
    const changing = PIN.mode.startsWith('change');
    app.innerHTML = `<div class="gate"><div class="logo">${logoSVG()}</div><div class="brand">MonMa</div><h1>${title}</h1><p>${sub}</p>
      <div class="pin-dots ${PIN.busy ? 'is-busy' : ''}" id="pin-dots" aria-label="PIN entered: ${PIN.value.length} of ${PIN_LEN}">${Array.from({ length: PIN_LEN }, (_, i) => `<i class="${i < PIN.value.length ? 'on' : ''}"></i>`).join('')}</div>
      <p class="pin-msg" id="pin-msg" role="alert"></p>
      <div class="pinpad">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => `<button class="pinkey" type="button" data-action="pin-key" data-k="${k}">${k}</button>`).join('')}
        ${changing ? '<button class="pinkey pinkey--ghost" type="button" data-action="pin-cancel" style="font-size:14px;font-weight:650">Cancel</button>' : '<span></span>'}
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
    Object.assign(S, { cryptoKey: key, accessKey, unlocked: true, gate: null, data: null, outbox: [] });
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
        toast('Too many wrong PINs. MonMa was reset on this phone — enter your access key to set it up again.', 'error', { duration: 9000 });
        return undefined;
      }
      const left = PIN_MAX_FAILS - fails;
      return pinError(left <= 3 ? `Wrong PIN. ${plural(left, 'try', 'tries')} left before the app resets.` : 'Wrong PIN. Try again.');
    }
    store.del(LS.fails);
    Object.assign(S, { cryptoKey: key, accessKey: secret.accessKey, unlocked: true, gate: null });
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
    'period': (el) => {
      if (el.dataset.mode === 'custom') return openCustomPeriod();
      S.period.mode = el.dataset.mode; render();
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
    'bd-step': (el) => { const D = bdraft(), st = (analytics() || {}).BP ? analytics().BP.step : 50000; const cur = D[el.dataset.cat] || 0; bdSet(el.dataset.cat, Number(el.dataset.dir) > 0 ? Math.floor(cur / st) * st + st : Math.ceil(cur / st) * st - st); },
    'bd-use': (el) => { const r = analytics().BP.rows.find((x) => x.category === el.dataset.cat); if (r) bdSet(r.category, r.proposed); },
    'bd-use-all': () => { const D = bdraft(); analytics().BP.rows.forEach((r) => { D[r.category] = r.proposed; }); render(); toast('All proposals applied to your plan. Review, then save.', 'info'); },
    'bd-reset': () => { S.bdraft = null; render(); },
    'bd-save': (el) => saveBudgets(el),
    'proj-how': () => openProjectionHow(),
    'rec-more': () => { S.recAll = !S.recAll; render(); },
    'rec-open': (el) => { Object.assign(S.hist, { q: el.dataset.q || '', type: el.dataset.t || 'all', cat: '', acc: '', from: '', to: '', limit: 60 }); go('history'); },
    'cat-drill': (el) => {
      const P = periodRange();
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
    'h-type': (el) => { S.hist.type = el.dataset.v; S.hist.limit = 60; render(); },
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
    'f-acc': (el) => { F.account = el.dataset.v; F.accTouched = true; if (F.to === F.account) F.to = ''; renderAccs(); renderTos(); clearErr('acc'); lookDone('account'); },
    'f-to': (el) => { F.to = el.dataset.v; renderTos(); clearErr('to'); lookDone('to'); },
    'f-date': (el) => { F.date = el.dataset.v; renderDates(); clearErr('date'); lookDone('date'); },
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
        title: 'Remove MonMa from this phone?',
        body: `This deletes the saved key, PIN and offline copy on this phone. Your spreadsheet is not changed.${pend ? `<br><b>${plural(pend, 'entry hasn’t', 'entries haven’t')} synced yet and will be lost.</b>` : ''}`,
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
        title: 'Reset MonMa on this phone?',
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
      case 'f-cat-more': if (v) { F.category = v; F.catTouched = true; renderCats(); clearErr('cat'); lookDone('category'); } break;
      case 'f-acc-more': if (v) { F.account = v; F.accTouched = true; if (F.to === v) F.to = ''; renderAccs(); renderTos(); clearErr('acc'); lookDone('account'); } break;
      case 'f-to-more': if (v) { F.to = v; renderTos(); clearErr('to'); lookDone('to'); } break;
      case 'f-date-pick': if (v) { F.date = v; renderDates(); clearErr('date'); lookDone('date'); } break;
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
    if (F && !typing && SHEETS.length) {
      if (/^\d$/.test(e.key)) { pressKey(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { pressKey('back'); e.preventDefault(); }
      else if (e.key === 'Enter') { submitForm($('#f-save')); e.preventDefault(); }
    }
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
    if (document.fonts && document.fonts.load) document.fonts.load(`600 12px ${FONT_STACK}`).then(() => { if (S.unlocked && Object.keys(S.charts).length) render(); }).catch(() => {});
  }

  async function init() {
    try { history.replaceState({ pf: 0 }, ''); } catch (e) { /* sandboxed */ }
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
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
  window.PFApp = { state: S, prefs, periodRange, summarize, allTx, cycleRangeOf, analytics };
  init();
})();
