import { t, field } from '../i18n.js';
import * as S from '../store.js';
import { search as run, highlight } from '../search.js';
import { esc, icon, ca, head, empty, linkBtns } from '../ui.js';

export const title = () => t('nav_search');
const MODES = ['relevance', 'all', 'any', 'phrase'];
const FILTERS = ['milestone', 'material', 'lecture', 'book', 'article'];
const PAGE = 30;
let st;
let shown = PAGE;
let optsOpen = true;
const narrow = matchMedia('(max-width: 40rem)');

function fromParams(p) {
  const pick = (k, list, d) => (list.includes(p.get(k)) ? p.get(k) : d);
  return { q: p.get('q') || '', tab: pick('tab', ['ask'], 'find'), mode: pick('mode', MODES, 'relevance'), forms: p.get('forms') !== '0', type: pick('type', FILTERS, ''), aud: pick('aud', S.AUDIENCES, '') };
}
function sync() {
  const p = new URLSearchParams();
  if (st.q) p.set('q', st.q);
  if (st.tab !== 'find') p.set('tab', st.tab);
  if (st.mode !== 'relevance') p.set('mode', st.mode);
  if (!st.forms) p.set('forms', '0');
  if (st.type) p.set('type', st.type);
  if (st.aud) p.set('aud', st.aud);
  history.replaceState(null, '', '#/search' + (String(p) ? '?' + p : ''));
}
const hl = (s) => (st.q ? highlight(s, st.q, st).map(([x, on]) => (on ? `<mark>${esc(x)}</mark>` : esc(x))).join('') : esc(s));
const chips = (name, opts) => `<fieldset class="chips"><legend>${t('f_' + name)}</legend>${opts.map(([v, l]) => `<button type="button" data-act="s-set" data-k="${name}" data-v="${v}" aria-pressed="${st[name] === v}">${l}</button>`).join('')}</fieldset>`;

function results() {
  if (st.tab === 'ask') {
    const res = run(S.ofType('qa'), st.q, { forms: st.forms });
    if (!res.length) return empty(st.q ? t('ask_none') : t('nothing_yet'), st.q ? `<button class="btn pri" data-act="s-tab" data-v="find">${t('ask_to_find')}</button>` : '');
    return `<p class="count" role="status">${st.q ? t('answers_n', { n: res.length }) : t('ask_browse')}</p><div class="qas">${res.map(({ item: q }, i) => {
      const ref = q.ref && S.get(q.ref);
      return `<details class="card qa" data-key="q:${q.id}"${st.q && !i ? ' open' : ''}><summary><h2${ca(q)}>${hl(field(q, 'title'))}</h2>${icon('down')}</summary><div class="body"${ca(q)}>${field(q, 'summary').split(/\n+/).map((x) => `<p>${hl(x)}</p>`).join('')}</div>
      <p class="src"><b>${t('source')}:</b> ${q.source ? `<span${ca(q)}>${esc(field(q, 'source'))}</span>` : t('no_source')}${ref ? ` · <a href="#/item/${ref.id}">${t('open_source')}</a>` : ''}</p><div class="btns">${linkBtns(q)}</div></details>`;
    }).join('')}</div>`;
  }
  if (!st.q && !st.type && !st.aud) return '';
  const pool = S.content.items.filter((i) => i.type !== 'qa'
    && (!st.type || i.type === st.type || (st.type === 'milestone' && i.type === 'goal'))
    && (!st.aud || i.audience.includes(st.aud)));
  let res = run(pool, st.q, st);
  // في «الكل» لا نكرر الكتاب والسلسلة إذا ظهرت مادتهما المركزية
  if (!st.type) {
    const ids = new Set(res.map((r) => r.item.id));
    res = res.filter(({ item: i }) => !(['book', 'lecture'].includes(i.type) && ids.has(i.ref)));
  }
  if (!res.length) return empty(t(st.q ? 'no_results' : 'none_in_filter'), st.q ? `<p class="muted">${t('no_results_tip')}</p>` : '');
  const p = S.content.project;
  const groups = [...p.sections, ...p.milestones.tabs, p.goals];
  return `<p class="count" role="status">${t('results_n', { n: res.length })}</p><ul class="results">${res.slice(0, shown).map(({ item: i }) => {
    const g = groups.find((x) => x.id === i.group);
    const where = g ? field(g, 'title') : i.program || i.series || '';
    return `<li><a href="#/item/${i.id}"><span class="res-m"><span class="tag">${t('type_' + i.type)}</span>${where ? `<span${ca(g || i)}>${esc(where)}</span>` : ''}</span><b${ca(i)}>${hl(field(i, 'title'))}</b>${i.summary ? `<p class="clamp"${ca(i)}>${hl(field(i, 'summary'))}</p>` : ''}</a></li>`;
  }).join('')}</ul>${res.length > shown ? `<button class="btn wide" data-act="s-more">${t('show_more')}</button>` : ''}`;
}
const opts = () => (st.tab === 'ask' ? '' : `
  ${chips('mode', MODES.map((m) => [m, t('mode_' + m)]))}
  ${chips('type', [['', t('all')], ...FILTERS.map((x) => [x, t('filter_' + x)])])}
  ${chips('aud', [['', t('all')], ...S.AUDIENCES.map((x) => [x, t('aud_' + x)])])}`);
const toggle = () => `<button type="button" class="switch" role="switch" data-act="s-forms" aria-checked="${st.forms}"><i></i><span>${t('forms')}</span></button>`;
const quick = () => (st.tab === 'find' && !st.q && S.content.quickSearches.length ? `<div class="quick"><span>${t('try')}</span>${S.content.quickSearches.map((q) => `<button data-act="s-quick" data-v="${esc(q)}" dir="auto">${esc(q)}</button>`).join('')}</div>` : '');

// ملخص الاختيارات المفعلة يظهر عندما تكون الخيارات مطوية
const active = () => [t('mode_' + st.mode), st.type && t('filter_' + st.type), st.aud && t('aud_' + st.aud)].filter(Boolean).join(' · ');
const view = () => `<div class="tabs" role="tablist">${[['find', 'tab_find'], ['ask', 'tab_ask']].map(([v, k]) => `<button role="tab" data-act="s-tab" data-v="${v}" aria-selected="${st.tab === v}" tabindex="${st.tab === v ? 0 : -1}">${t(k)}</button>`).join('')}</div>
  <form class="sbar" data-form="search" role="search"><input type="search" name="q" dir="auto" enterkeyhint="search" autocomplete="off" value="${esc(st.q)}" placeholder="${t(st.tab === 'ask' ? 'ask_ph' : 'search_ph')}" aria-label="${t(st.tab === 'ask' ? 'ask_ph' : 'search_ph')}"><button class="btn pri">${icon('search')}<span>${t(st.tab === 'ask' ? 'ask_btn' : 'search_btn')}</span></button></form>
  ${quick()}${st.tab === 'ask' ? toggle() : `<details class="opts-w"${optsOpen ? ' open' : ''}><summary>${t('search_opts')}<small>${active()}</small>${icon('down')}</summary><div class="opts">${opts()}${toggle()}</div></details>`}<div id="res">${results()}</div>`;

export function render(_, params) {
  st = fromParams(params);
  shown = PAGE;
  optsOpen = !(st.q && narrow.matches);
  return `${head(t('nav_search'))}<div id="search">${view()}</div>`;
}
function draw(focus) {
  optsOpen = document.querySelector('.opts-w')?.open ?? optsOpen;
  if (focus === FOLD) { optsOpen = !narrow.matches; focus = ''; }
  shown = PAGE;
  sync();
  document.getElementById('search').innerHTML = view();
  if (focus) document.querySelector(focus)?.focus();
}
const FOLD = Symbol('fold'); // بعد البحث على الجوال تُطوى الخيارات لتظهر النتائج
const typed = () => { st.q = document.querySelector('.sbar input').value.trim(); };
export const actions = {
  's-tab'(el) { typed(); st.tab = el.dataset.v; draw('[role=tab][aria-selected=true]'); },
  's-set'(el) { typed(); st[el.dataset.k] = el.dataset.v; draw(`[data-k="${el.dataset.k}"][data-v="${el.dataset.v}"]`); },
  's-forms'() { typed(); st.forms = !st.forms; draw('.switch'); },
  's-quick'(el) { st.q = el.dataset.v; draw(FOLD); },
  's-more'() { shown += PAGE; document.getElementById('res').innerHTML = results(); },
};
export const forms = { search(f) { typed(); draw(FOLD); f.elements.q.blur(); } };
export function input(el) {
  if (el.name === 'q' && !el.value && st.q) { st.q = ''; draw('.sbar input'); }
}
