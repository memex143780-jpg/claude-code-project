// بيانات المستخدم (محلية بالكامل) + تحميل محتوى data.json
const USER_KEY = 'ihya:user';
const DRAFT_KEY = 'ihya:content';

const blank = () => ({ v: 1, status: {}, fav: {}, notes: {}, wird: { date: '', done: [], tasks: null }, last: null, prefs: {} });
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { document.dispatchEvent(new CustomEvent('storage-failed')); return false; }
}

function clean(raw) {
  const b = blank();
  if (!isObj(raw)) return b;
  for (const k of ['status', 'fav', 'notes', 'prefs']) if (isObj(raw[k])) b[k] = raw[k];
  for (const k in b.notes) if (typeof b.notes[k] !== 'string') delete b.notes[k];
  if (typeof raw.last === 'string') b.last = raw.last;
  if (isObj(raw.wird)) {
    b.wird.date = String(raw.wird.date || '');
    if (Array.isArray(raw.wird.done)) b.wird.done = raw.wird.done;
    if (Array.isArray(raw.wird.tasks)) b.wird.tasks = raw.wird.tasks.filter((x) => isObj(x) && x.id && typeof x.text === 'string');
  }
  return b;
}

export let user = clean(read(USER_KEY));
export const save = () => write(USER_KEY, user);

// مزامنة بين النوافذ المفتوحة حتى لا تمحو نافذة ما كتبته أخرى
addEventListener('storage', (e) => { if (e.key === USER_KEY) user = clean(read(USER_KEY)); });

/* ---------- الحالة والمفضلة والملاحظات ---------- */
export const statusOf = (id) => user.status[id] || '';
export const isDone = (id) => user.status[id] === 'done';
export function setStatus(id, s) {
  if (s) user.status[id] = s; else delete user.status[id];
  user.last = id;
  save();
}
export function toggleFav(id) {
  if (user.fav[id]) delete user.fav[id]; else user.fav[id] = Date.now();
  save();
  return !!user.fav[id];
}
export function setNote(id, text) {
  if (text.trim()) user.notes[id] = text; else delete user.notes[id];
  return save();
}
export function setLast(id) { user.last = id; save(); }
export function setPref(k, v) { user.prefs[k] = v; save(); }

/* ---------- الورد اليومي ---------- */
export function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
export function wird() {
  if (user.wird.date !== today()) { user.wird.date = today(); user.wird.done = []; save(); }
  return { tasks: user.wird.tasks || content.dailyTasks, done: user.wird.done };
}
export function toggleWird(id) {
  const { done } = wird();
  const i = done.indexOf(id);
  if (i < 0) done.push(id); else done.splice(i, 1);
  save();
}
export function setWirdTasks(tasks) { user.wird.tasks = tasks; save(); }

/* ---------- النسخة الاحتياطية ---------- */
export const exportUser = () => ({ app: 'ihya', ...user });
export function importUser(raw) {
  if (!isObj(raw) || raw.app !== 'ihya') return false;
  user = clean(raw);
  return save();
}
export function resetUser() { const { prefs } = user; user = blank(); user.prefs = prefs; save(); }

/* ---------- المحتوى ---------- */
export const TYPES = ['milestone', 'goal', 'material', 'lecture', 'book', 'article', 'lesson', 'qa'];
export const AUDIENCES = ['general', 'youth', 'scholars', 'educators'];
export const LINK_KINDS = ['read', 'download', 'watch', 'listen', 'open'];

export let content = null;
export let isDraft = false;
let published = null;
let index = new Map();

// يفحص الملف ويعيد قائمة أخطاء {key, where}
export function validate(d) {
  if (!isObj(d) || !Array.isArray(d.items)) return [{ key: 'err_items', where: '' }];
  const errors = [];
  if (!isObj(d.project) || !Array.isArray(d.project.sections)) errors.push({ key: 'err_project', where: '' });
  const seen = new Set();
  d.items.forEach((it, i) => {
    const where = `#${i + 1} ${isObj(it) ? it.id || it.title || '' : ''}`;
    if (!isObj(it) || typeof it.id !== 'string' || !/^[\w-]+$/.test(it.id)) errors.push({ key: 'err_id', where });
    else if (seen.has(it.id)) errors.push({ key: 'err_dup', where });
    else seen.add(it.id);
    if (isObj(it) && (typeof it.title !== 'string' || !it.title.trim())) errors.push({ key: 'err_title', where });
    if (isObj(it) && !TYPES.includes(it.type)) errors.push({ key: 'err_type', where });
  });
  return errors;
}

// يكمل الحقول الناقصة حتى لا يتعطل العرض بسبب تعديل يدوي
export function complete(d) {
  const arr = (x) => (Array.isArray(x) ? x : []);
  d.site = { title: 'إحياء منهاج النبوة', tagline: '', mission: '', ...d.site };
  d.dailyTasks = arr(d.dailyTasks);
  d.quickSearches = arr(d.quickSearches);
  d.programs = arr(d.programs);
  d.materials = { summary: '', ...d.materials };
  d.project.milestones = { title: '', ...d.project.milestones };
  d.project.milestones.tabs = arr(d.project.milestones.tabs);
  d.project.goals = { id: 'goals', title: '', ...d.project.goals };
  for (const it of d.items) {
    it.summary = typeof it.summary === 'string' ? it.summary : '';
    it.audience = arr(it.audience);
    it.tags = arr(it.tags).map(String);
    it.links = arr(it.links).filter((l) => isObj(l) && LINK_KINDS.includes(l.kind));
  }
  return d;
}

function use(d) {
  content = d;
  index = new Map(d.items.map((i) => [i.id, i]));
}

export async function loadContent() {
  const res = await fetch('data.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('data.json ' + res.status);
  published = await res.json();
  const errors = validate(published);
  if (errors.length) throw new Error('data.json: ' + errors.slice(0, 3).map((e) => e.key + ' ' + e.where).join(', '));
  complete(published);
  const draft = read(DRAFT_KEY);
  // بعد نشر الملف المصدَّر تتطابق النسختان فتُحذف المسودة تلقائيًا
  if (draft && !validate(draft).length && JSON.stringify(draft) !== JSON.stringify(published)) {
    isDraft = true;
    use(complete(draft));
  } else {
    if (draft) localStorage.removeItem(DRAFT_KEY);
    use(published);
  }
}
export function saveContent(d, keepDate) {
  if (!keepDate) d.updated = today();
  if (!write(DRAFT_KEY, d)) return false;
  isDraft = true;
  use(d);
  return true;
}
export function discardDraft() {
  localStorage.removeItem(DRAFT_KEY);
  isDraft = false;
  use(published);
}

export const get = (id) => index.get(id);
export const ofType = (t) => content.items.filter((i) => i.type === t);
export const inGroup = (g) => content.items.filter((i) => i.group === g);

// العناصر المجاورة التي ينتقل بينها القارئ في صفحة العنصر
export function siblings(it) {
  if (it.group) return inGroup(it.group);
  if (it.type === 'lesson') return ofType('lesson').filter((x) => x.program === it.program);
  if (it.type === 'lecture' && it.series) return ofType('lecture').filter((x) => x.series === it.series);
  return ofType(it.type);
}

const COUNTED = ['milestone', 'goal', 'material'];
export const counted = () => content.items.filter((i) => COUNTED.includes(i.type));
export function progress(items) {
  const done = items.filter((i) => isDone(i.id)).length;
  return { done, total: items.length, pct: items.length ? Math.round((done / items.length) * 100) : 0 };
}

// آخر عنصر فُتح إن لم يُنجز، وإلا فأول عنصر غير منجز بعده
export function resumeItem() {
  const last = user.last && get(user.last);
  if (last && !isDone(last.id)) return last;
  if (last) {
    const s = siblings(last);
    const next = s.slice(s.indexOf(last) + 1).find((i) => !isDone(i.id));
    if (next) return next;
  }
  return counted().find((i) => !isDone(i.id)) || null;
}

// يستعمل رابط المادة المرتبطة إن لم يكن للعنصر رابط خاص
export function linksOf(it) {
  const ref = it.ref && get(it.ref);
  return it.links.map((l) => ({
    kind: l.kind,
    url: safeUrl(l.url) || (ref && safeUrl((ref.links.find((r) => r.kind === l.kind) || {}).url)) || '',
  }));
}
export function safeUrl(u) {
  if (typeof u !== 'string' || !u.trim()) return '';
  try { return /^https?:$/.test(new URL(u.trim()).protocol) ? u.trim() : ''; } catch { return ''; }
}
