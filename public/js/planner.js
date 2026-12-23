// محرّك خطة الحفظ: يحفظ الطالب كل يوم (عدا أيام المراجعة/الراحة)، ويُسمّع ما حفظه منذ الحصة السابقة في كل حصة.
// الوحدة: صفحات مصحف المدينة (604). الهوامش: بعد كل جزء، وبعد كل مستوى (المستويات نفسها في التطبيق). دوال خالصة بلا DOM
import { SN, SA, LN, PARTS, AYAT, gid, sa, seqOf, r1, clamp } from "./quran.js";
import { addD, dow, fmt, weekStart, today, dyT, nT, wkG, pgT } from "./dates.js";
import { isAway, GR } from "./records.js";

const N = AYAT;
export const JPG = 604 / 30;
/* الأجزاء كما في «مراجعة جزء» في التطبيق (PARTS): كل جزء سور كاملة، فيكتمل الجزء بإتمام آخر سورة منه */
const JZ = PARTS.map(p => p[0]);
export const planDefaults = () => { const t = today(); return { dir: "down", sS: 114, sA: 1, name: "", start: addD(t, 1), goalN: 5, goalU: "juz", deadline: addD(t, 366), pace: 5, paceU: "week",
  mem: [1, 1, 1, 1, 1, 1, 1], cls: [1, 0, 1, 1, 0, 0, 0], hol: [], bJ: 7, bL: 14, pre: 0, note: "" }; };
const PK = ["dir", "sS", "sA", "name", "start", "goalN", "goalU", "deadline", "pace", "paceU", "mem", "cls", "hol", "bJ", "bL", "pre", "note"];
export const pick = o => { const x = {}; PK.forEach(k => { if (o[k] !== undefined) x[k] = o[k]; }); return x; };
export const memDays = P => P.mem.filter(Boolean).length;
export const weekly = P => P.paceU === "week" ? +P.pace : +P.pace * memDays(P);
export const goalPages = P => P.goalU === "juz" ? P.goalN * JPG : +P.goalN;

/* المحاكاة يوماً بيوم */
export function simulate(P, wk = weekly(P)) {
  const S = seqOf(P.dir), cum = S.cum, mc = memDays(P);
  if (!(P.sA >= 1 && P.sA <= SA[P.sS - 1])) return { err: "رقم الآية خارج السورة (" + SN[P.sS - 1] + ": " + SA[P.sS - 1] + " آية)" };
  if (!P.start) return { err: "اختر تاريخ البدء" };
  if (!mc) return { err: "اختر يوماً واحداً على الأقل للحفظ" };
  if (!(wk > 0)) return { err: "اكتب مقدار الحفظ" };
  if (!(goalPages(P) > 0)) return { err: "اكتب الهدف" };
  const p0 = S.pos[gid(P.sS, P.sA)], left = cum[N] - cum[p0];
  const gW = Math.min(cum[p0] + goalPages(P), cum[N]);
  let gI = p0 + 1; while (gI < N && cum[gI + 1] <= gW) gI++; if (gI < N && gW - cum[gI] > cum[gI + 1] - gW) gI++;
  const daily = wk / mc, days = [], ev = [];
  let p = p0, acc = cum[p0], buf = P.pre | 0, bufL = P.pre ? "مراجعة قبل البدء" : "", end = null;
  const dJ = S.juz.map(x => x < p0), dL = S.lvl.map(x => x < p0);
  for (let i = 0; i < 365 * 8 && !end; i++) {
    const d = addD(P.start, i), w = dow(d), h = P.hol.find(x => d >= x.a && d <= x.b);
    if (h) { days.push({ d, w, t: "hol", n: h.n || "إجازة" }); continue; }
    if (buf > 0) { buf--; days.push({ d, w, t: "buf", n: bufL }); continue; }
    if (!P.mem[w]) { days.push({ d, w, t: "rest" }); continue; }
    acc += daily; const tg = Math.min(acc, cum[gI]);
    let q = p + 1; while (q < gI && cum[q + 1] <= tg) q++; if (q < gI && tg - cum[q] > cum[q + 1] - tg) q++;
    /* إذا كانت نهاية سورة قريبة من مقدار اليوم فقف عندها */
    let best = -1; for (let k = Math.max(p + 1, q - 40); k <= Math.min(gI, q + 40); k++) if ((k === N || sa(S.seq[k])[1] === 1) && Math.abs(cum[k] - tg) <= daily * .2 && (best < 0 || Math.abs(cum[k] - tg) < Math.abs(cum[best] - tg))) best = k;
    if (best > p) q = best;
    /* لا يتجاوز اليوم نهاية جزء أو مستوى: يقف عندها ليبدأ هامش المراجعة */
    S.juz.forEach((x, j) => { if (!dJ[j] && x >= p && x + 1 < q) q = x + 1; }); S.lvl.forEach((x, l) => { if (l && !dL[l] && x >= p && x + 1 < q) q = x + 1; });
    days.push({ d, w, t: "mem", f: p, to: q, pg: cum[q] - cum[p] }); p = q;
    const jz = [], lv = [];
    S.juz.forEach((x, j) => { if (!dJ[j] && x < q) { dJ[j] = true; jz.push(JZ[j]); } });
    S.lvl.forEach((x, l) => { if (l && !dL[l] && x < q) { dL[l] = true; lv.push(l); } });
    jz.forEach(j => ev.push({ d, k: "juz", n: j })); lv.forEach(l => ev.push({ d, k: "lvl", n: l }));
    if (p >= gI) { end = d; break; }
    if (lv.length && P.bL > 0) { buf = +P.bL; bufL = "مراجعة المستوى (" + lv.map(l => LN[l]).join("، ") + ")"; }
    else if (jz.length && P.bJ > 0) { buf = +P.bJ; bufL = "مراجعة الجزء " + jz.join(" و"); }
  }
  return { days, ev, end, p0, gI, left, capped: goalPages(P) > left + .01, S };
}

/* أقل وتيرة أسبوعية تُنهي الهدف قبل الموعد */
export function needPace(P) {
  if (!P.deadline) return null;
  const ok = w => { const r = simulate(P, w); return r.end && r.end <= P.deadline; };
  if (!ok(140)) return Infinity;
  let lo = .1, hi = 140;
  for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; ok(m) ? hi = m : lo = m; }
  let w = Math.ceil(hi * 2) / 2; while (!ok(w)) w += .5; return w;
}

/* النصوص */
export const rt = (S, f, t) => {
  if (t <= f) return "";
  const [s1, a1] = sa(S.seq[f]), [s2, a2] = sa(S.seq[t - 1]);
  return s1 === s2 ? SN[s1 - 1] + " " + (a1 === a2 ? a1 : a1 + "–" + a2) : SN[s1 - 1] + " " + a1 + " – " + SN[s2 - 1] + " " + a2;
};
export const nf = v => String(r1(v));
export const jzT = v => nT(r1(v), ["جزء واحد", "جزآن", "أجزاء", "جزءاً"]).replace(/(\.\d+) جزءاً/, "$1 جزء");
export const jzG = v => nT(r1(v), ["جزءاً واحداً", "جزأين", "أجزاء", "جزءاً"]).replace(/(\.\d+) جزءاً/, "$1 جزء");
export const sessTxt = (S, s) => !s ? "" : s.pg ? rt(S, s.f, s.to) + " · " + nf(s.pg) + "\u00a0ص" + (s.rev ? " + " + s.rev : "") : s.rev ? s.rev : "مراجعة";

/* التسميع في الحصص، ثم الصفوف الأسبوعية */
export function build(P, r) {
  const S = r.S, sess = []; let pend = null;
  const flush = c => { sess.push({ d: c.d, w: c.w, f: pend && pend.f, to: pend && pend.to, pg: pend ? pend.pg : 0, rev: c.t === "buf" ? c.n : "" }); pend = null; };
  for (const x of r.days) {
    if (x.t === "mem") pend = pend ? { f: pend.f, to: x.to, pg: pend.pg + x.pg } : { f: x.f, to: x.to, pg: x.pg };
    if (P.cls[x.w] && x.t !== "hol") flush(x);
  }
  if (pend) for (let i = 1; i < 21; i++) { const d = addD(r.days[r.days.length - 1].d, i), w = dow(d); if (P.cls[w] && !P.hol.find(h => d >= h.a && d <= h.b)) { flush({ d, w, t: "x" }); break; } }
  const W = {}, row = d => { const k = weekStart(d); return W[k] = W[k] || { k, f: -1, to: -1, pg: 0, ss: {}, buf: {}, hol: new Set(), ev: [], mem: 0 }; };
  r.days.forEach(x => {
    const w = row(x.d);
    if (x.t === "mem") { if (w.f < 0) w.f = x.f; w.to = x.to; w.pg += x.pg; w.mem++; }
    if (x.t === "buf") w.buf[x.n] = (w.buf[x.n] || 0) + 1; if (x.t === "hol") w.hol.add(x.n);
  });
  sess.forEach(s => { row(s.d).ss[s.w] = s; });
  r.ev.forEach(e => row(e.d).ev.push(e));
  const rows = Object.values(W).sort((a, b) => a.k < b.k ? -1 : 1);
  rows.forEach(w => {
    w.kind = w.mem ? "" : Object.keys(w.buf).length ? "buf" : w.hol.size ? "hol" : "";
    w.notes = [...w.ev.map(e => "✓ أتمّ " + (e.k === "juz" ? "الجزء " + e.n : "المستوى (" + LN[e.n] + ")")), ...Object.entries(w.buf).map(([n, c]) => n + " (" + dyT(c) + ")"), ...w.hol];
  });
  return { sess, rows, S };
}

/* ——— متابعة خطة معتمدة ——— */
const RC = new Map();
function runFor(pl) {
  const key = JSON.stringify(pick(pl)); if (RC.has(key)) return RC.get(key);
  const P = { ...planDefaults(), ...pick(pl) }, r = simulate(P), out = r.err ? null : { r, B: build(P, r) };
  if (RC.size > 80) RC.clear(); RC.set(key, out); return out;
}
/* أين يُفترض أن يكون الطالب (آخر حصة حتى التاريخ) مقارنة بأبعد موضع سجّله فعلاً */
export function planStatus(s, rs, at) {
  const pl = s && s.plan; if (!pl || !pl.start) return null;
  if (at < pl.start) return { k: "wait", txt: "تبدأ " + fmt(pl.start, { day: "numeric", month: "short" }) };
  const x = runFor(pl); if (!x) return null; const { r, B } = x, S = r.S;
  let exp = r.p0; for (const se of B.sess) { if (se.d > at) break; if (se.pg) exp = se.to; }
  let act = -1; (rs || []).forEach(e => { if (!e.surah || e.date > at || isAway(e)) return; const b = e.surah2 || e.surah, t = Math.min(e.to, SA[b - 1]); if (!(t >= 1)) return; act = Math.max(act, S.pos[gid(b, t)] + 1); });
  if (act < 0) act = r.p0;
  const mc = Math.max(1, (pl.mem || []).filter(Boolean).length), wk = pl.paceU === "day" ? +pl.pace * mc : +pl.pace, daily = wk / mc;
  if (act >= r.gI) return { k: "done", txt: "أتمّ الخطة" };
  const d = S.cum[act] - S.cum[exp], dd = Math.max(1, Math.round(Math.abs(d) / daily));
  if (Math.abs(d) <= Math.max(.5, wk * .2)) return { k: "on", txt: "على الخطة", d };
  return d > 0 ? { k: "ahead", txt: "متقدم " + nf(d) + " ص (≈ " + dyT(dd) + ")", d } : { k: "behind", txt: "متأخر " + nf(-d) + " ص (≈ " + dyT(dd) + ")", d };
}
/* الحالة الآن: لا تُحسب حصة اليوم على الطالب قبل أن يُسمّع فيها. بها تتفق كل الشاشات على حالة واحدة */
export const planNow = (s, rs, now = today()) => planStatus(s, rs, (rs || []).some(e => e.date === now) ? now : addD(now, -1));
/* موضع الطالب على مسار خطته: نصيب ما أتمّه وما يُفترض أن يبلغه حتى التاريخ (0..1 من صفحات الخطة) */
export function planTrack(s, at) {
  const pl = s && s.plan, x = pl && pl.start && runFor(pl); if (!x) return null;
  const { r, B } = x, S = r.S, c0 = S.cum[r.p0], len = S.cum[r.gI] - c0, f = k => clamp((S.cum[k] - c0) / len, 0, 1), L = s.last || {};
  let exp = r.p0, act = r.p0; for (const se of B.sess) { if (se.d > at) break; if (se.pg) exp = se.to; }
  if (L.surah && L.to) act = Math.max(act, S.pos[gid(L.surah, Math.min(L.to, SA[L.surah - 1]))] + 1);
  return { done: f(act), exp: f(exp), end: r.end, goal: sa(S.seq[r.gI - 1]), from: sa(S.seq[r.p0]), pages: len };
}
export const stShort = { on: "على الخطة", behind: "متأخر", ahead: "متقدم", done: "أتمّ", wait: "خطة" };
/* للتسجيل اليومي: المطلوب في هذا اليوم، والحالة قبل تسميعه (أو بعده إن سُجّل) */
export function planToday(s, date, rec) {
  const pl = s && s.plan; if (!pl || !pl.start) return null; const x = runFor(pl); if (!x) return null;
  const { r, B } = x, S = r.S, L = s.last || {}, rs = [];
  if (L.surah && L.to) rs.push({ surah: L.surah, surah2: L.surah, to: L.to, date: "0000", att: "حاضر" });
  if (rec && rec.surah) rs.push(rec);
  const st = planStatus(s, rs, rec ? date : addD(date, -1));
  if (date < pl.start) return { st, txt: "تبدأ الخطة " + fmt(pl.start) };
  const se = B.sess.find(x => x.d === date), h = (pl.hol || []).find(x => date >= x.a && date <= x.b);
  let exp = r.p0; for (const x of B.sess) { if (x.d > date) break; if (x.pg) exp = x.to; }
  let act = r.p0; rs.forEach(e => { const b = e.surah2 || e.surah, t = Math.min(e.to, SA[b - 1]); if (t >= 1) act = Math.max(act, S.pos[gid(b, t)] + 1); });
  const txt = h ? "إجازة: " + (h.n || "إجازة") : se ? (se.pg ? rt(S, se.f, se.to) + " · " + pgT(se.pg) + (se.rev ? " + " + se.rev : "") : se.rev || "مراجعة") : r.end && date > r.end ? "انتهت الخطة" : "لا تسميع في الخطة هذا اليوم";
  return { st, txt, rev: !!(se && se.rev && !se.pg), end: exp > act && exp > 0 ? sa(S.seq[exp - 1]) : null, endTxt: exp > act ? rt(S, act, exp) : "" };
}

/* ——— اقتراح الوتيرة من سجل الطالب ——— */
export function mkRule(a) {
  const base = a.avg4 > 0 ? a.avg4 : a.avgW, g = a.gNew || a.gAll;
  let m = 1, bm = 1, pre = 0, why = "";
  if (!g) why = "لا يوجد تقييم للحفظ، فبقيت الوتيرة كما هي";
  else if (g >= 4.5) { m = 1.1; why = "رفع 10% لأن تقييم الحفظ ممتاز (" + g.toFixed(2) + ")"; }
  else if (g >= 3.5) why = "بدون تعديل لأن تقييم الحفظ جيد جداً (" + g.toFixed(2) + ")";
  else if (g >= 2.5) { m = .8; bm = 1.5; why = "خفض 20% وهوامش مراجعة أطول بـ50% لأن تقييم الحفظ " + GR[5 - Math.round(g)] + " (" + g.toFixed(2) + ")"; }
  else { m = .65; bm = 1.5; pre = 7; why = "خفض 35% وهوامش أطول بـ50% وأسبوع مراجعة قبل البدء لأن تقييم الحفظ ضعيف (" + g.toFixed(2) + ")"; }
  const pace = base > 0 ? Math.max(.5, Math.round(base * m * 2) / 2) : 0;
  return { base, m, bm, pre, why, pace, from: a.avg4 > 0 ? "متوسط آخر " + wkG(a.n4 || 4) : "متوسطه الأسبوعي العام" };
}
const SNi = n => SN.indexOf(String(n).trim()) + 1;
/* قراءة نص المدى من تقرير Excel */
export function parseRng(t) {
  t = String(t || "").trim();
  let m = t.match(/^(.+?) (\d+) [–-] (.+?) (\d+)$/); if (m && SNi(m[1]) && SNi(m[3])) return [SNi(m[1]), +m[2], SNi(m[3]), +m[4]];
  m = t.match(/^(.+?) (\d+)[–-](\d+)$/); if (m && SNi(m[1])) return [SNi(m[1]), +m[2], SNi(m[1]), +m[3]]; return null;
}
export { SNi };
