// Local-first store. Every change is written to IndexedDB immediately, then synced if an account is connected.
import { merge, ds } from './core.js';
import * as CF from '../config.js';
const { SUPABASE_URL, SUPABASE_ANON_KEY } = CF, back = CF.WEB_URL ? 'redirect_to=' + encodeURIComponent(CF.WEB_URL) : ''; // without it the link opens the domain's root page

const CATS = [['study', 'الدراسة والتعليم', 'Study', '#2f6fed', 'study'], ['work', 'العمل', 'Work', '#475569', 'work'], ['sport', 'الرياضة', 'Sport', '#e2552f', 'sport'], ['sleep', 'النوم', 'Sleep', '#5b4fc4', 'sleep'], ['worship', 'الصلاة والعبادات', 'Prayer & worship', '#0e8a6d', 'worship'], ['quran', 'القرآن والحفظ والمراجعة', 'Qurʾan', '#157347', 'quran'], ['read', 'القراءة', 'Reading', '#b45309', 'read'], ['courses', 'الدروس والدورات', 'Courses', '#0891b2', 'courses'], ['food', 'التغذية والوجبات', 'Food', '#d97706', 'meal'], ['family', 'العائلة', 'Family', '#db2777', 'family'], ['social', 'الحياة الاجتماعية', 'Social', '#c026d3', 'social'], ['hobby', 'الهوايات', 'Hobbies', '#7c3aed', 'hobby'], ['rest', 'الراحة والاستشفاء', 'Rest', '#0d9488', 'rest'], ['chores', 'الأعمال المنزلية', 'Chores', '#92703a', 'chores'], ['personal', 'المهام الشخصية', 'Personal', '#334eac', 'personal'], ['project', 'المشاريع', 'Projects', '#be123c', 'project'], ['health', 'الصحة والعناية اليومية', 'Health', '#16a34a', 'health']];
export const CITIES = [['مكة المكرمة', 'Makkah', 21.4225, 39.8262, 'Asia/Riyadh', 'UmmAlQura'], ['المدينة المنورة', 'Madinah', 24.4686, 39.6142, 'Asia/Riyadh', 'UmmAlQura'], ['الرياض', 'Riyadh', 24.7136, 46.6753, 'Asia/Riyadh', 'UmmAlQura'], ['جدة', 'Jeddah', 21.5433, 39.1728, 'Asia/Riyadh', 'UmmAlQura'], ['الدمام', 'Dammam', 26.4207, 50.0888, 'Asia/Riyadh', 'UmmAlQura'], ['أبها', 'Abha', 18.2164, 42.5053, 'Asia/Riyadh', 'UmmAlQura'], ['صنعاء', 'Sanaa', 15.3694, 44.191, 'Asia/Aden', 'UmmAlQura'], ['عدن', 'Aden', 12.7855, 45.0187, 'Asia/Aden', 'UmmAlQura'], ['تعز', 'Taiz', 13.5795, 44.0209, 'Asia/Aden', 'UmmAlQura'], ['دبي', 'Dubai', 25.2048, 55.2708, 'Asia/Dubai', 'Dubai'], ['أبوظبي', 'Abu Dhabi', 24.4539, 54.3773, 'Asia/Dubai', 'Dubai'], ['الدوحة', 'Doha', 25.2854, 51.531, 'Asia/Qatar', 'Qatar'], ['الكويت', 'Kuwait City', 29.3759, 47.9774, 'Asia/Kuwait', 'Kuwait'], ['المنامة', 'Manama', 26.2285, 50.586, 'Asia/Bahrain', 'UmmAlQura'], ['مسقط', 'Muscat', 23.588, 58.3829, 'Asia/Muscat', 'MuslimWorldLeague'], ['بغداد', 'Baghdad', 33.3152, 44.3661, 'Asia/Baghdad', 'MuslimWorldLeague'], ['عمّان', 'Amman', 31.9454, 35.9284, 'Asia/Amman', 'MuslimWorldLeague'], ['القدس', 'Jerusalem', 31.7683, 35.2137, 'Asia/Jerusalem', 'Egyptian'], ['غزة', 'Gaza', 31.5017, 34.4668, 'Asia/Gaza', 'Egyptian'], ['بيروت', 'Beirut', 33.8938, 35.5018, 'Asia/Beirut', 'Egyptian'], ['دمشق', 'Damascus', 33.5138, 36.2765, 'Asia/Damascus', 'Egyptian'], ['القاهرة', 'Cairo', 30.0444, 31.2357, 'Africa/Cairo', 'Egyptian'], ['الإسكندرية', 'Alexandria', 31.2001, 29.9187, 'Africa/Cairo', 'Egyptian'], ['الخرطوم', 'Khartoum', 15.5007, 32.5599, 'Africa/Khartoum', 'Egyptian'], ['طرابلس', 'Tripoli', 32.8872, 13.1913, 'Africa/Tripoli', 'Egyptian'], ['تونس', 'Tunis', 36.8065, 10.1815, 'Africa/Tunis', 'MuslimWorldLeague'], ['الجزائر', 'Algiers', 36.7538, 3.0588, 'Africa/Algiers', 'MuslimWorldLeague'], ['الدار البيضاء', 'Casablanca', 33.5731, -7.5898, 'Africa/Casablanca', 'MuslimWorldLeague'], ['نواكشوط', 'Nouakchott', 18.0735, -15.9582, 'Africa/Nouakchott', 'MuslimWorldLeague'], ['مقديشو', 'Mogadishu', 2.0469, 45.3182, 'Africa/Mogadishu', 'MuslimWorldLeague'], ['إسطنبول', 'Istanbul', 41.0082, 28.9784, 'Europe/Istanbul', 'Turkey'], ['أنقرة', 'Ankara', 39.9334, 32.8597, 'Europe/Istanbul', 'Turkey'], ['بورصة', 'Bursa', 40.1885, 29.061, 'Europe/Istanbul', 'Turkey'], ['كراتشي', 'Karachi', 24.8607, 67.0011, 'Asia/Karachi', 'Karachi'], ['دلهي', 'Delhi', 28.7041, 77.1025, 'Asia/Kolkata', 'Karachi'], ['دكا', 'Dhaka', 23.8103, 90.4125, 'Asia/Dhaka', 'Karachi'], ['جاكرتا', 'Jakarta', -6.2088, 106.8456, 'Asia/Jakarta', 'Singapore'], ['كوالالمبور', 'Kuala Lumpur', 3.139, 101.6869, 'Asia/Kuala_Lumpur', 'Singapore'], ['لندن', 'London', 51.5074, -0.1278, 'Europe/London', 'MuslimWorldLeague'], ['باريس', 'Paris', 48.8566, 2.3522, 'Europe/Paris', 'MuslimWorldLeague'], ['برلين', 'Berlin', 52.52, 13.405, 'Europe/Berlin', 'MuslimWorldLeague'], ['ستوكهولم', 'Stockholm', 59.3293, 18.0686, 'Europe/Stockholm', 'MuslimWorldLeague'], ['نيويورك', 'New York', 40.7128, -74.006, 'America/New_York', 'NorthAmerica'], ['شيكاغو', 'Chicago', 41.8781, -87.6298, 'America/Chicago', 'NorthAmerica'], ['لوس أنجلوس', 'Los Angeles', 34.0522, -118.2437, 'America/Los_Angeles', 'NorthAmerica'], ['تورونتو', 'Toronto', 43.6532, -79.3832, 'America/Toronto', 'NorthAmerica']].map(([ar, en, lat, lng, tz, method]) => ({ ar, en, lat, lng, tz, method }));
export const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = ds(new Date());
const H = (id, name, en, icon, kind, n, unit, unitEn, times, x = {}) => ({ id, name, en, icon, health: true, kind, unit, unitEn, times, tg: [{ from: '0000-00-00', n }], step: 1, ...x });
const SEED = {
  cats: CATS.map(([id, name, en, color, icon], o) => ({ id, name, en, color, icon, o })),
  habits: [H('fruit', 'تناول الفاكهة', 'Eat fruit', 'apple', 'fruit', 2, 'مرات', 'times', ['16:00'], { fav: ['تفاح', 'موز', 'برتقال', 'تمر'] }), H('water', 'شرب الماء', 'Drink water', 'water', 'water', 2000, 'مل', 'ml', ['10:00', '13:00', '16:00', '19:00'], { step: 250 }), H('meals', 'الوجبات', 'Meals', 'meal', 'meal', 3, 'وجبات', 'meals', ['08:00', '14:00', '20:00']), H('veg', 'تناول الخضراوات', 'Eat vegetables', 'veg', 'veg', 2, 'حصص', 'servings', ['14:00'], { paused: true }), H('walk', 'المشي', 'Walk', 'walk', 'walk', 30, 'دقيقة', 'min', ['17:30'], { step: 10 }), H('stretch', 'التمدد', 'Stretch', 'stretch', 'stretch', 1, 'مرة', 'time', ['07:30'], { paused: true }), H('sit', 'الراحة من الجلوس', 'Break from sitting', 'sit', 'sit', 4, 'مرات', 'times', ['10:30', '12:00', '15:00', '17:00'], { paused: true }), H('care', 'العناية الشخصية', 'Personal care', 'care', 'care', 1, 'مرة', 'time', ['21:30'], { paused: true })],
  tpls: [
    { id: 't-work', name: 'يوم عمل', en: 'Work day', kind: 'day', items: [['work', 'عمل مركز', 'Deep work', '09:00', 120], ['work', 'بريد واجتماعات', 'Email and meetings', '11:15', 60], ['food', 'الغداء', 'Lunch', '14:00', 40], ['work', 'متابعة المهام', 'Follow-ups', '14:45', 60], ['sport', 'رياضة', 'Exercise', '18:30', 45], ['family', 'وقت العائلة', 'Family time', '20:00', 60]] },
    { id: 't-study', name: 'يوم دراسة', en: 'Study day', kind: 'day', items: [['study', 'مذاكرة: الجلسة الأولى', 'Study block 1', '08:30', 90], ['rest', 'استراحة', 'Break', '10:00', 20], ['study', 'مذاكرة: الجلسة الثانية', 'Study block 2', '10:20', 90], ['study', 'حل تمارين', 'Exercises', '16:15', 60], ['read', 'مراجعة سريعة', 'Quick review', '20:00', 40]] },
    { id: 't-off', name: 'عطلة', en: 'Day off', kind: 'day', items: [['family', 'فطور مع العائلة', 'Family breakfast', '10:00', 60], ['hobby', 'هواية', 'Hobby', '11:15', 60], ['social', 'زيارة أو نزهة', 'Visit or outing', '16:15', 90], ['rest', 'راحة', 'Rest', '20:30', 60]] },
    { id: 't-travel', name: 'سفر', en: 'Travel', kind: 'day', items: [['personal', 'تجهيز الحقيبة والوثائق', 'Pack bag and documents', '08:00', 45], ['personal', 'التنقل', 'In transit', '10:00', 120], ['rest', 'وصول وراحة', 'Arrive and rest', '14:00', 60]] },
    { id: 't-ramadan', name: 'رمضان', en: 'Ramadan', kind: 'day', items: [['food', 'السحور', 'Suhoor', 'fajr-60', 40], ['quran', 'ورد القرآن بعد الفجر', 'Qurʾan after Fajr', 'fajr+25', 45], ['work', 'عمل أو دراسة', 'Work or study', '10:00', 120], ['rest', 'قيلولة', 'Nap', 'dhuhr+30', 40], ['food', 'الإفطار', 'Iftar', 'maghrib+20', 40], ['worship', 'التراويح', 'Taraweeh', 'isha+20', 75]] }].map(t => ({ ...t, items: t.items.map(([cat, title, en, at, dur]) => ({ cat, title, en, at, dur })) }))
};
const city0 = CITIES.find(c => c.tz === TZ) || CITIES[0];
export const DEF = { id: 'main', lang: 'ar', theme: 'auto', accent: '#2447d6', cal: 'g', hijri: 'umalqura', hijriAdj: 0, ws: 6, h12: false, wake: '06:00', sleep: '23:00', buffer: 10, prayBlock: 20, method: city0.method, asr: 'std', highLat: 'auto', tune: {}, pray: {}, loc: { name: city0.ar, en: city0.en, lat: city0.lat, lng: city0.lng, tz: city0.tz, guess: true }, autoLoc: false, dnd: { on: false, from: '23:00', to: '06:00', prayer: true, med: true }, nOff: [], morning: '07:00', evening: '21:30', wakeN: false, sleepN: false, medNag: true, tone: 'soft', rem: [10], comp: 'auto', game: true, home: ['sky', 'next', 'health', 'plan', 'late', 'habits', 'goals', 'occ'], homeOff: [], healthHide: [], dayTypes: {}, occHide: false };

let idb = null; const M = new Map(), subs = new Set(); let cache = null, undo = null, mode = 'local', status = 'local', remote = null, busy = false, again = false;
const k2 = (c, id) => c + '~' + id;
const rq = r => new Promise((y, n) => { r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
const LS = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
export { LS };
export async function open(name = 'lifeos') {
  try {
    const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { r.result.createObjectStore('r'); r.result.createObjectStore('f'); };
    idb = await Promise.race([rq(r), new Promise((_, n) => setTimeout(() => n(new Error('idb timeout')), 4000))]); const t = idb.transaction('r').objectStore('r'), [ks, vs] = await Promise.all([rq(t.getAllKeys()), rq(t.getAll())]);
    ks.forEach((k, i) => M.set(k, vs[i]));
  } catch (e) { idb = null; const o = LS.get('lifeos-fallback') || {}; for (const k in o) M.set(k, o[k]); }
  for (const c in SEED) for (const r of SEED[c]) if (!M.has(k2(c, r.id))) M.set(k2(c, r.id), { r: { ...r, _t: 0 }, s: 0 });
  // habit history starts on the day the app is first opened
  if (!LS.get('lifeos-first')) LS.set('lifeos-first', ds(new Date()));
  if (!LS.get('lifeos-ts')) LS.set('lifeos-ts', Date.now());
  cache = null;
}
export const persistent = () => !!idb || (() => { try { localStorage.setItem('_p', '1'); return true; } catch { return false; } })();
let fbT; const put = (k, v) => { M.set(k, v); if (idb) { const t = idb.transaction('r', 'readwrite'); t.objectStore('r').put(v, k); t.onerror = () => S.err?.(t.error); } else { clearTimeout(fbT); fbT = setTimeout(() => LS.set('lifeos-fallback', Object.fromEntries(M)), 50); } };
const emit = () => { cache = null; subs.forEach(f => f()); };
let lastT = 0; const now = () => lastT = Math.max(Date.now(), lastT + 1);
export const S = {
  on: f => (subs.add(f), () => subs.delete(f)), err: null,
  get(c, id) { const x = M.get(k2(c, id)); return x && !x.r._d ? x.r : null; },
  all(c) { const p = c + '~', r = []; for (const [k, v] of M) if (k.startsWith(p) && !v.r._d) r.push(v.r); return r; },
  put(c, rec, quiet) { const id = rec.id ||= uid(), k = k2(c, id), old = M.get(k); undo?.push([k, old && structuredClone(old)]); const r = JSON.parse(JSON.stringify({ ...rec, _t: now() })); put(k, { r, s: old?.s || 0 }); if (!quiet) this.flush(); return r; },
  del(c, id) { const k = k2(c, id), old = M.get(k); if (!old) return; undo?.push([k, structuredClone(old)]); put(k, { r: { id, _d: 1, _t: now() }, s: old.s || 0 }); this.flush(); },
  flush() { if (!undo) { emit(); sync(); } },
  // group writes: one render, one undo step
  tx(f) { undo = []; let u; try { f(); } finally { u = undo; undo = null; } emit(); sync(); return () => { for (const [k, o] of u.reverse()) { const c = M.get(k); if (o) put(k, { r: { ...o.r, _t: now(), ...(o.r.e ? { e: Object.fromEntries(Object.entries({ ...Object.fromEntries(Object.keys(c?.r.e || {}).map(x => [x, { v: null }])), ...o.r.e }).map(([x, v]) => [x, JSON.stringify(v) === JSON.stringify(c?.r.e?.[x]) ? v : { ...v, t: now() }])) } : {}) }, s: o.s }); else put(k, { r: { id: k.split('~')[1], _d: 1, _t: now() }, s: 0 }); } emit(); sync(); }; },
  get cfg() { return cfgOf(); },
  setCfg(p) { this.put('cfg', { ...cfgOf(), ...p, id: 'main' }); },
  log(d, key, v, x) { const l = this.get('logs', d) || { id: d, e: {} }; this.put('logs', { ...l, e: { ...l.e, [key]: { v, t: now(), at: Date.now(), ...x } } }); },
  get st() {
    if (cache) return cache; const first = LS.get('lifeos-first') || today, L = {}; for (const l of this.all('logs')) L[l.id] = l;
    // the habit clock starts at the first recorded day or the install day, whichever is earlier
    const d0 = [first, ...Object.keys(L)].sort()[0];
    return cache = { acts: this.all('acts'), cats: this.all('cats').sort((a, b) => (a.o ?? 99) - (b.o ?? 99)), habits: this.all('habits').map(h => ({ ...h, tg: h.tg.map(t => t.from === '0000-00-00' ? { ...t, from: d0 } : t) })).sort((a, b) => (a.o ?? 50) - (b.o ?? 50)), meds: this.all('meds'), goals: this.all('goals'), notes: this.all('notes'), tpls: this.all('tpls'), plans: this.all('plans'), reviews: this.all('reviews'), snz: this.all('snz'), logs: L };
  },
  dump(secret) { return { app: 'LifeOS', v: 1, at: new Date().toISOString(), records: [...M].filter(([, v]) => v.r._t > 0).map(([k, v]) => ({ k, r: v.r })) }; },
  async restore(j, replace) { if (j?.app !== 'LifeOS' || !Array.isArray(j.records)) throw new Error('format'); const ok = j.records.filter(x => typeof x.k === 'string' && /^[a-z]+~[\w.:@+-]+$/i.test(x.k) && x.r && typeof x.r === 'object'); return this.tx(() => { if (replace) for (const [k, v] of M) if (v.r._t > 0 && !v.r._d) { const [c, ...i] = k.split('~'); this.del(c, i.join('~')); } for (const { k, r } of ok) { if (r._d) continue; const [c, ...i] = k.split('~'); this.put(c, { ...r, id: i.join('~') }); } }); },
  async wipe() { if (remote?.wipe) await remote.wipe([...M.keys()]); M.clear(); if (idb) { const t = idb.transaction(['r', 'f'], 'readwrite'); t.objectStore('r').clear(); t.objectStore('f').clear(); await new Promise(y => t.oncomplete = y); } for (const k of Object.keys(localStorage)) if (k.startsWith('lifeos')) localStorage.removeItem(k); },
  sync: () => ({ mode, status }), files: { async put(f) { const id = uid(); if (assets) { try { const a = await assets.upload(f); return { id: a.id, name: f.name, type: f.type, size: f.size, cloud: 1 }; } catch (e) { S.err?.(e); } } if (!idb) throw new Error('no storage'); await rq(idb.transaction('f', 'readwrite').objectStore('f').put(f, id)); return { id, name: f.name, type: f.type, size: f.size }; }, async url(f) { if (f.cloud) return '/_blob/' + f.id; if (!idb) return null; const b = await rq(idb.transaction('f').objectStore('f').get(f.id)); return b ? URL.createObjectURL(b) : null; } }
};
let assets = null;
let cfgSrc, cfgVal; function cfgOf() { const r = M.get('cfg~main')?.r; if (r !== cfgSrc || !cfgVal) { cfgSrc = r; cfgVal = { ...DEF, ...(r && !r._d ? r : {}) }; } return cfgVal; }
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- sync engine: last write wins per record, per tick inside day logs ---------- */
function absorb(k, r) { if (!r || typeof r !== 'object' || typeof r._t !== 'number') return false; const cur = M.get(k), m = merge(cur?.r, r); if (cur && m === cur.r) { if (cur.s < r._t) put(k, { r: cur.r, s: r._t }); return false; } const same = m === r; put(k, { r: same ? r : { ...m, _t: Math.max(cur?.r._t || 0, r._t) + (JSON.stringify(m.e) === JSON.stringify(r.e) ? 0 : 1) }, s: r._t }); return true; }
export async function sync() {
  if (!remote?.ready) return; if (busy) { again = true; return; } busy = true; let fail = 0; status = 'syncing'; onSync();
  do { again = false; for (const [k, v] of [...M]) if (v.r._t > (v.s || 0)) { try { await remote.push(k, v.r); const c = M.get(k); if (c) put(k, { r: c.r, s: v.r._t }); } catch (e) { fail = e; break; } } } while (again && !fail);
  busy = false; status = fail ? (navigator.onLine === false ? 'offline' : 'error') : 'synced'; if (fail) { S.lastErr = fail; clearTimeout(rt); rt = setTimeout(sync, 15000); } onSync();
}
let rt; export let onSync = () => { }; export const setOnSync = f => onSync = f;
function attach(r, m) { remote = r; mode = m; }

// 1) claude.ai: private per-viewer storage of the published page
export async function connectClaude() {
  const C = globalThis.claude; if (!C?.use) return false;
  const [db, user, as] = await Promise.all([C.use('db'), C.use('user'), C.use('assets')]); assets = as; if (!db || !user) return false; const id = await user.id(); if (!id) return false;
  const col = db.collection('data/users/' + id), R = { ready: false, push: (k, r) => col.doc(k).set(r), wipe: async ks => { for (const k of ks) if (M.get(k)?.s) await col.doc(k).delete(); } }; attach(R, 'claude'); status = 'syncing'; onSync();
  col.onSnapshot(s => { let ch = false; for (const c of s.docChanges()) if (c.type !== 'removed' && !c.doc.metadata.hasPendingWrites) ch = absorb(c.doc.id, JSON.parse(JSON.stringify(c.doc.data()))) || ch; if (ch) emit(); if (!s.metadata.fromCache) R.ready = true; if (R.ready) sync(); }, e => { R.ready = false; status = 'error'; S.lastErr = e; onSync(); });
  return true;
}
// 2) phone / self-hosted: e-mail accounts on your own Supabase project
export const accounts = { on: !!(SUPABASE_URL && SUPABASE_ANON_KEY), url: SUPABASE_URL, key: SUPABASE_ANON_KEY, get user() { return LS.get('lifeos-auth')?.user || null; } };
async function api(p, o = {}, auth = true) {
  let a = LS.get('lifeos-auth'); if (auth && a && a.exp < Date.now() + 6e4) { a = keep(await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: a.refresh } }, false)); }
  const r = await fetch(accounts.url + p, { ...o, body: o.body && JSON.stringify(o.body), headers: { apikey: accounts.key, 'Content-Type': 'application/json', Authorization: 'Bearer ' + (auth && a ? a.token : accounts.key), ...o.headers } });
  const t = await r.text(), j = t ? JSON.parse(t) : null; if (!r.ok) throw Object.assign(new Error(j?.msg || j?.error_description || j?.message || r.statusText), { status: r.status }); return j;
}
const keep = j => { if (!j?.access_token) return null; const a = { token: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1e3, user: { id: j.user.id, email: j.user.email } }; LS.set('lifeos-auth', a); return a; };
export async function signIn(email, password, create) { const j = await api(create ? '/auth/v1/signup?' + back : '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }, false); const a = keep(j); if (a) { await connectSupabase(); return 'in'; } return 'confirm'; }
export const resetPw = email => api('/auth/v1/recover?' + back, { method: 'POST', body: { email } }, false);
// e-mail links (confirm address, reset password) come back with a session in the address bar
export async function fromLink() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!accounts.on || !(q.has('access_token') || q.has('error_description'))) return null;
  history.replaceState(null, '', location.pathname + location.search); if (q.has('error_description')) return { error: q.get('error_description') };
  const token = q.get('access_token'), r = await fetch(accounts.url + '/auth/v1/user', { headers: { apikey: accounts.key, Authorization: 'Bearer ' + token } }); if (!r.ok) return { error: 'expired' };
  keep({ access_token: token, refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') || 3600, user: await r.json() }); return { type: q.get('type') };
}
export const setPassword = password => api('/auth/v1/user', { method: 'PUT', body: { password } });
export async function signOut() { try { await api('/auth/v1/logout', { method: 'POST' }); } catch { } localStorage.removeItem('lifeos-auth'); clearInterval(poll); remote = null; mode = status = 'local'; onSync(); }
export async function deleteAccount() { await api('/rest/v1/rpc/delete_me', { method: 'POST', body: {} }); localStorage.removeItem('lifeos-auth'); clearInterval(poll); remote = null; mode = status = 'local'; }
let poll, wired, goNow; export async function connectSupabase() {
  if (!accounts.on || !accounts.user) return false; const uidv = accounts.user.id, ck = 'lifeos-cursor-' + uidv;
  const pull = async () => { let ch = false; for (; ;) { const cur = LS.get(ck) || 0, rows = await api(`/rest/v1/records?select=key,data,seq&seq=gt.${cur}&order=seq.asc&limit=500`); for (const x of rows) { ch = absorb(x.key, x.data) || ch; LS.set(ck, x.seq); } if (rows.length < 500) break; } if (ch) emit(); };
  const R = { ready: false, push: (k, r) => api('/rest/v1/records?on_conflict=user_id,key', { method: 'POST', body: { user_id: uidv, key: k, data: r, t: r._t }, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }), wipe: () => api('/rest/v1/records?user_id=eq.' + uidv, { method: 'DELETE' }) }; attach(R, 'supabase'); status = 'syncing'; onSync();
  const go = async () => { try { await pull(); R.ready = true; await sync(); } catch (e) { S.lastErr = e; status = navigator.onLine === false ? 'offline' : 'error'; onSync(); if (e.status === 401 || e.status === 400) R.ready = false; } };
  await go(); clearInterval(poll); poll = setInterval(go, 60000); if (!wired) { wired = true; const again = () => accounts.user && document.visibilityState === 'visible' && goNow?.(); addEventListener('online', again); document.addEventListener('visibilitychange', again); } goNow = go; return true;
}
