// الشاشة الرئيسية: الحلقة الحية
import { $, esc, ic, toast, sheet, confirmSheet, buzz, DESK } from "./ui.js";
import { S, LS, saveRecs, setDate, setHalaqa, halaqat } from "./store.js";
import { fmt, hijri, today, addD, snap, stG, nT, pgT, ayT } from "./dates.js";
import { SN, spg, cnt, r1 } from "./quran.js";
import { rngT, isAway, dayGrade, summary, mkDraft, toRec } from "./records.js";
import { planToday, stShort } from "./planner.js";
import { miniRose, rosette } from "./rosette.js";
import { Ring } from "./ring.js";
import { openStudent, session } from "./session.js";
import { shareStudent } from "./share.js";

/* pinned: حرّك المعلم الحلقة أو فتح طالباً. قبل ذلك يُعاد اختيار صاحب الدور حين تصل تسجيلات اليوم من الخادم */
let ring = null, focusId = null, pinned = false, turn = false, mode = "", picks = new Set(), lastDone = null, drawing = false, cheer = 0;
const listPref = () => LS.get("halaqa-view") === "list";
const planSt = s => { const p = s.plan && planToday(s, S.date, S.day[s.id]); return p && p.st ? p.st : null; };
const pageT = v => { const x = r1(v); return x <= 0 ? "" : x < .95 ? (Math.abs(x - .5) < .06 ? "نصف صفحة" : x + " صفحة") : x === 1 ? "صفحة" : pgT(x); };
/* ما ينتظر الطالب اليوم في سطر */
function nextUp(s) {
  if (s.last && s.last.redo && !S.day[s.id] && (s.mode || "hifz") === "hifz") return "يعيد " + rngT(s.last.redo);
  const p = s.plan && planToday(s, S.date, S.day[s.id]); if (p && p.txt) return "خطة اليوم: " + p.txt;
  const d = mkDraft(s, null); if (d.mode !== "hifz") return d.mode === "juz" ? "مراجعة جزء" : "مراجعة مستوى";
  if (!s.last || !s.last.surah) return "لم يُسجّل له موضع بعد";
  const n = cnt(d.surah, d.from, d.surah2, d.to), v = pageT(spg(d.surah, d.from, d.surah2, d.to)) || ayT(n);
  return `يبدأ من ${SN[d.surah - 1]} ${d.from} · ${v}${n > 1 ? " تقريباً" : ""}`;
}
/* نافذة الأيام: آخر أيام الحلقة، أو حول اليوم المعروض إن كان أقدم */
function days() {
  const t = snap(today(), -1); let end = S.date > t ? S.date : t; const L = [];
  let back = 0; for (let d = end; d > S.date && back < 40; d = snap(addD(d, -1), -1)) back++;
  if (back > 9) { end = S.date; for (let i = 0; i < 5; i++) end = snap(addD(end, 1), 1); }
  for (let d = end; L.length < 13; d = snap(addD(d, -1), -1)) L.unshift(d); return L;
}
const frac = d => { const m = S.hist[d]; return m && S.students.length ? S.students.filter(s => m[s.id]).length / S.students.length : 0; };

export const circle = {
  title: "الحلقة", dark: true, side: true,
  html() {
    if (!pinned || !S.stu(focusId)) { const was = focusId; focusId = (S.students.find(s => !S.day[s.id]) || S.students[0] || {}).id || null; pinned = S.seen.has(S.date); turn = was !== focusId; }
    const n = S.students.filter(s => S.day[s.id]).length, N = S.students.length, t = snap(today(), -1), many = halaqat().length > 1, list = listPref() && !DESK.matches && !mode;
    return `<section class="stage${mode ? " picking" : ""}">
      <header class="s-top">
        ${many ? `<button type="button" class="hq" data-act="hq"><span>حلقة ${esc(S.tName(S.hid))}</span>${ic("down")}</button>` : `<span class="hq"><span>حلقة ${esc(S.tName(S.hid))}</span></span>`}
        <img class="s-logo" src="assets/logo-white.png" width="892" height="227" alt="حلقات جامع العجلان لتحفيظ القرآن الكريم وعلومه">
      </header>
      <div class="days" id="days">${days().map(d => `<button type="button" data-k="d${d}" data-act="day" data-v="${d}" aria-pressed="${d === S.date}" aria-label="${esc(fmt(d))}">${miniRose(frac(d))}<b>${esc(fmt(d, { weekday: "long" }))}</b><small>${esc(fmt(d, { day: "numeric" }))}</small></button>`).join("")}</div>
      <div class="s-date"><label class="d-pick"><h1>${esc(fmt(S.date))}</h1>${ic("cal")}<input type="date" id="dPick" value="${S.date}" max="${t}" aria-label="اختر تاريخاً"></label><p>${esc(hijri(S.date))}${S.date !== t ? ` · <button type="button" data-act="day" data-v="${t}">العودة إلى ${t === today() ? "اليوم" : "آخر يوم"}</button>` : ""}</p></div>
      ${S.demo ? `<p class="s-off">${ic("ring")}<span>حلقة تجريبية بأسماء مختلقة. لا يُحفظ منها شيء.</span></p>` : ""}
      ${S.box.length || (!S.online && S.known) ? `<p class="s-off" role="status">${ic("cloud")}<span>${S.box.length ? `${nT(S.box.length, ["تسجيل واحد محفوظ", "تسجيلان محفوظان", "تسجيلات محفوظة", "تسجيلاً محفوظاً"])} على جهازك حتى يعود الاتصال` : "لا يوجد اتصال، والتسجيل يعمل"}</span></p>` : ""}
      ${!S.loaded || (N && !S.known) ? wait()
        : !N ? `<div class="s-empty">${rosette(["", "", "", "", "", "", "", ""])}<h2>حلقتك تنتظر طلابها</h2><p>ألصق أسماء الطلاب مرة واحدة، ويجلس كل واحد في مقعده.</p>${S.canW ? '<a class="btn gold" href="#manage">أضف الطلاب</a>' : ""}</div>`
        : list ? `<div class="s-list">${roster()}</div>` : '<div class="ringbox" id="ring" data-keep></div>'}
      ${N && S.known ? front(n, N) : ""}
    </section>`;
  },
  mounted(el) {
    const box = $("#ring", el);
    if (box && (!ring || ring.box !== box)) {
      ring?.destroy(); ring = new Ring(box, { onTap: tap, onFocus: i => { focusId = (S.students[i] || {}).id || null; if (!drawing) { pinned = true; circle.repaint(); } } });
      const i = Math.max(0, S.students.findIndex(s => s.id === focusId)); ring.set(items(), "", false); ring.jump(i);
      turn = false;
    } else if (!box && ring) { ring.destroy(); ring = null; }
    paint(); if (ring && turn) spinTo(focusId); turn = false;
    const d = $("#days", el), cur = d && $("[aria-pressed=true]", d); if (cur && d.dataset.at !== S.date) { d.dataset.at = S.date; d.scrollLeft = cur.offsetLeft - (d.clientWidth - cur.offsetWidth) / 2; }
  },
  unmount() { ring?.destroy(); ring = null; mode = ""; picks.clear(); },
  click(e, act, b) {
    if (act === "day") return go(b.dataset.v);
    if (act === "hq") return pickHalaqa();
    if (act === "open") return openStudent(b.dataset.id);
    if (act === "view") { LS.set("halaqa-view", listPref() ? null : "list"); return circle.repaint(); }
    if (act === "lot") return lottery();
    if (act === "share") return shareStudent(b.dataset.id, S.date);
    if (act === "absent") return absent([b.dataset.id]);
    if (act === "att") { mode = "att"; picks = new Set(S.students.filter(s => S.day[s.id] && isAway(S.day[s.id])).map(s => s.id)); return circle.repaint(); }
    if (act === "attX") { mode = ""; return circle.repaint(); }
    if (act === "attOk") return saveAtt();
    if (act === "clearDay") return clearDay();
    if (act === "dayMenu") return dayMenu();
  },
  change(e) { if (e.target.id === "dPick" && e.target.value) go(snap(e.target.value, -1)); },
  repaint: () => {},
  /* بعد حفظ طالب: دوّر الحلقة إلى التالي */
  focusOn(id) { focusId = id; pinned = true; spinTo(id); },
};
function spinTo(id) { const i = S.students.findIndex(s => s.id === id); if (ring && i >= 0) { drawing = true; ring.goTo(i, true); drawing = false; } }
const wait = () => `<div class="s-wait">${S.online && !S.trouble ? '<div class="spin"></div>' : `<p>${S.online ? "الخادم لا يجيب الآن. تُعاد المحاولة تلقائياً." : S.loaded ? "تسجيلات هذا اليوم ليست على جهازك. تظهر حين يعود الاتصال." : "لا يوجد اتصال. تظهر الحلقة حين يعود."}</p>`}</div>`;
function go(d) { session.close(true); lastDone = null; focusId = null; pinned = false; mode = ""; setDate(d); }
/* صاحب الدور: من لم يُسجّل بعد */
export const nextOf = id => { const L = S.students, i = L.findIndex(s => s.id === id); return [...L.slice(i + 1), ...L.slice(0, Math.max(0, i))].find(s => !S.day[s.id]) || null; };
function paint() {
  if (!ring) return;
  const n = S.students.filter(s => S.day[s.id]).length, N = S.students.length, done = N > 0 && n === N;
  ring.set(items(), mode ? `<b>${picks.size}</b><small>غائب</small>` : `<b>${n}</b><small>من ${N}</small>`, done && !mode);
  /* الاحتفال عند اكتمال الحلقة أمام المعلم فقط، لا عند فتح يوم مكتمل */
  if (done && lastDone === S.date + "|" + (N - 1)) { ring.box.classList.add("cheer"); buzz([30, 60, 30, 60, 120]); clearTimeout(cheer); cheer = setTimeout(() => ring?.box.classList.remove("cheer"), 2600); }
  lastDone = S.date + "|" + n;
}
const items = () => S.students.map(s => { const e = S.day[s.id], p = planSt(s);
  return mode ? { id: s.id, name: s.name, state: picks.has(s.id) ? "abs" : e && !isAway(e) ? "on" : "", pick: picks.has(s.id) }
    : { id: s.id, name: s.name, state: e ? (isAway(e) ? "abs" : "on") : "", grade: e && !isAway(e) ? dayGrade(e) : 0, plan: !e && p && p.k === "behind" ? "behind" : "" }; });
function tap(id) {
  if (mode) { if (S.day[id] && !isAway(S.day[id])) return toast("هذا الطالب سُجّل حاضراً. احذف تسجيله أولاً"); picks.has(id) ? picks.delete(id) : picks.add(id); buzz(8); return circle.repaint(); }
  circle.focusOn(id); circle.repaint(); openStudent(id);
}
function front(n, N) {
  if (mode) return `<div class="front"><div class="f-t"><b>من الغائب اليوم؟</b><p>اضغط على مقعد كل غائب، ثم احفظ مرة واحدة.</p></div><div class="f-b"><button type="button" class="btn gold" data-act="attOk">حفظ الغياب</button><button type="button" class="btn glass" data-act="attX">إلغاء</button></div></div>`;
  const s = S.stu(focusId) || S.students[0], e = s && S.day[s.id], p = s && planSt(s), done = n === N; if (!s) return "";
  const tools = `<div class="f-tools">${S.canW && !done ? `<button type="button" data-act="lot">${ic("shuffle")}قرعة</button><button type="button" data-act="att">${ic("hand")}تحضير</button>` : ""}<button type="button" class="nodesk" data-act="view">${ic(listPref() ? "ring" : "list")}${listPref() ? "الحلقة" : "قائمة"}</button>${n && S.canW ? `<button type="button" data-act="dayMenu">${ic("chart")}ملخص</button>` : ""}</div>`;
  if (listPref() && !DESK.matches) return `<div class="front slim">${tools}</div>`;
  return `<div class="front"><div class="f-t">${done && !e ? "" : `<small>${done ? "اكتملت الحلقة، ما شاء الله" : e ? "سُجّل" : "الدور على"}</small>`}<b>${esc(s.name)}${p ? ` <span class="tag ${p.k}">${stShort[p.k]}</span>` : ""}</b><p>${esc(e ? summary(e) : nextUp(s))}</p></div>
    <div class="f-b">${!S.canW ? '<p class="mute">هذه ليست حلقتك، للعرض فقط</p>' : e ? `<button type="button" class="btn glass" data-act="open" data-id="${esc(s.id)}">${ic("edit")}تعديل</button><button type="button" class="btn glass" data-act="share" data-id="${esc(s.id)}">${ic("share")}لولي الأمر</button>` : `<button type="button" class="btn gold" data-act="open" data-id="${esc(s.id)}">ابدأ التسميع</button><button type="button" class="btn glass sm" data-act="absent" data-id="${esc(s.id)}">غائب</button>`}</div>${tools}</div>`;
}
/* القائمة: على الجوال بديل للحلقة، وعلى الشاشات الواسعة بجانبها */
export function roster() {
  return `<ul class="roster">${S.students.map((s, i) => { const e = S.day[s.id], a = e && isAway(e), p = planSt(s);
    return `<li data-k="r${esc(s.id)}"><button type="button" data-act="open" data-id="${esc(s.id)}" class="${e ? (a ? "abs" : "on") : ""}"><span class="dot">${e ? (a ? "✕" : ic("check")) : i + 1}</span><span class="rn"><b>${esc(s.name)}</b><small>${esc(e ? summary(e) : nextUp(s))}</small></span>${p && !e ? `<span class="tag ${p.k}">${stShort[p.k]}</span>` : ""}</button></li>`; }).join("")}</ul>`;
}
async function lottery() {
  const L = S.students.filter(s => !S.day[s.id]); if (!L.length) return;
  if (!ring) { LS.set("halaqa-view", null); circle.repaint(); await new Promise(r => setTimeout(r, 60)); }
  const s = L[Math.floor(Math.random() * L.length)]; await ring.lottery(S.students.indexOf(s));
}
function absent(ids) {
  const prev = ids.map(id => ({ sid: id, date: S.date, rec: S.day[id] || null })), items = ids.map(id => { const s = S.stu(id); return { sid: id, date: S.date, rec: toRec(s, { ...mkDraft(s, null), att: "غائب" }, S.date, S.hid) }; });
  saveRecs(items); buzz(12);
  const nx = nextOf(ids[ids.length - 1]); if (nx) circle.focusOn(nx.id);
  toast(ids.length === 1 ? "سُجّل غياب " + S.stu(ids[0]).name : "سُجّل غياب " + stG(ids.length), [{ label: "تراجع", run: () => { saveRecs(prev); circle.focusOn(ids[0]); } }]);
}
function saveAtt() {
  const add = [...picks].filter(id => !S.day[id]), rm = S.students.filter(s => S.day[s.id] && isAway(S.day[s.id]) && !picks.has(s.id)).map(s => ({ sid: s.id, date: S.date, rec: null }));
  mode = ""; if (rm.length) saveRecs(rm); if (add.length) absent(add); else { circle.repaint(); if (rm.length) toast("حُدّث الحضور"); }
}
function dayMenu() {
  const R = S.students.map(s => S.day[s.id]).filter(Boolean), here = R.filter(e => !isAway(e)), pg = here.reduce((t, e) => t + (e.surah ? spg(e.surah, e.from, e.surah2 || e.surah, e.to) : 0), 0);
  const away = R.filter(isAway).map(e => S.stu(e.sid)?.name || e.name), rv = here.filter(e => e.rFrom || e.juzs?.length).length, ex = here.reduce((t, e) => t + (e.ex?.length || 0), 0);
  sheet({ title: "ملخص " + fmt(S.date), html: `<div class="tiles"><div><b>${here.length}</b><span>حاضر من ${S.students.length}</span></div><div><b>${r1(pg)}</b><span>صفحة حفظ جديد</span></div><div><b>${rv}</b><span>حصص مراجعة</span></div><div><b>${ex}</b><span>اختبارات رسمية</span></div></div>
    ${away.length ? `<p><b>الغائبون:</b> ${away.map(esc).join("، ")}</p>` : ""}<div class="btns"><button type="button" class="btn ghost danger" data-clr>حذف كل تسجيلات هذا اليوم</button></div>`,
    onClick: (e, close) => { if (e.target.closest("[data-clr]")) { close(); clearDay(); } } });
}
async function clearDay() {
  const L = Object.values(S.day).filter(e => S.stu(e.sid)); if (!L.length) return;
  if (!await confirmSheet("حذف تسجيلات اليوم؟", `ستُحذف تسجيلات ${stG(L.length)} في ${fmt(S.date)}، ويعود موضع كل طالب إلى آخر تسجيل قبله.`, "حذف الكل")) return;
  const date = S.date; session.close(true); saveRecs(L.map(e => ({ sid: e.sid, date, rec: null }))); toast("حُذفت تسجيلات اليوم", [{ label: "تراجع", run: () => saveRecs(L.map(e => ({ sid: e.sid, date, rec: { ...e, t: Date.now() } }))) }], 8000);
}
function pickHalaqa() {
  sheet({ title: "اختر الحلقة", html: `<ul class="pick">${halaqat().map(id => `<li><button type="button" data-h="${esc(id)}" aria-pressed="${id === S.hid}">${miniRose(id === S.hid ? 1 : .0001)}<span>حلقة ${esc(S.tName(id))}</span>${id === S.uid ? '<span class="tag">حلقتي</span>' : ""}</button></li>`).join("")}</ul>`,
    onClick: (e, close) => { const b = e.target.closest("[data-h]"); if (!b) return; close(); if (b.dataset.h !== S.hid) { session.close(true); focusId = null; pinned = false; lastDone = null; setHalaqa(b.dataset.h); } } });
}
