// طبقة البيانات: الاتصال بالخادم، النسخة المحلية، وصندوق الصادر الذي يحفظ التسجيل بلا اتصال ثم يرسله
import { today, snap, addD, stT, nT } from "./dates.js";
import { deriveLast, newWork, gvNew, WT, WT0 } from "./records.js";

const TK = "halaqa-token", PREF = "halaqa";
export const HIST = 45;               /* أيام السجل المحفوظة دائماً في S.hist */
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
export { LS };
const J = s => { try { return JSON.parse(s); } catch (e) { return null; } };

export const S = {
  uid: null, owner: false, demo: false, teachers: {}, hid: null, students: [], archived: [], date: snap(today(), -1),
  hist: {},           /* date -> { sid: rec } لآخر الأيام في الحلقة المعروضة */
  seen: new Set(),    /* الأيام التي وصل ردّ الخادم عنها */
  loaded: false, online: true, box: [],
  trouble: false,     /* الشبكة تعمل والخادم لا يجيب */
  get canW() { return this.hid === this.uid || this.owner; },
  get day() { return this.hist[this.date] || {}; },
  /* هل تسجيلات اليوم المعروض معروفة؟ يوم أقدم من السجل المحفوظ لا يُعرض فارغاً قبل أن يصل */
  get known() { return this.loaded && (this.seen.has(this.date) || !!this.hist[this.date] || this.date >= addD(today(), -HIST)); },
  stu(id) { return this.students.find(s => s.id === id) || this.archived.find(s => s.id === id); },
  tName(id) { return (this.teachers[id] || {}).name || "؟"; },
};
const subs = new Set(); export const onChange = f => { subs.add(f); return () => subs.delete(f); };
let queued = false;
export const emit = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; subs.forEach(f => f()); }); };
let onError = () => {}; export const setErrorHandler = f => onError = f;

/* ——— الاتصال ——— */
let token = LS.get(TK), demo = null;
export const getToken = () => token;
export const setToken = t => { token = t; LS.set(TK, t); };
export async function api(path, method = "GET", body) {
  if (demo) return demo(path, method, body && JSON.parse(JSON.stringify(body)));
  let r;
  try { r = await fetch("api/" + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) }); }
  catch (e) { setOnline(false); throw { net: true }; }
  setOnline(true);
  if (r.status === 401 && token) { setToken(null); location.reload(); throw { status: 401 }; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw { status: r.status, code: j.error, ...j };
  return j;
}
function setOnline(v) { if (S.online !== v) { S.online = v; emit(); if (v) flush(); } }
const q = o => Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
/* مجموعة كاملة، صفحة بعد صفحة */
export async function coll(p, f = {}) {
  const out = []; let after = null;
  do { const r = await api("coll?" + q({ p, ...f, after })); r.docs.forEach(d => out.push({ id: d.id, ...d.data })); after = r.next || null; } while (after);
  return out;
}
export const getDoc = async p => (await api("doc?" + q({ p }))).data;
export const putDoc = (p, d) => api("doc?" + q({ p }), "PUT", d);
export const patchDoc = (p, d) => api("doc?" + q({ p }), "PATCH", d);

/* ——— صندوق الصادر ——— */
const boxKey = () => "halaqa-box-" + S.uid;
const saveBox = () => { if (!S.demo) LS.set(boxKey(), S.box.length ? JSON.stringify(S.box) : null); };
/* ما أُرسل حديثاً: قراءة بدأت قبل وصوله إلى الخادم (t0) تعود بدونه، فيُعاد فوقها حتى لا يختفي التسجيل لحظة */
let sent = [];
const after = t0 => sent.filter(x => x.at >= t0);
const overlay = (date, m, t0 = Infinity) => { [...after(t0), ...S.box].filter(x => x.date === date && x.hid === S.hid).forEach(x => { if (x.rec) m[x.sid] = x.rec; else delete m[x.sid]; }); return m; };
/* items: [{ sid, date, rec | null }] — تظهر فوراً ثم تُرسل */
export function saveRecs(items) {
  const t = Date.now();
  for (const x of items) {
    const s = S.stu(x.sid), m = S.hist[x.date] = { ...(S.hist[x.date] || {}) }, old = m[x.sid];
    if (x.rec) m[x.sid] = x.rec; else delete m[x.sid];
    if (s) {
      const rs = Object.values(S.hist).map(d => d[x.sid]).filter(Boolean), newest = rs.reduce((a, e) => !a || e.date > a.date ? e : a, null);
      s.last = deriveLast(s.last, rs, s.base, x.rec ? null : old); if (x.rec && newest === x.rec) s.mode = x.rec.mode;
    }
    full.delete(x.sid); every = null;
    S.box = S.box.filter(b => !(b.sid === x.sid && b.date === x.date));
    S.box.push({ sid: x.sid, date: x.date, rec: x.rec, t, hid: S.hid, name: s ? s.name : "" });
  }
  saveBox(); keep(); emit(); return flush();
}
let flying = null, retry = 0;
function flush() {
  if (flying) return flying;
  if (!S.box.length) return Promise.resolve(true);
  flying = (async () => {
    while (S.box.length) {
      const part = []; for (const x of S.box) if (part.length < 10 && !part.some(p => p.sid === x.sid)) part.push(x);
      try {
        const r = await api("recs", "POST", { items: part.map(x => ({ sid: x.sid, date: x.date, rec: x.rec, t: x.t, queued: Date.now() - x.t > 60e3 })) });
        S.box = S.box.filter(x => !part.includes(x)); const at = Date.now();
        sent = [...after(at - 60e3), ...part.filter(x => r.items.some(o => o.ok && o.sid === x.sid)).map(x => ({ ...x, at }))];
        for (const o of r.items) {
          const s = S.stu(o.sid);
          if (o.stale) { if (S.hist[o.date]) S.hist[o.date] = { ...S.hist[o.date], [o.sid]: o.rec }; onError(`بقي التسجيل الأحدث لـ ${s ? s.name : "الطالب"} من جهاز آخر`); }
          else if (s && o.student && !S.box.some(b => b.sid === o.sid)) { s.last = o.student.last; s.mode = o.student.mode; }
        }
      } catch (e) {
        if (e.net || e.status >= 500) { clearTimeout(retry); retry = setTimeout(flush, 15e3); return false; }
        /* رفض من الخادم: لا فائدة من الإعادة. يُحدَّد السجل المرفوض وحده ويبقى غيره */
        const bad = part.length > 1 && e.sid ? part.filter(x => x.sid === e.sid) : part;
        S.box = S.box.filter(x => !bad.includes(x)); onError("لم يُقبل تسجيل " + bad.map(x => x.name).join("، ") + (e.status === 403 ? ": الطالب أو تسجيل ذلك اليوم في حلقة أخرى" : "")); refresh();
      } finally { saveBox(); emit(); }
    }
    return true;
  })().finally(() => { flying = null; });
  return flying;
}

/* ——— القراءة والتحديث الدوري ——— */
const cacheKey = h => "halaqa-cache-" + h;
let keepT = 0;
function keep() { if (S.demo || !S.hid || !S.loaded) return; clearTimeout(keepT); keepT = setTimeout(() => LS.set(cacheKey(S.hid), JSON.stringify({ students: [...S.students, ...S.archived], hist: S.hist, teachers: S.teachers })), 400); }
const setStudents = all => { all.sort((a, b) => (a.order || 0) - (b.order || 0)); S.students = all.filter(x => !x.archived); S.archived = all.filter(x => x.archived); };
let gen = 0;
async function loadStudents(g) {
  const t0 = Date.now(), all = await coll("students", { eq: "hid:" + S.hid }); if (g !== gen) return;
  /* ما زال في الصادر أو أُرسل للتو: الموضع المحلي أحدث من هذه القراءة */
  all.forEach(s => { const mine = [...after(t0), ...S.box].some(b => b.sid === s.id) && S.stu(s.id); if (mine) { s.last = mine.last; s.mode = mine.mode; } });
  setStudents(all);
}
async function loadDay(g, date) {
  const t0 = Date.now(), recs = await coll("recs", { gte: date, lte: date, eq: "hid:" + S.hid }); if (g !== gen) return;
  const m = {}; recs.forEach(({ id, ...e }) => m[e.sid] = e); S.hist[date] = overlay(date, m, t0); S.seen.add(date);
}
async function loadHist(g) {
  const t0 = Date.now(), from = addD(today(), -HIST), recs = await coll("recs", { gte: from, eq: "hid:" + S.hid }); if (g !== gen) return;
  const h = {}; recs.forEach(({ id, ...e }) => (h[e.date] = h[e.date] || {})[e.sid] = e);
  [...after(t0), ...S.box].forEach(x => h[x.date] = h[x.date] || {}); for (const d in h) overlay(d, h[d], t0);
  for (const d in S.hist) if (d < from) h[d] = S.hist[d];
  S.hist = h; S.seen.add(S.date); histAt = Date.now();
}
let histAt = 0;
export async function refresh(all) {
  if (!S.hid) return; const g = gen;
  try {
    const jobs = [loadStudents(g), loadTeachers()];
    jobs.push(all || Date.now() - histAt > 10 * 60e3 ? loadHist(g) : loadDay(g, S.date));
    /* بعد وصول الطلاب والتسجيلات معاً، حتى لا تظهر حلقة سُجّلت كأنها فارغة */
    await Promise.all(jobs); if (g === gen) { S.loaded = true; S.trouble = false; }
  } catch (e) { if (g === gen) S.trouble = !e.net; }
  if (g === gen) { keep(); emit(); }
}
export async function loadTeachers() { const m = {}; (await coll("teachers")).forEach(({ id, ...t }) => m[id] = t); S.teachers = m; }
async function loadWeights() { try { const v = await getDoc("meta/weights"); if (v) for (const k in WT0) if (typeof v[k] === "number") WT[k] = v[k]; } catch (e) { /* الافتراضي */ } }
export const halaqat = all => Object.keys(S.teachers).filter(id => all || !S.teachers[id].deleted).sort((a, b) => (S.teachers[a].t || 0) - (S.teachers[b].t || 0));
export function setHalaqa(id) {
  gen++; S.hid = id; S.hist = {}; S.seen = new Set(); histAt = 0; full.clear(); setStudents([]); S.loaded = false;
  if (!S.demo) LS.set(PREF, id);
  const c = S.demo ? null : J(LS.get(cacheKey(id)));
  if (c) { setStudents(c.students || []); S.hist = c.hist || {}; S.box.forEach(x => { if (x.hid === id) S.hist[x.date] = overlay(x.date, S.hist[x.date] || {}); }); S.loaded = true; }
  emit(); return refresh(true);
}
export function setDate(d) { S.date = d; emit(); const g = gen; loadDay(g, d).then(() => { S.trouble = false; }, e => { S.trouble = !e.net; }).then(() => { if (g === gen) emit(); }); }

/* سجل طالب كامل (كل الحلقات) */
const full = new Map();
export async function recsOf(sid, fresh) {
  const c = full.get(sid); if (c && !fresh && Date.now() - c.at < 60e3) return c.rs;
  let rs;
  try { rs = (await coll("recs", { eq: "sid:" + sid })).map(({ id, ...e }) => e); }
  catch (e) { if (!e.net) throw e; rs = Object.values(S.hist).map(d => d[sid]).filter(Boolean); }
  S.box.filter(x => x.sid === sid).forEach(x => { rs = rs.filter(e => e.date !== x.date); if (x.rec) rs.push(x.rec); });
  rs.sort((a, b) => a.date < b.date ? 1 : -1); full.set(sid, { rs, at: Date.now() }); return rs;
}

/* مقدار الحفظ في سجلات فترة تنتهي في to. مقطع «يعاد» في آخرها قد يكون أُعيد بعدها، فنقرأ ما بعدها لصاحبه حتى لا يُحسب مرتين */
export async function workOf(rs, to) {
  const w = newWork(rs), ids = to < today() ? [...new Set(rs.filter(e => gvNew(e) === 1 && w(e).pg > 0).map(e => e.sid))] : [];
  const more = (await Promise.all(ids.map(id => recsOf(id).catch(() => [])))).flat().filter(e => e.date > to);
  return more.length ? newWork([...rs, ...more]) : w;
}

/* كل الطلاب في كل الحلقات مع سجلاتهم، للدليل. تُحفظ دقيقتين في الذاكرة */
let every = null;
export async function allData(fresh) {
  if (every && !fresh && Date.now() - every.at < 120e3) return every;
  const [ss, rs] = await Promise.all([coll("students"), coll("recs")]), by = {};
  const mine = new Set(S.box.map(x => x.sid + "_" + x.date));
  rs.forEach(({ id, ...e }) => { if (!mine.has(id)) (by[e.sid] = by[e.sid] || []).push(e); });
  S.box.forEach(x => { if (x.rec) (by[x.sid] = by[x.sid] || []).push(x.rec); });
  return every = { students: ss, by, at: Date.now() };
}
/* تعديل بيانات طالب: يظهر فوراً، ويعود كما كان إن رفضه الخادم */
export async function editStudent(s, patch) { await patchDoc("students/" + s.id, { ...patch, hid: s.hid }); Object.assign(s, patch); every = null; full.delete(s.id); keep(); emit(); refresh(); }
/* list: [{ name, base?, last? }]. step(n) بعد كل طالب، ليُعرف ما بقي إن انقطع الاتصال */
export async function addStudents(list, step) {
  let o = S.students.reduce((m, s) => Math.max(m, s.order || 0), 0), n = 0;
  try { for (const x of list) { await putDoc("students/s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), { ...x, order: ++o, mode: "hifz", hid: S.hid }); step?.(++n); } }
  finally { every = null; await refresh(); }
  return n;
}
export const forget = () => { every = null; full.clear(); };

/* ——— البداية ——— */
export async function start(useDemo) {
  if (useDemo) { S.demo = true; demo = useDemo; }
  let me = null;
  if (!demo && !token) return "login";
  try { me = await api("me"); if (!demo) LS.set("halaqa-me", JSON.stringify(me)); }
  catch (e) { me = e.net || e.status >= 500 ? J(LS.get("halaqa-me")) : null; if (!me) return e.net ? "offline" : "login"; }
  S.uid = me.tid; S.owner = !!me.admin;
  if (!demo) S.box = J(LS.get(boxKey())) || [];
  if (S.owner && !demo) api("migrate", "POST", {}).then(r => { if (r.migrated && r.students) { onError(`نُقلت البيانات القديمة: ${stT(r.students)}، و${nT(r.recs, ["تسجيل واحد", "تسجيلان", "تسجيلات", "تسجيلاً"])}`); refresh(true); } }).catch(() => {});
  const pref = S.demo ? null : LS.get(PREF);
  try { await loadTeachers(); } catch (e) { S.teachers = (J(LS.get(cacheKey(pref || S.uid))) || {}).teachers || {}; }
  if (!S.teachers[S.uid] && !S.online) return "offline";
  if (!S.teachers[S.uid]) return "noname";
  loadWeights().then(emit);
  setHalaqa(S.teachers[pref] && !S.teachers[pref].deleted ? pref : S.uid);
  flush();
  setInterval(() => { if (!document.hidden) { flush(); refresh(); } }, 25e3);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { flush(); refresh(); } });
  addEventListener("online", () => { flush(); refresh(); });
  addEventListener("offline", () => setOnline(false));
  return "ok";
}
