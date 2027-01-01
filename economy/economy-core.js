/* Economic bulletin: pure calculations. Statements come from calc-core.js operatorStatement; no limit is set here. */
(function (root, make) {
  const calc = typeof require === 'function' && typeof module === 'object' ? require('../calc-core.js') : root.WorksurfaceCalc;
  const api = make(calc);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorksurfaceEconomy = api;
})(typeof self !== 'undefined' ? self : this, function (calc) {
  'use strict';
  const ok = v => Number.isFinite(v) && v >= 0;
  // Same quantities as last year, this year's prices. shares and rises are percentages; the rest of cost is "other".
  function costSqueeze({ sales, cost, priceRise, shares, rises }) {
    const keys = Object.keys(shares), used = keys.reduce((a, k) => a + shares[k], 0);
    if (!ok(sales) || !(cost > 0) || !Number.isFinite(priceRise) || priceRise < -100 || keys.some(k => !ok(shares[k]) || !Number.isFinite(rises[k])))
      return { error: 'Enter a number in every box. Costs must be above zero.' };
    if (used > 100 + 1e-9) return { error: 'The cost shares add up to ' + Math.round(used) + '%. Bring them to 100% or less.' };
    const parts = keys.map(k => [k, shares[k] * rises[k] / 100]).concat([['other', (100 - used) * rises.other / 100]]);
    const costRise = parts.reduce((a, p) => a + p[1], 0);
    const newSales = sales * (1 + priceRise / 100), newCost = cost * (1 + costRise / 100);
    return {
      costRise, newSales, newCost, otherShare: 100 - used,
      gainBefore: sales - cost, gainNow: newSales - newCost,
      biggest: parts.slice().sort((a, b) => b[1] - a[1])[0][0],
      before: calc.operatorStatement('co_upsilon_return', sales, cost).statement,
      now: calc.operatorStatement('co_upsilon_return', newSales, newCost).statement,
      breakEvenRise: sales > 0 ? (newCost / sales - 1) * 100 : null,
      keepRise: costRise // prices must rise as fast as cost to keep the same coϒ
    };
  }
  // The common measured ÷ allowed rule, used for national gauges that have no named operator.
  function gauge(g) {
    if (!ok(g.measured) || !(g.allowed > 0)) return { pass: null, text: 'Not enough data' };
    const pass = g.side === 'max' ? g.measured <= g.allowed : g.measured >= g.allowed;
    return { pass, text: pass ? g.ok : g.not };
  }
  function validateFeed(f) {
    const e = [], S = f.sources || {}, R = new Set((f.readers || []).map(r => r.id));
    const src = (w, a) => { if (!a || !a.length) e.push(w + ': no source'); else a.forEach(s => S[s] || e.push(w + ': unknown source ' + s)); };
    if (f.schema !== 'rei-economy-feed/1') e.push('unknown schema');
    Object.entries(S).forEach(([k, s]) => /^https:\/\//.test(s[1]) || e.push(k + ': source link must be https'));
    src('trend', f.trend.src); src('prices', f.prices.src); src('calculator', f.calculator.src);
    f.gauges.forEach((g, i) => src('gauge ' + i, g.src));
    f.items.forEach(i => { src(i.id, i.src); if (!i.for.length) e.push(i.id + ': no reader'); i.for.forEach(r => R.has(r) || e.push(i.id + ': unknown reader ' + r)); });
    f.readers.forEach(r => src(r.id, r.src));
    return e;
  }
  // Tender list: every notice needs an https link, a known level, skills and category, and a real deadline date.
  function validateTenders(T) {
    const e = [], day = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
    if (T.schema !== 'rei-tenders/1') e.push('unknown schema');
    (T.directories || []).forEach(d => /^https:\/\//.test(d[1]) || e.push(d[0] + ': link must be https'));
    const ids = new Set();
    (T.tenders || []).forEach(t => {
      if (ids.has(t.id)) e.push(t.id + ': duplicate'); ids.add(t.id);
      if (!T.levels[t.level]) e.push(t.id + ': unknown level');
      if (!T.categories[t.category]) e.push(t.id + ': unknown category');
      if (!t.skills.length || t.skills.some(s => !T.skills[s])) e.push(t.id + ': unknown skill');
      if (!day(t.deadline)) e.push(t.id + ': deadline');
      if (t.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)) e.push(t.id + ': time');
      if (!t.links.length || t.links.some(l => !/^https:\/\//.test(l[1]))) e.push(t.id + ': link');
    });
    return e;
  }
  return { costSqueeze, gauge, validateFeed, validateTenders };
});
