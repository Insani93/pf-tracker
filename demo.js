/* =====================================================================
 *  MonMa — demo.js
 *  In-browser fake backend, used only when config.js has API_URL: 'DEMO'.
 *  Sample data is synthetic (not your real spreadsheet).
 * ===================================================================== */
window.PFDemo = (() => {
  'use strict';
  const LSK = 'pf.demo.v3';
  const CATS = ['Makan & Belanja Harian', 'Transportasi & BBM', 'Tagihan & Utilitas', 'Cicilan/KPR', 'Anak & Pendidikan', 'Kesehatan', 'Belanja & Rumah Tangga', 'Hiburan & Langganan', 'Asuransi', 'Sumbangan', 'Lain-lain', 'Gaji', 'Tunjangan & Bonus', 'Hasil Investasi', 'Pendapatan Lain', 'Transfer Antar Rekening'];
  const BUDGETS = [5000000, 900000, 1500000, 0, 3300000, 1000000, 2500000, 400000, 650000, 400000, 300000];
  const ACCOUNTS = [
    { name: 'Payroll Savings', bank: 'Bank Mandiri', kind: 'Tabungan', nature: 'Aset', opening: 6200000 },
    { name: 'Daily Savings', bank: 'BCA', kind: 'Tabungan', nature: 'Aset', opening: 9800000 },
    { name: 'Digital Pockets', bank: 'Jago', kind: 'Tabungan', nature: 'Aset', opening: 14100000 },
    { name: 'Gold Savings', bank: 'Bank Mandiri', kind: 'Tabungan', nature: 'Aset', opening: 18500000 },
    { name: '3-Month Deposit', bank: 'Superbank', kind: 'Deposito', nature: 'Aset', opening: 50000000 },
    { name: '6-Month Deposit', bank: 'Krom', kind: 'Deposito', nature: 'Aset', opening: 80000000 },
    { name: '12-Month Deposit', bank: 'Bank Mandiri', kind: 'Deposito', nature: 'Aset', opening: 35000000 },
    { name: 'Mutual Funds', bank: 'Bank Mandiri', kind: 'Investasi', nature: 'Aset', opening: 27000000 },
    { name: 'Cooperative Deposit', bank: 'Koperasi', kind: 'Deposito', nature: 'Aset', opening: 15000000 },
    { name: 'GoPay', bank: 'GoPay', kind: 'E-Wallet', nature: 'Aset', opening: 250000 },
    { name: 'ShopeePay', bank: 'ShopeePay', kind: 'E-Wallet', nature: 'Aset', opening: 90000 },
    { name: 'LinkAja', bank: 'LinkAja', kind: 'E-Wallet', nature: 'Aset', opening: 140000 },
    { name: 'Pension Fund', bank: 'DPLK', kind: 'Dana Pensiun', nature: 'Aset Non-Likuid', opening: 92000000 },
    { name: 'Employer Pension', bank: 'Bank Mandiri', kind: 'Dana Pensiun', nature: 'Aset Non-Likuid', opening: 60000000 },
    { name: 'Credit Card', bank: 'Bank Mandiri', kind: 'Kartu Kredit', nature: 'Liabilitas', opening: 0 },
  ];
  const SPEND = {
    'Makan & Belanja Harian': [['Kopi', 18000, 32000], ['Makan siang', 25000, 60000], ['Sarapan', 12000, 25000], ['Indomaret', 15000, 90000], ['Makan malam', 40000, 180000]],
    'Transportasi & BBM': [['Gocar', 22000, 65000], ['KRL', 3000, 8000], ['Pertamina', 150000, 350000], ['Parkir', 5000, 15000]],
    'Belanja & Rumah Tangga': [['Superindo', 120000, 450000], ['Shopee', 60000, 350000], ['Laundry', 40000, 90000], ['Air minum & gas', 60000, 110000]],
    'Hiburan & Langganan': [['Bioskop', 50000, 120000]],
    'Kesehatan': [['Apotek', 35000, 160000]],
    'Lain-lain': [['Admin bank', 6500, 15000]],
  };
  const EWALLET = ['GoPay', 'ShopeePay', 'LinkAja'];

  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const id = () => Math.random().toString(16).slice(2, 14).padEnd(12, '0');

  function generate() {
    const r = rng(20261117);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const between = (a, b) => Math.round((a + r() * (b - a)) / 500) * 500;
    const out = [];
    const end = new Date(); end.setHours(0, 0, 0, 0);
    const start = new Date(end); start.setMonth(start.getMonth() - 3); start.setDate(1);
    let card = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const day = iso(d), dom = d.getDate();
      if (dom === 25) {
        out.push({ d: day, a: 'Payroll Savings', t: 'Masuk', c: 'Gaji', n: 'Gaji bulanan', m: 24500000, to: '' });
        out.push({ d: day, a: 'Payroll Savings', t: 'Transfer', c: 'Transfer Antar Rekening', n: 'Pindah ke tabungan harian', m: 6000000, to: 'Daily Savings' });
        out.push({ d: day, a: 'Daily Savings', t: 'Keluar', c: 'Anak & Pendidikan', n: 'Daycare', m: 3100000, to: '' });
      }
      if (dom === 26) out.push({ d: day, a: 'Payroll Savings', t: 'Transfer', c: 'Transfer Antar Rekening', n: 'Iuran DPLK', m: 1000000, to: 'Pension Fund' });
      if (dom === 3) out.push({ d: day, a: '6-Month Deposit', t: 'Masuk', c: 'Hasil Investasi', n: 'Net bunga deposito', m: 312000, to: '' });
      if (dom === 6) out.push({ d: day, a: 'Payroll Savings', t: 'Keluar', c: 'Tagihan & Utilitas', n: 'Listrik', m: between(450000, 620000), to: '' });
      if (dom === 8) out.push({ d: day, a: 'Daily Savings', t: 'Keluar', c: 'Tagihan & Utilitas', n: 'Internet', m: 385000, to: '' });
      if (dom === 12) out.push({ d: day, a: 'Payroll Savings', t: 'Keluar', c: 'Asuransi', n: 'Premi asuransi kesehatan', m: 650000, to: '' });
      if (dom === 14) { out.push({ d: day, a: 'Credit Card', t: 'Keluar', c: 'Hiburan & Langganan', n: 'Video streaming', m: 54000, to: '' }); card += 54000; }
      if (dom === 17 && card > 0) { out.push({ d: day, a: 'Payroll Savings', t: 'Transfer', c: 'Transfer Antar Rekening', n: 'Bayar kartu kredit', m: card, to: 'Credit Card' }); card = 0; }
      if (d.getDay() === 0) out.push({ d: day, a: 'Daily Savings', t: 'Keluar', c: 'Sumbangan', n: 'Persembahan', m: 100000, to: '' });
      if ([1, 10, 19].includes(dom)) EWALLET.forEach((w) => out.push({ d: day, a: 'Daily Savings', t: 'Transfer', c: 'Transfer Antar Rekening', n: `Top up ${w}`, m: 400000, to: w }));
      const n = 1 + Math.floor(r() * 3.2);
      for (let i = 0; i < n; i++) {
        const cat = r() < 0.55 ? 'Makan & Belanja Harian' : pick(Object.keys(SPEND));
        const [name, lo, hi] = pick(SPEND[cat]);
        const roll = r();
        const acc = cat === 'Transportasi & BBM' && name === 'Gocar' ? 'GoPay' : roll < 0.35 ? pick(EWALLET) : roll < 0.5 ? 'Credit Card' : pick(['Payroll Savings', 'Daily Savings', 'Digital Pockets']);
        const m = between(lo, hi);
        if (acc === 'Credit Card') card += m;
        out.push({ d: day, a: acc, t: 'Keluar', c: cat, n: name, m, to: '' });
      }
    }
    out.forEach((t, i) => { t.id = id(); t.row = 5 + i; });
    return out;
  }

  function load() {
    try { const s = JSON.parse(localStorage.getItem(LSK) || 'null'); if (s && s.tx) return s; } catch (e) { /* regenerate */ }
    const s = { tx: generate() };
    save(s);
    return s;
  }
  function save(s) { try { localStorage.setItem(LSK, JSON.stringify(s)); } catch (e) { /* ignore */ } }
  function reindex(s) { s.tx.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.row - b.row)); s.tx.forEach((t, i) => { t.row = 5 + i; }); }
  function accounts(s) {
    return ACCOUNTS.map((a) => {
      let inc = 0, out = 0, tin = 0, tout = 0;
      s.tx.forEach((t) => {
        if (t.a === a.name && t.t === 'Masuk') inc += t.m;
        if (t.a === a.name && t.t === 'Keluar') out += t.m;
        if (t.t === 'Transfer' && t.to === a.name) tin += t.m;
        if (t.t === 'Transfer' && t.a === a.name) tout += t.m;
      });
      const bal = a.nature === 'Liabilitas' ? a.opening + out - inc - (tin - tout) : a.opening + inc - out + tin - tout;
      return { name: a.name, bank: a.bank, kind: a.kind, nature: a.nature, balance: bal };
    });
  }
  const fail = (code, error) => Object.assign(new Error(error), { code });
  const delay = () => new Promise((r) => setTimeout(r, 250 + Math.random() * 350));

  function validate(p) {
    const names = ACCOUNTS.map((a) => a.name), errs = [];
    if (!['Masuk', 'Keluar', 'Transfer'].includes(p.type)) errs.push('Type is not valid');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) errs.push('Date is not valid');
    if (!(Number(p.amount) > 0)) errs.push('Amount must be greater than 0');
    if (!names.includes(p.account)) errs.push('Account is not listed');
    if (p.type === 'Transfer' && (!names.includes(p.toAccount) || p.toAccount === p.account)) errs.push('Destination account is not valid');
    if (p.type !== 'Transfer' && !CATS.includes(p.category)) errs.push('Category is not listed');
    if (errs.length) throw fail('VALIDATION', errs.join('. '));
    return { d: p.date, a: p.account, t: p.type, c: p.type === 'Transfer' ? 'Transfer Antar Rekening' : p.category, n: String(p.description || '').slice(0, 200), m: Math.round(Number(p.amount) * 100) / 100, to: p.type === 'Transfer' ? p.toAccount : '' };
  }
  const same = (a, b) => a.d === b.d && a.a === b.a && a.t === b.t && a.c === b.c && a.n === b.n && (a.to || '') === (b.to || '') && Math.abs(a.m - b.m) < 0.005;

  async function handle(action, p, key) {
    await delay();
    if (window.PF_DEMO_OFFLINE) throw fail('NETWORK', 'Cannot reach the server'); // lets you try offline mode
    if (String(key || '').toUpperCase() !== 'DEMO') throw fail('UNAUTHORIZED', 'Access key is not valid');
    const s = load();
    if (action === 'ping') return { ok: true, version: 'demo', spreadsheet: 'Demo spreadsheet' };
    if (action === 'bootstrap') {
      return {
        ok: true,
        meta: { spreadsheet: 'Demo spreadsheet (sample data)', timeZone: 'Asia/Jakarta', serverTime: new Date().toISOString(), version: 'demo', security: { failedAttempts: 0 } },
        accounts: accounts(s),
        categories: { all: CATS, expense: CATS.slice(0, 11), income: CATS.slice(11, 15), transfer: 'Transfer Antar Rekening' },
        budgets: budgetsOf(s),
        transactions: s.tx.map((t) => Object.assign({}, t)),
        issues: [],
      };
    }
    if (action === 'add') {
      const existing = s.tx.find((t) => t.id === p.id);
      if (existing) return { ok: true, duplicate: true, tx: existing, accounts: accounts(s) };
      const tx = Object.assign({ id: p.id || id(), row: 0 }, validate(p), receiptOf(p.receipt) ? { r: receiptOf(p.receipt) } : {});
      const after = s.tx.filter((t) => t.d <= tx.d).length;
      s.tx.splice(after, 0, tx); s.tx.forEach((t, i) => { t.row = 5 + i; });
      save(s);
      return { ok: true, tx: Object.assign({}, tx), accounts: accounts(s) };
    }
    if (action === 'update' || action === 'delete') {
      const i = s.tx.findIndex((t) => t.id === p.id);
      if (i < 0) throw fail('NOT_FOUND', 'This transaction no longer exists in the spreadsheet');
      if (p.expected && !same(s.tx[i], p.expected)) throw fail('CONFLICT', 'This transaction was changed in the spreadsheet after you opened it');
      if (action === 'delete') { s.tx.splice(i, 1); reindex(s); save(s); return { ok: true, id: p.id, accounts: accounts(s) }; }
      Object.assign(s.tx[i], validate(p));
      if (p.receipt !== undefined) s.tx[i].r = receiptOf(p.receipt);
      reindex(s); save(s);
      return { ok: true, tx: Object.assign({}, s.tx.find((t) => t.id === p.id)), accounts: accounts(s) };
    }
    if (action === 'setBudgets') {
      const cur = budgetsOf(s), items = Array.isArray(p.items) ? p.items : [];
      if (!items.length) throw fail('VALIDATION', 'There is no budget to save.');
      const conflicts = [];
      for (const it of items) {
        const b = cur.find((x) => x.category === it.category);
        if (!b) throw fail('VALIDATION', `Category "${it.category}" is not in sheet Anggaran.`);
        if (!(Number(it.amount) >= 0) || Math.round(it.amount) !== Number(it.amount)) throw fail('VALIDATION', `The budget for "${it.category}" must be a whole rupiah amount.`);
        if (it.expected != null && Number(it.expected) !== b.amount) conflicts.push({ category: b.category, sheet: b.amount });
      }
      if (conflicts.length) throw Object.assign(fail('CONFLICT', 'Budgets were changed in the sheet after the app loaded them. Review and save again.'), { data: { conflicts, budgets: cur } });
      s.budgets = Object.fromEntries(cur.map((b) => [b.category, b.amount]));
      for (const it of items) s.budgets[it.category] = Number(it.amount);
      save(s);
      return { ok: true, saved: items.length, budgets: budgetsOf(s) };
    }
    if (action === 'scanReceipt') {
      if (!/^image\/(jpeg|png|webp)$/.test(p.mime || '') || !p.image) throw fail('VALIDATION', 'Send the receipt as a JPEG, PNG or WebP photo.');
      await new Promise((r) => setTimeout(r, 1400)); // Drive OCR takes a few seconds
      const rid = 'demo-' + id();
      return { ok: true, text: sampleReceipt(), receipt: { id: rid, url: 'https://drive.google.com/file/d/' + rid + '/view', name: 'Struk (demo).jpg' } };
    }
    if (action === 'rereadReceipt') return { ok: true, text: sampleReceipt() };
    if (action === 'discardReceipt') return { ok: true };
    throw fail('BAD_REQUEST', 'Unknown action');
  }
  const receiptOf = (v) => (/^https:\/\/(drive|docs)\.google\.com\//.test(String(v || '')) ? String(v) : '');
  // Sample text in the shape Google Drive OCR returns for a minimarket receipt (synthetic)
  function sampleReceipt() {
    const d = new Date();
    const dt = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}-${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return ['INDOMARET', 'PT. INDOMARCO PRISMATAMA', 'JL. CONTOH RAYA NO. 1', 'NPWP: 01.000.000.0-000.000', dt + ' 2.0.27 DEMO/01',
      'AQUA 600ML 2 3.500 7.000', 'INDOMIE GORENG 5 3.100 15.500', 'ROTI TAWAR 1 23.000 23.000',
      'HARGA JUAL : 45.500', 'TOTAL : 45.500', 'NON TUNAI : 45.500', 'GOPAY', 'PPN : 4.103', 'TERIMA KASIH'].join('\n');
  }
  function budgetsOf(s) { return CATS.slice(0, 11).map((c, i) => ({ category: c, amount: s.budgets && c in s.budgets ? s.budgets[c] : BUDGETS[i] })); }
  return { handle };
})();
