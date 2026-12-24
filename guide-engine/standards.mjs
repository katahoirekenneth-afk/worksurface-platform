// Standards library and zero-down form logic for the Worksurface Guide.
// Each step is written in plain words from public information. It is NOT the text of any standard.
// Every minutes value is a SAMPLE until your own team confirms it. Every rule needs a named checker before live use.
export const RULES = {
  hours: { ref: 'Uganda Employment Act (Cap. 226), hours of work, as amended 2026', use: '8 hours a day and 48 a week normal; 10 a day and 56 a week with overtime. Shift work is averaged over 3 weeks.', url: 'https://wageindicator.org/en-ug/work-in-uganda/labour-law/compensation-and-working-time' },
  c172: { ref: 'ILO Convention 172, Hotels and Restaurants, 1991', use: 'Reasonable normal hours, daily and weekly rest. Good-practice reference: check whether Uganda is bound by it.', url: 'https://treaties.un.org/doc/Publication/UNTS/Volume%201820/volume-1820-I-31173-English.pdf' },
  osh: { ref: 'Uganda Occupational Safety and Health Act (Cap. 231), as amended 2025', use: 'Safe and clean workplace, hazards controlled, workers trained and monitored.', url: 'https://ulii.org/akn/ug/act/2006/9/eng@2006-06-08' },
  hotel: { ref: 'ISO 22483:2020, Hotels: service requirements', use: 'Covers staff, service, events, safety, maintenance, cleanliness, supplies and guest satisfaction.', url: 'https://www.iso.org/standard/73315.html' },
  food: { ref: 'Codex CXC 1-1969 (2022), Food hygiene (FAO and WHO)', use: 'Good hygiene, monitoring of critical points, corrective action.', url: 'https://doi.org/10.4060/cc6125en' },
  quality: { ref: 'ISO 9001:2026, Quality management (replaces the 2015 edition)', use: 'Plan the work, control inputs, review, verify, validate, control changes.', url: 'https://www.iso.org/quality-management/iso-9001-2026' },
  info: { ref: 'ISO 19650-2:2018, Information management in project delivery', use: 'Check, review and approve information before sharing; the client side reviews and accepts.', url: 'https://www.iso.org/standard/68080.html' },
  building: { ref: 'Uganda Building Control Act (Cap. 136), as amended 2026', use: 'Structures over 6 m need designs stamped by a registered structural engineer, with calculations. National Building Code is mandatory.', url: 'https://www.ktaadvocates.com/wp-content/uploads/2026/04/Legal-Alert_Valuation-Act_v3.pdf' },
  engineer: { ref: 'Uganda Engineers Registration Act (Cap. 299)', use: 'Engineering work is certified by a registered engineer.', url: 'https://erb.go.ug/' },
};

// gate: [department, minutes per unit, unit field or null for a fixed time]. Order: input, process, output, exchange.
export const TEMPLATES = [
  { id: 'hotel-shift', org: 'Hotel', title: 'Room turnover shift', units: [['rooms', 'Rooms to turn over'], ['faults', 'Faults reported'], ['covers', 'Breakfast covers']],
    departments: ['Housekeeping', 'Maintenance', 'Front office', 'Kitchen', 'Stores'],
    tasks: [
      { id: 'brief', title: 'Shift briefing and hazards', priority: 3, rules: ['osh', 'hours', 'c172'], evidence: 'Attendance and hazard list', gates: [['Front office', 10], ['Housekeeping', 15], ['Housekeeping', 5], ['Front office', 5]] },
      { id: 'linen', title: 'Linen and supplies issue', priority: 2, after: 'brief', rules: ['hotel'], evidence: 'Count issued and count left', gates: [['Housekeeping', 10], ['Stores', 1, 'rooms'], ['Stores', 10], ['Housekeeping', 10]] },
      { id: 'faults', title: 'Repair reported faults', priority: 3, after: 'brief', rules: ['hotel', 'osh'], evidence: 'Job card and test result', gates: [['Front office', 10], ['Maintenance', 40, 'faults'], ['Maintenance', 10, 'faults'], ['Housekeeping', 5, 'faults']] },
      { id: 'clean', title: 'Clean and reset rooms', priority: 3, after: 'linen', rules: ['hotel'], evidence: 'Room checklist', gates: [['Housekeeping', 10], ['Housekeeping', 30, 'rooms'], ['Housekeeping', 3, 'rooms'], ['Front office', 2, 'rooms']] },
      { id: 'food', title: 'Breakfast service and hygiene checks', priority: 3, rules: ['food'], evidence: 'Temperature and cleaning log', gates: [['Stores', 15], ['Kitchen', 4, 'covers'], ['Kitchen', 20], ['Front office', 10]] },
      { id: 'count', title: 'Closing linen count', priority: 1, after: 'clean', rules: ['hotel'], evidence: 'Closing count and difference', gates: [['Housekeeping', 10], ['Housekeeping', 1, 'rooms'], ['Housekeeping', 5], ['Stores', 10]] },
      { id: 'guest', title: 'Guest feedback follow-up', priority: 2, rules: ['hotel'], evidence: 'Reply and action logged', gates: [['Front office', 10], ['Front office', 30], ['Front office', 10], ['Housekeeping', 10]] },
    ] },
  { id: 'firm-permit', org: 'Engineering firm', title: 'Design package for a building permit', units: [['drawings', 'Drawings in the set'], ['height', 'Building height (metres)']],
    departments: ['Design', 'Structures', 'Services', 'Quality', 'Project office', 'Client'],
    tasks: [
      { id: 'brief', title: 'Confirm client brief and inputs', priority: 3, rules: ['quality'], evidence: 'Signed brief and input list', gates: [['Client', 60], ['Project office', 120], ['Project office', 60], ['Client', 60]] },
      { id: 'layout', title: 'Layout drawings', priority: 3, after: 'brief', rules: ['quality', 'info'], evidence: 'Drawings with revision number', gates: [['Project office', 30], ['Design', 120, 'drawings'], ['Design', 15, 'drawings'], ['Quality', 15, 'drawings']] },
      { id: 'structure', title: 'Structural design and calculations', priority: 3, after: 'layout', rules: ['building', 'engineer', 'quality'], evidence: 'Calculations and stamped drawings', note: 'height', gates: [['Design', 60], ['Structures', 90, 'drawings'], ['Structures', 120], ['Quality', 120]] },
      { id: 'services', title: 'Electrical, water and ventilation design', priority: 2, after: 'layout', rules: ['quality', 'engineer'], evidence: 'Load schedule and drawings', gates: [['Design', 60], ['Services', 75, 'drawings'], ['Services', 60], ['Quality', 90]] },
      { id: 'safety', title: 'Design hazard review', priority: 2, after: 'layout', rules: ['osh'], evidence: 'Hazard register', gates: [['Design', 30], ['Quality', 120], ['Quality', 30], ['Project office', 30]] },
      { id: 'coordinate', title: 'Coordinate the disciplines', priority: 3, after: ['structure', 'services'], rules: ['info'], evidence: 'Clash list closed', gates: [['Structures', 30], ['Design', 20, 'drawings'], ['Design', 60], ['Services', 60]] },
      { id: 'submit', title: 'Client acceptance and permit package', priority: 3, after: ['coordinate', 'safety'], rules: ['building', 'info'], evidence: 'Acceptance note and submission receipt', gates: [['Quality', 60], ['Project office', 120], ['Project office', 60], ['Client', 120]] },
    ] },
];

const BLOCKS = [5, 10, 15, 30, 60, 120, 240, 480]; // minutes
export const sech = (x) => 1 / Math.cosh(x);

// form = { people: {dept: n}, units: {field: n}, minutes: {'task.gate': n}, hoursPerDay, timesConfirmedBy, rulesCheckedBy }
// Returns what is still missing (it counts down to zero), warnings, and tasks ready for plan().
export function build(templateId, form = {}) {
  const t = TEMPLATES.find((x) => x.id === templateId); if (!t) return { missing: [{ field: 'template', label: 'Choose a project' }], warnings: [], tasks: null };
  const missing = [], warnings = [], ok = (v) => Number.isFinite(v) && v > 0;
  for (const d of t.departments) if (!ok(form.people?.[d]) || !Number.isInteger(form.people[d])) missing.push({ field: `people.${d}`, label: `People in ${d}` });
  for (const [k, label] of t.units) if (!ok(form.units?.[k])) missing.push({ field: `units.${k}`, label });
  if (!ok(form.hoursPerDay)) missing.push({ field: 'hoursPerDay', label: 'Working hours per day' });
  if (missing.length) return { missing, warnings, tasks: null, template: t };
  if (form.hoursPerDay > 10) warnings.push('More than 10 working hours a day is above the usual legal limit in Uganda. Check before planning.');
  else if (form.hoursPerDay > 8) warnings.push('More than 8 working hours a day counts as overtime.');
  if (!form.timesConfirmedBy) warnings.push('Times are samples. Ask a team lead to confirm them.');
  if (!form.rulesCheckedBy) warnings.push('Nobody has checked the rules yet. Name a qualified person before live use.');
  if (form.units.height > 6) warnings.push('Over 6 metres: designs must carry a registered structural engineer’s stamp, with calculations.');
  const mins = {}, need = {}; let longest = 0;
  for (const k of t.tasks) k.gates.forEach(([d, m, u], g) => { // people in a department share the gate
    const total = (form.minutes?.[`${k.id}.${g}`] ?? m) * (u ? form.units[u] : 1), v = u ? total / form.people[d] : total;
    mins[`${k.id}.${g}`] = v; need[d] = (need[d] ?? 0) + v; longest = Math.max(longest, v);
  });
  const blockMinutes = BLOCKS.find((b) => longest <= 12 * b);
  if (!blockMinutes) return { missing: [{ field: 'units', label: 'One step takes over 96 hours. Add people or split the project' }], warnings, tasks: null, template: t };
  const tasks = t.tasks.map((k) => ({ id: k.id, title: k.title, priority: k.priority, after: k.after ?? null, step: 0, remaining: 0,
    gates: k.gates.map(([dept], g) => ({ dept, blocks: Math.min(12, Math.max(1, Math.ceil(mins[`${k.id}.${g}`] / blockMinutes - 1e-9))) })) }));
  return { missing, warnings, tasks, template: t, blockMinutes, minutesNeeded: need };
}

// Operations spring. k = hours a department needs / hours it has until the plan finishes. spring = sech(k / PI), the user's framework gauge.
// The spring is a display gauge. The planner does not use it. k near 1 means no slack; spare time is the measured "room".
export function capacity(built, planResult) {
  const span = planResult.finish * built.blockMinutes;
  return Object.entries(built.minutesNeeded).map(([dept, m]) => { const k = m / span; return { dept, hours: m / 60, k, room: Math.max(0, 1 - k), spring: sech(k / Math.PI) }; }).sort((a, b) => b.k - a.k);
}
