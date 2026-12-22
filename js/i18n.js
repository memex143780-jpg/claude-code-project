let all = {};
export let lang = 'ar';
export async function loadI18n() {
  const r = await fetch('i18n.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('i18n.json ' + r.status);
  all = await r.json();
}
export const languages = () => Object.entries(all).map(([code, d]) => ({ code, name: d._name }));
export function setLang(code) {
  lang = all[code] ? code : 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir = all[lang]._dir;
}
export function t(key, vars) {
  let s = all[lang][key] ?? all.ar[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return s;
}
// ترجمة المحتوى اختيارية: ‎"tr": {"en": {"title": "...", "summary": "..."}}‎ داخل العنصر
export const field = (o, k) => (o && o.tr && o.tr[lang] && o.tr[lang][k]) || (o && o[k]) || '';
