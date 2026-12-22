// يعمل قبل رسم الصفحة لمنع وميض المظهر عند الفتح
(function () {
  var p = {};
  try { p = (JSON.parse(localStorage.getItem('ihya:user')) || {}).prefs || {}; } catch (e) {}
  var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  var r = document.documentElement;
  r.dataset.theme = p.theme || (dark ? 'night' : 'light');
  r.dataset.font = p.font || 'm';
})();
