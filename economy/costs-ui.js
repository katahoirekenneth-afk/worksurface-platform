/* Cost tracker screen. Figures come from costs-core.js and the two JSON files. Plans are saved in the viewer's private store, or on the device. */
(() => {
'use strict';
const C = WorksurfaceCosts, $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ug = v => (v < 0 ? '−' : '') + 'UGX ' + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toLocaleString('en-UG', { maximumFractionDigits: Math.abs(v) >= 1e8 ? 0 : 2 }) + 'm' : Math.round(Math.abs(v)).toLocaleString('en-UG'));
const ml = v => (v < 0 ? '−' : '') + (Math.abs(v) / 1e6).toLocaleString('en-UG', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala' }).format(new Date()), dmy = d => String(d).split('-').reverse().join('/');
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
let R, M, plans = [], logs = [], cur = null, sort = 'new', store = null, loaded = false, delArm = '', query = '', qItem = '';
const KIND = { org: 'Organization', project: 'Project', task: 'Task' };

/* ---- storage: private per-person database on claude.ai, otherwise this device ---- */
function localStore() {
  const K = 'ws-costs-v1', rd = () => { try { return JSON.parse(localStorage.getItem(K)) || {} } catch { return {} } };
  const wr = () => { try { localStorage.setItem(K, JSON.stringify({ plans: plans.filter(p => !p.example), logs })); return true } catch { return false } };
  return { name: 'Saved on this device only', async load() { const d = rd(); plans = Array.isArray(d.plans) ? d.plans : []; logs = Array.isArray(d.logs) ? d.logs : [] }, async put() { if (!wr()) throw Error('This browser is not keeping data. Your changes will be lost when you leave.') }, async del() { wr() } };
}
async function cloudStore() {
  if (!window.claude?.use) return null;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = user && await user.id(); if (!db || !id) return null;
  const P = db.collection('data/users/' + id), L = db.collection('data/users/' + id + '/lists/log'), q = {};
  const one = (k, f) => q[k] = (q[k] || Promise.resolve()).catch(() => {}).then(f), at = (c, i) => (c === 'plans' ? P : L).doc(i);
  const rows = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
  return { name: 'Saved privately to your Claude account', async load() {
      const [a, b] = await Promise.all([P.get(), L.get()]); plans = rows(a).filter(x => x.industry); logs = rows(b);
      const live = (c, set) => c.onSnapshot(s => { if (!s.metadata?.fromCache) { set(rows(s)); remote() } }, () => {});
      live(P, r => { const mine = busy() && plans.find(p => p.id === cur); plans = r.filter(x => x.industry).map(x => mine && x.id === mine.id ? mine : x).concat(plans.filter(p => p.example || (pend[p.id] && !r.some(x => x.id === p.id)))) }); live(L, r => { logs = r });
    }, put: (c, o) => one(o.id, () => at(c, o.id).set(JSON.parse(JSON.stringify(o)))), del: (c, i) => one(i, () => at(c, i).delete()) };
}
const busy = () => !!pend[cur] || $('cf2')?.contains(document.activeElement), pend = {};
function remote() { if (!loaded) return; if (!plans.some(p => p.id === cur)) cur = plans[0]?.id || null; if (!plans.length) addExample(); if (!busy()) form(); out() }
const say = t => { $('cState').textContent = t };
function save(c, o) { return store.put(c, o).then(() => say(store.name)).catch(e => say('Not saved: ' + (e.message || 'try again'))) }
function touch(p) { delete p.example; say('Saving…'); clearTimeout(pend[p.id]); pend[p.id] = setTimeout(() => { delete pend[p.id]; save('plans', p) }, 700) }
addEventListener('pagehide', () => { for (const i in pend) { clearTimeout(pend[i]); const p = plans.find(x => x.id === i); if (p) store.put('plans', p) } });

/* ---- plans ---- */
function make(kind, ind, name) {
  const I = R.industries[ind], e = I.ex, o = { id: uid('p'), made: Date.now(), kind, name, industry: ind, region: 'kampala', form: 'name', grade: 1, capital: 5000000, power: I.power, days: kind === 'task' ? 5 : 26, length: kind === 'org' ? 3 : 6, growth: 5, discount: R.rates.loan.value, loan: 0, quotes: [], ...e, items: I.start.map(s => ({ id: uid('i'), name: s[0], amount: s[1], cur: s[2] })) };
  if (kind === 'project') o.income = Math.round(e.income * 6 * 1.35 / 1e5) * 1e5;
  if (kind === 'task') { ['pay', 'kwh', 'water', 'diesel', 'petrol', 'rent', 'materials', 'other', 'income'].forEach(k => o[k] = Math.round(e[k] / 5)); o.items = [] }
  return o;
}
function addExample() { const p = { ...make('org', 'hotel', 'Example lodge'), example: true }; plans.push(p); cur = p.id }
const P = () => plans.find(p => p.id === cur);
function list() {
  const v = plans.map(p => ({ p, s: C.summary(p, R), b: C.costBenefit(p, R) })), by = { new: (a, b) => b.p.made - a.p.made, start: (a, b) => b.s.start - a.s.start, day: (a, b) => b.s.perDay - a.s.perDay, ret: (a, b) => (b.b.ratio || 0) - (a.b.ratio || 0) };
  $('cList').innerHTML = v.sort(by[sort]).map(({ p, s, b }) => `<button type="button" data-p="${esc(p.id)}" aria-pressed="${p.id === cur}"><b>${esc(p.name || 'Unnamed')}</b><span>${KIND[s.kind]} · ${esc(R.industries[p.industry].name)}${p.example ? ' · example figures' : ''}</span><span>${ug(s.perDay)} a day · ${esc(b.statement)}</span></button>`).join('');
}
const src = a => a && a.length ? a.map(k => `<a href="${esc(R.sources[k][1])}">${esc(R.sources[k][0])}</a>`).join('; ') : 'Your figure';

function form() {
  const p = P(), k = p.kind, per = k === 'task' ? 'for the whole task' : 'a month', I = R.industries[p.industry], r = R.rates, pw = ['power_commercial', 'power_service', 'power_factory', 'power_home'];
  const f = (key, l, hint = '', a = '') => `<label>${esc(l)}<input id="c2-${key}" data-k="${key}" type="number" inputmode="decimal" min="0" step="any" value="${esc(p[key] ?? '')}" ${a}>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const s = (key, l, o, hint = '') => `<label>${esc(l)}<select id="c2-${key}" data-k="${key}">${o.map(([v, t]) => `<option value="${esc(v)}" ${String(p[key]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${hint ? `<small>${hint}</small>` : ''}</label>`;
  const num = v => v.toLocaleString('en-UG');
  $('cf2').innerHTML = `<label>Name<input id="c2-name" data-k="name" maxlength="80" value="${esc(p.name)}"></label>${s('industry', 'Industry', Object.entries(R.industries).map(([a, b]) => [a, b.name]))}${s('region', 'Where', R.regions.rows.map(x => [x[0], x[1]]))}
  ${k === 'org' ? `<h3>Before you open</h3>${s('form', 'Registration', [['name', 'Business name'], ['company', 'Limited company'], ['none', 'Already registered']])}${p.form === 'company' ? f('capital', 'Share capital, UGX', 'The fee is 1.5% of capital above UGX 5m.') : ''}${I.grade ? s('grade', 'Trading licence grade', I.grade.map((g, i) => [i, `Grade ${['I', 'II', 'III', 'IV'][i]}: UGX ${num(g)}`]), 'Kampala rates. Elsewhere, ask your council for its rate.') : ''}` : '<h3>One-time costs</h3>'}
  <div class="wide"><div id="cItems"></div><button type="button" class="btn" id="cAddItem" style="margin-top:8px">Add a one-time cost</button><small>Dollar items are changed at UGX ${num(r.usd.value)}, the November average. For imports, work out the full cost under “Check prices”.</small></div>
  <h3>Running costs ${per}</h3>${f('staff', 'Number of staff')}${f('pay', k === 'task' ? 'Pay per person for the task, UGX' : 'Average monthly pay, UGX', 'UBOS median in 2021: UGX 200,000 for service and sales work, 250,000 for craft work and 535,000 for professionals.')}${f('materials', 'Materials and stock, UGX')}
  ${f('kwh', 'Electricity, units (kWh)', `UGX ${r[p.power]?.value ?? ''} a unit, plus VAT if you are not registered for it.`)}${s('power', 'Electricity rate', pw.map(x => [x, r[x].name.replace('Electricity, ', '')]))}${f('water', 'Water, m³', `About UGX ${num(r.water.value)} each. This rate is our estimate.`)}
  ${f('diesel', 'Diesel, litres', `UGX ${num(r.diesel.value)} a litre. In 2025, 80% of Ugandan firms had power cuts, so include generator fuel.`)}${f('petrol', 'Petrol, litres', `UGX ${num(r.petrol.value)} a litre.`)}${f('rent', 'Rent, UGX')}
  ${k === 'task' ? '' : f('loan', 'Loan balance, UGX', `Interest at ${r.loan.value}% a year, the average shilling rate.`)}${f('other', 'Everything else, UGX', 'Internet, security, repairs, insurance, transport.')}${f('days', k === 'task' ? 'Working days in the task' : 'Working days a month')}
  <h3>What it brings in</h3>${f('income', k === 'org' ? 'Sales a month, UGX' : 'Value when accepted, UGX')}${k === 'task' ? '' : f('length', k === 'org' ? 'Years to look ahead' : 'Months it will run', '', k === 'org' ? 'max="10"' : 'max="60"')}${k === 'org' ? f('growth', 'Sales growth a year, %', '', '') : ''}${k === 'task' ? '' : f('discount', 'Return you need, % a year', 'Starts at the average loan rate. Use a lower figure for your own savings.')}`;
  items();
}
function items() {
  const p = P(); $('cItems').innerHTML = (p.items || []).map((i, n) => `<div class="it3"><input class="cin" id="ci-n${n}" data-i="${n}" data-f="name" aria-label="One-time cost" maxlength="80" value="${esc(i.name)}"><input class="cin" id="ci-a${n}" data-i="${n}" data-f="amount" aria-label="Amount" type="number" min="0" step="any" inputmode="decimal" value="${esc(i.amount)}"><select class="cin" id="ci-c${n}" data-i="${n}" data-f="cur" aria-label="Currency"><option ${i.cur !== 'USD' ? 'selected' : ''}>UGX</option><option ${i.cur === 'USD' ? 'selected' : ''}>USD</option></select><button type="button" class="x" data-rm="${n}" aria-label="Remove ${esc(i.name)}">×</button></div>`).join('');
}
const bars = (L, t) => { const m = Math.max(1, ...L.map(l => l.amount)); return L.filter(l => l.amount > 0).sort((a, b) => b.amount - a.amount).map(l => `<div class="ln"><span>${esc(l.label)}${l.estimate ? ' (estimate)' : ''}<br><small>${src(l.src)}</small></span><i style="width:${l.amount / m * 100}%"></i><b>${ug(l.amount)}</b></div>`).join('') || `<p class="m">${t}</p>` };

function out() {
  const p = P(); if (!p) return; list();
  const bad = C.problems(p), s = C.summary(p, R), b = C.costBenefit(p, R), org = s.kind === 'org', I = R.industries[p.industry];
  $('cBad').textContent = bad.length ? 'Amounts cannot be negative. They are counted as zero until you correct them: ' + bad.join(', ') + '.' : '';
  $('cName').textContent = p.name || 'Unnamed'; $('cEx').textContent = p.example ? 'These are made-up example quantities with official rates. Change any figure to make it yours.' : `${KIND[s.kind]} · ${I.name} · ${R.regions.rows.find(r => r[0] === p.region)?.[1] || ''}`;
  $('cFour').innerHTML = [[ug(s.start), 'one-time cost'], [ug(s.perDay), 'running cost per working day'], org ? [s.breakEvenDay === null ? 'Not possible yet' : ug(s.breakEvenDay), 'sales needed per working day'] : [ug(s.total), 'total cost'], [b.statement, org ? `over ${s.len} year${s.len > 1 ? 's' : ''}, at the return you need` : 'value against cost']].map(x => `<div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('');
  clock();
  $('cStart').innerHTML = bars(C.startLines(p, R), 'No one-time costs yet.'); $('cRun').innerHTML = bars(s.lines, 'No running costs yet.'); $('cRunH').textContent = s.kind === 'task' ? `Running costs: ${ug(s.run)} for the task` : `Running costs: ${ug(s.run)} a month`; $('cStartH').textContent = `One-time costs: ${ug(s.start)}`;
  $('cVat').textContent = C.vatRegistered(p, R) ? 'Sales are above UGX 300m a year, so you must register for VAT. Electricity and water are shown without it. Enter your other figures without VAT too.' : '';
  /* worth it */
  const t = (o, l) => { const c = C.costBenefit(p, R, o); return `<tr><td>${l}</td><td class="r">${ug(c.net)}</td><td>${esc(c.statement)}</td></tr>` };
  $('cWorth').innerHTML = `<div class="c2"><div><div class="big">${esc(b.statement)}</div><p>${b.statement === 'Not enough data' ? 'Enter what it brings in to see a result.' : `In today’s money, it brings in ${ug(b.pvBenefit)} and costs ${ug(b.pvCost)}. The difference is ${ug(b.net)}.`}${org && b.statement !== 'Not enough data' ? (b.payback ? ` Your starting money comes back in about ${b.payback} month${b.payback > 1 ? 's' : ''}.` : ' Your starting money does not come back in this period.') : ''}</p><table class="tb"><thead><tr><th>If this happens</th><th class="r">Gain or loss</th><th>Result</th></tr></thead><tbody>${t({}, 'As planned')}${t({ costUp: 10 }, 'Costs are 10% higher')}${t({ incomeDown: 20 }, 'Income is 20% lower')}${t({ costUp: 10, incomeDown: 20 }, 'Both')}</tbody></table></div>
   <div>${org ? `<h3>Year by year, UGX million</h3><table class="tb"><thead><tr><th>Year</th><th class="r">Sales</th><th class="r">Costs</th><th class="r">Tax</th><th class="r">Gain</th></tr></thead><tbody>${b.years.map(y => `<tr><td>${y.year}</td><td class="r">${ml(y.sales)}</td><td class="r">${ml(y.cost)}</td><td class="r">${ml(y.tax)}</td><td class="r">${ml(y.gain)}</td></tr>`).join('')}</tbody></table><p class="s m">Costs rise ${R.outlook.year2}% in year 2, then ${R.outlook.later}% a year, from the Bank of Uganda forecast and target. ${I.excluded || p.income * 12 > 150e6 ? 'Tax is 30% of profit.' : 'Tax uses the revenue authority’s small-business table, with records kept.'} Gain is after loan interest. Loan repayments are not included.</p><p class="s m">New citizen-owned businesses may qualify for three years without income tax. It is not assumed here. Ask the revenue authority.</p>` : '<p class="m">The return counts the full value on the day the work is accepted. Late payment would lower it.</p>'}</div></div>`;
  /* regions */
  const g = C.regions(p, R), best = g[0], home = g.find(x => x.home);
  $('cReg').innerHTML = `<div class="c2"><div><p>${best.saving > 0 ? `Pay is lowest in <b>${esc(best.name)}</b>. At the same staffing, payroll could be about <b>${ug(best.saving)}</b> lower ${s.kind === 'task' ? 'for the task' : 'a month'} than in ${esc(home.name)}. You gain only if extra rent, transport and lost sales come to less than that.` : `No region has lower typical pay than ${esc(home.name)}. Any advantage would have to come from rent, customers or materials.`}</p><div class="fm" style="grid-template-columns:repeat(2,minmax(0,1fr))"><label>Compare with<select id="rg-to">${g.filter(x => !x.home).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><label>Rent there, UGX<input id="rg-rent" type="number" min="0" inputmode="decimal"></label><label>Extra transport, UGX<input id="rg-tr" type="number" min="0" inputmode="decimal"></label><label>Sales lost by moving, UGX<input id="rg-lost" type="number" min="0" inputmode="decimal"></label></div><p class="big" id="rg-out" style="font-size:22px;margin-top:14px"></p><p class="s m">Manufacturers owned by citizens can qualify for a 10-year income tax holiday from US$150,000 invested upcountry, against US$300,000 in or near Kampala. ${src(['uia', 'mof'])}</p></div>
   <div><table class="tb"><thead><tr><th>Region</th><th class="r">Median pay, 2021</th><th class="r">Payroll change</th><th class="r">Inflation, Nov</th></tr></thead><tbody>${g.map(x => `<tr class="${x.home ? 'me' : ''}"><td>${esc(x.name)}${x.home ? ' (yours)' : ''}</td><td class="r">${x.median.toLocaleString('en-UG')}</td><td class="r">${x.home ? '—' : ug(-x.saving)}</td><td class="r">${esc(x.inflation || 'No data')}</td></tr>`).join('')}</tbody></table><p class="s m">Pay figures are old and mix different jobs, so treat them as a guide. Inflation is for the nearest town UBOS measures. ${src(R.regions.src)}</p></div></div>`;
  Object.entries(rgv).forEach(([i, v]) => { if ($(i) && (v || i !== 'rg-to')) $(i).value = v }); if (!$('rg-to').value) $('rg-to').selectedIndex = 0; region();
  /* benchmark */
  const m = C.benchmark(p, R);
  $('cBench').innerHTML = `<h3>How your pay bill compares</h3><p style="margin-top:8px">In ${esc(m.sector.toLowerCase())}, staff took <b>${m.staff.toFixed(0)}</b> of every 100 shillings of output in 2019/20. Goods and services bought in took ${m.supplies.toFixed(0)}. ${m.yours === null ? '' : `Your plan puts <b>${m.yours.toFixed(0)}</b> of every 100 shillings of sales into staff.`} ${esc(m.caution || '')}</p><p class="s m">${src(['ubi'])}</p>`;
  track(); prices();
}
let rgv = {};
function region() { const p = P(), g = C.regions(p, R).find(x => x.id === $('rg-to').value), v = i => Math.max(0, Number($(i).value) || 0), typed = ['rg-rent', 'rg-tr', 'rg-lost'].some(i => $(i).value !== ''); if (!g) return;
  const rent = $('rg-rent').value === '' ? 0 : v('rg-rent') - (Number(p.rent) || 0), net = g.saving - rent - v('rg-tr') - v('rg-lost');
  $('rg-out').textContent = !typed ? `Enter your quotes to test ${g.name}.` : net > 0 ? `${g.name} is cheaper by about ${ug(net)}.` : net < 0 ? `${g.name} costs about ${ug(-net)} more.` : 'The two places cost the same.' }

/* ---- day log ---- */
function track() {
  const p = P(), E = logs.filter(l => l.plan === p.id), t = C.track(p, E, today(), R), org = p.kind === 'org', over = t.gap < 0;
  $('tkOut').innerHTML = `<h3>${org ? 'This month so far' : 'So far'}</h3><div class="big">${!E.length ? 'Nothing logged yet' : (over ? ug(-t.gap) + ' over plan' : ug(t.gap) + (org ? ' under plan' : ' left in the budget'))}</div><p>${E.length ? (org ? `You have spent ${ug(t.running)} on running costs. The plan for this date is ${ug(t.plan)}.${t.month - t.running > 0 ? ` One-time costs of ${ug(t.month - t.running)} are counted apart.` : ''} ${t.monthEnd ? `At this pace the month ends at ${ug(t.monthEnd)}, against ${ug(t.planMonth)} planned.` : 'A month-end estimate appears from the 7th, once you have logged some costs.'}` : `You have spent ${ug(t.all)} of ${ug(t.plan)}.`) : 'Log each day’s costs and sales. The gap between plan and actual shows here.'}</p>${E.length ? `<p>Today: ${ug(t.today)} spent, ${ug(t.todaySales)} sold. This month’s sales against all costs logged: <b>${esc(t.statement)}</b>.</p>` : ''}`;
  $('tkList').innerHTML = E.slice().sort((a, b) => b.date.localeCompare(a.date) || b.made - a.made).slice(0, 60).map(l => `<tr><td>${dmy(l.date)}</td><td>${esc(l.type === 'sale' ? 'Sale' : GR[l.group] || 'Cost')}${l.note ? '<br><small class="m">' + esc(l.note) + '</small>' : ''}</td><td class="r">${l.type === 'sale' ? '+' : ''}${ug(+l.amount)}</td><td class="r"><button type="button" class="x" data-dl="${esc(l.id)}" aria-label="Delete entry">×</button></td></tr>`).join('');
  $('tkMore').textContent = E.length > 60 ? `Showing the latest 60 of ${E.length}. Export to see all.` : '';
}
const GR = { start: 'One-time cost', pay: 'Staff pay', materials: 'Materials and stock', power: 'Electricity', water: 'Water', fuel: 'Fuel', rent: 'Rent', other: 'Other cost' };
function clock() { if (!R || !P() || $('cost-view').hidden) return; const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kampala', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number), f = Math.min(1, Math.max(0, (h[0] + h[1] / 60 - 8) / 9));
  $('cLive').textContent = `Planned cost so far today: ${ug(C.summary(P(), R).perDay * f)}, spread over a working day from 8:00 to 17:00.` }

/* ---- price marketplace ---- */
function prices() {
  const p = P(), it = p.items || [], ids = [...it.map(i => i.id), 'other']; if (!ids.includes(qItem)) { qItem = ids[0]; query = '' }
  const sel = it.find(i => i.id === qItem), term = query || sel?.name || '';
  $('pkItem').innerHTML = it.map(i => `<option value="${esc(i.id)}">${esc(i.name || 'Unnamed item')}</option>`).join('') + '<option value="other">Something else</option>'; $('pkItem').value = qItem; if (document.activeElement !== $('pkQ')) $('pkQ').value = term;
  links(); const Q = (p.quotes || []).filter(q => q.item === qItem), bud = sel ? (Number(sel.amount) || 0) * (sel.cur === 'USD' ? R.rates.usd.value : 1) : 0, c = C.priceCheck(bud, Q, today(), R, M);
  $('pkOut').innerHTML = `<h3>${esc(sel ? sel.name : 'Something else')}</h3><div class="big">${esc(sel || c.count < 2 ? c.text : 'Quotes compared')}</div><p>${sel ? `You budgeted ${ug(bud)}. ` : ''}${c.count ? `${c.count} recent quote${c.count > 1 ? 's' : ''}: lowest ${ug(c.low)}, middle ${ug(c.mid)}, highest ${ug(c.high)}.` : 'Save at least two quotes from the last 30 days.'}${c.old ? ` ${c.old} older quote${c.old > 1 ? 's are' : ' is'} not counted.` : ''}</p>${sel && c.count > 1 ? '<button type="button" class="btn go" id="pkUse">Use the middle quote as my budget</button>' : ''}${Q.length ? `<table class="tb"><thead><tr><th>Seller</th><th>Date</th><th class="r">Full cost</th><th></th></tr></thead><tbody>${Q.slice().sort((a, b) => C.landed(a, R, M).total - C.landed(b, R, M).total).map(q => { const l = C.landed(q, R, M); return `<tr><td>${esc(q.seller || 'Unnamed')}${q.abroad ? `<br><small class="m">Price ${ug(l.goods)}, freight ${ug(l.ship)}, duty ${ug(l.duty)}, VAT ${ug(l.vat)}, other import charges ${ug(l.wht + l.levies)}</small>` : ''}</td><td>${dmy(q.date)}</td><td class="r">${ug(l.total)}</td><td class="r"><button type="button" class="x" data-dq="${esc(q.id)}" aria-label="Delete quote">×</button></td></tr>` }).join('')}</tbody></table>` : ''}`;
}
function links() { const t = $('pkQ').value.trim();
  $('mkList').innerHTML = ['Uganda', 'International', 'Price guide'].map(w => `<h3 style="margin-top:22px">${{ Uganda: 'Marketplaces in Uganda', International: 'International marketplaces', 'Price guide': 'Price guides' }[w]}</h3><div class="mk">${M.markets.filter(m => m.where === w).map(m => `<div><b>${esc(m.name)}</b><p>${esc(m.offers)}${m.care ? ` <span class="m">${esc(m.care)}</span>` : ''}</p><a href="${esc(t && m.q ? m.q.replace('{q}', encodeURIComponent(t)) : m.url)}" target="_blank" rel="noopener">${t && m.q ? `Search for “${esc(t)}”` : 'Open site'}</a></div>`).join('')}</div>`).join('') }

/* ---- events ---- */
function bind() {
  $('cSort').onchange = e => { sort = e.target.value; list() };
  $('cList').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { cur = b.dataset.p; delArm = ''; rgv = {}; qItem = query = ''; form(); out() } };
  document.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { const p = make(b.dataset.new, P()?.industry || 'hotel', 'New ' + KIND[b.dataset.new].toLowerCase()); plans = plans.filter(x => !x.example); plans.push(p); cur = p.id; rgv = {}; qItem = query = ''; save('plans', p); form(); out(); $('c2-name').focus(); $('c2-name').select() });
  $('cCopy').onclick = () => { const p = JSON.parse(JSON.stringify(P())); delete p.example; p.id = uid('p'); p.made = Date.now(); p.name = (p.name + ' copy').slice(0, 80); plans.push(p); cur = p.id; save('plans', p); form(); out() };
  $('cDel').onclick = () => { const p = P(); if (delArm !== p.id) { delArm = p.id; $('cDel').textContent = 'Tap again to delete this plan and its log'; return } delArm = ''; $('cDel').textContent = 'Delete'; clearTimeout(pend[p.id]); delete pend[p.id]; const gone = logs.filter(l => l.plan === p.id); plans = plans.filter(x => x !== p); logs = logs.filter(l => l.plan !== p.id); if (!p.example) Promise.all([store.del('plans', p.id), ...gone.map(l => store.del('logs', l.id))]).then(() => say(store.name)).catch(() => say('Could not delete. Try again.')); if (!plans.length) addExample(); cur = plans[0].id; form(); out() };
  $('cf2').onsubmit = e => e.preventDefault();
  $('cf2').addEventListener('input', e => { const t = e.target, p = P(); if (t.dataset.i !== undefined) p.items[+t.dataset.i][t.dataset.f] = t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; else if (t.dataset.k) p[t.dataset.k] = t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; else return;
    if (t.dataset.k === 'industry') p.power = R.industries[p.industry].power; touch(p); if (['industry', 'form', 'power'].includes(t.dataset.k)) { const i = t.id; form(); $(i)?.focus() } out() });
  $('cf2').addEventListener('click', e => { const p = P(), b = e.target.closest('button'); if (!b) return; if (b.id === 'cAddItem') { p.items.push({ id: uid('i'), name: '', amount: '', cur: 'UGX' }); items(); $('ci-n' + (p.items.length - 1)).focus() } else if (b.dataset.rm) { const [x] = p.items.splice(+b.dataset.rm, 1); p.quotes = (p.quotes || []).filter(q => q.item !== x.id); items() } else return; touch(p); out() });
  $('cost-view').addEventListener('input', e => { if (/^rg-/.test(e.target.id)) { rgv[e.target.id] = e.target.value; region() } });
  document.querySelectorAll('.jump button').forEach(b => b.onclick = () => $(b.dataset.to).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }));
  $('tkType').onchange = () => { $('tkGrpL').hidden = $('tkType').value === 'sale' };
  $('tkF').onsubmit = e => { e.preventDefault(); const a = Number($('tkAmt').value), d = $('tkDate').value, p = P(); if (!(a > 0) || !d || d > today()) { $('tkMsg').textContent = d > today() ? 'The date cannot be in the future.' : 'Enter an amount above zero and a date.'; return } $('tkMsg').textContent = '';
    if (p.example) touch(p); const l = { id: uid('l'), made: Date.now(), plan: p.id, date: d, type: $('tkType').value, group: $('tkGrp').value, amount: a, note: $('tkNote').value.trim() }; logs.push(l); save('logs', l); $('tkAmt').value = $('tkNote').value = ''; out(); $('tkAmt').focus() };
  $('tkList').onclick = e => { const b = e.target.closest('[data-dl]'); if (b) { logs = logs.filter(l => l.id !== b.dataset.dl); store.del('logs', b.dataset.dl).catch(() => say('Could not delete. Try again.')); track() } };
  $('tkCsv').onclick = async () => { const p = P(), safe = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"' }, E = logs.filter(l => l.plan === p.id).sort((a, b) => a.date.localeCompare(b.date)), csv = [['Plan', 'Date', 'Type', 'Group', 'Amount UGX', 'Note'], ...E.map(l => [p.name, dmy(l.date), l.type, l.type === 'sale' ? '' : GR[l.group], l.amount, l.note])].map(r => r.map(safe).join(',')).join('\n');
    try { const d = window.claude?.use ? await claude.use('downloads') : null; if (d) await d.save({ filename: 'cost-log.csv', data: csv }); else { await navigator.clipboard.writeText(csv) ; $('tkMsg').textContent = 'Copied as CSV. Paste it into a spreadsheet.' } } catch { $('tkMsg').textContent = 'The export did not go through. Try again.' } };
  $('pkItem').onchange = e => { qItem = e.target.value; query = ''; prices() }; $('pkQ').oninput = e => { query = e.target.value; links() };
  $('qAb').onchange = () => { $('qImp').hidden = !$('qAb').checked; if ($('qAb').checked) $('qCur').value = 'USD' };
  $('qF').onsubmit = e => { e.preventDefault(); const a = Number($('qPrice').value), p = P(), bad = ['qShip', 'qDuty'].some(i => Number($(i).value) < 0); if (!(a > 0) || bad) { $('qMsg').textContent = bad ? 'Freight and duty cannot be negative.' : 'Enter a price above zero.'; return } $('qMsg').textContent = ''; (p.quotes ||= []).push({ id: uid('q'), item: qItem, seller: $('qSel').value.trim(), price: a, cur: $('qCur').value, abroad: $('qAb').checked, ship: $('qAb').checked ? +$('qShip').value || 0 : 0, duty: $('qDuty').value === '' ? '' : +$('qDuty').value, date: today() }); $('qPrice').value = $('qSel').value = $('qShip').value = ''; touch(p); prices() };
  $('pkOut').onclick = e => { const p = P(), b = e.target.closest('button'); if (!b) return; if (b.dataset.dq) { p.quotes = p.quotes.filter(q => q.id !== b.dataset.dq); touch(p); prices() } else if (b.id === 'pkUse') { const i = p.items.find(x => x.id === qItem), u = R.rates.usd.value, c = C.priceCheck(1, p.quotes.filter(q => q.item === qItem), today(), R, M); i.amount = Math.round(c.mid); i.cur = 'UGX'; touch(p); items(); out() } };
  setInterval(clock, 30000);
}
async function start() {
  if (start.on) return; start.on = true;
  try { const get = f => fetch(f).then(r => { if (!r.ok) throw Error(f + ' did not load'); return r.json() }); [R, M] = await Promise.all([get('rates.json'), get('markets.json')]); const e = [...C.validateRates(R), ...C.validateMarkets(M)]; if (e.length) throw Error(e[0]);
    const late = new Promise(r => setTimeout(r, 10000, 'late')); let c = null; try { c = await Promise.race([cloudStore(), late]); if (c && c !== 'late' && await Promise.race([c.load(), late]) === 'late') c = null } catch { c = null }
    if (c && c !== 'late') store = c; else { store = localStore(); await store.load() }
    loaded = true; if (!plans.length) addExample(); cur = plans.slice().sort((a, b) => b.made - a.made)[0].id; bind(); $('tkDate').value = $('tkDate').max = today();
    $('cOut').innerHTML = R.outlook.rows.map(r => `<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td><td>${esc(r[2])} <small class="m">${src(r[3])}</small></td></tr>`).join('');
    $('cRates').innerHTML = Object.values(R.rates).map(r => `<tr><td>${esc(r.name)}${r.estimate ? ' <b>(estimate)</b>' : ''}${r.note ? '<br><small class="m">' + esc(r.note) + '</small>' : ''}</td><td class="r">${r.value.toLocaleString('en-UG')}<br><small>${esc(r.unit)}</small></td><td><small>${src(r.src)}. ${r.src.map(k => esc(R.sources[k][2])).join('; ')}.</small></td></tr>`).join('');
    $('mkAds').innerHTML = M.ads.map(a => `<div class="ad"><small>${esc(a.label)}</small><br><b>${esc(a.title)}</b><p>${esc(a.text)}</p>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">Open</a>` : ''}</div>`).join(''); $('qDuty').value = M.import.duty;
    $('cWait').hidden = true; $('cBody').hidden = false; say(store.name); form(); out();
  } catch (e) { start.on = false; $('cWait').textContent = 'The cost tracker could not load: ' + e.message + '. Reload to try again.' }
}
window.WorksurfaceCostsUI = { start, clock };
})();
