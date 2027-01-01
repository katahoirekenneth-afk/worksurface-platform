/* Cost tracker: pure calculations. Rates come from rates.json; statements come from calc-core.js operatorStatement. */
(function (root, make) {
  const node = typeof require === 'function' && typeof module === 'object';
  const api = make(node ? require('../calc-core.js') : root.WorksurfaceCalc);
  if (node && module.exports) module.exports = api; else root.WorksurfaceCosts = api;
})(typeof self !== 'undefined' ? self : this, function (calc) {
  'use strict';
  const n = v => { const x = Number(v); return v !== '' && v != null && Number.isFinite(x) && x > 0 ? x : 0; };
  const sum = a => a.reduce((t, l) => t + l.amount, 0);
  const rate = (R, k) => R.rates[k].value;
  const kindOf = p => ['org', 'project', 'task'].includes(p.kind) ? p.kind : 'org';
  const yearlySales = p => kindOf(p) === 'org' ? n(p.income) * 12 : 0;
  const vatRegistered = (p, R) => yearlySales(p) > rate(R, 'vat_from');

  function problems(p) {
    const e = [];
    ['staff', 'pay', 'kwh', 'water', 'diesel', 'petrol', 'rent', 'materials', 'other', 'income', 'capital', 'loan', 'length', 'days'].forEach(k => { if (Number(p[k]) < 0) e.push(k); });
    (p.items || []).forEach(i => { if (Number(i.amount) < 0) e.push(i.name || 'start item'); });
    return e;
  }
  function startLines(p, R) {
    const I = R.industries[p.industry], L = [];
    if (kindOf(p) === 'org') {
      if (p.form === 'name') L.push({ label: R.rates.bn.name, amount: rate(R, 'bn'), src: R.rates.bn.src });
      if (p.form === 'company') {
        L.push({ label: R.rates.co_name.name, amount: rate(R, 'co_name'), src: R.rates.co_name.src });
        const big = n(p.capital) > 5e6, r = big ? R.rates.co_pct : R.rates.co_reg;
        L.push({ label: r.name, amount: big ? n(p.capital) * r.value / 100 : r.value, src: r.src });
      }
      if (I.grade) L.push({ label: 'Trading licence, first year: ' + I.licence, amount: I.grade[Math.min(3, Math.max(0, Number(p.grade) || 0))], src: ['kcca'], licence: true });
    }
    (p.items || []).forEach(i => L.push({ label: i.name || 'Unnamed item', amount: n(i.amount) * (i.cur === 'USD' ? rate(R, 'usd') : 1), src: i.cur === 'USD' ? R.rates.usd.src : null }));
    return L;
  }
  // Running cost for one month (organization, project) or for the whole task.
  function runLines(p, R) {
    const v = vatRegistered(p, R) ? 1 : 1 + rate(R, 'vat') / 100, pay = n(p.staff) * n(p.pay), P = R.rates[p.power] ? p.power : R.industries[p.industry].power;
    return [
      { key: 'pay', label: 'Staff pay', amount: pay, src: null },
      { key: 'nssf', label: 'Employer’s NSSF', amount: pay * rate(R, 'nssf') / 100, src: R.rates.nssf.src },
      { key: 'materials', label: 'Materials and stock', amount: n(p.materials), src: null },
      { key: 'power', label: 'Electricity', amount: n(p.kwh) * rate(R, P) * v, src: R.rates[P].src },
      { key: 'water', label: 'Water', amount: n(p.water) * rate(R, 'water') * v, src: R.rates.water.src, estimate: true },
      { key: 'diesel', label: 'Diesel', amount: n(p.diesel) * rate(R, 'diesel'), src: R.rates.diesel.src },
      { key: 'petrol', label: 'Petrol', amount: n(p.petrol) * rate(R, 'petrol'), src: R.rates.petrol.src },
      { key: 'rent', label: 'Rent', amount: n(p.rent), src: null },
      { key: 'interest', label: 'Loan interest', amount: kindOf(p) === 'task' ? 0 : n(p.loan) * rate(R, 'loan') / 1200, src: R.rates.loan.src },
      { key: 'other', label: 'Everything else', amount: n(p.other), src: null },
    ];
  }
  // URA small-business table, with records. Above the ceiling, or for excluded trades: 30% of profit.
  function incomeTax(sales, profit, excluded, R) {
    if (!excluded && sales <= 150e6) {
      if (sales <= 10e6) return 0;
      if (sales <= 30e6) return .004 * (sales - 10e6);
      if (sales <= 50e6) return 80000 + .005 * (sales - 30e6);
      if (sales <= 80e6) return 180000 + .006 * (sales - 50e6);
      return 360000 + .007 * (sales - 80e6);
    }
    return Math.max(0, profit) * rate(R, 'profit_tax') / 100;
  }
  function summary(p, R) {
    const k = kindOf(p), start = sum(startLines(p, R)), L = runLines(p, R), run = sum(L), days = Math.max(1, n(p.days) || (k === 'task' ? 1 : 26));
    const len = Math.max(1, Math.round(n(p.length)) || 1), income = n(p.income), mat = n(p.materials);
    const total = k === 'org' ? null : k === 'project' ? start + run * len : start + run;
    const share = income > 0 ? mat / income : 0;
    return { kind: k, start, run, perDay: run / days, days, len, income, total, lines: L,
      breakEvenDay: k === 'org' ? (income > 0 && share < 1 ? (run - mat) / (1 - share) / days : null) : null,
      gain: k === 'org' ? income - run : income - total };
  }
  // Costs and benefits in today's money. Loan interest is left out of this test because the discount rate already covers the cost of money.
  function costBenefit(p, R, { costUp = 0, incomeDown = 0 } = {}) {
    const s = summary(p, R), cu = 1 + costUp / 100, inc = s.income * (1 - incomeDown / 100), d = Number.isFinite(Number(p.discount)) && p.discount !== '' && p.discount != null ? Math.max(0, Number(p.discount)) : rate(R, 'loan');
    const interest = s.lines.find(l => l.key === 'interest').amount, base = (s.run - interest) * cu, m = Math.pow(1 + d / 100, 1 / 12) - 1;
    let pvC = s.start * cu, pvB = 0, payback = null; const years = [];
    if (s.kind === 'task') { pvC += s.run * cu; pvB = inc; }
    else if (s.kind === 'project') {
      for (let i = 1; i <= s.len; i++) pvC += base * grow(i, R) / Math.pow(1 + m, i);
      pvB = inc / Math.pow(1 + m, s.len);
    } else {
      const I = R.industries[p.industry], renew = sum(startLines(p, R).filter(l => l.licence)), g = 1 + (Number(p.growth) || 0) / 100;
      let cash = -s.start * cu;
      for (let y = 0; y < s.len; y++) {
        const f = grow(y * 12 + 1, R), c = base * f, b = inc * Math.pow(g, y), extra = y ? renew * f : 0, tax = incomeTax(b * 12, (b - c) * 12 - extra, !!I.excluded, R);
        for (let i = 1; i <= 12; i++) {
          const t = y * 12 + i, out = c + (i === 1 ? extra : 0) + (i === 12 ? tax : 0);
          pvC += out / Math.pow(1 + m, t); pvB += b / Math.pow(1 + m, t);
          cash += b - out - interest; if (payback === null && cash >= 0) payback = t;
        }
        years.push({ year: y + 1, sales: b * 12, cost: c * 12 + extra, tax, gain: b * 12 - c * 12 - extra - tax - interest * 12, cash });
      }
    }
    const o = calc.operatorStatement('co_upsilon_return', inc > 0 ? pvB : NaN, pvC);
    return { pvCost: pvC, pvBenefit: pvB, net: pvB - pvC, ratio: pvC > 0 ? pvB / pvC : null, statement: o.statement, payback, years, discount: d };
  }
  // Year 1 at today's rates, year 2 up by the forecast, later years by the target.
  function grow(month, R) { const y = Math.floor((month - 1) / 12); return y === 0 ? 1 : (1 + R.outlook.year2 / 100) * Math.pow(1 + R.outlook.later / 100, y - 1); }

  function regions(p, R) {
    const s = summary(p, R), pay = s.lines[0].amount + s.lines[1].amount, rows = R.regions.rows, home = rows.find(r => r[0] === p.region) || rows[0];
    return rows.map(r => ({ id: r[0], name: r[1], median: r[2], inflation: r[3], town: r[4] || null, home: r === home, saving: pay * (1 - r[2] / home[2]) })).sort((a, b) => b.saving - a.saving || (b.home - a.home));
  }
  const dayOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
  // Actual entries against the plan. today is a Kampala date, YYYY-MM-DD.
  function track(p, entries, today, R) {
    const s = summary(p, R), E = entries.filter(e => dayOk(e.date) && e.date <= today && n(e.amount)), by = (a, t) => a.filter(e => e.type === t).reduce((x, e) => x + n(e.amount), 0);
    const mon = today.slice(0, 7), M = E.filter(e => e.date.slice(0, 7) === mon), dim = new Date(Date.UTC(+mon.slice(0, 4), +mon.slice(5), 0)).getUTCDate(), dom = +today.slice(8);
    const spent = by(M, 'cost'), sales = by(M, 'sale'), all = by(E, 'cost'), out = { today: by(E.filter(e => e.date === today), 'cost'), todaySales: by(E.filter(e => e.date === today), 'sale'), month: spent, monthSales: sales, all, allSales: by(E, 'sale') };
    if (s.kind === 'org') {
      const starts = M.filter(e => e.type === 'cost' && e.group === 'start').reduce((x, e) => x + n(e.amount), 0), run = spent - starts;
      out.plan = s.run * dom / dim; out.gap = out.plan - run; out.running = run;
      out.monthEnd = dom >= 7 && run > 0 ? run / dom * dim : null; out.planMonth = s.run;
    } else { out.plan = s.total; out.gap = s.total - all; }
    out.statement = spent > 0 && sales > 0 ? calc.operatorStatement('co_upsilon_return', sales, spent).statement : 'Not enough data';
    return out;
  }
  function benchmark(p, R) {
    const I = R.industries[p.industry], s = summary(p, R), [go, va, staff] = I.bench, pay = s.lines[0].amount + s.lines[1].amount;
    return { sector: I.ubi, staff: staff / go * 100, supplies: (1 - va / go) * 100, rest: (va - staff) / go * 100, yours: s.kind === 'org' && s.income > 0 ? pay / s.income * 100 : null, caution: I.caution || null };
  }
  function validateRates(R) {
    const e = [], ok = (w, a) => { if (!a || !a.length) e.push(w + ': no source'); else a.forEach(k => R.sources[k] || e.push(w + ': unknown source ' + k)); };
    if (R.schema !== 'rei-cost-rates/1') e.push('unknown schema');
    Object.entries(R.sources).forEach(([k, s]) => /^https:\/\//.test(s[1]) || e.push(k + ': link'));
    Object.entries(R.rates).forEach(([k, r]) => { ok(k, r.src); if (!(r.value > 0)) e.push(k + ': value'); });
    R.outlook.rows.forEach(r => ok(r[0], r[3])); ok('regions', R.regions.src);
    Object.entries(R.industries).forEach(([k, i]) => { if (!R.rates[i.power] || i.bench.length !== 3 || (i.grade && i.grade.length !== 4)) e.push(k + ': incomplete'); });
    return e;
  }
  // Marketplace quotes. A quote from abroad gets freight, duty and import taxes added so it can be compared with a local price.
  function landed(q, R, M) {
    const usd = q.cur === 'USD' ? rate(R, 'usd') : 1, goods = n(q.price) * usd, ship = n(q.ship) * usd, cif = goods + ship;
    if (!q.abroad) return { goods, ship, duty: 0, vat: 0, wht: 0, levies: 0, total: cif };
    const T = M.import, d = q.duty === '' || q.duty == null ? T.duty : Math.max(0, Number(q.duty) || 0), duty = cif * d / 100, vat = (cif + duty) * T.vat / 100, wht = cif * T.wht / 100, levies = cif * (T.levy + T.idf) / 100;
    return { goods, ship, duty, vat, wht, levies, total: cif + duty + vat + wht + levies };
  }
  // Needs two quotes from the last 30 days. Within 15% of the middle quote counts as in line.
  function priceCheck(budget, quotes, today, R, M) {
    const age = q => Math.round((Date.parse(today) - Date.parse(q.date)) / 864e5), Q = quotes.filter(q => n(q.price) && dayOk(q.date)), fresh = Q.filter(q => age(q) >= 0 && age(q) <= 30);
    const t = fresh.map(q => landed(q, R, M).total).sort((a, b) => a - b), c = t.length, mid = c ? (c % 2 ? t[(c - 1) / 2] : (t[c / 2 - 1] + t[c / 2]) / 2) : null;
    const text = !(n(budget) > 0) ? 'No budget set' : c < 2 ? 'Get another quote' : budget < mid * .85 ? 'Budget looks low' : budget > mid * 1.15 ? 'Budget looks high' : 'In line with quotes';
    return { text, count: c, old: Q.length - c, low: c ? t[0] : null, mid, high: c ? t[c - 1] : null };
  }
  function validateMarkets(M) {
    const e = [], u = (w, x) => /^https:\/\//.test(x) || e.push(w + ': link');
    if (M.schema !== 'rei-markets/1') e.push('unknown schema');
    M.markets.forEach(m => { u(m.id, m.url); if (m.q) { u(m.id, m.q); if (!m.q.includes('{q}')) e.push(m.id + ': search'); } if (!['Uganda', 'International', 'Price guide'].includes(m.where)) e.push(m.id + ': place'); });
    M.ads.forEach(a => { if (!a.label) e.push('ad without a label'); if (a.url) u(a.title, a.url); });
    return e;
  }
  return { landed, priceCheck, validateMarkets, problems, startLines, runLines, incomeTax, summary, costBenefit, grow, regions, track, benchmark, validateRates, vatRegistered };
});
