// شاشة الحلقة: الطلاب صفاً صفاً بأسمائهم الكاملة، ووردة الحلقة تُضيء بتلة لكل من سُجّل، ومعهما من عليه الدور.
// على الجوال صفحة واحدة: الوردة في رأسها، والدور في شريط ثابت أسفلها. وعلى الحاسوب كتاب مفتوح: الأسماء في اليمنى، واليوم وصاحب الدور في اليسرى
import { $, esc, ic, toast, sheet, confirmSheet, buzz, DESK, RM } from "./ui.js";
import { S, HIST, workOf, saveRecs, setDate, setHalaqa, halaqat } from "./store.js";
import { fmt, hijri, today, addD, snap, stT, stG, nT } from "./dates.js";
import { SN, r1 } from "./quran.js";
import { isAway, attL, rngT, summary, mkDraft, toRec, newWork } from "./records.js";
import { planToday, stShort } from "./planner.js";
import { miniRose, rosette, STAR } from "./rosette.js";
import { openStudent, session } from "./session.js";
import { shareStudent } from "./share.js";

/* pinned: فتح المعلم طالباً. قبل ذلك يُعاد اختيار صاحب الدور حين تصل تسجيلات اليوم من الخادم */
let focusId = null, pinned = false, mode = "", picks = new Set(), last = "", cheer = 0, seek = false;
const planSt = s => { const p = s.plan && planToday(s, S.date, S.day[s.id]); return p && p.st ? p.st : null; };
/* ما ينتظر الطالب اليوم في سطر */
function nextUp(s) {
  if (s.last && s.last.redo && !S.day[s.id] && (s.mode || "hifz") === "hifz") return "يعيد " + rngT(s.last.redo);
  const p = s.plan && planToday(s, S.date, S.day[s.id]); if (p && p.txt) return "خطة اليوم: " + p.txt;
  const d = mkDraft(s, null); if (d.mode !== "hifz") return d.mode === "juz" ? "مراجعة جزء" : "مراجعة مستوى";
  return s.last && s.last.surah ? `يبدأ من ${SN[d.surah - 1]}، آية ${d.from}` : "أول تسميع له";
}
/* صاحب الدور: من لم يُسجّل بعد */
export const nextOf = id => { const L = S.students, i = L.findIndex(s => s.id === id); return [...L.slice(i + 1), ...L.slice(0, Math.max(0, i))].find(s => !S.day[s.id]) || null; };
const turnOf = () => { const s = S.stu(focusId); return s && !S.day[s.id] ? s : nextOf(focusId); };
const count = () => S.students.filter(s => S.day[s.id]).length;

/* ——— الأجزاء ——— */
const rose = () => rosette(S.students.map(s => { const e = S.day[s.id]; return mode && picks.has(s.id) ? "abs" : e ? isAway(e) ? "abs" : "on" : ""; }));
const ASK = "اضغط على اسم كل غائب، ثم احفظ مرة واحدة.";
const blooming = () => Date.now() - cheer < 2600 ? " cheer" : "";
const logo = c => `<img class="s-logo" src="assets/logo-${c}.png" width="892" height="227" alt="حلقات جامع العجلان لتحفيظ القرآن الكريم وعلومه">`;
/* تذييل صفحتي الكتاب: الشعار البني على الورق الفاتح والأبيض على الداكن، ويُظهر CSS أحدهما */
const foot = (h = "") => `<div class="ft">${h}${logo("brown")}${logo("white")}</div>`;
function name() {
  const t = `<span>حلقة ${esc(S.tName(S.hid))}</span>`;
  return halaqat().length > 1 ? `<button type="button" class="hq" data-act="hq">${t}${ic("down")}</button>` : `<span class="hq">${t}</span>`;
}
const notes = () => (S.demo ? `<p class="s-off">${ic("ring")}<span>حلقة تجريبية بأسماء مختلقة. لا يُحفظ منها شيء.</span></p>` : "")
  + (S.box.length || (!S.online && S.known) ? `<p class="s-off" role="status">${ic("cloud")}<span>${S.box.length ? `${nT(S.box.length, ["تسجيل واحد محفوظ", "تسجيلان محفوظان", "تسجيلات محفوظة", "تسجيلاً محفوظاً"])} على جهازك حتى يعود الاتصال` : "لا يوجد اتصال، والتسجيل يعمل"}</span></p>` : "");
function dateBar(t, h) {
  const step = (d, i, w) => `<button type="button" class="dnav" data-act="day" data-v="${d}" aria-label="اليوم ${w}، ${esc(fmt(d))}"${d > t ? " disabled" : ""}>${ic(i)}<span>${w}</span></button>`;
  return `<div class="s-date">${step(snap(addD(S.date, -1), -1), "right", "السابق")}
    <div class="d-mid"><label class="d-pick"><${h}>${esc(fmt(S.date))}</${h}>${ic("cal")}<input type="date" id="dPick" value="${S.date}" max="${t}" aria-label="اختر تاريخاً"></label>
    ${S.date === t || h === "h2" ? `<p>${S.date === today() ? "اليوم · " : ""}${esc(hijri(S.date))}</p>` : ""}${S.date === t ? "" : `<button type="button" class="d-back" data-act="day" data-v="${t}">العودة إلى ${t === today() ? "اليوم" : "آخر يوم"}</button>`}</div>
    ${step(snap(addD(S.date, 1), 1), "left", "التالي")}</div>`;
}
function sum(n, N) {
  const gone = S.students.filter(s => S.day[s.id] && isAway(S.day[s.id])).length;
  const [b, p] = mode ? ["من الغائب اليوم؟", ASK] : n === N ? ["اكتملت الحلقة", "ما شاء الله، سُجّل كل الطلاب."] : !n && S.canW ? ["لم يُسجّل أحد بعد", "اضغط «تسميع» أمام اسم الطالب لتبدأ."] : [`تم تسجيل ${n} من ${N}`, `بقي ${stT(N - n)}${gone ? `، وغاب ${stT(gone)}` : ""}`];
  return `<div class="sum${n === N ? " full" : ""}${blooming()}"><div class="sum-r">${rose()}</div><div class="sum-t"><b>${b}</b><p>${p}</p></div></div>`;
}
const tools = (n, N) => mode || !S.canW || n === N ? "" : `<div class="tools"><button type="button" data-act="att">${ic("hand")}تسجيل الغياب</button>${n ? `<button type="button" data-act="dayMenu">${ic("chart")}ملخص اليوم</button>` : ""}</div>`;
/* نجمة ربع الحزب تحمل رقم الطالب، والخيط بين النجوم يصير ذهبياً كلما تتابع من سُجّل */
const star = t => `<span class="star"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg><i>${t}</i></span>`;
function rows() {
  const L = S.students, now = !mode && S.canW && turnOf(), did = s => !!s && !!S.day[s.id];
  return `<ul class="rows">${L.map((s, i) => {
    const e = S.day[s.id], away = !!e && isAway(e), pick = picks.has(s.id), p = !e && !mode && planSt(s), id = esc(s.id);
    const cls = [mode ? pick ? "abs" : e && !away ? "on" : "" : e ? away ? "abs" : "on" : "", now && now.id === s.id ? "now" : "", session.id === s.id ? "open" : "", did(s) && did(L[i - 1]) ? "u" : "", did(s) && did(L[i + 1]) ? "v" : ""].filter(Boolean).join(" ");
    const txt = mode ? e && !away ? ["سُجّل حاضراً"] : [] : e ? away ? e.note ? ["ملاحظة: " + e.note] : [] : summary(e).split(" · ") : nextUp(s).split(" · ");
    const body = `${star(mode ? pick ? "✕" : e && !away ? ic("check") : i + 1 : e ? away ? "✕" : ic("check") : i + 1)}<span class="rn"><b>${esc(s.name)}${p ? ` <span class="tag ${p.k}">${stShort[p.k]}</span>` : ""}</b>${txt.length ? `<small>${txt.map(x => `<span>${esc(x)}</span>`).join(" ")}</small>` : ""}</span>`;
    return `<li data-k="r${id}" class="${cls}">${mode ? `<button type="button" class="rb" data-act="pick" data-id="${id}" aria-pressed="${pick}"${e && !away ? " disabled" : ""}>${body}${e && !away ? "" : `<span class="chk">${pick ? "غائب" : ""}<i>${pick ? ic("check") : ""}</i></span>`}</button>`
      : `<button type="button" class="rb" data-act="open" data-id="${id}">${body}${away ? `<span class="tag bad">${esc(attL(e.att))}</span>` : !e && S.canW ? `<span class="go">${session.id === s.id ? "يسمّع الآن" : "تسميع"}</span>` : ""}</button>${e && S.canW ? `<button type="button" class="rs" data-act="share" data-id="${id}" aria-label="إرسال تسجيل ${esc(s.name)} إلى ولي أمره">${ic("share")}<span>إرسال</span></button>` : ""}`}</li>`; }).join("")}</ul>`;
}
/* من عليه الدور: شريط ثابت بني أسفل الشاشة على الجوال، وفي الصفحة اليسرى على الحاسوب */
function turn() {
  const main = DESK.matches ? "btn" : "btn gold", side = DESK.matches ? "btn ghost sm" : "btn glass sm";
  const box = (k, small, b, p, btns) => `<div class="turn"><div class="who" data-k="${k}">${small ? `<small>${small}</small>` : ""}<b>${b}</b>${p ? `<p>${p}</p>` : ""}</div>${btns ? `<div class="tb">${btns}</div>` : ""}</div>`;
  if (mode) return box("att", "", picks.size ? "الغائبون: " + picks.size : "لم تختر أحداً بعد", ASK, `<button type="button" class="${main}" data-act="attOk">حفظ الغياب</button><button type="button" class="${side}" data-act="attX">إلغاء</button>`);
  if (!S.canW) return box("ro", "", "هذه ليست حلقتك، للعرض فقط", "", "");
  const s = turnOf(); if (!s) return box("end", "", "اكتملت الحلقة، ما شاء الله", "", `<button type="button" class="${main}" data-act="dayMenu">ملخص اليوم</button>`);
  return box("w" + esc(s.id), "الدور على", esc(s.name), esc(nextUp(s)), `<button type="button" class="${main}" data-act="open" data-id="${esc(s.id)}">ابدأ التسميع</button><button type="button" class="${side}" data-act="absent" data-id="${esc(s.id)}">غائب</button>`);
}
const body = N => !S.loaded || (N && !S.known) ? wait() : N ? rows() : `<div class="s-empty">${rosette(["", "", "", "", "", "", "", ""])}<h2>حلقتك تنتظر طلابها</h2><p>ألصق أسماء الطلاب مرة واحدة، ويظهر كل واحد في صف باسمه.</p>${S.canW ? '<a class="btn gold" href="#manage">أضف الطلاب</a>' : ""}</div>`;
/* الكتاب المفتوح. الصفحة اليمنى في #view: اسم الحلقة وصفوف الطلاب، ويحل المصحف محلها أثناء التسميع */
const right = N => `<section class="home"><div class="leaf"><div class="fr"><header class="band">${miniRose(1)}<h1>${name()}</h1>${miniRose(1)}</header>${body(N)}${foot()}</div><div class="offs">${notes()}</div></div></section>`;
/* والصفحة اليسرى في #session ما دام لا يوجد طالب مفتوح: اليوم، ووردة الحلقة، وصاحب الدور */
export function idle() {
  const n = count(), N = S.students.length, ready = N && S.known;
  return `<div class="leaf idle${ready && n === N ? " full" : ""}${blooming()}"><div class="fr"><div class="band">${dateBar(snap(today(), -1), "h2")}</div>
    <div class="mid"><div class="hub">${N ? rose() : rosette(Array(12).fill(""))}${ready ? `<div class="hub-c">${mode ? `<b>${picks.size}</b><small>غائب</small>` : `<b>${n}</b><small>من ${N}</small>`}</div>` : ""}</div>${ready ? turn() : ""}</div>
    ${foot(ready ? tools(n, N) : "")}</div></div>`;
}

export const circle = {
  title: "الحلقة", dark: true, side: true,
  html() {
    if (!pinned || !S.stu(focusId)) { focusId = (S.students.find(s => !S.day[s.id]) || S.students[0] || {}).id || null; pinned = S.seen.has(S.date); }
    const n = count(), N = S.students.length, ready = N && S.known, key = S.hid + S.date + "|";
    /* الاحتفال عند اكتمال الحلقة أمام المعلم فقط، لا عند فتح يوم مكتمل */
    if (ready) { if (n === N && last === key + (N - 1)) { cheer = Date.now(); buzz([30, 60, 30, 60, 120]); } last = key + n; }
    if (DESK.matches) return right(N);
    return `<section class="stage home">
      <div class="hall">
        <header class="s-top">${name()}${logo("white")}</header>
        <div class="s-bar">${dateBar(snap(today(), -1), "h1")}</div>
        ${notes()}
        ${ready ? sum(n, N) + tools(n, N) : ""}
      </div>
      ${body(N)}
      ${ready ? `<div class="dock">${turn()}</div>` : ""}
    </section>`;
  },
  mounted(el) {
    if (seek) { seek = false; reveal(el); }
  },
  unmount() { mode = ""; picks.clear(); },
  click(e, act, b) {
    if (act === "day") return go(b.dataset.v);
    if (act === "hq") return pickHalaqa();
    if (act === "open") return openStudent(b.dataset.id);
    if (act === "pick") { const id = b.dataset.id; picks.has(id) ? picks.delete(id) : picks.add(id); buzz(8); return circle.repaint(); }
    if (act === "share") return shareStudent(b.dataset.id, S.date);
    if (act === "absent") return absent([b.dataset.id]);
    if (act === "att") { session.close(true); mode = "att"; picks = new Set(S.students.filter(s => S.day[s.id] && isAway(S.day[s.id])).map(s => s.id)); return circle.repaint(); }
    if (act === "attX") { mode = ""; return circle.repaint(); }
    if (act === "attOk") return saveAtt();
    if (act === "dayMenu") return dayMenu();
  },
  change(e) { if (e.target.id === "dPick" && e.target.value) go(snap(e.target.value, -1)); },
  repaint: () => {},
  /* الطالب المفتوح، أو صاحب الدور بعد الحفظ: يُجلب صفّه إلى الشاشة إن كان خارجها */
  focusOn(id) { focusId = id; pinned = true; seek = true; },
};
function reveal(el) {
  const id = session.id || turnOf()?.id, r = id && $(`[data-k="r${CSS.escape(id)}"]`, el); if (!r) return;
  /* الصفوف على الحاسوب تُمرَّر داخل صفحتها، وعلى الجوال مع الشاشة كلها */
  const list = DESK.matches && r.parentNode, a = r.getBoundingClientRect(), b = list ? list.getBoundingClientRect() : { top: 0, bottom: $(".dock", el)?.getBoundingClientRect().top || innerHeight };
  if (a.top < b.top + (list ? 0 : 60) || a.bottom > b.bottom - (list ? 0 : 8)) (list || window).scrollBy({ top: (a.top + a.bottom - b.top - b.bottom) / 2, behavior: RM.matches || document.documentElement.classList.contains("in-session") ? "instant" : "smooth" });
}
const wait = () => `<div class="s-wait">${S.online && !S.trouble ? '<div class="spin"></div>' : `<p>${S.online ? "الخادم لا يجيب الآن. تُعاد المحاولة تلقائياً." : S.loaded ? "تسجيلات هذا اليوم ليست على جهازك. تظهر حين يعود الاتصال." : "لا يوجد اتصال. تظهر الحلقة حين يعود."}</p>`}</div>`;
function go(d) { session.close(true); focusId = null; pinned = false; mode = ""; setDate(d); (DESK.matches ? $("#view .rows") : window)?.scrollTo(0, 0); }
function absent(ids) {
  const prev = ids.map(id => ({ sid: id, date: S.date, rec: S.day[id] || null })), items = ids.map(id => { const s = S.stu(id); return { sid: id, date: S.date, rec: toRec(s, { ...mkDraft(s, null), att: "غائب" }, S.date, S.hid) }; });
  saveRecs(items); buzz(12); circle.focusOn((nextOf(ids[ids.length - 1]) || {}).id || ids[0]); circle.repaint();
  toast(ids.length === 1 ? "سُجّل غياب " + S.stu(ids[0]).name : "سُجّل غياب " + stG(ids.length), [{ label: "تراجع", run: () => { saveRecs(prev); circle.focusOn(ids[0]); circle.repaint(); } }]);
}
function saveAtt() {
  const add = [...picks].filter(id => !S.day[id]), rm = S.students.filter(s => S.day[s.id] && isAway(S.day[s.id]) && !picks.has(s.id)).map(s => ({ sid: s.id, date: S.date, rec: null }));
  mode = ""; if (rm.length) saveRecs(rm); if (add.length) absent(add); else { circle.repaint(); if (rm.length) toast("حُدّث الحضور"); }
}
async function dayMenu() {
  const date = S.date, R = S.students.map(s => S.day[s.id]).filter(Boolean), here = R.filter(e => !isAway(e));
  const work = date < addD(today(), -HIST) ? await workOf(R, date) : newWork(Object.values(S.hist).flatMap(Object.values)), pg = here.reduce((t, e) => t + work(e).pg, 0);
  if (S.date !== date) return;                                   /* انتقل إلى يوم آخر أثناء القراءة */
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
    onClick: (e, close) => { const b = e.target.closest("[data-h]"); if (!b) return; close(); if (b.dataset.h !== S.hid) { session.close(true); focusId = null; pinned = false; setHalaqa(b.dataset.h); } } });
}
