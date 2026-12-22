import { t, field } from '../i18n.js';
import * as S from '../store.js';
import { normalize } from '../search.js';
import { esc, icon, head, empty, toast, downloadJson, pickJson, ca } from '../ui.js';

export const title = () => t('nav_admin');
let type = 'milestone';
let q = '';
let current = null; // العنصر المفتوح في المحرر (null = جديد)

const copy = () => structuredClone(S.content);
const groups = () => { const p = S.content.project; return [...p.sections, ...p.milestones.tabs, p.goals]; };
const uniq = (a) => [...new Set(a.filter(Boolean))];
const commit = (d, msg) => { if (S.saveContent(d)) { toast(t(msg)); draw(); } };
// لا يتغير الترتيب إلا بين عناصر المجموعة نفسها
const peers = (it) => S.siblings(it).filter((x) => x.type === it.type && (x.level || '') === (it.level || ''));

const status = () => (S.isDraft
  ? `<div class="notice"><p><b>${t('draft_on')}</b> ${t('draft_on_msg')}</p><button class="link" data-act="a-discard">${t('draft_discard')}</button></div>`
  : `<p class="muted">${t('draft_off')}</p>`);
function list() {
  const n = normalize(q);
  const its = S.ofType(type).filter((i) => !n || normalize(i.title + ' ' + i.summary).includes(n));
  return its.length ? `<ul class="alist">${its.map((i) => {
    const g = groups().find((x) => x.id === i.group);
    const p = peers(i);
    const b = (act, ic, label, off) => `<button class="icon-btn" data-act="${act}" data-id="${i.id}" aria-label="${esc(label + ': ' + i.title)}"${off ? ' disabled' : ''}>${icon(ic)}</button>`;
    return `<li><span><b${ca()}>${esc(i.title)}</b><small${ca()}>${esc(g ? g.title : [i.program, i.level, i.series].filter(Boolean).join(' · '))}</small></span><span class="a-btns">${b('a-up', 'up', t('move_up'), p[0] === i)}${b('a-down', 'down', t('move_down'), p.at(-1) === i)}${b('a-edit', 'admin', t('edit'))}${b('a-del', 'trash', t('delete'))}</span></li>`;
  }).join('')}</ul>` : empty(t(q ? 'no_results' : 'nothing_yet'));
}
export function render() {
  q = '';
  const c = S.content;
  return `${head(t('nav_admin'), `<p>${t('admin_lead')}</p>`)}
  <section class="card"><div id="a-status">${status()}</div><div class="btns"><button class="btn pri" data-act="a-export">${icon('download')}<span>${t('export')}</span></button><button class="btn" data-act="a-import">${icon('upload')}<span>${t('import')}</span></button></div>
  <details class="nf"><summary>${t('publish_how')}</summary><ol class="steps"><li>${t('pub1')}</li><li>${t('pub2')}</li><li>${t('pub3')}</li></ol></details></section>
  <section><div class="sec-h"><h2>${t('items')}</h2><button class="btn pri" data-act="a-new">${icon('plus')}<span>${t('add_item')}</span></button></div>
  <div class="a-f"><label>${t('fld_type')}<select data-a="type">${S.TYPES.map((x) => `<option value="${x}"${x === type ? ' selected' : ''}>${t('type_' + x)}</option>`).join('')}</select></label><label>${t('filter_text')}<input type="search" data-a="q" dir="auto"></label></div><div id="a-list">${list()}</div></section>
  <section class="card"><h2>${t('general')}</h2><form data-form="a-general" class="form">
    <label>${t('mission')}<textarea name="mission" rows="3" dir="auto">${esc(c.site.mission)}</textarea></label>
    <label>${t('quick_edit')}<textarea name="quick" rows="5" dir="auto">${esc(c.quickSearches.join('\n'))}</textarea></label>
    <label>${t('wird_edit')}<textarea name="wird" rows="5" dir="auto">${esc(c.dailyTasks.map((x) => x.text).join('\n'))}</textarea></label>
    <button class="btn pri">${t('save')}</button></form></section>
  <dialog id="editor" aria-labelledby="ed-h"></dialog>`;
}
function draw() {
  document.getElementById('a-status').innerHTML = status();
  document.getElementById('a-list').innerHTML = list();
}

/* ---------- المحرر ---------- */
const DEFAULT_LINKS = { material: ['read', 'watch'], lecture: ['watch', 'listen'], book: ['read', 'download'], article: ['open'], qa: ['open'] };
function form(it, ty) {
  const v = (k) => esc(it[k] || '');
  const text = (k, extra = '') => `<label>${t('fld_' + k)}<input type="text" name="${k}" dir="auto" value="${v(k)}" ${extra}></label>`;
  const dl = (k, vals) => `${text(k, `list="dl-${k}"`)}<datalist id="dl-${k}">${uniq(vals).map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
  const links = Object.fromEntries((it.links || (DEFAULT_LINKS[ty] || []).map((kind) => ({ kind, url: '' }))).map((l) => [l.kind, l.url]));
  const lessons = S.ofType('lesson');
  const gs = ty === 'goal' ? [S.content.project.goals] : groups().filter((g) => g.id !== S.content.project.goals.id);
  return `<form method="dialog" data-form="a-save" class="form"><div class="card-h"><h2 id="ed-h">${t(current ? 'edit_item' : 'add_item')}</h2><button type="button" class="icon-btn" data-act="a-close" aria-label="${t('close')}">${icon('x')}</button></div>
  <label>${t('fld_type')}<select name="type" data-a="ed-type">${S.TYPES.map((x) => `<option value="${x}"${x === ty ? ' selected' : ''}>${t('type_' + x)}</option>`).join('')}</select></label>
  ${ty === 'milestone' || ty === 'goal' ? `<label>${t('fld_group')}<select name="group">${gs.map((g) => `<option value="${g.id}"${g.id === it.group ? ' selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>${ty === 'milestone' ? text('label') : ''}` : ''}
  <label>${t(ty === 'qa' ? 'fld_question' : 'fld_title')}<textarea name="title" rows="2" dir="auto" required>${v('title')}</textarea></label>
  <label>${t(ty === 'qa' ? 'fld_answer' : 'fld_summary')}<textarea name="summary" rows="5" dir="auto">${v('summary')}</textarea></label>
  ${ty === 'lesson' ? dl('program', lessons.map((l) => l.program)) + dl('level', lessons.map((l) => l.level)) : ''}
  ${ty === 'lecture' ? dl('series', S.ofType('lecture').map((l) => l.series || l.title)) + `<p class="muted small">${t('series_hint')}</p>` : ''}
  ${ty === 'material' ? text('number') + text('format') : ''}
  ${['material', 'lecture', 'book', 'article'].includes(ty) ? text('author') : ''}
  ${ty === 'qa' ? text('source') : ''}
  <fieldset><legend>${t('fld_aud')}</legend>${S.AUDIENCES.map((a) => `<label class="chk"><input type="checkbox" name="aud" value="${a}"${(it.audience || ['general']).includes(a) ? ' checked' : ''}>${t('aud_' + a)}</label>`).join('')}</fieldset>
  <label>${t('fld_tags')}<input type="text" name="tags" dir="auto" value="${esc((it.tags || []).join('، '))}"></label>
  <fieldset><legend>${t('fld_links')}</legend><p class="muted small">${t('links_hint')}</p>${S.LINK_KINDS.map((k) => `<div class="lk"><label class="chk"><input type="checkbox" name="lk-${k}"${k in links ? ' checked' : ''}>${t('link_' + k)}</label><input type="url" name="url-${k}" dir="ltr" placeholder="https://" pattern="https?://.+" value="${esc(links[k])}" aria-label="${t('link_' + k)}"></div>`).join('')}</fieldset>
  ${ty !== 'material' && ty !== 'milestone' && ty !== 'goal' ? `<label>${t('fld_ref')}<select name="ref"><option value="">—</option>${S.content.items.filter((x) => x.id !== it.id && ['material', 'milestone', 'article'].includes(x.type)).map((x) => `<option value="${x.id}"${x.id === it.ref ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>` : ''}
  ${ty === 'lesson' ? `<label class="chk"><input type="checkbox" name="demo"${it.demo ? ' checked' : ''}>${t('fld_demo')}</label>` : ''}
  <div class="btns ed-f"><button class="btn pri" value="save">${t('save')}</button><button type="button" class="btn" data-act="a-close">${t('cancel')}</button></div></form>`;
}
function collect(f) {
  const e = f.elements;
  const val = (k) => (e[k] ? e[k].value.trim() : undefined);
  const it = current ? structuredClone(S.get(current)) : { id: '' };
  Object.assign(it, { type: val('type'), title: val('title'), summary: val('summary') });
  it.audience = [...f.querySelectorAll('[name=aud]:checked')].map((x) => x.value);
  it.tags = uniq(val('tags').split(/[،,]/).map((x) => x.trim()));
  it.links = S.LINK_KINDS.filter((k) => e['lk-' + k].checked || val('url-' + k)).map((kind) => ({ kind, url: val('url-' + kind) }));
  for (const k of ['group', 'label', 'program', 'level', 'series', 'number', 'format', 'author', 'source', 'ref']) {
    if (e[k]) { if (val(k) || k in it) it[k] = val(k); } else delete it[k];
  }
  if (e.demo && e.demo.checked) it.demo = true; else delete it.demo;
  return it;
}
const editor = () => document.getElementById('editor');
let initial = '';
const snap = () => JSON.stringify(collect(editor().querySelector('form')));
function openEditor(id) {
  current = id || null;
  const it = id ? S.get(id) : { audience: ['general'] };
  const d = editor();
  d.innerHTML = form(it, id ? it.type : type);
  d.oncancel = (e) => { e.preventDefault(); close(); };
  d.showModal();
  initial = snap();
  d.querySelector(id ? '[name=title]' : '[name=type]').focus();
}
function close() { if (snap() === initial || confirm(t('discard_edit'))) editor().close(); }
function move(id, by) {
  const it = S.get(id);
  const p = peers(it);
  const other = p[p.indexOf(it) + by];
  if (!other) return;
  const d = copy();
  const a = d.items.findIndex((x) => x.id === id);
  const b = d.items.findIndex((x) => x.id === other.id);
  [d.items[a], d.items[b]] = [d.items[b], d.items[a]];
  commit(d, 'moved');
  const act = by < 0 ? 'a-up' : 'a-down';
  document.querySelector(`[data-act="${act}"][data-id="${id}"]`)?.focus();
}
export const actions = {
  'a-new'() { openEditor(); },
  'a-edit'(el) { openEditor(el.dataset.id); },
  'a-close'() { close(); },
  'a-up'(el) { move(el.dataset.id, -1); },
  'a-down'(el) { move(el.dataset.id, 1); },
  'a-del'(el) {
    const it = S.get(el.dataset.id);
    if (!confirm(t('del_confirm', { x: field(it, 'title') }))) return;
    const d = copy();
    d.items = d.items.filter((x) => x.id !== it.id);
    d.items.forEach((x) => { if (x.ref === it.id) x.ref = ''; });
    commit(d, 'deleted');
  },
  'a-export'() { downloadJson('data.json', S.content); toast(t('exported')); },
  'a-import'() {
    pickJson((d) => {
      const errors = d ? S.validate(d) : [{ key: 'err_json', where: '' }];
      if (errors.length) return alert(t('import_bad') + '\n\n' + errors.slice(0, 8).map((e) => `• ${t(e.key)} ${e.where}`).join('\n'));
      if (!confirm(t('import_confirm', { n: d.items.length }))) return;
      if (S.saveContent(S.complete(d), true)) location.reload();
    });
  },
  'a-discard'() { if (confirm(t('draft_confirm'))) { S.discardDraft(); location.reload(); } },
};
export const forms = {
  'a-save'(f) {
    const it = collect(f);
    if (!it.title) return toast(t('err_title'));
    const d = copy();
    if (current) {
      const old = S.get(current);
      d.items[d.items.findIndex((x) => x.id === current)] = it;
      // دروس السلسلة مرتبطة باسمها، فتتبعه عند تغييره
      if (old.type === 'lecture' && !old.series) d.items.forEach((x) => { if (x.type === 'lecture' && x.series === old.title) x.series = it.title; });
    }
    else {
      it.id = `${it.type}-${Date.now().toString(36)}`;
      d.items.push(it);
    }
    editor().close();
    type = it.type;
    document.querySelector('[data-a=type]').value = type;
    commit(d, 'saved');
  },
  'a-general'(f) {
    const d = copy();
    const lines = (k) => uniq(f.elements[k].value.split('\n').map((x) => x.trim()));
    d.site.mission = f.elements.mission.value.trim();
    d.quickSearches = lines('quick');
    d.dailyTasks = lines('wird').map((text, i) => d.dailyTasks.find((x) => x.text === text) || { id: 'w' + Date.now().toString(36) + i, text });
    commit(d, 'saved');
  },
};
export function input(el) {
  const k = el.dataset.a;
  if (k === 'type' && el.value !== type) { type = el.value; document.getElementById('a-list').innerHTML = list(); }
  if (k === 'q') { q = el.value; document.getElementById('a-list').innerHTML = list(); }
  if (k === 'ed-type') {
    // تغيير النوع يعيد رسم الحقول مع الاحتفاظ بما كُتب
    const it = collect(el.form);
    if (!current && !it.links.some((l) => l.url)) delete it.links;
    editor().innerHTML = form(it, el.value);
    editor().querySelector('[name=type]').focus();
  }
}
