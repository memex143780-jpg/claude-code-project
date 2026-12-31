// Notifications. Phone builds hand every reminder to the operating system (works with the app closed and after a restart).
// In a browser tab reminders run while the page is open.
import { planNotifs, nid } from './core.js';
import { S, LS } from './store.js';
export const Cap = globalThis.Capacitor, native = !!Cap?.isNativePlatform?.(), LN = native ? Cap.Plugins.LocalNotifications : null, ios = Cap?.getPlatform?.() === 'ios';
export const plan = (from = Date.now(), days = 7) => planNotifs(S.st, S.cfg, from, days, S.cfg.lang);
export const TONES = { soft: ['هادئة', 'Soft'], bell: ['جرس', 'Bell'], ping: ['نبضة', 'Ping'], silent: ['صامتة', 'Silent'] };
const F = { soft: [[523, 0], [659, .18], [784, .36]], bell: [[880, 0], [880, .5]], ping: [[1175, 0], [1175, .12]] }; let ac;
export function tone(k = S.cfg.tone) { if (!F[k]) return; try { ac ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); ac.resume(); for (const [f, t] of F[k]) { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.25, s + .02); g.gain.exponentialRampToValueAtTime(.001, s + 1.1); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + 1.2); } } catch { } }
let ad; export async function adhan() { const f = S.cfg.adhanFile; if (!f) return tone('bell'); try { const u = await S.files.url(f); ad?.pause(); ad = new Audio(u); await ad.play(); } catch { tone('bell'); } }
export const stopAdhan = () => ad?.pause();
let showFn = () => { }, last = Date.now(); export const setShow = f => showFn = f;
export async function state() { if (native) { const p = await LN.checkPermissions(); let ex = 'granted'; try { ex = (await LN.checkExactNotificationSetting()).exact_alarm; } catch { } return { kind: 'native', perm: p.display, exact: ex, pending: (await LN.getPending()).notifications.length }; } return { kind: 'web', perm: typeof Notification === 'undefined' ? 'unsupported' : Notification.permission }; }
export async function ask() { if (native) { const r = await LN.requestPermissions(); await reschedule(true); return r.display; } if (typeof Notification === 'undefined') return 'unsupported'; try { return await Notification.requestPermission(); } catch { return 'denied'; } }
export const exactSettings = () => LN?.changeExactNotificationSetting();
const chan = n => n.type === 'prayer' ? (n.sound === 'adhan' ? 'adhan' : n.sound === 'text' ? 'silent' : 'prayer') : 'tone-' + S.cfg.tone;
async function channels() {
  if (ios || !LN) return; const T = (a, e) => S.cfg.lang === 'ar' ? a : e, c = (id, name, sound, importance = 4) => LN.createChannel({ id, name, importance, visibility: 1, vibration: true, ...(sound ? { sound } : {}) });
  await c('adhan', T('الأذان', 'Adhan'), 'adhan.wav', 5); await c('prayer', T('مواقيت الصلاة', 'Prayer times'), 'bell.wav', 5); await c('silent', T('تنبيه نصي', 'Text only'), 'silent.wav', 3);
  for (const k of ['soft', 'bell', 'ping']) await c('tone-' + k, T('التذكيرات: ', 'Reminders: ') + TONES[k][S.cfg.lang === 'ar' ? 0 : 1], k + '.wav'); await c('tone-silent', T('التذكيرات: صامتة', 'Reminders: silent'), 'silent.wav', 3);
}
let tm, sig = ''; const LIMIT = ios ? 63 : 200;
export function reschedule(now) { if (!native) return; clearTimeout(tm); return new Promise(r => { tm = setTimeout(async () => { try { await push(); } catch (e) { console.error('schedule', e); } r(); }, now ? 0 : 800); }); }
async function push() {
  if ((await LN.checkPermissions()).display !== 'granted') return; await channels();
  const l = plan(Date.now() + 1500, 14).slice(0, LIMIT), s = JSON.stringify(l) + S.cfg.tone; if (s === sig) return;
  const old = (await LN.getPending()).notifications; if (old.length) await LN.cancel({ notifications: old.map(n => ({ id: n.id })) });
  let exact = true; if (!ios) try { exact = (await LN.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch { } // asking for exact alarms without the permission would open system settings on every save
  const snd = c => ({ adhan: 'adhan.wav', prayer: 'bell.wav', silent: undefined, 'tone-silent': undefined })[c] ?? (c.startsWith('tone-') && c !== 'tone-silent' ? c.slice(5) + '.wav' : undefined);
  const ns = l.map(n => { const c = chan(n); return { id: nid(n.key), title: n.title, body: n.body || ' ', isExactNotification: exact, schedule: { at: new Date(n.at), allowWhileIdle: true }, channelId: c, sound: ios ? snd(c) : undefined, actionTypeId: n.ref && n.date ? 'DO' : 'INFO', extra: n }; });
  // iOS keeps 64 pending at most: the last slot asks the user to reopen the app before reminders run out
  if (l.length === LIMIT) { const e = l.at(-1).at + 6e4; ns.push({ id: 7, title: 'LifeOS', body: S.cfg.lang === 'ar' ? 'افتح التطبيق لتجديد التذكيرات القادمة' : 'Open the app to load your next reminders', isExactNotification: exact, schedule: { at: new Date(e), allowWhileIdle: true }, channelId: 'tone-soft', actionTypeId: 'INFO', extra: { key: 'renew', type: 'brief' } }); }
  if (ns.length) await LN.schedule({ notifications: ns }); sig = s;
}
export async function start(act) {
  if (native) {
    const T = (a, e) => S.cfg.lang === 'ar' ? a : e;
    await LN.registerActionTypes({ types: [{ id: 'DO', actions: [{ id: 'done', title: T('تم', 'Done') }, { id: 'snooze', title: T('بعد 10 دقائق', 'In 10 min') }] }, { id: 'INFO', actions: [{ id: 'snooze', title: T('بعد 10 دقائق', 'In 10 min') }] }] });
    await LN.addListener('localNotificationActionPerformed', a => act(a.actionId, a.notification.extra || {}));
    Cap.Plugins.App?.addListener('appStateChange', s => { if (s.isActive) reschedule(); }); await reschedule(true);
  }
  setInterval(tick, 10000); document.addEventListener('visibilitychange', () => document.hidden || tick());
}
function tick() {
  const n = Date.now(), l = plan(last, 2).filter(x => x.at <= n); last = n; if (native) return;
  for (const x of l.slice(-5)) { if (x.at < n - 36e5) continue; showFn(x); x.sound === 'adhan' ? adhan() : x.sound !== 'text' && tone(); try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) new Notification(x.title, { body: x.body, tag: x.key }); } catch { } }
}
export const seen = { has: k => (LS.get('lifeos-seen') || []).includes(k), add(ks) { LS.set('lifeos-seen', [...new Set([...(LS.get('lifeos-seen') || []), ...ks])].slice(-600)); } };
export async function testIn(sec) { const T = (a, e) => S.cfg.lang === 'ar' ? a : e, at = Date.now() + sec * 1e3; if (native) { await channels(); await LN.schedule({ notifications: [{ id: 42, title: 'LifeOS', body: T('الإشعارات تعمل والتطبيق مغلق', 'Notifications work with the app closed'), schedule: { at: new Date(at), allowWhileIdle: true }, channelId: 'tone-soft', extra: { key: 'test', type: 'brief' } }] }); } else setTimeout(() => { showFn({ key: 'test', type: 'brief', at, title: 'LifeOS', body: T('هذا تنبيه تجريبي داخل الصفحة', 'This is a test reminder in the page') }); tone(); }, sec * 1e3); }
