import { loadI18n, setLang, t, field } from './i18n.js';
import * as S from './store.js';
import { esc, icon, refresh, toast } from './ui.js';
import * as home from './pages/home.js';
import * as project from './pages/project.js';
import * as lists from './pages/lists.js';
import * as search from './pages/search.js';
import * as settings from './pages/settings.js';
import * as admin from './pages/admin.js';

const pages = { '': home, project, search, settings, admin, materials: lists.materials, programs: lists.programs, books: lists.books, media: lists.media, saved: lists.saved, item: lists.item, more: lists.more };
const MAIN = ['', 'project', 'materials', 'search', 'more'];
const SIDE = ['', 'project', 'materials', 'programs', 'books', 'media', 'search', 'saved', 'admin', 'settings'];
const main = document.getElementById('main');
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- التنقل ---------- */
let page = home;
let currentHash = null;
let viaLink = false;
const scrolls = new Map();
const openKeys = new Set();

function parse() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  let parts = path.split('/');
  try { parts = parts.map(decodeURIComponent); } catch { /* رابط تالف: يُستعمل كما هو */ }
  return { name: parts[0], args: parts.slice(1), params: new URLSearchParams(query) };
}
function drawNav() {
  const link = (k, short) => `<li><a href="#/${k}" data-nav="${k}">${icon(k || 'home')}<span>${t((short === true && ['project', 'materials'].includes(k) ? 'short_' : 'nav_') + (k || 'home'))}</span></a></li>`;
  document.getElementById('nav').innerHTML = `<a class="brand" href="#/"><img src="assets/icons/icon.svg" alt="" width="36" height="36"><b lang="ar">${esc(field(S.content.site, 'title'))}</b></a><ul class="side">${SIDE.map(link).join('')}</ul><ul class="tabbar">${MAIN.map((k) => link(k, true)).join('')}</ul>`;
  document.getElementById('nav').setAttribute('aria-label', t('nav'));
  document.getElementById('skip').textContent = t('skip');
}
function markNav(name) {
  const key = name === 'item' ? { material: 'materials', lesson: 'programs', book: 'books', lecture: 'media', qa: 'search', article: 'search' }[S.get(parse().args[0])?.type] || 'project' : name;
  $$('[data-nav]').forEach((a) => {
    const k = a.dataset.nav;
    const on = k === key || (k === 'more' && !MAIN.includes(key));
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
function route({ keep = false } = {}) {
  const { name, args, params } = parse();
  page = pages[name] || lists.item;
  const restoring = !viaLink;
  main.innerHTML = page.render(args, params);
  document.body.classList.toggle('draft', S.isDraft);
  main.className = 'p-' + (name || 'home');
  if (restoring || keep) $$('details[data-key]', main).forEach((d) => { if (openKeys.has(d.dataset.key)) d.open = true; });
  document.title = `${page.title(args)} · ${S.content.site.title}`;
  markNav(name);
  installSlot();
  if (keep) return;
  const y = restoring ? scrolls.get(location.hash) : undefined;
  scrollTo(0, y || 0);
  page.after?.(args, y !== undefined);
  if (currentHash !== null) main.querySelector('h1')?.focus({ preventScroll: true });
  currentHash = location.hash;
  viaLink = false;
}
history.scrollRestoration = 'manual';
addEventListener('scroll', () => { if (location.hash === currentHash) scrolls.set(currentHash, scrollY); }, { passive: true });
main.addEventListener('toggle', (e) => {
  const k = e.target.dataset?.key;
  if (k) openKeys[e.target.open ? 'add' : 'delete'](k);
  // فتح عنصر يجعله نقطة «أكمل من حيث توقفت»
  if (k?.startsWith('i:') && e.target.open) S.setLast(k.slice(2));
}, true);

/* ---------- الأوامر ---------- */
const actions = {
  done(el) {
    const { id } = el.dataset;
    S.setStatus(id, S.isDone(id) ? '' : 'done');
    refresh();
  },
  status(el) { S.setStatus(el.dataset.id, el.dataset.v); refresh(); },
  fav(el) { toast(t(S.toggleFav(el.dataset.id) ? 'fav_on' : 'fav_off')); refresh(); },
  async share(el) {
    const it = S.get(el.dataset.id);
    const url = location.href.split('#')[0] + '#/item/' + it.id;
    const data = { title: field(it, 'title'), text: field(it, 'title'), url };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(url);
      toast(t('copied'));
    } catch (e) { if (e.name !== 'AbortError') prompt(t('share'), url); }
  },
  pref(el) {
    const { k, v } = el.dataset;
    S.setPref(k, v);
    applyPrefs();
    if (k === 'lang') drawNav();
    route({ keep: true });
    document.querySelector(`[data-act="pref"][data-k="${k}"][data-v="${v}"]`)?.focus();
  },
  async install() {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    installSlot();
  },
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a) {
    if (a.id === 'skip') { e.preventDefault(); main.focus(); return; }
    viaLink = true;
    if (a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  (page.actions?.[el.dataset.act] || actions[el.dataset.act])?.(el);
});
document.addEventListener('submit', (e) => {
  const fn = page.forms?.[e.target.dataset.form];
  if (fn) { e.preventDefault(); fn(e.target); }
});
document.addEventListener('input', (e) => {
  const id = e.target.dataset?.note;
  if (id) {
    const ok = S.setNote(id, e.target.value);
    $$(`[data-saved="${id}"]`).forEach((x) => { x.textContent = ok ? t('note_saved') : ''; });
  } else page.input?.(e.target);
});
document.addEventListener('keydown', (e) => {
  const tab = e.target.closest?.('[role=tab]');
  if (!tab || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const all = $$('[role=tab]', tab.parentElement);
  const fwd = (e.key === 'ArrowLeft') === (document.documentElement.dir === 'rtl');
  const next = all[(all.indexOf(tab) + (fwd ? 1 : all.length - 1)) % all.length];
  next.click();
  if (next.isConnected) next.focus();
});
document.addEventListener('storage-failed', () => toast(t('storage_failed')));

/* ---------- المظهر والتثبيت ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)');
function applyPrefs() {
  const p = S.user.prefs;
  const r = document.documentElement;
  r.dataset.theme = p.theme || (dark.matches ? 'night' : 'light');
  r.dataset.font = p.font || 'm';
  setLang(p.lang || 'ar');
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(r).getPropertyValue('--bg').trim();
}

let installEvent = null;
function installSlot() {
  const slot = document.getElementById('install-slot');
  if (slot) slot.innerHTML = installEvent ? `<button class="btn wide" data-act="install">${icon('download')}<span>${t('install_btn')}</span></button>` : '';
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; installSlot(); });
addEventListener('appinstalled', () => { installEvent = null; installSlot(); });

/* ---------- البدء ---------- */
try {
  await Promise.all([loadI18n(), S.loadContent()]);
  applyPrefs();
  drawNav();
  route();
  addEventListener('hashchange', () => route());
  dark.addEventListener('change', applyPrefs);
} catch (e) {
  console.error(e);
  main.innerHTML = `<div class="empty"><h1>تعذّر تحميل المحتوى</h1><p>تحقق من الاتصال ثم أعد المحاولة. وإن كنت عدّلت data.json أو i18n.json يدويًا فتأكد من صحة الملف.</p><p dir="ltr"><code>${esc(e.message)}</code></p><p><button class="btn pri">إعادة المحاولة</button></p></div>`;
  main.querySelector('button').onclick = () => location.reload();
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
