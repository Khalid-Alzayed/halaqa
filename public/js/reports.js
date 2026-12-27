// التقارير: ملخص الفترة بالكلام والأرقام، وإرسالها لأولياء الأمور، ومن يحتاج متابعة، وخريطة الحضور، والجدول الكامل وملف Excel
import { esc, ic, segBtn, sheet, toast, fnSafe, DESK } from "./ui.js";
import { S, LS, HIST, coll, recsOf, workOf } from "./store.js";
import { SN, LN, pn, r1 } from "./quran.js";
import { fmt, hijri, today, addD, weekStart, CLS, snap, mAdd, mEnd, mName, nT, stG, pgT, pgG } from "./dates.js";
import { isAway, exT, gN, gEmpty, gAdd, mean, avgTxt, wAvg, wTxt, gLabel, summary, dayGrade, absStreak, exL, recCols, perNew, perAdd, attT } from "./records.js";
import { planStatus, planNow, planSay } from "./planner.js";
import { saveBook, REC_HEAD, RC } from "./excel.js";
import { shareStudent, shareReport } from "./share.js";

const KN = { day: "اليومي", week: "الأسبوعي", month: "الشهري", term: "الفصلي" }, PREV = { day: "الحصة السابقة", week: "الأسبوع السابق", month: "الشهر السابق" };
let kind = "week", day = null, wk = null, mon = null, tF = null, tT = null, tok = 0, rep = null, err = "", cell = null, more = false;

function range(k = 0) {
  if (kind === "day") { let d = day; for (let i = 0; i < -k; i++) d = snap(addD(d, -1), -1); return { a: d, b: d, label: fmt(d), tag: d }; }
  if (kind === "week") { const w = addD(wk, 7 * k), ds = CLS.map(i => addD(w, i)), a = ds[0], b = ds[ds.length - 1], o = { day: "numeric", month: "short" }; return { a, b, label: fmt(a, o) + " – " + fmt(b, o), tag: a }; }
  if (kind === "month") { const m = mAdd(mon, k); return { a: m + "-01", b: mEnd(m), label: mName(m), tag: m }; }
  let [f, t] = tF > tT ? [tT, tF] : [tF, tT]; return { a: f + "-01", b: mEnd(t), label: mName(f) + " – " + mName(t), tag: f + "_" + t };
}
/* الفترة نفسها بالهجري */
const hij = R => kind === "day" ? hijri(R.a) : kind === "week" ? hijri(R.a, { day: "numeric", month: "long" }) + " – " + hijri(R.b, { day: "numeric", month: "long" }) : hijri(R.a, { month: "long" }) + " – " + hijri(R.b, { month: "long", year: "numeric" });
/* أرقام فترة واحدة */
const totals = (recs, work) => {
  const here = recs.filter(e => !isAway(e)), G = gEmpty(); let pg = 0, rv = 0; const ex = [];
  here.forEach(e => { pg += work(e).pg; if (e.rFrom || e.juzs?.length) rv++; ex.push(...exL(e)); gAdd(G, e); });
  return { n: recs.length, here: here.length, rate: recs.length ? here.length / recs.length : 0, pg, rv, ex, G, avg: wAvg(G) };
};
async function build() {
  const me = ++tok, R = range(), Q = kind === "term" ? null : range(-1); err = ""; rep = null; cell = null; more = false; reports.repaint();
  let all, off = false, names = {};
  try { all = (await coll("recs", { gte: (Q || R).a, lte: R.b })).map(({ id, ...e }) => e); }
  catch (e) { if (me !== tok) return; if (!e.net) { err = "تعذّر تحميل البيانات"; return reports.repaint(); } off = true; all = Object.values(S.hist).flatMap(Object.values); }
  S.box.forEach(x => { all = all.filter(e => !(e.sid === x.sid && e.date === x.date)); if (x.rec) all.push(x.rec); });
  const mine = new Set(S.students.map(s => s.id)); all = all.filter(e => mine.has(e.sid) || e.hid === S.hid);
  const cur = all.filter(e => e.date >= R.a && e.date <= R.b).sort((a, b) => a.date < b.date ? -1 : 1), old = Q ? all.filter(e => e.date >= Q.a && e.date <= Q.b) : null;
  /* طلاب سُجّلوا هنا ثم انتقلوا: أرقامهم من ملفاتهم */
  if (!off && cur.some(e => !S.stu(e.sid))) try { (await coll("students")).forEach(s => names[s.id] = s); } catch (e) { /* يكفي الاسم في السجل */ }
  /* حالة الخطة حتى نهاية الفترة، أو اليوم إن لم تنتهِ */
  const plans = {}, past = R.b < today(), withPlan = S.students.filter(s => s.plan && s.plan.start);
  await Promise.all(withPlan.map(async s => { try { const rs = await recsOf(s.id); plans[s.id] = past ? planStatus(s, rs, R.b) : planNow(s, rs); } catch (e) { /* بلا حالة */ } }));
  const work = await workOf(all, R.b);
  if (me !== tok) return;
  const per = {}, det = [], days = [...new Set(cur.map(e => e.date))].sort(), grid = {};
  cur.forEach(e => {
    const s = S.stu(e.sid) || names[e.sid] || {}, p = per[e.sid] = per[e.sid] || { id: e.sid, name: s.name || e.name, num: s.num || "", ...perNew() };
    (grid[e.sid] = grid[e.sid] || {})[e.date] = e; perAdd(p, e, work);
    det.push([e.date, fmt(e.date, { weekday: "long" }), p.num, p.name, S.teachers[e.hid]?.name || "", ...recCols(e)]);
  });
  const order = [...S.students.map(s => s.id), ...Object.keys(per).filter(id => !mine.has(id))];
  const rows = order.map(id => { const p = per[id], s = S.stu(id); if (!p) return [s.num || "", s.name, "—", 0, 0, 0, 0, 0, "", "", 0, "", "", "", "", "", "لم يُسجّل"];
    return [p.num, p.name, p.mode === "juz" ? "مراجعة جزء" + (p.juz ? " - " + pn(p.juz) : "") : p.mode === "level" ? "مراجعة مستوى" + (p.lvl ? " (" + LN[p.lvl] + ")" : "") : "حفظ", p.pres, p.exc, p.none, p.abs, r1(p.pg), p.first, p.last, p.rev,
      [...new Set(p.tests)].sort((a, b) => a - b).map(pn).join("، "), p.ex.map(exT).join("، "), p.ex.length ? r1(mean(p.ex.map(x => x.sc))) : "", avgTxt(p.G.nw), avgTxt(p.G.rv), wTxt(p.G)]; });
  const head = ["الرقم", "الطالب", "المرحلة", "حضور", "منها عن بعد", "حضور بدون إنجاز", "غياب", "صفحات جديدة", "بداية الحفظ", "نهاية الحفظ", "مرات المراجعة", "الاختبارات التجريبية", "الاختبارات الرسمية", "متوسط درجات الاختبارات", "تقييم الحفظ", "تقييم المراجعة", "المتوسط العام"];
  if (Object.keys(plans).length) { head.push("خطة الحفظ"); rows.forEach((r, i) => r.push((plans[order[i]] || {}).txt || "—")); }
  rep = { R, kind, off, head, rows, det, days, per, order, grid, plans, now: totals(cur, work), was: old && old.length ? totals(old, work) : null, hid: S.hid };
  reports.repaint();
}

/* من يحتاج متابعة، والسبب بكلمات قليلة */
function watch() {
  const out = [];
  S.students.forEach(s => {
    const p = rep.per[s.id], w = [], pl = rep.plans[s.id], hist = Object.entries(S.hist).filter(([d]) => d <= rep.R.b).map(([, m]) => m[s.id]).filter(Boolean), st = absStreak(hist); let v = 0;
    if (st > 1) { w.push("غاب آخر " + nT(st, ["حصة", "حصتين", "حصص", "حصة"])); v += 4 + st; }
    if (!p && rep.days.length > 1) { w.push("لم يُسجّل له شيء في هذه الفترة"); v += 4; }
    if (p) {
      const fail = p.ex.filter(x => !x.ok).length; if (fail) { w.push("لم يجتز " + nT(fail, ["اختباراً", "اختبارين", "اختبارات", "اختباراً"])); v += 3; }
      if (p.G.nw.length > 1 && mean(p.G.nw) < 2.75) { w.push("تقييم حفظه " + gLabel(mean(p.G.nw))); v += 3; }
      if (p.none > 1) { w.push("حضر " + nT(p.none, ["مرة", "مرتين", "مرات", "مرة"]) + " دون تسميع"); v += 2; }
      if (st < 2 && p.abs > 1 && p.abs >= p.pres) { w.push("غاب " + nT(p.abs, ["مرة", "مرتين", "مرات", "مرة"])); v += 3; }
    }
    if (pl && pl.k === "behind") { w.push("خطته: " + pl.txt); v += 2; }
    if (w.length) out.push({ s, w, v });
  });
  return out.sort((a, b) => b.v - a.v);
}
const delta = (a, b, u = "", f = r1) => { const d = f(a - b); return !d ? `كما في ${PREV[kind]}` : `<em class="${d > 0 ? "up" : "dn"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d)}${u}</em> عن ${PREV[kind]}`; };
/* الفترة الجارية لم تكتمل: مقارنة مجموعها بفترة كاملة مضللة، فتُقارن النسب والمتوسطات فقط */
const openEnd = () => rep.R.b > today() || (rep.R.b === today() && S.students.some(s => !rep.grid[s.id]?.[today()]));
function story() {
  const { now: a, was: b } = rep; if (!a.n) return "لا توجد تسجيلات في هذه الفترة.";
  const p = [kind === "day" ? `${openEnd() ? "حتى الآن حضر" : "حضر"} ${a.here} من ${stG(a.n)}` : `حضر الطلاب ${Math.round(a.rate * 100)}% من حصص هذه الفترة`, a.pg ? `وحفظوا ${pgG(a.pg)}` : "", a.rv ? `وسمّعوا ${nT(a.rv, ["مراجعة واحدة", "مراجعتين", "مراجعات", "مراجعة"])}` : ""].filter(Boolean).join(" ");
  const d = b && !openEnd() ? r1(a.pg - b.pg) : 0; return p + (b && Math.abs(d) >= 1 ? `، ${d > 0 ? "بزيادة" : "بنقص"} ${pgG(Math.abs(d))} عن ${PREV[kind]}.` : ".");
}
const tile = (v, t, d) => `<div><b>${v}</b><span>${t}</span>${d ? `<small>${d}</small>` : ""}</div>`;
const cls = e => !e ? "" : isAway(e) ? "ab" : (v => v >= 3.5 ? "f3" : v >= 2.5 ? "f2" : v ? "f1" : "f0")(dayGrade(e));
const sec = (k, title, sub, body, c = "") => `<section class="cardx ${c}" data-k="${k}"><header><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</header>${body}</section>`;
const nameOf = id => S.stu(id)?.name || rep.per[id]?.name || "؟";

function body() {
  const { now: a, was: b, days, order, per, grid, head, rows } = rep, W = watch(), ex = a.ex.length;
  const bars = order.filter(id => per[id] && per[id].pg > 0).sort((x, y) => per[y].pg - per[x].pg), max = bars.length ? per[bars[0]].pg : 1, c = cell && grid[cell[0]]?.[cell[1]];
  const best = [bars[0] && ["الأكثر حفظاً", bars[0], pgT(per[bars[0]].pg)], (x => x && ["الأعلى تقييماً", x, wTxt(per[x].G)])(order.filter(id => per[id] && gN(per[id].G) >= (kind === "day" ? 1 : 2)).sort((x, y) => wAvg(per[y].G) - wAvg(per[x].G))[0]), (x => x && ["الأكثر مراجعة", x, nT(per[x].rev, ["مراجعة واحدة", "مراجعتان", "مراجعات", "مراجعة"])])(order.filter(id => per[id]?.rev > 0).sort((x, y) => per[y].rev - per[x].rev)[0])].filter(Boolean);
  const table = `<div class="tw full" tabindex="0" role="region" aria-label="الجدول الكامل"><table class="rt"><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td${typeof v === "number" ? ' class="n"' : /^متأخر/.test(v) ? ' class="late"' : /^(متقدم|على الخطة|أتمّ الخطة)/.test(v) ? ' class="ok"' : ""}>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  return `<p class="story">${story()}${rep.off ? " <small>لا يوجد اتصال، والأرقام من نسخة جهازك لآخر 45 يوماً.</small>" : ""}</p>
    <div class="tiles rt4">${tile(a.n ? Math.round(a.rate * 100) + "%" : "—", "نسبة الحضور", b && a.n && delta(a.rate * 100, b.rate * 100, "%", Math.round))}${tile(r1(a.pg), "صفحة حفظ جديد", b && a.n && (openEnd() ? "حتى الآن" : delta(a.pg, b.pg)))}${tile(a.avg ? a.avg.toFixed(1) : "—", a.avg ? "متوسط التقييم، " + gLabel(a.avg) : "متوسط التقييم", b && a.avg && b.avg && delta(a.avg, b.avg))}${tile(ex ? `${a.ex.filter(x => x.ok).length}<i>/${ex}</i>` : a.rv, ex ? "ناجح في الاختبارات" : "حصص مراجعة", !ex && b && a.n ? (openEnd() ? "حتى الآن" : delta(a.rv, b.rv)) : ex ? "متوسط الدرجات " + r1(mean(a.ex.map(x => x.sc))) : "")}</div>
    ${sec("watch", "يستحقون متابعة", "", W.length ? `<ul class="wl">${(more ? W : W.slice(0, 5)).map(({ s, w }) => `<li data-k="w${esc(s.id)}"><a href="#student-${esc(s.id)}"><b>${esc(s.name)}</b><small>${esc(w.join(" · "))}</small></a></li>`).join("")}</ul>${W.length > 5 && !more ? `<button type="button" class="btn ghost" data-act="more">وغيرهم ${W.length - 5}</button>` : ""}` : `<p class="mute">${a.n ? "لا أحد. الجميع منتظم في هذه الفترة، ما شاء الله." : "تظهر هنا الأسماء بعد أول تسجيل."}</p>`)}
    ${best.length ? sec("best", "المتميزون", "", `<ul class="bestl">${best.map(([t, id, v]) => `<li><a href="#student-${esc(id)}"><small>${t}</small><b>${esc(nameOf(id))}</b><span>${esc(v)}</span></a></li>`).join("")}</ul>`) : ""}
    ${kind === "day" ? sec("list", "تفاصيل اليوم", "", `<ul class="log">${order.map(id => { const e = grid[id]?.[rep.R.a]; return `<li data-k="x${esc(id)}"><a href="#student-${esc(id)}"><span class="dot ${!e ? "no" : isAway(e) ? "abs" : "on"}"></span><span><b>${esc(nameOf(id))}</b><small>${esc(e ? summary(e) : "لم يُسجّل")}</small></span></a></li>`; }).join("")}</ul>`, "wide")
      : days.length ? sec("grid", "الحضور والتقييم", "كل عمود حصة. اضغط خانة لترى ما سُجّل فيها.", `<div class="tw" tabindex="0" role="region" aria-label="جدول الحضور والتقييم"><table class="hm"><thead><tr><td></td>${days.map(d => `<th><b>${fmt(d, { day: "numeric" })}</b>${fmt(d, { weekday: "short" })}${kind === "term" ? `<br>${fmt(d, { month: "short" })}` : ""}</th>`).join("")}<th>الحضور</th></tr></thead><tbody>${order.map(id => { const p = per[id]; return `<tr><th scope="row"><a href="#student-${esc(id)}">${esc(nameOf(id))}</a></th>${days.map(d => { const e = grid[id]?.[d]; return `<td>${e ? `<button type="button" class="${cls(e)}" data-act="cell" data-s="${esc(id)}" data-v="${d}" aria-pressed="${!!cell && cell[0] === id && cell[1] === d}" aria-label="${esc(nameOf(id) + "، " + fmt(d) + ": " + summary(e))}">${isAway(e) ? "✕" : ""}</button>` : '<i role="img" aria-label="لم يُسجّل"></i>'}</td>`; }).join("")}<td class="n">${p && p.pres + p.abs ? Math.round(p.pres / (p.pres + p.abs) * 100) + "%" : "—"}</td></tr>`; }).join("")}</tbody></table></div>
      <div class="leg"><span><i class="f3"></i>ممتاز أو جيد جداً</span><span><i class="f2"></i>جيد</span><span><i class="f1"></i>مقبول أو يعاد</span><span><i class="f0"></i>حضر بلا تقييم</span><span><i class="ab">✕</i>غائب</span></div>${c ? `<p class="wd cellp"><b>${esc(nameOf(cell[0]))}، ${esc(fmt(cell[1]))}</b><br>${esc(summary(c))}</p>` : ""}`, "wide") : ""}
    ${bars.length && kind !== "day" ? sec("bars", "صفحات الحفظ لكل طالب", "", `<ul class="hb">${bars.map(id => `<li data-k="b${esc(id)}"><a href="#student-${esc(id)}"><span>${esc(nameOf(id))}</span><i><u style="width:${(per[id].pg / max * 100).toFixed(1)}%"></u></i><b>${r1(per[id].pg)}</b></a></li>`).join("")}</ul>`, "wide") : ""}
    ${order.length ? DESK.matches ? sec("table", "الجدول الكامل", "الأعمدة نفسها في ملف Excel.", table, "wide") : `<section class="cardx wide" data-k="table"><details class="tbl"><summary>الجدول الكامل، كما في ملف Excel</summary>${table}</details></section>` : ""}`;
}
export const reports = {
  title: "التقارير",
  enter() { day = S.date; wk = weekStart(S.date); mon = S.date.slice(0, 7); if (!tF) { tT = mon; tF = mAdd(mon, -3); } build(); },
  html() {
    if (rep && rep.hid !== S.hid) { rep = null; queueMicrotask(build); }
    const R = range(), ms = Array.from({ length: 30 }, (_, i) => mAdd(today().slice(0, 7), i - 27)), o = v => ms.map(m => `<option value="${m}"${m === v ? " selected" : ""}>${mName(m)}</option>`).join("");
    return `<div class="wrap"><header class="vh"><h1>التقارير</h1><p>حلقة ${esc(S.tName(S.hid))}</p><button type="button" class="btn ghost sm" data-act="xls"${rep && rep.rows.length ? "" : " disabled"}>${ic("file")}Excel</button></header>
      ${segBtn("kind", [["day", "يومي"], ["week", "أسبوعي"], ["month", "شهري"], ["term", "فصلي"]], kind)}
      ${kind === "term" ? `<div class="g2"><label class="fld"><span class="lbl">من شهر</span><select id="tF">${o(tF)}</select></label><label class="fld"><span class="lbl">إلى شهر</span><select id="tT">${o(tT)}</select></label></div>`
        : `<div class="pnav"><button type="button" class="ib" data-act="step" data-v="-1" aria-label="السابق">${ic("right")}</button><div><b>${esc(R.label)}</b><small>${esc(hij(R))}</small></div><button type="button" class="ib" data-act="step" data-v="1" aria-label="التالي">${ic("left")}</button></div>`}
      ${rep && rep.days.length && S.students.length ? `<button type="button" class="btn send" data-act="send">${ic("share")}إرسال لأولياء الأمور</button>` : ""}
      ${err ? `<div class="empty"><b>${err}</b><button type="button" class="btn ghost" data-act="retry">أعد المحاولة</button></div>` : !rep ? '<div class="load"><i></i><i style="height:180px"></i><i style="height:260px"></i></div>' : `<div class="cards rep">${body()}</div>`}</div>`;
  },
  click(e, act, b) {
    if (act === "kind") { kind = b.dataset.v; return build(); }
    if (act === "step") { const n = +b.dataset.v; if (kind === "day") day = snap(addD(day, n), n); if (kind === "week") wk = addD(wk, 7 * n); if (kind === "month") mon = mAdd(mon, n); return build(); }
    if (act === "cell") { cell = cell && cell[0] === b.dataset.s && cell[1] === b.dataset.v ? null : [b.dataset.s, b.dataset.v]; return reports.repaint(); }
    if (act === "more") { more = true; return reports.repaint(); } if (act === "retry") return build(); if (act === "xls") return book(); if (act === "send") return sendList();
  },
  change(e) { if (e.target.id === "tF") tF = e.target.value; else if (e.target.id === "tT") tT = e.target.value; else return; build(); },
  repaint() {},
};
/* ——— الإرسال لأولياء الأمور: قائمة بالطلاب، ولكل واحد رسالته ———
   ما شاركه المعلم يُعلَّم في القائمة، ويبقى معلّماً على هذا الجهاز لو أُغلق التطبيق عند الانتقال إلى واتساب. وتعود العلامة فارغة إن سُجّل للطالب شيء بعدها */
const SENT = "halaqa-shared"; let sent = null;
function sendList() {
  const { R, kind, per, grid, plans, days, off } = rep, title = "التقرير " + KN[kind], key = [rep.hid, kind, R.tag].join("|"), last = days[days.length - 1];
  if (off && R.a < addD(today(), -HIST)) return toast("لا يوجد اتصال، وهذه الفترة أقدم من المحفوظ في جهازك. أعد فتح التقارير بعد عودة الاتصال", [], 5000);
  if (!sent) try { sent = (!S.demo && JSON.parse(LS.get(SENT))) || {}; } catch (e) { sent = {}; }
  const recs = id => Object.values(grid[id] || {}).sort((a, b) => a.date < b.date ? -1 : 1), stamp = id => recs(id).reduce((m, e) => Math.max(m, e.t || 0), 0) + "." + recs(id).length;
  const did = id => (sent[key] || {})[id] === stamp(id), L = S.students, has = L.filter(s => per[s.id]), till = openEnd() ? last : "";
  const line = s => { const p = per[s.id], e = kind === "day" && grid[s.id]?.[R.a]; return !p ? "لم يُسجّل له شيء" : e ? summary(e) : [attT(p), r1(p.pg) ? pgT(p.pg) : "", wAvg(p.G) ? gLabel(wAvg(p.G)) : ""].filter(Boolean).join(" · "); };
  const html = () => { const n = has.filter(s => did(s.id)).length; return `<p class="mute">${esc(R.label)}${kind === "day" ? "" : till ? `. الفترة لم تنتهِ بعد، فالتقرير حتى ${esc(fmt(till))}.` : ""}</p><p class="s-n" role="status">${n ? n === has.length ? "شاركت تقارير الجميع" : `شاركت ${n} من ${has.length}` : "اضغط «إرسال» أمام كل طالب، ثم اختر ولي أمره في واتساب."}</p>
    <ul class="sendl">${L.map(s => `<li data-k="s${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${esc(line(s))}</small></span>${!per[s.id] ? "" : `${did(s.id) ? `<em>${ic("check")}شاركته</em>` : ""}<button type="button" class="btn sm${did(s.id) ? " ghost" : ""}" data-s="${esc(s.id)}" aria-label="${did(s.id) ? "إرسال مرة أخرى" : "إرسال"} تقرير ${esc(s.name)}">إرسال</button>`}</li>`).join("")}</ul>`; };
  const sh = sheet({ title: title + " لأولياء الأمور", cls: "sending", html: html(), onClick: e => {
    const id = e.target.closest("[data-s]")?.dataset.s; if (!id) return;
    const done = () => { const { [key]: was = {}, ...rest } = sent; sent = Object.fromEntries([...Object.entries(rest).slice(-11), [key, { ...was, [id]: stamp(id) }]]); if (!S.demo) LS.set(SENT, JSON.stringify(sent)); sh.set(html()); };
    if (kind === "day") return shareStudent(id, R.a, done);
    shareReport(id, { title, label: R.label, hij: hij(R), tag: KN[kind].replace("ال", "") + "-" + R.tag, till, long: kind !== "week", plan: planSay(plans[id]), rs: recs(id), p: per[id] }, done);
  } });
}
function book() {
  if (!rep) return toast("انتظر حتى يجهز التقرير"); const { R, head, rows, det, days } = rep, h = S.tName(S.hid);
  return saveBook([["الملخص", [["حلقة " + h], ["التقرير " + KN[rep.kind] + ": " + R.label + " (" + R.a + (R.a !== R.b ? " إلى " + R.b : "") + ")"], ["أيام مسجلة: " + days.length], head, ...rows], [7, 22, 16, 7, 14, 7, 8, 10, 16, 16, 12, 18, 30, 12, 14, 14, 14, 22], [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }]],
    ["التفاصيل اليومية", [REC_HEAD, ...det], RC]], "تقرير-" + fnSafe(h || "الحلقة") + "-" + KN[rep.kind].replace("ال", "") + "-" + R.tag + ".xlsx");
}
