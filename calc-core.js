// Worksurface shared calculations v1. One place for every value formula the pages and a future server use.
// Pure functions, no dependencies, no storage, no network. Money in UGX.
// Sources: Work value & payroll SDD (sections 3.1, 3.2, 7.1), the working app's task meter, the GUX handoff ledger,
// and Guide engine v0.3 results. Names keep the two "β" meanings apart: operationsCost (payroll) and earnedValue (app).
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorksurfaceCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const VERSION = 1;

  function requireNumber(name, value, { min = 0, above = false } = {}) {
    const ok = typeof value === 'number' && Number.isFinite(value) && (above ? value > min : value >= min);
    if (!ok) throw new Error(`${name} must be ${above ? 'above' : 'at least'} ${min}`);
  }

  // Job score (payroll SDD 3.1). Judges the job, never the worker's pay.
  // α = revenue − operations cost; gain ratio = α ÷ operations cost; score = (gain ratio ÷ benchmark) × (throughput ÷ benchmark) × (1 − evidence gap).
  // A job without profit gets no score ("No profit"): multiplying a negative ratio would rank slow losses above fast ones.
  function scoreJob(job, benchmark) {
    requireNumber('Revenue', job.revenue);
    requireNumber('Operations cost', job.operationsCost, { above: true });
    requireNumber('Hours', job.hours, { above: true });
    requireNumber('Expected quantity', job.expectedQuantity, { above: true });
    requireNumber('Claimed quantity', job.claimedQuantity, { above: true });
    requireNumber('Proven quantity', job.provenQuantity);
    requireNumber('Benchmark gain ratio', benchmark.gainRatio, { above: true });
    requireNumber('Benchmark throughput', benchmark.throughput, { above: true });
    if (job.provenQuantity > job.claimedQuantity) throw new Error('Proven quantity cannot exceed claimed quantity');
    const netGain = job.revenue - job.operationsCost;
    const gainRatio = netGain / job.operationsCost;
    const throughput = job.claimedQuantity / job.hours;
    const evidenceGap = 1 - job.provenQuantity / job.claimedQuantity;
    const score = gainRatio > 0 ? (gainRatio / benchmark.gainRatio) * (throughput / benchmark.throughput) * (1 - evidenceGap) : null;
    return {
      netGain, gainRatio, throughput,
      unitCost: job.operationsCost / job.claimedQuantity,
      evidenceGap,
      estimateGap: (job.expectedQuantity - job.claimedQuantity) / job.expectedQuantity,
      score,
      label: score === null ? 'No profit' : score.toFixed(2),
      parityGap: score === null ? null : 1 - score,
    };
  }

  // Pay and sweat equity (payroll SDD 3.2). Gross pay uses the rate agreed before work; difficulty and quality only affect WVU.
  // Cash below gross pay is flagged for a wage review: unpaid wages are not assumed to become equity.
  function calculatePay(entry, riskMultiplier) {
    if (!['hourly', 'piece'].includes(entry.payMode)) throw new Error('Pay mode must be hourly or piece');
    requireNumber('Approved hours', entry.approvedHours, { above: true });
    requireNumber('Agreed rate', entry.agreedRate);
    requireNumber('Market rate', entry.marketRate);
    requireNumber('Difficulty', entry.difficulty, { above: true });
    requireNumber('Quality', entry.quality);
    requireNumber('Cash paid', entry.cashPaid);
    requireNumber('Risk multiplier', riskMultiplier, { min: 1 });
    if (entry.quality > 1) throw new Error('Quality cannot exceed 1');
    if (entry.payMode === 'piece') requireNumber('Approved units', entry.approvedUnits);
    const paidQuantity = entry.payMode === 'piece' ? entry.approvedUnits : entry.approvedHours;
    const grossPay = Math.round(paidQuantity * entry.agreedRate);
    const workValue = Math.round(entry.approvedHours * entry.marketRate * entry.difficulty * entry.quality);
    return {
      grossPay, workValue,
      equityPoints: Math.round(Math.max(0, workValue - entry.cashPaid) * riskMultiplier),
      needsWageReview: entry.cashPaid < grossPay,
    };
  }

  // Equity share = a person's points ÷ everyone's points. An internal record until a signed agreement says otherwise.
  function equityShares(pointsByPerson) {
    const entries = Object.entries(pointsByPerson);
    for (const [who, p] of entries) requireNumber(`Points for ${who}`, p);
    const total = entries.reduce((s, [, p]) => s + p, 0);
    return Object.fromEntries(entries.map(([who, p]) => [who, total > 0 ? p / total : 0]));
  }

  // Task meter (working app). progress = done ÷ target, capped at 1.5; earned value = value × min(1, progress).
  // Pace compares progress with the share of the start-to-due window already used: more than 0.1 either side is Ahead or Behind.
  const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
  function day(s) {
    const m = DAY.exec(s || ''); if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCMonth() === +m[2] - 1 ? d.getTime() : null;
  }
  function taskProgress(task, today) {
    const target = +task.target || 0, value = +task.value || 0, cost = +task.cost || 0;
    const progress = target > 0 ? Math.min(1.5, (+task.done || 0) / target) : 0;
    const s = day(task.start), d = day(task.due), now = day(today);
    if (now === null) throw new Error('Today must be a date written YYYY-MM-DD');
    const elapsed = s !== null && d !== null && d > s ? Math.max(0, Math.min(1, (now - s) / (d - s))) : null;
    let pace = 'No dates';
    if (task.status === 'Done') pace = 'Done';
    else if (s !== null && now < s) pace = 'Not due to start';
    else if (elapsed !== null) { const g = progress - elapsed; pace = g > 0.1 ? 'Ahead' : g < -0.1 ? 'Behind' : 'On track'; }
    const earnedValue = value * Math.min(1, progress);
    return { progress, elapsed, pace, overdue: d !== null && d < now && task.status !== 'Done',
      earnedValue, net: value - cost, netSoFar: earnedValue - cost };
  }

  // Handoff ledger (GUX prototype). α = gain − cost − loss for one handoff; P = α per hour.
  function handoff({ gain, cost, loss = 0, hours }) {
    requireNumber('Gain', gain); requireNumber('Cost', cost); requireNumber('Loss', loss); requireNumber('Hours', hours, { above: true });
    const alpha = gain - cost - loss;
    return { alpha, perHour: alpha / hours };
  }

  // Guide plan summary. cost = priority × time blocks still open (lower is better). atLeast is the proof bound:
  // no order can cost less. A result with atLeast above cost is rejected, as is a "proven" claim the bound does not support.
  function planSummary(p) {
    if (!p || p.errors) throw new Error('No plan: ' + (p?.errors || ['missing result']).join(' '));
    requireNumber('Plan cost', p.cost); requireNumber('Priority rule cost', p.ruleCost); requireNumber('Lower bound', p.atLeast);
    if (p.atLeast > p.cost + 1e-9) throw new Error('Lower bound is above the plan cost');
    if (p.proven && p.atLeast < p.cost - 1e-9) throw new Error('Plan is marked proven but its bound does not reach the cost');
    if (p.cost > p.ruleCost + 1e-9) throw new Error('Plan is worse than the priority rule');
    return {
      cost: p.cost, ruleCost: p.ruleCost, atLeast: p.atLeast, proven: !!p.proven, finish: p.finish,
      savingVsRule: p.ruleCost > 0 ? 1 - p.cost / p.ruleCost : 0,
      maxImprovement: p.cost > 0 ? 1 - p.atLeast / p.cost : 0,
    };
  }

  // ---------- Pricing work (working app Value view and the Work value calculator) ----------
  // ILO-based model: hours from a learning curve, valued at the skill level's rate, adjusted for experience and location,
  // then a cost stack (social costs, supervision, overhead, contingency, currency buffer) and a margin.
  // Its "WVU" is a time unit: the principal expressed in skill-level-1 hours at the location. It is NOT the payroll
  // design's work value (calculatePay.workValue, in UGX); the two are kept under different names.

  // Skill factor c = (1 + 0.02 × min(experience, 15)) × (1 − 0.10 × education gap); supervision share = 0.10 × gap.
  function skillFactor(experienceYears, educationGap) {
    const exp = Math.max(0, +experienceYears || 0), gap = Math.max(0, +educationGap || 0);
    return { c: (1 + 0.02 * Math.min(exp, 15)) * (1 - 0.10 * gap), sup: 0.10 * gap };
  }
  // Learning-curve exponent b = log2(rate), with the learning rate in percent clamped to 50–100.
  function learningExponent(ratePercent) {
    return Math.log2(Math.max(0.5, Math.min(1, (+ratePercent || 100) / 100)));
  }
  // Hours for q units when unit n takes T1 × n^b. A part unit beyond the last whole one is counted pro rata.
  // Sums at most 200,000 whole units; beyond that the remainder is taken at the 200,001st unit's time.
  function learningHours(T1, b, q) {
    q = Math.max(0, +q || 0); const k = Math.floor(Math.min(q, 200000)); let s = 0;
    for (let n = 1; n <= k; n++) s += Math.pow(n, b);
    return T1 * (s + (q - k) * Math.pow(k + 1, b));
  }
  // Principal P = hours × rate × skill factor × location factor.
  function principal(hours, rate, c, loc) { return hours * rate * c * loc; }
  // WVU (pricing) = P ÷ (skill-level-1 rate × location factor); 0 without a level-1 rate.
  function workValueUnits(P, rate1, loc) { return rate1 > 0 ? P / (rate1 * loc) : 0; }
  // Cost stack. Percentages as numbers (10 means 10%). fxBuffer = cost × FX share × (fee + volatility).
  function priceStack(P, sup, { soc = 0, oh = 0, ct = 0, fxs = 0, fee = 0, vol = 0, mg = 0 } = {}) {
    const pc = (v) => (+v || 0) / 100;
    const socC = P * pc(soc), supC = P * sup, ohC = P * pc(oh), cost = P + socC + supC + ohC;
    const fxb = cost * pc(fxs) * (pc(fee) + pc(vol)), ctg = cost * pc(ct), budget = cost + ctg + fxb, margin = budget * pc(mg);
    return { soc: socC, supC, oh: ohC, cost, fxb, ctg, budget, mg: margin, price: budget + margin };
  }

  // Co-series operators (SDD "Worksurface co-series operators", 30/12/2026, step 1 of its build order).
  // Each compares one measured value with one allowed value in the same unit, turns the ratio into an angle
  // (from 0° up to 90°; 45° means measured = allowed) and returns a plain statement. Screens show the statement,
  // its reason and next step, never the angle or a score. The caller checks the coσ sample size (at least 50 from a
  // stable process) and the lifting exclusions before calling. Limits are planning choices, not the co-series constants.
  const OPERATORS = Object.freeze({
    co_pi_cycle:       Object.freeze({ symbol: 'coπ', limit: 45, side: 'max', ok: 'On standard', not: 'Slower than standard' }),
    co_lambda_flow:    Object.freeze({ symbol: 'coλ', limit: 45, side: 'min', ok: 'Flowing',     not: 'Flow too slow' }),
    co_sigma_spread:   Object.freeze({ symbol: 'coσ', limit: 45, side: 'max', ok: 'Steady',      not: 'Too uneven' }),
    co_tau_wait:       Object.freeze({ symbol: 'coτ', limit: 45, side: 'max', ok: 'On time',     not: 'Waiting too long' }),
    co_rho_load:       Object.freeze({ symbol: 'coρ', limit: 40, side: 'max', ok: 'Healthy',     not: 'Not worth it' }),
    co_upsilon_return: Object.freeze({ symbol: 'coϒ', limit: 45, side: 'min', ok: 'Paying back', not: 'Not paying back' }),
    lifting_check:     Object.freeze({ symbol: 'Lifting', limit: 45, side: 'max', ok: 'Within limit', not: 'Unsafe' }),
  });
  // Reason line and next step shown under each statement that needs action (SDD, screen behaviour).
  const OPERATOR_TEXT = Object.freeze({
    'Slower than standard': Object.freeze(['Tasks are taking longer than the agreed time', 'Check the method, tools and training']),
    'Flow too slow': Object.freeze(['Fewer handoffs than planned are being accepted', 'Find the team where work is stopping']),
    'Too uneven': Object.freeze(['Task times vary more than the agreed range', 'Compare the fastest and slowest cases']),
    'Waiting too long': Object.freeze(['The oldest task has passed its allowed time', 'Assign it or escalate it today']),
    'Not worth it': Object.freeze(['Too much work for the capacity planned', 'Add people, extend the time or reduce the work']),
    'Not paying back': Object.freeze(['Output is worth less than it costs', 'Review price, cost or scope']),
    'Unsafe': Object.freeze(['The load is above the recommended limit', 'Stop, then use equipment or split the load']),
    'Not enough data': Object.freeze(['A value is missing or invalid', 'Show which value to enter']),
  });
  function operatorStatement(key, measured, allowed) {
    const op = Object.prototype.hasOwnProperty.call(OPERATORS, key) ? OPERATORS[key] : null;
    if (!op) throw new Error('Unknown operator: ' + key);
    const valid = Number.isFinite(measured) && Number.isFinite(allowed) && measured >= 0 && allowed > 0;
    if (!valid) return { key, statement: 'Not enough data', theta: null };
    const theta = Math.atan(measured / allowed) * 180 / Math.PI;
    const pass = op.side === 'max' ? theta <= op.limit + 1e-9 : theta >= op.limit - 1e-9;
    return { key, statement: pass ? op.ok : op.not, theta };
  }
  // ILO work study standard time H (minutes) = observed × rating ÷ 100 × (1 + allowance ÷ 100).
  // H must come from an earlier time study than the actual times it is compared with (coπ rule).
  function standardMinutes(observed, rating, allowance) {
    requireNumber('Observed time', observed, { above: true });
    requireNumber('Rating', rating, { above: true });
    requireNumber('Allowance', allowance);
    return observed * (rating / 100) * (1 + allowance / 100);
  }

  // Lifting check: revised NIOSH lifting equation (metric), with ISO 11228-1:2021 as the international reference.
  // RWL = 23 kg × HM × VM × DM × AM × FM × CM. Out-of-range values give a multiplier of 0, so no load is within limit.
  // The caller checks the exclusions first: one-handed, seated or kneeling, unstable loads, carrying, pushing or
  // pulling, and shifts over 8 hours. Frequencies between table rows use the next higher row (more protective).
  // FM columns: [≤1 h V<75, ≤1 h V≥75, ≤2 h V<75, ≤2 h V≥75, ≤8 h V<75, ≤8 h V≥75]; rows are lifts per minute.
  const FM_TABLE = Object.freeze([
    [0.2, [1.00, 1.00, 0.95, 0.95, 0.85, 0.85]], [0.5, [0.97, 0.97, 0.92, 0.92, 0.81, 0.81]],
    [1, [0.94, 0.94, 0.88, 0.88, 0.75, 0.75]], [2, [0.91, 0.91, 0.84, 0.84, 0.65, 0.65]],
    [3, [0.88, 0.88, 0.79, 0.79, 0.55, 0.55]], [4, [0.84, 0.84, 0.72, 0.72, 0.45, 0.45]],
    [5, [0.80, 0.80, 0.60, 0.60, 0.35, 0.35]], [6, [0.75, 0.75, 0.50, 0.50, 0.27, 0.27]],
    [7, [0.70, 0.70, 0.42, 0.42, 0.22, 0.22]], [8, [0.60, 0.60, 0.35, 0.35, 0.18, 0.18]],
    [9, [0.52, 0.52, 0.30, 0.30, 0.00, 0.15]], [10, [0.45, 0.45, 0.26, 0.26, 0.00, 0.13]],
    [11, [0.41, 0.41, 0.00, 0.23, 0.00, 0.00]], [12, [0.37, 0.37, 0.00, 0.21, 0.00, 0.00]],
    [13, [0.00, 0.34, 0.00, 0.00, 0.00, 0.00]], [14, [0.00, 0.31, 0.00, 0.00, 0.00, 0.00]],
    [15, [0.00, 0.28, 0.00, 0.00, 0.00, 0.00]],
  ].map(r => Object.freeze([r[0], Object.freeze(r[1])])));
  const LIFT_DURATIONS = Object.freeze({ '1': 0, '2': 2, '8': 4 });
  const LIFT_COUPLING = Object.freeze({ good: [1.00, 1.00], fair: [0.95, 1.00], poor: [0.90, 0.90] });
  // h: hands from the point between the ankles (cm); v: hand height at the start (cm); d: vertical travel (cm);
  // a: twist angle (degrees); f: lifts per minute; duration: '1', '2' or '8' hours of lifting; coupling: good, fair or poor.
  function liftingLimit({ h, v, d, a, f, duration, coupling } = {}) {
    const fin = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
    const missing = Object.entries({ h, v, d, a, f }).filter(([, x]) => !fin(x)).map(([k]) => k);
    if (!(duration in LIFT_DURATIONS)) missing.push('duration');
    if (!Object.prototype.hasOwnProperty.call(LIFT_COUPLING, coupling)) missing.push('coupling');
    if (missing.length) return { rwl: null, missing };
    const hm = h <= 25 ? 1 : h > 63 ? 0 : 25 / h;
    const vm = v > 175 ? 0 : 1 - 0.003 * Math.abs(v - 75);
    const dm = d <= 25 ? 1 : d > 175 ? 0 : 0.82 + 4.5 / d;
    const am = a > 135 ? 0 : 1 - 0.0032 * a;
    const row = FM_TABLE.find(r => f <= r[0] + 1e-9);
    const fm = row ? row[1][LIFT_DURATIONS[duration] + (v < 75 ? 0 : 1)] : 0;
    const cm = LIFT_COUPLING[coupling][v < 75 ? 0 : 1];
    const multipliers = { hm, vm, dm, am, fm, cm };
    return { rwl: 23 * hm * vm * dm * am * fm * cm, multipliers, missing: [] };
  }
  function liftingCheck(load, task) {
    const L = liftingLimit(task), miss = [...L.missing];
    if (!(typeof load === 'number' && Number.isFinite(load) && load >= 0)) miss.unshift('load');
    if (miss.length) return { key: 'lifting_check', statement: 'Not enough data', theta: null, rwl: L.rwl, missing: miss };
    if (L.rwl === 0) return { key: 'lifting_check', statement: load > 0 ? 'Unsafe' : 'Within limit', theta: null, rwl: 0,
      multipliers: L.multipliers, missing: [] };
    return { ...operatorStatement('lifting_check', load, L.rwl), rwl: L.rwl, multipliers: L.multipliers, missing: [] };
  }

  // coτ: the open task that has waited longest against its own allowed time (SDD: use the oldest, not an average).
  // tasks: [{ id, name, open, since (ms) or ageHours, allowedHours }]. Returns the worst one with its operator statement.
  function oldestWait(tasks, now) {
    let worst = null;
    for (const t of tasks || []) {
      // ageHours, when given, is the wait already counted by the clock (for example in working hours only).
      if (!t || !t.open || !(t.allowedHours > 0) || !(Number.isFinite(t.ageHours) || Number.isFinite(t.since))) continue;
      const age = Number.isFinite(t.ageHours) ? Math.max(0, t.ageHours) : Math.max(0, (now - t.since) / 3600000), ratio = age / t.allowedHours;
      if (!worst || ratio > worst.ratio) worst = { id: t.id, name: t.name, ageHours: age, allowedHours: t.allowedHours, ratio };
    }
    if (!worst) return { key: 'co_tau_wait', statement: 'Not enough data', theta: null, task: null };
    return { ...operatorStatement('co_tau_wait', worst.ageHours, worst.allowedHours), task: worst };
  }
  // coλ: accepted hand-offs per day, counted only on days closed with a coverage marker (fully recorded days).
  // events: one task's Dynamics events from one source. A hand-off back to an earlier stage is a return, not accepted.
  function handoffFlow(events) {
    const days = new Map();
    for (const e of events || []) {
      if (!e || typeof e.day !== 'string') continue;
      if (!days.has(e.day)) days.set(e.day, { covered: false, accepted: 0, returned: 0 });
      const d = days.get(e.day);
      if (e.kind === 'coverage') d.covered = true;
      else if (e.kind === 'handoff') { if (e.to > e.from) d.accepted++; else d.returned++; }
    }
    const covered = [...days.values()].filter(d => d.covered);
    const accepted = covered.reduce((a, d) => a + d.accepted, 0), returned = covered.reduce((a, d) => a + d.returned, 0);
    return { coveredDays: covered.length, uncoveredDays: days.size - covered.length, accepted, returned,
      perDay: covered.length ? accepted / covered.length : null };
  }

  // Workload lift: the work done, in work value units (WVU) and in body energy (kJ). Two different measures.
  // WVU = hours × (skill-level rate ÷ level-1 rate) × skill factor c × quality grade. 1 WVU = one hour of
  // skill level 1 work accepted in full, so a senior engineer's accepted hour carries more WVU than a beginner's.
  // Energy (ISO 8996 classification by kind of activity, standard person 1.8 m²) = W/m² × 1.8 × seconds.
  // A desk hour uses about the same energy for a senior and a junior, so energy says nothing about quality or value:
  // kJ per WVU is shown per task as an intensity, never as a fixed conversion.
  // Class values: ISO 8996 Annex A, as cited in ISO 7243; to be confirmed against the purchased standard.
  const WORK_ENERGY_CLASSES = Object.freeze({ resting: 65, low: 100, moderate: 165, high: 230, very_high: 290 });
  const STANDARD_BODY_AREA = 1.8;
  function workloadLift({ hours, rate, rate1, c = 1, quality = 1, energyClass = 'low' } = {}) {
    requireNumber('Hours', hours); requireNumber('Skill-level rate', rate, { above: true });
    requireNumber('Level 1 rate', rate1, { above: true }); requireNumber('Skill factor', c, { above: true });
    requireNumber('Quality grade', quality); if (quality > 1) throw new Error('Quality grade must be at most 1');
    const wm2 = WORK_ENERGY_CLASSES[energyClass];
    if (!Object.prototype.hasOwnProperty.call(WORK_ENERGY_CLASSES, energyClass)) throw new Error('Unknown activity class: ' + energyClass);
    const wvu = workValueUnits(principal(hours, rate, c, 1), rate1, 1) * quality;
    const watts = wm2 * STANDARD_BODY_AREA, kJ = watts * hours * 3.6;
    return { wvu, kJ, watts, kJPerWvu: wvu > 0 ? kJ / wvu : null };
  }

  // ---------------- Clock and work calendar (30/12/2026) ----------------
  // One home for every time and date calculation. Kampala time (UTC+3, no daylight saving). Every function takes
  // "now" as an argument, so the pages share one clock and tests can fix the time. Days are 'YYYY-MM-DD' strings.
  const TZ_OFFSET_MS = 3 * 3600000;
  const kampalaDay = (ms) => new Date(ms + TZ_OFFSET_MS).toISOString().slice(0, 10);
  const kampalaMs = (day, minutes = 0) => Date.parse(day + 'T00:00:00Z') - TZ_OFFSET_MS + minutes * 60000;
  const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  const weekday = (day) => new Date(day + 'T00:00:00Z').getUTCDay();   // 0 Sunday … 6 Saturday
  const validDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && kampalaDay(kampalaMs(d)) === d;
  // Easter Sunday (Gregorian, anonymous algorithm), for Good Friday and Easter Monday.
  function easterSunday(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  // Uganda public holidays with fixed dates, plus Good Friday and Easter Monday. Eid al-Fitr and Eid al-Adha follow
  // the moon and are announced each year: add them as extra holidays. Check each year against the government notice.
  const UG_FIXED_HOLIDAYS = Object.freeze([['01-01', 'New Year\'s Day'], ['01-26', 'NRM Liberation Day'],
    ['02-16', 'Archbishop Janani Luwum Day'], ['03-08', 'International Women\'s Day'], ['05-01', 'Labour Day'],
    ['06-03', 'Martyrs\' Day'], ['06-09', 'National Heroes\' Day'], ['10-09', 'Independence Day'],
    ['12-25', 'Christmas Day'], ['12-26', 'Boxing Day']]);
  function ugandaHolidays(year) {
    const out = new Map(UG_FIXED_HOLIDAYS.map(([md, n]) => [`${year}-${md}`, n])), e = easterSunday(year);
    out.set(addDays(e, -2), 'Good Friday'); out.set(addDays(e, 1), 'Easter Monday');
    return out;
  }
  // Work calendar. Times in minutes after midnight. Default: Monday to Friday, 08:00–17:00 with a 13:00–14:00 break,
  // 8 working hours a day (Employment Act 2006: 8 a day, 48 a week). Saturday can be added as a work day.
  const WORK_CALENDAR = Object.freeze({ days: Object.freeze([1, 2, 3, 4, 5]), start: 480, end: 1020, breakAt: 780,
    breakMin: 60, ugandaHolidays: true, extra: Object.freeze([]) });
  function workCalendar(c = {}) {
    const k = { ...WORK_CALENDAR, ...c };
    const ok = Array.isArray(k.days) && k.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
      [k.start, k.end, k.breakAt, k.breakMin].every((x) => Number.isFinite(x) && x >= 0) && k.start < k.end && k.end <= 1440 &&
      (k.breakMin === 0 || (k.breakAt >= k.start && k.breakAt + k.breakMin <= k.end));
    if (!ok) throw new Error('Work calendar needs work days, a start before the end, and a break inside working hours');
    const extra = (Array.isArray(k.extra) ? k.extra : []).filter((x) => x && validDay(x.day));
    const windows = k.breakMin > 0 ? [[k.start, k.breakAt], [k.breakAt + k.breakMin, k.end]] : [[k.start, k.end]];
    return Object.freeze({ ...k, extra, windows: windows.filter(([a, b]) => b > a) });
  }
  function holidayName(day, cal) {
    const c = cal.windows ? cal : workCalendar(cal), x = c.extra.find((h) => h.day === day);
    if (x) return x.name || 'Holiday';
    return c.ugandaHolidays ? ugandaHolidays(+day.slice(0, 4)).get(day) || null : null;
  }
  function isWorkday(day, cal) {
    const c = cal.windows ? cal : workCalendar(cal);
    return c.days.includes(weekday(day)) && !holidayName(day, c);
  }
  const dailyWorkHours = (cal) => (cal.windows ? cal : workCalendar(cal)).windows.reduce((a, [s, e]) => a + (e - s), 0) / 60;
  const MAX_DAYS = 4000;   // about 11 years: a guard, not a limit anyone should meet
  function workingHoursBetween(a, b, cal) {
    const c = cal.windows ? cal : workCalendar(cal);
    if (!(Number.isFinite(a) && Number.isFinite(b)) || b <= a) return 0;
    let ms = 0, day = kampalaDay(a);
    for (let i = 0; i < MAX_DAYS && kampalaMs(day) < b; i++, day = addDays(day, 1)) {
      if (!isWorkday(day, c)) continue;
      for (const [s, e] of c.windows) ms += Math.max(0, Math.min(b, kampalaMs(day, e)) - Math.max(a, kampalaMs(day, s)));
    }
    return ms / 3600000;
  }
  // The moment a piece of work of "hours" working hours, started at t0, is finished.
  function addWorkingHours(t0, hours, cal) {
    const c = cal.windows ? cal : workCalendar(cal);
    requireNumber('Hours', hours);
    let left = hours * 3600000, day = kampalaDay(t0);
    for (let i = 0; i < MAX_DAYS; i++, day = addDays(day, 1)) {
      if (!isWorkday(day, c)) continue;
      for (const [s, e] of c.windows) {
        const from = Math.max(t0, kampalaMs(day, s)), to = kampalaMs(day, e);
        if (to <= from) continue;
        if (left <= to - from) return from + left;
        left -= to - from;
      }
    }
    throw new Error('Finish is more than ' + MAX_DAYS + ' days away');
  }
  // What the work clock says now: working, on a break, before or after hours, a rest day or a holiday.
  function workState(now, cal) {
    const c = cal.windows ? cal : workCalendar(cal), day = kampalaDay(now), hol = holidayName(day, c);
    const minute = (now - kampalaMs(day)) / 60000;
    let state = 'closed', leftToday = 0;
    if (hol) state = 'holiday';
    else if (!c.days.includes(weekday(day))) state = 'rest day';
    else {
      leftToday = workingHoursBetween(now, kampalaMs(day, c.end), c);
      if (c.windows.some(([s, e]) => minute >= s && minute < e)) state = 'working';
      else if (minute < c.start) state = 'before hours';
      else if (minute < c.end) state = 'break';
      else state = 'after hours';
    }
    let nextStart = null;
    if (state !== 'working') { try { nextStart = addWorkingHours(now, 0.0001, c) - 360; } catch { nextStart = null; } }
    return { day, weekday: weekday(day), holiday: hol, state, leftToday, nextStart };
  }
  // Countdown to a due date. The deadline is the end of the working day on the due date.
  function deadlineCountdown(dueDay, now, cal) {
    const c = cal.windows ? cal : workCalendar(cal);
    if (!validDay(dueDay)) return { valid: false };
    const today = kampalaDay(now), deadline = kampalaMs(dueDay, c.end), overdue = now > deadline;
    let workdays = 0;
    for (let d = today, i = 0; i < MAX_DAYS && d <= dueDay; d = addDays(d, 1), i++)
      if (isWorkday(d, c) && (d !== today || workingHoursBetween(now, kampalaMs(d, c.end), c) > 0)) workdays++;
    return { valid: true, deadline, overdue, calendarDays: dayDiff(today, dueDay), workdays: overdue ? 0 : workdays,
      workingHours: overdue ? -workingHoursBetween(deadline, now, c) : workingHoursBetween(now, deadline, c) };
  }
  // Time since a start date: calendar days, work days and working hours.
  function elapsedSince(startDay, now, cal) {
    const c = cal.windows ? cal : workCalendar(cal);
    if (!validDay(startDay)) return { valid: false };
    const today = kampalaDay(now), t0 = kampalaMs(startDay);
    if (now < t0) return { valid: true, started: false, calendarDays: dayDiff(today, startDay), workdays: 0, workingHours: 0 };
    let workdays = 0;
    for (let d = startDay, i = 0; i < MAX_DAYS && d < today; d = addDays(d, 1), i++) if (isWorkday(d, c)) workdays++;
    return { valid: true, started: true, calendarDays: dayDiff(startDay, today), workdays, workingHours: workingHoursBetween(t0, now, c) };
  }
  // Estimated finish of the work left: standard hours shared by the people on it, on the work calendar,
  // from now (or from the start date if it is later). slackHours > 0: working hours to spare before the deadline.
  function finishEstimate({ now, startDay, dueDay, remainingHours, people = 1, cal }) {
    const c = cal && cal.windows ? cal : workCalendar(cal || {});
    if (!(Number.isFinite(remainingHours) && remainingHours >= 0) || !(people > 0)) return { valid: false };
    const t0 = validDay(startDay) ? Math.max(now, kampalaMs(startDay, c.start)) : now;
    const finish = addWorkingHours(t0, remainingHours / people, c);
    if (!validDay(dueDay)) return { valid: true, finish, finishDay: kampalaDay(finish), slackHours: null };
    const deadline = kampalaMs(dueDay, c.end);
    const slackHours = finish <= deadline ? workingHoursBetween(finish, deadline, c) : -workingHoursBetween(deadline, finish, c);
    return { valid: true, finish, finishDay: kampalaDay(finish), deadline, slackHours, onTime: finish <= deadline };
  }

  // ---------------- Scheduling, period summaries, status checks, delivery review (30/12/2026) ----------------
  // Auto-schedule: each owner works one item at a time, earliest due date first, on the work calendar.
  // items: [{ id, owner, hours (standard hours left), people (working on it together), startDay, dueDay }].
  // A block is wall-clock time on the calendar; workHours = block hours × people.
  const MAX_BLOCKS = 5000;
  function scheduleWork(items, { now, cal } = {}) {
    const c = cal && cal.windows ? cal : workCalendar(cal || {});
    requireNumber('Now', now);
    const list = (Array.isArray(items) ? items : []).filter((x) => x && Number.isFinite(x.hours) && x.hours > 0)
      .map((x, i) => ({ ...x, i, people: x.people > 0 ? x.people : 1, owner: String(x.owner || 'No owner') }))
      .sort((a, b) => String(a.dueDay || '9999').localeCompare(String(b.dueDay || '9999')) || a.i - b.i);
    const cursor = new Map(), blocks = [], out = [];
    for (const it of list) {
      let t = Math.max(cursor.get(it.owner) ?? now, validDay(it.startDay) ? kampalaMs(it.startDay, c.start) : now);
      let left = (it.hours / it.people) * 3600000, first = null, day = kampalaDay(t);
      for (let n = 0; n < MAX_DAYS && left > 1; n++, day = addDays(day, 1)) {
        if (!isWorkday(day, c)) continue;
        for (const [ws, we] of c.windows) {
          const from = Math.max(t, kampalaMs(day, ws)), to = kampalaMs(day, we);
          if (to <= from || left <= 1) continue;
          const end = Math.min(to, from + left);
          if (blocks.length < MAX_BLOCKS) blocks.push({ id: it.id, owner: it.owner, day, start: from, end,
            hours: (end - from) / 3600000, workHours: ((end - from) / 3600000) * it.people });
          if (first == null) first = from;
          left -= end - from; t = end;
        }
      }
      if (left > 1) throw new Error('Schedule is more than ' + MAX_DAYS + ' days long');
      cursor.set(it.owner, t);
      const deadline = validDay(it.dueDay) ? kampalaMs(it.dueDay, c.end) : null;
      out.push({ id: it.id, owner: it.owner, start: first, finish: t, finishDay: kampalaDay(t), late: deadline != null && t > deadline,
        slackHours: deadline == null ? null : t <= deadline ? workingHoursBetween(t, deadline, c) : -workingHoursBetween(deadline, t, c) });
    }
    const owners = {};
    for (const o of out) { const w = owners[o.owner] = owners[o.owner] || { items: 0, late: 0, finish: null }; w.items++; if (o.late) w.late++; w.finish = Math.max(w.finish ?? 0, o.finish); }
    return { blocks, items: out, owners };
  }
  // Day, work week (Monday to Sunday) or month around a day. 'to' is the last day, inclusive.
  function periodRange(day, kind) {
    if (!validDay(day)) throw new Error('Period needs a date');
    if (kind === 'day') return { from: day, to: day };
    if (kind === 'week') { const from = addDays(day, -((weekday(day) + 6) % 7)); return { from, to: addDays(from, 6) }; }
    if (kind === 'month') { const from = day.slice(0, 8) + '01', next = addDays(from, 32).slice(0, 8) + '01'; return { from, to: addDays(next, -1) }; }
    throw new Error('Period is day, week or month');
  }
  // Totals for a period, by group (owner role, team, project or task).
  // tasks: [{ id, group, dueDay, done (true when finished), finishedAt (ms), sess: [{ d, min }], log: [{ d, v }] }]
  // blocks: from scheduleWork. Counts work, never rates a person.
  function periodStatus({ from, to, now, cal, tasks = [], blocks = [] }) {
    const c = cal && cal.windows ? cal : workCalendar(cal || {});
    if (!validDay(from) || !validDay(to) || to < from) throw new Error('Period needs a start and end date');
    const a = kampalaMs(from), b = kampalaMs(addDays(to, 1)), today = kampalaDay(now);
    const inP = (d) => typeof d === 'string' && d >= from && d <= to;
    const G = new Map(), g = (k) => { if (!G.has(k)) G.set(k, { group: k, tasks: 0, scheduledHours: 0, timedHours: 0, reported: 0,
      dueInPeriod: 0, deliveredOnTime: 0, deliveredLate: 0, deliveredUnknown: 0, overdueOpen: 0, dueAhead: 0 }); return G.get(k); };
    const grp = new Map(tasks.map((t) => [String(t.id), String(t.group || 'No group')])), byTask = {};
    for (const t of tasks) {
      const r = g(String(t.group || 'No group')), me = byTask[t.id] = { reported: 0, timedHours: 0 }; r.tasks++;
      for (const x of Array.isArray(t.sess) ? t.sess : []) if (inP(x && x.d)) me.timedHours += (+x.min || 0) / 60;
      const L = (Array.isArray(t.log) ? t.log : []).filter((p) => p && typeof p.d === 'string').slice().sort((p, q) => p.d.localeCompare(q.d));
      for (let i = 0; i < L.length; i++) if (inP(L[i].d)) me.reported += Math.max(0, (+L[i].v || 0) - (i ? +L[i - 1].v || 0 : 0));
      r.timedHours += me.timedHours; r.reported += me.reported;
      if (inP(t.dueDay)) {
        r.dueInPeriod++;
        const deadline = kampalaMs(t.dueDay, c.end);
        if (t.done) { if (!Number.isFinite(t.finishedAt)) r.deliveredUnknown++; else if (t.finishedAt > deadline) r.deliveredLate++; else r.deliveredOnTime++; }
        else if (now > deadline) r.overdueOpen++; else r.dueAhead++;
      }
    }
    for (const k of blocks) {
      if (!k || k.end <= a || k.start >= b) continue;
      const part = (Math.min(k.end, b) - Math.max(k.start, a)) / (k.end - k.start);
      g(grp.get(String(k.id)) || String(k.owner || 'No group')).scheduledHours += (k.workHours ?? k.hours) * part;
    }
    const groups = [...G.values()], total = groups.reduce((s, r) => { for (const k in r) if (typeof r[k] === 'number') s[k] = (s[k] || 0) + r[k]; return s; }, { group: 'All' });
    return { from, to, workingHoursEach: workingHoursBetween(a, b, c), workingHoursLeftEach: now >= b ? 0 : workingHoursBetween(Math.max(now, a), b, c),
      past: today > to, current: today >= from && today <= to, groups, total, byTask };
  }
  // Does a task's recorded status agree with its numbers and dates? Each check gives a plain finding and a next step.
  const STATUS_CHECKS = Object.freeze({
    done_short: ['Marked done before all the work was counted', 'Count the rest or correct the target'],
    count_complete: ['All the work is counted but the task is not marked done', 'Check it and mark it done'],
    late_start: ['The start date has passed and the task has not started', 'Start it, or move the start date'],
    no_report: ['No progress report for longer than the agreed interval', 'Ask for a progress report'],
    blocked_no_reason: ['Blocked with no missing item named', 'Name what is missing'],
    overdue: ['Past its deadline and not done', 'Agree a new date or add help'],
  });
  function verifyStatus({ status, done = 0, target = 0, startDay, dueDay, lastReport, missing = [], now, cal, reportEveryHours = 16 }) {
    const c = cal && cal.windows ? cal : workCalendar(cal || {}), out = [], add = (key, detail) => out.push({ key, finding: STATUS_CHECKS[key][0], next: STATUS_CHECKS[key][1], detail: detail || '' });
    const isDone = status === 'Done', counted = target > 0 && done >= target;
    if (isDone && target > 0 && done < target) add('done_short', `${done} of ${target} counted`);
    if (!isDone && counted) add('count_complete', `${done} of ${target} counted`);
    if (status === 'Not started' && validDay(startDay) && workingHoursBetween(kampalaMs(startDay, c.start), now, c) > 0) add('late_start');
    if (status === 'In progress' && Number.isFinite(lastReport) && reportEveryHours > 0) {
      const h = workingHoursBetween(lastReport, now, c); if (h > reportEveryHours) add('no_report', `${Math.round(h * 10) / 10} working hours since the last report`);
    }
    if (status === 'Blocked' && !(Array.isArray(missing) && missing.length)) add('blocked_no_reason');
    if (!isDone && validDay(dueDay) && now > kampalaMs(dueDay, c.end)) add('overdue');
    return { ok: out.length === 0, checks: out };
  }
  // After the deadline: delivered on time, or how late in working hours.
  function deliveryReview({ dueDay, finishedAt, cal }) {
    const c = cal && cal.windows ? cal : workCalendar(cal || {});
    if (!validDay(dueDay) || !Number.isFinite(finishedAt)) return { known: false };
    const deadline = kampalaMs(dueDay, c.end), late = finishedAt > deadline;
    return { known: true, onTime: !late, lateHours: late ? workingHoursBetween(deadline, finishedAt, c) : 0,
      earlyHours: late ? 0 : workingHoursBetween(finishedAt, deadline, c) };
  }

  // Live cost calculators for the Economy view. Rates come from economy/rates.json (each with a source); quantities and
  // prices are the user's. Blank or negative entries count as zero and are listed in `problems`. Statements come from coϒ.
  const amount = v => { const x = Number(v); return v !== '' && v != null && Number.isFinite(x) && x > 0 ? x : 0; };
  const negatives = (o, keys) => keys.filter(k => o[k] !== '' && o[k] != null && !(Number(o[k]) >= 0));
  // Construction or engineering job: bill of quantities, crew, plant fuel and power, then overhead, contingency,
  // price rise to the middle of the job, the cost of carrying the money until paid, and the margin.
  function constructionEstimate(input, rates) {
    const p = input || {}, r = rates || {}, L = Array.isArray(p.lines) ? p.lines : [];
    const problems = negatives(p, ['workers', 'dayPay', 'days', 'dieselPerDay', 'kwh', 'other', 'overheadPct', 'contingencyPct', 'escalationPct', 'months', 'marginPct', 'paymentMonths', 'contractPrice']);
    L.forEach((l, i) => { if (negatives(l, ['qty', 'price']).length) problems.push(l.name || 'line ' + (i + 1)); });
    const vatUp = p.vatRegistered ? 1 : 1 + amount(r.vatPct) / 100, days = amount(p.days);
    const materials = L.reduce((t, l) => t + amount(l.qty) * amount(l.price) * (l.cur === 'USD' ? amount(r.usd) : 1), 0);
    const labour = amount(p.workers) * amount(p.dayPay) * days, nssf = labour * amount(r.nssfPct) / 100;
    const plant = amount(p.dieselPerDay) * days * amount(r.diesel), power = amount(p.kwh) * amount(r.power) * vatUp, other = amount(p.other);
    const direct = materials + labour + nssf + plant + power + other, overhead = direct * amount(p.overheadPct) / 100;
    const contingency = (direct + overhead) * amount(p.contingencyPct) / 100;
    const escalation = materials * (Math.pow(1 + amount(p.escalationPct) / 100, amount(p.months) / 24) - 1);
    const finance = (direct + overhead) * amount(r.loanPct) / 100 * amount(p.paymentMonths) / 12;
    const cost = direct + overhead + contingency + escalation + finance, price = cost * (1 + amount(p.marginPct) / 100);
    const vat = p.vatRegistered ? price * amount(r.vatPct) / 100 : 0, contract = amount(p.contractPrice);
    return { problems, materials, labour, nssf, plant, power, other, direct, overhead, contingency, escalation, finance, cost, price, vat,
      priceWithVat: price + vat, perDay: days > 0 ? cost / days : null, days,
      statement: cost > 0 ? operatorStatement('co_upsilon_return', price, cost).statement : 'Not enough data',
      contract: contract > 0 ? { price: contract, gain: contract - cost, statement: operatorStatement('co_upsilon_return', contract, cost).statement } : null };
  }
  // Planned spend by now: the job's cost spread evenly over its working days.
  function plannedSpend(cost, days, daysGone) {
    if (!(cost > 0) || !(days > 0) || !Number.isFinite(daysGone)) return null;
    return cost * Math.min(1, Math.max(0, daysGone) / days);
  }
  // Hotel or lodge: cost of one occupied room-night and of one guest, the break-even rate and occupancy, and the
  // effect of a food price rise. Staff, power, water, generator fuel, rent and other costs are monthly.
  function guestNightCost(input, rates) {
    const p = input || {}, r = rates || {};
    const problems = negatives(p, ['rooms', 'occupancyPct', 'guestsPerRoom', 'nights', 'staff', 'pay', 'kwh', 'diesel', 'water', 'foodPerGuest', 'extras', 'rent', 'other', 'rate', 'foodRisePct']);
    const occ = Math.min(100, amount(p.occupancyPct)), capacity = amount(p.rooms) * amount(p.nights), roomNights = capacity * occ / 100;
    const guests = amount(p.guestsPerRoom) || 1, rate = amount(p.rate), vatPct = amount(r.vatPct);
    const vatRegistered = rate * roomNights * 12 > amount(r.vatFrom), vatUp = vatRegistered ? 1 : 1 + vatPct / 100;
    const netRate = vatRegistered ? rate / (1 + vatPct / 100) : rate;
    const pay = amount(p.staff) * amount(p.pay), lines = {
      staff: pay * (1 + amount(r.nssfPct) / 100), power: amount(p.kwh) * amount(r.power) * vatUp, water: amount(p.water) * amount(r.water) * vatUp,
      generator: amount(p.diesel) * amount(r.diesel), rent: amount(p.rent), other: amount(p.other) };
    const fixed = Object.values(lines).reduce((a, b) => a + b, 0), food = amount(p.foodPerGuest) * guests, variable = food + amount(p.extras);
    const perRoomNight = roomNights > 0 ? fixed / roomNights + variable : null;
    const foodUp = perRoomNight === null ? null : perRoomNight + food * amount(p.foodRisePct) / 100;
    const say = c => c !== null && c > 0 && rate > 0 ? operatorStatement('co_upsilon_return', netRate, c).statement : 'Not enough data';
    return { problems, roomNights, guestNights: roomNights * guests, fixed, lines, food, variable, perRoomNight, vatRegistered, netRate,
      perGuest: perRoomNight === null ? null : perRoomNight / guests,
      breakEvenRate: perRoomNight === null ? null : perRoomNight * (vatRegistered ? 1 + vatPct / 100 : 1),
      breakEvenOccupancy: capacity > 0 && netRate > variable ? fixed / (netRate - variable) / capacity * 100 : null,
      gainMonth: perRoomNight === null ? null : (netRate - perRoomNight) * roomNights,
      statement: say(perRoomNight), foodUp, foodUpStatement: say(foodUp) };
  }

  // Tender matching: how well a published tender fits the organization's sector (ISIC section), declared specialisms
  // and wanted categories, and whether there is still time to prepare a bid on the work calendar. The deadline is a
  // Kampala date with an optional "HH:MM"; without a time, the end of the working day is used.
  function tenderMatch(tender, profile, now, cal) {
    const t = tender || {}, p = profile || {}, c = cal && cal.windows ? cal : workCalendar(cal || {});
    const skills = (Array.isArray(t.skills) ? t.skills : []).filter((s) => (p.skills || []).includes(s));
    const sector = Array.isArray(t.isic) && !!p.isic && t.isic.includes(p.isic);
    const wanted = !(p.categories && p.categories.length) || p.categories.includes(t.category);
    const fits = (skills.length > 0 || sector) && wanted;
    const score = skills.length * 2 + (sector ? 1 : 0) + (wanted ? 1 : 0);
    if (!validDay(t.deadline)) return { fits, score, skills, sector, wanted, known: false, status: 'Check the deadline' };
    const hm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t.time || ''), closes = kampalaMs(t.deadline, hm ? +hm[1] * 60 + +hm[2] : c.end);
    if (!(now < closes)) return { fits, score, skills, sector, wanted, known: true, closes, open: false, status: 'Closed' };
    const hoursLeft = workingHoursBetween(now, closes, c), daysLeft = hoursLeft / dailyWorkHours(c), prep = Number(p.prepDays) > 0 ? Number(p.prepDays) : 0;
    return { fits, score, skills, sector, wanted, known: true, closes, open: true, hoursLeft, daysLeft,
      calendarDays: dayDiff(kampalaDay(now), t.deadline), status: daysLeft < prep ? 'Too little time to prepare' : 'Open' };
  }

  // Hours left on a task: its estimate less the hours already spent. Unknown stays unknown (null), never zero.
  function hoursLeft(estimate, spent = 0) {
    if (!(typeof estimate === 'number' && Number.isFinite(estimate) && estimate >= 0)) return null;
    const s = typeof spent === 'number' && Number.isFinite(spent) && spent > 0 ? spent : 0;
    return Math.max(0, estimate - s);
  }

  const DAY_MS = 86400000;
  // Monday (Kampala) of the week that contains ms.
  const weekOf = (ms) => { const d = kampalaDay(ms), w = new Date(d + 'T00:00:00Z').getUTCDay(); return new Date(Date.parse(d + 'T00:00:00Z') - ((w + 6) % 7) * DAY_MS).toISOString().slice(0, 10); };

  // One weekly record for one scope (Operations state SDD section 4). tasks: [{ status, hours, missing, arrived, sample }]
  // where hours is hours left (null when unknown), missing is a count of missing items and arrived a Kampala day or ''.
  // Each open task counts once: held (Blocked or something missing), else active (In progress), else queued (Not started).
  // Capacity is working hours in the week on the work calendar × people. queueAllowed starts equal to capacity.
  function axisWeek(tasks, { week, people, cal, queueAllowed } = {}) {
    if (!validDay(week) || new Date(week + 'T00:00:00Z').getUTCDay() !== 1) throw new Error('week must be a Monday, YYYY-MM-DD');
    const c = cal && cal.windows ? cal : workCalendar(cal || {}), from = kampalaMs(week), to = from + 7 * DAY_MS;
    const real = (tasks || []).filter((t) => t && !t.sample), unknown = [];
    const r = { week, arrived: 0, queued: 0, active: 0, held: 0, tasks: real.length };
    for (const t of real) {
      const h = typeof t.hours === 'number' && Number.isFinite(t.hours) && t.hours >= 0 ? t.hours : null;
      const inWeek = validDay(t.arrived) && t.arrived >= week && kampalaMs(t.arrived) < to;
      if (h === null) { if (t.status !== 'Done' || inWeek) unknown.push(t.name || t.id || '?'); continue; }
      if (inWeek) r.arrived += typeof t.estimate === 'number' && Number.isFinite(t.estimate) ? t.estimate : h;
      if (t.status === 'Done') continue;
      if (t.status === 'Blocked' || (t.missing || 0) > 0) r.held += h; else if (t.status === 'In progress') r.active += h; else r.queued += h;
    }
    const n = Number(people), capacity = n > 0 ? workingHoursBetween(from, to, c) * n : 0;
    return { ...r, capacity, queueAllowed: Number(queueAllowed) > 0 ? Number(queueAllowed) : capacity,
      complete: unknown.length === 0 && capacity > 0, unknown, reason: !(capacity > 0) ? 'No capacity: add the headcount' : unknown.length ? unknown.length + ' task' + (unknown.length > 1 ? 's have' : ' has') + ' no hours' : '' };
  }

  return Object.freeze({ VERSION, hoursLeft, weekOf, axisWeek, constructionEstimate, plannedSpend, guestNightCost, tenderMatch, requireNumber, scoreJob, calculatePay, equityShares, taskProgress, handoff, planSummary,
    skillFactor, learningExponent, learningHours, principal, workValueUnits, priceStack,
    OPERATORS, OPERATOR_TEXT, operatorStatement, standardMinutes, FM_TABLE, liftingLimit, liftingCheck,
    oldestWait, handoffFlow, WORK_ENERGY_CLASSES, STANDARD_BODY_AREA, workloadLift,
    kampalaDay, kampalaMs, addDays, dayDiff, weekday, easterSunday, UG_FIXED_HOLIDAYS, ugandaHolidays, WORK_CALENDAR, workCalendar,
    holidayName, isWorkday, dailyWorkHours, workingHoursBetween, addWorkingHours, workState, deadlineCountdown, elapsedSince, finishEstimate,
    scheduleWork, periodRange, periodStatus, STATUS_CHECKS, verifyStatus, deliveryReview });
});
