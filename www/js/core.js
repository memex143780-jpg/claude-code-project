// LifeOS core: pure logic, no DOM. Everything here is unit-tested in tests/core.test.mjs
import * as A from '../vendor/adhan.js';

/* ---------- dates (local calendar strings 'YYYY-MM-DD', minutes since midnight) ---------- */
export const pad = n => String(n).padStart(2, '0');
export const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return ds(d); };
export const diffDays = (a, b) => Math.round((D(b) - D(a)) / 864e5);
export const dow = s => D(s).getDay();
export const mm = t => { if (t == null || t === '') return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
export const range = (a, b) => { const r = []; for (let d = a; d <= b; d = addDays(d, 1)) r.push(d); return r; };
export const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return ds(new Date(y, m, 0, 12)); };
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1, 12); return ds(d).slice(0, 7); };
export const weekStart = (s, ws = 6) => addDays(s, -((dow(s) - ws + 7) % 7));
export const atLocal = (s, min) => { const d = D(s); d.setHours(0, 0, 0, 0); d.setMinutes(min); return d.getTime(); };

/* ---------- Hijri ---------- */
const HV = { umalqura: 'islamic-umalqura', civil: 'islamic-civil', tbla: 'islamic-tbla' };
const hf = {}, hc = new Map();
export function hijri(s, cfg = {}) {
  const v = HV[cfg.hijri] || HV.umalqura, adj = cfg.hijriAdj || 0, k = v + adj + s;
  let r = hc.get(k); if (r) return r;
  hf[v] ||= new Intl.DateTimeFormat('en-u-nu-latn-ca-' + v, { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const [y, m, d] = addDays(s, adj).split('-').map(Number), o = {};
  for (const p of hf[v].formatToParts(new Date(Date.UTC(y, m - 1, d, 12)))) o[p.type] = p.value;
  r = { y: +o.year || parseInt(o.relatedYear), m: +o.month, d: +o.day };
  if (hc.size > 8000) hc.clear(); hc.set(k, r); return r;
}
// first Gregorian day of a Hijri month / any Hijri date -> Gregorian. Day 30 of a 29-day month returns null.
export function fromHijri(y, m, d, cfg = {}) {
  while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
  const jd = Math.floor((11 * y + 3) / 30) + 354 * y + 30 * m - Math.floor((m - 1) / 2) + d + 1948440 - 385;
  const g = ds(new Date((jd - 2440587.5) * 864e5 + 432e5));
  for (const o of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const c = addDays(g, o), h = hijri(c, cfg); if (h.y === y && h.m === m && h.d === d) return c; }
  return null;
}
export const hijriMonthDays = (y, m, cfg) => { const a = fromHijri(y, m, 1, cfg), b = fromHijri(y, m + 1, 1, cfg); return range(a, addDays(b, -1)); };
export const HM = {
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
  en: ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʿban', 'Ramadan', 'Shawwal', 'Dhu al-Qaʿda', 'Dhu al-Hijja'] };
export const OCC = [[1, 1, 'رأس السنة الهجرية', 'Hijri new year'], [1, 9, 'تاسوعاء', 'Tasuʿa'], [1, 10, 'عاشوراء', 'Ashura'], [9, 1, 'أول رمضان', 'Ramadan begins'], [9, 21, 'بداية العشر الأواخر', 'Last ten nights begin'], [10, 1, 'عيد الفطر', 'Eid al-Fitr'], [12, 1, 'أول عشر ذي الحجة', 'First ten of Dhu al-Hijja'], [12, 9, 'يوم عرفة', 'Day of Arafah'], [12, 10, 'عيد الأضحى', 'Eid al-Adha'], [12, 11, 'أيام التشريق', 'Tashreeq days']];
export const occasionsOn = (s, cfg) => { const h = hijri(s, cfg); return OCC.filter(o => o[0] === h.m && o[1] === h.d).map(o => ({ ar: o[2], en: o[3] })); };
export function nextOccasions(s, cfg, n = 6) {
  const h = hijri(s, cfg), r = [];
  for (let y = h.y; y <= h.y + 1; y++) for (const o of OCC) { const g = fromHijri(y, o[0], o[1], cfg); if (g && g >= s) r.push({ date: g, ar: o[2], en: o[3], days: diffDays(s, g), h: { y, m: o[0], d: o[1] } }); }
  return r.sort((a, b) => a.days - b.days).slice(0, n);
}

/* ---------- prayer times ---------- */
export const PR = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const METHODS = { UmmAlQura: ['أم القرى', 'Umm al-Qura'], MuslimWorldLeague: ['رابطة العالم الإسلامي', 'Muslim World League'], Egyptian: ['الهيئة المصرية', 'Egyptian Authority'], Turkey: ['ديانت – تركيا', 'Diyanet, Turkey'], Karachi: ['كراتشي', 'Karachi'], Dubai: ['دبي', 'Dubai'], Kuwait: ['الكويت', 'Kuwait'], Qatar: ['قطر', 'Qatar'], NorthAmerica: ['أمريكا الشمالية ISNA', 'ISNA'], MoonsightingCommittee: ['لجنة رؤية الهلال', 'Moonsighting Committee'], Singapore: ['سنغافورة', 'Singapore'], Tehran: ['طهران', 'Tehran'] };
const zf = {};
export function tzMin(date, tz) {
  zf[tz] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const [h, m] = zf[tz].format(date).split(':').map(Number); return h * 60 + m;
}
const pc = new Map();
export function prayers(s, cfg) {
  const L = cfg.loc; if (!L) return null;
  const k = [s, L.lat, L.lng, L.tz, cfg.method, cfg.asr, cfg.highLat, cfg.hijriAdj, cfg.hijri, JSON.stringify(cfg.tune || 0)].join();
  if (pc.has(k)) return pc.get(k);
  const p = A.CalculationMethod[cfg.method in METHODS ? cfg.method : 'MuslimWorldLeague']();
  p.madhab = cfg.asr === 'hanafi' ? A.Madhab.Hanafi : A.Madhab.Shafi;
  const c = new A.Coordinates(L.lat, L.lng);
  p.highLatitudeRule = cfg.highLat && cfg.highLat !== 'auto' ? cfg.highLat : A.HighLatitudeRule.recommended(c);
  p.polarCircleResolution = A.PolarCircleResolution.AqrabBalad;
  // Umm al-Qura uses 120 minutes after Maghrib for Isha during Ramadan
  if (cfg.method === 'UmmAlQura' && hijri(s, cfg).m === 9) p.ishaInterval = 120;
  const t = new A.PrayerTimes(c, D(s), p), r = { at: {}, m: {} };
  for (const n of PR) { const d = new Date(+t[n] + ((cfg.tune || {})[n] || 0) * 6e4); r.at[n] = +d; r.m[n] = tzMin(d, L.tz); }
  if (r.m.isha < r.m.maghrib) r.late = true; // after midnight in far north
  if (pc.size > 900) pc.clear(); pc.set(k, r); return r;
}
export function nextPrayer(now, cfg) {
  if (!cfg.loc) return null;
  const today = ds(new Date(now));
  for (const s of [addDays(today, -1), today, addDays(today, 1), addDays(today, 2)]) { const p = prayers(s, cfg); for (const n of PR) if (n !== 'sunrise' && p.at[n] > now) return { name: n, at: p.at[n], date: s, m: p.m[n] }; }
}

/* ---------- activities & recurrence ---------- */
export const ST = ['todo', 'doing', 'done', 'postponed', 'cancelled'];
export function occursOn(a, s, cfg) {
  if (!a.date || s < a.date) return false;
  const r = a.rep; if (!r || !r.type || r.type === 'none') return a.date === s;
  if (r.until && s > r.until) return false;
  const n = Math.max(1, +r.every || 1);
  if (r.type === 'daily') return diffDays(a.date, s) % n === 0;
  if (r.type === 'weekly') { const days = r.days?.length ? r.days : [dow(a.date)]; return days.includes(dow(s)) && (diffDays(weekStart(a.date, 0), weekStart(s, 0)) / 7) % n === 0; }
  if (r.cal === 'h') {
    const h0 = hijri(a.date, cfg), h = hijri(s, cfg);
    // day 30 falls back to the last day of a 29-day month
    const same = h.d === h0.d || (h0.d === 30 && h.d === 29 && hijri(addDays(s, 1), cfg).d === 1);
    if (!same) return false;
    return r.type === 'monthly' ? ((h.y - h0.y) * 12 + h.m - h0.m) % n === 0 : h.m === h0.m && (h.y - h0.y) % n === 0;
  }
  const g0 = D(a.date), g = D(s), last = new Date(g.getFullYear(), g.getMonth() + 1, 0).getDate();
  if (g.getDate() !== Math.min(g0.getDate(), last)) return false;
  return r.type === 'monthly' ? ((g.getFullYear() - g0.getFullYear()) * 12 + g.getMonth() - g0.getMonth()) % n === 0 : g.getMonth() === g0.getMonth() && (g.getFullYear() - g0.getFullYear()) % n === 0;
}
export const isRep = a => !!(a.rep && a.rep.type && a.rep.type !== 'none');
export function occ(a, s) {
  const x = isRep(a) ? (a.ex || {})[s] || {} : {};
  const o = { ...a, ...x, id: a.id, date: s, key: a.id + '@' + s, rec: isRep(a) };
  if (isRep(a)) { o.status = x.status || 'todo'; o.subs = (a.subs || []).map((b, i) => ({ ...b, done: !!(x.sd || [])[i] })); }
  o.status ||= 'todo'; o.dur = +o.dur || 30; o.s = mm(o.start); o.e = o.s == null ? null : o.s + o.dur; return o;
}
export const dayActs = (acts, s, cfg) => acts.filter(a => occursOn(a, s, cfg) && !((a.ex || {})[s] || {}).gone).map(a => occ(a, s)).sort((a, b) => (a.s ?? 9999) - (b.s ?? 9999) || (b.prio || 0) - (a.prio || 0));
const live = o => o.status !== 'cancelled' && o.status !== 'postponed';

/* ---------- time blocks, conflicts, gaps ---------- */
export function sleepBlocks(cfg) { const w = mm(cfg.wake), s = mm(cfg.sleep); return s > w ? [[0, w], [s, 1440]] : [[s, w]]; }
export function busy(s, acts, cfg, not) {
  const b = sleepBlocks(cfg).map(([a, e]) => ({ s: a, e, k: 'sleep' }));
  const p = prayers(s, cfg); if (p && cfg.prayBlock !== 0) for (const n of PR) if (n !== 'sunrise') b.push({ s: p.m[n], e: p.m[n] + (cfg.prayBlock ?? 20), k: 'prayer', n });
  for (const o of dayActs(acts, s, cfg)) if (o.s != null && live(o) && o.key !== not && o.id !== not) b.push({ s: o.s - (+o.travel || 0), e: o.e + (+o.travel || 0), k: 'act', o });
  // yesterday's activities that run past midnight
  for (const o of dayActs(acts, addDays(s, -1), cfg)) if (o.s != null && live(o) && o.e > 1440 && o.id !== not) b.push({ s: 0, e: o.e - 1440, k: 'act', o });
  return b.sort((a, c) => a.s - c.s);
}
export function conflicts(s, st, dur, acts, cfg, not, travel = 0) {
  const a = st - travel, e = st + dur + travel, r = busy(s, acts, cfg, not).filter(b => b.s < e && b.e > a);
  if (e > 1440) r.push(...busy(addDays(s, 1), acts, cfg, not).filter(b => b.s < e - 1440 && b.k !== 'sleep' && b.o?.id !== not));
  return r;
}
export function gaps(s, acts, cfg, { from = 0, min = 15, buffer = 0, not } = {}) {
  let c = from; const r = [];
  for (const b of [...busy(s, acts, cfg, not), { s: 1440, e: 1440 }]) {
    const bf = b.k === 'act' ? buffer : 0;
    if (b.s - bf - c >= min) r.push({ s: c, e: b.s - bf });
    c = Math.max(c, b.e + bf);
  }
  return r;
}
export function findSlot(s, dur, acts, cfg, o = {}) {
  const g = gaps(s, acts, cfg, { buffer: cfg.buffer ?? 10, ...o, min: dur });
  if (o.near != null) { let best = null; for (const x of g) { const st = Math.min(Math.max(o.near, x.s), x.e - dur); if (!best || Math.abs(st - o.near) < Math.abs(best - o.near)) best = st; } return best == null ? null : Math.ceil(best / 5) * 5 + dur <= 1440 && g.some(x => x.s <= Math.ceil(best / 5) * 5 && x.e >= Math.ceil(best / 5) * 5 + dur) ? Math.ceil(best / 5) * 5 : best; }
  for (const x of g) { const st = Math.ceil(x.s / 5) * 5; if (st + dur <= x.e) return st; } return null;
}
export const awake = cfg => { const w = mm(cfg.wake), s = mm(cfg.sleep); return s > w ? s - w : 1440 - w + s; };
export function load(s, acts, cfg) { const m = dayActs(acts, s, cfg).filter(o => o.s != null && live(o) && o.cat !== 'sleep').reduce((t, o) => t + o.dur, 0); return { m, pct: Math.round(m / awake(cfg) * 100) }; }
export function dayConflicts(s, acts, cfg) { const r = [], l = dayActs(acts, s, cfg).filter(o => o.s != null && live(o)); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[j].s < l[i].e) r.push([l[i], l[j]]); return r; }

/* ---------- smart rescheduling: returns proposals, never writes ---------- */
// change = {op:'move',id,from,to:{date,start,dur}} | {op:'add',act} | {op:'set',id,from,patch} | {op:'del',id,from}
const sim = (acts, a) => [...acts, a];
const tmp = (d, st, dur) => ({ id: 'tmp' + Math.random(), date: d, start: hm(st), dur, status: 'todo' });
export function bestDay(o, acts, cfg, today, n = 7) { let b = null; for (let i = 1; i <= n; i++) { const d = addDays(today, i), st = findSlot(d, o.dur, acts, cfg, { near: o.s ?? undefined, not: o.key }); if (st == null) continue; const l = load(d, acts, cfg).m; if (!b || l < b.l) b = { d, st, l }; } return b; }
export function missOptions(o, acts, cfg, now) {
  const today = ds(new Date(now)), nm = new Date(now).getHours() * 60 + new Date(now).getMinutes(), r = [];
  const rest = acts.filter(a => a.id !== o.id || isRep(a));
  const mv = (d, st, dur = o.dur) => ({ op: 'move', id: o.id, from: o.date, to: { date: d, start: hm(st), dur } });
  let st = findSlot(today, o.dur, rest, cfg, { from: nm + 5, not: o.key }); if (st != null) r.push({ k: 'later', ch: [mv(today, st)] });
  const tm = addDays(today, 1); st = findSlot(tm, o.dur, rest, cfg, { near: o.s ?? undefined }); if (st != null) r.push({ k: 'tomorrow', ch: [mv(tm, st)] });
  const b = bestDay(o, rest, cfg, today); if (b && b.d !== tm) r.push({ k: 'best', ch: [mv(b.d, b.st)] });
  if (o.dur >= 40) {
    const n = Math.min(4, Math.ceil(o.dur / 30)), part = Math.ceil(o.dur / n / 5) * 5, ch = []; let sm = rest, d = today;
    for (let i = 0; i < n; i++) { let q = null; for (let g = 0; g < 7 && q == null; g++) { d = addDays(d, 1); q = findSlot(d, part, sm, cfg, { near: o.s ?? undefined }); } if (q == null) break; sm = sim(sm, tmp(d, q, part)); ch.push(i ? { op: 'add', act: { ...strip(o), title: `${o.title} (${i + 1}/${n})`, date: d, start: hm(q), dur: part } } : { ...mv(d, q, part), title: `${o.title} (1/${n})` }); }
    if (ch.length === n) r.push({ k: 'spread', ch });
    const c2 = []; sm = rest; const half = Math.ceil(o.dur / 2 / 5) * 5; let c = tm;
    for (let i = 0; i < 2; i++) { const q = findSlot(c, half, sm, cfg, {}); if (q == null) break; sm = sim(sm, tmp(c, q, half)); c2.push(i ? { op: 'add', act: { ...strip(o), title: `${o.title} (2/2)`, date: c, start: hm(q), dur: half } } : { ...mv(c, q, half), title: `${o.title} (1/2)` }); }
    if (c2.length === 2) r.push({ k: 'split', ch: c2 });
  }
  r.push({ k: 'prio', ch: [{ op: 'set', id: o.id, from: o.date, patch: { prio: Math.max(1, (o.prio || 2) - 1) } }] });
  return r;
}
export const strip = o => { const { id, key, rec, s, e, ex, rep, status, startedAt, actual, _t, _d, ...a } = o; return { ...a, status: 'todo', subs: (a.subs || []).map(x => ({ ...x, done: false })) }; };
// Emergency: user is unavailable from now until `until` (minutes); re-plan the rest of today.
export function emergency(acts, cfg, now, until) {
  const today = ds(new Date(now)), nm = new Date(now).getHours() * 60 + new Date(now).getMinutes(), ch = [], keep = [];
  const l = dayActs(acts, today, cfg).filter(o => (o.status === 'todo' || o.status === 'doing') && o.s != null && o.e > nm);
  const mov = l.filter(o => !o.fixed).sort((a, b) => (b.prio || 2) - (a.prio || 2) || (b.imp ? 1 : 0) - (a.imp ? 1 : 0) || a.s - b.s);
  const ids = new Set(mov.map(o => o.key)); let sm = acts.map(a => ids.has(a.id + '@' + today) ? (isRep(a) ? { ...a, ex: { ...(a.ex || {}), [today]: { gone: true } } } : { ...a, date: null }) : a);
  for (const o of mov) {
    if (o.s >= until) { const free = !conflicts(today, o.s, o.dur, sm, cfg, null, +o.travel || 0).length; if (free) { sm = sim(sm, tmp(today, o.s, o.dur)); keep.push(o); continue; } }
    let st = findSlot(today, o.dur, sm, cfg, { from: until }), d = today;
    for (let i = 1; st == null && i <= 7; i++) { d = addDays(today, i); st = findSlot(d, o.dur, sm, cfg, { near: o.s }); }
    if (st == null) continue; sm = sim(sm, tmp(d, st, o.dur)); ch.push({ op: 'move', id: o.id, from: today, to: { date: d, start: hm(st), dur: o.dur } });
  }
  return { ch, keep, fixed: l.filter(o => o.fixed) };
}
export function overdue(acts, cfg, now, back = 14) {
  const t = ds(new Date(now)), nm = new Date(now).getHours() * 60 + new Date(now).getMinutes(), r = [];
  for (let i = back; i >= 0; i--) { const s = addDays(t, -i); for (const o of dayActs(acts, s, cfg)) if ((o.status === 'todo' || o.status === 'doing') && (i > 0 || (o.e != null && o.e < nm))) r.push(o); } return r;
}
export function compensate(acts, cfg, now) { // auto-compensation: one proposal covering all missed, non-repeating-daily items
  let sm = acts; const t = ds(new Date(now)), ch = [], left = [];
  for (const o of overdue(acts, cfg, now, 7).sort((a, b) => (b.prio || 2) - (a.prio || 2))) {
    if (o.rec && o.rep.type === 'daily') continue; // tomorrow's repeat already covers it
    let done = false; sm = sm.filter(a => a.id !== o.id || isRep(a));
    for (let i = 1; i <= 7 && !done; i++) { const d = addDays(t, i); if (load(d, sm, cfg).pct > 75) continue; const st = findSlot(d, o.dur, sm, cfg, { near: o.s ?? undefined }); if (st != null) { sm = sim(sm, tmp(d, st, o.dur)); ch.push({ op: 'move', id: o.id, from: o.date, to: { date: d, start: hm(st), dur: o.dur } }); done = true; } }
    if (!done) left.push(o);
  } return { ch, left };
}
// Validate a change list against the calendar. Returns changes tagged with their conflicts.
export function checkChanges(ch, acts, cfg) {
  // lift every item being moved or removed first, so swaps are judged against the final layout
  let sm = acts.map(x => { for (const c of ch) if (c.id === x.id && (c.op === 'move' && !x.fixed || c.op === 'del')) x = isRep(x) && c.from ? { ...x, ex: { ...(x.ex || {}), [c.from]: { gone: true } } } : { ...x, date: null }; return x; });
  return ch.map(c => {
    const src = c.id && acts.find(a => a.id === c.id); if (c.id && !src) return { ...c, bad: 'missing' };
    const t = c.op === 'add' ? c.act : c.op === 'move' ? { ...src, ...c.to } : null; if (!t || !t.date || !t.start) return { ...c, con: [] };
    if (!/^\d{4}-\d\d-\d\d$/.test(t.date) || !/^\d\d:\d\d$/.test(t.start) || !(t.dur > 0)) return { ...c, bad: 'format' };
    if (c.op === 'move' && src.fixed) return { ...c, bad: 'fixed' };
    const con = conflicts(t.date, mm(t.start), +t.dur, sm, cfg, c.op === 'move' ? (isRep(src) ? src.id + '@' + c.from : src.id) : null, +t.travel || 0);
    sm = sim(sm, tmp(t.date, mm(t.start), +t.dur)); return { ...c, con };
  });
}

/* ---------- habits, medicines, logs ---------- */
export const target = (h, s) => { let r = null; for (const t of h.tg || []) if (t.from <= s && (!r || t.from >= r.from)) r = t; return r; };
export const due = (h, s) => { const t = target(h, s); return !!t && !h.paused && (h.per === 'week' || !t.days?.length || t.days.includes(dow(s))); };
export const val = (logs, s, k) => logs[s]?.e?.[k]?.v ?? null;
export const hv = (logs, s, h) => +val(logs, s, 'h:' + h.id) || 0;
export const hitOn = (h, logs, s) => { const t = target(h, s); return !!t && hv(logs, s, h) >= t.n; };
export const weekSum = (h, logs, s, ws) => { const a = weekStart(s, ws); return range(a, addDays(a, 6)).reduce((x, d) => x + hv(logs, d, h), 0); };
export function streak(h, logs, today, ws = 6) {
  let n = 0, best = 0, run = 0; const first = (h.tg || []).map(t => t.from).sort()[0]; if (!first) return { n, best };
  if (h.per === 'week') { for (let w = weekStart(first, ws); w <= today; w = addDays(w, 7)) { const ok = weekSum(h, logs, w, ws) >= (target(h, addDays(w, 6)) || target(h, today)).n; if (ok) best = Math.max(best, ++run); else if (addDays(w, 6) < today) run = 0; } return { n: run, best }; }
  for (const d of range(first, today)) { const t = target(h, d); if (t.days?.length && !t.days.includes(dow(d))) continue; if (hv(logs, d, h) >= t.n) best = Math.max(best, ++run); else if (d < today) run = 0; } return { n: run, best };
}
export function adherence(h, logs, a, b) { const first = (h.tg || []).map(t => t.from).sort()[0]; let q = 0, k = 0; if (!first) return { pct: null, k, q }; for (const d of range(a < first ? first : a, b)) { const t = target(h, d); if (!t || (h.per !== 'week' && t.days?.length && !t.days.includes(dow(d)))) continue; if (h.per === 'week') { q += t.n / 7; k += Math.min(hv(logs, d, h), t.n); } else { q++; if (hv(logs, d, h) >= t.n) k++; } } return { pct: q ? Math.min(100, Math.round(k / q * 100)) : null, k, q: Math.round(q) }; }
export function breaks(h, logs, today, n = 60) { const c = [0, 0, 0, 0, 0, 0, 0], first = (h.tg || []).map(t => t.from).sort()[0]; if (!first || h.per === 'week') return null; for (const d of range(addDays(today, -n) < first ? first : addDays(today, -n), addDays(today, -1))) if (due({ ...h, paused: false }, d) && !hitOn(h, logs, d)) c[dow(d)]++; const m = Math.max(...c); return m > 1 ? { day: c.indexOf(m), n: m, all: c } : null; }
export const medOn = (m, s) => !m.paused && (!m.start || s >= m.start) && (!m.end || s <= m.end) && (!m.days?.length || m.days.includes(dow(s)));
export const doses = (meds, logs, s, now = Date.now()) => meds.filter(m => medOn(m, s)).flatMap(m => (m.times || []).map(t => { const l = logs[s]?.e?.['m:' + m.id + ':' + t]; return { m, t, k: 'm:' + m.id + ':' + t, st: l?.v || (atLocal(s, mm(t)) + 36e5 < now ? 'late' : atLocal(s, mm(t)) <= now ? 'due' : 'next'), at: l?.at }; })).sort((a, b) => a.t < b.t ? -1 : 1);
export function medAdh(m, logs, a, b, now) { let q = 0, k = 0; for (const d of range(a, b)) for (const x of doses([{ ...m, paused: false }], logs, d, now)) { if (x.st === 'next' || x.st === 'due') continue; q++; if (x.st === 'taken') k++; } return { q, k, pct: q ? Math.round(k / q * 100) : null }; }
export function healthDay(st, s, now, cfg = {}) {
  const hide = cfg.healthHide || [], hs = st.habits.filter(h => h.health && due(h, s) && !hide.includes(h.kind || h.id));
  const ds_ = doses(st.meds, st.logs, s, now).filter(d => !hide.includes(d.m.kind)), items = [...hs.map(h => { const t = target(h, s); return Math.min(1, hv(st.logs, s, h) / t.n); }), ...ds_.map(d => d.st === 'taken' ? 1 : 0)];
  return { hs, doses: ds_, pct: items.length ? Math.round(items.reduce((a, b) => a + b, 0) / items.length * 100) : null };
}
// field-level merge so two devices ticking different things on the same day never overwrite each other
export function merge(a, b) {
  if (!a) return b; if (!b) return a; const n = (b._t || 0) > (a._t || 0) ? b : a, o = n === b ? a : b;
  if (n._d || o._d || !(n.e && o.e)) return n;
  const e = { ...o.e }; for (const k in n.e) if (!e[k] || (n.e[k].t || 0) >= (e[k].t || 0)) e[k] = n.e[k]; return { ...n, e };
}

/* ---------- statistics ---------- */
export function stats(st, a, b, cfg, now = Date.now()) {
  const r = { plan: 0, act: 0, n: 0, done: 0, late: 0, cancelled: 0, postponed: 0, cats: {}, days: [] }, today = ds(new Date(now));
  for (const d of range(a, b)) {
    const x = { d, plan: 0, act: 0, n: 0, done: 0 };
    for (const o of dayActs(st.acts, d, cfg)) {
      if (o.status === 'cancelled') { r.cancelled++; continue; } if (o.status === 'postponed') { r.postponed++; continue; }
      const c = r.cats[o.cat || 'personal'] ||= { plan: 0, act: 0, n: 0, done: 0 }; x.n++; c.n++; x.plan += o.dur; c.plan += o.dur;
      if (o.status === 'done') { const v = o.actual ?? o.dur; x.done++; c.done++; x.act += v; c.act += v; }
      else if (d < today) r.late++;
    }
    for (const k of ['plan', 'act', 'n', 'done']) r[k] += x[k]; r.days.push(x);
  }
  r.pct = r.n ? Math.round(r.done / r.n * 100) : null;
  const past = r.days.filter(x => x.done); r.best = past.sort((p, q) => q.done - p.done || q.act - p.act)[0] || null; r.days.sort((p, q) => p.d < q.d ? -1 : 1);
  const w = Array.from({ length: 7 }, () => ({ n: 0, done: 0 })); for (const x of r.days) { w[dow(x.d)].n += x.n; w[dow(x.d)].done += x.done; } r.week = w; return r;
}
export function idle(acts, a, b, cfg) { return range(a, b).reduce((t, d) => t + gaps(d, acts, cfg, { min: 20 }).reduce((x, g) => x + g.e - g.s, 0), 0); }
export const goalPct = (g, acts) => { const l = acts.filter(a => a.goalId === g.id), ms = g.ms || []; let n = ms.length, k = ms.filter(m => m.done).length; for (const a of l) if (isRep(a)) { const x = Object.values(a.ex || {}).filter(e => e.status === 'done').length; if (a.rep.until || g.end) { const e = a.rep.until || g.end; const tot = range(a.date, e < a.date ? a.date : e).filter(d => occursOn(a, d, {})).length; n += tot; k += Math.min(x, tot); } } else { n++; if (a.status === 'done') k++; } return g.pct != null && !n ? g.pct : n ? Math.round(k / n * 100) : 0; };
export function points(st, today, ws = 6) {
  let p = 0, done = 0; const by = {}; const add = (d, n) => { p += n; by[d] = (by[d] || 0) + n; };
  for (const a of st.acts) { if (isRep(a)) { for (const d in a.ex || {}) if (a.ex[d].status === 'done') { done++; add(d, 8 + (a.prio || 2) * 2); } } else if (a.status === 'done') { done++; add(a.date || today, 8 + (a.prio || 2) * 2); } }
  let hd = 0; for (const d in st.logs) for (const k in st.logs[d].e || {}) { const v = st.logs[d].e[k].v; if (k[0] === 'm' && v === 'taken') add(d, 3); if (k[0] === 'h') { const h = st.habits.find(x => 'h:' + x.id === k); if (h && h.per !== 'week' && hitOn(h, st.logs, d)) { hd++; add(d, 5); } } }
  for (const r of st.reviews) if (r.saved) add(r.id.length === 10 ? r.id : r.id + '-01', 10);
  const lv = Math.floor(Math.sqrt(p / 60)) + 1, bs = Math.max(0, ...st.habits.map(h => h.per === 'week' ? 0 : streak(h, st.logs, today, ws).best));
  const wk = weekStart(today, ws), inW = st.acts.reduce((t, a) => t + (isRep(a) ? Object.keys(a.ex || {}).filter(d => d >= wk && d <= today && a.ex[d].status === 'done').length : a.status === 'done' && a.date >= wk && a.date <= today ? 1 : 0), 0), mo = today.slice(0, 7), inM = Object.keys(by).filter(d => d.startsWith(mo)).length;
  return { p, by, lv, from: 60 * (lv - 1) ** 2, to: 60 * lv ** 2, done, hd, bs, ch: [{ k: 'week', v: inW, n: 15 }, { k: 'month', v: inM, n: 20 }], badges: [['first', done >= 1], ['ten', done >= 10], ['hundred', done >= 100], ['week', bs >= 7], ['month', bs >= 30], ['review', st.reviews.filter(r => r.saved).length >= 7], ['goal', st.goals.some(g => (g.ms || []).length + st.acts.filter(a => a.goalId === g.id).length > 0 && goalPct(g, st.acts) === 100)]] };
}

/* ---------- notification plan ---------- */
export const NT = ['act', 'study', 'sport', 'sleep', 'prayer', 'med', 'vit', 'health', 'habit', 'goal', 'late', 'brief'];
const TYPE = { study: 'study', courses: 'study', sport: 'sport', sleep: 'sleep' };
export function inDnd(ms, cfg) { const q = cfg.dnd; if (!q?.on) return false; const m = new Date(ms).getHours() * 60 + new Date(ms).getMinutes(), a = mm(q.from), b = mm(q.to); return a < b ? m >= a && m < b : m >= a || m < b; }
export function planNotifs(st, cfg, from, days = 7, L = 'ar') {
  const r = [], T = (a, e) => L === 'ar' ? a : e, off = cfg.nOff || [], start = ds(new Date(from));
  const push = (at, type, key, title, body, x = {}) => { if (at > from && !off.includes(type) && (!inDnd(at, cfg) || (type === 'prayer' && cfg.dnd.prayer !== false) || (type === 'med' && cfg.dnd.med !== false))) r.push({ at, type, key, title, body, ...x }); };
  const PN = { fajr: T('الفجر', 'Fajr'), dhuhr: T('الظهر', 'Dhuhr'), asr: T('العصر', 'Asr'), maghrib: T('المغرب', 'Maghrib'), isha: T('العشاء', 'Isha') };
  for (let i = -1; i < days; i++) {
    const d = addDays(start, i);
    for (const o of dayActs(st.acts, d, cfg)) {
      if (o.s == null || o.status === 'done' || !live(o)) continue; const ty = TYPE[o.cat] || 'act', t0 = atLocal(d, o.s);
      for (const m of o.rem || []) push(t0 - m * 6e4, ty, `a:${o.key}:${m}`, o.title, m ? T(`يبدأ ${o.start} · بعد ${m} دقيقة`, `Starts ${o.start} · in ${m} min`) : T(`حان الموعد · ${o.start}`, `Now · ${o.start}`), { ref: o.id, date: d });
      for (let n = 1; n <= (+o.nag || 0); n++) push(t0 + n * 5 * 6e4, ty, `a:${o.key}:+${n}`, o.title, T('تذكير متكرر: لم يبدأ بعد', 'Repeat reminder: not started yet'), { ref: o.id, date: d });
      push(atLocal(d, o.e) + 15 * 6e4, 'late', `l:${o.key}`, T(`لم يكتمل: ${o.title}`, `Not finished: ${o.title}`), T('سجّل الإنجاز أو أعد جدولته', 'Mark it done or reschedule'), { ref: o.id, date: d });
    }
    if (cfg.loc) { const p = prayers(d, cfg); for (const n in PN) { const c = { on: true, sound: 'tone', pre: 0, ...(cfg.pray || {})[n] }; if (!c.on) continue; push(p.at[n], 'prayer', `p:${d}:${n}`, T(`حان وقت صلاة ${PN[n]}`, `Time for ${PN[n]}`), `${hm(p.m[n])} · ${cfg.loc.name || ''}`, { sound: c.sound }); if (c.pre) push(p.at[n] - c.pre * 6e4, 'prayer', `pp:${d}:${n}`, T(`${PN[n]} بعد ${c.pre} دقيقة`, `${PN[n]} in ${c.pre} min`), hm(p.m[n]), { sound: 'text' }); } }
    for (const m of st.meds) if (medOn(m, d)) {
      for (const t of m.times || []) { if (val(st.logs, d, `m:${m.id}:${t}`)) continue; const ty = m.kind === 'vit' ? 'vit' : 'med', b = [m.dose, m.instr].filter(Boolean).join(' · '); push(atLocal(d, mm(t)), ty, `m:${m.id}:${d}:${t}`, m.name, b, { ref: m.id, date: d, t }); if (cfg.medNag !== false) push(atLocal(d, mm(t)) + 15 * 6e4, ty, `m:${m.id}:${d}:${t}+`, m.name, T('لم تُسجَّل الجرعة بعد', 'Dose not logged yet'), { ref: m.id, date: d, t }); }
      if (m.end && addDays(d, 3) === m.end) push(atLocal(d, 600), m.kind === 'vit' ? 'vit' : 'med', `me:${m.id}`, m.name, T('تنتهي مدة الاستخدام بعد 3 أيام', 'Course ends in 3 days'), { ref: m.id });
    }
    for (const h of st.habits) if (due(h, d) && !hitOn(h, st.logs, d)) for (const t of h.times || []) push(atLocal(d, mm(t)), h.health ? 'health' : 'habit', `h:${h.id}:${d}:${t}`, L === 'en' && h.en || h.name, T(`الهدف اليوم ${target(h, d).n} ${h.unit || ''}`, `Goal today ${target(h, d).n} ${h.unitEn || h.unit || ''}`), { ref: h.id, date: d });
    for (const g of st.goals) if (g.end && !g.closed) for (const n of [7, 1]) if (addDays(d, n) === g.end) push(atLocal(d, 9 * 60), 'goal', `g:${g.id}:${n}`, g.title, T(`موعد الهدف بعد ${n === 1 ? 'يوم' : '7 أيام'}`, `Goal due in ${n} day${n > 1 ? 's' : ''}`), { ref: g.id });
    if (cfg.morning) { const l = dayActs(st.acts, d, cfg).filter(live); push(atLocal(d, mm(cfg.morning)), 'brief', `b:${d}:m`, T('ملخص الصباح', 'Morning brief'), l.length ? T(`${l.length} نشاط اليوم. الأول: ${l[0].title}`, `${l.length} activities today. First: ${l[0].title}`) : T('لا أنشطة مجدولة اليوم', 'Nothing scheduled today')); }
    if (cfg.evening) push(atLocal(d, mm(cfg.evening)), 'brief', `b:${d}:e`, T('مراجعة المساء', 'Evening review'), T('راجع يومك وخطط للغد', 'Review your day and plan tomorrow'));
    if (cfg.wakeN) push(atLocal(d, mm(cfg.wake)), 'sleep', `s:${d}:w`, T('وقت الاستيقاظ', 'Time to wake up'), '');
    if (cfg.sleepN) { const s = mm(cfg.sleep); push(atLocal(s < mm(cfg.wake) ? addDays(d, 1) : d, s) - 30 * 6e4, 'sleep', `s:${d}:s`, T('النوم بعد 30 دقيقة', 'Bedtime in 30 min'), cfg.sleep); }
  }
  for (const z of st.snz || []) if (z.at > from) r.push({ ...z, key: 'z:' + z.id });
  const seen = new Set(); return r.sort((a, b) => a.at - b.at).filter(x => !seen.has(x.key) && seen.add(x.key));
}
export const nid = k => { let h = 5381; for (let i = 0; i < k.length; i++) h = (h * 33 ^ k.charCodeAt(i)) >>> 0; return h & 0x7fffffff || 1; };

/* ---------- monthly planning ---------- */
export function weeksOf(ym) { const e = monthEnd(ym), r = []; for (let a = ym + '-01'; a <= e; a = addDays(a, 7)) r.push([a, addDays(a, 6) > e ? e : addDays(a, 6)]); return r; }
// place `n` sessions of `dur` per week on the allowed weekdays, avoiding every conflict
export function distribute(g, ym, acts, cfg, today) {
  let sm = acts; const ch = [], miss = [];
  weeksOf(ym).forEach(([a, b], w) => { const days = range(a < today ? today : a, b).filter(d => !g.days?.length || g.days.includes(dow(d))); let k = 0; const step = Math.max(1, days.length / g.per);
    const order = [...new Set([...Array.from({ length: g.per }, (_, i) => days[Math.floor(i * step)]).filter(Boolean), ...days])];
    for (const d of order) { if (k >= g.per) break; const st = findSlot(d, g.dur, sm, cfg, { near: g.at ? mm(g.at) : undefined }); if (st == null || load(d, sm, cfg).pct > 80) continue; sm = sim(sm, tmp(d, st, g.dur)); k++; ch.push({ op: 'add', act: { title: g.weeks?.[w] ? `${g.title}: ${g.weeks[w]}` : g.title, cat: g.cat || 'personal', date: d, start: hm(st), dur: g.dur, prio: 2, goalId: g.goalId || null, planId: g.id } }); }
    if (days.length && k < g.per) miss.push({ w, n: g.per - k }); });
  return { ch: ch.sort((x, y) => x.act.date < y.act.date ? -1 : 1), miss };
}
export function copyMonth(acts, from, to) { const n = d => Math.ceil(+d.slice(8) / 7); return acts.filter(a => !isRep(a) && a.date?.startsWith(from)).map(a => { const t = range(to + '-01', monthEnd(to)).find(d => dow(d) === dow(a.date) && n(d) === n(a.date)); return t && { op: 'add', act: { ...strip(a), date: t } }; }).filter(Boolean); }

/* ---------- interchange ---------- */
export function tzToUtc(y, mo, d, h, mi, tz) { const g = Date.UTC(y, mo - 1, d, h, mi); try { const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }); let t = g; for (let i = 0; i < 2; i++) { const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value; t += g - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); } return t; } catch { return +new Date(y, mo - 1, d, h, mi); } }
const WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export function parseIcs(txt) {
  const L = txt.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), out = []; let e = null, depth = 0;
  const un = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  const dt = (v, p) => { const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/); if (!m) return null; if (!m[4]) return { date: `${m[1]}-${m[2]}-${m[3]}` }; const tz = p.match(/TZID="?([^;:"]+)/)?.[1]; const n = m.slice(1, 6).map(Number); const t = m[6] ? Date.UTC(n[0], n[1] - 1, n[2], n[3], n[4]) : tz ? tzToUtc(...n, tz) : +new Date(n[0], n[1] - 1, n[2], n[3], n[4]); const d = new Date(t); return { date: ds(d), start: pad(d.getHours()) + ':' + pad(d.getMinutes()), t }; };
  for (const l of L) {
    if (l === 'BEGIN:VEVENT') { e = {}; depth = 0; continue; } if (!e) continue;
    if (l === 'END:VEVENT') { if (e.s && e.title) { const a = { title: e.title, desc: e.desc || '', loc: e.loc || '', date: e.s.date, start: e.s.start || null, dur: e.s.t && e.e?.t ? Math.max(5, Math.round((e.e.t - e.s.t) / 6e4)) : 30, uid: e.uid, fixed: !!e.s.start, cat: 'personal', prio: 2, status: 'todo' }; const R = e.r; if (R) { const f = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[R.FREQ]; if (f) { a.rep = { type: f, every: +R.INTERVAL || 1, cal: 'g' }; if (R.BYDAY && f === 'weekly') a.rep.days = R.BYDAY.split(',').map(x => WD.indexOf(x.slice(-2))).filter(x => x >= 0); if (R.UNTIL) a.rep.until = dt(R.UNTIL, '')?.date; if (R.COUNT) { let n = +R.COUNT, d = a.date, g = 0; while (n > 0 && g++ < 4000) { if (occursOn(a, d, {})) n--; if (n > 0) d = addDays(d, 1); } a.rep.until = d; } } } out.push(a); } e = null; continue; }
    if (l.startsWith('BEGIN:')) depth++; if (l.startsWith('END:')) { depth--; continue; } if (depth > 0) continue;
    const i = l.indexOf(':'), k = l.slice(0, i), v = l.slice(i + 1), n = k.split(';')[0];
    if (n === 'SUMMARY') e.title = un(v); else if (n === 'DESCRIPTION') e.desc = un(v); else if (n === 'LOCATION') e.loc = un(v); else if (n === 'UID') e.uid = v; else if (n === 'DTSTART') e.s = dt(v, k); else if (n === 'DTEND') e.e = dt(v, k); else if (n === 'RRULE') e.r = Object.fromEntries(v.split(';').map(x => x.split('=')));
  } return out;
}
export function toIcs(acts, cfg = {}) {
  const esc = s => String(s || '').replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n'), f = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), loc = (d, m) => { const x = new Date(atLocal(d, m)); return ds(x).replace(/-/g, '') + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00'; };
  const fold = l => { let o = '', c = ''; for (const ch of l) { if (new TextEncoder().encode(c + ch).length > 73) { o += c + '\r\n '; c = ''; } c += ch; } return o + c; }, r = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LifeOS//AR', 'CALSCALE:GREGORIAN'];
  for (const a of acts) { if (!a.date || a.status === 'cancelled') continue; const R = a.rep; let dates = [a.date]; const hij = isRep(a) && R.cal === 'h' && /monthly|yearly/.test(R.type); if (hij) dates = range(a.date, addDays(a.date, 1100)).filter(d => occursOn(a, d, cfg));
    dates.forEach((d, i) => { const s = mm(a.start); r.push('BEGIN:VEVENT', 'UID:' + (a.uid || a.id + '@lifeos') + (i ? '-' + i : ''), 'DTSTAMP:' + f(Date.now()), s == null ? 'DTSTART;VALUE=DATE:' + d.replace(/-/g, '') : 'DTSTART:' + loc(d, s)); if (s != null) r.push('DTEND:' + loc(d, s + (+a.dur || 30))); r.push('SUMMARY:' + esc(a.title)); if (a.desc) r.push('DESCRIPTION:' + esc(a.desc)); if (a.loc) r.push('LOCATION:' + esc(a.loc));
      if (isRep(a) && !hij) r.push('RRULE:FREQ=' + R.type.toUpperCase() + (R.every > 1 ? ';INTERVAL=' + R.every : '') + (R.type === 'weekly' && R.days?.length ? ';BYDAY=' + R.days.map(x => WD[x]).join() : '') + (R.until ? ';UNTIL=' + R.until.replace(/-/g, '') + 'T235959' : ''));
      for (const m of s == null ? [] : a.rem || []) r.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(a.title), `TRIGGER:-PT${m}M`, 'END:VALARM'); r.push('END:VEVENT'); }); }
  return [...r, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
export function parseCsv(t) { t = t.replace(/^\ufeff/, ''); const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',', rows = [[]]; let q = false, c = ''; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { rows.at(-1).push(c); c = ''; } else if (x === '\n') { rows.at(-1).push(c.replace(/\r$/, '')); c = ''; rows.push([]); } else c += x; } rows.at(-1).push(c); return rows.filter(r => r.some(x => x.trim())); }
export function csvActs(t) {
  const rows = parseCsv(t); if (!rows.length) return []; const H = { title: /^(title|name|الاسم|العنوان|النشاط|المهمة)$/i, date: /^(date|التاريخ|due)$/i, start: /^(start|time|البداية|الوقت)$/i, end: /^(end|النهاية)$/i, dur: /^(dur|duration|minutes|المدة.*)$/i, cat: /^(cat|category|القسم)$/i, desc: /^(desc|description|notes|الوصف|ملاحظات)$/i }, ix = {};
  rows[0].forEach((h, i) => { for (const k in H) if (H[k].test(h.trim())) ix[k] ??= i; }); if (ix.title == null) return [];
  const nd = v => { v = (v || '').trim(); let m = v.match(/^(\d{4})[-/](\d\d?)[-/](\d\d?)/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`; m = v.match(/^(\d\d?)[-/](\d\d?)[-/](\d{4})/); return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : null; }, nt = v => { const m = (v || '').match(/(\d\d?):(\d\d)\s*([ap]m|[صم])?/i); if (!m) return null; let h = +m[1]; if (/p|م/i.test(m[3] || '') && h < 12) h += 12; if (/^(a|ص)/i.test(m[3] || '') && h === 12) h = 0; return pad(h) + ':' + m[2]; };
  return rows.slice(1).map(r => { const g = k => ix[k] == null ? '' : (r[ix[k]] || '').trim(), s = nt(g('start')), e = nt(g('end')); return { title: g('title'), date: nd(g('date')), start: s, dur: +g('dur') || (s && e ? ((mm(e) - mm(s)) + 1440) % 1440 || 30 : 30), catName: g('cat'), desc: g('desc'), prio: 2, status: 'todo' }; }).filter(a => a.title);
}
