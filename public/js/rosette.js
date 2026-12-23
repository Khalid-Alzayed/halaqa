// زهرة الحلقة: وردة هندسية إسلامية عدد بتلاتها عدد الطلاب، وتُضيء بتلة كلما سُجّل طالب
const pt = (r, a) => (r * Math.cos(a)).toFixed(2) + " " + (r * Math.sin(a)).toFixed(2);
/* البتلات لكل طالب: مع الأعداد الصغيرة يأخذ الطالب بتلتين أو ثلاثاً حتى تبقى الوردة ممتلئة */
const petalsPer = n => n < 4 ? 4 : n < 5 ? 3 : n < 8 ? 2 : 1;
/* start = زاوية البتلة الأولى: من الأعلى، ثم مع عقارب الساعة */
export function geometry(n, R = 100, start = -Math.PI / 2) {
  const k = petalsPer(n), m = n * k, step = 2 * Math.PI / m, half = Math.PI / m;
  const r1 = .36 * R, r2 = (m > 18 ? .56 : .5) * R, r3 = .8 * R, w = r2 * Math.sin(half * .9), a2 = half * .9, a3 = Math.asin(Math.min(.99, w / r3));
  const petals = [], stars = [];
  for (let i = 0; i < m; i++) {
    const a = start + i * step - (k - 1) * step / 2;
    petals.push({ i: Math.floor(i / k), d: `M${pt(r1, a)}L${pt(r2, a - a2)}L${pt(r3, a - a3)}L${pt(R, a)}L${pt(r3, a + a3)}L${pt(r2, a + a2)}Z` });
    const b = a + half; stars.push(`M${pt(r2 * 1.12, b)}L${pt(r3, a + a3)}L${pt(R * .985, b)}L${pt(r3, a + step - a3)}Z`);
  }
  /* الخيوط المتشابكة: مضلع نجمي يمر بين رؤوس البتلات */
  const lace = []; const q = Math.max(2, Math.round(m * .3));
  for (let i = 0; i < m; i++) { const a = start + i * step + half; lace.push(`M${pt(R, a)}L${pt(R, a + q * step)}`); }
  return { petals, stars: stars.join(""), lace: lace.join(""), r1 };
}
/* states[i]: "" لم يُسجّل، "on" سُجّل، "abs" غائب */
export function rosette(states, { R = 100, lace = true, cls = "" } = {}) {
  const n = Math.max(1, states.length), G = geometry(n, R), v = R * 1.04;
  return `<svg class="rose ${cls}" viewBox="${-v} ${-v} ${2 * v} ${2 * v}" aria-hidden="true">${lace ? `<path class="r-lace" d="${G.lace}"/><path class="r-star" d="${G.stars}"/>` : ""}${G.petals.map((p, i) => `<path data-k="p${i}" class="r-p ${states[p.i] || ""}" d="${p.d}"/>`).join("")}</svg>`;
}
/* نجمة ربع الحزب: مربعان متداخلان، في مربع 100×100 */
export const STAR = "M" + Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 35.6 : 46.5, a = i * Math.PI / 8; return (50 + r * Math.cos(a)).toFixed(1) + " " + (50 + r * Math.sin(a)).toFixed(1); }).join("L") + "Z";
/* نسخة مصغّرة للزينة وقائمة الحلقات: ثماني بتلات تُملأ بالنسبة */
export function miniRose(frac) {
  const m = 8, on = frac <= 0 ? 0 : Math.max(1, Math.round(frac * m)), G = geometry(m, 100);
  return `<svg class="mini" viewBox="-104 -104 208 208" aria-hidden="true">${G.petals.map((p, i) => `<path class="r-p${i < on ? " on" : ""}" d="${p.d}"/>`).join("")}</svg>`;
}
/* وردة الأجزاء: ثلاثون بتلة، وامتلاء كل بتلة بقدر المحفوظ من جزئها */
export function juzRose(fill) {
  const G = geometry(30);
  return `<svg class="rose jr" viewBox="-104 -104 208 208" role="img" aria-label="المحفوظ من كل جزء"><path class="r-star" d="${G.stars}"/>${G.petals.map((p, i) => `<path data-k="j${i}" class="r-p${fill[i] > .995 ? " on" : fill[i] > .005 ? " part" : ""}" style="--v:${(.18 + .6 * fill[i]).toFixed(2)}" d="${p.d}"><title>الجزء ${i + 1}: ${Math.round(fill[i] * 100)}%</title></path>`).join("")}</svg>`;
}
