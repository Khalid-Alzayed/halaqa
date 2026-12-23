// الدخول: معلم جديد برمز المركز، أو معلم مسجّل برمز دخوله، أو تجربة ببيانات مختلقة
import { $, esc, morph, segBtn, toast, MARK } from "./ui.js";
import { api, setToken, putDoc, S } from "./store.js";
import { rosette } from "./rosette.js";

const app = $("#app"), view = $("#view");
/* الوردة التي سيراها المعلم في حلقته، تُضيء بتلة بعد بتلة */
const scene = (html, lit = 0) => `<section class="lg stage"><div class="lg-art" aria-hidden="true">${rosette(Array.from({ length: 12 }, (_, i) => (i + 6) % 12 < lit ? "on" : ""))}</div><div class="lg-mark">${MARK}</div><div class="lg-box">${html}</div><img class="lg-logo" src="assets/logo-white.png" width="892" height="227" alt="حلقات جامع العجلان لتحفيظ القرآن الكريم وعلومه"></section>`;
let timer = 0;
function show(html, start = 0) {
  app.classList.remove("boot"); app.classList.add("auth"); clearInterval(timer); let lit = start;
  view.className = "v-login"; view.innerHTML = ""; const draw = () => morph(view, scene(html(), lit)); draw();
  timer = setInterval(() => { if (document.hidden) return; lit = lit >= 14 ? 0 : lit + 1; view.querySelectorAll(".lg-art .r-p").forEach((p, i) => p.classList.toggle("on", i < lit)); }, 900);
  return draw;
}
const stop = () => { clearInterval(timer); view.onclick = view.onsubmit = view.oninput = null; view.innerHTML = ""; };

/* معاينات Cloudflare لطلبات الدمج تعمل بلا قاعدة بيانات */
const NO_DB = "هذه معاينة بلا قاعدة بيانات، فلا دخول فيها. جرّبها بالبيانات التجريبية";

/* done(backend?) تكمل تشغيل التطبيق */
export function login(done) {
  let mode = "new", err = "", busy = false, tok = ""; const val = { lgName: "", lgCode: "", lgTok: "" }, has = id => `id="${id}" value="${esc(val[id])}"`;
  const form = () => tok ? `<h1>أهلاً بك</h1><p>هذا رمز دخولك. احفظه الآن، فلن يظهر مرة أخرى، وستحتاجه للدخول من جهاز آخر.</p><output class="lg-tok">${esc(tok)}</output><div class="btns"><button type="button" class="btn glass" data-l="copy">نسخ الرمز</button><button type="button" class="btn gold" data-l="go">ابدأ</button></div>`
    : `<h1>سجل الحلقة</h1>${segBtn("mode", [["new", "معلم جديد"], ["old", "عندي رمز دخول"]], mode)}
      <form novalidate>${mode === "new" ? `<label class="fld" data-k="n"><span class="lbl">اسمك كما يظهر للحلقة</span><input ${has("lgName")} autocomplete="name" maxlength="60" placeholder="مثال: أ. خالد"></label><label class="fld" data-k="c"><span class="lbl">رمز المركز، من المشرف</span><input ${has("lgCode")} type="password" autocomplete="off" dir="ltr"></label>`
        : `<label class="fld" data-k="t"><span class="lbl">رمز الدخول الخاص بك</span><input ${has("lgTok")} autocomplete="off" autocapitalize="off" spellcheck="false" dir="ltr"></label>`}
      ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}<button class="btn gold wide"${busy ? " disabled" : ""}>${busy ? "لحظة…" : "دخول"}</button></form>
      <button type="button" class="lg-demo" data-l="demo">جرّب التطبيق ببيانات تجريبية</button>`;
  const draw = show(form, 3), fail = t => { err = t; busy = false; draw(); };
  view.oninput = e => { if (e.target.id in val) val[e.target.id] = e.target.value; };
  view.onclick = async e => {
    const m = e.target.closest("[data-act=mode]"), b = e.target.closest("[data-l]")?.dataset.l;
    if (m) { mode = m.dataset.v; err = ""; draw(); $("input", view)?.focus(); }
    if (b === "copy") navigator.clipboard.writeText(tok).then(() => toast("نُسخ الرمز"), () => toast("انسخه يدوياً"));
    if (b === "go") { stop(); done(); }
    if (b === "demo") { const d = await import("./demo.js"); stop(); done(d.demoBackend()); }
  };
  view.onsubmit = async e => {
    e.preventDefault(); if (busy) return; view.querySelectorAll("input").forEach(i => val[i.id] = i.value); const v = id => val[id].trim(); err = "";
    if (mode === "new") {
      const name = v("lgName"), code = v("lgCode"); if (!name) return fail("اكتب اسمك"); if (!code) return fail("اكتب رمز المركز"); busy = true; draw();
      try { const r = await api("register", "POST", { name, code }); setToken(r.token); tok = r.token; busy = false; draw(); }
      catch (x) { fail(x.net ? "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى" : x.status === 403 ? "رمز المركز غير صحيح" : x.status === 429 ? "محاولات كثيرة. انتظر ربع ساعة ثم حاول مرة أخرى" : x.code === "no_db" ? NO_DB : "تعذّر التسجيل، حاول مرة أخرى"); }
    } else {
      const t = v("lgTok"); if (!t) return fail("ألصق رمز الدخول"); busy = true; draw();
      try { const r = await fetch("api/me", { headers: { authorization: "Bearer " + t } }); if (r.status === 401) return fail("الرمز غير صحيح"); if (!r.ok) return fail((await r.json().catch(() => ({}))).error === "no_db" ? NO_DB : "الخادم لا يستجيب الآن، حاول بعد قليل"); setToken(t); stop(); done(); }
      catch (x) { fail("تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى"); }
    }
  };
}
export function offline() {
  show(() => `<h1>لا يوجد اتصال</h1><p>افتح التطبيق مرة واحدة وأنت متصل. بعدها يعمل بلا اتصال، ويرسل ما سجّلته حين تعود الشبكة.</p><button type="button" class="btn gold wide" data-l="retry">أعد المحاولة</button>`);
  view.onclick = e => { if (e.target.closest("[data-l=retry]")) location.reload(); }; addEventListener("online", () => location.reload(), { once: true });
}
/* حساب قديم بلا اسم حلقة */
export function askName(done) {
  let err = ""; const draw = show(() => `<h1>ما اسمك؟</h1><p>يظهر اسمك على حلقتك للمعلمين والمشرف.</p><form novalidate><label class="fld"><input id="lgName" maxlength="60" placeholder="مثال: أ. خالد" aria-label="اسمك"></label>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}<button class="btn gold wide">متابعة</button></form>`, 6);
  view.onsubmit = async e => { e.preventDefault(); const name = $("#lgName", view).value.trim(); if (!name) { err = "اكتب اسمك"; return draw(); }
    try { await putDoc("teachers/" + S.uid, { name, legacy: false, t: Date.now() }); stop(); done(); } catch (x) { err = x.net ? "تعذّر الاتصال" : "تعذّر الحفظ. اطلب من المشرف رمز دخول جديداً"; draw(); } };
}
