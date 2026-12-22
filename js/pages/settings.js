import { t, lang, languages } from '../i18n.js';
import * as S from '../store.js';
import { esc, icon, head, toast, downloadJson, pickJson } from '../ui.js';

export const title = () => t('nav_settings');
const seg = (k, opts, cur) => `<div class="seg" role="group" aria-label="${t('set_' + k)}">${opts.map(([v, l]) => `<button data-act="pref" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;

export function render() {
  const d = document.documentElement.dataset;
  return `${head(t('nav_settings'))}
  <section class="card"><h2>${t('set_theme')}</h2><div class="themes">${['light', 'sakani', 'night'].map((v) => `<button data-act="pref" data-k="theme" data-v="${v}" data-theme="${v}" aria-pressed="${d.theme === v}"><i></i><span>${t('theme_' + v)}</span></button>`).join('')}</div></section>
  <section class="card"><h2>${t('set_lang')}</h2>${seg('lang', languages().map((l) => [l.code, esc(l.name)]), lang)}${lang === 'ar' ? '' : `<p class="muted small">${t('lang_note')}</p>`}</section>
  <section class="card"><h2>${t('set_font')}</h2>${seg('font', ['s', 'm', 'l', 'xl'].map((v) => [v, t('font_' + v)]), d.font)}</section>
  <section class="card"><h2>${t('install')}</h2><div id="install-slot"></div><p class="txt">${t('install_ios')}</p><p class="txt">${t('install_android')}</p></section>
  <section class="card"><h2>${t('backup')}</h2><p class="txt">${t('backup_note')}</p><div class="btns"><button class="btn pri" data-act="b-out">${icon('download')}<span>${t('backup_out')}</span></button><button class="btn" data-act="b-in">${icon('upload')}<span>${t('backup_in')}</span></button><button class="btn danger" data-act="b-reset">${icon('trash')}<span>${t('backup_reset')}</span></button></div></section>`;
}
export const actions = {
  'b-out'() { downloadJson(`ihya-backup-${S.today()}.json`, S.exportUser()); },
  'b-in'() {
    pickJson((d) => {
      if (!d || d.app !== 'ihya') return toast(t('backup_bad'));
      if (!confirm(t('backup_confirm'))) return;
      if (S.importUser(d)) location.reload();
    });
  },
  'b-reset'() { if (confirm(t('reset_confirm'))) { S.resetUser(); toast(t('reset_ok')); } },
};
