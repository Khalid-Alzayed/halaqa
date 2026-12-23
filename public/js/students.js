// الطلاب: الدليل، ورحلة كل طالب (وردة الأجزاء، خريطة المصحف، ما يحتاج مراجعة، الأسابيع، الاختبارات، السجل)
import { esc, ic, segBtn, toast, DESK } from "./ui.js";
import { S, allData, recsOf, getDoc, halaqat, setDate } from "./store.js";
import { SN, PS, sa, r1, juzPages, pageOf, gid } from "./quran.js";
import { fmt, today, agoT, stT, wkT, wkG, nT, pgT, ayT } from "./dates.js";
import { profile, mushafMap, juzFill, fresh, stale, stumbles, sProg, sDir, gLabel, mean, isAway, summary, exShort, etaTxt, wkLbl, absStreak, wTxt } from "./records.js";
import { planNow, stShort } from "./planner.js";
import { juzRose, rosette } from "./rosette.js";
import { studentBook, allBook } from "./excel.js";
import { openMushaf, closeMushaf, mushafOpen, loadMushaf, wordAt, seqRanges } from "./mushaf.js";
import { shareStudent } from "./share.js";
import { openStudent } from "./session.js";

/* ——— الدليل ——— */
let D = null, fail = false, q = "", hq = "", sort = "name";
async function load(force) {
  fail = false;
  try {
    const a = await allData(force);
    D = a.students.filter(s => !s.archived).map(s => { const p = profile(s, a.by[s.id] || []), m = mushafMap(s, p.rs); return { ...p, fill: juzFill(m), st: planNow(s, p.rs), away: absStreak(p.rs) }; });
  } catch (e) { fail = !D; if (D) toast("تعذّر التحديث، المعروض آخر نسخة"); }
  students.repaint();
}
function list() {
  const t = q.trim(), n = t.replace(/\D/g, "");
  const L = D.filter(s => (!hq || s.hid === hq) && (!t || s.name.includes(t) || (n && String(s.num) === n) || S.tName(s.hid).includes(t)));
  const nm = (a, b) => a.name.localeCompare(b.name, "ar");
  return L.sort(sort === "rate" ? (a, b) => (!a.avg - !b.avg) || b.avg - a.avg || (!a.nr - !b.nr) || b.nr - a.nr : sort === "prog" ? (a, b) => b.cv - a.cv || nm(a, b) : nm);
}
const strip30 = f => `<span class="j30" aria-hidden="true">${f.map(v => `<i style="--v:${v.toFixed(2)}"></i>`).join("")}</span>`;
export const students = {
  title: "الطلاب",
  enter() { if (D) students.repaint(); load(); },
  html() {
    const H = halaqat(), L = D ? list() : [];
    return `<div class="wrap"><header class="vh"><h1>الطلاب</h1><p>${D ? stT(L.length) + (sort === "prog" ? "، الأكثر حفظاً أولاً" : sort === "rate" ? "، الأعلى تقييماً أولاً" : "") : "كل طلاب الحلقات"}</p><button type="button" class="btn ghost sm" data-act="xls"${D && L.length ? "" : " disabled"}>${ic("file")}Excel</button></header>
      <div class="bar"><label class="srch">${ic("search")}<input id="sQ" type="search" value="${esc(q)}" placeholder="اسم الطالب أو رقمه" aria-label="ابحث باسم الطالب أو رقمه"></label>
        ${H.length > 1 ? `<select id="sH" aria-label="الحلقة"><option value="">كل الحلقات</option>${H.map(id => `<option value="${esc(id)}"${hq === id ? " selected" : ""}>حلقة ${esc(S.tName(id))}</option>`).join("")}</select>` : ""}
        ${segBtn("sort", [["name", "أبجدي"], ["rate", "التقييم"], ["prog", "الحفظ"]], sort)}</div>
      ${fail ? '<div class="empty"><b>تعذّر تحميل الطلاب</b><button type="button" class="btn ghost" data-act="retry">أعد المحاولة</button></div>' : !D ? '<div class="load"><i></i><i></i><i></i><i></i><i></i></div>'
        : !L.length ? `<div class="empty"><b>${q ? "لا أحد بهذا الاسم" : "لا يوجد طلاب بعد"}</b>${q ? "جرّب جزءاً من الاسم أو رقم الطالب." : "أضفهم من «الإدارة»."}</div>`
        : `<ul class="dir">${L.map(s => `<li data-k="${esc(s.id)}"><a href="#student-${esc(s.id)}"><span class="d-n"><b>${esc(s.name)}</b><small>رقم ${esc(s.num || "—")} · حلقة ${esc(S.tName(s.hid))}</small></span>
            <span class="d-g">${s.avg ? `<b>${s.avg.toFixed(1)}</b><small>${gLabel(s.avg)}</small>` : `<small>${s.nr ? "بانتظار<br>اختبار" : "بلا تقييم"}</small>`}</span>
            <span class="d-p">${strip30(s.fill)}<span>${pgT(s.cv || 0).replace(/^[\d.]+/, "<b>$&</b>")} · ${esc(sProg(s).replace("الحفظ: وصل إلى", "وصل إلى").replace("الحفظ: لم", "لم"))}</span></span>
            ${s.away > 1 || (s.st && s.st.k !== "wait") ? `<span class="d-t">${s.away > 1 ? `<span class="tag bad">غاب آخر ${nT(s.away, ["حصة", "حصتين", "حصص", "حصة"])}</span>` : ""}${s.st && s.st.k !== "wait" ? `<span class="tag ${s.st.k}">${stShort[s.st.k]}${s.st.k === "on" ? "" : " في الخطة"}</span>` : ""}</span>` : ""}</a></li>`).join("")}</ul>`}</div>`;
  },
  click(e, act, b) { if (act === "sort") { sort = b.dataset.v; students.repaint(); } if (act === "xls") allBook(list()); if (act === "retry") load(true); },
  input(e) { if (e.target.id === "sQ") { q = e.target.value; students.repaint(); } },
  change(e) { if (e.target.id === "sH") { hq = e.target.value; students.repaint(); } },
  repaint() {},
};

/* ——— رحلة الطالب ——— */
let id = null, P = null, map = null, st = [], bad = false, page = 0, week = -1, all = false, words = false;
async function loadOne(fr) {
  const me = id; bad = false;
  try {
    let s = S.stu(id); if (!s) { const d = await getDoc("students/" + id); if (!d) throw 0; s = { id, ...d }; }
    const rs = await recsOf(id, fr); if (me !== id) return;
    P = profile(s, rs); map = mushafMap(s, rs); st = stumbles(rs); P.st = planNow(s, rs);
    if (st.length && !words) loadMushaf().then(() => { words = true; if (me === id) student.repaint(); }).catch(() => {});
  } catch (e) { if (me === id) bad = true; }
  student.repaint();
}
const sec = (k, title, sub, body, cls = "") => `<section class="cardx ${cls}" data-k="${k}"><header><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</header>${body}</section>`;
const pageTxt = p => { const [a, x] = sa(PS[p - 1]), [b, y] = sa(PS[p] - 1); return a === b ? `${SN[a - 1]} ${x}–${y}` : `${SN[a - 1]} ${x} – ${SN[b - 1]} ${y}`; };
const heardT = d => d == null ? "لم تُسمع منذ بدء التسجيل" : "سُمعت " + agoT(d);

function mapSec() {
  const js = Array.from({ length: 30 }, (_, i) => sDir(P) === "up" ? i + 1 : 30 - i), C = [0, 0, 0, 0];
  map.P.forEach(x => C[x.m ? fresh(x.d) : 0] += 1);
  const x = page ? map.P[page - 1] : null;
  const cell = c => `<i data-p="${c.p}" class="${c.m ? "f" + fresh(c.d) : "f0"}${c.m && c.m < .995 ? " pt" : ""}${c.k ? " er" : ""}${c.p === page ? " sel" : ""}"${c.m && c.m < .995 ? ` style="--m:${Math.round(c.m * 100)}%"` : ""}></i>`;
  return sec("map", "خريطة المصحف", "كل خانة صفحة. كلما قوي لونها كان سماعها أقرب.", `
    <div class="mm" role="img" aria-label="${C[3]} صفحة سُمعت خلال أسبوعين، ${C[2]} خلال 45 يوماً، ${C[1]} أقدم من ذلك">${js.map(j => { const [a, b] = juzPages(j); return `<div class="mj" data-k="mj${j}"><span>${j}</span><div data-act="pg">${map.P.slice(a - 1, b).map(cell).join("")}</div></div>`; }).join("")}</div>
    <div class="leg"><span><i class="f3"></i>خلال أسبوعين</span><span><i class="f2"></i>خلال 45 يوماً</span><span><i class="f1"></i>أقدم أو لم تُسمع</span><span><i class="f0"></i>لم تُحفظ</span><span><i class="f2 er"></i>فيها تعثر</span></div>
    <div class="mi-d">${x ? `<div><b>صفحة ${x.p} · ${esc(pageTxt(x.p))}</b><p>${!x.m ? "لم تُحفظ بعد" : (x.m > .995 ? "محفوظة" : `محفوظ منها ${Math.round(x.m * 100)}%`) + " · " + heardT(x.d) + (x.k ? " · " + nT(x.k, ["تعثر واحد", "تعثران", "تعثرات", "تعثراً"]) : "")}</p></div><button type="button" class="btn ghost sm" data-act="open" data-v="${x.p}">${ic("book")}افتحها</button>` : '<p class="mute">اضغط أي خانة لترى الصفحة وآخر مرة سُمعت.</p>'}</div>
    <details class="tbl"><summary>عرض كجدول حسب الجزء</summary><div class="tw"><table><thead><tr><th>الجزء</th><th>المحفوظ</th><th>خلال أسبوعين</th><th>خلال 45 يوماً</th><th>أقدم</th></tr></thead><tbody>${js.map(j => { const [a, b] = juzPages(j), L = map.P.slice(a - 1, b).filter(c => c.m), n = f => L.filter(c => fresh(c.d) === f).length; return L.length ? `<tr><td>${j}</td><td>${r1(L.reduce((t, c) => t + c.m, 0))} ص</td><td>${n(3)}</td><td>${n(2)}</td><td>${n(1)}</td></tr>` : ""; }).join("")}</tbody></table></div></details>`, "wide");
}
function reviewSec() {
  const L = stale(map).filter(x => fresh(x.d) < 3).slice(0, 6);
  return sec("rev", "أولى بالمراجعة", L.length ? "السور المحفوظة كاملة، الأبعد عهداً أولاً." : "", L.length ? `<ul class="rv">${L.map(x => `<li><button type="button" data-act="open" data-v="${pageOf(gid(x.s, 1))}"><b>${SN[x.s - 1]}</b><small>${heardT(x.d)}</small></button></li>`).join("")}</ul>` : `<p class="mute">${map.n ? "كل ما حفظه سُمع خلال أسبوعين، ما شاء الله." : "تظهر هنا السور بعد أول حفظ مكتمل."}</p>`);
}
function stumbleSec() {
  const L = st.slice(0, 10);
  return sec("stm", "مواضع التعثر", L.length ? "الكلمات التي عُلّمت في المصحف أثناء التسميع." : "", L.length ? `<ul class="stm">${L.map(x => `<li><button type="button" data-act="open" data-v="${pageOf(gid(x.s, x.a))}"><b class="hafs">${words ? esc(wordAt(x.s, x.a, x.w)) : "…"}</b><small>${SN[x.s - 1]} ${x.a}</small>${x.n > 1 ? `<span class="tag">${nT(x.n, ["مرة", "مرتان", "مرات", "مرة"])}</span>` : ""}</button></li>`).join("")}</ul>` : '<p class="mute">سمّع مع المصحف وعلّم الكلمة التي أخطأ فيها، فتجتمع هنا.</p>');
}
function weekSec() {
  const w = P.wk; if (!w || !w.pg) return ""; const L = w.L.slice(DESK.matches ? -20 : -10), max = Math.max(...L.map(x => x.pg), .5), i = week >= 0 && week < L.length ? week : L.length - 1, c = L[i], bi = L.reduce((b, x, k) => x.pg > L[b].pg ? k : b, 0);
  const trend = w.avg4 > w.avg * 1.1 ? "أعلى من معدله" : w.avg4 < w.avg * .9 ? "أقل من معدله" : "قريب من معدله";
  return sec("wk", "صفحات الحفظ كل أسبوع", `آخر ${wkG(w.n4)}: ${pgT(w.avg4)} أسبوعياً، ${trend} (${r1(w.avg)}).`, `
    <div class="bars" style="--avg:${(w.avg / max * 100).toFixed(1)}%"><u aria-hidden="true"><em>المعدل<br>${r1(w.avg)}</em></u>${L.map((x, k) => `<button type="button" data-k="${x.k}" data-act="wk" data-v="${k}" aria-pressed="${k === i}" aria-label="أسبوع ${esc(wkLbl(x.k))}: ${pgT(x.pg)}"><i style="height:${(x.pg / max * 100).toFixed(1)}%"></i>${k === bi || k === i ? `<b style="bottom:${(x.pg / max * 100).toFixed(1)}%">${r1(x.pg)}</b>` : ""}</button>`).join("")}</div>
    <div class="ax"><span>${esc(fmt(L[0].k, { day: "numeric", month: "short" }))}</span><span>${esc(fmt(L[L.length - 1].k, { day: "numeric", month: "short" }))}</span></div>
    <p class="wd"><b>أسبوع ${esc(fmt(c.k, { day: "numeric", month: "long" }))}</b> ${pgT(c.pg)} (${ayT(c.ay)}) · ${c.pres} حضور · ${c.abs} غياب · ${c.rev} مراجعة${wTxt(c.G) ? " · " + wTxt(c.G) : ""}</p>`);
}
function examSec() {
  const L = [...P.xs.pass, ...P.xs.fail];
  return sec("ex", "الاختبارات الرسمية", P.xs.at.length ? `${nT(P.xs.at.length, ["اختبار واحد", "اختباران", "اختبارات", "اختباراً"])}، متوسط الدرجات ${r1(P.xs.avg)}.` : "", L.length ? `<ul class="seals">${L.map(x => `<li class="${x.ok ? "ok" : "no"}">${rosette(Array(12).fill(x.ok ? "on" : ""), { lace: false })}<b>${x.sc}</b><span>${esc(exShort(x.j))}</span><small>${x.ok ? "ناجح" : "لم يجتز"}${x.try > 1 ? " · المحاولة " + x.try : ""} · ${esc(fmt(x.date, { day: "numeric", month: "short" }))}</small></li>`).join("")}</ul>` : '<p class="mute">لم يُسجّل له اختبار رسمي بعد. المتوسط العام يظهر بعد أول اختبار.</p>');
}
function factsSec() {
  const s = P, g = a => a.length ? `${gLabel(mean(a))} (${mean(a).toFixed(2)}، ${a.length})` : "—", eta = etaTxt(s), w = s.wk;
  const R = [["المتوسط العام", s.avg ? `${gLabel(s.avg)} (${s.avg.toFixed(2)} من 5، ${nT(s.nr, ["تقييم واحد", "تقييمان", "تقييمات", "تقييماً"])})` : s.nr ? `بانتظار أول اختبار رسمي (${nT(s.nr, ["تقييم يومي واحد", "تقييمان يوميان", "تقييمات يومية", "تقييماً يومياً"])})` : "لا يوجد"], ["متوسط الاختبارات", g(s.G.ex)], ["تقييم الحفظ", g(s.gn)], ["تقييم المراجعة", g(s.gr)],
    ["الحضور", `${s.pres} حاضر${s.exc || s.none ? ` (منها ${[s.exc ? s.exc + " عن بعد" : "", s.none ? s.none + " بدون إنجاز" : ""].filter(Boolean).join("، ")})` : ""} · ${s.abs} غائب`], ["المرحلة", sProg(s)], ["ترتيب الحفظ", sDir(s) === "up" ? "من البقرة" : "من الناس"], ["حفظ جديد مسجّل", pgT(s.pg)],
    ...(w ? [["المتوسط الأسبوعي", `${pgT(w.avg)} (${ayT(w.avgAy)}) على ${wkG(w.n)}`], ["متوسط الحصة", w.per ? pgT(w.per) : "—"], ["أفضل أسبوع", w.best ? `${pgT(w.best.pg)}، أسبوع ${wkLbl(w.best.k)}` : "—"], ["نسبة الحضور", `${Math.round(w.rate * 100)}% · حضر في ${w.act} من ${wkT(w.n)}`]] : []), ...(eta ? [["إتمام القرآن بهذا المعدل", eta]] : [])];
  return sec("facts", "كل الأرقام", "", `<dl class="kv">${R.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>`);
}
function logSec() {
  const mv = Array.isArray(P.moves) ? P.moves : [], L = all ? P.rs : P.rs.slice(0, 8), mine = P.hid === S.hid && S.canW;
  return sec("log", "السجل", P.rs.length ? `${nT(P.rs.length, ["تسجيل واحد", "تسجيلان", "تسجيلات", "تسجيلاً"])}${mine ? "، اضغط أي يوم لتعديله" : ""}.` : "", `${mv.length ? `<ul class="mv">${mv.map(m => `<li>${ic("shuffle")}<span>${esc(fmt(m.at, { day: "numeric", month: "long", year: "numeric" }))}: من حلقة ${esc(S.tName(m.from))} إلى حلقة ${esc(S.tName(m.to))}</span></li>`).join("")}</ul>` : ""}
    ${P.rs.length ? `<ul class="log">${L.map(e => `<li data-k="l${e.date}"><button type="button" data-act="day" data-v="${e.date}"${mine && e.hid === S.hid ? "" : " disabled"}><span class="dot ${isAway(e) ? "abs" : "on"}"></span><span><b>${esc(fmt(e.date, { weekday: "long", day: "numeric", month: "long", ...(e.date.slice(0, 4) !== today().slice(0, 4) ? { year: "numeric" } : {}) }))}</b><small>${esc(summary(e))}${e.hid !== P.hid ? " · حلقة " + esc(S.tName(e.hid)) : ""}</small></span></button></li>`).join("")}</ul>${P.rs.length > 8 && !all ? `<button type="button" class="btn ghost wide" data-act="all">عرض السجل كاملاً</button>` : ""}` : '<p class="mute">لا توجد تسجيلات بعد.</p>'}`);
}
export const student = {
  title: "رحلة الطالب",
  enter(a) { id = a; P = map = null; st = []; page = 0; week = -1; all = false; loadOne(); },
  unmount() { if (mushafOpen()) closeMushaf(true); },
  html() {
    if (bad) return `<div class="wrap"><div class="empty"><b>تعذّر فتح صفحة الطالب</b>${S.online ? "قد يكون الرابط قديماً." : "لا يوجد اتصال."}<p style="margin-top:14px"><a class="btn ghost" href="#students">كل الطلاب</a></p></div></div>`;
    if (!P) return '<div class="wrap"><div class="load"><i style="height:300px"></i><i></i><i></i></div></div>';
    const s = P, w = s.wk, pct = s.cv / 604 * 100, here = S.stu(id) && !s.archived && s.hid === S.hid, yrs = w && w.avg && s.cv ? (604 - s.cv) / w.avg / 52 : 0, eta = yrs && yrs <= 8 ? etaTxt(s) : "";   /* المدد الطويلة تُحبط ولا تفيد هنا، وتبقى في «كل الأرقام» */
    return `<section class="hero stage"><header><button type="button" class="ib" data-act="back" aria-label="رجوع">${ic("right")}</button><span class="h-t">${s.archived ? "مؤرشف" : "حلقة " + esc(S.tName(s.hid))} · رقم ${esc(s.num || "—")}</span></header>
        <div class="h-r">${juzRose(juzFill(map))}<div class="h-c"><b>${s.cv || 0}</b><small>صفحة</small></div></div>
        <div class="h-x"><h1>${esc(s.name)}</h1><p>${esc(sProg(s))}</p>
          <dl class="h-s"><div><dd>${s.cv ? pct.toFixed(1) + "%" : "0%"}</dd><dt>من القرآن</dt></div><div><dd>${s.avg ? s.avg.toFixed(1) : "—"}</dd><dt>${s.avg ? gLabel(s.avg) : s.nr ? "بانتظار اختبار" : "بلا تقييم"}</dt></div><div><dd>${w ? Math.round(w.rate * 100) + "%" : "—"}</dd><dt>الحضور</dt></div></dl>
          ${s.st ? `<p class="h-p"><a href="#plan-${esc(id)}"><span class="tag ${s.st.k}">${esc(s.st.k === "on" ? "على الخطة" : s.st.txt)}</span></a></p>` : ""}${eta ? `<p class="h-e">بمعدله الحالي يختم بعد ${esc(eta.replace("≈ ", ""))}</p>` : ""}
          <div class="h-a">${here && S.canW ? `<button type="button" class="btn gold" data-act="rec">${S.day[id] ? "تعديل تسجيل اليوم" : "ابدأ التسميع"}</button>` : ""}${s.rs.length ? `<button type="button" class="btn glass" data-act="share">${ic("share")}لولي الأمر</button>` : ""}<a class="btn glass" href="#plan-${esc(id)}">${ic("plan")}الخطة</a><button type="button" class="btn glass" data-act="xls">${ic("file")}Excel</button></div></div></section>
      <div class="wrap cards">${mapSec()}${reviewSec()}${stumbleSec()}${weekSec()}${examSec()}${factsSec()}${logSec()}</div>`;
  },
  click(e, act, b) {
    if (act === "back") return history.length > 1 ? history.back() : location.hash = "students";
    if (act === "pg") { const c = e.target.closest("[data-p]"); if (c) { page = +c.dataset.p === page ? 0 : +c.dataset.p; student.repaint(); } return; }
    if (act === "wk") { week = +b.dataset.v; return student.repaint(); }
    if (act === "all") { all = true; return student.repaint(); }
    if (act === "xls") return studentBook(P);
    if (act === "share") return shareStudent(id, S.day[id] ? S.date : P.rs[0].date);
    if (act === "open") return read(+b.dataset.v);
    if (act === "rec") { const sid = id; location.hash = "circle"; return void setTimeout(() => openStudent(sid), 80); }
    if (act === "day") { const sid = id, d = b.dataset.v; setDate(d); location.hash = "circle"; return void setTimeout(() => { if (S.hist[d]?.[sid]) openStudent(sid); }, 120); }
  },
  repaint() {},
};
/* المصحف للعرض: المحفوظ واضح والباقي باهت، ومواضع التعثر ملوّنة */
function read(p) {
  const R = map.n ? seqRanges(sDir(P), 0, map.n - 1) : [[1, 6236]];
  openMushaf({ kind: "view", at: PS[p - 1], range: () => R, mk: st.map(x => [x.s, x.a, x.w, x.err ? 1 : 2]), prev: new Set(), pages: () => 1, onMark() {}, title: () => P.name + " · محفوظه من المصحف" });
}
