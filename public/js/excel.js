// ملفات Excel. أسماء الأوراق والأعمدة ثابتة لأن «الخطط» تقرأ التقرير الفردي منها، ولأن المعلمين يعتمدون عليها
import { toast, saveFile, fnSafe } from "./ui.js";
import { S } from "./store.js";
import { fmt, today } from "./dates.js";
import { r1 } from "./quran.js";
import { GR, mean, sProg, wTxt, etaTxt, exN, exShort, recCols } from "./records.js";

let lib = null;
export const loadX = () => lib ||= new Promise((ok, no) => {
  if (window.XLSX) return ok(window.XLSX);
  const s = document.createElement("script"); s.src = "vendor/xlsx.full.min.js"; s.onload = () => ok(window.XLSX); s.onerror = () => { lib = null; s.remove(); no(new Error("xlsx")); }; document.head.append(s);
});
export const REC_HEAD = ["التاريخ", "اليوم", "الرقم", "الطالب", "الحلقة", "المرحلة", "الحضور", "الحفظ", "المراجعة", "تقييم الحفظ", "تقييم المراجعة", "الاختبار الرسمي", "ملاحظات"];
export const RC = [12, 10, 7, 22, 16, 14, 16, 20, 32, 12, 12, 30, 40];
const recRow = (s, e) => [e.date, fmt(e.date, { weekday: "long" }), s.num || "", s.name, S.tName(e.hid), ...recCols(e)];
const avgCell = a => a.length ? GR[5 - Math.round(mean(a))] + " (" + mean(a).toFixed(2) + ")" : "";
const SUM_HEAD = ["الرقم", "الطالب", "الحلقة الحالية", "المرحلة", "موضعه في الحفظ (صفحة)", "النسبة من القرآن", "المتوسط العام", "تقييم الحفظ", "تقييم المراجعة", "عدد التقييمات", "حاضر", "منها عن بعد", "منها بدون إنجاز", "غائب", "حفظ جديد مسجّل (صفحة)", "متوسط الحفظ الأسبوعي (صفحة)", "متوسط الحفظ الأسبوعي (آية)", "متوسط آخر 4 أسابيع (صفحة)", "متوسط الحصة (صفحة)", "أفضل أسبوع (صفحة)", "أفضل أسبوع (يبدأ)", "نسبة الحضور %", "أسابيع حضر فيها", "عدد الأسابيع", "إتمام القرآن بهذا المعدل", "عدد التنقلات", "أول تسجيل", "آخر تسجيل", "اختبارات رسمية", "متوسط درجات الاختبارات", "عدد المجتاز", "المجتاز", "لم يجتز بعد"];
const SC = [7, 22, 16, 30, 12, 10, 16, 16, 16, 10, 8, 12, 8, 8, 14, 14, 14, 14, 12, 12, 12, 10, 10, 10, 22, 10, 12, 12, 12, 14, 14, 30, 30];
const sumRow = s => [s.num || "", s.name, S.tName(s.hid), sProg(s), s.cv || 0, s.cv ? +(s.cv / 604 * 100).toFixed(1) : 0, wTxt(s.G, 2, true), avgCell(s.gn), avgCell(s.gr), s.nr, s.pres, s.exc, s.none, s.abs, s.pg,
  ...(s.wk ? [r1(s.wk.avg), r1(s.wk.avgAy), r1(s.wk.avg4), r1(s.wk.per), s.wk.best ? r1(s.wk.best.pg) : 0, s.wk.best ? s.wk.best.k : "", Math.round(s.wk.rate * 100), s.wk.act, s.wk.n, etaTxt(s)] : [0, 0, 0, 0, 0, "", 0, 0, 0, ""]),
  (s.moves || []).length, s.rs.length ? s.rs[s.rs.length - 1].date : "", s.rs.length ? s.rs[0].date : "", s.xs.at.length, s.xs.at.length ? r1(s.xs.avg) : "", s.xs.pass.length, s.xs.pass.map(x => exShort(x.j)).join("، "), s.xs.fail.map(x => exShort(x.j)).join("، ")];
const MOVE_HEAD = ["الرقم", "الطالب", "التاريخ", "من حلقة", "إلى حلقة"];
const moveRows = s => (Array.isArray(s.moves) ? s.moves : []).map(m => [s.num || "", s.name, m.at, S.tName(m.from), S.tName(m.to)]);

/* sheets: [اسم الورقة، الصفوف، عروض الأعمدة، الدمج] */
export async function saveBook(sheets, filename) {
  let X; try { X = await loadX(); } catch (e) { return toast("تعذّر تحميل مكتبة Excel، تأكد من الاتصال"); }
  try {
    const wb = X.utils.book_new();
    for (const [name, rows, cols, merges] of sheets) { const ws = X.utils.aoa_to_sheet(rows); ws["!cols"] = cols.map(w => ({ wch: w })); if (merges) ws["!merges"] = merges; X.utils.book_append_sheet(wb, ws, name); }
    wb.Workbook = { Views: [{ RTL: true }] };
    saveFile(filename, new Uint8Array(X.write(wb, { bookType: "xlsx", type: "array" })), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); toast("جُهّز ملف Excel");
  } catch (e) { console.error(e); toast("تعذّر إنشاء الملف"); }
}
/* L: طلاب بصيغة profile() */
export function allBook(L) {
  L = L.filter(s => s.rs.length); if (!L.length) return toast("لا توجد تسجيلات لأي طالب");
  const recs = L.flatMap(s => s.rs.map(e => recRow(s, e))).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2] - b[2]), mv = L.flatMap(moveRows);
  return saveBook([["ملخص الطلاب", [["تقرير شامل لجميع الطلاب — " + today()], [], SUM_HEAD, ...L.map(sumRow)], SC], ["كل التسجيلات", [REC_HEAD, ...recs], RC], ...(mv.length ? [["التنقلات", [MOVE_HEAD, ...mv], [7, 22, 12, 18, 18]]] : [])], "تقرير-شامل-جميع-الطلاب-" + today() + ".xlsx");
}
const WK_HEAD = ["الأسبوع (يبدأ الأحد)", "حضور", "غياب", "حصص حفظ", "حفظ (صفحة)", "حفظ (آية)", "حصص مراجعة", "متوسط التقييم"];
export function studentBook(s) {
  const v = sumRow(s), mv = moveRows(s);
  return saveBook([["الملخص", [["تقرير شامل للطالب " + s.name], [], ...SUM_HEAD.map((h, i) => [h, v[i]])], [24, 40]], ["السجل", [REC_HEAD, ...[...s.rs].reverse().map(e => recRow(s, e))], RC],
    ...(s.wk ? [["أسبوعياً", [WK_HEAD, ...s.wk.L.map(w => [w.k, w.pres, w.abs, w.hz, r1(w.pg), w.ay, w.rev, wTxt(w.G, 2)]), [], ["المتوسط الأسبوعي", "", "", "", r1(s.wk.avg), r1(s.wk.avgAy)]], [14, 8, 8, 10, 12, 10, 12, 18]]] : []),
    ...(s.xs.at.length ? [["الاختبارات", [["التاريخ", "الاختبار", "الدرجة", "النتيجة", "المحاولة"], ...s.xs.at.map(x => [x.date, exN(x.j), x.sc, x.ok ? "ناجح" : "راسب", x.try])], [12, 36, 8, 8, 8]]] : []),
    ...(mv.length ? [["التنقلات", [MOVE_HEAD, ...mv], [7, 22, 12, 18, 18]]] : [])], "تقرير-شامل-" + fnSafe(s.name) + "-رقم-" + (s.num || "") + ".xlsx");
}
