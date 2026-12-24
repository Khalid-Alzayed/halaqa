// الإدارة: الطلاب، الحلقات، أوزان المتوسط، المظهر، الحساب، والبيانات
import { $, esc, ic, segBtn, toast, sheet, confirmSheet, saveFile, themePref, setTheme } from "./ui.js";
import { S, LS, api, coll, putDoc, patchDoc, getToken, setToken, addStudents, editStudent, recsOf, refresh, loadTeachers, forget, halaqat, emit } from "./store.js";
import { SN, SA } from "./quran.js";
import { today, stT, nT } from "./dates.js";
import { WT, WT0, WK, sDir, deriveLast, baseDate, isAway } from "./records.js";

let names = "", counts = null, W = null, wErr = "", busy = false, ot = 0, showArch = false;
const net = (e, t) => toast(e && e.net ? "لا يوجد اتصال، حاول بعد قليل" : t);
const NAME = /[\u064B-\u065F\u0670\u0640]/g, norm = t => t.replace(NAME, "").replace(/[أإآ]/g, "ا").trim(), SUR = new Map(SN.map((n, i) => [norm(n), i + 1]));
/* سطر لكل طالب. يمكن أن يتبع الاسم موضعه: «خالد الشهري - الملك 12» */
function parse(t) {
  return t.split("\n").map(l => l.replace(/^\s*\d+\s*[.\-)–]\s*/, "").replace(/\s+/g, " ").trim()).filter(Boolean).map(l => {
    const m = l.match(/^(.+?)\s*[-–—،,:]\s*(.+?)\s+(\d+)$/), s = m && SUR.get(norm(m[2]).replace(/^سوره? /, "")); return s && +m[3] >= 1 && +m[3] <= SA[s - 1] ? { name: m[1], at: [s, +m[3]] } : { name: l };
  });
}
const card = (k, t, sub, body, c = "") => `<section class="cardx ${c}" data-k="${k}"><header><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ""}</header>${body}</section>`;
const atT = s => s.last && s.last.surah ? "وصل إلى " + SN[s.last.surah - 1] + " " + (s.last.to || "") : "لم يُحدد موضعه";

function studentsCard() {
  const L = S.students; if (!L.length && !S.archived.length) return "";
  return card("st", "طلاب الحلقة", L.length ? stT(L.length) + "، بترتيب جلوسهم في الحلقة. اضغط الاسم للتعديل." : "", `${L.length ? `<ul class="ml-s">${L.map((s, i) => `<li data-k="m${esc(s.id)}"><button type="button" class="who" data-act="st" data-id="${esc(s.id)}"><b>${esc(s.name)}</b><small>${s.num ? "رقم " + esc(s.num) + " · " : ""}${esc(atT(s))}</small></button><button type="button" class="ib" data-act="mv" data-id="${esc(s.id)}" data-v="-1" aria-label="ارفع ${esc(s.name)}"${i ? "" : " disabled"}>${ic("up")}</button><button type="button" class="ib" data-act="mv" data-id="${esc(s.id)}" data-v="1" aria-label="أنزل ${esc(s.name)}"${i < L.length - 1 ? "" : " disabled"}>${ic("down")}</button></li>`).join("")}</ul>${L.length > 2 ? '<button type="button" class="btn ghost sm" data-act="abc">رتّبهم أبجدياً</button>' : ""}` : '<p class="mute">لا يوجد طلاب في الحلقة الآن.</p>'}
    ${S.archived.length ? `<details class="tbl" data-k="arc"${showArch ? " open" : ""}><summary>المؤرشفون (${S.archived.length})، وسجلاتهم محفوظة</summary><ul class="ml-s">${S.archived.map(s => `<li data-k="a${esc(s.id)}"><a class="who" href="#student-${esc(s.id)}" style="text-decoration:none;color:inherit"><b>${esc(s.name)}</b><small>${s.num ? "رقم " + esc(s.num) : ""}</small></a><button type="button" class="btn ghost sm" data-act="unarc" data-id="${esc(s.id)}">استرجاع</button></li>`).join("")}</ul></details>` : ""}`);
}
function addCard() {
  const P = parse(names), at = P.filter(p => p.at);
  return card("add", "إضافة طلاب", "اسم في كل سطر. ولمن له محفوظ سابق اكتب موضعه بعد الاسم.", `<div class="addb"><textarea id="mAdd" rows="5" placeholder="خالد الشهري - الملك 12&#10;أنس الغامدي&#10;تركي السبيعي" aria-label="أسماء الطلاب، اسم في كل سطر">${esc(names)}</textarea></div>
    ${at.length ? `<p class="pv">${at.map(p => `<b>${esc(p.name)}</b> وصل إلى ${SN[p.at[0] - 1]} ${p.at[1]}`).join("، ")}.</p>` : ""}<button type="button" class="btn" data-act="add"${P.length && !busy ? "" : " disabled"}>${busy ? "جاري الإضافة…" : P.length ? "أضف " + nT(P.length, ["طالباً واحداً", "طالبين", "طلاب", "طالباً"]) : "أضف"}</button>`);
}
function halaqatCard() {
  const ids = S.owner ? halaqat() : [S.uid], del = S.owner ? Object.keys(S.teachers).filter(id => S.teachers[id].deleted) : [];
  return card("hq", S.owner ? "الحلقات" : "حلقتي", S.owner ? "المعلم الجديد يسجّل نفسه برمز المركز، فتظهر حلقته هنا." : "", `<ul class="hqs">${ids.map(id => { const n = counts ? counts[id] || 0 : null; return `<li data-k="h${esc(id)}"><div class="top"><b>حلقة ${esc(S.tName(id))}</b>${id === S.uid ? '<span class="tag">حلقتي</span>' : ""}${S.owner && n !== null ? `<small>${stT(n)}</small>` : ""}</div><div class="acts"><button type="button" class="btn ghost sm" data-act="ren" data-id="${esc(id)}">تعديل الاسم</button>${S.owner && id !== S.uid ? `<button type="button" class="btn ghost sm" data-act="tok" data-id="${esc(id)}">رمز دخول جديد</button>` : ""}${S.owner && n && ids.length > 1 ? `<button type="button" class="btn ghost sm" data-act="mvall" data-id="${esc(id)}">نقل الطلاب</button>` : ""}${S.owner && id !== S.uid ? `<button type="button" class="btn ghost sm danger" data-act="hdel" data-id="${esc(id)}">حذف</button>` : ""}</div></li>`; }).join("")}</ul>
    ${del.length ? `<div><div class="lbl">حلقات محذوفة</div><ul class="hqs">${del.map(id => `<li><div class="top"><b>حلقة ${esc(S.tName(id))}</b></div><div class="acts"><button type="button" class="btn ghost sm" data-act="hres" data-id="${esc(id)}">استرجاع</button></div></li>`).join("")}</ul></div>` : ""}`);
}
function weightsCard() {
  if (!S.owner) return ""; const w = W || WT, tot = Object.keys(WT0).reduce((t, k) => t + (+w[k] || 0), 0);
  return card("wt", "أوزان المتوسط العام", "يُحسب متوسط كل عامل وحده ثم يُجمع بهذه النسب. والعامل الذي لا تقييم فيه تُوزّع نسبته على الباقي.", `<div class="wbar" aria-hidden="true">${Object.keys(WT0).map(k => `<i style="flex:${+w[k] || 0} 1 0"></i>`).join("")}</div>
    ${Object.keys(WT0).map(k => `<label class="wtr"><span>${WK[k]}</span><input data-w="${k}" type="number" inputmode="numeric" min="0" max="100" value="${w[k]}"><span>%</span></label>`).join("")}<p class="hint">المجموع ${tot}%${tot === 100 ? "" : "، ويجب أن يكون 100%"}</p>${wErr ? `<p class="err" role="alert">${wErr}</p>` : ""}
    <div class="btns"><button type="button" class="btn" data-act="wsave"${W && tot === 100 ? "" : " disabled"}>احفظ الأوزان</button><button type="button" class="btn ghost" data-act="wdef">الافتراضي</button></div>`);
}
/* التثبيت: زر حيث يسمح المتصفح، وإلا فالطريقة في سطر */
let ask = null; addEventListener("beforeinstallprompt", e => { e.preventDefault(); ask = e; manage.repaint(); });
const installCard = () => S.demo || matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "" : card("ins", "على شاشة جهازك", "يفتح بملء الشاشة كأي تطبيق، ويعمل بلا اتصال.", ask ? '<button type="button" class="btn ghost" data-act="install">ثبّت التطبيق</button>' : `<p>${/iPhone|iPad/.test(navigator.userAgent) ? "في Safari اضغط زر المشاركة" : "افتح قائمة المتصفح"}، ثم اختر «إضافة إلى الشاشة الرئيسية».</p>`);
const restCards = () => installCard() + card("app", "المظهر", "", segBtn("theme", [["light", "فاتح"], ["dark", "داكن"], ["auto", "تلقائي"]], themePref()))
  + card("acc", "حسابي", S.demo ? "أنت في وضع التجربة: الأسماء والسجلات مختلقة، ولا يُحفظ شيء منها." : "رمز الدخول يفتح حلقتك من أي جهاز، فلا تعطه لغيرك.", S.demo ? `<button type="button" class="btn ghost" data-act="exitDemo">الخروج من التجربة</button>` : `<div class="btns"><button type="button" class="btn ghost" data-act="copy">${ic("key")}انسخ الرمز</button><button type="button" class="btn ghost danger" data-act="out">تسجيل الخروج</button></div>`)
  + card("dat", "نسخة من البيانات", "ملف فيه طلاب الحلقة المعروضة وسجلاتهم، تستطيع استيراده لاحقاً.", `<div class="btns"><button type="button" class="btn ghost" data-act="exp">تصدير</button><button type="button" class="btn ghost" data-act="imp">استيراد</button><input type="file" id="mFile" accept=".json,application/json" hidden></div>`)
  + card("abt", "عن التطبيق", "", `<p>نص المصحف وخطه من إصدار مجمع الملك فهد لطباعة المصحف الشريف، برواية حفص عن عاصم. النص مأخوذ من مجموعة <a href="https://quran.ws" target="_blank" rel="noopener">quran-text</a> برخصة <a href="https://creativecommons.org/licenses/by/4.0/deed.ar" target="_blank" rel="noopener">CC BY 4.0</a>، وجُمع في ملف واحد دون تغيير في كلماته.</p><p>خطوط الواجهة: ريم كوفي و IBM Plex Sans Arabic، برخصة OFL.</p>`, "about");

export const manage = {
  title: "الإدارة",
  enter() { W = null; wErr = ""; loadCounts(); },
  html: () => `<div class="wrap"><header class="vh"><h1>الإدارة</h1><p>حلقة ${esc(S.tName(S.hid))}</p></header><div class="cards mng rep"><div class="col pcol">${S.canW ? addFirst() : card("ro", "طلاب الحلقة", "", '<p class="mute">هذه ليست حلقتك، فلا يمكن تعديل طلابها.</p>')}</div><div class="col pcol">${halaqatCard()}${weightsCard()}${restCards()}</div></div></div>`,
  mounted(el) { const d = $("details", el); if (d && !d.dataset.on) { d.dataset.on = 1; d.addEventListener("toggle", () => showArch = d.open); } },
  async click(e, act, b) {
    const id = b.dataset.id, s = id && S.stu(id);
    if (act === "st") return editSheet(s);
    if (act === "mv") return reorder(S.students.findIndex(x => x.id === id), +b.dataset.v);
    if (act === "abc") { const old = S.students.map(x => x.id); setOrder([...S.students].sort((x, y) => x.name.localeCompare(y.name, "ar"))); return toast("رُتّبوا أبجدياً", [{ label: "تراجع", run: () => setOrder(old.map(i => S.stu(i)).filter(Boolean)) }]); }
    if (act === "add") return add(); if (act === "unarc") return editStudent(s, { archived: false }).then(() => toast("عاد " + s.name + " إلى الحلقة"), x => net(x, "تعذّر الاسترجاع"));
    if (act === "ren") return renameSheet(id); if (act === "tok") return tokenSheet(id); if (act === "mvall") return moveAllSheet(id); if (act === "hdel") return deleteSheet(id);
    if (act === "hres") return admin("restore", { tid: id }, "استُرجعت الحلقة. أعطِ المعلم رمز دخول جديداً");
    if (act === "wdef") { W = { ...WT0 }; wErr = ""; return manage.repaint(); }
    if (act === "wsave") { try { await putDoc("meta/weights", { ...W }); Object.assign(WT, W); W = null; forget(); toast("حُفظت الأوزان"); } catch (x) { wErr = "تعذّر الحفظ"; } return emit(); }
    if (act === "install" && ask) { const a = ask; ask = null; a.prompt(); return a.userChoice.finally(() => manage.repaint()); }
    if (act === "theme") { setTheme(b.dataset.v); return manage.repaint(); }
    if (act === "copy") return navigator.clipboard.writeText(getToken()).then(() => toast("نُسخ رمز الدخول"), () => sheet({ title: "رمز دخولك", cls: "small", html: `<output class="tok">${esc(getToken())}</output>` }));
    if (act === "exitDemo") { history.replaceState(null, "", location.pathname + location.search); return location.reload(); }
    if (act === "out") return logout(); if (act === "exp") return exportData(); if (act === "imp") return $("#mFile").click();
  },
  input(e) {
    if (e.target.id === "mAdd") { names = e.target.value; return manage.repaint(); }
    const k = e.target.dataset.w; if (k) { const v = parseInt(e.target.value, 10); W = { ...(W || WT), [k]: isNaN(v) ? 0 : Math.max(0, Math.min(100, v)) }; wErr = ""; manage.repaint(); }
  },
  change(e) { if (e.target.id === "mFile") { const f = e.target.files[0]; e.target.value = ""; if (f) importData(f); } },
  repaint() {},
};
/* حلقة فارغة: الإضافة أولاً */
const addFirst = () => S.students.length ? studentsCard() + addCard() : addCard() + studentsCard();
async function loadCounts() { if (!S.owner) return; try { await loadTeachers(); const c = {}; (await coll("students")).forEach(s => { if (!s.archived) c[s.hid] = (c[s.hid] || 0) + 1; }); counts = c; } catch (e) { /* بلا أعداد */ } manage.repaint(); }

async function add() {
  const P = parse(names); if (!P.length || busy) return; busy = true; manage.repaint(); let n = 0;
  try { n = await addStudents(P.map(p => p.at ? { name: p.name.slice(0, 80), base: { surah: p.at[0], to: p.at[1], date: baseDate() }, last: { surah: p.at[0], to: p.at[1], size: 5 } } : { name: p.name.slice(0, 80) }), i => n = i); names = ""; toast("أُضيف " + nT(n, ["طالب واحد", "طالبان", "طلاب", "طالباً"]), [{ label: "افتح الحلقة", run: () => location.hash = "circle" }]); }
  catch (e) { names = P.slice(n).map(p => p.name + (p.at ? " - " + SN[p.at[0] - 1] + " " + p.at[1] : "")).join("\n"); const t = $("#mAdd"); if (t) t.value = names; net(e, n ? `أُضيف ${n} وتعذّرت إضافة الباقي` : "تعذّرت الإضافة"); }
  busy = false; loadCounts();
}
function setOrder(L) { L.forEach((s, i) => s.order = i + 1); S.students = L; emit(); clearTimeout(ot); ot = setTimeout(() => api("order", "POST", { ids: S.students.map(s => s.id) }).catch(e => { net(e, "تعذّر حفظ الترتيب"); refresh(); }), 500); }
function reorder(i, n) { const L = [...S.students], j = i + n; if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; setOrder(L); }

/* ——— ورقة تعديل الطالب ——— */
function editSheet(s) {
  if (!s) return; const v = { name: s.name, dir: sDir(s), sur: (s.last || {}).surah || (sDir(s) === "up" ? 1 : 114), to: (s.last || {}).to || 0 }, was = v.sur + ":" + v.to, others = halaqat().filter(h => h !== s.hid); let err = "", to = "";
  const html = () => `<label class="fld"><span class="lbl">الاسم</span><input id="eN" value="${esc(v.name)}" maxlength="80"></label>
    <div class="fld"><span class="lbl">ترتيب الحفظ</span>${segBtn("dir", [["down", "من الناس"], ["up", "من البقرة"]], v.dir)}</div>
    <div class="fld"><span class="lbl">آخر ما حفظه</span><div class="rw p"><select id="eS" aria-label="السورة">${SN.map((n, i) => `<option value="${i + 1}"${i + 1 === v.sur ? " selected" : ""}>${i + 1}. ${n}</option>`).join("")}</select><label><input id="eA" type="number" inputmode="numeric" min="0" max="${SA[v.sur - 1]}" value="${v.to || ""}" placeholder="الآية" aria-label="الآية"><small>من ${SA[v.sur - 1]}</small></label></div><small class="hint">يتقدم وحده مع كل تسميع. عدّله إن كان للطالب محفوظ سابق أو كان الموضع خطأً.</small></div>
    ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}<button type="button" class="btn" data-e="save">احفظ</button>
    ${others.length ? `<div class="fld"><span class="lbl">النقل إلى حلقة أخرى</span><div class="hadd"><select id="eM" aria-label="الحلقة"><option value="">اختر الحلقة…</option>${others.map(h => `<option value="${esc(h)}"${h === to ? " selected" : ""}>حلقة ${esc(S.tName(h))}</option>`).join("")}</select><button type="button" class="btn ghost" data-e="move"${to ? "" : " disabled"}>انقل</button></div><small class="hint">ينتقل معه سجله كاملاً.</small></div>` : ""}
    <div class="btns"><a class="btn ghost" href="#student-${esc(s.id)}" data-x>صفحة الطالب</a><button type="button" class="btn ghost danger" data-e="arc">${ic("box")}أرشفة</button></div>`;
  const sh = sheet({ title: s.name, cls: "nmh", html: html(), onInput: e => { const t = e.target; if (t.id === "eN") v.name = t.value; if (t.id === "eA") v.to = parseInt(t.value, 10) || 0; if (t.id === "eS") { v.sur = +t.value; v.to = SA[v.sur - 1]; sh.set(html()); } if (t.id === "eM") { to = t.value; sh.set(html()); } },
    onClick: async (e, close) => {
      const d = e.target.closest("[data-act=dir]"), a = e.target.closest("[data-e]")?.dataset.e; if (d) { v.dir = d.dataset.v; return sh.set(html()); } if (!a) return; err = "";
      if (a === "arc") { close(); return editStudent(s, { archived: true }).then(() => toast("أُرشف " + s.name + "، وسجله محفوظ", [{ label: "تراجع", run: () => editStudent(s, { archived: false }).catch(() => {}) }]), x => net(x, "تعذّرت الأرشفة")); }
      if (a === "move") { const n = s.name; try { await api("move", "POST", { sid: s.id, to }); close(); toast("انتقل " + n + " إلى حلقة " + S.tName(to)); forget(); refresh(true); loadCounts(); } catch (x) { net(x, "تعذّر النقل"); } return; }
      const name = v.name.trim(); if (!name) { err = "اكتب اسم الطالب"; return sh.set(html()); }
      const patch = { name, dir: v.dir };
      if (v.sur + ":" + v.to !== was) {
        if (!(v.to >= 1 && v.to <= SA[v.sur - 1])) { err = `الآية يجب أن تكون بين 1 و ${SA[v.sur - 1]}`; return sh.set(html()); }
        try { const rs = await recsOf(s.id, true); if (rs.some(r => r.surah && !isAway(r) && r.date >= today())) { err = "للطالب تسميع مسجّل اليوم. عدّل التسجيل نفسه من الحلقة."; return sh.set(html()); } patch.base = { surah: v.sur, to: v.to, date: baseDate(rs) }; patch.last = deriveLast(s.last, rs, patch.base, null); } catch (x) { return net(x, "تعذّر قراءة سجل الطالب"); }
      }
      try { await editStudent(s, patch); close(); toast("حُفظت بيانات " + name); } catch (x) { err = x.net ? "لا يوجد اتصال" : "تعذّر الحفظ"; sh.set(html()); }
    } });
}

/* ——— الحلقات (المشرف) ——— */
const admin = async (path, body, ok) => { try { const r = await api("halaqa/" + path, "POST", body); if (ok) toast(typeof ok === "function" ? ok(r) : ok); forget(); await loadCounts(); refresh(true); return r; } catch (e) { net(e, "تعذّر تنفيذ العملية"); return null; } };
function renameSheet(id) {
  const go = async (sh, close) => { const name = $("#hN", sh.el).value.trim(); if (!name) return; if (S.owner) { if (!await admin("rename", { tid: id, name }, "عُدّل الاسم")) return; } else try { await patchDoc("teachers/" + S.uid, { name }); await loadTeachers(); toast("عُدّل الاسم"); emit(); } catch (e) { return net(e, "تعذّر تعديل الاسم"); } close(); };
  const sh = sheet({ title: "اسم الحلقة", cls: "small", html: `<input id="hN" value="${esc(S.tName(id))}" maxlength="60" aria-label="اسم المعلم"><button type="button" class="btn" data-y>احفظ</button>`, onClick: (e, close) => { if (e.target.closest("[data-y]")) go(sh, close); } });
}
async function tokenSheet(id) {
  if (!await confirmSheet("رمز دخول جديد؟", `يتوقف الرمز الحالي لحلقة ${S.tName(id)} فوراً، ويخرج المعلم من كل أجهزته حتى يدخل بالرمز الجديد.`, "أنشئ رمزاً جديداً")) return;
  const r = await admin("token", { tid: id }); if (!r) return;
  sheet({ title: "رمز حلقة " + S.tName(id), cls: "small", html: `<output class="tok">${esc(r.token)}</output><p class="mute">أعطه للمعلم ليدخل من «عندي رمز دخول». لن يظهر مرة أخرى.</p><button type="button" class="btn" data-c>انسخ الرمز</button>`, onClick: e => { if (e.target.closest("[data-c]")) navigator.clipboard.writeText(r.token).then(() => toast("نُسخ الرمز"), () => toast("انسخه يدوياً")); } });
}
const optH = id => halaqat().filter(h => h !== id).map(h => `<option value="${esc(h)}">حلقة ${esc(S.tName(h))}</option>`).join("");
function moveAllSheet(id) {
  const sh = sheet({ title: "نقل طلاب حلقة " + S.tName(id), cls: "small", html: `<label class="fld"><span class="lbl">إلى</span><select id="hT">${optH(id)}</select></label><p class="mute">ينتقل ${stT(counts[id] || 0)} مع سجلاتهم كاملة.</p><button type="button" class="btn" data-y>انقلهم</button>`,
    onClick: async (e, close) => { if (e.target.closest("[data-y]") && await admin("moveall", { tid: id, to: $("#hT", sh.el).value }, r => "انتقل " + stT(r.moved))) close(); } });
}
function deleteSheet(id) {
  const n = (counts || {})[id] || 0, sh = sheet({ title: "حذف حلقة " + S.tName(id), cls: "small", html: `${n ? `<label class="fld"><span class="lbl">طلابها (${n})</span><select id="hD"><option value="">أرشفهم، وتبقى سجلاتهم</option>${halaqat().filter(h => h !== id).map(h => `<option value="${esc(h)}">انقلهم إلى حلقة ${esc(S.tName(h))}</option>`).join("")}</select></label>` : ""}<p class="mute">يخرج المعلم من كل أجهزته. تبقى السجلات القديمة واسم الحلقة في تاريخ الطلاب، وتستطيع استرجاعها لاحقاً.</p><button type="button" class="btn danger" data-y>احذف الحلقة</button>`,
    onClick: async (e, close) => { if (!e.target.closest("[data-y]")) return; const to = $("#hD", sh.el)?.value; if (await admin("delete", to ? { tid: id, moveTo: to } : { tid: id, archive: true }, "حُذفت الحلقة")) close(); } });
}

/* ——— الحساب والبيانات ——— */
async function logout() {
  if (!await confirmSheet("تسجيل الخروج؟", (S.box.length ? `على هذا الجهاز ${nT(S.box.length, ["تسجيل واحد", "تسجيلان", "تسجيلات", "تسجيلاً"])} لم تُرسل بعد، وستُرسل عندما تدخل من هذا الجهاز مرة أخرى. ` : "") + "تأكد أن رمز دخولك محفوظ عندك.", "اخرج")) return;
  try { Object.keys(localStorage).filter(k => k.startsWith("halaqa-cache-") || k === "halaqa-me").forEach(k => localStorage.removeItem(k)); } catch (e) { /* لا بأس */ }
  LS.set("halaqa", null); setToken(null); location.reload();
}
async function exportData() {
  try { const [a, b] = await Promise.all([coll("students", { eq: "hid:" + S.hid }), coll("recs", { eq: "hid:" + S.hid })]), data = {}; a.forEach(({ id, ...d }) => data["students/" + id] = d); b.forEach(({ id, ...d }) => data["recs/" + id] = d); saveFile("بيانات-الحلقة-" + today() + ".json", JSON.stringify({ app: "halaqa", v: 2, data }), "application/json"); toast("جُهّز الملف"); }
  catch (e) { net(e, "تعذّر التصدير"); }
}
async function importData(f) {
  let t; try { t = await f.text(); const j = JSON.parse(t); if (!j || typeof j.data !== "object") throw 0; } catch (e) { return toast("هذا الملف ليس نسخة من بيانات حَلَقة"); }
  const n = Object.keys(JSON.parse(t).data).length; if (!await confirmSheet("استيراد البيانات؟", `في الملف ${nT(n, ["سجل واحد", "سجلان", "سجلات", "سجلاً"])}. تُضاف إلى بياناتك، وما يحمل المعرّف نفسه يُستبدل بما في الملف.`, "استورد")) return;
  try { const r = await api("import", "POST", t); forget(); toast("استُورد " + nT(r.imported, ["سجل واحد", "سجلان", "سجلات", "سجلاً"])); refresh(true); loadCounts(); } catch (e) { net(e, S.demo ? "الاستيراد غير متاح في التجربة" : "تعذّر الاستيراد"); }
}
