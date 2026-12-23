// جلسة التسميع: ملء الشاشة على الجوال، وبجانب الحلقة على الشاشات الواسعة
import { $, esc, ic, morph, segBtn, toast, buzz, DESK, openLayer, dropLayer, shortNames } from "./ui.js";
import { S, saveRecs, recsOf, onChange } from "./store.js";
import { SN, SA, LN, LV, LT, PARTS, gid, sa, seqOf, spg, cnt, pageOf, clamp, seg as segPg, SO } from "./quran.js";
import { fmt, agoT, dayNo, pgT, ayT } from "./dates.js";
import { ATT, MODE, GR, EX_MAX, EX_PASS, isAway, mkDraft, fixR, checkDraft, toRec, testJ, curR, summary, rngT, exN, deriveLast, sDir, mkT, suggestGrade, redoT, mushafMap, suggestReview, stumbles } from "./records.js";
import { planToday } from "./planner.js";
import { rosette } from "./rosette.js";
import { circle, nextOf, roster } from "./circle.js";
import { openMushaf, closeMushaf, repaintMushaf, mushafOpen, seqRanges, loadMushaf } from "./mushaf.js";
import { shareStudent } from "./share.js";

let id = null, d = null, base = "", err = "", hist = null, manual = false, delAsk = false;
const el = () => $("#session");
const NOTES = ["يحتاج تثبيت", "أداء متقن", "مراجعة التجويد", "لم يحفظ المقرر"];

/* ——— مدى الحفظ بترتيب حفظ الطالب ——— */
const S0 = () => seqOf(sDir(S.stu(id)));
const okNew = () => d.from >= 1 && d.from <= SA[d.surah - 1] && d.to >= 1 && d.to <= SA[d.surah2 - 1] && (d.surah !== d.surah2 || d.to >= d.from);
const ends = () => { if (!okNew()) return null; const q = S0(), a = q.pos[gid(d.surah, d.from)], b = q.pos[gid(d.surah2, d.to)]; return b >= a ? [a, b] : null; };
const setEnd = k => { const [s, a] = sa(S0().seq[k]); d.surah2 = s; d.to = a; };
/* آخر آية تُكمل v صفحة من البداية */
const endFor = v => { const q = S0(), [a] = ends() || [0]; let k = a; while (k < 6235 && q.cum[k + 1] - q.cum[a] < v - .02) k++; return k; };
const newPages = () => okNew() ? spg(d.surah, d.from, d.surah2, d.to) : 0;
const revRanges = () => {
  if (d.mode !== "hifz" && d.rtype === "test") return testJ(d).map(j => j > 100 ? LV(j - 100).map(p => [p[3], p[4]]) : [PARTS.find(p => p[0] === j).slice(3, 5)]).flat().map(([a, b]) => [SO[a - 1] + 1, SO[b]]);
  const a = Math.min(d.rFrom, d.rTo), b = Math.max(d.rFrom, d.rTo); return [[SO[a - 1] + 1, SO[b]]];
};
const newRanges = () => { const e = ends(); return e ? seqRanges(sDir(S.stu(id)), e[0], e[1]) : okNew() ? [[gid(d.surah, d.from), SO[d.surah]], [gid(d.surah2, 1), gid(d.surah2, d.to)]] : []; };
const within = R => d.mk.filter(m => { const g = gid(m[0], m[1]); return R.some(([a, b]) => g >= a && g <= b); });

/* ——— الفتح والإغلاق ——— */
export const session = {
  get id() { return id; },
  close(silent) { if (mushafOpen()) closeMushaf(true); dropLayer("session"); id = null; d = null; hist = null; err = ""; delAsk = false; el().classList.remove("open"); document.documentElement.classList.remove("in-session"); render(); if (!silent) circle.repaint(); },
  render: () => render(),
};
export function openStudent(sid) {
  const s = S.stu(sid); if (!s) return;
  if (!S.canW) return toast("هذه ليست حلقتك، للعرض فقط");
  if (mushafOpen()) closeMushaf(true);
  if (!id && !DESK.matches) openLayer("session", () => session.close());
  id = sid; const rec = S.day[sid]; d = mkDraft(s, rec); base = JSON.stringify(d); err = ""; manual = !rec && !(s.last && s.last.surah); hist = null; delAsk = false;
  circle.focusOn(sid); el().classList.add("open"); document.documentElement.classList.add("in-session"); render(); circle.repaint();
  const b = $(".se-b", el()); if (b) b.scrollTop = 0; strip(true);
  recsOf(sid).then(rs => { if (id !== sid) return; again(s, rs, rec); const before = rs.filter(e => e.date < S.date); hist = { rs: before, map: mushafMap({ ...s, last: before.find(e => e.surah) ? null : s.last }, before, S.date), was: new Set(stumbles(before).map(x => x.s + ":" + x.a + ":" + x.w)) }; render(); }).catch(() => {});
}
/* تسميع قُيّم «يعاد» قبل أن يعرف التطبيق إعادة المقطع: يُستنتج من السجلات */
function again(s, rs, rec) { if (rec || S.day[s.id] || s.last?.redo) return; const l = deriveLast(s.last, rs, s.base); if (!l.redo) return; s.last = l; if (!dirty()) { d = mkDraft(s); base = JSON.stringify(d); } }
const isRedo = s => { const r = s.last?.redo; return !S.day[s.id] && r && ["surah", "from", "surah2", "to"].every(k => r[k] === d[k]); };
const dirty = () => d && JSON.stringify(d) !== base;
/* وصول تحديث من جهاز آخر: لا يُستبدل ما يكتبه المعلم الآن */
onChange(() => { if (!id) { if (DESK.matches) render(); return; } if (!S.stu(id)) return session.close(); if (!dirty()) { const n = mkDraft(S.stu(id), S.day[id]); if (JSON.stringify(n) !== base) { d = n; base = JSON.stringify(n); } } render(); });
DESK.addEventListener("change", () => render());

/* ——— القالب ——— */
const grades = (k, sug) => `<div class="grades" role="group" aria-label="التقييم">${GR.map((g, i) => `<button type="button" data-act="grade" data-f="${k}" data-v="${g}" class="gr${5 - i}" aria-pressed="${d[k] === g}">${g}</button>`).join("")}</div>${sug && d[k] !== sug.g ? `<button type="button" class="sug" data-act="grade" data-f="${k}" data-v="${sug.g}">${ic("book")}<span>${sug.t}، المقترح: <b>${sug.g}</b></span></button>` : ""}${sug && sug.redo ? `<p class="redo">${sug.redo}${d.note.includes(sug.redo) ? "" : ` <button type="button" class="lnk" data-act="note" data-v="${sug.redo}">أضفها إلى الملاحظة</button>`}</p>` : ""}`;
const marks = (R, pg) => { const m = within(R); if (!m.length) return null; return { g: suggestGrade(m, pg), t: mkT(m), redo: redoT(m) }; };
const surOpts = (sel, a = 1, b = 114) => SN.map((n, i) => i + 1 < a || i + 1 > b ? "" : `<option value="${i + 1}"${i + 1 == sel ? " selected" : ""}>${i + 1}. ${n}</option>`).join("");
const card = (k, on, title, sub, body, act = "task") => `<section class="task${on ? " on" : ""}" data-k="${k}"><button type="button" class="t-h" data-act="${act}" data-v="${k}" aria-expanded="${on}"><span class="t-c">${on ? ic("check") : ""}</span><span class="t-t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span></button>${on ? `<div class="t-b">${body}</div>` : ""}</section>`;

function newCard(s) {
  const pg = newPages(), e = ends(), p = s.plan && planToday(s, S.date, S.day[s.id]), q = S0();
  const quick = e ? [["-1", "− آية", e[1] > e[0]], ["+1", "+ آية", e[1] < 6235], ["h", "نصف صفحة", 1], ["p", "صفحة", 1], ["s", "آخر السورة", 1], ...(p && p.end ? [["plan", `حتى الخطة (${SN[p.end[0] - 1]} ${p.end[1]})`, 1]] : [])].filter(x => x[2]) : [];
  return card("didNew", d.didNew, "حفظ جديد", d.didNew ? "" : "لم يُسمّع جديداً", !d.didNew ? "" : `
    ${isRedo(s) ? `<p class="redo">إعادة مقطع الحصة الماضية <button type="button" class="lnk" data-act="skipRedo">انتقل إلى ما بعده</button></p>` : ""}
    <div class="por"><b>${okNew() ? esc(rngT(d)) : "تحقق من الآيات"}</b><span>${okNew() ? (pg < .05 ? "" : pgT(pg) + " · ") + ayT(cnt(d.surah, d.from, d.surah2, d.to)) : ""}</span></div>
    ${e ? `<div class="strip" id="strip" data-act="strip">${cells(q, e)}</div>` : ""}
    <div class="quick">${quick.map(([v, t]) => `<button type="button" data-act="end" data-v="${v}">${esc(t)}</button>`).join("")}</div>
    <button type="button" class="btn ghost wide" data-act="mushaf" data-v="new">${ic("book")}افتح المصحف وسمّع معه</button>
    <details class="man" data-k="man"${manual ? " open" : ""}><summary>تحديد السورة والآية يدوياً</summary>
      <div class="rw"><span>من</span><select data-f="surah" aria-label="من سورة">${surOpts(d.surah)}</select><label><input data-f="from" type="number" inputmode="numeric" min="1" max="${SA[d.surah - 1]}" value="${d.from}" aria-label="من آية"><small>من ${SA[d.surah - 1]}</small></label></div>
      <div class="rw"><span>إلى</span><select data-f="surah2" aria-label="إلى سورة">${surOpts(d.surah2)}</select><label><input data-f="to" type="number" inputmode="numeric" min="1" max="${SA[d.surah2 - 1]}" value="${d.to}" aria-label="إلى آية"><small>من ${SA[d.surah2 - 1]}</small></label></div></details>
    ${grades("gNew", marks(newRanges(), pg))}`);
}
/* شريط الآيات: عرض كل خانة بقدر الآية من الصفحة، والضغط على خانة يجعلها نهاية التسميع */
function cells(q, [a, b]) {
  const max = Math.min(6235, Math.max(b + 6, (() => { let k = a; while (k < 6235 && q.cum[k + 1] - q.cum[a] < 2.2 && k - a < 70) k++; return k; })())); let h = "", pp = 0;
  for (let k = a; k <= max; k++) { const g = q.seq[k], [s, y] = sa(g), w = clamp(Math.round((q.cum[k + 1] - q.cum[k]) * 330), 34, 150), p = pageOf(g);
    if (k === a || y === 1) h += `<em data-k="s${s}">${SN[s - 1]}</em>`; h += `<button type="button" data-k="c${g}" data-act="cell" data-v="${k}" style="width:${w}px" class="${k <= b ? "in" : ""}${k === b ? " end" : ""}${p !== pp && k > a ? " np" : ""}" aria-label="حتى آية ${y}">${y}</button>`; pp = p; }
  return h;
}
function revCard(s) {
  const test = d.mode !== "hifz" && d.rtype === "test", [a, b] = curR(d);
  let sug = ""; if (hist && !test && d.mode === "hifz") { const x = suggestReview(hist.map, sDir(s)); if (x && !(d.rFrom === x.a && d.rTo === x.b)) sug = `<button type="button" class="sug" data-act="sugRev" data-v="${x.a}:${x.b}">${ic("clock")}<span>الأبعد عهداً: <b>${SN[x.a - 1]}${x.b !== x.a ? " – " + SN[x.b - 1] : ""}</b> (${x.d == null ? "لم تُراجع منذ بدء التسجيل" : agoT(x.d)})</span></button>`; }
  const pick = !test ? "" : `<div class="lbl"><span>${d.mode === "level" ? "المستوى" : "الأجزاء"}</span><span>${testJ(d).length ? testJ(d).length + " مختار" : "اختر واحداً أو أكثر"}</span></div>${parts("jz", d.mode === "level" ? [7] : [1, 2, 3, 4, 5, 6], j => d.juzs.includes(j), true)}`;
  const pages = revRanges().reduce((t, [x, y]) => t + spanPg(x, y), 0);
  return card("didRev", d.didRev, test ? "اختبار تجريبي" : "مراجعة", d.didRev ? "" : (hist && hist.rs.find(e => e.rFrom) ? "آخر مراجعة " + agoT(dayNo(S.date) - dayNo(hist.rs.find(e => e.rFrom).date)) : "لم يراجع اليوم"), !d.didRev ? "" : `
    ${d.mode !== "hifz" ? segBtn("rtype", [["sard", "سرد"], ["test", "اختبار تجريبي"]], test ? "test" : "sard") : ""}
    ${test ? pick : `${d.mode === "juz" ? `<label class="fld"><span class="lbl">الجزء</span><select data-f="juz">${[1, 2, 3, 4, 5, 6].map(g => `<optgroup label="${LN[g]}">${LV(g).map(p => `<option value="${p[0]}"${p[0] == d.juz ? " selected" : ""}>${p[0]} · ${p[1]}</option>`).join("")}</optgroup>`).join("")}</select></label>` : ""}
    ${d.mode === "level" ? `<label class="fld"><span class="lbl">المستوى</span><select data-f="lvl">${[1, 2, 3, 4, 5, 6].map(l => `<option value="${l}"${l == d.lvl ? " selected" : ""}>${LN[l]}</option>`).join("")}</select></label>` : ""}
    <div class="g2"><label class="fld"><select data-f="rFrom" aria-label="من سورة">${surOpts(d.rFrom, a, b)}</select><small>من سورة</small></label><label class="fld"><select data-f="rTo" aria-label="إلى سورة">${surOpts(d.rTo, a, b)}</select><small>إلى سورة · ${pgT(pages)}</small></label></div>${sug}`}
    ${!test || testJ(d).length ? `<button type="button" class="btn ghost wide" data-act="mushaf" data-v="rev">${ic("book")}افتح المصحف</button>` : ""}
    ${grades("gRev", marks(revRanges(), pages))}`);
}
const spanPg = (x, y) => { let t = 0; for (let g = x; g <= y;) { const [s, a] = sa(g), z = Math.min(y, SO[s]); t += segPg(s, a, z - SO[s - 1]); g = z + 1; } return t; };
const parts = (act, groups, on, all) => groups.map(g => { const ps = g < 7 ? LV(g) : LT; return `<div class="pg" data-k="pg${g}"><div class="lbl"><span>${g < 7 ? LN[g] : "المستويات"}</span>${all ? `<button type="button" class="lnk" data-act="jg" data-v="${g}">${ps.every(p => on(p[0])) ? "إلغاء الكل" : "الكل"}</button>` : ""}</div><div class="chips">${ps.map(p => `<button type="button" class="chip" data-act="${act}" data-v="${p[0]}" aria-pressed="${on(p[0])}">${p[0] < 100 ? `<b>${p[0]}</b> ` : ""}${p[1]}</button>`).join("")}</div></div>`; }).join("");
const exSt = x => x.sc === "" || x.sc == null || isNaN(x.sc) ? ["", "—"] : x.sc >= EX_PASS ? ["done", "ناجح"] : ["bad", "راسب"];
function exCard() {
  return card("didEx", d.didEx, "اختبار رسمي", d.didEx ? "" : "جزء أو مستوى، بدرجة من 100", !d.didEx ? "" : `
    ${d.ex.length ? d.ex.map(x => { const [k, t] = exSt(x); return `<div class="exr" data-k="ex${x.j}"><span>${esc(exN(x.j))}</span><input data-exs="${x.j}" type="number" inputmode="numeric" min="0" max="${EX_MAX}" value="${x.sc ?? ""}" placeholder="الدرجة" aria-label="درجة ${esc(exN(x.j))}"><span class="tag ${k}">${t}</span></div>`; }).join("") + `<p class="hint">النجاح من ${EX_PASS}</p>` : ""}
    <details class="man" data-k="exd"${d.ex.length ? "" : " open"}><summary>${d.ex.length ? "إضافة اختبار آخر أو تغييره" : "اختر الجزء أو المستوى"}</summary>${parts("ex", [1, 2, 3, 4, 5, 6, 7], j => d.ex.some(x => x.j === j))}</details>`);
}
function render() {
  const box = el(); if (!box) return; const s = id && S.stu(id);
  if (!s) { if (DESK.matches && S.known && S.students.length) morph(box, `<div class="se-list"><header class="sl-h"><h2>سجل اليوم</h2><span class="mute">${S.students.filter(x => S.day[x.id]).length} من ${S.students.length}</span></header>${roster()}</div>`); else morph(box, ""); return; }
  const rec = S.day[id], away = isAway(d), nx = nextOf(id), p = s.plan && planToday(s, S.date, rec), n = S.students.filter(x => S.day[x.id]).length;
  morph(box, `<div class="se" data-k="${esc(id)}"><header class="se-h">
      <button type="button" class="ib" data-act="close" aria-label="رجوع إلى الحلقة">${ic("x")}</button>
      <div class="se-n"><h2>${esc(s.name)}</h2><p>${esc(rec ? "سُجّل: " + summary(rec) : fmt(S.date))}</p></div>
      <div class="se-r" role="img" aria-label="سُجّل ${n} من ${S.students.length}">${rosette(S.students.map(x => S.day[x.id] ? isAway(S.day[x.id]) ? "abs" : "on" : ""), { lace: false })}</div></header>
    <div class="se-b">
      ${segBtn("att", ATT.map(a => [a, a]), d.att, "att")}
      ${away ? "" : `${p ? `<button type="button" class="pcard" data-act="goplan"><span><small>خطة اليوم</small><b>${esc(p.txt)}</b></span>${p.st ? `<span class="tag ${p.st.k}">${esc(p.st.txt)}</span>` : ""}</button>` : ""}
      ${d.mode === "hifz" ? newCard(s) : ""}${revCard(s)}${exCard()}`}
      <section class="task note"><label class="lbl" for="seNote"><span>ملاحظة</span></label><textarea id="seNote" data-note placeholder="ملاحظة على إنجاز اليوم (اختياري)">${esc(d.note)}</textarea><div class="quick">${NOTES.filter(t => !d.note.includes(t)).map(t => `<button type="button" data-act="note" data-v="${t}">${t}</button>`).join("")}</div></section>
      ${away ? "" : `<section class="task stg"><div class="lbl"><span>مرحلة الطالب</span></div>${segBtn("mode", Object.entries(MODE), d.mode, "s3")}</section>`}
      <div class="se-x"><button type="button" class="btn ghost sm" data-act="profile">${ic("user")}صفحة الطالب</button>${rec ? `<button type="button" class="btn ghost sm" data-act="share">${ic("share")}لولي الأمر</button><button type="button" class="btn ghost sm danger" data-act="del">${ic("trash")}${delAsk ? "تأكيد الحذف" : "حذف التسجيل"}</button>` : ""}</div>
    </div>
    <footer class="se-f">${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}<button type="button" class="btn wide" data-act="save">${rec && !dirty() ? "التالي" : "حفظ"}${nx ? `<span class="nx">التالي: ${esc(shortNames([nx])[0])}</span>` : ""}</button></footer></div>`);
}
/* إظهار نهاية المدى في شريط الآيات */
function strip(now) { const x = $("#strip", el()), e = x && $(".end", x); if (e) x.scrollTo({ left: e.offsetLeft > 70 ? 0 : e.offsetLeft - x.clientWidth / 2 + e.offsetWidth / 2, behavior: now ? "instant" : "smooth" }); }
const upd = () => { err = ""; render(); if (mushafOpen()) repaintMushaf(); };

/* ——— الأحداث ——— */
export function initSession() {
  const box = el();
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act, v = b.dataset.v;
    if (a === "open") return openStudent(b.dataset.id); if (!d) return;
    if (a === "close") return session.close();
    if (a === "att") { d.att = v; return upd(); }
    if (a === "mode") { d.mode = v; if (v === "hifz") d.didNew = true; else d.didRev = true; fixR(d); return upd(); }
    if (a === "task") { d[v] = !d[v]; return upd(); }
    if (a === "grade") { d[b.dataset.f] = v; buzz(8); return upd(); }
    if (a === "cell") { setEnd(+v); buzz(5); return upd(); }
    if (a === "end") {
      const x = ends(); if (!x) return; const q = x[1];
      if (v === "plan") { const t = planToday(S.stu(id), S.date, S.day[id]); [d.surah2, d.to] = t.end; } else if (v === "s") { d.to = SA[d.surah2 - 1]; } else setEnd(v === "-1" ? q - 1 : v === "+1" ? q + 1 : endFor(v === "h" ? .5 : 1));
      upd(); return strip();
    }
    if (a === "rtype") { d.rtype = v; return upd(); }
    if (a === "jz") { const j = +v; d.juzs = d.juzs.includes(j) ? d.juzs.filter(x => x !== j) : [...d.juzs, j]; return upd(); }
    if (a === "jg") { const ids = (v === "7" ? LT : LV(+v)).map(p => p[0]), all = ids.every(j => d.juzs.includes(j)); d.juzs = all ? d.juzs.filter(j => !ids.includes(j)) : [...new Set([...d.juzs, ...ids])]; return upd(); }
    if (a === "ex") { const j = +v; d.ex = d.ex.some(x => x.j === j) ? d.ex.filter(x => x.j !== j) : [...d.ex, { j, sc: "" }]; upd(); $(`[data-exs="${j}"]`, box)?.focus(); return; }
    if (a === "skipRedo") { const s = S.stu(id), n = mkDraft({ ...s, last: { ...s.last, redo: null } }); ["surah", "from", "surah2", "to"].forEach(k => d[k] = n[k]); upd(); return strip(); }
    if (a === "sugRev") { [d.rFrom, d.rTo] = v.split(":").map(Number); return upd(); }
    if (a === "note") { d.note = (d.note.trim() ? d.note.trim() + "، " : "") + v; return upd(); }
    if (a === "goplan") { location.hash = "plan-" + id; return; } if (a === "profile") { location.hash = "student-" + id; return; }
    if (a === "share") return shareStudent(id, S.date);
    if (a === "del") return del(); if (a === "mushaf") return mushaf(v); if (a === "save") return save();
  });
  box.addEventListener("toggle", e => { if (e.target.dataset?.k === "man") manual = e.target.open; }, true);
  box.addEventListener("input", e => {
    if (!d) return; const t = e.target;
    if ("note" in t.dataset) { d.note = t.value; return; }
    if (t.dataset.exs) { const x = d.ex.find(y => y.j === +t.dataset.exs), n = parseInt(t.value, 10); if (x) x.sc = isNaN(n) ? "" : n; return upd(); }
    const f = t.dataset.f; if (!f || t.tagName === "BUTTON") return; const v = parseInt(t.value, 10);
    if (f === "surah") { const same = d.surah === d.surah2, n = same ? d.to - d.from + 1 : 5; d.surah = v; d.from = 1; if (same) { d.surah2 = v; d.to = Math.min(SA[v - 1], Math.max(1, n)); } }
    else if (f === "surah2") { d.surah2 = v; d.to = v === d.surah ? Math.max(d.from, Math.min(d.to, SA[v - 1])) : SA[v - 1]; }
    else if (f === "juz" || f === "lvl") { d[f] = v; d.rFrom = d.rTo = 0; fixR(d); }
    else { d[f] = isNaN(v) ? 0 : v; if (f === "from" && d.surah === d.surah2 && d.to < d.from) d.to = d.from; }
    upd(); strip();
  });
  document.addEventListener("keydown", e => {
    if (!id || document.querySelector("dialog[open]") || mushafOpen()) return;
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); save(); } else if (e.key === "Escape") session.close();
  });
}
function mushaf(kind) {
  const isNew = kind === "new", R = isNew ? newRanges : revRanges; if (!R().length) return;
  openMushaf({ kind, range: R, mk: d.mk, prev: hist ? hist.was : new Set(), pages: () => isNew ? newPages() : R().reduce((t, [a, b]) => t + spanPg(a, b), 0), inside: () => within(R()),
    title: () => S.stu(id).name + " · " + (isNew ? rngT(d) : "مراجعة"), onMark: () => { err = ""; render(); },
    onEnd: isNew ? g => { const q = S0(), k = q.pos[g], a = q.pos[gid(d.surah, d.from)]; if (k < a) return toast("هذه الآية قبل بداية التسميع"); setEnd(k); upd(); } : null,
    onGrade: g => { d[isNew ? "gNew" : "gRev"] = g; err = ""; render(); } });
}
function save() {
  const s = S.stu(id), prev = S.day[id] || null, date = S.date, sid = id;
  if (!(prev && !dirty())) {
    err = checkDraft(d); if (err) { render(); $(".se-f", el()).classList.remove("shake"); void el().offsetWidth; $(".se-f", el()).classList.add("shake"); buzz([20, 40, 20]); return; }
    saveRecs([{ sid, date, rec: toRec(s, d, date, S.hid) }]); buzz(16);
    toast("حُفظ " + s.name, [{ label: "تراجع", run: () => { saveRecs([{ sid, date, rec: prev && { ...prev, t: Date.now() } }]); if (S.date === date) openStudent(sid); } }, { label: "لولي الأمر", run: () => shareStudent(sid, date) }], 4200);
  }
  const nx = nextOf(sid); base = JSON.stringify(d);
  if (nx) { openStudent(nx.id); const x = $(".se", el()); x?.classList.add("swap"); } else session.close();
}
function del() {
  if (!delAsk) { delAsk = true; render(); return; }
  const rec = S.day[id], sid = id, date = S.date; saveRecs([{ sid, date, rec: null }]); openStudent(sid); toast("حُذف التسجيل", [{ label: "تراجع", run: () => { saveRecs([{ sid, date, rec: { ...rec, t: Date.now() } }]); if (id === sid) openStudent(sid); } }]);
}
export const warmMushaf = () => loadMushaf().catch(() => {});
