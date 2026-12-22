import { t, lang, field } from './i18n.js';
import * as S from './store.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PATHS = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  project: '<path d="M8 4h8v4h4v8h-4v4H8v-4H4V8h4z"/><path d="m12 9 3 3-3 3-3-3z"/>',
  materials: '<path d="M4 5h6v14H4zM10 5h5v14h-5zM15.5 6l3.5-1 2.5 13-3.7 1z"/>',
  programs: '<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v5c3 2 7 2 10 0v-5M21 9v5"/>',
  books: '<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>',
  media: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  saved: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z"/>',
  admin: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  go: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  note: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12h5"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  listen: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z"/>',
  open: '<path d="M13 4h7v7M20 4l-9 9M17 14v6H4V7h6"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="m8.2 10.8 6.6-3.6M8.2 13.2l6.6 3.6"/>',
};
const ALIAS = { read: 'books', watch: 'media' };
export const icon = (n) => `<svg class="ic ic-${n}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[ALIAS[n] || n]}</svg>`;

// المحتوى عربي؛ نثبت لغته واتجاهه عندما تكون الواجهة بلغة أخرى
export const ca = (o) => (lang === 'ar' ? '' : o && o.tr && o.tr[lang] ? ' dir="auto"' : ' lang="ar" dir="rtl"');
export const tx = (o, k = 'title') => esc(field(o, k));
export const paras = (s) => esc(s).split(/\n+/).filter(Boolean).map((p) => `<p>${p}</p>`).join('');

/* ---------- نجمة التقدم الثمانية ---------- */
const STAR = (() => {
  const p = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 ? 46 * 0.7654 : 46;
    p.push((50 + r * Math.cos(a)).toFixed(2) + ' ' + (50 + r * Math.sin(a)).toFixed(2));
  }
  return 'M' + p.join('L') + 'Z';
})();
export const star = (scope) => {
  const p = S.progress(scopeItems(scope));
  return `<span class="star" data-star="${esc(scope)}" role="img" aria-label="${p.pct}%"><svg viewBox="0 0 100 100" aria-hidden="true"><path class="st-bg" d="${STAR}"/><path class="st-fg" pathLength="100" stroke-dasharray="${p.pct} 101" d="${STAR}"/></svg><b>${p.pct}<small>%</small></b></span>`;
};
export const count = (scope) => {
  const p = S.progress(scopeItems(scope));
  return `<span class="count" data-count="${esc(scope)}">${t('x_of_y', { x: p.done, y: p.total })}</span>`;
};
export const bar = (scope) => `<span class="bar" data-bar="${esc(scope)}" aria-hidden="true"><i style="width:${S.progress(scopeItems(scope)).pct}%"></i></span>`;

// النطاق: all | group:x | type:x | program:x | level:program|level
export function scopeItems(scope) {
  const i = scope.indexOf(':');
  const [k, v] = i < 0 ? [scope, ''] : [scope.slice(0, i), scope.slice(i + 1)];
  if (k === 'group') return S.inGroup(v);
  if (k === 'type') return S.ofType(v);
  if (k === 'program') return S.ofType('lesson').filter((x) => x.program === v);
  if (k === 'level') return S.ofType('lesson').filter((x) => `${x.program}|${x.level}` === v);
  return S.counted();
}
export function refresh() {
  document.querySelectorAll('[data-star]').forEach((el) => {
    const { pct } = S.progress(scopeItems(el.dataset.star));
    el.setAttribute('aria-label', pct + '%');
    el.querySelector('.st-fg').setAttribute('stroke-dasharray', pct + ' 101');
    el.querySelector('b').firstChild.data = pct;
  });
  document.querySelectorAll('[data-count]').forEach((el) => {
    const p = S.progress(scopeItems(el.dataset.count));
    el.textContent = t('x_of_y', { x: p.done, y: p.total });
  });
  document.querySelectorAll('[data-bar]').forEach((el) => { el.firstChild.style.width = S.progress(scopeItems(el.dataset.bar)).pct + '%'; });
  document.querySelectorAll('[data-act="done"]').forEach((el) => el.setAttribute('aria-pressed', S.isDone(el.dataset.id)));
  document.querySelectorAll('[data-act="fav"]').forEach((el) => el.setAttribute('aria-pressed', !!S.user.fav[el.dataset.id]));
  document.querySelectorAll('[data-act="status"]').forEach((el) => el.setAttribute('aria-pressed', S.statusOf(el.dataset.id) === el.dataset.v));
}

/* ---------- عناصر مشتركة ---------- */
export const doneBtn = (it, label = false) =>
  `<button class="${label ? 'btn done-lg' : 'tick'}" data-act="done" data-id="${it.id}" aria-pressed="${S.isDone(it.id)}" aria-label="${esc(t('mark_done') + ': ' + field(it, 'title'))}">${icon('check')}${label ? `<span>${t('done')}</span>` : ''}</button>`;
export const favBtn = (it) =>
  `<button class="icon-btn fav" data-act="fav" data-id="${it.id}" aria-pressed="${!!S.user.fav[it.id]}" aria-label="${esc(t('favorite') + ': ' + field(it, 'title'))}">${icon('saved')}</button>`;
export const statusSeg = (it) =>
  `<div class="seg small" role="group" aria-label="${t('status')}">${[['', 'st_none'], ['doing', 'st_doing'], ['done', 'st_done']].map(([v, k]) =>
    `<button data-act="status" data-id="${it.id}" data-v="${v}" aria-pressed="${S.statusOf(it.id) === v}">${t(k)}</button>`).join('')}</div>`;
export function linkBtns(it) {
  return S.linksOf(it).map((l) => {
    const label = t('link_' + l.kind);
    return l.url
      ? `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${icon(l.kind)}<span>${label}</span></a>`
      : `<span class="btn off">${icon(l.kind)}<span>${label}</span><small>${t('link_soon')}</small></span>`;
  }).join('');
}
export const noteBox = (it) =>
  `<label class="note"><span>${icon('note')}${t('my_note')}<em data-saved="${it.id}" role="status"></em></span><textarea data-note="${it.id}" rows="2" dir="auto" placeholder="${t('note_ph')}">${esc(S.user.notes[it.id])}</textarea></label>`;
export const demoTag = () => `<span class="tag demo">${t('demo')}</span>`;

// صف قابل للطي: تأشير + عنوان + مفضلة + تفاصيل
export function row(it, n) {
  const lab = field(it, 'label') || n;
  return `<li class="row" id="r-${it.id}"><details data-key="i:${it.id}"><summary><span class="row-t"${ca(it)}><span class="n">${esc(lab)}</span><span>${tx(it)}</span></span>${icon('down')}</summary>
  <div class="row-b">${it.summary ? `<div class="txt"${ca(it)}>${paras(field(it, 'summary'))}</div>` : ''}${it.links.length ? `<div class="btns">${linkBtns(it)}</div>` : ''}${noteBox(it)}<a class="more-link" href="#/item/${it.id}">${t('open_page')}${icon('go')}</a></div></details>${doneBtn(it)}${favBtn(it)}</li>`;
}
export const rows = (items) => `<ol class="rows">${items.map((it, i) => row(it, i + 1)).join('')}</ol>`;
export const head = (title, sub = '', extra = '') => `<header class="page-h"><h1 tabindex="-1">${title}</h1>${sub ? `<div class="lead">${sub}</div>` : ''}${extra}</header>`;
export const empty = (msg, extra = '') => `<div class="empty"><p>${msg}</p>${extra}</div>`;

let timer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('on'), 2800);
}
export function downloadJson(name, obj) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
// يفتح نافذة اختيار ملف JSON؛ يعيد undefined عند تعذر القراءة
export function pickJson(cb) {
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    let d;
    try { d = JSON.parse((await f.text()).replace(/^\uFEFF/, '')); } catch { /* ملف غير صالح */ }
    cb(d);
  };
  inp.click();
}
