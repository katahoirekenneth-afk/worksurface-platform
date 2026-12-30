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

  return Object.freeze({ VERSION, requireNumber, scoreJob, calculatePay, equityShares, taskProgress, handoff, planSummary,
    skillFactor, learningExponent, learningHours, principal, workValueUnits, priceStack,
    OPERATORS, OPERATOR_TEXT, operatorStatement, standardMinutes });
});
