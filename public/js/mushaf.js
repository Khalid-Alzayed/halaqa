// المصحف: صفحات مصحف المدينة بأسطرها. ضغطة على الكلمة تعلّم تنبيهاً ثم فتحاً ثم تمسح، وضغطة على رقم الآية تحدد موضع التوقف
import { $, esc, ic, DESK, buzz, toast, openLayer, dropLayer } from "./ui.js";
import { SN, SA, gid, sa, seqOf, juzOfPage, SO } from "./quran.js";
import { mkN, suggestGrade, redoT, FATH, TANBIH } from "./records.js";

/* النص: كل صفحة أسطر، وكل كلمة { t, g: معرّف الآية, i: رقمها في الآية (من 1), end } */
let raw = null, first = null, loading = null; const PG = new Map();
export function loadMushaf() {
  return loading ||= Promise.all([
    fetch("data/mushaf.txt").then(r => { if (!r.ok) throw 0; return r.text(); }), document.fonts.load('24px "KFGQPC Hafs"', "بِسۡمِ")]).then(([t]) => {
    raw = t.split("\n\n"); if (raw.length !== 604) throw new Error("mushaf"); first = [1]; raw.forEach((p, i) => first[i + 1] = first[i] + p.split("۝").length - 1); if (first[604] !== 6237) throw new Error("mushaf");
  }).catch(e => { loading = null; throw e; });
}
const pageFor = g => { let lo = 0, hi = 603; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (first[m] <= g) lo = m; else hi = m - 1; } return lo + 1; };
function page(p) {
  if (PG.has(p)) return PG.get(p); let g = first[p - 1], i = 0;
  const L = raw[p - 1].split("\n").map(l => l.split(" ").map(w => { const end = w.endsWith("۝"), o = { t: end ? w.slice(0, -1) : w, g, i: ++i, end }; if (end) { g++; i = 0; } return o; }));
  PG.set(p, L); return L;
}
/* نص كلمة بعينها، لمواضع التعثر */
export function wordAt(s, a, w) { const g = gid(s, a), L = page(pageFor(g)).flat(); return (L.find(x => x.g === g && x.i === w) || {}).t || ""; }
/* صفحة من المصحف مرسومة على لوحة عرضها w من أعلى y، وكلماتها المعلّمة ملوّنة. تعيد موضع نهايتها */
const LH = 1.72;
export function drawPage(x, p, { X, y, w, mk, R }) {
  const rows = [], K = new Map(mk.map(m => [m[0] + ":" + m[1] + ":" + m[2], m[3]])), font = fs => `${fs}px "KFGQPC Hafs"`;
  page(p).forEach(l => {
    const [s, a] = sa(l[0].g); if (a === 1 && l[0].i === 1) { rows.push({ h: "سورة " + SN[s - 1] }); if (s !== 1 && s !== 9) rows.push({ b: "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ" }); }
    rows.push({ l: l.flatMap(o => { const [s, a] = sa(o.g), on = inR(R, o.g); return [{ t: o.t, on, k: K.get(s + ":" + a + ":" + o.i) }, ...(o.end ? [{ t: aNum(a), on, ay: 1 }] : [])]; }) });
  });
  x.save(); x.direction = "rtl"; x.textBaseline = "alphabetic"; x.font = font(50);
  const wide = r => r.l.reduce((t, o) => t + (o.w = x.measureText(o.t).width), 0) + (r.l.length - 1) * 11, big = Math.max(...rows.filter(r => r.l).map(r => r.n = wide(r)));
  const fs = Math.min(p < 3 ? w / 13 : w / 14, 50 * w / big), k = fs / 50, full = Math.min(w, big * k), rh = fs * LH, mid = X + w / 2;
  rows.forEach((r, i) => {
    const top = y + i * rh, by = top + rh * .66;
    if (r.h) { x.fillStyle = "#F3E6CB"; x.fillRect(mid - full / 2, top + rh * .1, full, rh * .8); x.fillStyle = "#5A2E1B"; x.textAlign = "center"; x.font = `600 ${fs * .8}px 'Reem Kufi'`; x.fillText(r.h, mid, by); return; }
    x.font = font(fs); if (r.b) { x.textAlign = "center"; x.fillStyle = "#23150C"; x.fillText(r.b, mid, by); return; }
    const own = r.n * k, wide = own > full * .74 && p > 2 ? full : own, gap = r.l.length > 1 ? (wide - r.l.reduce((t, o) => t + o.w * k, 0)) / (r.l.length - 1) : 0; let at = mid + wide / 2; x.textAlign = "right";
    r.l.forEach(o => {
      const ow = o.w * k; if (o.k) { x.fillStyle = o.k === FATH ? "#F2B8AE" : "#F6D98B"; x.beginPath(); x.roundRect(at - ow - 5, top + rh * .06, ow + 10, rh * .88, 12); x.fill(); if (o.k === FATH) { x.fillStyle = "#A3281C"; x.fillRect(at - ow - 1, top + rh * .94 - 5, ow + 2, 5); } }
      x.fillStyle = o.on ? (o.ay ? "#924D2C" : "#23150C") : o.ay ? "#D8BCA9" : "#B1A99E"; x.fillText(o.t, at, by); at -= ow + gap;
    });
  });
  x.restore(); return y + rows.length * rh;
}
const aNum = n => "۝" + String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);

let M = null;
/* o: { kind: "new" | "rev" | "view" (للعرض بلا تعليم), range(): [[g1,g2],…], mk, prev: Set("s:a:w"), pages(): عدد الصفحات, onMark(), onEnd(g), onClose(), title() } */
export async function openMushaf(o) {
  const el = $("#mushaf"), me = M = { ...o, el, cur: 0 }; el.hidden = false; if (!DESK.matches) openLayer("mushaf", () => closeMushaf()); document.documentElement.classList.add("in-mushaf");
  el.innerHTML = `<header class="m-h"><button type="button" class="ib" data-m="close" aria-label="إغلاق المصحف">${ic("x")}</button><div class="m-t"><b></b><small></small></div><button type="button" class="ib" data-m="prev" aria-label="الصفحة السابقة">${ic("right")}</button><button type="button" class="ib" data-m="next" aria-label="الصفحة التالية">${ic("left")}</button></header><div class="m-s" tabindex="0" role="region" aria-label="صفحات المصحف"><div class="m-wait"><div class="spin"></div></div></div><footer class="m-f"></footer>`;
  requestAnimationFrame(() => el.classList.add("in"));
  navigator.wakeLock?.request("screen").then(l => { if (M === me) me.lock = l; else l.release(); }).catch(() => {});
  try { await loadMushaf(); } catch (e) { if (M === me) $(".m-s", el).innerHTML = `<div class="empty"><b>تعذّر تحميل المصحف</b>تأكد من الاتصال ثم أعد فتحه. بعد أول تحميل يعمل بلا اتصال.</div>`; return; }
  if (M !== me) return;
  const sc = $(".m-s", el); sc.innerHTML = Array.from({ length: 604 }, (_, i) => `<div class="mp" data-p="${i + 1}"></div>`).join("");
  M.io = new IntersectionObserver(es => es.forEach(x => { const p = +x.target.dataset.p; if (x.isIntersecting) fill(x.target, p); else if (x.target.firstChild && Math.abs(p - M.cur) > 3) x.target.textContent = ""; }), { root: sc, rootMargin: "0px 105%" });
  sc.childNodes.forEach(n => M.io.observe(n));
  const r = o.range(); const g0 = o.at || (r[0] ? r[0][0] : 1); show(pageFor(g0)); foot();
  let t = 0; sc.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(head, 60); }, { passive: true });
  sc.addEventListener("click", word); M.rs = new ResizeObserver(() => { if (!M) return; sc.querySelectorAll(".mp").forEach(n => n.firstChild && (fit(n), seek(n))); show(M.cur); }); M.rs.observe(sc);
}
export const mushafOpen = () => !!M;
export function closeMushaf(silent) {
  if (!M) return; const m = M; M = null; dropLayer("mushaf"); m.io?.disconnect(); m.rs?.disconnect(); m.lock?.release?.().catch(() => {}); m.el.classList.remove("in"); document.documentElement.classList.remove("in-mushaf");
  setTimeout(() => { if (!M) { m.el.hidden = true; m.el.innerHTML = ""; } }, DESK.matches ? 0 : 260); if (!silent) m.onClose?.();
}
function show(p, smooth) { M.cur = p; const n = $(`.mp[data-p="${p}"]`, M.el); if (!n) return; fill(n, p); n.scrollIntoView({ inline: "start", block: "nearest", behavior: smooth ? "smooth" : "instant" }); head(p); }
function head(p) {
  if (!M) return; const sc = $(".m-s", M.el); if (typeof p !== "number") { p = 0; const x = sc.getBoundingClientRect(), mid = x.left + x.width / 2, near = document.elementFromPoint(mid, x.top + x.height / 2)?.closest(".mp"); p = near ? +near.dataset.p : M.cur; M.cur = p; }
  const [s] = sa(first[p - 1]), [s2] = sa(first[p] - 1); $(".m-t b", M.el).textContent = "سورة " + SN[s - 1] + (s2 !== s ? " – " + SN[s2 - 1] : ""); $(".m-t small", M.el).textContent = `صفحة ${p} · الجزء ${juzOfPage(p)}`;
}
const inR = (R, g) => R.some(([a, b]) => g >= a && g <= b);
function fill(n, p) {
  if (n.firstChild) return; const L = page(p), R = M.range(), marks = new Map(M.mk.map(m => [m[0] + ":" + m[1] + ":" + m[2], m[3]]));
  let h = "";
  L.forEach(l => {
    const w0 = l[0], [s, a] = sa(w0.g);
    if (a === 1 && w0.i === 1) h += `<div class="ms"><span>سورة ${esc(SN[s - 1])}</span></div>` + (s !== 1 && s !== 9 ? '<div class="mb">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>' : "");
    h += '<div class="ml"><span>' + l.map(w => {
      const [s, a] = sa(w.g), k = s + ":" + a + ":" + w.i, t = marks.get(k), out = inR(R, w.g) ? "" : " o";
      return `<span class="w${out}${t ? " t" + t : ""}${M.prev.has(k) ? " was" : ""}" data-w="${k}">${w.t}</span>` + (w.end ? ` <span class="ay${out}" data-g="${w.g}" role="button" aria-label="آية ${a}">${aNum(a)}</span>` : "");
    }).join(" ") + "</span></div>";
  });
  n.innerHTML = `<div class="mi${p < 3 ? " short" : ""}">${h}</div>`; fit(n); seek(n);
}
/* حجم الخط من مقاس الصفحة لتظهر كلها، ولا يقل على الحاسوب عن 22 فتُمرَّر. ثم يُمدّ كل سطر إلى الحافتين، والسطر القصير (آخر سورة قصيرة) يبقى في الوسط */
function fit(n) {
  const box = n.firstChild, W = box.clientWidth - 2, rows = box.querySelectorAll(".ml"); if (!W) return;
  const H = n.clientHeight; let fs = Math.min(W / 16.2, Math.max(DESK.matches ? 22 : 0, H / 15.1 / 1.62)); if (p3(n)) fs = Math.min(W / 13, H / 13.4);
  box.style.fontSize = fs + "px";
  const ws = [...rows].map(r => { const s = r.firstChild; s.style.cssText = ""; return s.getBoundingClientRect().width + s.childElementCount * fs * .1; }), big = Math.max(...ws);
  if (big > W) { fs *= W / big; box.style.fontSize = fs + "px"; } const k = big > W ? W / big : 1, full = Math.min(W, big * k); box.style.setProperty("--lw", full + "px");
  rows.forEach((r, i) => { const w = ws[i] * k, s = r.firstChild; r.classList.toggle("j", w > full * .74 && !p3(n)); s.style.width = r.classList.contains("j") ? full + "px" : ""; });
}
/* إن لم تتسع الشاشة للصفحة كلها فأول ما يظهر منها موضع التسميع */
function seek(n) { const w = n.scrollHeight > n.clientHeight + 2 && $(".w:not(.o)", n); if (w) n.scrollTop += w.getBoundingClientRect().top - n.getBoundingClientRect().top - n.clientHeight * .25; }
const p3 = n => +n.dataset.p < 3;
/* إعادة تلوين ما ظهر بعد تغيّر المدى أو العلامات */
export function repaintMushaf(o) {
  if (!M) return; if (o) Object.assign(M, o); const R = M.range(), marks = new Map(M.mk.map(m => [m[0] + ":" + m[1] + ":" + m[2], m[3]]));
  M.el.querySelectorAll(".w").forEach(w => { const [s, a] = w.dataset.w.split(":").map(Number), t = marks.get(w.dataset.w); w.className = "w" + (inR(R, gid(s, a)) ? "" : " o") + (t ? " t" + t : "") + (M.prev.has(w.dataset.w) ? " was" : ""); });
  M.el.querySelectorAll(".ay").forEach(x => x.classList.toggle("o", !inR(R, +x.dataset.g))); foot();
}
function word(e) {
  const y = e.target.closest(".ay"); if (y) { if (M.onEnd) { buzz(10); M.onEnd(+y.dataset.g); } return; }
  const w = e.target.closest(".w"); if (!w || M.kind === "view") return; const [s, a, i] = w.dataset.w.split(":").map(Number), j = M.mk.findIndex(m => m[0] === s && m[1] === a && m[2] === i);
  if (j < 0) { M.mk.push([s, a, i, TANBIH]); if (!inR(M.range(), gid(s, a))) toast("هذه الكلمة خارج مقدار التسميع، فلا تدخل في التقييم"); } else if (M.mk[j][3] === TANBIH) M.mk[j][3] = FATH; else M.mk.splice(j, 1);
  buzz(8); M.onMark(); repaintMushaf();
}
function foot() {
  if (M.kind === "view") { $(".m-f", M.el).innerHTML = `<p class="m-r">${esc(M.title())}</p><p class="m-tip">الكلمات الملوّنة مواضع تعثر سابقة، والباهت لم يُحفظ بعد.</p>`; return; }
  const f = $(".m-f", M.el), mk = M.inside ? M.inside() : M.mk, g = suggestGrade(mk, M.pages()), redo = redoT(mk);
  f.innerHTML = `<p class="m-r">${esc(M.title())}</p><div class="m-c"><span class="k2"><b>${mkN(mk, TANBIH)}</b> تنبيه</span><span class="k1"><b>${mkN(mk, FATH)}</b> فتح</span><button type="button" class="btn" data-m="done">${M.onGrade ? "اعتماد «" + g + "»" : "تم"}</button></div>${redo ? `<p class="m-tip redo" role="status">${redo}</p>` : ""}<p class="m-tip">اضغط الكلمة مرة للتنبيه، ومرتين للفتح، والثالثة تمسح.${M.kind === "new" ? " واضغط رقم الآية حيث توقف الطالب." : ""}</p>`; f.dataset.g = g;
}
document.addEventListener("click", e => {
  const b = e.target.closest("#mushaf [data-m]"); if (!b || !M) return; const a = b.dataset.m;
  if (a === "close") closeMushaf(); if (a === "next" && M.cur < 604) show(M.cur + 1, true); if (a === "prev" && M.cur > 1) show(M.cur - 1, true);
  if (a === "done") { const g = $(".m-f", M.el).dataset.g, m = M; if (m.onGrade) m.onGrade(g); closeMushaf(); }
});
document.addEventListener("keydown", e => { if (!M || e.target.closest?.("input,textarea,select,dialog")) return; if (e.key === "Escape") { e.stopPropagation(); closeMushaf(); } if (e.key === "ArrowLeft" && M.cur < 604) show(M.cur + 1); if (e.key === "ArrowRight" && M.cur > 1) show(M.cur - 1); }, true);

/* مدى الحفظ بترتيب الحفظ [p0..p1] إلى مجموعات آيات متصلة في المصحف */
export function seqRanges(dir, p0, p1) {
  const S = seqOf(dir), R = []; let k = p0;
  while (k <= p1) { const g = S.seq[k], [s] = sa(g), end = S.pos[SO[s - 1] + SA[s - 1]], z = Math.min(end, p1); R.push([g, S.seq[z]]); k = z + 1; }
  return R;
}
