// الخطط: لوحة خطط الحلقة، ومحرر الخطة (من سجل الطالب، أو ملف Excel، أو يدوياً)، والطباعة
import { $, esc, ic, segBtn, toast, fnSafe, RM } from "./ui.js";
import { S, LS, recsOf, getDoc, editStudent } from "./store.js";
import { SN, SA, LN, gid, seqOf, nextAfter, r1 } from "./quran.js";
import { fmt, ymd, today, WD, diffD, dyT, wkT, addD, pgT, pgG } from "./dates.js";
import { mean, gvNew, gvAll, gOf, wAvg, wkStats, sDir, sProg, GR } from "./records.js";
import { JPG, planDefaults, memDays, weekly, goalPages, simulate, needPace, rt, nf, jzT, jzG, sessTxt, build, planNow, planToday, planTrack, stShort, mkRule, parseRng, SNi, pick } from "./planner.js";
import { loadX } from "./excel.js";

const KEY = "halaqa-plan", KEEP = ["mem", "cls", "hol", "bJ", "bL"], NUM = ["sA", "goalN", "pace", "bJ", "bL", "pre"];
let id = null, T = null, P = null, src = "manual", an = null, rule = null, res = null, err = "", busy = "", recs = null, toSid = "", openT = false, tm = 0, edited = false, H = { a: "", b: "", n: "" };
/* أيام الحصص والإجازات والهوامش تخص الحلقة كلها، فتُحفظ في الجهاز لكل خطة جديدة */
const fresh = () => { const p = planDefaults(); try { const s = JSON.parse(LS.get(KEY) || "{}"); KEEP.forEach(k => { if (s[k] !== undefined) p[k] = s[k]; }); } catch (e) { /* الافتراضي */ } return p; };
const persist = () => { if (!S.demo) LS.set(KEY, JSON.stringify(Object.fromEntries(KEEP.map(k => [k, P[k]])))); };
const dL = (d, o) => fmt(d, o || { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const canEdit = s => !!s && (S.owner || s.hid === S.uid);

/* ——— تحليل الطالب ——— */
function applyAn(a) {
  an = a; rule = mkRule(a); P.name = a.name || ""; P.dir = a.dir || "down"; if (a.next) [P.sS, P.sA] = a.next;
  if (rule.pace) { P.pace = rule.pace; P.paceU = "week"; } P.bJ = Math.round(7 * rule.bm); P.bL = Math.round(14 * rule.bm); P.pre = rule.pre;
  P.note = rule.pace ? rule.from + " " + pgT(rule.base) + "، " + rule.why : "";
  const q = seqOf(P.dir), left = q.cum[6236] - (a.next ? q.cum[q.pos[gid(...a.next)]] : 0);
  /* هدف واقعي: أكثر أجزاء تُنجز بهذه الوتيرة خلال الموعد، لا رقم ثابت */
  if (rule.pace) { let n = Math.max(1, Math.min(30, Math.floor(rule.pace * 52 / JPG))); for (; n > 1; n--) { const x = simulate({ ...P, goalN: n, goalU: "juz" }); if (x.end && x.end <= P.deadline) break; } P.goalN = n; P.goalU = "juz"; }
  if (goalPages(P) > left) P.goalN = P.goalU === "juz" ? Math.max(1, Math.floor(left / JPG)) : Math.floor(left);
}
async function load(again) {
  const me = id; busy = "جاري تحليل سجل الطالب…"; err = ""; an = rule = res = null; P = fresh(); edited = false; plan.repaint();
  try {
    T = S.stu(id); if (!T) { const d = await getDoc("students/" + id); if (!d) throw 0; T = { id, ...d }; }
    const rs = await recsOf(id); if (me !== id) return; recs = rs;
    if (T.plan && !again) { P = { ...planDefaults(), ...pick(T.plan) }; }
    else {
      const wk = wkStats(rs), gn = rs.map(gvNew).filter(Boolean), ga = rs.flatMap(gvAll), dir = sDir(T), L = T.last || {}, at = L.surah && L.to ? [L.surah, L.to] : null;
      applyAn({ src: "halaqa", name: T.name, num: T.num || "", dir, last: at, next: at ? nextAfter(dir, ...at) : null, avgW: wk ? wk.avg : 0, avg4: wk ? wk.avg4 : 0, n4: wk ? wk.n4 : 0, per: wk ? wk.per : 0, weeks: wk ? wk.n : 0, gNew: gn.length ? mean(gn) : 0, gAll: ga.length ? wAvg(gOf(rs), true) : 0, att: wk ? Math.round(wk.rate * 100) : null });
    }
  } catch (e) { if (me === id) err = "تعذّر تحميل سجل الطالب"; }
  if (me === id) { busy = ""; calcNow(); }
}
async function fromExcel(file) {
  busy = "جاري قراءة الملف…"; err = ""; src = "excel"; P = fresh(); an = null; if (id !== "new") location.hash = "plan-new"; plan.repaint();
  try {
    const X = await loadX().catch(() => { throw "x"; }), wb = X.read(await file.arrayBuffer(), { type: "array" }), sh = wb.Sheets["الملخص"]; if (!sh) throw 0;
    const m = {}; X.utils.sheet_to_json(sh, { header: 1 }).forEach(r => { if (r && typeof r[0] === "string" && r.length > 1) m[r[0].trim()] = r[1]; }); if (!m["الطالب"]) throw 0;
    const n = v => typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0, g = v => { const x = String(v ?? "").match(/\(([\d.]+)\)/); return x ? +x[1] : 0; };
    const rec = wb.Sheets["السجل"] ? X.utils.sheet_to_json(wb.Sheets["السجل"], { header: 1 }) : [], hc = (rec[0] || []).indexOf("الحفظ"), rg = hc < 0 ? [] : rec.slice(1).map(r => parseRng(r[hc])).filter(Boolean);
    let up = 0, dn = 0; for (let i = 1; i < rg.length; i++) { if (rg[i][0] > rg[i - 1][0]) up++; if (rg[i][0] < rg[i - 1][0]) dn++; }
    const dir = up > dn ? "up" : "down"; let last = rg.length ? rg[rg.length - 1].slice(2) : null;
    if (!last) { const x = String(m["المرحلة"] || "").match(/وصل إلى (.+) (\d+)$/); if (x && SNi(x[1])) last = [SNi(x[1]), +x[2]]; }
    const att = m["نسبة الحضور %"]; applyAn({ src: "excel", name: String(m["الطالب"]), num: m["الرقم"] || "", dir, last, next: last ? nextAfter(dir, last[0], Math.min(last[1], SA[last[0] - 1])) : null, avgW: n(m["متوسط الحفظ الأسبوعي (صفحة)"]), avg4: n(m["متوسط آخر 4 أسابيع (صفحة)"]), per: n(m["متوسط الحصة (صفحة)"]), weeks: n(m["عدد الأسابيع"]), gNew: g(m["تقييم الحفظ"]), gAll: g(m["المتوسط العام"]), att: att === "" || att == null ? null : n(att) });
    const t = S.students.find(x => an.num && String(x.num) === String(an.num)) || S.students.find(x => x.name === an.name); toSid = t ? t.id : "";
  } catch (e) { err = e === "x" ? "تعذّر تحميل مكتبة Excel" : "هذا الملف ليس تقرير طالب من حَلَقة. افتح صفحة الطالب ثم «Excel» لتحصل عليه."; }
  busy = ""; calcNow();
}

/* ——— الحساب ——— */
const calc = () => { clearTimeout(tm); tm = setTimeout(calcNow, 120); };
function calcNow() { if (!P) return; const r = simulate(P); res = r.err ? { err: r.err } : { r, B: build(P, r), need: needPace(P), wk: weekly(P) }; plan.repaint(); }
const lateD = () => res.r.end && P.deadline ? diffD(P.deadline, res.r.end) : 0;
const span = n => n >= 14 ? wkT(Math.round(n / 7)) : dyT(n);
const lateT = () => { const l = lateD(); return l > 0 ? "بعد الموعد بـ " + span(l) : l < 0 ? "قبل الموعد بـ " + span(-l) : "في الموعد تماماً"; };

/* ——— اللوحة ——— */
function board() {
  const t = today(), L = S.students, on = L.filter(s => s.plan && s.plan.start), off = L.filter(s => !(s.plan && s.plan.start));
  const rec = s => (S.hist[t] || {})[s.id], st = s => (planToday(s, t, rec(s)) || {}).st, rank = { behind: 0, on: 1, ahead: 2, done: 3, wait: 4 };
  const card = s => { const k = st(s) || { k: "wait", txt: "" }, x = planTrack(s, rec(s) ? t : addD(t, -1)); return `<li data-k="p${esc(s.id)}"><a href="#plan-${esc(s.id)}"><span class="pl-n"><b>${esc(s.name)}</b><span class="tag ${k.k}">${esc(k.k === "on" ? stShort.on : k.txt || "خطة")}</span></span>
      ${x ? `<span class="trk" role="img" aria-label="أتمّ ${Math.round(x.done * 100)}% من خطته، والمفترض ${Math.round(x.exp * 100)}%"><i style="width:${(x.done * 100).toFixed(1)}%"></i><u style="inset-inline-start:${(x.exp * 100).toFixed(1)}%"></u></span><span class="pl-x"><span>حتى ${SN[x.goal[0] - 1]} ${x.goal[1]}</span><span>${x.end ? esc(dL(x.end, { day: "numeric", month: "long", year: "numeric" })) : ""}</span></span>` : ""}</a></li>`; };
  return `<div class="wrap"><header class="vh"><h1>خطط الحفظ</h1><p>كم يحفظ كل طالب في بيته، وماذا يُسمّع في كل حصة.</p></header>
    <div class="btns"><button type="button" class="btn ghost" data-act="xl">${ic("file")}من تقرير Excel</button><input type="file" id="plX" accept=".xlsx,.xls" hidden><a class="btn ghost" href="#plan-new">${ic("plus")}خطة يدوية</a></div>
    ${!S.loaded ? '<div class="load"><i></i><i></i><i></i></div>' : !L.length ? '<div class="empty"><b>لا يوجد طلاب في هذه الحلقة</b>أضفهم من «الإدارة».</div>' : `
    ${on.length ? `<ul class="pls">${on.sort((a, b) => (rank[(st(a) || {}).k] ?? 5) - (rank[(st(b) || {}).k] ?? 5)).map(card).join("")}</ul><p class="hint trk-l"><span class="trk"><i style="width:60%"></i><u style="inset-inline-start:78%"></u></span>المملوء ما أتمّه الطالب، والخط ما يُفترض أن يكون قد بلغه.</p>` : ""}
    ${off.length ? `<section class="cardx"><header><h2>بلا خطة</h2><p>اضغط اسم الطالب، ويقترح التطبيق وتيرته من سجله.</p></header><ul class="noplan">${off.map(s => `<li><a href="#plan-${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${esc(sProg(s))}</small></span>${ic("left")}</a></li>`).join("")}</ul></section>` : ""}`}</div>`;
}

/* ——— المحرر ——— */
const F = (k, l, x = "") => `<label class="fld"><span class="lbl">${l}</span><input data-f="${k}" ${x} value="${esc(P[k] ?? "")}"></label>`;
const grp = (k, t, sub, c) => `<section class="cardx" data-k="${k}"><header><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ""}</header>${c}</section>`;
const days = k => `<div class="chips dchips">${WD.map((n, i) => `<button type="button" class="chip" data-act="d" data-f="${k}" data-v="${i}" aria-pressed="${!!P[k][i]}">${n}</button>`).join("")}</div>`;
function anCard() {
  if (busy) return `<section class="cardx" data-k="an"><p class="mute">${busy}</p></section>`; if (err) return `<section class="cardx" data-k="an"><p class="err">${esc(err)}</p></section>`;
  if (T && T.plan && !an) { const st = recs && planNow(T, recs); return grp("an", "الخطة المعتمدة", "", `<p>اعتُمدت ${esc(dL(ymd(new Date(T.plan.t || Date.now())), { day: "numeric", month: "long", year: "numeric" }))}${st ? ` · اليوم: <span class="tag ${st.k}">${esc(st.txt)}</span>` : ""}</p><p class="mute">عدّل القيم ثم احفظها، أو ابنِ خطة جديدة من آخر سجله.</p><div class="btns"><button type="button" class="btn ghost" data-act="again">خطة جديدة من سجله</button>${canEdit(T) ? '<button type="button" class="btn ghost danger" data-act="del">حذف الخطة</button>' : ""}</div>`); }
  if (!an) return ""; const a = an, g = v => v ? GR[5 - Math.round(v)] + " (" + v.toFixed(1) + ")" : "—";
  return grp("an", "قراءة سجله", "", `<div class="sug2">${rule.pace ? `<b>${pgT(rule.pace)} أسبوعياً</b><p>من ${rule.from} (${pgT(rule.base)})، ${esc(rule.why)}.${rule.bm > 1 || rule.pre ? " وطالت هوامش المراجعة أدناه." : ""}</p>` : "<b>لا يكفي السجل لاقتراح وتيرة</b><p>حدّد المقدار بنفسك أدناه.</p>"}</div>
    <dl class="kv">${[["موضعه", a.last ? `${SN[a.last[0] - 1]} ${a.last[1]}، ${a.dir === "up" ? "من البقرة" : "من الناس"}` : "لم يُسجّل"], ["متوسطه الأسبوعي", a.avgW ? pgT(a.avgW) + (a.weeks ? " على " + wkT(a.weeks) : "") : "—"], ["آخر 4 أسابيع", a.avg4 ? pgT(a.avg4) + " أسبوعياً" : "—"], ["تقييم الحفظ", g(a.gNew)], ["نسبة الحضور", a.att == null ? "—" : a.att + "%"]].map(([x, y]) => `<div><dt>${x}</dt><dd>${esc(y)}</dd></div>`).join("")}</dl>${T && T.plan ? '<button type="button" class="btn ghost" data-act="back2">الرجوع إلى الخطة المعتمدة</button>' : ""}`);
}
function stations() {
  const { r } = res, q = r.S, by = {}, L = [{ d: P.start, k: "a", t: "البداية", x: rt(q, r.p0, r.p0 + 1) }], t = today();
  r.ev.forEach(e => (by[e.d] = by[e.d] || []).push(e));
  Object.entries(by).forEach(([d, es]) => { const j = es.filter(e => e.k === "juz").map(e => e.n), l = es.filter(e => e.k === "lvl").map(e => LN[e.n]); L.push({ d, k: l.length ? "l" : "j", t: "يُتمّ " + [j.length ? "الجزء " + j.join(" و") : "", l.length ? "المستوى (" + l.join("، ") + ")" : ""].filter(Boolean).join("، ") }); });
  if (r.end) L.push({ d: r.end, k: "e", t: "يبلغ الهدف", x: rt(q, r.gI - 1, r.gI) }); if (P.deadline) L.push({ d: P.deadline, k: "m", t: "الموعد المطلوب" });
  if (T && T.plan && !an && t > P.start && (!r.end || t < r.end)) L.push({ d: t, k: "n", t: "اليوم" });
  return `<ol class="way">${L.map((x, i) => [x, i]).sort((a, b) => a[0].d < b[0].d ? -1 : a[0].d > b[0].d ? 1 : a[1] - b[1]).map(([x]) => `<li class="w-${x.k}"><i></i><span><b>${esc(x.t)}</b>${x.x ? `<small>${esc(x.x)}</small>` : ""}</span><time>${esc(fmt(x.d, { day: "numeric", month: "short", year: "numeric" }))}</time></li>`).join("")}</ol>`;
}
const target = () => id === "new" ? S.stu(toSid) : T;
function saveBtn() { const t = target(); if (id === "new" && !t) return '<button type="button" class="btn" data-act="save" disabled>اعتمد الخطة</button>'; if (!canEdit(t)) return ""; return `<button type="button" class="btn" data-act="save"${res && res.r && !(t.plan && id !== "new" && !an && !edited) ? "" : " disabled"}>${t.plan ? (id !== "new" && !an ? (edited ? "احفظ التعديلات" : "محفوظة") : "استبدل خطته الحالية") : "اعتمد الخطة"}</button>`; }
function result() {
  if (!res) return grp("res", "النتيجة", "", '<p class="mute">تُحسب بعد اكتمال البيانات.</p>'); if (res.err) return grp("res", "النتيجة", "", `<p class="err" role="status">${esc(res.err)}</p>`);
  const { r, B, need, wk } = res, q = r.S, total = q.cum[r.gI] - q.cum[r.p0], buf = r.days.filter(d => d.t === "buf").length, cols = P.cls.map((v, i) => v ? i : -1).filter(i => i >= 0), l = lateD(), t = target();
  return `<section class="cardx resc" data-k="res" aria-live="polite"><header><p>بهذا المقدار يُتمّ ${esc(jzG(total / JPG))} (${pgT(total)})${r.capped ? "، وهو كل المتبقي،" : ""}</p><h2 class="big">${r.end ? esc(dL(r.end, { day: "numeric", month: "long", year: "numeric" })) : "بعد أكثر من 8 سنوات"}</h2>${P.deadline && r.end ? `<p><span class="tag ${l > 0 ? "behind" : "on"}">${lateT()}</span></p>` : ""}</header>
      ${need !== null && need !== Infinity && Math.abs(need - wk) >= .25 ? `<div class="need"><span>${l > 0 ? "ليلحق بالموعد يحتاج" : "يكفيه للموعد"} <b>${(l > 0 ? pgG : pgT)(need)} أسبوعياً</b></span><button type="button" class="btn ghost sm" data-act="need">اعتمدها</button></div>` : need === Infinity ? '<p class="err">لا يمكن بلوغ الهدف قبل الموعد بهذه الأيام والهوامش.</p>' : ""}
      ${stations()}<p class="hint">${buf ? `فيها ${dyT(buf)} مراجعة بلا حفظ جديد.` : "بلا أيام مراجعة خاصة."}</p>
      ${id === "new" ? `<label class="fld"><span class="lbl">اربطها بطالب لتتابعها في الحلقة والتقارير</span><select id="plTo"><option value="">اختر الطالب…</option>${S.students.map(s => `<option value="${esc(s.id)}"${s.id === toSid ? " selected" : ""}>${esc(s.name)}${s.plan ? " (لديه خطة)" : ""}</option>`).join("")}</select>${t && t.plan ? '<small class="warn">لهذا الطالب خطة معتمدة وستُستبدل.</small>' : ""}</label>` : ""}
      <div class="btns">${saveBtn()}<button type="button" class="btn ghost" data-act="pdf">${ic("pdf")}PDF للطالب</button></div>${T && !canEdit(T) ? '<p class="hint">هذا الطالب ليس في حلقتك، فالخطة للعرض والطباعة فقط.</p>' : ""}</section>
    <section class="cardx" data-k="tab"><details class="tbl"${openT ? " open" : ""}><summary>الجدول أسبوعاً بأسبوع (${wkT(B.rows.length)})</summary><div class="tw full" tabindex="0" role="region" aria-label="جدول الخطة أسبوعاً بأسبوع"><table class="ptab"><thead><tr><th>الأسبوع</th><th>الحفظ الجديد</th><th>صفحات</th>${cols.map(i => `<th>تسميع ${WD[i]}</th>`).join("")}<th>ملاحظات</th></tr></thead><tbody>${!openT ? "" : B.rows.map(w => `<tr class="${w.kind}"><td>${esc(fmt(w.k, { day: "numeric", month: "short" }))}</td><td>${w.f >= 0 ? esc(rt(q, w.f, w.to)) : "—"}</td><td class="n">${w.pg ? nf(w.pg) : ""}</td>${cols.map(i => `<td>${esc(sessTxt(q, w.ss[i]))}</td>`).join("")}<td>${esc(w.notes.join(" · "))}</td></tr>`).join("")}</tbody></table></div></details></section>`;
}
function editor() {
  const mc = memDays(P), wk = weekly(P), nm = T ? T.name : an ? an.name : "";
  return `<div class="wrap"><header class="vh bk"><button type="button" class="ib" data-act="up" aria-label="كل الخطط">${ic("right")}</button><div><h1 class="nm">${nm ? "خطة " + esc(nm) : "خطة جديدة"}</h1><p>${T ? esc("حلقة " + S.tName(T.hid)) : src === "excel" ? "من تقرير Excel" : "حدّد البداية والهدف والمقدار"}</p></div></header>
    <div class="cards pled"><div class="pcol">${anCard()}
      ${grp("g1", "البداية", "", `${id === "new" ? F("name", "اسم الطالب في الملف", 'placeholder="اختياري" maxlength="60"') : ""}${segBtn("seg", [["down", "يحفظ من الناس"], ["up", "يحفظ من البقرة"]], P.dir, "k-dir")}
        <div class="rw p"><select data-f="sS" aria-label="من سورة">${SN.map((n, i) => `<option value="${i + 1}"${i + 1 === +P.sS ? " selected" : ""}>${i + 1}. ${n}</option>`).join("")}</select><label><input data-f="sA" type="number" inputmode="numeric" min="1" max="${SA[P.sS - 1]}" value="${P.sA}" aria-label="من آية"><small>آية من ${SA[P.sS - 1]}</small></label></div>${F("start", "يبدأ يوم", 'type="date"')}`)}
      ${grp("g2", "الهدف", "", `<div class="g2">${F("goalN", "المقدار", 'type="number" inputmode="decimal" min="0.5" step="0.5"')}<div class="fld"><span class="lbl">الوحدة</span>${segBtn("seg", [["juz", "جزء"], ["page", "صفحة"]], P.goalU, "k-goalU")}</div></div>${F("deadline", "الموعد المطلوب", 'type="date"')}`)}
      ${grp("g3", "مقدار الحفظ", mc && wk > 0 ? `نحو ${pgG(wk / mc)} في كل يوم حفظ، و${pgG(wk)} أسبوعياً.` : "", `<div class="g2"><div class="stp"><button type="button" class="ib" data-act="pace" data-v="-0.5" aria-label="أقل">${ic("minus")}</button><input data-f="pace" type="number" inputmode="decimal" min="0.25" step="0.25" value="${P.pace}" aria-label="صفحات"><button type="button" class="ib" data-act="pace" data-v="0.5" aria-label="أكثر">${ic("plus")}</button></div>${segBtn("seg", [["week", "أسبوعياً"], ["day", "يومياً"]], P.paceU, "k-paceU")}</div>`)}
      ${grp("g4", "الأيام", "", `<div><div class="lbl">أيام الحفظ في البيت</div>${days("mem")}</div><div><div class="lbl">أيام التسميع في الحلقة</div>${days("cls")}</div>`)}
      ${grp("g5", "هوامش المراجعة", "أيام بلا حفظ جديد، يثبّت فيها ما أتمّه.", `<div class="g3">${F("bJ", "بعد كل جزء", 'type="number" inputmode="numeric" min="0"')}${F("bL", "بعد كل مستوى", 'type="number" inputmode="numeric" min="0"')}${F("pre", "قبل البدء", 'type="number" inputmode="numeric" min="0"')}</div>`)}
      ${grp("g6", "الإجازات", "", `${P.hol.length ? `<ul class="hols">${P.hol.map((h, i) => `<li><span><b>${esc(h.n || "إجازة")}</b><small>${esc(fmt(h.a, { day: "numeric", month: "short", year: "numeric" }))}${h.b !== h.a ? " – " + esc(fmt(h.b, { day: "numeric", month: "short", year: "numeric" })) : ""}</small></span><button type="button" class="ib" data-act="hdel" data-v="${i}" aria-label="حذف ${esc(h.n || "الإجازة")}">${ic("trash")}</button></li>`).join("")}</ul>` : ""}<div class="g2"><label class="fld"><span class="lbl">من</span><input data-h="a" type="date" value="${H.a}"></label><label class="fld"><span class="lbl">إلى</span><input data-h="b" type="date" value="${H.b}"></label></div><div class="hadd"><input data-h="n" value="${esc(H.n)}" placeholder="اسم الإجازة" aria-label="اسم الإجازة" maxlength="60"><button type="button" class="btn ghost" data-act="hadd">أضف</button></div>`)}
      ${res && res.r ? `<button type="button" class="pbar" data-act="res" data-k="pbar"><span><small>يُتمّ الهدف</small><b>${res.r.end ? esc(dL(res.r.end, { day: "numeric", month: "long", year: "numeric" })) : "بعد أكثر من 8 سنوات"}</b></span>${P.deadline && res.r.end ? `<span class="tag ${lateD() > 0 ? "behind" : "on"}">${lateT()}</span>` : ""}${ic("down")}</button>` : ""}
    </div><div class="pcol rcol">${result()}</div></div></div>`;
}
export const plan = {
  title: "الخطط",
  enter(a) { const x = src === "excel" && a === "new" && (busy || an || err); id = a; clearTimeout(tm); openT = false; if (x) return; T = null; an = rule = res = recs = null; err = busy = ""; toSid = ""; edited = false; if (a === "new") { src = "manual"; P = fresh(); calcNow(); } else if (a) { src = "halaqa"; load(); } },
  unmount() { clearTimeout(tm); src = "manual"; },
  html: () => id ? P ? editor() : '<div class="wrap"><div class="load"><i></i><i></i></div></div>' : board(),
  mounted(el) { const d = $(".tbl", el); if (d && !d.dataset.on) { d.dataset.on = 1; d.addEventListener("toggle", () => { if (d.open !== openT) { openT = d.open; plan.repaint(); } }); } },
  click(e, act, b) {
    const v = b.dataset.v, touch = () => { edited = true; calcNow(); };
    if (act === "xl") return $("#plX").click(); if (act === "res") return $(".rcol").scrollIntoView({ behavior: RM.matches ? "auto" : "smooth" }); if (act === "up") return location.hash = "plan"; if (act === "again") return load(true); if (act === "back2") return load();
    if (act === "seg") { const k = b.parentElement.className.match(/k-(\w+)/)[1]; if (P[k] === v) return; if (k === "paceU") { const mc = memDays(P) || 7; P.pace = r1(v === "day" ? weekly(P) / mc : +P.pace * mc); } P[k] = v; return touch(); }
    if (act === "d") { const k = b.dataset.f; P[k] = P[k].map((x, i) => i === +v ? (x ? 0 : 1) : x); persist(); return touch(); }
    if (act === "pace") { P.pace = Math.max(.25, r1((+P.pace || 0) + +v)); return touch(); }
    if (act === "hdel") { P.hol = P.hol.filter((_, i) => i !== +v); persist(); return touch(); }
    if (act === "hadd") { const a = H.a, z = H.b || a; if (!a) return toast("اختر تاريخ بداية الإجازة"); P.hol = [...P.hol, { a: a < z ? a : z, b: a < z ? z : a, n: H.n.trim() || "إجازة" }].sort((x, y) => x.a < y.a ? -1 : 1); persist(); H = { a: "", b: "", n: "" }; return touch(); }
    if (act === "need") { P.pace = P.paceU === "day" ? r1(res.need / memDays(P)) : res.need; return touch(); }
    if (act === "pdf") return print(); if (act === "save") return save(); if (act === "del") return del();
  },
  change(e) {
    const t = e.target; if (t.id === "plX") { const f = t.files[0]; t.value = ""; if (f) fromExcel(f); return; } if (t.id === "plTo") { toSid = t.value; return plan.repaint(); }
    if (t.dataset.f === "sS") { P.sS = +t.value; P.sA = 1; edited = true; calcNow(); }
  },
  input(e) { const t = e.target, k = t.dataset.f; if (t.dataset.h) { H[t.dataset.h] = t.value; return; } if (!k || k === "sS") return; P[k] = NUM.includes(k) ? (t.value === "" ? "" : +t.value) : t.value; if (k === "bJ" || k === "bL") persist(); edited = true; calc(); },
  repaint() {},
};
async function save() {
  const t = target(); if (!t || !res || !res.r) return; const old = t.plan || null, pl = { ...pick(P), name: P.name || t.name, t: Date.now(), end: res.r.end || "" };
  try { await editStudent(t, { plan: pl }); edited = false; an = null; toast("اعتُمدت خطة " + t.name, old ? [{ label: "تراجع", run: () => editStudent(t, { plan: old }).then(() => { if (id === t.id) load(); }).catch(() => {}) }] : []); if (id === "new") { src = "manual"; location.hash = "plan-" + t.id; } else plan.repaint(); }
  catch (e) { toast(e.net ? "لا يوجد اتصال. حفظ الخطة يحتاج الإنترنت" : "تعذّر حفظ الخطة"); }
}
async function del() {
  const t = T, old = t.plan; try { await editStudent(t, { plan: null }); toast("حُذفت خطة " + t.name, [{ label: "تراجع", run: () => editStudent(t, { plan: old }).then(() => { if (id === t.id) load(); }).catch(() => {}) }], 8000); load(); }
  catch (e) { toast(e.net ? "لا يوجد اتصال" : "تعذّر الحذف"); }
}

/* ——— PDF عبر الطباعة: يحفظ تشكيل الحروف العربية ——— */
const wkR = k => { const z = addD(k, 6), m = d => fmt(d, { month: "long" }), n = d => fmt(d, { day: "numeric" }); return m(k) === m(z) ? n(k) + "–" + n(z) + " " + m(z) : n(k) + " " + m(k) + " – " + n(z) + " " + m(z); };
function print() {
  if (!res || !res.r) return toast("أكمل الخطة أولاً"); const { r, B, wk } = res, q = r.S, cols = P.cls.map((v, i) => v ? i : -1).filter(i => i >= 0), total = q.cum[r.gI] - q.cum[r.p0], late = lateD(), long = { day: "numeric", month: "long", year: "numeric" };
  const h = (T || {}).hid || S.hid, nm = P.name || (T || an || {}).name || "", num = (T || an || {}).num, off = WD.filter((_, i) => !P.mem[i]), ms = r.ev.filter(e => e.k === "juz"), cell = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  $("#planPrint").innerHTML = `<div class="pp-h"><img src="assets/logo-brown.png" alt="" class="pp-logo"><div class="pp-t"><small>خطة الحفظ</small><h1>${esc(nm || "خطة حفظ")}</h1><p>${[num ? "رقم " + esc(num) : "", "حلقة " + esc(S.tName(h)), P.dir === "up" ? "يحفظ من البقرة" : "يحفظ من الناس"].filter(Boolean).join(" · ")}</p></div><div class="pp-d">أُعدّت في ${esc(dL(today(), long))}</div></div>
  <div class="pp-s">${cell("البداية", esc(rt(q, r.p0, r.p0 + 1)) + "<br><span>" + esc(dL(P.start, long)) + "</span>")}${cell("الهدف", pgT(total) + " (≈ " + jzT(total / JPG) + ")<br><span>حتى " + esc(rt(q, r.gI - 1, r.gI)) + "</span>")}${cell("المقدار", pgT(wk) + " أسبوعياً<br><span>≈ " + pgT(wk / memDays(P)) + " يومياً</span>")}
    ${cell("الأيام", "الحفظ: " + (off.length ? "كل الأيام عدا " + off.join(" و") : "كل الأيام") + "<br><span>الحصص: " + WD.filter((_, i) => P.cls[i]).join("، ") + "</span>")}${cell("الإنجاز المتوقع", (r.end ? esc(dL(r.end, long)) : "—") + (P.deadline ? `<br><span class="${late > 0 ? "bad" : ""}">الموعد: ${esc(dL(P.deadline, long))}${late > 0 ? " (متأخر)" : ""}</span>` : ""))}
    ${cell("هوامش المراجعة", P.bJ || P.bL ? [P.bJ ? dyT(+P.bJ) + " بعد كل جزء" : "", P.bL ? dyT(+P.bL) + " بعد كل مستوى" : ""].filter(Boolean).join("<br><span>") + (P.bJ && P.bL ? "</span>" : "") : "بدون")}</div>
  ${P.note ? `<p class="pp-n">بُني المقدار على سجل الطالب: ${esc(P.note)}.</p>` : ""}<p class="pp-n">يحفظ الطالب مقدار كل يوم في البيت، ويُسمّع في كل حصة ما حفظه منذ الحصة السابقة. لا حفظ جديد في أيام هوامش المراجعة والإجازات.</p>
  ${ms.length ? `<div class="pp-m"><b>محطات:</b> ${ms.map(e => `<span>الجزء ${e.n} · ${esc(fmt(e.d, { day: "numeric", month: "short" }))}</span>`).join("")}</div>` : ""}
  <table class="pp-tb"><colgroup><col style="width:3%"><col style="width:11%"><col style="width:15%"><col style="width:5.5%">${cols.map(() => "<col>").join("")}<col style="width:15%"></colgroup><thead><tr><th>#</th><th>الأسبوع</th><th>الحفظ الجديد</th><th>صفحات</th>${cols.map(i => `<th>تسميع ${WD[i]}</th>`).join("")}<th>ملاحظات</th></tr></thead>
  <tbody>${B.rows.map((w, i) => `<tr class="${w.kind}"><td class="c">${i + 1}</td><td>${esc(wkR(w.k))}</td><td><b>${w.f >= 0 ? esc(rt(q, w.f, w.to)) : "—"}</b></td><td class="c">${w.pg ? nf(w.pg) : ""}</td>${cols.map(x => `<td>${esc(sessTxt(q, w.ss[x]))}</td>`).join("")}<td>${esc(w.notes.join(" · "))}</td></tr>`).join("")}</tbody></table><div class="pp-f">حَلَقة — حلقات جامع العجلان لتحفيظ القرآن الكريم وعلومه</div>`;
  const old = document.title; document.title = "خطة-حفظ-" + fnSafe(nm || "طالب"); addEventListener("afterprint", () => { document.title = old; }, { once: true });
  const img = $("#planPrint img"), go = () => setTimeout(() => window.print(), 50); if (img.complete) go(); else img.onload = img.onerror = go;
}

