// التواريخ: كلها نصوص YYYY-MM-DD بالتوقيت المحلي، والأرقام لاتينية في كل الواجهة
export const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const today = () => ymd(new Date());
const D = s => new Date(s + "T12:00");
export const addD = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return ymd(d); };
export const dow = s => D(s).getDay();
export const dayNo = s => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
export const diffD = (a, b) => dayNo(b) - dayNo(a);
const FM = new Map();
const df = (loc, o) => { const k = loc + JSON.stringify(o); let f = FM.get(k); if (!f) FM.set(k, f = new Intl.DateTimeFormat(loc, o)); return f; };
export const fmt = (s, o) => df("ar-u-ca-gregory-nu-latn", o || { weekday: "long", day: "numeric", month: "long" }).format(D(s));
/* التاريخ الهجري بتقويم أم القرى */
export const hijri = (s, o) => df("ar-SA-u-ca-islamic-umalqura-nu-latn", o || { day: "numeric", month: "long", year: "numeric" }).format(D(s)).replace(/\s*هـ$/, "") + (o && !o.year ? "" : " هـ");
export const weekStart = s => addD(s, -dow(s));
export const WD = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
/* أيام الحلقة: الأحد، الثلاثاء، الأربعاء */
export const CLS = [0, 2, 3];
export const isCls = s => CLS.includes(dow(s));
export const snap = (s, dir) => { while (!isCls(s)) s = addD(s, dir); return s; };
export const mAdd = (m, n) => { const d = D(m + "-15"); d.setMonth(d.getMonth() + n); return ymd(d).slice(0, 7); };
export const mEnd = m => ymd(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
export const mName = m => fmt(m + "-15", { month: "long", year: "numeric" });

/* العدد والمعدود */
export const dyT = n => n === 1 ? "يوم" : n === 2 ? "يومان" : n <= 10 ? n + " أيام" : n + " يوماً";
export const wkT = n => n === 1 ? "أسبوع" : n === 2 ? "أسبوعان" : n <= 10 ? n + " أسابيع" : n + " أسبوعاً";
export const stT = n => n === 0 ? "لا طلاب" : nT(n, ["طالب واحد", "طالبان", "طلاب", "طالباً"]);
/* مجروراً أو منصوباً: غياب طالبين */
export const stG = n => nT(n, ["طالب واحد", "طالبين", "طلاب", "طالباً"]);
/* عام: [مفرد، مثنى، جمع، تمييز منصوب] */
export const nT = (n, [one, two, few, many]) => { if (!Number.isInteger(n)) return n + " " + many; const m = n % 100; return n === 1 ? one : n === 2 ? two : m >= 3 && m <= 10 ? n + " " + few : n + " " + (m >= 11 ? many : many.replace(/اً$/, "")); };
/* الصفحات والآيات بعد التقريب لعُشر. G للمنصوب والمجرور: وحفظوا صفحتين */
const p1 = v => Math.round(v * 10) / 10;
export const pgT = v => nT(p1(v), ["صفحة واحدة", "صفحتان", "صفحات", "صفحة"]);
export const pgG = v => nT(p1(v), ["صفحة واحدة", "صفحتين", "صفحات", "صفحة"]);
export const ayT = v => nT(p1(v), ["آية واحدة", "آيتان", "آيات", "آية"]);
export const wkG = n => nT(n, ["أسبوع", "أسبوعين", "أسابيع", "أسبوعاً"]);
/* بعد «قبل»: المثنى مجرور */
export const agoT = n => n <= 0 ? "اليوم" : n === 1 ? "أمس" : "قبل " + (n < 14 ? nT(n, ["يوم", "يومين", "أيام", "يوماً"]) : n < 60 ? nT(Math.round(n / 7), ["أسبوع", "أسبوعين", "أسابيع", "أسبوعاً"]) : nT(Math.round(n / 30), ["شهر", "شهرين", "أشهر", "شهراً"]));
