// منطق السجلات: التقييم والمتوسطات والاختبارات والإحصاءات. دوال خالصة بلا DOM ولا شبكة
import { SN, SA, SO, LN, PARTS, AYAT, PS, pn, cnt, spg, seg, gseg, gid, seqOf, r1, juzRange, lvlRange, nextAfter, clamp, juzOfPage, pageOf } from "./quran.js";
import { fmt, addD, weekStart, dayNo, today, snap, hijri, nT, pgT } from "./dates.js";

export const ATT = ["حاضر", "عن بعد", "غائب"], AWAY = ["غائب"];
// "عن بعد" يُعامل كالحضور (يُسجّل له إنجاز ويُحسب حاضراً). "مستأذن" قيمة قديمة تُعامل كـ "عن بعد"
export const REM = a => a === "عن بعد" || a === "مستأذن", attL = a => a === "مستأذن" ? "عن بعد" : a;
export const isAway = e => AWAY.includes(e.att);
export const MODE = { hifz: "حفظ", juz: "مراجعة جزء", level: "مراجعة مستوى" };
export const GR = ["ممتاز", "جيد جداً", "جيد", "مقبول", "يعاد"], GV = { "ممتاز": 5, "جيد جداً": 4, "جيد": 3, "مقبول": 2, "يعاد": 1 };
export const gLabel = v => GR[5 - Math.round(v)];

/* الاختبار الرسمي: الدرجة من 100، النجاح من 60. j = رقم الجزء حسب تقسيم الحلقة (PARTS) أو 100+المستوى لاختبار المستوى.
   تُحوَّل الدرجة لسلّم التقييم (1–5) بخط متصل: 60 = 2 (مقبول) و100 = 5، وما تحت 60 بين 1 و2.
   فتقع 70 في «جيد» و80 في «جيد جداً» و90 فأعلى في «ممتاز» بعد التقريب، مع بقاء الفرق بين 92 و99 */
export const EX_MAX = 100, EX_PASS = 60;
const exG = sc => sc >= EX_PASS ? 2 + (sc - EX_PASS) * 3 / (EX_MAX - EX_PASS) : 1 + sc / EX_PASS;
export const exL = e => Array.isArray(e.ex) && !isAway(e) ? e.ex : [];
export const exN = j => j > 100 ? "اختبار المستوى (" + LN[j - 100] + ")" : "اختبار " + pn(j);
export const exShort = j => j > 100 ? "المستوى (" + LN[j - 100] + ")" : pn(j);
export const exT = x => exN(x.j) + ": " + x.sc + "/" + EX_MAX + " " + (x.ok ? "ناجح" : "راسب");
export const hasWork = e => !!(e.surah || e.rFrom || (e.juzs && e.juzs.length) || exL(e).length);

export const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export const avgTxt = a => a.length ? gLabel(mean(a)) + " (" + mean(a).toFixed(1) + ")" : "";
const gvEx = e => exL(e).map(x => exG(x.sc));
export const gvAll = e => { const v = [e.gNew, e.gRev].filter(Boolean); return [...(v.length ? v : [e.grade]).map(g => GV[g]).filter(Boolean), ...gvEx(e)]; };
export const gvNew = e => GV[e.gNew || (!e.gRev && e.surah ? e.grade : "")];
const gvRev = e => GV[e.gRev || (!e.gNew && !e.surah ? e.grade : "")];

/* المتوسط العام الموزون: متوسط كل عامل على حدة، ثم يُجمع بالأوزان. العامل الذي ليس له تقييمات يُستبعد وتُوزَّع نسبته على الباقي.
   الأوزان يضبطها المشرف وتُحفظ في meta/weights */
export const WT0 = { ex: 50, nw: 25, rv: 25 }, WK = { ex: "اختبارات الأجزاء والمستويات", nw: "تقييم الحفظ اليومي", rv: "تقييم المراجعة اليومية" };
export const WT = { ...WT0 };
export const gEmpty = () => ({ nw: [], rv: [], ex: [] });
export const gAdd = (G, e) => { const n = gvNew(e), r = gvRev(e); if (n) G.nw.push(n); if (r) G.rv.push(r); G.ex.push(...gvEx(e)); return G; };
export const gOf = rs => rs.reduce((G, e) => isAway(e) ? G : gAdd(G, e), gEmpty());
export const gN = G => G.nw.length + G.rv.length + G.ex.length;
/* need=true: المتوسط العام التراكمي للطالب لا يُعطى حتى يُسجَّل له اختبار رسمي (ما دام للاختبارات وزن)،
   حتى لا يتقدّم في الترتيب بتقييمات يومية فقط. التقارير الدورية تبقى على تقييمات الفترة */
const wPend = G => WT.ex > 0 && !G.ex.length && gN(G) > 0;
export const wAvg = (G, need) => { if (need && wPend(G)) return 0; let t = 0, w = 0; for (const k in WT0) if (G[k].length && WT[k] > 0) { t += WT[k] * mean(G[k]); w += WT[k]; } return w ? t / w : 0; };
export const wTxt = (G, d = 1, need) => { const v = wAvg(G, need); if (!v && need && wPend(G)) return "بانتظار اختبار"; return v ? gLabel(v) + " (" + v.toFixed(d) + ")" : ""; };

/* النصوص */
export const rng = e => { const b = e.surah2 || e.surah; return b === e.surah ? `${SN[e.surah - 1]} ${e.from}–${e.to}` : `${SN[e.surah - 1]} ${e.from} – ${SN[b - 1]} ${e.to}`; };
/* على الشاشة ولولي الأمر: «البقرة آية 255» بدل «البقرة 255–255». ملفات Excel تبقى على rng لأن قراءة الخطة من الملف تعتمد صيغتها */
export const rngT = e => (e.surah2 || e.surah) === e.surah && e.from === e.to ? `${SN[e.surah - 1]} آية ${e.from}` : rng(e);
export const revT = e => SN[e.rFrom - 1] + (e.rTo !== e.rFrom ? "–" + SN[e.rTo - 1] : "");
export function summary(e) { const t = (REM(e.att) ? "عن بعد · " : "") + summary0(e); return e.note ? t + " · ملاحظة: " + e.note : t; }
function summary0(e) {
  if (isAway(e)) return attL(e.att);
  if (!hasWork(e)) return "حضر بدون إنجاز";
  const p = exL(e).map(exT);
  if (e.rtype === "test" && e.juzs && e.juzs.length) { p.push("اختبار تجريبي: " + e.juzs.map(pn).join("، ") + ((e.gRev || e.grade) ? " · " + (e.gRev || e.grade) : "")); return p.join(" · "); }
  if (e.mode === "hifz" && e.surah) p.push(rngT(e) + (e.gNew ? " (" + e.gNew + ")" : ""));
  if (e.mode === "juz" && e.rFrom) p.push(pn(e.juz));
  if (e.mode === "level" && e.rFrom) p.push("سرد مستوى (" + LN[e.lvl] + ")");
  if (e.rFrom) p.push("مراجعة " + revT(e) + (e.gRev ? " (" + e.gRev + ")" : ""));
  if (e.grade && !e.gNew && !e.gRev) p.push(e.grade);
  return p.join(" · ");
}
/* أعمدة السجل في ملفات Excel */
export function recCols(e) {
  const away = isAway(e), none = (e.att === "حاضر" || REM(e.att)) && !hasWork(e);
  return [MODE[e.mode] || "حفظ", none ? attL(e.att) + " - بدون إنجاز" : attL(e.att), e.surah && !away ? rng(e) : "",
    e.juzs && !away ? "اختبار تجريبي: " + e.juzs.map(pn).join("، ") : (e.rFrom && !away ? (e.mode === "juz" && e.juz ? "سرد " + pn(e.juz) + ": " : e.mode === "level" && e.lvl ? "سرد مستوى (" + LN[e.lvl] + "): " : "") + SN[e.rFrom - 1] + " – " + SN[e.rTo - 1] : ""),
    e.gNew || (!e.gRev && e.surah ? e.grade || "" : ""), e.gRev || (!e.gNew && !e.surah ? e.grade || "" : ""), exL(e).map(exT).join("، "), e.note || ""];
}

/* أول تقييم يظهر على مقعد الطالب: الحفظ ثم المراجعة ثم الاختبار */
export const dayGrade = e => { const v = gvAll(e); return v.length ? mean(v) : 0; };

/* ——— الموضع في الحفظ ——— */
export const sDir = s => s.dir === "up" ? "up" : "down";
/* المحفوظ من المصحف. كل حفظ جديد يدل على أن ما قبله في ترتيب الطالب محفوظ، ولو حُفظ قبل بدء التسجيل، إلا سورة سُمّعت
   بعيداً عن مساره (الفاتحة لمبتدئ يحفظ من الناس، أو الكهف لمن هو في جزء عمّ) فتُحسب وحدها ولا يُحسب ما قبلها.
   المسار: أطول سلسلة تسجيلات تتقدم في ترتيب الحفظ، فإن قفزت فوق أكثر من LEAP صفحة لم تُسجّل فالجزء الأكثر تسجيلاً منها.
   والموضع الذي يحدده المعلم بيده (base) يُلغي ما قبله ويُعادل BASE تسجيلات */
const LEAP = 20, BASE = 10;
function path(s, rs) {
  const up = sDir(s) === "up", S = seqOf(sDir(s)), K = x => up ? x : 115 - x, mx = new Array(115).fill(0), best = [], b = s.base, L = s.last || {};
  const add = (a, z, ay, w) => {                     // من السورة a إلى الآية ay من السورة z، ووزنها w في المسار
    if (!(z >= 1 && z <= 114 && ay >= 1)) return;
    const i = Math.min(K(a), K(z)), j = Math.max(K(a), K(z)), top = up ? j : Math.min(j, 113); let p = null;   // الفاتحة آخر ترتيب «من الناس»، والمبتدئ يحفظها أولاً
    for (let k = i; k <= j; k++) mx[k] = K(k) === z ? Math.max(mx[k], Math.min(ay, SA[z - 1])) : SA[K(k) - 1];
    if (!w || i > top) return;
    for (let k = 1; k <= top; k++) if (best[k] && (!p || best[k].n >= p.n)) p = best[k];
    best[top] = { k: top, w, n: w + (p ? p.n : 0), p };
  };
  const E = (rs || []).filter(e => e.surah && !isAway(e)).sort((x, y) => x.date < y.date ? -1 : 1), old = b ? E.filter(e => e.date < b.date) : [];
  old.forEach(e => add(e.surah, e.surah2 || e.surah, e.to, 0)); if (b) add(b.surah, b.surah, b.to, BASE);
  E.slice(old.length).forEach(e => add(e.surah, e.surah2 || e.surah, e.to, 1));
  if (L.surah && L.to) add(L.surah, L.surah, L.to, mx[K(L.surah)] ? 0 : 1);
  let x = null, top = 0, most = 0; best.forEach(c => { if (!x || c.n > x.n) x = c; });
  for (let w = 0, end = x && x.k; x; x = x.p) {
    w += x.w; const p = x.p;
    if (!p || p.k < x.k && S.cum[S.pos[gid(K(x.k), 1)]] - S.cum[S.pos[SO[K(p.k)]] + 1] > LEAP) { if (w >= most) { most = w; top = end; } w = 0; end = p && p.k; }
  }
  let n = top ? S.pos[gid(K(top), mx[top])] + 1 : 0; if (!up && n === AYAT - SA[0]) n = AYAT;   // ختم من الناس إلى البقرة
  const out = []; for (let k = top + 1; k < 115; k++) if (mx[k] && n < AYAT) out.push([K(k), mx[k]]);
  return { S, n, out };                              // n = آيات المسار من أول الترتيب، out = ما حُفظ خارجه: [السورة، آخر آية]
}
/* أبعد ما بلغه الطالب في مساره: عدد الآيات من أول ترتيب الحفظ */
export const reach = (s, rs) => path(s, rs).n;
/* صفحات المحفوظ */
export const cov = (s, rs) => { const { S, n, out } = path(s, rs); return r1(out.reduce((v, [su, ay]) => v + seg(su, 1, ay), S.cum[n])); };
export function sProg(s) {
  const L = s.last || {};
  if (s.mode === "level") return "مراجعة مستوى" + (L.lvl ? ": " + LN[L.lvl] : "");
  if (s.mode === "juz") return "مراجعة جزء" + (L.juz ? ": " + pn(L.juz) : "");
  return L.surah ? "الحفظ: وصل إلى " + SN[L.surah - 1] + " " + (L.to || "") : "الحفظ: لم يُسجّل موضع بعد";
}

/* تاريخ الموضع الذي يكتبه المعلم بيده: آخر يوم حلقة، فيتقدم بما يُسجَّل في ذلك اليوم ولو كُتب في غير يوم حلقة.
   فإن كان فيه تسميع مسجّل فتاريخه اليوم نفسه، ليعلو عليه */
export const baseDate = (rs = [], now = today()) => { const c = snap(now, -1); return rs.some(e => e.surah && !isAway(e) && e.date >= c) ? now : c; };
/* s.last يُشتق من السجلات: أحدث حفظ وأحدث مراجعة حسب تاريخ اليوم (لا حسب وقت الإدخال)،
   فتعديل يوم قديم أو حذف سجل لا يغيّر موضع الطالب خطأً. removed = السجل المحذوف إن وُجد. تستعمله الواجهة والخادم */
export function deriveLast(old, rs, base, removed) {
  const L = { ...(old || {}) }, S = [...rs].filter(e => !isAway(e)).sort((a, b) => a.date < b.date ? 1 : -1);
  const n = S.find(e => e.surah), r = S.find(e => e.rFrom || (e.juzs && e.juzs.length));
  const useBase = base && base.surah && (!n || (base.date || "") > n.date);
  delete L.redo; if (n && !useBase && gvNew(n) === 1) L.redo = { surah: n.surah, from: n.from, surah2: n.surah2 || n.surah, to: n.to };   // «يعاد»: المقطع نفسه في الحصة التالية
  if (useBase) { L.surah = base.surah; L.to = base.to; }
  else if (n) {
    const b = n.surah2 || n.surah, c = n.surah === b ? n.to - n.from + 1 : 0; L.surah = b; L.to = n.to;
    if (c && (n.to < SA[b - 1] || !(L.size > c))) L.size = c; else if (!L.size) L.size = 5;   // بقية قصيرة أتمّت السورة لا تُصغّر مقداره المعتاد
  }
  else if (removed && removed.surah && L.surah === (removed.surah2 || removed.surah) && L.to === removed.to) { delete L.surah; delete L.to; delete L.size; }
  if (r) {
    if (r.mode !== "hifz") L.rtype = r.rtype || "sard";
    if (r.lvl) L.lvl = r.lvl;
    if (r.juz) L.juz = r.juz;
    const f = S.find(e => e.rFrom); if (f) { L.rFrom = f.rFrom; L.rTo = f.rTo; }
  }
  delete L.dir;
  return L;
}

/* ——— المسودة: ما يُقترح عند فتح الطالب ——— */
export const curR = d => d.mode === "juz" ? juzRange(d.juz) : d.mode === "level" ? lvlRange(d.lvl) : [1, 114];
export const fixR = d => { const [a, b] = curR(d); if (!(d.rFrom >= a && d.rFrom <= b)) d.rFrom = a; if (!(d.rTo >= a && d.rTo <= b)) d.rTo = b; return d; };
export function mkDraft(s, e) {
  const L = s.last || {};
  if (e) return fixR({ ...e, gNew: e.gNew || (e.surah && !e.gRev ? e.grade : "") || "", gRev: e.gRev || (!e.surah && !e.gNew ? e.grade : "") || "",
    didNew: e.mode === "hifz" && !!e.surah, didRev: !!e.rFrom || !!(e.juzs && e.juzs.length), didEx: exL(e).length > 0, ex: exL(e).map(x => ({ j: x.j, sc: x.sc })),
    note: e.note || "", rtype: e.rtype || "sard", juzs: e.juzs || [], att: attL(e.att), surah: e.surah || L.surah || 114, surah2: e.surah2 || e.surah || L.surah || 114,
    from: e.from || 1, to: e.to || 1, rFrom: e.rFrom || 114, rTo: e.rTo || 114, juz: e.juz || 30, lvl: e.lvl || L.lvl || 1, mk: Array.isArray(e.mk) ? e.mk.map(m => [...m]) : [] });
  let sur = L.surah || (sDir(s) === "up" ? 1 : 114), from = (L.to || 0) + 1;
  if (L.surah && from > SA[sur - 1]) [sur, from] = nextAfter(sDir(s), sur, SA[sur - 1]) || [sur, 1];
  const size = L.size || 5, R = L.redo || { surah: sur, surah2: sur, from, to: clamp(from + size - 1, from, SA[sur - 1]) };
  return fixR({ mode: s.mode || "hifz", att: "حاضر", surah: R.surah, surah2: R.surah2, from: R.from, to: R.to,
    rFrom: L.rFrom || sur, rTo: L.rTo || sur, juz: L.juz || 30, gNew: "", gRev: "", didNew: (s.mode || "hifz") === "hifz", didRev: false, didEx: false, ex: [], note: "",
    rtype: L.rtype || "sard", juzs: [], lvl: L.lvl || 1, mk: [] });
}
export const testJ = d => d.juzs.filter(j => d.mode === "level" ? j > 100 : j < 100);
/* تحقق المسودة: نص الخطأ أو "" */
export function checkDraft(d) {
  if (isAway(d)) return "";
  const dn = d.mode === "hifz" && d.didNew, dr = d.didRev;
  if (dn) {
    const m1 = SA[d.surah - 1], m2 = SA[d.surah2 - 1];
    if (!(d.from >= 1 && d.from <= m1)) return `«من آية» يجب أن تكون بين 1 و ${m1} (${SN[d.surah - 1]})`;
    if (!(d.to >= 1 && d.to <= m2)) return `«إلى آية» يجب أن تكون بين 1 و ${m2} (${SN[d.surah2 - 1]})`;
    if (d.surah === d.surah2 && d.to < d.from) return "«إلى آية» يجب أن تكون بعد «من آية»";
    if (!d.gNew) return "اختر تقييم الحفظ";
  }
  if (dr && d.mode !== "hifz" && d.rtype === "test" && !testJ(d).length) return d.mode === "level" ? "اختر المستوى" : "اختر جزءاً واحداً على الأقل";
  if (dr && !d.gRev) return d.mode !== "hifz" && d.rtype === "test" ? "اختر تقييم الاختبار" : "اختر تقييم المراجعة";
  if (d.didEx) {
    if (!d.ex.length) return "اختر الجزء أو المستوى الذي اختبره";
    const bad = d.ex.find(x => !(Number.isInteger(x.sc) && x.sc >= 0 && x.sc <= EX_MAX)); if (bad) return `اكتب درجة ${exN(bad.j)} (من 0 إلى ${EX_MAX})`;
  }
  return "";
}
/* من المسودة إلى السجل المحفوظ */
export function toRec(s, d, date, hid) {
  const e = { name: s.name, mode: d.mode, att: d.att, t: Date.now(), sid: s.id, date, hid };
  if (d.note && d.note.trim()) e.note = d.note.trim().slice(0, 1000);
  if (isAway(d)) return e;
  const dn = d.mode === "hifz" && d.didNew, dr = d.didRev;
  if (dn) Object.assign(e, { surah: d.surah, from: d.from, surah2: d.surah2, to: d.to, gNew: d.gNew });
  if (dr) {
    if (d.mode !== "hifz" && d.rtype === "test") { Object.assign(e, { rtype: "test", juzs: [...testJ(d)].sort((a, b) => a - b) }); if (d.mode === "level") e.lvl = e.juzs[0] - 100; }
    else { if (d.mode === "juz") e.juz = d.juz; if (d.mode === "level") e.lvl = d.lvl; Object.assign(e, { rFrom: d.rFrom, rTo: d.rTo }); }
    e.gRev = d.gRev;
  }
  if (d.didEx && d.ex.length) e.ex = [...d.ex].sort((a, b) => a.j - b.j).map(x => ({ j: x.j, sc: x.sc, ok: x.sc >= EX_PASS }));
  if (d.mk && d.mk.length && (dn || dr)) e.mk = d.mk.slice(0, 200);
  return e;
}

/* ——— علامات التسميع: mk = [[سورة، آية، رقم الكلمة في الآية، النوع]] ———
   التنبيه: أخطأ الطالب فنبّهه المعلم فصحّح بنفسه. الفتح: لم يستطع فلقّنه المعلم الكلمة */
export const FATH = 1, TANBIH = 2;
export const mkN = (mk, t) => (mk || []).filter(m => m[3] === t).length;
export const mkT = mk => { const f = mkN(mk, FATH), t = mkN(mk, TANBIH); return [f && nT(f, ["فتح واحد", "فتحان", "فتوح", "فتحاً"]), t && nT(t, ["تنبيه واحد", "تنبيهان", "تنبيهات", "تنبيهاً"])].filter(Boolean).join(" و"); };
/* المسموح فتح واحد في كل ثلث صفحة، فالصفحة التي تبلغ PF فتوح تعاد. وكل TF تنبيهات تُنزل التقييم بقدر فتح واحد، ولا تُعيد وحدها */
const PF = 3, TF = 4;
/* صفحات المصحف التي تعاد */
export function redoPages(mk) { const n = {}; (mk || []).forEach(m => { if (m[3] === FATH) { const p = pageOf(gid(m[0], m[1])); n[p] = (n[p] || 0) + 1; } }); return Object.keys(n).map(Number).filter(p => n[p] >= PF); }
export const redoT = mk => { const P = redoPages(mk); return !P.length ? "" : P.length === 1 ? "تعاد صفحة " + P[0] : "تعاد الصفحات " + P.join("، "); };
/* اقتراح فقط، والمعلم هو من يقيّم. الحدّ بقدر التسميع، ولا يقل عن فتحين حتى لا يُعاد مقطع قصير بفتح واحد.
   في الصفحة: بلا فتح ممتاز، وفتح جيد جداً، وفتحان جيد، وثلاثة يعاد. وما فيه صفحة تعاد لا يزيد على جيد */
export function suggestGrade(mk, pages) {
  const f = mkN(mk, FATH), max = Math.max(2, PF * (pages || 0)); if (f >= max - .1) return GR[4];   // .1 لصفحة تزيد آية أو تنقصها
  const v = (f + mkN(mk, TANBIH) / TF) / max * PF, i = v <= .5 ? 0 : v <= 1.5 ? 1 : v <= 2.5 ? 2 : 3;
  return GR[redoPages(mk).length ? Math.max(2, i) : i];
}

/* ——— مقدار الحفظ الجديد ——— */
/* مدى الحفظ الجديد في سجل واحد، كأزواج معرّفات آيات [من، إلى] */
function newRange(e) {
  if (!e.surah || isAway(e)) return []; const a = e.surah, b = e.surah2 || a, z = gid(b, Math.min(e.to, SA[b - 1]));
  return a === b ? [[gid(a, e.from), z]] : [[gid(a, e.from), SO[a]], [gid(b, 1), z], ...(Math.abs(a - b) > 1 ? [[SO[Math.min(a, b)] + 1, SO[Math.max(a, b) - 1]]] : [])];
}
/* ما بقي من A بعد حذف B */
const minus = (A, B) => B.reduce((L, [x, y]) => L.flatMap(([a, b]) => y < a || x > b ? [[a, b]] : [[a, x - 1], [y + 1, b]].filter(([p, q]) => p <= q)), A);
/* صفحات كل سجل وآياته من الحفظ الجديد. المقطع الذي قُيّم «يعاد» يُحسب مرة واحدة: ما سُمّع منه ثانيةً يُحسب في الإعادة لا في السجل الأول،
   وما لم يُعد منه يبقى محسوباً فيه. rs: سجلات طالب أو أكثر، والناتج دالة تأخذ أي سجل منها وتعيد { pg, ay } */
export function newWork(rs) {
  const by = {}, cut = new Map(), all = e => ({ pg: spg(e.surah, e.from, e.surah2 || e.surah, e.to), ay: cnt(e.surah, e.from, e.surah2 || e.surah, e.to) });
  rs.forEach(e => { if (e.surah && !isAway(e)) (by[e.sid] = by[e.sid] || []).push(e); });
  Object.values(by).forEach(L => L.forEach(e => {
    if (gvNew(e) !== 1) return; const R = newRange(e), left = minus(R, L.filter(x => x.date > e.date).flatMap(newRange)), n = A => A.reduce((t, [a, b]) => t + b - a + 1, 0);
    if (n(left) < n(R)) cut.set(e, { pg: left.reduce((t, [a, b]) => t + gseg(a, b), 0), ay: n(left) });
  }));
  return e => cut.get(e) || (e.surah && !isAway(e) ? all(e) : { pg: 0, ay: 0 });
}

/* ——— مجموع طالب في فترة: صفّه في التقرير، ومنه رسالة ولي الأمر ——— */
export const perNew = () => ({ pres: 0, none: 0, abs: 0, exc: 0, pg: 0, first: "", last: "", rev: 0, tests: [], G: gEmpty(), lvl: 0, ex: [] });
/* يضاف كل سجل بترتيب التاريخ. work من newWork */
export function perAdd(p, e, work) {
  p.mode = e.mode;
  if (e.att === "حاضر" || REM(e.att)) { p.pres++; if (REM(e.att)) p.exc++; if (!hasWork(e)) p.none++; } if (e.att === "غائب") p.abs++; p.ex.push(...exL(e));
  if (!isAway(e)) {
    if (e.mode === "hifz" && e.surah) { p.pg += work(e).pg; if (!p.first) p.first = `${SN[e.surah - 1]} ${e.from}`; p.last = `${SN[(e.surah2 || e.surah) - 1]} ${e.to}`; }
    if (e.juz) p.juz = e.juz; if (e.lvl) p.lvl = e.lvl; if (e.rFrom) p.rev++; if (e.juzs) p.tests.push(...e.juzs); gAdd(p.G, e);
  }
  return p;
}

/* ——— إحصاءات الطالب ——— */
export function wkStats(rs, now = today()) {
  if (!rs.length) return null;
  const W = {}, work = newWork(rs), nw = k => ({ k, pres: 0, abs: 0, hz: 0, pg: 0, ay: 0, rev: 0, G: gEmpty() });
  rs.forEach(e => {
    const k = weekStart(e.date), w = W[k] = W[k] || nw(k);
    if (isAway(e)) { w.abs++; return; }
    if (e.att === "حاضر" || REM(e.att)) w.pres++;
    if (e.surah) { const n = work(e); w.pg += n.pg; w.ay += n.ay; w.hz++; }
    if (e.rFrom || (e.juzs && e.juzs.length)) w.rev++;
    gAdd(w.G, e);
  });
  const ks = Object.keys(W).sort(), a = ks[0], z = ks[ks.length - 1], L = [];
  for (let k = a; k <= z; k = addD(k, 7)) L.push(W[k] || nw(k));
  const sum = f => L.reduce((x, w) => x + w[f], 0), pg = sum("pg"), ay = sum("ay"), hz = sum("hz"), pres = sum("pres"), abs = sum("abs"), n = L.length;
  const cur = weekStart(now), n4 = Math.max(1, Math.min(4, Math.round((new Date(cur) - new Date(a)) / 6048e5) + 1));
  let pg4 = 0; for (let i = 0; i < n4; i++) pg4 += (W[addD(cur, -7 * i)] || { pg: 0 }).pg;
  const best = L.reduce((b, w) => w.pg > b.pg ? w : b, L[0]);
  return { L, n, act: L.filter(w => w.pres).length, pg, avg: pg / n, avgAy: ay / n, per: hz ? pg / hz : 0, avg4: pg4 / n4, n4, best: best.pg ? best : null, rate: pres + abs ? pres / (pres + abs) : 0 };
}
export const wkLbl = k => fmt(k, { day: "numeric", month: "short", year: "numeric" });
export const etaTxt = s => {
  const w = s.wk; if (!w || !w.avg || (s.mode || "hifz") !== "hifz" || !s.cv) return "";
  const n = Math.ceil((604 - s.cv) / w.avg);
  return n <= 0 ? "" : "≈ " + nT(n, ["أسبوع", "أسبوعين", "أسابيع", "أسبوعاً"]) + (n > 52 ? " (≈ " + (n / 52).toFixed(1) + " سنة)" : "");
};
/* الاختبارات الرسمية لطالب: كل المحاولات، والحالة حسب آخر محاولة لكل جزء/مستوى */
export function exStats(rs) {
  const at = [], last = {}, n = {};
  [...rs].sort((a, b) => a.date < b.date ? -1 : 1).forEach(e => exL(e).forEach(x => { n[x.j] = (n[x.j] || 0) + 1; const a = { ...x, date: e.date, try: n[x.j] }; at.push(a); last[x.j] = a; }));
  const L = Object.values(last).sort((a, b) => a.j - b.j), pass = L.filter(x => x.ok), fail = L.filter(x => !x.ok);
  return { at, last, pass, fail, avg: at.length ? mean(at.map(x => x.sc)) : 0 };
}
/* كل ما يُعرض عن الطالب من سجلاته (rs بأي ترتيب) */
export function profile(s, recs) {
  const rs = [...recs].sort((a, b) => a.date < b.date ? 1 : -1), G = gOf(rs);
  const work = newWork(rs); let pg = 0, pres = 0, abs = 0, exc = 0, none = 0;
  rs.forEach(e => {
    if (e.att === "حاضر" || REM(e.att)) { pres++; if (REM(e.att)) exc++; if (!hasWork(e)) none++; }
    if (e.att === "غائب") abs++;
    pg += work(e).pg;
  });
  return { ...s, rs, G, avg: wAvg(G, true), nr: gN(G), gn: G.nw, gr: G.rv, pg: r1(pg), pres, abs, exc, none, cv: cov(s, rs), wk: wkStats(rs), xs: exStats(rs) };
}

/* ——— خريطة المصحف: متى سُمعت كل صفحة محفوظة آخر مرة ——— */
/* المدى الذي سُمع في سجل واحد، كأزواج معرّفات آيات [من، إلى] */
export function heard(e) {
  if (isAway(e)) return [];
  const out = newRange(e), sur = (a, b) => { const x = Math.min(a, b), y = Math.max(a, b); out.push([SO[x - 1] + 1, SO[y]]); };
  if (e.rFrom) sur(e.rFrom, e.rTo || e.rFrom);
  [...(e.juzs || []), ...exL(e).map(x => x.j)].forEach(j => sur(...(j > 100 ? lvlRange(j - 100) : juzRange(j))));
  return out;
}
/* لكل صفحة: m = نصيب المحفوظ منها (0..1)، d = أيام منذ آخر سماع لأقدم آية محفوظة فيها (null = لم تُسمع منذ بدء التسجيل)، k = عدد العلامات */
export function mushafMap(s, rs, now = today()) {
  const { S, n, out } = path(s, rs), mem = new Uint8Array(AYAT + 1), last = new Int32Array(AYAT + 1), errs = {};
  for (let i = 0; i < n; i++) mem[S.seq[i]] = 1;
  out.forEach(([su, ay]) => mem.fill(1, gid(su, 1), gid(su, ay) + 1));
  rs.forEach(e => {
    const t = dayNo(e.date);
    heard(e).forEach(([a, b]) => { for (let g = a; g <= b; g++) if (last[g] < t) last[g] = t; });
    (e.mk || []).forEach(m => { if (m[1] >= 1 && m[1] <= SA[m[0] - 1]) { const g = gid(m[0], m[1]); errs[g] = (errs[g] || 0) + 1; } });
  });
  const T = dayNo(now), P = [];
  for (let p = 0; p < 604; p++) {
    let c = 0, old = Infinity, k = 0; const tot = PS[p + 1] - PS[p];
    for (let g = PS[p]; g < PS[p + 1]; g++) { if (mem[g]) { c++; old = Math.min(old, last[g]); } k += errs[g] || 0; }
    P.push({ p: p + 1, m: c / tot, d: c ? (old ? T - old : null) : null, k });
  }
  return { P, mem, last, T };
}
/* الآيات المحفوظة المتصلة في المصحف، كأزواج [من، إلى] */
export function memRuns(map) { const R = []; for (let g = 1; g <= AYAT; g++) if (map.mem[g]) { const a = g; while (map.mem[g + 1]) g++; R.push([a, g]); } return R; }
/* نصيب المحفوظ من كل جزء (بتقسيم صفحات المصحف): 30 قيمة من 0 إلى 1 */
export function juzFill(map) { const a = new Array(30).fill(0), n = new Array(30).fill(0); map.P.forEach(x => { const j = juzOfPage(x.p) - 1; a[j] += x.m; n[j]++; }); return a.map((v, i) => v / n[i]); }
/* درجة التماسك للعرض: 3 = خلال أسبوعين، 2 = خلال 45 يوماً، 1 = أقدم أو لم تُسمع */
const FRESH = [14, 45];
export const fresh = d => d == null ? 1 : d <= FRESH[0] ? 3 : d <= FRESH[1] ? 2 : 1;
/* السور المكتملة الحفظ مرتّبة من الأقدم سماعاً: لاقتراح المراجعة */
export function stale(map) {
  const L = [];
  for (let s = 1; s <= 114; s++) {
    let all = true, old = Infinity;
    for (let g = SO[s - 1] + 1; g <= SO[s]; g++) { if (!map.mem[g]) { all = false; break; } old = Math.min(old, map.last[g]); }
    if (all) L.push({ s, d: old ? map.T - old : null });
  }
  return L.sort((a, b) => (b.d ?? 1e6) - (a.d ?? 1e6));
}
/* اقتراح مراجعة بمقدار صفحتين تقريباً: مجموعة سور متجاورة تبدأ بأقدم سورة سماعاً */
export function suggestReview(map, dir, pages = 2) {
  const L = stale(map); if (!L.length) return null;
  const by = {}; L.forEach(x => by[x.s] = x);
  const step = dir === "up" ? 1 : -1, a = L[0].s; let b = a, pg = spg(a, 1, a, SA[a - 1]);
  while (by[b + step] && pg + spg(b + step, 1, b + step, SA[b + step - 1]) <= pages && (by[b + step].d ?? 1e6) >= Math.min(L[0].d ?? 1e6, FRESH[0])) { b += step; pg += spg(b, 1, b, SA[b - 1]); }
  return { a, b, d: L[0].d, pg };
}
/* مواضع التعثر المتكررة: [سورة، آية، كلمة، عدد المرات، آخر تاريخ] */
export function stumbles(rs) {
  const M = {};
  rs.forEach(e => (e.mk || []).forEach(([s, a, w, t]) => { const k = s + ":" + a + ":" + w, x = M[k] = M[k] || { s, a, w, n: 0, err: 0, date: "" }; x.n++; if (t === FATH) x.err++; if (e.date > x.date) x.date = e.date; }));
  return Object.values(M).sort((a, b) => b.err - a.err || b.n - a.n || (a.date < b.date ? 1 : -1));
}
/* غياب متتابع حتى آخر يوم مسجّل */
export function absStreak(rs) { let n = 0; for (const e of [...rs].sort((a, b) => a.date < b.date ? 1 : -1)) { if (!isAway(e)) break; n++; } return n; }

/* علامات السجل داخل ما سُمّع فيه */
export const recMarks = e => { const R = heard(e); return (e.mk || []).filter(m => { const g = gid(m[0], m[1]); return R.some(([a, b]) => g >= a && g <= b); }); };
/* مواضع المراجعة لولي الأمر، سطر لكل سورة: «المرسلات: فتح في 14 و16، تنبيه في 13» */
const linesOf = mk => {
  const M = {}; mk.forEach(([s, a, , t]) => { const x = M[s] = M[s] || { [FATH]: new Set(), [TANBIH]: new Set() }; x[t]?.add(a); });
  const T = (n, A) => { const L = [...A].sort((x, y) => x - y); return !L.length ? "" : n + (L.length === 1 ? " في الآية " : L.length === 2 ? " في الآيتين " : " في الآيات ") + L.join(" و"); };
  return Object.keys(M).map(s => `${SN[s - 1]}: ` + [T("فتح", M[s][FATH]), T("تنبيه", M[s][TANBIH])].filter(Boolean).join("، "));
};
export const markLines = e => linesOf(recMarks(e));
/* وزن العلامة عند اختيار الأكثر تعثراً */
export const mkW = m => m[3] === FATH ? TF : 1;
/* أكثر الآيات تعثراً في عدة سجلات، كل آية مرة واحدة بأشدّ ما كان فيها. عند التساوي الأحدث أولاً */
function topAyat(rs, max) {
  const M = new Map(); [...rs].reverse().forEach(e => recMarks(e).forEach(m => { const k = gid(m[0], m[1]), x = M.get(k) || { m: [m[0], m[1], 0, TANBIH], v: 0 }; x.v += mkW(m); if (m[3] === FATH) x.m[3] = FATH; M.set(k, x); }));
  const L = [...M.values()].sort((a, b) => b.v - a.v); return { mk: L.slice(0, max).map(x => x.m), cut: L.length > max };
}
const nextT = (s, e) => { if (gvNew(e) === 1) return `• التالي: إعادة ${rngT(e)}`; const n = nextAfter(sDir(s), e.surah2 || e.surah, e.to); return n ? `• التالي: من ${SN[n[0] - 1]} آية ${n[1]}` : ""; };
const MKEY = "   (الفتح: لُقّن الكلمة. التنبيه: نُبّه فصحّح بنفسه)";
/* رسالة ولي الأمر */
export function parentMsg(s, e, hname) {
  const L = ["السلام عليكم ورحمة الله وبركاته", `تقرير الطالب ${s.name} — ${fmt(e.date)} (${hijri(e.date)})`, ""];
  if (isAway(e)) L.push("• الحضور: غائب");
  else {
    L.push("• الحضور: " + attL(e.att));
    if (e.surah) L.push(`• الحفظ الجديد: ${rngT(e)}${e.gNew ? " — " + e.gNew : ""}`);
    if (e.rFrom) L.push(`• المراجعة: ${revT(e)}${e.gRev ? " — " + e.gRev : ""}`);
    if (e.juzs && e.juzs.length) L.push(`• اختبار تجريبي: ${e.juzs.map(pn).join("، ")}${e.gRev ? " — " + e.gRev : ""}`);
    exL(e).forEach(x => L.push("• " + exT(x)));
    if (!hasWork(e)) L.push("• لم يُسجّل له إنجاز اليوم");
    const K = markLines(e); if (K.length) L.push("• مواضع تحتاج إلى مراجعة أكثر:", ...K.map(x => "   - " + x), MKEY);
    const n = e.surah && nextT(s, e); if (n) L.push(n);
  }
  if (e.note) L.push("• ملاحظة المعلم: " + e.note);
  L.push("", "حلقة " + hname + " — حلقات جامع العجلان");
  return L.join("\n");
}
/* ——— رسالة فترة: أسبوع أو شهر أو فصل ——— */
const HS = ["حصة واحدة", "حصتين", "حصص", "حصة"], outOf5 = a => a.length ? `${gLabel(mean(a))} (${r1(mean(a))} من 5)` : "";
/* الحضور بالكلام: «حضر 3 من 4 حصص» */
export const attT = p => { const n = p.pres + p.abs; return !p.pres ? "غاب عن " + nT(n, HS) : p.abs ? `حضر ${p.pres} من ${nT(n, HS)}` : n === 1 ? "حضر حصة واحدة" : n === 2 ? "حضر الحصتين" : `حضر كل الحصص (${n})`; };
/* من أول ما حفظه في الفترة إلى آخره */
export function spanT(rs) {
  const H = rs.filter(e => e.surah && !isAway(e)); if (!H.length) return "";
  const f = H[0], l = H[H.length - 1], z = l.surah2 || l.surah;
  return H.every(e => e.surah === f.surah && (e.surah2 || e.surah) === f.surah) ? rngT({ surah: z, from: Math.min(...H.map(e => e.from)), to: Math.max(...H.map(e => e.to)) }) : `${SN[f.surah - 1]} ${f.from} – ${SN[z - 1]} ${l.to}`;
}
/* rs سجلات الطالب في الفترة، الأقدم أولاً، وp مجموعها من perAdd. x: { title, label, hij, till: آخر يوم إن لم تنتهِ الفترة, long: شهر أو فصل, plan, pages: محفوظه كله، now: آخر حفظ له داخل الفترة } */
export function periodMsg(s, rs, p, x, hname) {
  const L = ["السلام عليكم ورحمة الله وبركاته", `${x.title} للطالب ${s.name}`, `${x.label} (${x.hij})${x.till ? "، حتى " + fmt(x.till) : ""}`, ""], add = (c, t) => { if (c) L.push("• " + t); }, on = rs.filter(e => !isAway(e)), day = d => fmt(d, x.long ? { day: "numeric", month: "long" } : undefined);
  add(1, "الحضور: " + attT(p) + (p.exc ? `، منها ${nT(p.exc, ["حصة واحدة", "حصتان", "حصص", "حصة"])} عن بعد` : ""));
  const off = rs.filter(isAway).map(e => day(e.date)); add(p.pres && off.length && off.length < 6, "أيام الغياب: " + off.join("، "));
  add(p.none, "حضر دون تسميع: " + nT(p.none, ["مرة واحدة", "مرتان", "مرات", "مرة"]));
  const nw = outOf5(p.G.nw), rv = outOf5(p.G.rv), span = spanT(rs);
  add(span, `الحفظ الجديد: ${span}${r1(p.pg) ? `، ${pgT(p.pg)}` : ""}${nw ? " — " + nw : ""}`);
  add(p.rev, `المراجعة: ${x.long ? nT(p.rev, ["مراجعة واحدة", "مراجعتان", "مراجعات", "مراجعة"]) : [...new Set(on.filter(e => e.rFrom).map(revT))].join("، ")}${rv ? " — " + rv : ""}`);
  add(p.tests.length, `اختبار تجريبي: ${[...new Set(p.tests)].sort((a, b) => a - b).map(pn).join("، ")}${rv && !p.rev ? " — " + rv : ""}`);
  p.ex.forEach(e => add(1, exT(e)));
  add([p.G.nw, p.G.rv, p.G.ex].filter(a => a.length).length > 1 && wAvg(p.G), "المتوسط العام: " + outOf5([wAvg(p.G)]));
  add(x.plan, "خطة الحفظ: " + x.plan); add(x.pages, `مجموع ما يحفظه الآن: ${pgT(x.pages)}`);
  const K = topAyat(rs, x.long ? 12 : 20); if (K.mk.length) L.push(K.cut ? "• أكثر المواضع حاجة إلى المراجعة:" : "• مواضع تحتاج إلى مراجعة أكثر:", ...linesOf(K.mk).map(t => "   - " + t), MKEY);
  const n = x.now && nextT(s, x.now); if (n) L.push(n);
  const N = rs.filter(e => e.note).slice(-3); if (N.length) L.push("• ملاحظات المعلم:", ...N.map(e => `   - ${day(e.date)}: ${e.note}`));
  L.push("", "حلقة " + hname + " — حلقات جامع العجلان");
  return L.join("\n");
}
export { SN, SA, LN, PARTS };
