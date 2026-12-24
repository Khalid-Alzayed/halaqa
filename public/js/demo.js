// حلقة تجريبية تعمل كلها داخل المتصفح: أسماء وسجلات مختلقة، ولا يُرسل منها شيء للخادم.
// تُفتح من شاشة الدخول أو بإضافة #demo إلى الرابط
import { SA, PARTS, seqOf, sa, gid } from "./quran.js";
import { today, addD, isCls, snap } from "./dates.js";
import { GR, FATH, TANBIH, deriveLast } from "./records.js";

const rnd = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const H = [["d1", "أ. سالم", true], ["d2", "أ. ياسر"], ["d3", "أ. منصور"]];
/* الاسم، موضع البداية (سورة)، الاتجاه، آيات الحصة، الجودة 0..1، المواظبة */
const ST = {
  d1: [["عمر السالم", 72, "down", 9, .95, .98], ["يوسف المطيري", 78, "down", 8, .8, .95], ["إبراهيم الحربي", 58, "down", 7, .85, .9], ["سعد القحطاني", 90, "down", 5, .55, .8], ["خالد الشهري", 66, "down", 8, .9, .97],
    ["ريان الزهراني", 83, "down", 6, .7, .92], ["عبد الله الدوسري", 2, "up", 8, .9, .95], ["فهد العنزي", 101, "down", 4, .45, .7], ["أنس الغامدي", 50, "down", 12, .97, .99], ["معاذ البقمي", 75, "down", 9, .75, .9], ["تركي السبيعي", 87, "down", 5, .6, .88], ["بدر العتيبي", 69, "down", 8, .82, .93]],
  d2: [["زياد الرشيد", 80, "down", 7, .8, .95], ["محمد الأحمد", 62, "down", 9, .88, .92], ["عاصم الجهني", 91, "down", 5, .6, .85], ["حمزة العمري", 73, "down", 8, .75, .9], ["سلمان المالكي", 85, "down", 6, .7, .9], ["نواف الشمري", 46, "down", 10, .92, .96], ["مشعل الثبيتي", 97, "down", 4, .5, .75]],
  d3: [["أسامة الخالدي", 78, "down", 8, .85, .94], ["راكان الفيفي", 88, "down", 5, .65, .9], ["وليد الأسمري", 60, "down", 9, .9, .97], ["هشام القرني", 70, "down", 7, .7, .85], ["ماجد البلوي", 93, "down", 5, .55, .8]],
};
const NOTES = ["يحتاج تثبيت قبل الحصة القادمة", "أداء متقن، بارك الله فيه", "مراجعة أحكام المد", "تحسّن واضح في المخارج"];

function seed() {
  const D = new Map(), now = snap(today(), -1), from = addD(now, -100); let num = 1;
  H.forEach(([id, name], i) => D.set("teachers/" + id, { name, t: i + 1 }));
  for (const h in ST) ST[h].forEach(([name, start, dir, size, q, att], i) => {
    const R = rnd(num * 7919 + 13), sid = h + "s" + (i + 1), S = seqOf(dir), I = (a, b) => a + Math.floor(R() * (b - a + 1));
    let k = S.pos[gid(start, 1)], ex = 0, lastDone = null; const recs = [];
    const grade = () => { const v = q + (R() - .5) * .5; return GR[v > .85 ? 0 : v > .65 ? 1 : v > .45 ? 2 : v > .25 ? 3 : 4]; };
    const mk = (e, n) => { const m = []; for (let j = 0; j < n; j++) { const g = S.seq[Math.max(0, k - 1 - I(0, size - 1))], [s, a] = sa(g); m.push([s, a, I(1, SA[s - 1] > 100 ? 6 : 3), R() < .3 ? FATH : TANBIH]); } if (m.length) e.mk = m; };
    for (let d = from; d <= now; d = addD(d, 1)) {
      if (!isCls(d)) continue;
      if (d === now && h === "d1" && i > 4) continue;                     /* اليوم: خمسة سُجّلوا والباقي ينتظر */
      const e = { sid, name, date: d, hid: h, t: 1, mode: "hifz", att: R() > att ? "غائب" : R() < .05 ? "عن بعد" : "حاضر" };
      if (d === now && h === "d1") e.att = i === 3 ? "غائب" : "حاضر";
      if (e.att !== "غائب") {
        const n = Math.max(2, size + I(-2, 2)), [s1, a1] = sa(S.seq[k]); let to = Math.min(SA[s1 - 1], a1 + n - 1); if (SA[s1 - 1] - to < 3) to = SA[s1 - 1];
        Object.assign(e, { surah: s1, from: a1, surah2: s1, to, gNew: grade() }); k += to - a1 + 1;
        if (to === SA[s1 - 1]) lastDone = s1;
        mk(e, e.gNew === GR[0] ? 0 : e.gNew === GR[1] ? I(0, 2) : I(2, 5));
        if (R() < .55 && start !== s1) { const span = I(1, 4), b = dir === "up" ? Math.max(1, s1 - 1) : Math.min(114, s1 + I(1, 20)); const c = dir === "up" ? Math.max(1, b - 1) : Math.min(114, b + span); Object.assign(e, { rFrom: Math.min(b, c), rTo: Math.max(b, c), gRev: grade() }); }
        const P = PARTS.find(p => lastDone === (dir === "up" ? p[4] : p[3]));
        if (P && ex !== P[0]) { ex = P[0]; const sc = Math.round(62 + q * 34 + (R() - .5) * 14); e.ex = [{ j: P[0], sc: Math.min(100, sc), ok: sc >= 60 }]; }
        if (R() < .07) e.note = NOTES[I(0, 3)];
      }
      recs.push(e); D.set("recs/" + sid + "_" + d, e);
    }
    if (start < 90 && dir === "down" && i % 2 === 0 && recs[8] && recs[8].att !== "غائب") { const sc = Math.round(64 + q * 34); recs[8].ex = [{ j: 30, sc, ok: sc >= 60 }]; }
    const s = { name, num: num++, hid: h, order: i + 1, mode: "hifz", dir, last: deriveLast({}, recs, null), base: dir === "down" && start < 114 ? { surah: start + 1, to: SA[start], date: addD(from, -1) } : undefined };
    if (h === "d1" && [0, 1, 3, 8].includes(i)) { const r0 = recs.find(e => e.surah && e.date >= addD(now, -42)); if (r0) s.plan = { dir, sS: r0.surah, sA: r0.from, name, start: r0.date, goalN: 2, goalU: "juz", deadline: addD(now, 200), pace: [3, 1.2, 0, 1.2, 0, 0, 0, 0, 3.4][i], paceU: "week", mem: [1, 1, 1, 1, 1, 0, 1], cls: [1, 0, 1, 1, 0, 0, 0], hol: [], bJ: 5, bL: 7, pre: 0, note: "", t: Date.parse(r0.date) }; }
    D.set("students/" + sid, s);
  });
  return D;
}
export function demoBackend() {
  const D = seed(), me = H[0][0], sub = p => [...D].filter(([k]) => k.startsWith(p + "/") && k.split("/").length === p.split("/").length + 1);
  const merge = (a, b) => { for (const k in b) { const o = v => v && typeof v === "object" && !Array.isArray(v); if (o(b[k]) && o(a[k])) merge(a[k], b[k]); else a[k] = b[k]; } return a; };
  const cp = o => JSON.parse(JSON.stringify(o));
  return async (path, m, body) => {
    await new Promise(r => setTimeout(r, 30));
    const u = new URL("http://x/" + path), P = u.searchParams, r = u.pathname.slice(1), p = P.get("p"), bad = (status, error) => { throw { status, code: error, error }; };
    if (r === "me") return { tid: me, admin: true };
    if (r === "migrate") return { migrated: false };
    if (r === "coll") {
      let L = sub(p); const g = P.get("gte"), l = P.get("lte"); if (g) L = L.filter(([, d]) => d.date >= g); if (l) L = L.filter(([, d]) => d.date <= l);
      P.getAll("eq").forEach(e => { const i = e.indexOf(":"); L = L.filter(([, d]) => String(d[e.slice(0, i)]) === e.slice(i + 1)); });
      return { docs: L.map(([k, d]) => ({ id: k.split("/").pop(), data: cp(d) })), next: null };
    }
    if (r === "doc") {
      if (m === "GET") return { exists: D.has(p), data: D.has(p) ? cp(D.get(p)) : null };
      if (m === "DELETE") { D.delete(p); return { ok: 1 }; }
      const d = m === "PATCH" ? merge(cp(D.get(p)), body) : body;
      if (p.startsWith("students/") && d.num === undefined) d.num = Math.max(0, ...sub("students").map(([, s]) => s.num || 0)) + 1;
      D.set(p, d); return { ok: 1 };
    }
    if (r === "recs") return { items: body.items.map(x => {
      const k = "recs/" + x.sid + "_" + x.date, s = D.get("students/" + x.sid), old = D.get(k); if (!s) bad(404, "no_student");
      if (x.rec) D.set(k, x.rec); else D.delete(k);
      const rs = sub("recs").map(([, e]) => e).filter(e => e.sid === x.sid); s.last = deriveLast(s.last, rs, s.base, x.rec ? null : old);
      if (x.rec && !rs.some(e => e.date > x.date)) s.mode = x.rec.mode; return { sid: x.sid, date: x.date, ok: 1, student: cp({ last: s.last, mode: s.mode }) }; }) };
    if (r === "order") { body.ids.forEach((id, i) => D.get("students/" + id).order = i + 1); return { ok: 1 }; }
    const mv = (s, to) => { s.moves = [...(s.moves || []), { from: s.hid, to, at: today(), by: me }]; s.hid = to; s.order = Date.now(); delete s.archived; };
    if (r === "move") { mv(D.get("students/" + body.sid), body.to); return { ok: 1 }; }
    if (r.startsWith("halaqa/")) {
      const t = D.get("teachers/" + body.tid), mine = sub("students").map(([, s]) => s).filter(s => s.hid === body.tid && !s.archived), a = r.slice(7);
      if (a === "rename") t.name = body.name; if (a === "restore") t.deleted = false; if (a === "token") return { token: "demo-token" };
      if (a === "moveall") { mine.forEach(s => mv(s, body.to)); return { moved: mine.length }; }
      if (a === "delete") { mine.forEach(s => body.moveTo ? mv(s, body.moveTo) : s.archived = true); t.deleted = true; }
      return { ok: 1 };
    }
    bad(400, "demo");
  };
}
