// المواد المركزية، البرامج، الكتب، المرئيات، المفضلة، صفحة العنصر، المزيد
import { t, field } from '../i18n.js';
import * as S from '../store.js';
import { esc, icon, star, count, bar, ca, tx, paras, head, rows, empty, doneBtn, favBtn, statusSeg, linkBtns, noteBox, demoTag } from '../ui.js';

const uniq = (a) => [...new Set(a)];
const by = (it) => (it.author ? `<p class="by" dir="auto">${esc(it.author)}</p>` : '');
const noteFold = (it) => `<details class="nf" data-key="n:${it.id}"><summary>${icon('note')}${t('my_note')}</summary>${noteBox(it)}</details>`;

export const materials = {
  title: () => t('nav_materials'),
  render: () => `${head(t('nav_materials'), `<p${ca(S.content.materials)}>${tx(S.content.materials, 'summary')}</p>`, `<div class="head-p">${bar('type:material')}${count('type:material')}</div>`)}
  <div class="mats">${S.ofType('material').map((m) => `<article class="card mat"><span class="num" aria-hidden="true">${esc(m.number)}</span><div>
    <div class="card-h"><h2><a href="#/item/${m.id}"${ca(m)}>${tx(m)}</a></h2>${favBtn(m)}</div>
    ${m.format ? `<p class="by"${ca(m)}>${tx(m, 'format')}</p>` : ''}${by(m)}
    ${m.summary ? `<div class="txt"${ca(m)}>${paras(field(m, 'summary'))}</div>` : `<p class="muted">${t('no_summary')}</p>`}
    <div class="btns">${linkBtns(m)}</div>${statusSeg(m)}${noteFold(m)}</div></article>`).join('')}</div>`,
};

export const programs = {
  title: () => t('nav_programs'),
  render() {
    const all = S.ofType('lesson');
    const names = uniq(all.map((l) => l.program || ''));
    return `${head(t('nav_programs'), `<p>${t('programs_lead')}</p>`)}
    ${names.map((p) => {
      const ls = all.filter((l) => (l.program || '') === p);
      const meta = S.content.programs.find((x) => x.title === p) || { title: p || t('other') };
      return `<section class="card prog"><div class="prog-h">${star('program:' + p)}<div><h2${ca(meta)}>${tx(meta)}</h2><p>${count('program:' + p)} ${ls.some((l) => l.demo) ? demoTag() : ''}</p></div></div>
      ${meta.summary ? `<p class="txt"${ca(meta)}>${tx(meta, 'summary')}</p>` : ''}
      ${uniq(ls.map((l) => l.level || '')).map((lv) => `<details class="level" data-key="l:${esc(p + lv)}"><summary><b dir="auto">${esc(lv || t('other'))}</b>${count(`level:${p}|${lv}`)}${icon('down')}</summary>${rows(ls.filter((l) => (l.level || '') === lv))}</details>`).join('')}</section>`;
    }).join('') || empty(t('nothing_yet'))}`;
  },
};

const card = (it, extra = '') => `<article class="card item"><div class="card-h">${doneBtn(it)}<h2><a href="#/item/${it.id}"${ca(it)}>${tx(it)}</a></h2>${favBtn(it)}</div>${by(it)}
  ${it.summary ? `<div class="txt clamp"${ca(it)}>${paras(field(it, 'summary'))}</div>` : ''}<div class="btns">${linkBtns(it)}</div>${extra}${noteFold(it)}</article>`;

export const books = {
  title: () => t('nav_books'),
  render: () => `${head(t('nav_books'), `<p>${t('books_lead')}</p>`)}<div class="grid">${S.ofType('book').map((b) => card(b)).join('') || empty(t('nothing_yet'))}</div>`,
};

export const media = {
  title: () => t('nav_media'),
  render() {
    const all = S.ofType('lecture');
    const heads = all.filter((l) => !l.series);
    const names = heads.map((h) => h.title);
    const lessons = (s) => all.filter((l) => l.series === s);
    const orphan = uniq(all.map((l) => l.series).filter((s) => s && !names.includes(s)));
    const list = (ls) => `<details class="level" data-key="v:${ls[0].id}"><summary><b>${t('lessons_n', { n: ls.length })}</b>${icon('down')}</summary>${rows(ls)}</details>`;
    return `${head(t('nav_media'), `<p>${t('media_lead')}</p>`)}<div class="grid">
    ${heads.map((h) => card(h, lessons(h.title).length ? list(lessons(h.title)) : '')).join('')}
    ${orphan.map((s) => `<article class="card item"><h2 dir="auto">${esc(s)}</h2>${list(lessons(s))}</article>`).join('')}
    ${all.length ? '' : empty(t('nothing_yet'))}</div>`;
  },
};

const mini = (it, sub = '') => `<li><a href="#/item/${it.id}"><span class="tag">${t('type_' + it.type)}</span><b${ca(it)}>${tx(it)}</b>${sub}</a></li>`;
export const saved = {
  title: () => t('nav_saved'),
  render() {
    const favs = Object.entries(S.user.fav).sort((a, b) => b[1] - a[1]).map(([id]) => S.get(id)).filter(Boolean);
    const notes = Object.keys(S.user.notes).map(S.get).filter(Boolean);
    return `${head(t('nav_saved'))}
    <section><h2>${t('favorites')}</h2>${favs.length ? `<ul class="mini">${favs.map((i) => mini(i)).join('')}</ul>` : empty(t('fav_empty'))}</section>
    <section><h2>${t('notes')}</h2>${notes.length ? `<ul class="mini">${notes.map((i) => mini(i, `<p dir="auto">${esc(S.user.notes[i.id])}</p>`)).join('')}</ul>` : empty(t('notes_empty'))}</section>`;
  },
};

const HOME = { material: 'materials', lesson: 'programs', book: 'books', lecture: 'media', article: 'search?type=article', qa: 'search?tab=ask' };
export const item = {
  title: ([id]) => field(S.get(id), 'title') || t('not_found'),
  render([id]) {
    const it = S.get(id);
    if (!it) return head(t('not_found')) + empty(t('not_found_msg'), `<a class="btn pri" href="#/">${t('nav_home')}</a>`);
    if (it.type !== 'qa' && it.type !== 'article') S.setLast(id);
    const p = S.content.project;
    const g = [...p.sections, ...p.milestones.tabs, p.goals].find((x) => x.id === it.group);
    const sib = S.siblings(it);
    const at = sib.indexOf(it);
    const ref = it.ref && S.get(it.ref);
    const nav = (x, k, ic) => (x ? `<a class="pn ${k}" href="#/item/${x.id}">${icon(ic)}<span><small>${t(k)}</small><b${ca(x)}>${tx(x)}</b></span></a>` : '<span></span>');
    return `<article class="read"><nav class="crumb"><a href="#/${g ? 'project/' + g.id : HOME[it.type] || 'project'}">${icon('back')}<span${g ? ca(g) : ''}>${g ? tx(g) : it.type === 'lesson' ? esc(it.program) : t('type_' + it.type)}</span></a><span>${t('x_of_y', { x: at + 1, y: sib.length })}</span></nav>
    ${it.label || it.level ? `<p class="eyebrow"${ca(it)}>${esc(field(it, 'label') || it.level)}</p>` : ''}
    <h1 tabindex="-1"${ca(it)}>${tx(it)}</h1>${by(it)}
    ${it.demo ? demoTag() : ''}
    ${it.summary ? `<div class="body"${ca(it)}>${paras(field(it, 'summary'))}</div>` : ''}
    ${it.source ? `<p class="src"${ca(it)}><b>${t('source')}:</b> ${tx(it, 'source')}</p>` : ''}
    ${ref ? `<p class="src"><b>${t('see_also')}:</b> <a href="#/item/${ref.id}"${ca(ref)}>${tx(ref)}</a></p>` : ''}
    ${it.links.length ? `<div class="btns">${linkBtns(it)}</div>` : ''}
    <p class="tags">${it.audience.map((a) => `<span class="tag">${t('aud_' + a)}</span>`).join('')}${it.tags.map((x) => `<a class="tag" href="#/search?q=${encodeURIComponent(x)}" dir="auto">${esc(x)}</a>`).join('')}</p>
    <div class="btns acts">${it.type === 'material' ? statusSeg(it) : doneBtn(it, true)}${favBtn(it)}<button class="icon-btn" data-act="share" data-id="${it.id}" aria-label="${t('share')}">${icon('share')}</button></div>
    ${noteBox(it)}</article>
    <nav class="pager" aria-label="${t('pager')}">${nav(sib[at - 1], 'prev', 'back')}${nav(sib[at + 1], 'next', 'go')}</nav>`;
  },
};

export const more = {
  title: () => t('nav_more'),
  render: () => `${head(t('nav_more'))}<ul class="more">${['programs', 'books', 'media', 'saved', 'admin', 'settings'].map((k) => `<li><a href="#/${k}">${icon(k)}<span><b>${t('nav_' + k)}</b><small>${t('about_' + k)}</small></span>${icon('go')}</a></li>`).join('')}</ul>`,
};
