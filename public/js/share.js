// بطاقة ولي الأمر: صورة ونص جاهزان للمشاركة في واتساب
import { $, esc, ic, sheet, toast, saveFile, fnSafe } from "./ui.js";
import { S, recsOf } from "./store.js";
import { fmt, hijri, pgG } from "./dates.js";
import { geometry } from "./rosette.js";
import { parentMsg, isAway, attL, rngT, revT, gvAll, mean, gLabel, exShort, cov, hasWork, exL } from "./records.js";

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
const wa = t => "https://wa.me/?text=" + encodeURIComponent(t);
export async function shareStudent(sid, date) {
  const s = S.stu(sid); if (!s) return; let rs = []; try { rs = await recsOf(sid); } catch (e) { /* نكتفي بسجل اليوم */ }
  const e = (S.hist[date] || {})[sid] || rs.find(x => x.date === date); if (!e) return toast("لا يوجد تسجيل لهذا اليوم");
  const msg = parentMsg(s, e, S.tName(e.hid)); let blob = null, url = "";
  const sh = sheet({ title: "رسالة ولي الأمر", cls: "share", html: `<div class="cardimg"><div class="spin"></div></div><textarea id="shMsg" aria-label="نص الرسالة" rows="9">${esc(msg)}</textarea>
    <div class="btns"><a class="btn" data-s="wa" target="_blank" rel="noopener" href="${wa(msg)}">${ic("share")}واتساب</a><button type="button" class="btn ghost" data-s="copy">نسخ النص</button><button type="button" class="btn ghost" data-s="img">الصورة</button></div><p class="hint">تُفتح المحادثات في واتساب لتختار ولي الأمر. لا يُرسل شيء قبل أن ترسله أنت.</p>`,
    onClose: () => url && URL.revokeObjectURL(url),
    onClick: async ev => {
      const a = ev.target.closest("[data-s]")?.dataset.s; if (!a) return; const t = $("#shMsg", sh.el).value;
      if (a === "wa") ev.target.closest("a").href = wa(t); /* رابط لا نافذة: لا يمنعه حاجب النوافذ */
      if (a === "copy") navigator.clipboard.writeText(t).then(() => toast("نُسخ النص"), () => toast("تعذّر النسخ. حدد النص وانسخه"));
      if (a === "img" && blob) { const f = new File([blob], "تقرير-" + fnSafe(s.name) + "-" + date + ".png", { type: "image/png" });
        if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); else saveFile(f.name, blob); }
    } });
  try { blob = await drawCard(s, e, cov(s, rs)); url = URL.createObjectURL(blob); const box = $(".cardimg", sh.el); if (box) box.innerHTML = `<img src="${url}" alt="بطاقة تقرير ${esc(s.name)}" width="1080" height="1350">`; } catch (er) { $(".cardimg", sh.el)?.remove(); }
}
