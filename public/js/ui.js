// أدوات الواجهة المشتركة: القوالب، التحديث بلا إعادة بناء، الأيقونات، التنبيهات، الأوراق المنبثقة
export const $ = (s, r = document) => r.querySelector(s);
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* الوضع: يتبع الجهاز ما لم يختر المعلم غيره */
const mq = matchMedia("(prefers-color-scheme: dark)"), root = document.documentElement, syncTheme = () => { root.dataset.eff = root.dataset.theme || (mq.matches ? "dark" : "light"); };
export const themePref = () => root.dataset.theme || "auto";
export function setTheme(t) { if (t === "auto") delete root.dataset.theme; else root.dataset.theme = t; try { t === "auto" ? localStorage.removeItem("theme") : localStorage.setItem("theme", t); } catch (e) { /* يبقى لهذه الجلسة */ } syncTheme(); }
mq.addEventListener("change", syncTheme); syncTheme();
export const RM = matchMedia("(prefers-reduced-motion: reduce)");
export const DESK = matchMedia("(min-width: 1000px)");

/* morph: يطبّق قالب HTML على عنصر موجود ويغيّر ما اختلف فقط، فيبقى المؤشر والتمرير وتعمل انتقالات CSS.
   data-k = مفتاح ثابت للعنصر بين إخوته، data-keep = جزء تديره شيفرة أخرى فلا يُمسّ */
const T = document.createElement("template");
export function morph(el, html) { T.innerHTML = html; sync(el, T.content); }
const key = n => n.nodeType === 1 ? n.getAttribute("data-k") || n.id || null : null;
function sync(a, b) {
  const keyed = new Map(); for (const n of a.childNodes) { const k = key(n); if (k) keyed.set(k, n); }
  let cur = a.firstChild;
  for (const nb of [...b.childNodes]) {
    const k = key(nb); let hit = null;
    if (k) hit = keyed.get(k)?.nodeName === nb.nodeName ? keyed.get(k) : null;
    else if (cur && !key(cur) && cur.nodeType === nb.nodeType && cur.nodeName === nb.nodeName) hit = cur;
    if (!hit) { a.insertBefore(nb, cur); continue; }
    if (hit === cur) cur = cur.nextSibling; else a.insertBefore(hit, cur);
    patch(hit, nb);
  }
  while (cur) { const n = cur.nextSibling; cur.remove(); cur = n; }
}
function patch(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.hasAttribute("data-keep") && b.hasAttribute("data-keep")) return;
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === "open" && a.nodeName === "DETAILS")) a.removeAttribute(name);
  if (a.nodeName === "TEXTAREA") { if (document.activeElement !== a && a.value !== b.textContent) a.value = b.textContent; return; }
  sync(a, b);
  if (a.nodeName === "INPUT" && a.type !== "file" && document.activeElement !== a) { const v = b.getAttribute("value") ?? ""; if (a.value !== v) a.value = v; }
  if (a.nodeName === "SELECT") { const i = [...a.options].findIndex(o => o.hasAttribute("selected")); if (i >= 0 && a.selectedIndex !== i) a.selectedIndex = i; }
}

const I = {
  ring: '<circle cx="12" cy="4.5" r="1.8"/><circle cx="18.5" cy="8.2" r="1.8"/><circle cx="18.5" cy="15.8" r="1.8"/><circle cx="12" cy="19.5" r="1.8"/><circle cx="5.5" cy="15.8" r="1.8"/><circle cx="5.5" cy="8.2" r="1.8"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.6 20c.6-3.5 3.2-5.4 6.4-5.4s5.8 1.9 6.4 5.4M16 4.8a3.4 3.4 0 0 1 0 6.5M18.4 14.9c1.7.7 2.7 2.4 3 5.1"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',
  plan: '<path d="M5 20c0-4 3-4 7-5s7-2 7-6"/><circle cx="5" cy="20" r="1.6"/><circle cx="19" cy="6.5" r="2.5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>', down: '<path d="m6 9 6 6 6-6"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.8V4.8C17 4.5 14 5 12 6.5zM12 6.5V20"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>',
  shuffle: '<path d="M3 7h3.5c4.5 0 6 10 10.5 10H21M3 17h3.5c1.6 0 2.8-1.2 3.8-2.8M13.5 9.5C14.5 8 15.6 7 17 7h4M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3"/>',
  file: '<path d="M6 3.5h8L19 8.5v12H6zM13.5 3.5V9H19M9.5 13l4 5M13.5 13l-4 5"/>', cloud: '<path d="M4 4l16 16M7.5 9A4.5 4.5 0 0 0 7 18h9.5M10 6.3A5.5 5.5 0 0 1 17 10.5a3.8 3.8 0 0 1 3.2 5.7"/>',
  pdf: '<path d="M6 3.5h8L19 8.5v12H6zM13.5 3.5V9H19M9 13h6.5M9 16.5h6.5"/>', move: '<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5"/>', box: '<path d="M4 4.5h16V9H4zM5.5 9v10.5h13V9M10 13h4"/>', key: '<circle cx="8" cy="15.5" r="4"/><path d="m11 12.5 8.5-8.5M16 7.5l2.8 2.8"/>',
  hand: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.8 3.5-5.8 7-5.8M15 17l5 5M20 17l-5 5"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.3 2"/>',
  up: '<path d="m6 15 6-6 6 6"/>', user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c.7-4 3.5-6 7-6s6.3 2 7 6"/>', trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
};
export const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
/* شعار «حَلَقة» بالكوفي المربع */
export const MARK = `<svg class="mk" viewBox="-0.2 -5.6 19.4 11.8" role="img" aria-label="حَلَقة"><path d="M0.5 1.5H2.5V5.5H0.5ZM5.5 2.5H7.5V5.5H5.5ZM10.5 5.5V-2.5M2.5 5.5H18.5V2.5H13.5" fill="none" stroke="currentColor" stroke-linecap="square"/><path d="M0-1h1v1H0zM2-1h1v1H2zM5 0h1v1H5zM7 0h1v1H7zM12.6 2h1v1h-.5z" fill="currentColor"/><path d="M9.6-4.2l2-.8M15.3.3l2-.8" stroke="#C9973F" stroke-width=".8" stroke-linecap="square"/></svg>`;

export const segBtn = (act, opts, val, cls = "") => `<div class="seg ${cls}" style="--n:${opts.length}" role="group">${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${String(val) === String(v)}">${t}</button>`).join("")}</div>`;

/* تنبيه مع زر اختياري (تراجع/مشاركة). الورقة المفتوحة فوق كل الصفحة، فيُعرض داخلها وإلا اختفى خلفها */
let tt = 0;
export function toast(text, actions = [], ms) {
  const e = $("#toast"), host = [...document.querySelectorAll("dialog.sheet.in")].pop() || document.body;
  if (e.parentNode !== host) { e.classList.remove("show"); host.append(e); void e.offsetWidth; }
  e.innerHTML = `<span>${esc(text)}</span>` + actions.map((a, i) => `<button type="button" data-i="${i}">${esc(a.label)}</button>`).join("");
  e.onclick = ev => { ev.stopPropagation(); const b = ev.target.closest("button"); if (!b) return; e.classList.remove("show"); actions[+b.dataset.i].run(); };
  e.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("show"), ms || (actions.length ? 5200 : 2200));
}
export const buzz = p => { try { if (!RM.matches) navigator.vibrate?.(p); } catch (e) { /* غير مدعوم */ } };

/* ورقة منبثقة من الأسفل (أو من المنتصف على الشاشات الواسعة) */
export function sheet({ title, html, cls = "", onClose, onClick, onInput }) {
  const d = document.createElement("dialog"); d.className = "sheet " + cls; d.setAttribute("aria-label", title);
  d.innerHTML = `<div class="sh-in"><header class="sh-h"><h2>${esc(title)}</h2><button type="button" class="ib" data-x aria-label="إغلاق">${ic("x")}</button></header><div class="sh-b"></div></div>`;
  const body = d.querySelector(".sh-b"); body.innerHTML = html;
  document.body.append(d); d.showModal(); requestAnimationFrame(() => d.classList.add("in"));
  let shut = false;
  const close = fast => { if (shut) return; shut = true; const t = $("#toast", d); if (t) document.body.append(t); d.classList.remove("in"); onClose?.(); setTimeout(() => { d.close(); d.remove(); }, fast || RM.matches ? 0 : 240); };
  d.addEventListener("cancel", e => { e.preventDefault(); close(true); });
  d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-x]")) return close(); onClick?.(e, close); });
  if (onInput) d.addEventListener("input", onInput);
  return { el: d, body, close, set: h => morph(body, h) };
}
export const confirmSheet = (title, text, yes) => new Promise(res => {
  let ok = false;
  sheet({ title, cls: "small", html: `<p class="mute">${esc(text)}</p><div class="btns"><button type="button" class="btn danger" data-y>${esc(yes)}</button><button type="button" class="btn ghost" data-x>إلغاء</button></div>`,
    onClose: () => res(ok), onClick: (e, close) => { if (e.target.closest("[data-y]")) { ok = true; close(); } } });
});

/* حفظ ملف على الجهاز */
export function saveFile(name, data, type) {
  const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })), a = document.createElement("a");
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000);
}
export const fnSafe = t => String(t).replace(/[\\/:*?"<>|.]/g, "").trim();
/* الاسم المختصر للمقعد: الاسم الأول (مع «عبد» و«أبو» وما بعدها) */
export function shortNames(list) {
  const f = n => { const w = n.trim().split(/\s+/); return /^(عبد|أبو|ابو|أم)$/.test(w[0]) && w[1] ? [w[0] + " " + w[1], ...w.slice(2)] : w; };
  const P = list.map(s => f(s.name)), c = {}; P.forEach(w => c[w[0]] = (c[w[0]] || 0) + 1);
  return P.map(w => c[w[0]] > 1 && w[1] ? w[0] + " " + w[w.length - 1].replace(/^ال/, "").slice(0, 1) + "." : w[0]);
}

/* زر الرجوع في الجوال يغلق الطبقة العليا (المصحف ثم التسجيل) بدل مغادرة الصفحة */
const layers = [], guard = () => { try { if (!history.state?.guard) history.pushState({ guard: 1 }, ""); } catch (e) { /* إطار مقيّد */ } };
export function openLayer(id, close) { dropLayer(id, true); layers.push({ id, close }); guard(); }
export function dropLayer(id, keep) {
  const i = layers.findIndex(l => l.id === id); if (i < 0) return; layers.splice(i, 1);
  if (!keep) setTimeout(() => { if (!layers.length && history.state?.guard) history.back(); }, 0);
}
addEventListener("popstate", () => { if (history.state?.guard) return; const l = layers.pop(); if (!l) return; l.close(); if (layers.length) guard(); });
