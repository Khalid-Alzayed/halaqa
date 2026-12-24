// بطاقة ولي الأمر: صورة ونص جاهزان للمشاركة في واتساب
import { $, esc, ic, sheet, toast, saveFile, fnSafe } from "./ui.js";
import { S, recsOf } from "./store.js";
import { fmt, hijri, pgG } from "./dates.js";
import { gid, pageOf } from "./quran.js";
import { loadMushaf, drawPage } from "./mushaf.js";
import { geometry } from "./rosette.js";
import { parentMsg, recMarks, heard, FATH, isAway, attL, rngT, revT, gvAll, mean, gLabel, exShort, cov, hasWork, exL } from "./records.js";

const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/* أسطر البطاقة من السجل */
const rows = e => isAway(e) ? [["الحضور", "غائب"]] : [e.surah && ["الحفظ الجديد", rngT(e), e.gNew], e.rFrom && ["المراجعة", revT(e), e.gRev], e.juzs?.length && ["اختبار تجريبي", e.juzs.map(exShort).join("، "), e.gRev],
  ...exL(e).map(x => ["اختبار رسمي", exShort(x.j), x.sc + " من 100"]), !hasWork(e) && ["الحضور", attL(e.att) + "، دون تسميع"]].filter(Boolean);
async function drawCard(s, e, pages) {
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.direction = "rtl"; x.textAlign = "center";
  await Promise.all(["600 40px 'Reem Kufi'", "400 40px 'IBM Plex Sans Arabic'", "700 40px 'IBM Plex Sans Arabic'"].map(f => document.fonts.load(f, "حلقة 12").catch(() => {})));
  const g = x.createRadialGradient(W / 2, 470, 40, W / 2, 520, 980); g.addColorStop(0, "#8C4A2A"); g.addColorStop(.55, "#5A2E1B"); g.addColorStop(1, "#2B150C"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const text = (t, X, Y, font, col, max, al = "center") => { x.font = font; x.fillStyle = col; x.textAlign = al; let f = parseInt(font.match(/(\d+)px/)[1], 10); while (max && x.measureText(t).width > max && f > 20) x.font = font.replace(/\d+px/, --f + "px"); x.fillText(t, X, Y); };
  try { const l = await img("assets/logo-white.png"); x.drawImage(l, W / 2 - 170, 58, 340, 340 * 227 / 892); } catch (er) { /* دون شعار */ }
  /* الوردة: بتلاتها المضيئة بقدر تقييم اليوم */
  const v = isAway(e) ? 0 : mean(gvAll(e)), G = geometry(12, 215); x.save(); x.translate(W / 2, 440);
  if (v) { const gl = x.createRadialGradient(0, 0, 30, 0, 0, 330); gl.addColorStop(0, "rgba(233,195,122,.42)"); gl.addColorStop(1, "rgba(233,195,122,0)"); x.fillStyle = gl; x.fillRect(-340, -340, 680, 680); }
  x.lineWidth = 1.4; x.strokeStyle = "rgba(233,195,122,.35)"; x.stroke(new Path2D(G.lace)); x.stroke(new Path2D(G.stars));
  G.petals.forEach((p, i) => { const q = new Path2D(p.d), on = i < Math.round(v / 5 * 12); x.fillStyle = on ? "#C9973F" : "rgba(251,243,233,.06)"; x.fill(q); x.strokeStyle = on ? "#E9C37A" : "rgba(233,195,122,.5)"; x.lineWidth = 2; x.stroke(q); }); x.restore();
  text(isAway(e) ? "غائب" : v ? gLabel(v) : "حاضر", W / 2, 456, "600 44px 'Reem Kufi'", "#FBF3E9", 140);
  text(s.name, W / 2, 752, "700 70px 'IBM Plex Sans Arabic'", "#FBF3E9", W - 140); text(`حلقة ${S.tName(e.hid)} · ${fmt(e.date)} · ${hijri(e.date)}`, W / 2, 808, "400 31px 'IBM Plex Sans Arabic'", "rgba(251,243,233,.78)", W - 120);
  const R = rows(e).slice(0, 4); let y = 862; const rh = R.length > 3 ? 84 : 96;
  R.forEach(([a, b, k]) => { x.fillStyle = "rgba(251,243,233,.09)"; x.beginPath(); x.roundRect(80, y, W - 160, rh - 12, 20); x.fill(); const my = y + (rh - 12) / 2 + 12; text(a, W - 112, my, "400 30px 'IBM Plex Sans Arabic'", "rgba(251,243,233,.75)", 210, "right"); text(b, W - 340, my, "700 36px 'IBM Plex Sans Arabic'", "#FBF3E9", k ? 430 : 620, "right"); if (k) text(k, 112, my, "600 34px 'Reem Kufi'", "#E9C37A", 200, "left"); y += rh; });
  if (e.note) text("«" + e.note + "»", W / 2, y + 42, "400 32px 'IBM Plex Sans Arabic'", "#FBF3E9", W - 180);
  if (pages) { const f = Math.min(1, pages / 604), Y = 1236; x.fillStyle = "rgba(251,243,233,.15)"; x.beginPath(); x.roundRect(80, Y, W - 160, 16, 8); x.fill(); x.fillStyle = "#C9973F"; x.beginPath(); const w = Math.max(16, (W - 160) * f); x.roundRect(W - 80 - w, Y, w, 16, 8); x.fill();
    text("يحفظ " + pgG(pages), W - 80, Y + 58, "700 32px 'IBM Plex Sans Arabic'", "#FBF3E9", 460, "right"); text(`${(f * 100).toFixed(1)}% من القرآن الكريم`, 80, Y + 58, "400 30px 'IBM Plex Sans Arabic'", "rgba(251,243,233,.78)", 460, "left"); }
  return new Promise(r => c.toBlob(r, "image/png"));
}
/* صورة لكل صفحة فيها تنبيه أو فتح: الأحمر فتح والأصفر تنبيه */
const MAXP = 9;                                      // مع البطاقة عشر صور، وهو حد المشاركة في المتصفحات
const markPages = e => { const n = {}; recMarks(e).forEach(m => { const p = pageOf(gid(m[0], m[1])); n[p] = (n[p] || 0) + (m[3] === FATH ? 4 : 1); }); return Object.keys(n).map(Number).sort((a, b) => n[b] - n[a]); };
async function drawMarks(s, e, p) {
  await Promise.race([loadMushaf(), new Promise((_, no) => setTimeout(no, 12000))]);   // لا تنتظر البطاقة صفحة لا تصل
  const W = 1080, H = 2400, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#FDF8EC"; x.fillRect(0, 0, W, H);
  x.direction = "rtl"; x.textAlign = "center"; const T = (t, X, Y, f, col, max) => { x.font = f; x.fillStyle = col; x.fillText(t, X, Y, max); };
  x.fillStyle = "#5A2E1B"; x.fillRect(0, 0, W, 190); T(s.name, W / 2, 84, "700 52px 'IBM Plex Sans Arabic'", "#FBF3E9", W - 120); T(`مواضع تحتاج إلى مراجعة · صفحة ${p} · ${fmt(e.date)}`, W / 2, 148, "400 32px 'IBM Plex Sans Arabic'", "rgba(251,243,233,.85)", W - 100);
  const mk = recMarks(e), y = drawPage(x, p, { X: 50, y: 225, w: W - 100, mk, R: heard(e) }) + 34;
  [["#F2B8AE", "فتح: لُقّن الكلمة", W - 60], ["#F6D98B", "تنبيه: نُبّه فصحّح بنفسه", W / 2 - 10]].forEach(([col, t, X]) => { x.fillStyle = col; x.beginPath(); x.roundRect(X - 44, y, 44, 44, 10); x.fill(); x.textAlign = "right"; T(t, X - 60, y + 33, "500 31px 'IBM Plex Sans Arabic'", "#23150C"); });
  const o = document.createElement("canvas"); o.width = W; o.height = Math.min(H, Math.ceil(y + 80)); o.getContext("2d").drawImage(c, 0, 0); return new Promise(r => o.toBlob(r, "image/png"));
}
const wa = t => "https://wa.me/?text=" + encodeURIComponent(t);
export async function shareStudent(sid, date) {
  const s = S.stu(sid); if (!s) return; let rs = []; try { rs = await recsOf(sid); } catch (e) { /* نكتفي بسجل اليوم */ }
  const e = (S.hist[date] || {})[sid] || rs.find(x => x.date === date); if (!e) return toast("لا يوجد تسجيل لهذا اليوم");
  const msg = parentMsg(s, e, S.tName(e.hid)), all = markPages(e), P = all.slice(0, MAXP).sort((a, b) => a - b), files = [], urls = []; let shut = false;
  const can = !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }), many = P.length > 0;
  const sh = sheet({ title: "رسالة ولي الأمر", cls: "share", html: `<div class="cardimg${many ? " many" : ""}" tabindex="0" role="region" aria-label="صور الرسالة"><div class="spin"></div></div><textarea id="shMsg" aria-label="نص الرسالة" rows="9">${esc(msg)}</textarea>
    <div class="btns">${can ? `<button type="button" class="btn lead" data-s="send" disabled>${ic("share")}${many ? "إرسال الصور والنص" : "إرسال الصورة والنص"}</button>` : ""}<a class="btn${can ? " ghost" : ""}" data-s="wa" target="_blank" rel="noopener" href="${wa(msg)}">${can ? "النص فقط" : ic("share") + "واتساب"}</a><button type="button" class="btn ghost" data-s="save" disabled>${many ? "حفظ الصور" : "حفظ الصورة"}</button><button type="button" class="btn ghost" data-s="copy">نسخ النص</button></div><p class="hint">${can ? "اختر واتساب ثم ولي الأمر. إن وصلت الصور دون النص فانسخه وألصقه." : "زر واتساب يفتح النص وحده. احفظ الصور ثم أرفقها في المحادثة."}${all.length > MAXP ? ` الصور لأكثر ${MAXP} صفحات تعثراً، والنص يذكر المواضع كلها.` : ""} لا يُرسل شيء قبل أن ترسله أنت.</p>`,
    onClose: () => { shut = true; urls.forEach(u => URL.revokeObjectURL(u)); },
    onClick: async ev => {
      const b = ev.target.closest("[data-s]"), a = b?.dataset.s; if (!a) return; const t = $("#shMsg", sh.el).value;
      if (a === "wa") b.href = wa(t); /* رابط لا نافذة: لا يمنعه حاجب النوافذ */
      if (a === "copy") navigator.clipboard.writeText(t).then(() => toast("نُسخ النص"), () => toast("تعذّر النسخ. حدد النص وانسخه"));
      if (a === "send") navigator.share({ files, text: t }).catch(er => { if (er?.name !== "AbortError") toast("تعذّرت المشاركة. أرسل النص وحده"); });
      if (a === "save") for (const f of files) { saveFile(f.name, f); await new Promise(r => setTimeout(r, 300)); }
    } });
  const box = $(".cardimg", sh.el), name = "تقرير-" + fnSafe(s.name) + "-" + date;
  const add = (blob, n, alt) => { if (shut) return; const u = URL.createObjectURL(blob); urls.push(u); files.push(new File([blob], n + ".png", { type: "image/png" })); $(".spin", box)?.insertAdjacentHTML("beforebegin", `<img src="${u}" alt="${esc(alt)}">`); if (!many) $(".spin", box)?.remove(); };
  try {
    add(await drawCard(s, e, cov(s, rs)), name, "بطاقة تقرير " + s.name);
    try { for (const p of P) { if (shut) return; add(await drawMarks(s, e, p), name + "-صفحة-" + p, "صفحة " + p + " من المصحف، وعليها مواضع التنبيه والفتح"); } } catch (er) { if (!shut) toast("تعذّر تجهيز صورة الآيات. تأكد من الاتصال ثم أعد فتح الرسالة", [], 5000); }
  } catch (er) { if (!files.length) box.remove(); }
  $(".spin", box)?.remove(); if (!shut && files.length) sh.el.querySelectorAll("[data-s=send],[data-s=save]").forEach(b => b.disabled = false);
}
