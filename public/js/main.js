// نقطة البداية: التوجيه بين الأقسام، والرسم عند كل تغيّر في البيانات
import { $, ic, morph, toast, MARK, DESK } from "./ui.js";
import { S, onChange, start, setErrorHandler } from "./store.js";
import { circle } from "./circle.js";
import { initSession, session, warmMushaf } from "./session.js";
import { login, offline, askName } from "./login.js";
import { students, student } from "./students.js";
import { reports } from "./reports.js";
import { plan } from "./plan.js";
import { manage } from "./manage.js";

const TABS = [["circle", "ring", "الحلقة"], ["students", "users", "الطلاب"], ["reports", "chart", "التقارير"], ["plan", "plan", "الخطط"], ["manage", "gear", "الإدارة"]];
const VIEWS = { circle, students, student, reports, plan, manage };
const app = $("#app"), view = $("#view"), nav = $("#nav");
let cur = null, arg = null;

/* المسارات: #circle  #students  #student-<id>  #reports  #plan  #plan-<id>  #manage */
function parse() { let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { h = ""; } const i = h.indexOf("-"), n = i < 0 ? h : h.slice(0, i); return VIEWS[n] ? [n, i < 0 ? null : h.slice(i + 1)] : ["circle", null]; }
function route() {
  const [n, a] = parse(), v = VIEWS[n]; if (cur === n && arg === a) return;
  if (cur && VIEWS[cur] !== v) VIEWS[cur].unmount?.(); if (cur && n !== "circle") session.close(true);
  cur = n; arg = a; app.classList.toggle("dark-nav", !!v.dark); app.classList.toggle("side", !!v.side); view.innerHTML = ""; view.className = "v-" + n; v.enter?.(a); paint(); (DESK.matches ? view : window).scrollTo(0, 0);
  document.title = v.title === "الحلقة" ? "حَلَقة" : v.title + " · حَلَقة";
}
function paint() {
  if (!cur) return; const v = VIEWS[cur], tab = cur === "student" ? "students" : cur;
  morph(nav, `<a class="nl" href="#circle" aria-label="حَلَقة">${MARK}</a>` + TABS.map(([id, i, t]) => `<a href="#${id}" data-k="${id}"${tab === id ? ' aria-current="page"' : ""}>${ic(i)}<span>${t}</span></a>`).join(""));
  morph(view, v.html()); v.mounted?.(view); session.render();
}
Object.values(VIEWS).forEach(v => v.repaint = () => { if (cur && VIEWS[cur] === v) paint(); });
for (const t of ["click", "change", "input"]) view.addEventListener(t, e => { const v = VIEWS[cur]; if (!v) return; if (t !== "click") return v[t]?.(e); const b = e.target.closest("[data-act]"); if (b) v.click?.(e, b.dataset.act, b); });

$(".skip").addEventListener("click", e => { e.preventDefault(); view.focus(); });
setErrorHandler(t => toast(t, [], 5000));
async function boot(demo) {
  const r = await start(demo);
  if (r === "login") return login(d => boot(d)); if (r === "offline") return offline(); if (r === "noname") return askName(() => boot());
  app.classList.remove("boot", "auth"); initOnce(); onChange(paint); DESK.addEventListener("change", paint); addEventListener("hashchange", route); route();
  if (!S.demo && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
  setTimeout(warmMushaf, 4000);
}
let once = false; const initOnce = () => { if (!once) { once = true; initSession(); } };
const wantDemo = location.hash === "#demo" || document.documentElement.hasAttribute("data-demo");
if (wantDemo) import("./demo.js").then(m => { try { history.replaceState(null, "", "#circle"); } catch (e) { location.hash = "circle"; } boot(m.demoBackend()); }); else boot();
