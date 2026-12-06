/* =====================================================================
 *  MonMa — analytics.js  (v1.3.0)
 *  Pure functions (no DOM): asset pareto, recurring-transaction detection,
 *  habits, and a 30-day cash projection. Everything is computed on the
 *  phone from the data the spreadsheet already returns (bootstrap), so
 *  Code.gs does not change.
 * ===================================================================== */
(function (root) {
  'use strict';
  const T_IN = 'Masuk', T_OUT = 'Keluar', T_TR = 'Transfer';
  const N_ASSET = 'Aset', N_ILLIQ = 'Aset Non-Likuid', N_LIAB = 'Liabilitas';

  /* ------------------------------------------------------------ helpers */
  const pad = (n) => String(n).padStart(2, '0');
  const dOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (iso, n) => { const d = dOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
  const diff = (a, b) => Math.round((dOf(b) - dOf(a)) / 86400000);
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0);
  const mean = (a) => (a.length ? sum(a) / a.length : 0);
  const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a, (x) => (x - m) ** 2) / (a.length - 1)); };
  const cv = (a) => { const m = mean(a); return m ? sd(a) / Math.abs(m) : 0; };
  const qSorted = (s, q) => { if (!s.length) return 0; const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
  const quantile = (a, q) => qSorted([...a].sort((x, y) => x - y), q);
  const median = (a) => quantile(a, 0.5);
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** Date in month (y, m) for a day-of-month anchor, clamped to the month length. */
  const anchorIn = (y, m, day) => isoOf(new Date(y, m, Math.min(day, dim(y, m))));
  const usable = (t) => t && /^\d{4}-\d{2}-\d{2}$/.test(t.d) && Number.isFinite(t.m) && t.m > 0;

  /* =========================================================== ASSETS */
  /**
   * Total assets and a pareto of where they sit.
   * groupBy: 'account' | 'kind' | 'bank'; opts.liquidOnly leaves out "Aset Non-Likuid" (e.g. pension funds)
   */
  function assets(accounts, groupBy = 'account', opts = {}) {
    const A = accounts.filter((a) => a.nature === N_ASSET || (!opts.liquidOnly && a.nature === N_ILLIQ));
    const liquid = sum(accounts.filter((a) => a.nature === N_ASSET), (a) => a.balance);
    const nonLiquid = sum(accounts.filter((a) => a.nature === N_ILLIQ), (a) => a.balance);
    const liab = sum(accounts.filter((a) => a.nature === N_LIAB), (a) => a.balance);
    const keyOf = (a) => (groupBy === 'kind' ? a.kind || 'Other' : groupBy === 'bank' ? a.bank || 'Other' : a.name);
    const map = new Map();
    for (const a of A) {
      if (!(a.balance > 0)) continue;                      // zero / negative balances are not "allocation"
      const k = keyOf(a);
      const g = map.get(k) || { key: k, value: 0, illiquid: 0, members: [] };
      g.value += a.balance;
      if (a.nature === N_ILLIQ) g.illiquid += a.balance;
      g.members.push(a.name);
      map.set(k, g);
    }
    const base = sum([...map.values()], (g) => g.value);
    let cum = 0;
    const rows = [...map.values()].sort((a, b) => b.value - a.value).map((g) => {
      cum += g.value;
      return Object.assign(g, { share: base ? g.value / base : 0, cum: base ? cum / base : 0, illiquidShare: g.value ? g.illiquid / g.value : 0 });
    });
    const i80 = rows.findIndex((r) => r.cum >= 0.8 - 1e-9);
    return {
      total: liquid + nonLiquid, liquid, nonLiquid, liab, netWorth: liquid + nonLiquid - liab,
      rows, n80: i80 < 0 ? rows.length : i80 + 1, groups: rows.length,
      negatives: A.filter((a) => a.balance < 0).map((a) => ({ name: a.name, balance: a.balance })),
    };
  }

  /* ========================================================= RECURRING */
  const MONTH_WORDS = /\b(jan|januari|january|feb|februari|february|mar|maret|march|apr|april|mei|may|jun|juni|june|jul|juli|july|agu|agt|agustus|aug|august|sep|sept|september|okt|oktober|oct|october|nov|november|des|desember|dec|december)\b/g;
  const norm = (s) => String(s || '').toLowerCase().replace(MONTH_WORDS, ' ').replace(/[0-9]+/g, ' ')
    .replace(/[^a-zÀ-ɏ]+/g, ' ').trim().replace(/\s+/g, ' ');
  const keyOf = (t) => {
    const n = norm(t.n);
    return [t.t, t.t === T_TR ? '' : t.c, n || `@${t.a}`, t.t === T_TR ? `>${t.to}` : ''].join('|');
  };

  /** Try "same day(s) of every month" (1–4 anchors), tolerant of ±3 days (weekends, late posting). */
  function monthlyAnchors(dates, amounts, today) {
    const doms = dates.map((d) => dOf(d).getDate());
    const uniq = [...new Set(doms)].sort((a, b) => a - b);
    const clusters = [];
    for (const d of uniq) {
      const c = clusters[clusters.length - 1];
      if (c && d - c[c.length - 1] <= 3) c.push(d); else clusters.push([d]);
    }
    if (clusters.length > 1) {                       // month-end wrap: 30, 31, 1 is one cluster
      const f = clusters[0], l = clusters[clusters.length - 1];
      if (f[0] + 31 - l[l.length - 1] <= 3) { clusters.pop(); clusters[0] = l.concat(f); }
    }
    if (clusters.length > 4) return null;
    const spread = (c) => (c[c.length - 1] >= c[0] ? c[c.length - 1] - c[0] : c[c.length - 1] + 31 - c[0]);
    if (clusters.some((c) => spread(c) > 6)) return null;
    if (clusters.length > 1 && cv(amounts) > 0.2) return null;   // several dates a month only if the amount is steady
    const anchors = clusters.map((c) => {
      const cnt = new Map(); doms.forEach((d) => { if (c.includes(d)) cnt.set(d, (cnt.get(d) || 0) + 1); });
      return [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0];
    });
    const first = dates[0], f = dOf(first), t = dOf(today);
    let hitsAll = 0, expAll = 0;
    for (const a of anchors) {
      let expected = 0, hits = 0;
      for (let y = f.getFullYear(), m = f.getMonth(); y < t.getFullYear() || (y === t.getFullYear() && m <= t.getMonth()); m === 11 ? (y++, m = 0) : m++) {
        const ad = anchorIn(y, m, a);
        if (diff(first, ad) < -3) continue;          // before the pattern started
        if (diff(ad, today) < 3) continue;           // not due yet (3 days' grace to post)
        expected++;
        if (dates.some((d) => Math.abs(diff(ad, d)) <= 3)) hits++;
      }
      if (expected < 2 || hits < 2 || hits / expected < 0.75) return null;
      hitsAll += hits; expAll += expected;
    }
    const perMonth = new Map();
    for (const d of dates) { const k = d.slice(0, 7); perMonth.set(k, (perMonth.get(k) || 0) + 1); }
    if (Math.max(...perMonth.values()) > anchors.length + 1) return null;   // stray extra charges
    return { anchors: anchors.sort((a, b) => a - b), hits: hitsAll, expected: expAll };
  }

  function nextAnchored(anchors, after, until) {
    const out = [];
    const a = dOf(after), b = dOf(until);
    for (let y = a.getFullYear(), m = a.getMonth(); y < b.getFullYear() || (y === b.getFullYear() && m <= b.getMonth()); m === 11 ? (y++, m = 0) : m++) {
      for (const day of anchors) { const d = anchorIn(y, m, day); if (d > after && d <= until) out.push(d); }
    }
    return out.sort();
  }

  /** "Paid every month, on roughly the same day(s), for a steady monthly total" — for bills whose exact day drifts. */
  function looseMonthly(dates, amounts, today) {
    const first = dOf(dates[0]), t = dOf(today);
    const months = [];
    for (let y = first.getFullYear(), m = first.getMonth(); y < t.getFullYear() || (y === t.getFullYear() && m < t.getMonth()); m === 11 ? (y++, m = 0) : m++) months.push(`${y}-${pad(m + 1)}`);
    if (months.length < 3) return null;                                  // needs three months of history
    const per = months.map((mk) => {
      const idx = dates.map((d, i) => (d.startsWith(mk) ? i : -1)).filter((i) => i >= 0);
      return { mk, n: idx.length, total: sum(idx, (i) => amounts[i]), doms: idx.map((i) => dOf(dates[i]).getDate()) };
    });
    const present = per.filter((p) => p.n > 0);
    if (present.length < Math.max(3, Math.ceil(months.length * 0.75))) return null;
    const k = Math.round(median(present.map((p) => p.n)));
    if (k < 1 || k > 2) return null;                                     // more often than that is a habit, not a bill
    const thisMonth = today.slice(0, 7);
    if (!per[per.length - 1].n && !dates.some((d) => d.startsWith(thisMonth))) return null;   // stopped
    if (cv(present.map((p) => p.total)) > 0.35) return null;
    if (cv(amounts) > 0.35) return null;                                 // each payment must be of a similar size too
    const anchors = [];
    for (let i = 0; i < k; i++) {
      const ds = present.map((p) => p.doms.slice().sort((x, y) => x - y)[i]).filter((x) => x !== undefined);
      if (!ds.length) continue;
      if (Math.max(...ds) - Math.min(...ds) > 8) return null;            // the day must stay roughly the same
      anchors.push(Math.round(median(ds)));
    }
    return { anchors: [...new Set(anchors)].sort((x, y) => x - y), monthTotal: median(present.map((p) => p.total)), score: present.length / months.length };
  }

  /* Group transactions that are "the same thing". Descriptions are normalised (numbers and month names
     dropped) and merged when one is a subset of the other, e.g. "Gaji" and "Gaji Bulanan". */
  const tokensOf = (n) => new Set(norm(n).split(' ').filter(Boolean));
  const isSubset = (a, b) => [...a].every((x) => b.has(x));
  function buildGroups(list, byAccount, merge) {
    const buckets = new Map();
    for (const t of list) {
      const b = t.t === T_TR ? `${T_TR}|${t.a}>${t.to}` : `${t.t}|${t.c}|${byAccount ? t.a : ''}`;
      if (!buckets.has(b)) buckets.set(b, []);
      buckets.get(b).push(t);
    }
    const groups = [];
    for (const [b, arr] of buckets) {
      const byDesc = new Map();
      for (const t of arr) { const k = norm(t.n) || '@'; if (!byDesc.has(k)) byDesc.set(k, []); byDesc.get(k).push(t); }
      const keys = [...byDesc.keys()], parent = keys.map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      if (merge) {
        const toks = keys.map((k) => (k === '@' ? new Set() : new Set(k.split(' '))));
        for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
          const [sm, lg] = toks[i].size <= toks[j].size ? [toks[i], toks[j]] : [toks[j], toks[i]];
          if (sm.size && [...sm].some((x) => x.length >= 3) && isSubset(sm, lg)) parent[find(i)] = find(j);
        }
      }
      const roots = new Map();
      keys.forEach((k, i) => { const r = find(i); if (!roots.has(r)) roots.set(r, []); roots.get(r).push(...byDesc.get(k)); });
      for (const list2 of roots.values()) groups.push({ key: `${b}|${norm(list2[0].n)}`, type: list2[0].t, cat: list2[0].c, list: list2 });
    }
    return groups;
  }

  /**
   * Find transactions that repeat on a schedule.
   * Pass 1 looks per account (a salary into one account, the fee of one bank); pass 2 looks across
   * accounts for what is left (e.g. electricity paid from different wallets).
   * Window: last `lookback` days (default 180). Returns recurring items and habits.
   */
  function recurring(tx, today, opts = {}) {
    const lookback = opts.lookback || 180;
    const from = addDays(today, -lookback);
    const pool = tx.filter((t) => usable(t) && t.d >= from);
    const firstDate = tx.filter(usable).reduce((m, t) => (t.d < m ? t.d : m), today);
    const observed = Math.max(1, Math.min(lookback, diff(firstDate, today)));
    const items = [], member = new Set();

    const detect = (g) => {
      const past = g.list.filter((t) => t.d <= today).sort((a, b) => (a.d < b.d ? -1 : 1));
      const future = g.list.filter((t) => t.d > today).map((t) => t.d);
      if (past.length < 2) return null;
      const byDate = new Map();
      for (const t of past) byDate.set(t.d, (byDate.get(t.d) || 0) + t.m);
      const dates = [...byDate.keys()];
      const amounts = dates.map((d) => byDate.get(d));
      const last = past[past.length - 1];
      const base = {
        key: g.key, type: g.type, cat: g.cat,
        label: (last.n || '').trim() || (g.type === T_TR ? `To ${last.to}` : g.cat),
        account: last.a, to: last.to || '', count: dates.length, last: dates[dates.length - 1], future,
      };
      let pattern = null, amount = median(amounts.slice(-3)), acv = cv(amounts.slice(-6));
      const anch = monthlyAnchors(dates, amounts, today);
      if (anch && diff(base.last, today) <= 40) {
        pattern = { cadence: 'monthly', anchors: anch.anchors, perMonth: anch.anchors.length, score: anch.hits / anch.expected };
      } else if (dates.length >= 3) {
        const iv = dates.slice(1).map((d, i) => diff(dates[i], d));
        const med = median(iv);
        const near = (lo, hi) => iv.filter((x) => x >= lo && x <= hi).length / iv.length;
        if (med >= 6 && med <= 8 && dates.length >= 4 && near(5, 9) >= 0.75 && diff(base.last, today) <= 14) {
          pattern = { cadence: 'weekly', every: 7, dow: dOf(base.last).getDay(), perMonth: 30.44 / 7, score: near(5, 9) };
        } else if (med >= 13 && med <= 16 && near(12, 17) >= 0.75 && diff(base.last, today) <= 24) {
          pattern = { cadence: 'biweekly', every: 14, perMonth: 30.44 / 14, score: near(12, 17) };
        } else if (dates.length >= 4 && med >= 3 && cv(iv) <= 0.25 && diff(base.last, today) <= med * 2) {
          pattern = { cadence: 'interval', every: Math.round(med), perMonth: 30.44 / med, score: 1 - cv(iv) };
        }
      }
      if (!pattern) {
        const lm = looseMonthly(dates, amounts, today);
        if (lm) {
          pattern = { cadence: 'monthly', loose: true, anchors: lm.anchors, perMonth: lm.anchors.length, score: lm.score };
          amount = lm.monthTotal / lm.anchors.length;
          acv = cv(amounts.slice(-6));
        }
      }
      if (!pattern) return null;
      return Object.assign(base, pattern, {
        amount, amountCv: acv, variable: acv > 0.08 || !!pattern.loose,
        monthly: amount * pattern.perMonth,
        confidence: dates.length >= 3 && acv <= 0.2 && pattern.score >= 0.9 && !pattern.loose ? 'high' : 'medium',
        _list: g.list,
      });
    };
    for (const [byAccount, merge] of [[true, true], [false, true]]) {
      for (const g of buildGroups(pool.filter((t) => !member.has(t)), byAccount, merge)) {
        const it = detect(g);
        if (it) { items.push(it); it._list.forEach((t) => member.add(t)); }
      }
    }
    items.forEach((it) => delete it._list);

    // schedule helper
    const schedule = (it, until) => {
      let ds = [];
      if (it.cadence === 'monthly') ds = nextAnchored(it.anchors, today, until);
      else { let d = addDays(it.last, it.every); while (d <= today) d = addDays(d, it.every); for (; d <= until; d = addDays(d, it.every)) ds.push(d); }
      // an occurrence already entered in the sheet with a future date is not added twice
      return ds.filter((d) => !it.future.some((f) => Math.abs(diff(d, f)) <= 3));
    };
    items.forEach((it) => { it.next = schedule(it, addDays(today, 62))[0] || null; });
    items.sort((a, b) => b.monthly - a.monthly);

    // habits: frequent, irregular spending with the same description (≥ 4 times a month, ≥ 6 times in the window)
    const hWin = Math.min(90, observed), hFrom = addDays(today, -hWin);
    const habits = buildGroups(pool.filter((t) => t.t === T_OUT && !member.has(t) && t.d > hFrom && t.d <= today), false, true).map((g) => {
      const n = g.list.length, avg = n ? sum(g.list, (t) => t.m) / n : 0, perMonth = n / (hWin / 30.44);
      const last = g.list.reduce((m, t) => (t.d > m.d ? t : m), g.list[0]);
      return { key: g.key, label: (last.n || '').trim() || g.cat, cat: g.cat, account: last.a, n, perMonth, avg, monthly: perMonth * avg, window: hWin };
    }).filter((h) => h.n >= 6 && h.perMonth >= 4).sort((a, b) => b.monthly - a.monthly);

    return { items, habits, schedule, observed, lookback, isMember: (t) => member.has(t) };
  }

  /* ======================================================== PROJECTION */
  /**
   * Money that moves the projected balance. basis 'liquid' = all accounts with
   * Sifat "Aset" minus "Liabilitas" (credit cards). Transfers inside the basis net to 0.
   */
  function makeEffect(accounts, basis = 'liquid') {
    const inBasis = new Set();
    for (const a of accounts) {
      if (a.nature === N_LIAB) inBasis.add(a.name);
      else if (a.nature === N_ASSET && (basis === 'liquid' || a.kind === 'Tabungan' || a.kind === 'E-Wallet' || a.kind === 'Giro')) inBasis.add(a.name);
    }
    const startOf = () => sum(accounts.filter((a) => inBasis.has(a.name)), (a) => (a.nature === N_LIAB ? -a.balance : a.balance));
    const effect = (t) => {
      if (t.t === T_IN) return inBasis.has(t.a) ? t.m : 0;
      if (t.t === T_OUT) return inBasis.has(t.a) ? -t.m : 0;
      return (inBasis.has(t.to) ? t.m : 0) - (inBasis.has(t.a) ? t.m : 0);
    };
    return { inBasis, start: startOf(), effect };
  }

  /**
   * 30-day projection.
   * - Recurring items are placed on their next dates at their typical amount.
   * - Everything else that is spending is simulated from the last `history`
   *   days, drawing a past day with the same weekday for every future day
   *   (`sims` runs, fixed seed so the numbers are stable between opens).
   * - Irregular income is left out (conservative). One-off very large
   *   purchases are left out and listed, so they don't inflate every day.
   */
  function project(data, today, opts = {}) {
    const H = opts.horizon || 30, HIST = opts.history || 90, SIMS = opts.sims || 1000;
    const tx = data.transactions.filter(usable);
    const R = opts.recurring || recurring(tx, today);
    const { start, effect } = makeEffect(data.accounts, opts.basis);
    const end = addDays(today, H);

    // scheduled events
    const events = [];
    for (const it of R.items) {
      for (const d of R.schedule(it, end)) {
        const e = effect({ t: it.type, a: it.account, to: it.to, m: it.amount });
        if (e) events.push({ d, amount: e, label: it.label, cat: it.cat, type: it.type, item: it });
      }
    }
    events.sort((a, b) => (a.d < b.d ? -1 : 1));

    // history of irregular spending
    const firstDate = tx.reduce((m, t) => (t.d < m ? t.d : m), today);
    const histLen = Math.max(14, Math.min(HIST, diff(firstDate, today)));
    const hFrom = addDays(today, -histLen);
    const varTx = tx.filter((t) => t.t === T_OUT && t.d >= hFrom && t.d < today && !R.isMember(t) && effect(t) < 0);
    const amts = varTx.map((t) => t.m).sort((a, b) => a - b);
    const q1 = qSorted(amts, 0.25), q3 = qSorted(amts, 0.75);
    const cap = Math.max(q3 + 3 * (q3 - q1), opts.oneOffFloor || 1000000);
    const oneOffs = varTx.filter((t) => t.m > cap).sort((a, b) => b.m - a.m);
    const daily = new Map();
    for (let i = 0; i < histLen; i++) daily.set(addDays(hFrom, i), 0);
    for (const t of varTx) if (t.m <= cap) daily.set(t.d, (daily.get(t.d) || 0) - effect(t));
    const byDow = [[], [], [], [], [], [], []];
    for (const [d, v] of daily) byDow[dOf(d).getDay()].push(v);
    const all = [...daily.values()];

    // simulate
    const r = rng(opts.seed || 20261203);
    const cols = Array.from({ length: H + 1 }, () => new Float64Array(SIMS));
    const dows = Array.from({ length: H + 1 }, (_, k) => dOf(addDays(today, k)).getDay());
    for (let s = 0; s < SIMS; s++) {
      let c = 0;
      for (let k = 1; k <= H; k++) {
        const pool = byDow[dows[k]].length >= 4 ? byDow[dows[k]] : all;
        c += pool.length ? pool[Math.floor(r() * pool.length)] : 0;
        cols[k][s] = c;
      }
    }
    const pct = cols.map((col) => { const s = Array.from(col).sort((a, b) => a - b); return { p10: qSorted(s, 0.1), p50: qSorted(s, 0.5), p90: qSorted(s, 0.9) }; });

    // daily path
    const days = [];
    let recCum = 0, ei = 0;
    for (let k = 0; k <= H; k++) {
      const d = addDays(today, k);
      const todays = [];
      if (k > 0) while (ei < events.length && events[ei].d === d) { recCum += events[ei].amount; todays.push(events[ei]); ei++; }
      const v = pct[k];
      days.push({ d, k, mid: start + recCum - v.p50, low: start + recCum - v.p90, high: start + recCum - v.p10, events: todays });
    }
    const inc = sum(events.filter((e) => e.amount > 0), (e) => e.amount);
    const fixedOut = -sum(events.filter((e) => e.amount < 0), (e) => e.amount);
    const varOut = pct[H];
    let lowDay = days[0];
    for (const x of days) if (x.mid < lowDay.mid) lowDay = x;

    // actual path for the last 30 days (rebuilt backwards from today's balance)
    const past = [];
    let bal = start;
    const netByDay = new Map();
    for (const t of tx) if (t.d > addDays(today, -31) && t.d <= today) netByDay.set(t.d, (netByDay.get(t.d) || 0) + effect(t));
    const futureNet = sum(tx.filter((t) => t.d > today), (t) => effect(t));
    bal -= futureNet;                                     // balance shown in the sheet also counts future-dated rows
    for (let k = 0; k <= 30; k++) { const d = addDays(today, -k); past.unshift({ d, v: bal }); bal -= netByDay.get(d) || 0; }

    return {
      today, end, horizon: H, start, startToday: start - futureNet, days, past, events,
      income: inc, fixedOut, varOut, // varOut: {p10,p50,p90} of irregular spending over the horizon
      out: { p10: fixedOut + varOut.p10, p50: fixedOut + varOut.p50, p90: fixedOut + varOut.p90 },
      net: inc - fixedOut - varOut.p50,
      endMid: days[H].mid, endLow: days[H].low, endHigh: days[H].high,
      lowest: lowDay.k === 0 ? null : { d: lowDay.d, v: lowDay.mid, low: lowDay.low },
      method: { histDays: histLen, sims: SIMS, recurring: R.items.length, oneOffs, oneOffCap: cap, varDailyMean: mean(all) },
      recurring: R,
    };
  }

  /* ============================================================ BUDGET */
  /**
   * Where each budgeted category will land at the end of the current cycle:
   * spent so far + irregular run-rate for the days left + recurring items due before the cycle ends.
   */
  function budgetOutlook(data, today, cycle, P) {
    const tx = data.transactions.filter(usable);
    const left = Math.max(0, diff(today, cycle.to));
    const hFrom = addDays(today, -P.method.histDays);
    return (data.budgets || []).filter((b) => b.amount > 0).map((b) => {
      const spent = sum(tx.filter((t) => t.t === T_OUT && t.c === b.category && t.d >= cycle.from && t.d <= today), (t) => t.m);
      const varHist = sum(tx.filter((t) => t.t === T_OUT && t.c === b.category && t.d >= hFrom && t.d < today && !P.recurring.isMember(t) && t.m <= P.method.oneOffCap), (t) => t.m);
      const rate = varHist / P.method.histDays;
      const due = sum(P.recurring.items.filter((i) => i.type === T_OUT && i.cat === b.category)
        .flatMap((i) => P.recurring.schedule(i, cycle.to).map(() => i.amount)));
      const projected = spent + rate * left + due;
      const ratio = projected / b.amount;
      return { category: b.category, budget: b.amount, spent, projected, ratio, left, due, fixedShare: projected ? due / projected : 0,
        status: spent > b.amount * 1.005 ? 'over' : ratio > 1.005 ? 'will-exceed' : ratio >= 0.9 ? 'close' : 'ok' };
    }).sort((a, b) => b.ratio - a.ratio);
  }

  /* ================================================== BUDGET PROPOSAL */
  /**
   * Proposed monthly budget per expense category, from the trend:
   *   median of everyday (non-recurring) spending over the last complete pay cycles
   *   + the recurring bills detected for that category (monthly equivalent),
   *   rounded UP to the next Rp50.000.
   * Only cycles fully covered by the data are used. One-off purchases far above the usual
   * size (same rule as the projection) are left out of the median and listed.
   * cycleOf(iso) → { from, to } is the app's pay-cycle function.
   */
  function budgetProposal(data, today, cycleOf, R, opts = {}) {
    const N = opts.cycles || 3, STEP = opts.step || 50000;
    const tx = data.transactions.filter(usable);
    const firstDate = tx.reduce((m, t) => (t.d < m ? t.d : m), today);
    const cycles = [];
    let c = cycleOf(today);
    for (let i = 0; i < 24 && cycles.length < N; i++) {
      c = cycleOf(addDays(c.from, -1));
      if (c.from < firstDate) break;
      cycles.unshift(c);
    }
    const inCycles = tx.filter((t) => t.t === T_OUT && cycles.some((cy) => t.d >= cy.from && t.d <= cy.to));
    const varAmts = inCycles.filter((t) => !R.isMember(t)).map((t) => t.m).sort((a, b) => a - b);
    const q1 = qSorted(varAmts, 0.25), q3 = qSorted(varAmts, 0.75);
    const cap = Math.max(q3 + 3 * (q3 - q1), opts.oneOffFloor || 1000000);
    const rows = (data.budgets || []).map((b) => {
      const per = cycles.map((cy) => {
        const list = inCycles.filter((t) => t.c === b.category && t.d >= cy.from && t.d <= cy.to);
        const everyday = list.filter((t) => !R.isMember(t) && t.m <= cap);
        return { from: cy.from, to: cy.to, total: sum(list, (t) => t.m), everyday: sum(everyday, (t) => t.m) };
      });
      const items = R.items.filter((i) => i.type === T_OUT && i.cat === b.category);
      const fixed = sum(items, (i) => i.monthly);
      const everyday = per.length ? median(per.map((p) => p.everyday)) : 0;
      const raw = everyday + fixed;
      const proposed = raw > 0 ? Math.ceil(raw / STEP) * STEP : 0;
      const oneOffs = inCycles.filter((t) => t.c === b.category && !R.isMember(t) && t.m > cap);
      return { category: b.category, current: b.amount || 0, cycles: per, everyday, fixed, fixedItems: items.map((i) => i.label), raw, proposed, oneOffs };
    });
    const income = sum(R.items.filter((i) => i.type === T_IN), (i) => i.monthly);
    return { cycles, step: STEP, cap, rows, income, enough: cycles.length >= 1 };
  }

  /* =============================================================== LPS */
  /**
   * Deposit-guarantee flags per bank (Rekening column "Bank").
   * LPS covers up to Rp2 billion per depositor per bank, only for bank deposits
   * (savings, current accounts, time deposits) and only while the interest rate is
   * not above the LPS guarantee rate (TBP). Rates are not in the sheet, so that
   * condition is not checked here.
   */
  const DEPOSIT_KINDS = ['Tabungan', 'Giro', 'Deposito'];
  const NON_BANK = /koperasi|\bksp\b|kspps|credit union/i;
  function lpsFlags(accounts, limit = 2e9) {
    const byBank = new Map();
    for (const a of accounts) {
      if (a.nature !== N_ASSET || !DEPOSIT_KINDS.includes(a.kind) || !(a.balance > 0)) continue;
      const k = a.bank || 'Other';
      byBank.set(k, (byBank.get(k) || 0) + a.balance);
    }
    const out = new Map();
    for (const [bank, deposits] of byBank) {
      if (NON_BANK.test(bank)) out.set(bank, { type: 'non-bank', deposits });
      else if (deposits > limit) out.set(bank, { type: 'over-limit', deposits, over: deposits - limit });
    }
    return out;
  }

  root.PFAnalytics = { assets, recurring, project, budgetOutlook, budgetProposal, lpsFlags, makeEffect, norm, keyOf, _h: { addDays, diff, median, quantile, cv } };
})(typeof window !== 'undefined' ? window : globalThis);
