/* =====================================================================
 *  MonMa — capture.js  (v1.4.1)
 *  Turns what you SAY or a RECEIPT's text into a transaction draft.
 *  Pure functions (no DOM, no network). The app shows the draft in the
 *  normal form; nothing is saved until you press Save.
 *
 *  parseVoice(text, ctx)    → draft
 *  parseReceipt(text, ctx)  → draft
 *  bestReceipt(texts, ctx)  → draft  (same photo read more than once)
 *  ctx = { accounts, categories, transactions, today: 'YYYY-MM-DD' }
 *
 *  draft = { type, amount, date, account, toAccount, category, description,
 *            checks: [{ field, status: 'ok'|'check'|'missing', note }], ... }
 * ===================================================================== */
(function (root) {
  'use strict';
  const T_IN = 'Masuk', T_OUT = 'Keluar', T_TR = 'Transfer';

  /* ------------------------------------------------------------ helpers */
  const pad = (n) => String(n).padStart(2, '0');
  const dOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (iso, n) => { const d = dOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
  const validYMD = (y, m, d) => { const x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? isoOf(x) : null; };
  const fold = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const words = (s) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const SMALL_WORDS = new Set(['di', 'ke', 'dari', 'dan', 'untuk', 'buat', 'yang', 'atau', 'of', 'the', 'and', 'for', 'at']);
  const titleCase = (s) => s.replace(/\S+/g, (w, at) => (/[A-Z]/.test(w.slice(1)) || /\d/.test(w) ? w : at > 0 && SMALL_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()));
  const fmtRp = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

  const MONTHS = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, pebruari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, ags: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, nop: 11, november: 11, nopember: 11, des: 12, desember: 12, dec: 12, december: 12 };
  const WEEKDAYS = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, jum: 5, sabtu: 6 };

  /* ===================================================== NUMBERS (spoken) */
  const UNITS = { nol: 0, kosong: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
  const SLANG = { cepek: 100, gopek: 500, seceng: 1000, goceng: 5000, ceban: 10000, noban: 20000, goban: 50000 };
  const MULT = { ribu: 1e3, rebu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jt: 1e6, miliar: 1e9, milyar: 1e9, m: 1e9 };
  const SE = { sepuluh: 10, sebelas: 11, seratus: 100, seribu: 1e3, sejuta: 1e6, semiliar: 1e9, semilyar: 1e9 };
  const NUMWORD = new Set([...Object.keys(UNITS), ...Object.keys(SLANG), ...Object.keys(SE), 'puluh', 'belas', 'ratus', 'setengah', 'ribu', 'rebu', 'juta', 'miliar', 'milyar']);
  const ABBR_MULT = new Set(['rb', 'k', 'jt', 'm']); // only multipliers right after a number

  /** Spoken text → tokens with positions. "25rb" → "25" "rb"; "Rp25.000" → "rp" "25.000". */
  function tokenize(text) {
    const s = fold(text).replace(/(\d)([a-z])/g, '$1 $2').replace(/\brp\.?(?=\s*\d)/g, ' rp ');
    const out = [];
    const re = /\d+(?:[.,]\d+)*|[a-z]+(?:'[a-z]+)?/g;
    let m;
    while ((m = re.exec(s))) out.push({ w: m[0].replace(/'/g, ''), i: out.length });
    return out;
  }
  /** "25.000" → 25000, "1,5" → 1.5, "1.250.000" → 1250000, "45.500,00" → 45500. */
  function numOf(s) {
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) return Number(s.replace(/,/g, ''));
    if (/^\d+[.,]\d{1,2}$/.test(s)) return Number(s.replace(',', '.'));
    if (/^\d+$/.test(s)) return Number(s);
    return null;
  }
  const isNumTok = (t) => t && /^\d/.test(t.w);

  /** Value of a run of number tokens ("dua juta lima ratus ribu", "1,5 juta", "25 ribu 500"). */
  function evalRun(run) {
    let total = 0, small = 0, pend = 0, lastMult = 0, hasMult = false, hasRp = false;
    for (const t of run) {
      const w = t.w;
      if (w === 'rp') { hasRp = true; continue; }
      if (isNumTok(t)) { pend += numOf(w) || 0; continue; }
      if (w in UNITS) { pend += UNITS[w]; continue; }
      if (w === 'setengah') { pend += 0.5; continue; }
      if (w === 'sepuluh' || w === 'sebelas') { small += SE[w]; continue; }
      if (w === 'seratus') { small += 100; continue; }
      if (w === 'belas') { small += 10 + (pend || 1); pend = 0; continue; }
      if (w === 'puluh') { small += (pend || 1) * 10; pend = 0; continue; }
      if (w === 'ratus') { small += (pend || 1) * 100; pend = 0; continue; }
      if (w in SLANG) { total += SLANG[w] * ((small + pend) || 1); small = pend = 0; hasMult = true; lastMult = 1; continue; }
      if (w === 'seribu' || w === 'sejuta' || w === 'semiliar' || w === 'semilyar') { total += SE[w]; lastMult = SE[w]; hasMult = true; continue; }
      if (w in MULT) { total += ((small + pend) || 1) * MULT[w]; small = pend = 0; lastMult = MULT[w]; hasMult = true; continue; }
    }
    let rest = small + pend;
    if (rest) {
      // "1 juta 250" / "dua juta lima ratus" are said for 1.250.000 / 2.500.000
      if (lastMult >= 1e6 && rest < 1000 && Number.isInteger(rest)) rest *= 1000;
      total += rest;
    }
    return { value: Math.round(total * 100) / 100, hasMult, hasRp };
  }

  /** All amount candidates in spoken text (skipping tokens already used for the date). */
  function amountsIn(toks, used) {
    const runs = [];
    let cur = [];
    const close = () => { if (cur.some((t) => t.w !== 'rp')) runs.push(cur); cur = []; };
    for (const t of toks) {
      if (used.has(t.i)) { close(); continue; }
      const prev = cur[cur.length - 1];
      const numeric = isNumTok(t);
      const word = NUMWORD.has(t.w) && !ABBR_MULT.has(t.w);
      const abbr = ABBR_MULT.has(t.w) && prev && (isNumTok(prev) || NUMWORD.has(prev.w));
      if (t.w === 'rp') { close(); cur.push(t); continue; }
      // two plain digit groups in a row are separate numbers ("2 25000")
      if (numeric && prev && isNumTok(prev)) { close(); }
      if (numeric || word || abbr) cur.push(t); else close();
    }
    close();
    return runs.map((run) => Object.assign(evalRun(run), { toks: run.map((t) => t.i) })).filter((r) => r.value > 0);
  }
  /** The amount the person most likely meant. */
  function pickAmount(cands) {
    if (!cands.length) return null;
    const score = (c) => (c.hasRp ? 4 : 0) + (c.hasMult ? 3 : 0) + (c.value >= 1000 ? 2 : 0) + (c.value >= 100 ? 1 : 0);
    const best = Math.max(...cands.map(score));
    const top = cands.filter((c) => score(c) === best);
    const strong = cands.filter((c) => score(c) >= 3);
    return { pick: top[0], others: strong.filter((c) => c !== top[0]) };
  }

  /* ============================================================ DATES */
  function lastWeekday(today, wd, strictlyBefore) {
    const d = dOf(today);
    let back = (d.getDay() - wd + 7) % 7;
    if (back === 0 && strictlyBefore) back = 7;
    return addDays(today, -back);
  }
  /** Most recent date with this day (and month) that is not in the future. */
  function recentDay(today, day, month, year) {
    const t = dOf(today);
    if (year) return validYMD(year < 100 ? 2000 + year : year, month || t.getMonth() + 1, day);
    if (month) {
      let iso = validYMD(t.getFullYear(), month, day);
      if (iso && iso > today) iso = validYMD(t.getFullYear() - 1, month, day);
      return iso;
    }
    let iso = validYMD(t.getFullYear(), t.getMonth() + 1, day);
    if (!iso || iso > today) {
      const p = new Date(t.getFullYear(), t.getMonth() - 1, 1);
      iso = validYMD(p.getFullYear(), p.getMonth() + 1, day);
    }
    return iso;
  }
  /** Finds a spoken date; marks its tokens as used. Returns { date, said } or null. */
  function dateIn(toks, used, today) {
    const W = (k) => (toks[k] ? toks[k].w : '');
    const take = (...ks) => ks.forEach((k) => used.add(k));
    const smallNum = (k) => {
      if (isNumTok(toks[k])) return { v: numOf(W(k)), n: 1 };
      if (W(k) in UNITS) {
        if (W(k + 1) === 'puluh') { const u = UNITS[W(k + 2)] || 0; return { v: UNITS[W(k)] * 10 + u, n: UNITS[W(k + 2)] ? 3 : 2 }; }
        if (W(k + 1) === 'belas') return { v: 10 + UNITS[W(k)], n: 2 };
        return { v: UNITS[W(k)], n: 1 };
      }
      if (W(k) === 'sepuluh' || W(k) === 'sebelas') return { v: SE[W(k)], n: 1 };
      if (W(k) === 'se') return { v: 1, n: 1 };
      return null;
    };
    for (let k = 0; k < toks.length; k++) {
      const w = W(k);
      if (w === 'hari' && W(k + 1) === 'ini') { take(k, k + 1); return { date: today, said: 'hari ini' }; }
      if (w === 'kemarin' && W(k + 1) === 'lusa') { take(k, k + 1); return { date: addDays(today, -2), said: 'kemarin lusa' }; }
      if ((w === 'minggu' || w === 'pekan') && (W(k + 1) === 'lalu' || W(k + 1) === 'kemarin') && !(W(k - 1) === 'hari')) { take(k, k + 1); return { date: addDays(today, -7), said: w + ' lalu' }; }
      if (w === 'seminggu' && (W(k + 1) === 'lalu' || (W(k + 1) === 'yang' && W(k + 2) === 'lalu'))) { take(k, k + 1, k + 2); return { date: addDays(today, -7), said: 'seminggu lalu' }; }
      if (w in WEEKDAYS && (w !== 'minggu' || W(k - 1) === 'hari')) {
        const hasLalu = W(k + 1) === 'lalu' || W(k + 1) === 'kemarin';
        take(k); if (W(k - 1) === 'hari') take(k - 1); if (hasLalu) take(k + 1);
        if (W(k + 1) === 'jumat' && w === 'jum') take(k + 1);
        return { date: lastWeekday(today, WEEKDAYS[w], hasLalu), said: 'hari ' + w };
      }
      if (w === 'kemarin') { take(k); return { date: addDays(today, -1), said: 'kemarin' }; }
      if (w === 'semalam') { take(k); return { date: addDays(today, -1), said: 'semalam' }; }
      if (w === 'tadi' || w === 'barusan') {
        take(k); if (['pagi', 'siang', 'sore', 'malam'].includes(W(k + 1))) take(k + 1);
        return { date: today, said: 'tadi' };
      }
      if (w === 'tanggal' || w === 'tgl') {
        const n = smallNum(k + 1);
        if (n && n.v >= 1 && n.v <= 31) {
          let j = k + 1 + n.n, month = 0, year = 0;
          if (MONTHS[W(j)]) { month = MONTHS[W(j)]; j++; if (/^\d{4}$/.test(W(j))) { year = Number(W(j)); j++; } }
          const iso = recentDay(today, n.v, month, year);
          if (iso) { for (let q = k; q < j; q++) used.add(q); return { date: iso, said: 'tanggal ' + n.v }; }
        }
      }
      // "3 hari lalu", "dua hari yang lalu", "2 minggu lalu"
      const n = smallNum(k);
      if (n && (W(k + n.n) === 'hari' || W(k + n.n) === 'minggu')) {
        const unit = W(k + n.n) === 'minggu' ? 7 : 1;
        let j = k + n.n + 1;
        if (W(j) === 'yang') j++;
        if (W(j) === 'lalu' || W(j) === 'kemarin') {
          for (let q = k; q <= j; q++) used.add(q);
          return { date: addDays(today, -n.v * unit), said: `${n.v} ${unit === 7 ? 'minggu' : 'hari'} lalu` };
        }
      }
    }
    return null;
  }

  /* ========================================================== ACCOUNTS */
  const GENERIC = new Set(['tabungan', 'rekening', 'rek', 'kartu', 'card', 'account', 'akun', 'giro', 'payroll', 'utama', 'pribadi', 'bank', 'e', 'wallet', 'ewallet', 'emoney', 'deposito', 'deposit', 'kredit', 'credit', 'debit', 'dompet', 'digital', 'syariah', 'tbk', 'pt', 'the', 'and', 'dan', 'of']);
  const AMBIGUOUS = new Set(['dana', 'jago', 'blu', 'neo', 'line', 'bank', 'krom', 'flip']);
  const CASH_RE = /\b(tunai|cash|dompet|kas)\b/;
  const CC_RE = /kredit|credit/;

  function accountIndex(accounts) {
    const keys = new Map();
    const add = (k, a) => { if (!k || k.length < 2) return; if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(a.name); };
    for (const a of accounts) {
      const nameW = words(a.name), bankW = words(a.bank);
      add(nameW.join(''), a);
      add(bankW.filter((w) => !GENERIC.has(w)).join(''), a);
      nameW.concat(bankW).forEach((w) => { if (!GENERIC.has(w) && w.length >= 3) add(w, a); });
      const blob = fold(a.name + ' ' + a.bank + ' ' + a.kind);
      if (CASH_RE.test(blob)) ['tunai', 'cash', 'dompet', 'uangtunai'].forEach((k) => add(k, a));
      if (/shopee/.test(blob)) ['spay', 'shopeepay'].forEach((k) => add(k, a));
      if (/gopay|gojek/.test(blob)) add('gopay', a);
      if (/linkaja/.test(blob.replace(/\s/g, ''))) add('linkaja', a);
    }
    return keys;
  }
  const isCredit = (a) => CC_RE.test(fold(a.kind + ' ' + a.name)) || fold(a.nature) === 'liabilitas';

  const FROM_PREP = new Set(['pakai', 'pake', 'pakek', 'via', 'lewat', 'dari', 'dr', 'dengan', 'dgn', 'using', 'from', 'by']);
  const TO_PREP = new Set(['ke', 'kepada', 'untuk', 'buat', 'to', 'into']);
  const SKIP_BEFORE = new Set(['kartu', 'rekening', 'rek', 'saldo', 'aplikasi', 'akun', 'bank', 'debit', 'kredit', 'e', 'wallet', 'tabungan', 'qris']);

  /** Finds own-account mentions in tokens. Returns [{ name, role: 'from'|'to'|null, toks }]. */
  function accountsIn(toks, used, ctx) {
    const accounts = ctx.accounts || [];
    const idx = accountIndex(accounts);
    const byName = new Map(accounts.map((a) => [a.name, a]));
    const found = [];
    for (let k = 0; k < toks.length; k++) {
      if (used.has(k)) continue;
      let hit = null;
      for (let n = 3; n >= 1 && !hit; n--) {
        if (k + n > toks.length) continue;
        const span = toks.slice(k, k + n);
        if (span.some((t) => used.has(t.i))) continue;
        const key = span.map((t) => t.w).join('');
        if (idx.has(key)) hit = { key, n, names: [...idx.get(key)] };
      }
      if (!hit) continue;
      // role: look back over filler words
      let b = k - 1, role = null;
      while (b >= 0 && SKIP_BEFORE.has(toks[b].w)) b--;
      const prev = b >= 0 ? toks[b].w : '';
      if (FROM_PREP.has(prev)) role = 'from';
      else if (TO_PREP.has(prev)) role = 'to';
      else if ((prev === 'up' && b > 0 && toks[b - 1].w === 'top') || prev === 'topup' || prev === 'isi') role = 'to';
      if (AMBIGUOUS.has(hit.key) && !role) continue; // "dana" alone is usually just "funds"
      // narrow down by card type said nearby ("kartu kredit mandiri", "debit mandiri")
      const near = toks.slice(Math.max(0, k - 3), k + hit.n + 2).map((t) => t.w);
      let names = hit.names;
      if (names.length > 1) {
        const wantCC = near.some((w) => w === 'kredit' || w === 'cc' || w === 'credit');
        const wantDebit = near.some((w) => w === 'debit' || w === 'tabungan' || w === 'atm' || w === 'rekening');
        if (wantCC) { const cc = names.filter((nm) => isCredit(byName.get(nm))); if (cc.length) names = cc; }
        else if (wantDebit) { const nc = names.filter((nm) => !isCredit(byName.get(nm))); if (nc.length) names = nc; }
      }
      const markEnd = k + hit.n;
      const take = [];
      for (let q = (role ? b : k); q < markEnd; q++) take.push(q);
      // also swallow the "kartu kredit" / "debit" words around the name
      for (let q = markEnd; q < Math.min(toks.length, markEnd + 2) && ['kredit', 'debit', 'cc'].includes(toks[q].w); q++) take.push(q);
      found.push({ names, role, toks: take, key: hit.key });
      take.forEach((q) => used.add(q));
      k = markEnd - 1;
    }
    return found;
  }
  /** Picks one account among several candidates: the one used most for this kind of transaction. */
  function rankAccounts(names, ctx, type, field) {
    if (names.length === 1) return names[0];
    const counts = new Map(names.map((n) => [n, 0]));
    const since = addDays(ctx.today, -180);
    for (const t of ctx.transactions || []) {
      if (t.d < since) continue;
      if (type && t.t !== type) continue;
      const v = t[field || 'a'];
      if (counts.has(v)) counts.set(v, counts.get(v) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }

  /* ========================================================= CATEGORIES */
  // keyword → category-name pattern (matched against YOUR categories, so names can differ)
  const KW = [
    [T_IN, /\b(gaji|payroll|salary|upah)\b/, [/gaji|salary/]],
    [T_IN, /\b(bonus|thr|tunjangan|insentif|jaspro|tantiem)\b/, [/bonus|tunjangan/]],
    [T_IN, /\b(bunga|deposito|dividen|kupon|reksadana|reksa dana|obligasi|sukuk|imbal)\b/, [/investasi|bunga|dividen/]],
    [T_IN, /\b(refund|cashback|penjualan|jual|hadiah|reimburse|reimbursement|kembalian dana)\b/, [/pendapatan lain/, /lain/]],
    [T_OUT, /\b(susu formula|popok|diapers|pampers|mamypoko|sekolah|spp|school|les|kursus|daycare|paud|playgroup|seragam|mainan)\b/, [/anak|pendidikan|sekolah/]],
    [T_OUT, /\b(obat|apotek|apotik|dokter|klinik|rumah sakit|rs|vitamin|laboratorium|lab|kimia farma|k ?24|century|guardian|watsons|halodoc|bidan|dokter gigi)\b/, [/kesehatan|medis|obat/]],
    [T_OUT, /\b(asuransi|premi|prudential|allianz|axa|manulife|bpjs)\b/, [/asuransi/]],
    [T_OUT, /\b(cicilan|kpr|angsuran|leasing|paylater|kredivo|akulaku)\b/, [/cicilan|kpr|angsuran/]],
    [T_OUT, /\b(sedekah|infaq|infak|zakat|donasi|sumbangan|kondangan|amplop|kitabisa|wakaf|kolekte|perpuluhan)\b/, [/sumbangan|donasi|zakat|sosial/]],
    [T_OUT, /\b(listrik|pln|token listrik|pdam|internet|wifi|indihome|biznet|myrepublic|first ?media|pulsa|kuota|paket data|telkomsel|indosat|smartfren|iuran|ipl|elpiji|lpg|tagihan)\b/, [/tagihan|utilitas|listrik/]],
    [T_OUT, /\b(netflix|spotify|youtube|disney|vidio|bioskop|cgv|xxi|cinepolis|game|steam|playstation|langganan|subscription|icloud|google one|chatgpt|claude|nonton|karaoke)\b/, [/hiburan|langganan/]],
    [T_OUT, /\b(bensin|bbm|pertamina|pertalite|pertamax|shell|spbu|solar|tol|etoll|e toll|parkir|gojek|goride|gocar|grab|grabcar|grabbike|ojek|ojol|maxim|taksi|taxi|bluebird|krl|mrt|lrt|transjakarta|busway|kereta|commuter|whoosh|servis|bengkel|cuci mobil|cuci motor|oli|tiket pesawat)\b/, [/transport|bbm|bensin|kendaraan/]],
    [T_OUT, /\b(shopee|tokopedia|tokped|lazada|blibli|ace hardware|ikea|informa|mitra ?10|depo bangunan|perabot|sabun|deterjen|detergen|tisu|baju|pakaian|sepatu|elektronik|miniso|uniqlo|matahari|laundry)\b/, [/rumah tangga/, /belanja/]],
    [T_OUT, /\b(makan|makanan|kopi|coffee|nasi|ayam|bakso|sate|mie|bakmi|minum|minuman|jajan|snack|cemilan|sarapan|lunch|dinner|gofood|grabfood|shopeefood|warteg|padang|resto|restoran|cafe|kafe|indomaret|alfamart|alfamidi|superindo|hypermart|transmart|carrefour|lotte|lawson|familymart|family mart|circle k|sayur|buah|groceries|roti|susu|galon|aqua|starbucks|kenangan|janji jiwa|fore|tomoro|point coffee|chatime|kfc|mcd|mcdonald|burger|pizza|hokben|solaria|yoshinoya|richeese|gacoan|warung|kantin|beras|telur|minyak goreng|pasar)\b/, [/makan|harian|groceries|konsumsi/]],
  ];
  const CAT_STOP = new Set(['di', 'ke', 'dari', 'dan', 'yang', 'untuk', 'buat', 'pakai', 'pake', 'via', 'beli', 'bayar', 'the', 'rp', 'pt', 'tbk', 'jl', 'no', 'total', 'tunai', 'kembali', 'cash']);

  function categoryList(ctx, type) {
    const c = ctx.categories || {};
    let list = type === T_IN ? (c.income || []) : (c.expense || []);
    if (!list.length) list = (c.all || []).filter((x) => x !== c.transfer);
    return list;
  }
  /** Category from your own history first (how YOU labelled similar notes), then keywords. */
  function guessCategory(text, type, ctx, opts) {
    if (type === T_TR) return null;
    opts = opts || {};
    const allowed = new Set(categoryList(ctx, type));
    const qw = [...new Set(words(text).filter((w) => w.length >= 3 && !CAT_STOP.has(w) && !/^\d+$/.test(w)))];
    if (qw.length && !opts.keywordsOnly) {
      // unique notes you have used, with how often and under which category
      const notes = new Map();
      for (const t of ctx.transactions || []) {
        if (t.t !== type || !t.n || !allowed.has(t.c)) continue;
        const k = words(t.n).join(' ') + '\u0000' + t.c;
        const e = notes.get(k) || { n: t.n, c: t.c, w: new Set(words(t.n)), count: 0 };
        e.count++; notes.set(k, e);
      }
      const list = [...notes.values()];
      const df = new Map();
      list.forEach((e) => e.w.forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
      const N = Math.max(list.length, 1);
      const idf = (w) => Math.log(1 + N / (df.get(w) || 0.5));
      const qTotal = qw.reduce((a, w) => a + idf(w), 0);
      const full = words(text).join(' ');
      const best = new Map();
      for (const e of list) {
        let s = 0;
        for (const w of qw) if (e.w.has(w)) s += idf(w);
        if (!s) continue;
        let score = s / qTotal + Math.log10(1 + e.count) * 0.05;
        if (words(e.n).join(' ') === full) score += 1;
        const cur = best.get(e.c);
        if (!cur || score > cur.score) best.set(e.c, { score, like: e.n });
      }
      if (best.size) {
        const ranked = [...best.entries()].sort((a, b) => b[1].score - a[1].score);
        const [cat, top] = ranked[0];
        const second = ranked[1] ? ranked[1][1].score : 0;
        if (top.score >= 0.34 && top.score >= second * 1.25) return { category: cat, source: 'history', like: top.like };
      }
    }
    const f = ' ' + fold(text).replace(/[^a-z0-9]+/g, ' ') + ' ';
    for (const [ty, re, pats] of KW) {
      if (ty !== type || !re.test(f)) continue;
      for (const p of pats) {
        const cat = [...allowed].find((c) => p.test(fold(c)));
        if (cat) return { category: cat, source: 'keyword', word: (f.match(re) || [''])[0].trim() };
      }
    }
    return null;
  }

  /** Reuses the exact spelling of a note you already use ("kopi mco" → "Kopi MCo"). */
  function canonicalDesc(desc, ctx, type) {
    const clean = desc.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').trim();
    if (!clean) return '';
    const key = words(clean).join(' ');
    const seen = new Map();
    for (const t of ctx.transactions || []) {
      if (!t.n || (type && t.t !== type)) continue;
      const k = words(t.n).join(' ');
      if (k === key) seen.set(t.n, (seen.get(t.n) || 0) + 1);
    }
    if (seen.size) return [...seen.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return titleCase(clean).slice(0, 200);
  }

  /* ============================================================ VOICE */
  const INCOME_STRONG = /\b(gaji|terima|diterima|menerima|pemasukan|penerimaan|thr)\b|\b(uang|dana|gaji|transfer|tf|duit|bonus) masuk\b|\bmasuk (ke|di)\b/;
  const INCOME_WEAK = /\b(dapat|dapet|bonus|refund|cashback|dividen|kiriman|dibayar|penjualan|hadiah|bunga deposito|bunga tabungan)\b/;
  const EXPENSE_STRONG = /\b(bayar|bayarin|membayar|beli|membeli|belanja|pengeluaran|keluar|habis|jajan|makan|isi bensin)\b/;
  const TRANSFER_RE = /\b(top ?up|topup|isi saldo|tarik tunai|setor tunai|pindah(kan)?( dana| saldo| uang)?|transfer antar|tf antar|mutasi)\b/;
  const TRANSFER_SOFT = /\b(transfer|tf|kirim)\b/;
  const DESC_DROP = new Set(['beli', 'membeli', 'bayar', 'bayarin', 'membayar', 'belanja', 'sebesar', 'seharga', 'harga', 'harganya', 'total', 'totalnya', 'rp', 'rupiah', 'saya', 'aku', 'gue', 'gw', 'habis', 'abis', 'sudah', 'udah', 'pengeluaran', 'pemasukan', 'catat', 'tolong', 'dong', 'ya', 'yah', 'masuk', 'terima', 'diterima', 'menerima', 'dapat', 'dapet', 'keluar', 'transfer', 'tf', 'pindah', 'pindahkan', 'kirim', 'top', 'up', 'topup', 'saldo', 'senilai', 'nominal', 'kemarin', 'tadi', 'yang', 'lalu', 'hari']);
  const EDGE_DROP = new Set(['di', 'ke', 'dari', 'dan', 'sama', 'pakai', 'pake', 'via', 'lewat', 'untuk', 'buat', 'dengan', 'dgn', 'isi', 'uang', 'yang', 'itu', 'ini']);

  function parseVoice(text, ctx) {
    ctx = Object.assign({ accounts: [], categories: {}, transactions: [], today: isoOf(new Date()) }, ctx || {});
    const heard = String(text || '').trim();
    const toks = tokenize(heard);
    const used = new Set();
    const f = ' ' + fold(heard) + ' ';
    const checks = [];

    // 1) date (first, so "tanggal 12" isn't read as an amount)
    const dt = dateIn(toks, used, ctx.today);
    // 2) accounts
    const mentions = accountsIn(toks, used, ctx);
    // 3) amount
    const am = pickAmount(amountsIn(toks, used));
    if (am) am.pick.toks.forEach((q) => used.add(q));

    // 4) type
    const fromM = mentions.find((m) => m.role === 'from');
    const toM = mentions.find((m) => m.role === 'to' && m !== fromM);
    let type = T_OUT;
    const transferWord = TRANSFER_RE.test(f) || (TRANSFER_SOFT.test(f) && fromM && toM);
    if (transferWord && (toM || (fromM && /tarik tunai/.test(f)))) type = T_TR;
    else if (fromM && toM && !EXPENSE_STRONG.test(f)) type = T_TR;
    else if (INCOME_STRONG.test(f)) type = T_IN;
    else if (EXPENSE_STRONG.test(f)) type = T_OUT;
    else if (INCOME_WEAK.test(f)) type = T_IN;

    // 5) accounts by role
    let account = '', toAccount = '';
    const pick = (m, field, ty) => (m ? rankAccounts(m.names, ctx, ty, field) : '');
    if (type === T_TR) {
      toAccount = pick(toM || (mentions.length === 1 && /top ?up|isi saldo/.test(f) ? mentions[0] : null), 'to', T_TR);
      account = pick(fromM || mentions.find((m) => m !== toM && !m.names.includes(toAccount)), 'a', T_TR);
      if (/tarik tunai/.test(f) && !toAccount) {
        const cash = (ctx.accounts || []).find((a) => CASH_RE.test(fold(a.name + ' ' + a.kind)));
        if (cash) toAccount = cash.name;
      }
      if (toAccount && toAccount === account) account = '';
    } else if (type === T_IN) {
      account = pick(toM || mentions[0], 'a', T_IN);
    } else {
      account = pick(fromM || mentions[0], 'a', T_OUT);
    }

    // 6) description = what's left
    let rest = toks.filter((t) => !used.has(t.i)).map((t) => t.w);
    rest = rest.filter((w) => !DESC_DROP.has(w));
    while (rest.length && EDGE_DROP.has(rest[0])) rest.shift();
    while (rest.length && EDGE_DROP.has(rest[rest.length - 1])) rest.pop();
    let description = canonicalDesc(rest.join(' '), ctx, type);
    if (type === T_TR && !description) description = /top ?up|isi saldo/.test(f) && toAccount ? `Top Up ${toAccount}` : 'Transfer';

    // 7) category
    const cat = guessCategory(description, type, ctx) || guessCategory(heard, type, ctx, { keywordsOnly: true });

    // checks the form will show
    if (am) {
      checks.push({ field: 'amount', status: am.others.length ? 'check' : 'ok', note: am.others.length ? `Heard more than one amount (${[am.pick].concat(am.others).map((c) => fmtRp(c.value)).join(', ')}). Using ${fmtRp(am.pick.value)}.` : `Heard ${fmtRp(am.pick.value)}` });
    } else checks.push({ field: 'amount', status: 'missing', note: 'No amount heard — type it in.' });
    checks.push({ field: 'type', status: 'ok', note: type === T_TR ? 'Transfer between your accounts' : type === T_IN ? 'Money in' : 'Money out' });
    if (type === T_TR) {
      checks.push({ field: 'account', status: account ? 'ok' : 'missing', note: account ? `From ${account}` : 'Source account not heard — choose it.' });
      checks.push({ field: 'to', status: toAccount ? 'ok' : 'missing', note: toAccount ? `To ${toAccount}` : 'Destination account not heard — choose it.' });
    } else {
      checks.push({ field: 'account', status: account ? 'ok' : 'missing', note: account ? account : 'Account not heard — your usual account is selected.' });
      checks.push({ field: 'category', status: cat ? (cat.source === 'history' ? 'ok' : 'check') : 'missing', note: cat ? (cat.source === 'history' ? `Like your earlier “${cat.like}”` : `Guessed from “${cat.word}”`) : 'Choose a category.' });
    }
    checks.push({ field: 'date', status: 'ok', note: dt ? `heard “${dt.said}”` : 'no date said, so today is used' });

    return {
      source: 'voice', heard, type,
      amount: am ? am.pick.value : 0,
      date: dt ? dt.date : ctx.today,
      account, toAccount,
      category: cat ? cat.category : '',
      description, checks,
    };
  }

  /* =========================================================== RECEIPT */
  const up = (s) => fold(s).toUpperCase();
  /** Undo the typical OCR slips on a receipt line: split numbers ("45 .500"), letters read
   *  inside numbers ("63,3OO"), damaged labels ("T0TAL", "T O T A L") and split dates. */
  const DIGIT = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', '|': '1', S: '5', s: '5', B: '8', Z: '2' };
  const TOTALISH = /\b(GRAND|TOTAL|JUMLAH|BAYAR|TAGIHAN|TUNAI|CASH|KEMBALI|KEMBALIAN|CHANGE|DIBAYAR|AMOUNT)\b/i;
  function tidyLine(line) {
    let s = String(line).replace(/[\u00a0\u2000-\u200b]/g, ' ').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
    s = s.replace(/\bT\s+[O0]\s+T\s+A\s+[LI1]\b/gi, 'TOTAL').replace(/\bT[O0]TA[LI1|](?![A-Z0-9])/gi, 'TOTAL').replace(/\bJUM[LI1]AH\b/gi, 'JUMLAH').replace(/\bTUNA[I1L]\b/gi, 'TUNAI').replace(/\bKEMBA[LI1][I1L](?=\b|AN)/gi, 'KEMBALI');
    // letters inside something that is clearly a number (needs a separator and at least one real digit)
    s = s.replace(/(^|[^A-Za-z0-9.,])([\dOoQDIl|SsBZ]{1,3}(?:\s?[.,]\s?[\dOoQDIl|SsBZ]{3})+)(?![A-Za-z0-9])/g, (m, a, b) => (/\d/.test(b) ? a + b.replace(/[OoQDIl|SsBZ]/g, (c) => DIGIT[c]) : m));
    s = s.replace(/(^|[^A-Za-z0-9])([\dO]{1,2})(\s?[\/\-.]\s?)([\dO]{1,2})(\s?[\/\-.]\s?)([\dO]{4}|[\dO]{2})(?![A-Za-z0-9.,])/g, (m, a, d, s1, mo, s2, y) => (/\d/.test(d + mo + y) ? a + [d, s1.trim(), mo, s2.trim(), y].join('').replace(/O/g, '0') : m));
    // "45 .500" / "45. 500" → "45.500"
    s = s.replace(/(\d)\s+([.,]\d{3})(?!\d)/g, '$1$2').replace(/(\d[.,])\s+(\d{3})(?!\d)/g, '$1$2');
    // "Rp 45 500" or "TOTAL 45 500": a space used as the thousands separator
    const glue = (n) => n.replace(/ /g, '.');
    s = s.replace(/(RP\.?\s*)([1-9]\d{0,2}(?: \d{3})+)(?![\d.,])/gi, (m, a, n) => a + glue(n));
    if (TOTALISH.test(s)) s = s.replace(/(^|[^\d.,])([1-9]\d{0,2}(?: \d{3})+)$/, (m, a, n) => a + glue(n));
    return s.replace(/(\d)\s*,?\s*[-–—=]+$/, '$1'); // "85.000,-"
  }
  /** Money value of a receipt number token, or null when it isn't money (dates, qty, codes). */
  function moneyOf(tok) {
    const s = tok.replace(/[.,]$/, '');
    let m;
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
    if ((m = s.match(/^(\d{1,3}(?:([.,])\d{3})*|\d+)([.,])(\d{2})$/))) {
      if (m[2] && m[2] === m[3]) return null;           // "1.234.56" is not a price
      if (m[4] !== '00' && !m[2]) return null;           // 12,50 → weight / qty, not rupiah
      return Math.round(Number(m[1].replace(/[.,]/g, '') + '.' + m[4])); // "20.665,50" → 20666
    }
    if (/^\d{3,9}$/.test(s)) return Number(s);
    return null;
  }
  function moneyTokens(line) {
    const out = [];
    const re = /(RP\.?\s*)?(\d[\d.,]*\d|\d)/g;
    let m;
    const U = up(line);
    while ((m = re.exec(U))) {
      const before = U.slice(Math.max(0, m.index - 1), m.index);
      const after = U.charAt(m.index + m[0].length);
      if (/[:\/]/.test(after) || /[:\/]/.test(before)) continue;     // times "19:20", dates "14/12"
      if (/[A-Z]/.test(before) && !m[1]) continue;                      // codes like "A123"
      const v = moneyOf(m[2]);
      if (v !== null && v >= 100) out.push({ v, rp: !!m[1], at: m.index, plain: /^\d+$/.test(m[2]) });
    }
    return out;
  }
  const P1 = /(GRAND\s*TOTAL|TOTAL\s*(BAYAR|BELANJA|PEMBAYARAN|TAGIHAN|AKHIR|HARGA|DUE|IDR|RP|TRANSAKSI|PENJUALAN|PESANAN|PAID|PAYMENT)|RP\s*BAYAR|JUMLAH\s*(BAYAR|TAGIHAN|TOTAL|DIBAYAR)|AMOUNT\s*DUE|NET\s*TOTAL|HARUS\s*DIBAYAR|TOTAL\s*:|^TOTAL\b|NOMINAL\s*(TRANSAKSI|PEMBAYARAN|TRANSFER)?\s*:?$)/;
  const P2 = /\b(TOTAL|JUMLAH|TAGIHAN|TTL|AMOUNT|NETTO)\b/;
  const BAD = /(SUB\s*-?\s*TOTAL|TOTAL\s*(ITEM|QTY|DISK|DISC|HEMAT|PPN|PAJAK|TAX|POTONGAN|SAVING|BARANG|POIN|POINT|VOUCHER)|JUMLAH\s*(ITEM|BARANG|QTY|POIN)|ITEM\s*TOTAL|TOTAL\s*ANDA\s*HEMAT)/;
  const NOT_TOTAL = /\b(DISKON|DISC|DISCOUNT|HEMAT|POTONGAN|PPN|PAJAK|TAX|DPP|SERVICE|SERV|SVC|POIN|POINT|SALDO|VOUCHER|KEMBALI|KEMBALIAN|CHANGE|TUNAI|CASH|SUBTOTAL|DONASI|PEMBULATAN|ROUNDING)\b/;
  const TENDER = /\b(TUNAI|CASH|DIBAYAR|BAYAR|PAID|PAYMENT|DEBIT|KREDIT|QRIS|GOPAY|OVO|DANA|SHOPEEPAY|EDC|NON TUNAI)\b/;
  const CHANGE = /\b(KEMBALI|KEMBALIAN|CHANGE)\b/;
  const ID_LINE = /\b(NPWP|TELP|TEL|PHONE|HP|WA|NO\.?\s*(STRUK|TRX|TRANS|NOTA|REF|INV|INVOICE|MEJA|ORDER)|KODE|REF|TRX|INVOICE|APPR|APPROVAL|BATCH|TID|MID|CARD|KARTU\s*NO|NO\s*KARTU|MEMBER|PLU|BARCODE)\b|#/;

  const KNOWN = [
    ['Indomaret', /INDOMARET|INDOMARCO/], ['Alfamart', /ALFAMART|SUMBER\s*ALFARIA/], ['Alfamidi', /ALFAMIDI|MIDI\s*UTAMA/], ['Alfa Express', /ALFA\s*EXPRESS/],
    ['Shopee', /SHOPEE(?!\s*PAY)/], ['Tokopedia', /TOKOPEDIA/], ['Grab', /\bGRAB\b/], ['Gojek', /\bGO\s*-?\s*JEK\b/], ['PLN', /\bPLN\b/],
    ['Superindo', /SUPER\s*INDO|LION\s*SUPER/], ['Hypermart', /HYPERMART|MATAHARI\s*PUTRA/], ['Transmart', /TRANSMART/], ['Carrefour', /CARREFOUR/], ['Lotte Mart', /LOTTE\s*MART|LOTTE\s*GROSIR/],
    ['Giant', /\bGIANT\b/], ['Ranch Market', /RANCH\s*MARKET/], ['Farmers Market', /FARMERS\s*MARKET/], ['Grand Lucky', /GRAND\s*LUCKY/], ['Lawson', /LAWSON/], ['FamilyMart', /FAMILY\s*MART/], ['Circle K', /CIRCLE\s*K/],
    ['Starbucks', /STARBUCKS/], ['Kopi Kenangan', /KOPI\s*KENANGAN/], ['Janji Jiwa', /JANJI\s*JIWA/], ['Fore Coffee', /FORE\s*COFFEE/], ['Tomoro Coffee', /TOMORO/], ['Point Coffee', /POINT\s*COFFEE/], ['Chatime', /CHATIME/], ['J.CO', /J\.?\s*CO\b/],
    ['KFC', /\bKFC\b|FAST\s*FOOD\s*INDONESIA/], ["McDonald's", /MCDONALD|\bMCD\b|REKSO\s*NASIONAL/], ['Burger King', /BURGER\s*KING/], ['Pizza Hut', /PIZZA\s*HUT|SARIMELATI/], ["Domino's", /DOMINO/], ['HokBen', /HOKBEN|HOKA\s*HOKA/], ['Solaria', /SOLARIA/], ['Yoshinoya', /YOSHINOYA/], ['Richeese Factory', /RICHEESE/], ['A&W', /\bA\s*&\s*W\b/], ['Mie Gacoan', /GACOAN/], ['Bakmi GM', /BAKMI\s*GM/], ['Sushi Tei', /SUSHI\s*TEI/], ['Marugame Udon', /MARUGAME/], ['Pepper Lunch', /PEPPER\s*LUNCH/], ['Haidilao', /HAIDILAO/],
    ['Breadtalk', /BREAD\s*TALK/], ['Holland Bakery', /HOLLAND\s*BAKERY/],
    ['Guardian', /GUARDIAN/], ['Watsons', /WATSONS/], ['Century', /\bCENTURY\b/], ['Kimia Farma', /KIMIA\s*FARMA/], ['Apotek K-24', /\bK\s*-?\s*24\b/], ['Apotek', /\bAPOTE?I?K\b/],
    ['Pertamina', /PERTAMINA|SPBU|PERTAMAX|PERTALITE/], ['Shell', /\bSHELL\b/], ['BP', /\bBP\s*(AKR)?\b.*(ULTIMATE|92|95)/], ['Vivo', /\bVIVO\b.*(REVVO|ENERGY)/],
    ['ACE Hardware', /\bACE\b.*HARDWARE|KAWAN\s*LAMA/], ['Informa', /INFORMA/], ['IKEA', /\bIKEA\b/], ['Miniso', /MINISO/], ['Uniqlo', /UNIQLO/], ['Gramedia', /GRAMEDIA/], ['Matahari', /MATAHARI\s*(DEPT|DEPARTMENT)/], ['Mitra10', /MITRA\s*10/], ['Depo Bangunan', /DEPO\s*BANGUNAN/],
  ];
  const BOILER = /(STRUK|RECEIPT|INVOICE|\bNOTA\b|\bBILL\b|NPWP|\bJL\b|\bJLN\b|JALAN|TELP|\bTEL\b|PHONE|\bHP\b|\bWA\b|KASIR|CASHIER|TANGGAL|\bTGL\b|WAKTU|\bJAM\b|SELAMAT|WELCOME|TERIMA\s*KASIH|THANK|WWW|HTTP|\.COM|@|\bKOTA\b|\bKEC\b|\bKEL\b|\bRT\b|\bRW\b|\bNO\b|COPY|DUPLIKAT|SALINAN|\bPOS\b|\bORDER\b|\bMEJA\b|TABLE|BERHASIL|SUKSES|SUCCESS|PEMBAYARAN|PAYMENT|TRANSAKSI|TRANSFER|RINCIAN|PESANAN|DETAIL|QRIS|\bDATE\b|\bBANK\b)/;

  function merchantOf(lines, ctx) {
    const head = lines.slice(0, 8);
    // your own spelling first: a note you already use that appears at the top of the receipt
    const mine = new Map();
    for (const t of ctx.transactions || []) if (t.t === T_OUT && t.n && t.n.length >= 4) mine.set(fold(t.n), (mine.get(fold(t.n)) || 0) + 1);
    const headF = head.map((l) => ' ' + fold(l).replace(/[^a-z0-9&]+/g, ' ') + ' ').join(' | ');
    let bestMine = null;
    for (const [k, n] of mine) {
      const kk = ' ' + k.replace(/[^a-z0-9&]+/g, ' ').trim() + ' ';
      if (kk.trim().length >= 4 && headF.includes(kk) && (!bestMine || kk.length > bestMine.k.length || (kk.length === bestMine.k.length && n > bestMine.n))) bestMine = { k: kk, n };
    }
    for (const [name, re] of KNOWN) if (head.some((l) => re.test(up(l)))) return { name: bestMine && words(bestMine.k).join(' ').includes(words(name).join(' ')) ? canonicalDesc(bestMine.k, ctx, T_OUT) : name, how: 'known' };
    if (bestMine) return { name: canonicalDesc(bestMine.k, ctx, T_OUT), how: 'history' };
    const all = lines.map(up).join('\n');
    for (const [name, re] of KNOWN) if (re.test(all)) return { name, how: 'known' };
    // e-wallet / m-banking / QRIS screens: the shop is the line after "Dibayar ke", "Merchant", …
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(?:di\s*bayar(?:kan)?\s*ke|bayar\s*ke|paid\s*to|kepada|nama\s*(?:merchant|toko|penerima)|(?:ke|to|penerima|merchant)(?=\s*(?::|$)))(?![a-z])\s*:?\s*(.*)$/i);
      if (!m) continue;
      const cand = (m[1] || lines[i + 1] || '').trim();
      if (/^\W*\d/.test(cand) || (cand.match(/[a-z]/gi) || []).length < 3 || BOILER.test(up(cand))) continue;
      return { name: titleCase(cand.replace(/[^\w&'.\- ]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()).slice(0, 60), how: 'payee' };
    }
    for (const l of lines.slice(0, 5)) {
      const U = up(l);
      const letters = (U.match(/[A-Z]/g) || []).length;
      if (letters < 3 || letters / U.replace(/\s/g, '').length < 0.6 || BOILER.test(U)) continue;
      const name = l.replace(/\b(PT|CV|TBK|UD)\b\.?/gi, '').replace(/[^\w&'.\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (name.length >= 3) return { name: titleCase(name.toLowerCase()).slice(0, 60), how: 'first line' };
    }
    return null;
  }

  function receiptDate(text, today) {
    const U = up(text);
    const lo = addDays(today, -400), hi = addDays(today, 1);
    const ok = (iso) => iso && iso >= lo && iso <= hi;
    const yr = (y) => (y < 100 ? 2000 + y : y);
    const cands = [];
    let m;
    const r1 = /(?<!\d)(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})(?!\d)/g;
    while ((m = r1.exec(U))) {
      const a = +m[1], b = +m[2], y = yr(+m[3]);
      const dm = validYMD(y, b, a), md = validYMD(y, a, b);
      if (ok(dm)) cands.push({ iso: dm, at: m.index });
      else if (ok(md)) cands.push({ iso: md, at: m.index });
    }
    const r2 = /(?<!\d)(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?!\d)/g;
    while ((m = r2.exec(U))) { const iso = validYMD(+m[1], +m[2], +m[3]); if (ok(iso)) cands.push({ iso, at: m.index }); }
    const r3 = /(?<!\d)(\d{1,2})[\s\-\/.]*(JANUARI|JANUARY|JAN|FEBRUARI|FEBRUARY|PEBRUARI|FEB|MARET|MARCH|MAR|APRIL|APR|MEI|MAY|JUNI|JUNE|JUN|JULI|JULY|JUL|AGUSTUS|AUGUST|AGT|AGU|AUG|SEPTEMBER|SEPT|SEP|OKTOBER|OCTOBER|OKT|OCT|NOVEMBER|NOPEMBER|NOV|NOP|DESEMBER|DECEMBER|DES|DEC)[\s\-\/.,']*(\d{4}|\d{2})(?![\d:])/g;
    while ((m = r3.exec(U))) { const iso = validYMD(yr(+m[3]), MONTHS[m[2].toLowerCase()], +m[1]); if (ok(iso)) cands.push({ iso, at: m.index }); }
    const r4 = /(JAN|FEB|MAR|APR|MAY|MEI|JUN|JUL|AUG|AGU|SEP|OCT|OKT|NOV|DEC|DES)[A-Z]*\s+(\d{1,2}),?\s+(\d{4})/g;
    while ((m = r4.exec(U))) { const iso = validYMD(+m[3], MONTHS[m[1].toLowerCase()], +m[2]); if (ok(iso)) cands.push({ iso, at: m.index }); }
    cands.sort((a, b) => a.at - b.at);
    return cands.length ? cands[0].iso : null;
  }

  function receiptTotal(lines) {
    const info = lines.map((l, i) => {
      const U = up(l);
      const money = moneyTokens(l);
      const label = U.replace(/(RP\.?\s*)?\d[\d.,:\/]*/g, ' ').replace(/\s+/g, ' ').trim();
      return { i, U, money, label, onlyMoney: money.length > 0 && !/[A-Z]{2,}/.test(label.replace(/\bRP\b/g, '')) };
    });
    const cands = [];
    for (const L of info) {
      let pri = 0;
      if (BAD.test(L.label)) {
        if (/TOTAL\s*ITEM|JUMLAH\s*ITEM/.test(L.label) && L.money.length >= 1) {
          const big = L.money.filter((x) => x.v >= 500);
          if (big.length) cands.push({ v: big[big.length - 1].v, pri: 3, i: L.i, how: 'on the “Total item” line' });
        }
        continue;
      }
      if (P1.test(L.label)) pri = 1;
      else if (P2.test(L.label) && !NOT_TOTAL.test(L.label)) pri = 2;
      if (!pri) continue;
      const word = ((L.label.match(P1) || L.label.match(P2) || [''])[0] || '').replace(/\s*:$/, '').replace(/\s+/g, ' ').trim();
      if (L.money.length) { cands.push({ v: L.money[L.money.length - 1].v, pri, i: L.i, how: `next to “${word}”` }); continue; }
      // amount printed on the next line
      for (let j = L.i + 1; j <= Math.min(L.i + 2, info.length - 1); j++) {
        if (info[j].onlyMoney) { cands.push({ v: info[j].money[0].v, pri: pri + 0.5, i: L.i, how: `on the line under “${word}”` }); break; }
        if (info[j].money.length || /[A-Z]{3,}/.test(info[j].label)) break;
      }
      if (cands.length && cands[cands.length - 1].i === L.i) continue;
      // labels and amounts printed as two columns: the last label pairs with the last amount
      let e = L.i;
      while (e < info.length - 1 && !info[e + 1].money.length && /[A-Z]{2,}/.test(info[e + 1].label)) e++;
      const s = e + 1;
      if (s < info.length && info[s].onlyMoney) {
        const run = [];
        for (let j = s; j < info.length && info[j].onlyMoney; j++) run.push(info[j].money[0].v);
        const k = run.length - 1 - (e - L.i);
        if (k >= 0) cands.push({ v: run[k], pri: pri + 1.5, i: L.i, how: `matched to “${word}” by column position` });
      }
    }
    // Labels and amounts in separate blocks: find total, cash, change printed one after the other
    // where total = cash − change (three numbers agreeing by chance is very unlikely).
    let trio = null;
    if (info.some((L) => CHANGE.test(L.label))) {
      const seq = info.flatMap((L) => L.money.map((x) => ({ v: x.v, i: L.i })));
      for (let k = 0; k + 2 < seq.length; k++) if (seq[k + 2].v >= 100 && seq[k].v === seq[k + 1].v - seq[k + 2].v) trio = seq[k];
    }
    // cash paid − change
    let tender = null, change = null;
    for (const L of info) {
      if (!L.money.length) continue;
      if (CHANGE.test(L.label) && change === null) change = L.money[L.money.length - 1].v;
      else if (TENDER.test(L.label) && !P1.test(L.label) && !CHANGE.test(L.label) && tender === null) tender = L.money[L.money.length - 1].v;
    }
    const derived = tender !== null && change !== null && tender > change ? tender - change : null;
    cands.sort((a, b) => a.pri - b.pri || b.i - a.i);
    let best = cands[0] || null;
    let conf = best ? (best.pri <= 2 ? 'high' : best.pri <= 3 ? 'medium' : 'low') : 'low';
    let how = best ? best.how : '';
    if (best && derived !== null) {
      if (Math.abs(derived - best.v) < 1) { conf = 'high'; how += '; cash paid minus change agrees'; }
      else if (best.pri > 2) { best = { v: derived }; conf = 'medium'; how = 'cash paid minus change'; }
    }
    if (trio && (!best || best.pri > 2) && !(best && conf === 'high')) { best = { v: trio.v, i: best ? best.i : undefined, pri: 2 }; conf = 'high'; how = 'as cash paid minus change'; }
    if (conf !== 'high' && (!best || best.pri > 2) && derived === null && info.some((L) => !L.money.length && TENDER.test(L.label))) {
      // paid by card / QRIS: the total is printed again as the payment, usually as the last two amounts
      const seq = info.filter((L) => L.onlyMoney).map((L) => ({ v: L.money[0].v, i: L.i }));
      const z = seq.length - 1;
      if (z >= 1 && seq[z].v === seq[z - 1].v && seq[z].v >= 1000) { best = { v: seq[z].v, i: best ? best.i : undefined }; conf = 'medium'; how = 'printed twice, as total and as payment'; }
    }
    if (best && conf === 'high' && derived !== null && Math.abs(derived - best.v) >= 1 && Math.abs(derived - best.v) > 100) { conf = 'medium'; how += ', but cash paid minus change gives ' + fmtRp(derived); }
    if (!best && derived !== null) { best = { v: derived }; conf = 'medium'; how = 'cash paid minus change'; }
    if (!best) {
      // last resort: the largest price on the receipt that isn't cash paid / change / a code
      const pool = info.filter((L) => L.money.length && !NOT_TOTAL.test(L.label) && !ID_LINE.test(L.U)).flatMap((L) => L.money.filter((x) => x.rp || (x.v >= 1000 && !(x.plain && (x.v < 2100 || x.v > 9999999)))).map((x) => x.v)).filter((v) => v !== tender); // never a year or a long code
      if (pool.length) { best = { v: Math.max(...pool) }; conf = 'low'; how = 'largest amount on the receipt'; }
    }
    // A total smaller than an item on the same receipt was probably cut off by the OCR
    if (best && conf === 'high') {
      const top = Math.max(0, ...info.filter((L) => L.money.length && L.money[L.money.length - 1].v % 1 === 0 && !NOT_TOTAL.test(L.label) && !TENDER.test(L.label) && !BAD.test(L.label) && !ID_LINE.test(L.U)).flatMap((L) => L.money.filter((x) => x.v < 1e8).map((x) => x.v)));
      if (best.v < 1000 || top > best.v * 1.5) conf = 'medium';
    }
    return best ? { value: best.v, conf, how, line: best.i } : null;
  }

  const PAY_HINTS = [
    [/\bQRIS\b/, 'qris'], [/GO\s*-?\s*PAY/, 'gopay'], [/\bOVO\b/, 'ovo'], [/\bDANA\b/, 'pakai dana'], [/SHOPEE\s*PAY|\bSPAY\b/, 'shopeepay'], [/LINK\s*AJA/, 'linkaja'],
    [/FLAZZ/, 'flazz bca'], [/E\s*-?\s*MONEY/, 'emoney mandiri'], [/BRIZZI/, 'brizzi bri'], [/TAPCASH/, 'tapcash bni'],
    [/\b(KARTU\s*KREDIT|CREDIT\s*CARD|KREDIT|CREDIT|VISA|MASTER\s*CARD|MASTERCARD|JCB)\b/, 'kartu kredit'],
    [/\b(DEBIT|DEBET|KARTU\s*DEBIT|EDC)\b/, 'debit'],
    [/\b(BCA|MANDIRI|BRI|BNI|CIMB|NIAGA|PERMATA|DANAMON|BSI|SEABANK|JENIUS|OCBC|MEGA|BTN|JAGO|BLU|SUPERBANK|KROM)\b/, null],
    [/\b(TUNAI|CASH)\b/, 'tunai'],
  ];
  function paymentHint(lines, totalLine) {
    const from = totalLine == null ? Math.floor(lines.length / 2) : totalLine;
    const zone = lines.slice(Math.max(0, from - 1), from + 9).map(up).join(' \n ');
    const parts = [];
    let qris = false;
    for (const [re, word] of PAY_HINTS) {
      const m = zone.match(re);
      if (!m) continue;
      if (word === 'qris') { qris = true; continue; }
      parts.push(word || 'pakai ' + m[1].toLowerCase());
    }
    if (parts.includes('tunai') && parts.length > 1) parts.splice(parts.indexOf('tunai'), 1); // "NON TUNAI DEBIT BCA"
    return { text: parts.join(' '), qris, saw: parts };
  }

  function parseReceipt(text, ctx) {
    ctx = Object.assign({ accounts: [], categories: {}, transactions: [], today: isoOf(new Date()) }, ctx || {});
    const lines = String(text || '').replace(/\r/g, '').split('\n').map(tidyLine).filter((l) => l && !/^[-=*_.\s]+$/.test(l));
    const checks = [];
    const total = receiptTotal(lines);
    const date = receiptDate(lines.join('\n'), ctx.today);
    const merchant = merchantOf(lines, ctx);
    const pay = paymentHint(lines, total ? total.line : null);

    let account = '';
    if (pay.text) {
      const toks = tokenize(pay.text);
      const ms = accountsIn(toks, new Set(), ctx);
      if (ms.length) account = rankAccounts(ms[0].names, ctx, T_OUT, 'a');
      else if (/kartu kredit/.test(pay.text)) {
        const cc = (ctx.accounts || []).filter(isCredit).map((a) => a.name);
        if (cc.length) account = rankAccounts(cc, ctx, T_OUT, 'a');
      }
    }
    const description = merchant ? merchant.name : '';
    const cat = guessCategory(description, T_OUT, ctx) || guessCategory(lines.join(' '), T_OUT, ctx, { keywordsOnly: true });

    if (total) checks.push({ field: 'amount', status: total.conf === 'high' ? 'ok' : 'check', note: total.conf === 'high' ? `Read ${total.how}` : `Best guess: ${total.how}. Compare with the photo.` });
    else checks.push({ field: 'amount', status: 'missing', note: 'Total not found — type it in.' });
    checks.push({ field: 'date', status: date ? 'ok' : 'check', note: date ? 'printed on the receipt' : 'no date found, so today is used' });
    checks.push({ field: 'description', status: merchant ? (merchant.how === 'first line' || merchant.how === 'payee' ? 'check' : 'ok') : 'missing', note: merchant ? (merchant.how === 'first line' ? 'Store name taken from the first line' : merchant.how === 'payee' ? 'Taken from the payment’s recipient' : merchant.how === 'history' ? 'Store name, spelled like your earlier entries' : 'Store name from the receipt') : 'Store name not found' });
    checks.push({ field: 'account', status: account ? 'ok' : 'missing', note: account ? `Paid with ${account} (from the receipt)` : pay.qris ? 'Paid by QRIS — choose which account' : 'Payment method not found — your usual account is selected' });
    checks.push({ field: 'category', status: cat ? (cat.source === 'history' ? 'ok' : 'check') : 'missing', note: cat ? (cat.source === 'history' ? `Like your earlier “${cat.like}”` : `Guessed from “${cat.word}”`) : 'Choose a category.' });

    return {
      source: 'receipt', type: T_OUT,
      amount: total ? total.value : 0,
      date: date || ctx.today,
      account, toAccount: '',
      category: cat ? cat.category : '',
      description, checks,
      lines: lines.length,
    };
  }

  const RANK = { ok: 2, check: 1, missing: 0 };
  /** How much of a receipt draft can be trusted. The amount matters most. */
  function receiptScore(d) {
    const st = (f) => RANK[(d.checks.find((c) => c.field === f) || {}).status] || 0;
    return st('amount') * 10 + (d.amount >= 1000 ? 3 : 0) + (st('date') === 2 ? 4 : 0) + st('description') * 2 + st('account');
  }
  /** True when a second reading of the photo is worth the wait. */
  function receiptIsWeak(d) {
    const st = (f) => (d.checks.find((c) => c.field === f) || {}).status;
    return st('amount') !== 'ok' || st('date') !== 'ok';
  }
  /** Same photo, several readings: keep the best and fill its gaps from the others. */
  function bestReceipt(texts, ctx) {
    const ds = texts.map((t) => parseReceipt(t, ctx)).sort((a, b) => receiptScore(b) - receiptScore(a));
    const best = ds[0];
    const chk = (d, f) => d.checks.find((c) => c.field === f);
    for (const d of ds.slice(1)) {
      const b = chk(best, 'amount'), o = chk(d, 'amount');
      if (b.status === 'check' && d.amount === best.amount && d.amount > 0) b.note = b.note.replace('Best guess', 'Read twice with the same result');
      else if (b.status === 'ok' && o.status === 'ok' && d.amount !== best.amount) { b.status = 'check'; b.note = `Two readings differ: ${fmtRp(best.amount)} or ${fmtRp(d.amount)}. Compare with the photo.`; }
      for (const [f, key] of [['date', 'date'], ['description', 'description'], ['account', 'account'], ['category', 'category']]) {
        const x = chk(best, f), y = chk(d, f);
        if (RANK[y.status] > RANK[x.status]) { best[key] = d[key]; Object.assign(x, y); }
      }
    }
    return best;
  }

  root.PFCapture = { parseVoice, parseReceipt, bestReceipt, receiptIsWeak, guessCategory, _h: { tokenize, amountsIn, evalRun, dateIn, accountsIn, moneyOf, moneyTokens, receiptTotal, receiptDate, merchantOf, numOf } };
})(typeof window !== 'undefined' ? window : globalThis);
