// Pure engineering integrity checks; available in the browser and Node.
// This does not grant authority to write a shared ledger. That requires a
// trusted transactional backend with authorization and independent validation.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorksurfaceIntegrity = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const finite = x => typeof x === 'number' && Number.isFinite(x);
  const numeric = x => (typeof x === 'number' || (typeof x === 'string' && x.trim() !== '')) ? Number(x) : NaN;
  // Canonical JSON compatible with the existing registry's sorted-key format.
  function canonical(x) {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (x && typeof x === 'object') return '{' + Object.keys(x).filter(k => x[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
    if (typeof x === 'number' && !finite(x)) throw new RangeError('Non-finite record value');
    return JSON.stringify(x);
  }
  function countsComplete(t) {
    const target = numeric(t?.target), done = numeric(t?.done);
    return finite(target) && target > 0 && finite(done) && done >= target;
  }
  function closureReady(t) {
    return !!t && t.stage === 6 && t.status === 'Done' && countsComplete(t) &&
      Array.isArray(t.missing) && t.missing.length === 0;
  }
  function stepOf(t) {
    const stage = Number.isInteger(t?.stage) && t.stage >= 0 && t.stage <= 6 ? t.stage : 0;
    const low = Math.max(5, stage * 15 + 1), high = (stage + 1) * 15;
    const target = numeric(t?.target), done = numeric(t?.done);
    const progress = finite(target) && target > 0 && finite(done) ? Math.max(0, Math.min(1, done / target)) : 0;
    const completed = t?.status === 'Done' && countsComplete(t) && Array.isArray(t.missing) && !t.missing.length;
    return completed ? high : Math.min(high - 1, low + Math.floor(progress * (high - low)));
  }
  function editorAuthorized({ state, hasDatabase, hasUser, userId, editor, writable }) {
    return state === 'live' && hasDatabase === true && hasUser === true &&
      typeof userId === 'string' && userId.trim().length > 0 && editor === true && writable === true;
  }
  // Version 2 binds all user-visible evidence and its identity, not just amount.
  // Legacy signatures intentionally do not pass; ask an editor to re-verify.
  function evidenceSignature(b) {
    return canonical({ version: 2, id: b.id, ts: b.ts, cls: b.cls, taskId: b.taskId,
      what: b.what || '', value: numeric(b.value), qty: numeric(b.qty ?? 0), f: b.f || {}, by: b.by || '' });
  }
  function verificationMatches(b, verification) {
    try {
      return verification?.version === 2 && typeof verification.by === 'string' &&
        verification.by.trim().length > 0 && typeof verification.at === 'string' &&
        Number.isFinite(Date.parse(verification.at)) && verification.sig === evidenceSignature(b);
    } catch (_) { return false; }
  }
  // The production ledger is restricted to the positive real branch, away
  // from csch poles. The bound also prevents unbounded work/overflow.
  function ledgerDomain(z0, beta, n, partial = false) {
    return finite(z0) && z0 >= 1e-6 && finite(beta) && beta >= 1e-6 &&
      Number.isInteger(n) && n >= (partial ? 0 : 1) && n <= 2000 && z0 + n * beta <= 100;
  }
  function mobLedger(z0, beta, n) {
    if (!ledgerDomain(z0, beta, n, true)) return null;
    let sx = 0, se = 0;
    for (let i = 0; i < n; i++) {
      const a = z0 + i * beta, b = a + beta;
      sx += Math.sinh(beta) / (Math.sinh(a) * Math.sinh(b));
      se += Math.sinh(beta) / (Math.cosh(a) * Math.cosh(b));
    }
    const end = z0 + n * beta, cp = 1 / Math.tanh(z0) - 1 / Math.tanh(end),
      co = Math.tanh(end) - Math.tanh(z0);
    const R = cp > 0 ? co / cp : null, c = Math.exp(-2 * beta);
    if (![sx, se, cp, co, c].every(finite) || (R !== null && !finite(R))) return null;
    return { sx, se, cp, co, R, c };
  }
  async function sha256(input, cryptoProvider = globalThis.crypto) {
    if (!cryptoProvider?.subtle?.digest) throw new Error('SHA-256 unavailable; use a secure HTTPS or localhost context.');
    const digest = await cryptoProvider.subtle.digest('SHA-256', new TextEncoder().encode(input));
    const hash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
    if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('Invalid SHA-256 digest');
    return hash;
  }
  // A sealed late transaction still represents the same original event.
  function originalTransaction(tx) {
    const { h, late, ...original } = tx;
    return original;
  }
  return { canonical, countsComplete, closureReady, stepOf, editorAuthorized,
    evidenceSignature, verificationMatches, ledgerDomain, mobLedger, sha256, originalTransaction };
});
