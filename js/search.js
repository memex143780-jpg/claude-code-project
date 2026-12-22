// محرك بحث عربي محلي: تطبيع، ثم مطابقة الكلمة وجذعها وجذرها التقريبي
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const WORD = /[\p{L}\p{N}\p{M}\u0640]+/gu;
const STOP = new Set('من في على عن الى إلى و ما ماذا هل كيف لماذا متى اين أين هو هي هذا هذه ذلك التي الذي الذين ان أن إن مع او أو ثم لا لم لن قد كل بين ب ل ك the of and to in is how what a ve ile bir nedir'.split(' ').map((w) => normalize(w)));

export function normalize(s) {
  return String(s).toLowerCase().replace(/ﷺ/g, 'صلى الله عليه وسلم').replace(MARKS, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '');
}
const PRE = ['وبال', 'وال', 'بال', 'كال', 'فال', 'ولل', 'لل', 'ال'];
const SUF = ['هما', 'كما', 'يات', 'ات', 'ون', 'ين', 'ان', 'يه', 'ها', 'هم', 'نا', 'كم', 'وا', 'ه', 'ي'];
function stem(w) {
  if (!/^[\u0621-\u064A]+$/.test(w)) return w;
  const p = PRE.find((x) => w.startsWith(x) && w.length - x.length >= 3);
  if (p) w = w.slice(p.length);
  else if (/^[ول]/.test(w) && w.length >= 6) w = w.slice(1);
  const s = SUF.find((x) => w.endsWith(x) && w.length - x.length >= 3);
  return s ? w.slice(0, -s.length) : w;
}
function root(st) {
  if (!/^[\u0621-\u064A]+$/.test(st)) return st;
  let r = st;
  if (r.startsWith('است') && r.length >= 6) r = r.slice(3);
  while (r.length > 3 && /^[ماتي]/.test(r)) r = r.slice(1);
  if (r.length > 3) r = r[0] + r.slice(1, -1).replace(/[اوي]/g, '') + r.slice(-1);
  if (r.length === 3 && r.endsWith('ه')) r = r.slice(0, 2);
  if (r.length === 3 && r[1] === r[2]) r = r.slice(0, 2);
  return r;
}

export function tokenize(text, forms) {
  const out = [];
  for (const m of String(text).matchAll(WORD)) {
    if (!forms) { out.push({ i: m.index, len: m[0].length, w: m[0].toLowerCase() }); continue; }
    const w = normalize(m[0]);
    if (!w) continue;
    const s = stem(w);
    out.push({ i: m.index, len: m[0].length, w, s, r: root(s) });
  }
  return out;
}

// درجة تطابق كلمة الاستعلام q مع كلمة النص d (0 = لا تطابق)
function match(q, d, forms) {
  if (q.w === d.w) return 1;
  if (!forms) return 0;
  if (q.s === d.s) return 0.85;
  if (q.s.length >= 3 && d.s.startsWith(q.s)) return 0.6;
  if (q.r.length >= 2 && q.r === d.r) return 0.4;
  return 0;
}
export function parseQuery(q, forms) {
  const toks = tokenize(q, forms);
  const kept = toks.filter((k) => !STOP.has(normalize(k.w)));
  return { all: toks, words: kept.length ? kept : toks };
}

const cache = new WeakMap();
function fieldsOf(it, forms) {
  let c = cache.get(it);
  if (!c) cache.set(it, (c = {}));
  const key = forms ? 'f' : 'x';
  return (c[key] ||= [[it.title, 3], [it.tags.join(' ، '), 2], [it.summary, 1], [[it.author, it.series, it.program, it.level].filter(Boolean).join(' ، '), 1]]
    .map(([text, weight]) => ({ weight, toks: tokenize(text || '', forms) })));
}

export function search(items, q, { mode = 'relevance', forms = true } = {}) {
  const { all, words } = parseQuery(q, forms);
  if (!all.length) return items.map((item) => ({ item, score: 0 }));

  if (mode === 'phrase') {
    const hit = (toks) => toks.some((_, i) => all.every((k, j) => toks[i + j] && match(k, toks[i + j], forms) >= 0.85));
    return items.flatMap((item) => {
      const f = fieldsOf(item, forms).filter((x) => hit(x.toks));
      return f.length ? [{ item, score: Math.max(...f.map((x) => x.weight)) }] : [];
    }).sort((a, b) => b.score - a.score);
  }

  const rows = items.map((item) => ({
    item,
    hits: words.map((k) => Math.max(...fieldsOf(item, forms).map((f) => f.weight * f.toks.reduce((m, d) => Math.max(m, match(k, d, forms)), 0)))),
  }));
  // الكلمة النادرة أدل على المقصود من الشائعة
  const idf = words.map((_, i) => Math.log(1 + items.length / (1 + rows.filter((r) => r.hits[i] > 0).length)));
  let res = rows.map((r) => ({
    item: r.item,
    n: r.hits.filter((h) => h > 0).length,
    score: r.hits.reduce((s, h, i) => s + h * idf[i], 0),
  })).filter((r) => (mode === 'all' ? r.n === words.length : r.n > 0));
  if (mode === 'any') return res.sort((a, b) => b.n - a.n || b.score - a.score);
  res.forEach((r) => { r.score *= r.n / words.length; });
  res.sort((a, b) => b.score - a.score);
  // «الأقرب صلة» يستبعد التطابقات الضعيفة البعيدة عن أفضل نتيجة
  if (mode === 'relevance' && res.length) res = res.filter((r) => r.score >= res[0].score * 0.2);
  return res;
}

// يعيد مقاطع [نص، مطابق؟] لتظليل الكلمات في النص الأصلي بتشكيله
export function highlight(text, q, { mode, forms }) {
  const { all, words } = parseQuery(q, forms);
  const keys = mode === 'phrase' ? all : words;
  const out = [];
  let at = 0;
  for (const d of tokenize(text, forms)) {
    if (!keys.some((k) => match(k, d, forms) > 0)) continue;
    out.push([text.slice(at, d.i), false], [text.slice(d.i, d.i + d.len), true]);
    at = d.i + d.len;
  }
  out.push([text.slice(at), false]);
  return out;
}
