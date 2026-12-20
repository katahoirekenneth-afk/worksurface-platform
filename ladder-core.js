// Step ladder generator, JavaScript port of step_ladder.py (double precision).
// The CSV made by step_ladder.py (mpmath, 60 digits) stays the reference;
// this port lets the page recompute the ladder live when sigma2 or the target change.
(function (root) {
  const FIRST = 5, LAST = 105;
  const STAGES = ["Mission/Conception", "Cash flow", "Communication", "Systems", "Legal", "Product", "Outcome/Perception"];
  const CORNER = { "sin/cos": "Subject", "sec/tan": "Tools", "csc/cot": "Object" };
  const cycle = n => Math.floor((n - 1) / 15) + 1;
  const block = n => { const r = (n - 1) % 15; return r < 4 ? "sin/cos" : r < 10 ? "sec/tan" : "csc/cot"; };
  const omega = n => n === LAST ? 0 : (8 - cycle(n)) / 7;
  const theta = n => Math.PI * (n - FIRST) / (LAST - FIRST);

  // zeta(n) - 1 = sum_{k>=2} k^-n, summed to N-1 directly plus an Euler-Maclaurin tail.
  // No cancellation, so every n keeps full double precision (n >= 2).
  function zetaM1(n) {
    const N = 40;
    let s = 0;
    for (let k = N - 1; k >= 2; k--) s += Math.pow(k, -n);
    const tail = Math.pow(N, 1 - n) / (n - 1) + Math.pow(N, -n) / 2 + n * Math.pow(N, -n - 1) / 12
      - n * (n + 1) * (n + 2) * Math.pow(N, -n - 3) / 720;
    return s + tail;
  }

  function circPair(b, th) {
    const s = Math.sin(th), c = Math.cos(th), tol = 1e-12;
    if (b === "sin/cos") return [s, c];
    if (b === "sec/tan") return Math.abs(c) < tol ? [null, null] : [1 / c, s / c];
    return Math.abs(s) < tol ? [null, null] : [1 / s, c / s];
  }
  function hypPair(b, x) {
    if (b === "sin/cos") return [Math.sinh(x), Math.cosh(x)];
    if (b === "sec/tan") return [1 / Math.cosh(x), Math.tanh(x)];
    return [1 / Math.sinh(x), 1 / Math.tanh(x)];
  }

  function build(opt) {
    const sigma2 = opt && opt.sigma2 != null ? opt.sigma2 : 0.0025;
    const target = opt && opt.target != null ? opt.target : 0.5279;
    if (!Number.isFinite(sigma2) || sigma2 < 0 || !Number.isFinite(target) || target <= 0) throw new RangeError('Ladder requires finite sigma² >= 0 and a positive finite target');
    const sigma = Math.sqrt(sigma2);
    const zm1 = {}, dev = {};
    let sz = 0, sd = 0;
    for (let n = FIRST; n <= LAST; n++) {
      zm1[n] = zetaM1(n); sz += zm1[n];
      dev[n] = sigma2 * omega(n) * Math.cos(theta(n)); sd += dev[n];
    }
    const k = (Math.asinh(1 / target) - sd) / sz;
    const xi = {}, inc = {};
    let x = 0;
    for (let n = FIRST; n <= LAST; n++) { inc[n] = k * zm1[n] + dev[n]; x += inc[n]; xi[n] = x; }
    if (!Number.isFinite(k) || Object.values(xi).some(v => !Number.isFinite(v) || v <= 1e-12 || v > 300)) throw new RangeError('Ladder crosses a hyperbolic pole or exceeds the supported positive real domain');
    const beta = {};
    let b = 0;
    for (let n = FIRST; n <= LAST; n++) { b += Math.abs(inc[n]); beta[n] = b; }
    const rows = [];
    for (let n = FIRST; n <= LAST; n++) {
      const bl = block(n), th = theta(n), xv = xi[n];
      const lap = n === FIRST ? xv - xi[n + 1] : n === LAST ? xv - xi[n - 1] : 2 * xv - xi[n - 1] - xi[n + 1];
      const [c1, c2] = circPair(bl, th), [h1, h2] = hypPair(bl, xv);
      rows.push({
        step: n, cycle: cycle(n), stage: STAGES[cycle(n) - 1], block: bl, corner: CORNER[bl],
        omega: omega(n), theta: th, st_real: th, st_imag: sigma * omega(n), dev: dev[n], inc: inc[n],
        zeta_m1: zm1[n], log2_zeta_m1: Math.log2(zm1[n]), xi: xv, csch: 1 / Math.sinh(xv),
        bijunct_partner: -Math.log(Math.tanh(xv / 2)), laplacian_DminusA: lap,
        alpha: xv, beta: beta[n], beta_frac: beta[n] / beta[LAST], efficiency: xv / beta[n],
        perception_gap: 1 / Math.sinh(xv) - target, f1_circ: c1, f2_circ: c2, f1_hyp: h1, f2_hyp: h2,
        flag: c1 === null ? "circular pole at theta=" + (bl === "sec/tan" ? "pi/2" : "pi") : ""
      });
    }
    return { k, rows, sigma2, target };
  }

  root.StepLadder = { build, zetaM1, cycle, block, omega, theta, STAGES, CORNER, FIRST, LAST };
})(typeof window !== "undefined" ? window : globalThis);
