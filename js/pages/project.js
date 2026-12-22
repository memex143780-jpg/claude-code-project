import { t, field } from '../i18n.js';
import * as S from '../store.js';
import { icon, star, count, ca, tx, paras, head, rows } from '../ui.js';

export const title = () => t('nav_project');
let tab;

const panel = () => {
  const m = S.content.project.milestones.tabs.find((x) => x.id === tab);
  return m ? `${m.summary ? `<p class="lead"${ca(m)}>${tx(m, 'summary')}</p>` : ''}${rows(S.inGroup(m.id))}` : '';
};
const fold = (key, s, scope, inner, open) =>
  `<details class="fold" id="s-${key}" data-key="s:${key}"${open ? ' open' : ''}><summary>${star(scope)}<span class="fold-t"><b${ca(s)}>${tx(s)}</b>${count(scope)}</span>${icon('down')}</summary><div class="fold-b">${s.summary ? `<p class="lead"${ca(s)}>${tx(s, 'summary')}</p>` : ''}${inner}</div></details>`;

export function render([target]) {
  const p = S.content.project;
  const tabs = p.milestones.tabs;
  tab = tabs.some((x) => x.id === target) ? target : tab || tabs[0]?.id;
  const sum = S.get(p.summaryItem);
  return `${head(t('nav_project'), '', `<nav class="jump" aria-label="${t('on_page')}"><a href="#/project/sections">${t('three_sections')}</a><a href="#/project/milestones"${ca(p.milestones)}>${tx(p.milestones)}</a><a href="#/project/goals">${t('goals_short')}</a></nav>`)}
  <section id="s-sections"><h2>${t('three_sections')}</h2>
    ${p.sections.map((s) => fold(s.id, s, 'group:' + s.id, rows(S.inGroup(s.id)), target === s.id)).join('')}
    ${sum ? `<aside class="summary"${ca(sum)}><h3>${tx(sum)}</h3>${paras(field(sum, 'summary'))}</aside>` : ''}
  </section>
  <section id="s-milestones"><h2${ca(p.milestones)}>${tx(p.milestones)}</h2>
    <div class="tabs" role="tablist" aria-label="${tx(p.milestones)}">${tabs.map((m) => `<button role="tab" id="t-${m.id}" aria-controls="m-panel" aria-selected="${m.id === tab}" tabindex="${m.id === tab ? 0 : -1}" data-act="m-tab" data-id="${m.id}"><span${ca(m)}>${tx(m)}</span>${count('group:' + m.id)}</button>`).join('')}</div>
    <div id="m-panel" role="tabpanel" aria-labelledby="t-${tab}">${panel()}</div>
  </section>
  <section id="s-goals-w"><h2>${t('goals_short')}</h2>${fold('goals', p.goals, 'group:' + p.goals.id, rows(S.inGroup(p.goals.id)), target === 'goals')}</section>`;
}
export function after([target], restoring) {
  if (!target || restoring) return;
  const isTab = S.content.project.milestones.tabs.some((x) => x.id === target);
  document.getElementById(isTab ? 's-milestones' : 's-' + target)?.scrollIntoView();
}
export const actions = {
  'm-tab'(el) {
    tab = el.dataset.id;
    document.querySelectorAll('[data-act="m-tab"]').forEach((b) => {
      b.setAttribute('aria-selected', b === el);
      b.tabIndex = b === el ? 0 : -1;
    });
    const box = document.getElementById('m-panel');
    box.setAttribute('aria-labelledby', el.id);
    box.innerHTML = panel();
  },
};
