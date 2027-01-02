// Organization operations state report: every line carries its source point, input path and date. Pure functions.
(function(root,factory){const n=typeof module==='object'&&module.exports,api=factory(n?require('./axis-core.js'):root.WorksurfaceAxis,n?require('./regression-core.js'):root.WorksurfaceRegression);if(n)module.exports=api;else root.WorksurfaceOrgReport=api})(typeof globalThis!=='undefined'?globalThis:this,function(AXIS,REG){
'use strict';
const WEEK = 7 * 86400000, EAT = 3 * 3600000;
const ms = d => Date.parse(d + 'T00:00:00Z'), day = d => d.split('-').reverse().join('/');
const h = v => Math.round(v) + ' h', iso = t => new Date(t).toISOString().slice(0, 10);
// Monday of the latest week that has fully ended, in Kampala time.
function lastClosedWeek(now) {
  const t = ms(iso(now + EAT)), back = (new Date(t).getUTCDay() + 6) % 7;
  return iso(t - back * 86400000 - WEEK);
}
const weeksLate = (week, now) => Math.max(0, Math.round((ms(lastClosedWeek(now)) - ms(week)) / WEEK));
const STEPS = { tasks: 'Tasks and hours', week: 'Weekly record', total: 'Team totals', state: 'State', fit: 'Regression', bulletin: 'Economic bulletin', report: 'Organization report' };

// rows: weekly records. source: where they came from { system, record, sample }. feed: bulletin { issue, date, gauges, sources }.
function build({ rows, name, source, feed = null, now }) {
  const teamRows = rows.filter(r => r.type === 'team'), teams = [...new Set(teamRows.map(r => r.scope))].sort();
  const org = REG.total(rows, name).sort((a, b) => a.week < b.week ? -1 : 1), weeks = [...new Set(teamRows.map(r => r.week))].sort();
  const lines = [], add = (section, text, path, asOf, count, src = source) => lines.push({ id: [name, asOf, section, lines.length].join('|'), section, text, source: { system: src.system, record: src.record, records: count, url: src.url || null }, path: path.map(p => STEPS[p]), asOf });
  const base = { name, now, derived: true, origin: 'operations-state', sample: !!source.sample, lines };
  if (!org.length) return { ...base, status: 'Not enough data', headline: name + ': not enough data', reason: 'No week has a record from every team', week: null };
  const last = org.at(-1), prev = org.find(r => ms(r.week) === ms(last.week) - WEEK), late = weeksLate(last.week, now);
  const read = AXIS.report({ type: 'organization', id: name }, last, last.week), T = ['tasks', 'week', 'total'];
  const now1 = teamRows.filter(r => r.week === last.week), was = s => teamRows.find(r => r.scope === s && ms(r.week) === ms(last.week) - WEEK);
  if (read.status !== 'Read') return { ...base, status: 'Not enough data', headline: name + ': not enough data', reason: read.missing.join(', '), week: last.week };
  const id = AXIS.BY[read.order].id;

  add('State', `#${id} ${read.state}. Load ${h(last.active)}, buffer ${h(last.queued)}, input ${h(last.arrived)} and held work ${h(last.held)}, against ${h(last.capacity)} of capacity. Crisis alarm ${read.alarm ? 'on' : 'off'}.`, [...T, 'state', 'report'], last.week, now1.length);
  if (prev) {
    const d = last.active - prev.active, moves = now1.map(r => ({ s: r.scope, d: r.active - was(r.scope).active })).filter(m => m.d && Math.sign(m.d) === Math.sign(d)).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    add('Change', d === 0 ? 'Load is the same as the week before.' : `Load ${d > 0 ? 'rose' : 'fell'} ${h(Math.abs(d))} in a week. ${moves[0].s} moved most, ${moves[0].d > 0 ? 'up' : 'down'} ${h(Math.abs(moves[0].d))}.`, [...T, 'report'], last.week, now1.length * 2);
  }
  add('Teams', now1.slice().sort((a, b) => b.active / b.capacity - a.active / a.capacity).map(r => { const s = REG.states([r])[0]; return `${r.scope} ${s.state ? '#' + s.state.id + ' ' + s.state.name : 'no state'} (${Math.round(100 * r.active / r.capacity)}% of capacity in progress)`; }).join('; ') + '.', ['tasks', 'week', 'state', 'report'], last.week, now1.length);

  const sys = REG.system(teamRows.concat(org), 'after'), me = sys.find(s => s.type === 'organization'), f = me.fits.find(q => q.x === 'arrived' && q.y === 'active');
  const linked = sys.filter(s => s.type === 'team' && /Clear|Possible/.test(s.fits.find(q => q.x === 'arrived' && q.y === 'active').statement)).map(s => s.scope);
  add('Regression', (f.statement === 'Not enough data' ? `Not enough data for the organization: ${f.reason}.` : f.statement === 'No clear link' ? 'Across the organization, arrivals do not clearly explain next week\'s load.' : `${f.statement} across the organization: each extra hour that arrives goes with ${Math.abs(f.slope).toFixed(2)} h ${f.slope < 0 ? 'less' : 'more'} load a week later.`) + (linked.length ? ` Teams with a link: ${linked.join(', ')}.` : ' No team shows a link yet.'), [...T, 'fit', 'report'], last.week, teamRows.length);

  const o = read.options.find(q => !q.approval) || read.options[0];
  add('Option to review', `${o.name}: ${o.text.charAt(0).toLowerCase() + o.text.slice(1)}, about ${h(o.hours)}. A lead decides.`, [...T, 'state', 'report'], last.week, now1.length);

  // Outside conditions are context. They are never mixed into the work regression.
  if (feed) for (const g of feed.gauges) {
    const s = feed.sources[g.src[0]];
    const out = g.side === 'max' ? g.measured > g.allowed : g.measured < g.allowed;
    add('Outside conditions', `${g.name}: ${(out ? g.not : g.ok).toLowerCase()}. ${g.measured.toLocaleString('en-GB')}${g.unit === '%' ? '%' : ''} against ${g.allowed.toLocaleString('en-GB')}${g.unit === '%' ? '%' : ' ' + g.unit} (${g.against}).`, ['bulletin', 'report'], feed.date.split('/').reverse().join('-'), 1, { system: 'Economic bulletin, issue ' + feed.issue, record: s ? s[0] : g.src[0], url: s ? s[1] : null });
  }
  const dropped = weeks.length - org.length;
  add('Coverage', `${now1.length} of ${teams.length} teams reported for the week of ${day(last.week)}. ${dropped ? `${dropped} of ${weeks.length} weeks left out because a team was missing.` : (weeks.length === 1 ? 'The 1 week is complete.' : `All ${weeks.length} weeks are complete.`)}`, ['week', 'total', 'report'], last.week, teamRows.length);
  return { ...base, status: late ? `Late by ${late} ${late === 1 ? 'week' : 'weeks'}` : 'Current', headline: `${name}: #${id} ${read.state}`, week: last.week, order: read.order, alarm: read.alarm };
}

// STATE OF AFFAIRS: the organization report, an analysis of it, and the news for one line of work, as one weekly edition.
function affairs({ report, rows, feed, reader }) {
  const analysis = [], add = (title, text, path) => analysis.push({ title, text, path: path.map(p => STEPS[p] || p), asOf: report.week });
  if (report.week && report.lines.length) {
    const teamRows = rows.filter(r => r.type === 'team'), org = REG.states(REG.total(rows, report.name)).filter(s => s.state);
    let run = 0; while (run < org.length && org[org.length - 1 - run].state.order === report.order) run++;
    const recent = org.slice(-4), on = recent.filter(s => s.alarm).length;
    add('How long', `${run === 1 ? 'The state is new in this record.' : `The organization has been in this state for ${run} recorded weeks in a row.`} The crisis alarm was on in ${on} of the last ${recent.length}.`, ['week', 'total', 'state']);
    for (const s of REG.system(teamRows, 'after')) {
      const f = s.fits.find(q => q.x === 'arrived' && q.y === 'active'), now = teamRows.find(r => r.scope === s.scope && r.week === report.week);
      if (!now || !/Clear|Possible/.test(f.statement)) continue;
      const e = REG.at(f, now.arrived, true), lo = Math.max(0, Math.round(e.low)), hi = Math.round(e.high);
      add('Week ahead: ' + s.scope, `Load is likely to be ${lo} to ${hi} h, against ${now.capacity} h of capacity. ${lo > now.capacity ? 'That is above capacity.' : hi > now.capacity ? 'The top of the range is above capacity.' : 'That fits.'}${f.statement === 'Possible link' ? ' The link is only possible, so the true range may be wider.' : ''}`, ['tasks', 'week', 'fit']);
    }
    if (!analysis.some(a => a.title.startsWith('Week ahead'))) add('Week ahead', 'No team has a link strong enough for an estimate yet.', ['week', 'fit']);
  }
  const src = a => a.map(k => feed.sources[k]).filter(Boolean).map(s => ({ name: s[0], url: s[1] }));
  const who = feed && (feed.readers.find(r => r.id === reader) || feed.readers[0]);
  return { edition: { week: report.week, status: report.status, issue: feed ? feed.issue : null, issueDate: feed ? feed.date : null }, report, analysis, reader: who ? who.id : null,
    lead: who ? { text: who.lead, sources: src(who.src) } : null,
    news: who ? feed.items.filter(i => i.for.includes(who.id)).map(i => ({ id: i.id, scale: i.scale, title: i.title, body: i.body, pays: i.pay, sources: src(i.src) })) : [],
    steps: who ? who.do.slice() : [], dates: feed ? feed.calendar.map(([when, what, why]) => ({ when, what, why })) : [],
    limit: 'News and work are shown side by side. No link between them has been tested.' };
}

// Lines ready for the live feed. They stay marked as derived, so they can never be read back as data.
const feedItems = r => r.lines.filter(l => ['State', 'Change', 'Regression'].includes(l.section)).map(l => ({ id: l.id, kind: 'Organization', text: (r.sample ? 'Sample: ' : '') + l.text, source: `${l.source.system}, week of ${day(l.asOf)}`, path: l.path, asOf: l.asOf, status: r.status, derived: true, origin: r.origin }));
const acceptInput = items => items.filter(i => !i.derived);
return { build, affairs, feedItems, acceptInput, lastClosedWeek, weeksLate, STEPS };
});
