import { t, field } from '../i18n.js';
import * as S from '../store.js';
import { esc, icon, star, count, bar, ca, tx, paras } from '../ui.js';

export const title = () => t('nav_home');
let editing = false;

function wird() {
  const { tasks, done } = S.wird();
  const n = tasks.filter((k) => done.includes(k.id)).length;
  const list = tasks.map((k) => editing
    ? `<li class="w-edit"><input type="text" dir="auto" data-wtext="${esc(k.id)}" value="${esc(k.text)}" aria-label="${t('wird_item')}"><button class="icon-btn" data-act="w-del" data-id="${esc(k.id)}" aria-label="${esc(t('delete') + ': ' + k.text)}">${icon('trash')}</button></li>`
    : `<li><button class="w-item" data-act="wird" data-id="${esc(k.id)}" aria-pressed="${done.includes(k.id)}"><i class="tick">${icon('check')}</i><span dir="auto">${esc(k.text)}</span></button></li>`).join('');
  return `<div class="sec-h"><h2>${t('wird')}</h2><span class="count">${t('x_of_y', { x: n, y: tasks.length })}</span><button class="link" data-act="w-mode">${editing ? t('finish') : t('edit')}</button></div>
  ${tasks.length ? `<ul class="wird">${list}</ul>` : `<p class="muted">${t('wird_empty')}</p>`}
  ${editing ? `<form class="inline" data-form="w-add"><input type="text" name="text" dir="auto" maxlength="120" required placeholder="${t('wird_new')}" aria-label="${t('wird_new')}"><button class="btn pri">${icon('plus')}<span>${t('add')}</span></button></form>${S.user.wird.tasks ? `<button class="link" data-act="w-reset">${t('wird_reset')}</button>` : ''}` : `<p class="muted small">${t('wird_hint')}</p>`}`;
}

export function render() {
  editing = false;
  const c = S.content;
  const r = S.resumeItem();
  const started = !!S.user.last;
  const go = (scope, href, name, ct = '') => `<a class="way" href="${href}"><b${ct}>${name}</b>${count(scope)}${bar(scope)}</a>`;
  return `<section class="hero">
    <div><p class="eyebrow"${ca(c.site)}>${tx(c.site, 'tagline')}</p><h1 tabindex="-1"${ca(c.site)}>${tx(c.site)}</h1><div class="mission"${ca(c.site)}>${paras(field(c.site, 'mission'))}</div></div>
    <div class="hero-p">${star('all')}<p>${t('overall')}<br>${count('all')}</p></div>
  </section>
  ${r ? `<a class="resume" href="#/item/${r.id}"><span><small>${started ? t('resume') : t('start_here')}</small><b${ca(r)}>${tx(r)}</b></span>${icon('go')}</a>` : `<p class="resume all-done">${t('all_done')}</p>`}
  <div id="install-slot"></div>
  <section class="card" id="wird">${wird()}</section>
  <section><div class="sec-h"><h2>${t('nav_project')}</h2></div><div class="ways">
    ${c.project.sections.map((s) => go('group:' + s.id, '#/project/' + s.id, tx(s), ca(s))).join('')}
    ${c.project.milestones.tabs.map((s) => go('group:' + s.id, '#/project/' + s.id, tx(s), ca(s))).join('')}
    ${go('group:' + c.project.goals.id, '#/project/goals', tx(c.project.goals), ca(c.project.goals))}
    ${go('type:material', '#/materials', t('nav_materials'))}
  </div></section>`;
}

const draw = () => { document.getElementById('wird').innerHTML = wird(); };
const own = () => S.wird().tasks.map((k) => ({ ...k }));
export const actions = {
  wird(el) {
    S.toggleWird(el.dataset.id);
    draw();
    document.querySelector(`[data-act="wird"][data-id="${CSS.escape(el.dataset.id)}"]`)?.focus();
  },
  'w-mode'() { editing = !editing; draw(); document.querySelector('[data-act="w-mode"]').focus(); },
  'w-del'(el) { S.setWirdTasks(own().filter((k) => k.id !== el.dataset.id)); draw(); },
  'w-reset'() { S.setWirdTasks(null); draw(); },
};
export const forms = {
  'w-add'(f) {
    const text = f.elements.text.value.trim();
    if (!text) return;
    S.setWirdTasks([...own(), { id: 'u' + Date.now().toString(36), text }]);
    draw();
    document.querySelector('[data-form="w-add"] input').focus();
  },
};
export function input(el) {
  if (!el.dataset.wtext || !el.value.trim()) return;
  S.setWirdTasks(own().map((k) => (k.id === el.dataset.wtext ? { ...k, text: el.value.trim() } : k)));
}
