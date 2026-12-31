// العمل دون إنترنت: data.json و i18n.json من الشبكة أولًا، وبقية الملفات من الذاكرة مع تحديثها في الخلفية.
// زد الرقم فقط عند حذف ملف أو إعادة تسميته.
const CACHE = 'ihya-1';
const FILES = ['./', 'manifest.json', 'data.json', 'i18n.json', 'css/themes.css', 'css/app.css',
  'js/boot.js', 'js/app.js', 'js/store.js', 'js/i18n.js', 'js/search.js', 'js/ui.js',
  'js/pages/home.js', 'js/pages/project.js', 'js/pages/lists.js', 'js/pages/search.js', 'js/pages/settings.js', 'js/pages/admin.js',
  'assets/pattern.svg', 'assets/icons/icon.svg', 'assets/icons/icon-192.png',
  'assets/fonts/amiri-arabic-700-normal.woff2', 'assets/fonts/amiri-latin-700-normal.woff2', 'assets/fonts/amiri-latin-ext-700-normal.woff2',
  ...['400', '600'].flatMap((w) => ['arabic', 'latin', 'latin-ext'].map((s) => `assets/fonts/ibm-plex-sans-arabic-${s}-${w}-normal.woff2`))];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ihya-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function update(req, key) {
  const res = await fetch(req, { cache: 'no-cache' });
  if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
  return res;
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  // تطبيق LifeOS في مجلد مستقل وله ذاكرته الخاصة
  if (url.href.startsWith(self.registration.scope + 'lifeos/')) return;
  const key = e.request.mode === 'navigate' ? self.registration.scope : url.origin + url.pathname;
  const fresh = update(e.request.mode === 'navigate' ? key : e.request.url, key);
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(key);
    if (!cached) return fresh;
    if (!/(data|i18n)\.json$/.test(url.pathname)) return cached;
    // شبكة بطيئة: لا ينتظر القارئ أكثر من 4 ثوانٍ
    const slow = new Promise((r) => setTimeout(() => r(cached), 4000));
    return Promise.race([fresh.then((r) => (r.ok ? r : cached), () => cached), slow]);
  })());
});
