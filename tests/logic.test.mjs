// المنطق الجديد: الموضع بعد التعديل والحذف، التقييم المقترح، خريطة المصحف، مسار الخطة، صيغ العدد، وسلامة ملفات التطبيق
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import { SA, SN, PS, gid, pageOf, spg, r1 } from "../public/js/quran.js";
import { deriveLast, baseDate, mkDraft, checkDraft, toRec, suggestGrade, redoPages, redoT, mkT, markLines, newWork, wkStats, profile, mushafMap, memRuns, stale, suggestReview, stumbles, juzFill, absStreak, cov, summary, parentMsg, periodMsg, perNew, perAdd, attT, spanT, recCols } from "../public/js/records.js";
import { planTrack, planToday, planNow, planStatus, planSay, planDefaults, jzT, jzG } from "../public/js/planner.js";
import { addD, today, agoT, nT, stT, stG, pgT, pgG, ayT, snap, isCls, hijri, weekStart } from "../public/js/dates.js";
import { randomStudent } from "./helpers.mjs";

const T = today(), rec = (date, o) => ({ sid: "s", date, att: "حاضر", mode: "hifz", ...o }), hifz = (date, surah, from, to, surah2 = surah) => rec(date, { surah, from, surah2, to, gNew: "جيد" });

test("position follows the newest day, not the last thing typed", () => {
  const a = hifz(addD(T, -7), 67, 1, 10), b = hifz(addD(T, -3), 67, 11, 20);
  assert.deepEqual(deriveLast({}, [b, a]), { surah: 67, to: 20, size: 10 });
  assert.equal(deriveLast({ surah: 67, to: 20 }, [b, { ...a, to: 8 }]).to, 20, "تعديل يوم قديم لا يحرّك الموضع");
  assert.equal(deriveLast({ surah: 67, to: 20 }, [a], null, b).to, 10, "حذف آخر يوم يعيد الموضع إلى الذي قبله");
  assert.equal(deriveLast({ surah: 67, to: 10 }, [], null, a).surah, undefined, "حذف التسجيل الوحيد يمسح الموضع");
  assert.equal(deriveLast({}, [a, rec(addD(T, -1), { att: "غائب" })]).to, 10, "الغياب لا يغيّر الموضع");
  assert.equal(deriveLast({ surah: 67, to: 29, size: 10 }, [hifz(T, 67, 30, 30)]).size, 10, "بقية قصيرة أتمّت السورة لا تُصغّر مقداره"); assert.equal(deriveLast({ surah: 67, to: 10, size: 10 }, [hifz(T, 67, 11, 13)]).size, 3);
});
test("a position set by hand counts until a newer recitation", () => {
  const base = { surah: 18, to: 40, date: T };
  assert.equal(deriveLast({}, [hifz(addD(T, -9), 67, 1, 10)], base).surah, 18);
  assert.equal(deriveLast({}, [hifz(addD(T, 1), 18, 41, 50)], base).to, 50);
  assert.ok(cov({ dir: "down", last: {}, base }, []) > 200, "المحفوظ السابق يدخل في الحساب");
});
test("a position typed on a day without a halaqa moves on with what is recorded for the last one", () => {
  const wed = "2026-12-23", thu = "2026-12-24", said = hifz(wed, 67, 13, 17), typed = date => ({ surah: 67, to: 12, date });
  assert.equal(deriveLast({}, [said], typed(baseDate([], thu))).to, 17, "أُضيف الخميس وسُجّل له الأربعاء");
  assert.equal(deriveLast({}, [said], typed(baseDate([said], thu))).to, 12, "صُحّح الموضع بعد التسجيل، فيبقى التصحيح");
  assert.equal(baseDate([], wed), wed); assert.equal(baseDate([rec(wed, { att: "غائب" })], thu), wed);
});
test("what is memorised follows the student's own path, not one surah recited far from it", () => {
  const D = n => addD(T, n), near = (a, b, m) => assert.ok(Math.abs(a - b) < .06, `${m}: ${a} بدل ${b}`), one = (su, to = SA[su - 1]) => spg(su, 1, su, to), upto = su => spg(su, 1, 114, 6);
  const run = (from, to, day, up) => { const L = []; for (let s = from; up ? s <= to : s >= to; s += up ? 1 : -1) L.push(hifz(D(day++), s, 1, SA[s - 1])); return L; };
  const fatiha = hifz(D(-90), 1, 1, 7), start = run(114, 100, -80);
  near(cov({ dir: "down", last: { surah: 1, to: 7 } }, [fatiha]), 1, "مبتدئ حفظ الفاتحة فقط"); near(cov({ dir: "down" }, [fatiha, ...start]), 1 + upto(100), "الفاتحة ثم من الناس");
  assert.deepEqual(memRuns(mushafMap({ dir: "down" }, [fatiha, ...start], T)), [[1, 7], [gid(100, 1), 6236]]);
  const kahf = [hifz(D(-60), 18, 1, 10)]; near(cov({ dir: "down" }, [...start, ...kahf]), upto(100) + one(18, 10), "الكهف اليوم وموضعه العاديات"); near(cov({ dir: "down" }, [...kahf, ...run(99, 90, -50)]), upto(90) + one(18, 10), "الكهف أولاً ثم عاد إلى جزء عمّ");
  const mulk = [hifz(D(-60), 67, 1, 15), hifz(D(-59), 67, 16, 30)]; near(cov({ dir: "down" }, [...start, ...mulk, ...run(99, 70, -50)]), upto(70) + one(67), "الملك مبكراً لا تُكمل ما بينها وبين موضعه"); near(cov({ dir: "down" }, [...start, ...mulk, ...run(99, 68, -50), hifz(T, 66, 1, 12)]), upto(66), "ثم وصل إليها");
  near(cov({ dir: "up" }, [...run(1, 2, -80, true), hifz(D(-40), 78, 1, 40), hifz(D(-30), 3, 1, 20)]), spg(1, 1, 3, 20) + one(78), "من البقرة ومعه النبأ");
  const old = [hifz(D(-50), 18, 1, 10), hifz(D(-49), 18, 11, 20)]; near(cov({ dir: "down" }, old), upto(19) + one(18, 20), "التحق وهو في الكهف"); near(cov({ dir: "down" }, [...old, hifz(D(-40), 78, 1, 40), hifz(D(-30), 18, 21, 30)]), upto(19) + one(18, 30), "أعاد النبأ ثم رجع");
  near(cov({ dir: "down" }, [hifz(D(-70), 114, 1, 5), ...old]), upto(19) + one(18, 20), "تسجيل أول عابر لا يحجب موضعه"); near(cov({ dir: "down" }, [...run(21, 19, -60), hifz(D(-40), 17, 1, 10)]), upto(18) + one(17, 10), "تجاوز الكهف لأنه يحفظها");
  near(cov({ dir: "down", base: { surah: 67, to: 30, date: D(-20) } }, old), upto(67) + one(18, 20), "الموضع المكتوب باليد يعلو على ما قبله"); assert.equal(cov({ dir: "down" }, [hifz(T, 2, 200, 286)]), 604, "ختم"); assert.equal(cov({ dir: "down" }, []), 0);
});
test("one surah outside the plan does not finish the plan", () => {
  const s = { dir: "down", last: { surah: 67, to: 30 }, plan: { ...planDefaults(), sS: 66, sA: 1, start: addD(T, -20), goalN: 2, deadline: addD(T, 200) } }, a = hifz(addD(T, -30), 67, 1, 30), k = hifz(addD(T, -3), 18, 1, 10);
  assert.equal(planStatus(s, [a, k], T).k, planStatus(s, [a], T).k); assert.notEqual(planStatus(s, [a, k], T).k, "done"); assert.notEqual(planToday(s, T, { ...k, date: T }).st.k, "done");
});
test("the next session starts where the student stopped, in either direction", () => {
  const d = mkDraft({ last: { surah: 67, to: 30, size: 5 } }); assert.deepEqual([d.surah, d.from, d.to], [66, 1, 5]);
  const u = mkDraft({ dir: "up", last: { surah: 1, to: 7, size: 5 } }); assert.deepEqual([u.surah, u.from], [2, 1]);
  const f = mkDraft({ last: { surah: 1, to: 7, size: 7 } }); assert.deepEqual([f.surah, f.from, f.to], [114, 1, 6], "بعد الفاتحة يبدأ المبتدئ من الناس");
  const n = mkDraft({}); assert.deepEqual([n.surah, n.from], [114, 1]); assert.equal(mkDraft({ dir: "up" }).surah, 1);
  assert.equal(mkDraft({ last: { surah: 67, to: 28, size: 5 } }).to, 30, "لا يتجاوز آخر السورة");
});
test("drafts are checked, then saved and reopened unchanged", () => {
  const s = { id: "s", name: "أنس", last: { surah: 67, to: 10, size: 5 } }, d = mkDraft(s); assert.match(checkDraft(d), /تقييم/); d.gNew = "ممتاز"; d.mk = [[67, 12, 3, 1]]; assert.equal(checkDraft(d), "");
  const e = toRec(s, d, T, "t"), back = mkDraft(s, e); assert.deepEqual([back.surah, back.from, back.to, back.gNew, back.mk], [67, 11, 15, "ممتاز", [[67, 12, 3, 1]]]);
  assert.match(checkDraft({ ...d, to: 31 }), /بين 1 و 30/); const away = toRec(s, { ...d, att: "غائب" }, T, "t"); assert.equal(away.surah, undefined); assert.equal(away.mk, undefined);
});
test("one ayah reads as one ayah on screen and to the parent, not in Excel", () => {
  const e = { mode: "hifz", att: "حاضر", date: "2026-12-23", surah: 2, from: 255, surah2: 2, to: 255, gNew: "ممتاز" };
  assert.equal(summary(e), "البقرة آية 255 (ممتاز)"); assert.match(parentMsg({ name: "عمر" }, e, "أ. سالم"), /الحفظ الجديد: البقرة آية 255 — ممتاز/);
  assert.equal(recCols(e)[2], "البقرة 255–255"); assert.equal(summary({ ...e, to: 257 }), "البقرة 255–257 (ممتاز)");
});
test("suggested grade: one fath per third of a page, a page with three is repeated", () => {
  const F = (n, a = 1) => Array.from({ length: n }, (_, i) => [2, a, i + 1, 1]), N = n => Array.from({ length: n }, (_, i) => [2, 1, i + 20, 2]), g = suggestGrade;
  assert.deepEqual([0, 1, 2, 3, 6].map(n => g(F(n), 1)), ["ممتاز", "جيد جداً", "جيد", "يعاد", "يعاد"]);
  assert.deepEqual([2, 3, 6, 7, 11, 60].map(n => g(N(n), 1)), ["ممتاز", "جيد جداً", "جيد جداً", "جيد", "مقبول", "مقبول"], "التنبيه وحده لا يُعيد");
  assert.equal(g([...F(2), ...N(3)], 1), "مقبول");
  assert.equal(g(F(1), .1), "جيد جداً", "فتح واحد لا يُعيد مقطعاً قصيراً"); assert.equal(g(F(2), .5), "يعاد"); assert.equal(g(F(2), .8), "جيد"); assert.equal(g(F(3), 1.03), "يعاد");
  assert.equal(g(F(6), 2), "يعاد"); assert.equal(g(F(3), 10), "جيد", "صفحة تعاد في مقدار طويل"); assert.equal(g([...F(1, 6), ...F(1, 20), ...F(1, 40)], 10), "ممتاز");
  assert.deepEqual(redoPages([...F(3, 1), ...F(2, 6), ...N(9)]), [2]); assert.equal(redoT(F(3)), "تعاد صفحة 2"); assert.equal(redoT(F(2)), "");
  assert.equal(mkT([...F(2), ...N(3)]), "فتحان و3 تنبيهات");
});
test("a passage graded «يعاد» comes back next session, and the parent sees where to revise", () => {
  const e = { ...hifz(T, 77, 13, 41), gNew: "يعاد", mk: [[77, 14, 1, 1], [77, 16, 2, 1], [77, 13, 1, 2], [77, 2, 1, 1]] }, L = deriveLast({}, [e]);
  assert.deepEqual(L.redo, { surah: 77, from: 13, surah2: 77, to: 41 }); assert.equal(L.to, 41);
  const d = mkDraft({ id: "s", last: L }); assert.deepEqual([d.surah, d.from, d.surah2, d.to], [77, 13, 77, 41]);
  assert.equal(deriveLast(L, [e, { ...hifz(addD(T, 1), 77, 13, 41), gNew: "جيد" }]).redo, undefined, "نجح في الإعادة"); assert.equal(deriveLast(L, [], null, e).redo, undefined);
  assert.equal(deriveLast(L, [e], { surah: 77, to: 50, date: addD(T, 1) }).redo, undefined, "موضع حدده المعلم بعدها");
  assert.deepEqual(markLines(e), ["المرسلات: فتح في الآيتين 14 و16، تنبيه في الآية 13"], "خارج المقدار لا يُذكر");
  const m = parentMsg({ name: "عمر" }, e, "أ. سالم"); assert.match(m, /التالي: إعادة المرسلات 13–41/); assert.match(m, /فتح في الآيتين 14 و16/);
  assert.doesNotMatch(parentMsg({ name: "عمر" }, hifz(T, 67, 1, 5), "أ. سالم"), /مواضع/);
});
test("a passage graded «يعاد» and recited again counts once, on the later day", () => {
  const w1 = addD(T, -14), w2 = addD(T, -7), P = (d, a, b, g, x = {}) => ({ ...hifz(d, 77, a, b), gNew: g, ...x }), ay = rs => { const w = newWork(rs); return rs.map(e => w(e).ay); }, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " ≠ " + b);
  const one = [P(w1, 13, 41, "يعاد")], two = [...one, P(w2, 13, 41, "جيد")], pg = spg(77, 13, 77, 41);
  assert.deepEqual(ay(one), [29], "لم يُعد بعد"); assert.deepEqual(ay(two), [0, 29]); assert.deepEqual(ay([...two].reverse()), [29, 0], "الترتيب لا يؤثر");
  const k = wkStats(two, T); near(k.pg, pg); assert.deepEqual(k.L.map(w => [w.ay, w.hz]), [[0, 1], [29, 1]], "الحصتان باقيتان"); near(k.L[0].pg, 0); near(k.L[1].pg, pg); assert.equal(profile({ id: "s", last: {} }, two).pg, r1(pg));
  assert.deepEqual(ay([P(addD(T, -5), 13, 41, "يعاد"), P(addD(T, -4), 13, 41, "يعاد"), P(addD(T, -3), 13, 41, "ممتاز")]), [0, 0, 29], "رسب مرتين ثم نجح");
  const part = [P(w1, 13, 41, "يعاد"), P(w2, 13, 25, "جيد")]; assert.deepEqual(ay(part), [16, 13], "أُعيد نصفه"); near(newWork(part)(part[0]).pg, spg(77, 26, 77, 41));
  assert.deepEqual(ay([...part, P(addD(T, -1), 26, 45, "جيد")]), [0, 13, 20]);
  assert.deepEqual(ay([P(w1, 13, 41, "يعاد"), P(w2, 42, 50, "جيد")]), [29, 9], "تجاوزه المعلم دون إعادة"); assert.deepEqual(ay([P(w1, 13, 41, "جيد"), P(w2, 13, 41, "جيد")]), [29, 29], "ليس إعادة لمقطع رسب فيه");
  assert.deepEqual(ay([P(w1, 13, 41, "يعاد", { sid: "a" }), P(w2, 13, 41, "جيد", { sid: "b" })]), [29, 29], "طالبان"); assert.deepEqual(ay([P(w1, 13, 41, "يعاد"), { ...P(w2, 13, 41, "جيد"), att: "غائب" }]), [29, 0]);
  const long = { surah: 80, from: 40, surah2: 78, to: 5, gNew: "يعاد" }, L = [{ ...hifz(w1, 80, 40, 42), ...long }, { ...hifz(w2, 80, 40, 42), ...long, gNew: "جيد" }]; assert.deepEqual(ay(L), [0, 3 + 46 + 5], "من عبس إلى النبأ"); near(newWork(L)(L[1]).pg, spg(80, 40, 78, 5));
  assert.deepEqual(ay([L[0], hifz(w2, 79, 1, 46)]), [8, 46], "أُعيدت السورة الوسطى وحدها");
});
const period = (rs, x = {}) => { const w = newWork(rs), p = rs.reduce((p, e) => perAdd(p, e, w), perNew()); return { p, m: periodMsg({ name: "عمر" }, rs, p, { title: "التقرير الأسبوعي", label: "20 ديسمبر – 23 ديسمبر", hij: "11 رجب – 14 رجب", ...x }, "أ. سالم") }; };
test("a week, a month or a term in one message to the parent", () => {
  const a = "2026-12-20", b = "2026-12-22", c = "2026-12-23", W = [{ ...hifz(a, 77, 1, 20), gNew: "ممتاز", rFrom: 78, rTo: 79, gRev: "جيد", mk: [[77, 14, 1, 1], [77, 2, 1, 2]] }, rec(b, { att: "غائب" }), { ...hifz(c, 77, 21, 50), gNew: "جيد", note: "أحسن", mk: [[77, 30, 2, 2]], ex: [{ j: 30, sc: 90, ok: true }] }], { p, m } = period(W, { now: W[2], pages: 24.5, plan: "يسير عليها" });
  assert.match(m, /^السلام عليكم.*\nالتقرير الأسبوعي للطالب عمر\n20 ديسمبر – 23 ديسمبر \(11 رجب – 14 رجب\)\n/); assert.match(m, /الحضور: حضر 2 من 3 حصص\n• أيام الغياب: الثلاثاء، 22 ديسمبر/);
  assert.ok(m.includes(`الحفظ الجديد: المرسلات 1–50، ${pgT(spg(77, 1, 77, 50))} — جيد جداً (4 من 5)`), m); assert.match(m, /المراجعة: النبأ–النازعات — جيد \(3 من 5\)/); assert.match(m, /اختبار .*: 90\/100 ناجح/); assert.match(m, /خطة الحفظ: يسير عليها\n• مجموع ما يحفظه الآن: 24\.5 صفحة/);
  assert.match(m, /المرسلات: فتح في الآية 14، تنبيه في الآيتين 2 و30/); assert.match(m, /التالي: من الإنسان آية 1/); assert.match(m, /الأربعاء، 23 ديسمبر: أحسن/); assert.doesNotMatch(m, /undefined|NaN|حتى/); assert.equal(p.G.ex.length, 1);
  const l = period(W, { title: "التقرير الشهري", long: true, till: c }).m; assert.match(l, /، حتى الأربعاء، 23 ديسمبر\n/); assert.match(l, /المراجعة: مراجعة واحدة — جيد/); assert.doesNotMatch(l, /التالي|خطة|مجموع/, "ما لم يُعطَ لا يُذكر");
});
test("period message: absent all week, a repeated passage, and only the worst ayat when there are many", () => {
  const gone = period([rec("2026-12-20", { att: "غائب" }), rec("2026-12-22", { att: "غائب" })]).m; assert.match(gone, /الحضور: غاب عن حصتين\n\nحلقة/);
  const x = { ...hifz("2026-12-20", 77, 13, 41), gNew: "يعاد" }, R = period([x, { ...hifz("2026-12-22", 77, 13, 41), gNew: "جيد" }]); assert.ok(Math.abs(R.p.pg - spg(77, 13, 77, 41)) < 1e-9, "يُحسب مرة واحدة"); assert.match(R.m, /الحفظ الجديد: المرسلات 13–41/);
  assert.match(period([x], { now: x }).m, /التالي: إعادة المرسلات 13–41/);
  const mk = Array.from({ length: 30 }, (_, i) => [77, i + 1, 1, i < 3 ? 1 : 2]), many = [{ ...hifz("2026-12-01", 77, 1, 50), mk }, { ...hifz("2026-12-02", 77, 1, 50), mk: [[77, 29, 1, 2], [77, 3, 1, 2]] }], y = period(many, { long: true }).m;
  assert.match(y, /أكثر المواضع حاجة إلى المراجعة:\n   - المرسلات: فتح في الآيات 1 و2 و3، تنبيه في الآيات .*29/); assert.equal(y.match(/المرسلات: (.*)/g).pop().match(/\d+/g).length, 12); assert.doesNotMatch(y, /فتح.*3.*تنبيه في الآيات 3/);
  assert.deepEqual([[1, 0], [2, 0], [3, 0], [1, 1], [9, 2]].map(([pres, abs]) => attT({ pres, abs })), ["حضر حصة واحدة", "حضر الحصتين", "حضر كل الحصص (3)", "حضر 1 من حصتين", "حضر 9 من 11 حصة"]);
  assert.equal(spanT([hifz(T, 78, 21, 30), hifz(T, 78, 1, 20)]), "النبأ 1–30"); assert.equal(spanT([hifz(T, 78, 21, 40), hifz(T, 77, 1, 9)]), "النبأ 21 – المرسلات 9"); assert.equal(spanT([rec(T, {})]), "");
  assert.deepEqual([null, { k: "wait" }, { k: "on" }, { k: "behind", d: -3 }, { k: "ahead", d: 2 }, { k: "done" }].map(planSay), ["", "", "يسير عليها", "متأخر عنها بمقدار 3 صفحات", "متقدم عليها بمقدار صفحتين", "أتمّها"]);
});
test("mushaf map knows what is memorised and when it was last heard", () => {
  const s = { dir: "down", last: { surah: 78, to: 40, size: 5 } }, rs = [hifz(addD(T, -60), 78, 1, 40), rec(addD(T, -2), { rFrom: 112, rTo: 114, gRev: "ممتاز" })], m = mushafMap(s, rs, T);
  assert.equal(m.P.length, 604); assert.equal(m.P[603].d, 2); assert.equal(m.P[581].d, 60); assert.equal(m.P[0].m, 0);
  assert.equal(m.P[pageOf(gid(100, 1)) - 1].d, null, "محفوظ ولم يُسمع منذ بدء التسجيل");
  const f = juzFill(m); assert.ok(f[29] > .95 && f[0] === 0); assert.ok(stale(m)[0].d === null); const r = suggestReview(m, "down"); assert.ok(r.a <= 114 && r.a >= 78 && r.pg > 0);
});
test("repeated stumbles are grouped by word", () => {
  const L = stumbles([{ date: "2026-01-01", mk: [[67, 1, 2, 2], [67, 3, 1, 1]] }, { date: "2026-01-05", mk: [[67, 1, 2, 1]] }]); assert.equal(L.length, 2); assert.deepEqual([L[0].s, L[0].a, L[0].w, L[0].n, L[0].date], [67, 1, 2, 2, "2026-01-05"]);
  assert.equal(absStreak([rec("2026-01-04", { att: "غائب" }), rec("2026-01-05", { att: "غائب" }), rec("2026-01-01", {})]), 2);
});
test("plan track stays inside the plan and its expectation only grows", () => {
  for (let i = 0; i < 25; i++) {
    const { s, plan } = randomStudent(i); s.plan = plan; let was = -1;
    for (let k = -10; k <= 60; k += 10) { const t = planTrack(s, addD(T, k)); assert.ok(t.done >= 0 && t.done <= 1 && t.exp >= was && t.exp <= 1, `student ${i} day ${k}`); was = t.exp; }
  }
});
test("today's plan line names the portion and stops once it is recited", () => {
  const sun = addD(weekStart(T), -14), s = { id: "s", dir: "down", last: {}, plan: { ...planDefaults(), start: sun, pace: 4, hol: [{ a: addD(sun, 7), b: addD(sun, 7), n: "عطلة" }] } };
  const tue = planToday(s, addD(sun, 2)); assert.match(tue.txt, /^\S.* · (صفحة واحدة|1\.\d صفحة)$/); assert.ok(tue.end); assert.equal(planToday({ ...s, last: { surah: tue.end[0], to: tue.end[1] } }, addD(sun, 2)).end, null);
  assert.equal(planToday(s, addD(sun, 1)).txt, "لا تسميع في الخطة هذا اليوم"); assert.equal(planToday(s, addD(sun, 7)).txt, "إجازة: عطلة"); assert.match(planToday(s, addD(sun, -1)).txt, /^تبدأ الخطة/); assert.equal(planToday({ ...s, plan: null }, sun), null);
  assert.equal(planToday(s, addD(sun, 9)).st.k, "behind");
  /* قبل تسميع اليوم لا تُحسب حصته عليه، وبعده تُحسب. والحالة نفسها في كل الشاشات */
  const q = { ...s, plan: { ...s.plan, pace: 12, hol: [] } }, d = addD(sun, 2), at = planToday(q, sun).end, first = rec(sun, { surah: 114, from: 1, surah2: at[0], to: at[1] }), now = { ...q, last: { surah: at[0], to: at[1] } };
  assert.equal(planNow(now, [first], d).k, "on"); assert.equal(planStatus(now, [first], d).k, "behind"); assert.equal(planNow(now, [first], d).k, planToday(now, d).st.k);
  assert.equal(planNow(now, [first, rec(d, { rFrom: 114, rTo: 114 })], d).k, "behind");
});
test("Arabic counting forms and class days", () => {
  assert.deepEqual([1, 2, 3, 10, 11, 99, 100, 103].map(stT), ["طالب واحد", "طالبان", "3 طلاب", "10 طلاب", "11 طالباً", "99 طالباً", "100 طالب", "103 طلاب"]); assert.equal(stG(2), "طالبين");
  assert.deepEqual([0, 1, 2, 5, 12, 14, 35, 60, 90].map(agoT), ["اليوم", "أمس", "قبل يومين", "قبل 5 أيام", "قبل 12 يوماً", "قبل أسبوعين", "قبل 5 أسابيع", "قبل شهرين", "قبل 3 أشهر"]);
  assert.deepEqual([.04, .84, 1.02, 2, 3, 3.5, 12].map(pgT), ["0 صفحة", "0.8 صفحة", "صفحة واحدة", "صفحتان", "3 صفحات", "3.5 صفحة", "12 صفحة"]); assert.equal(pgG(2), "صفحتين"); assert.deepEqual([1, 2, 7, 11].map(ayT), ["آية واحدة", "آيتان", "7 آيات", "11 آية"]);
  assert.deepEqual([1, 2, 2.5, 3, 12].map(jzT), ["جزء واحد", "جزآن", "2.5 جزء", "3 أجزاء", "12 جزءاً"]); assert.equal(jzG(2), "جزأين");
  assert.equal(nT(1.5, ["صفحة", "صفحتان", "صفحات", "صفحة"]), "1.5 صفحة"); for (let i = 0; i < 7; i++) assert.ok(isCls(snap(addD(T, i), 1)) && isCls(snap(addD(T, i), -1))); assert.match(hijri("2026-12-23"), /1448/);
});
test("Quran text is intact", () => {
  const t = fs.readFileSync(new URL("../public/data/mushaf.txt", import.meta.url), "utf8"), P = t.split("\n\n");
  assert.equal(P.length, 604); assert.equal(t.split("۝").length - 1, 6236); assert.equal(SA.reduce((a, b) => a + b, 0), 6236); assert.equal(SN.length, 114); assert.equal(PS.length, 605);
  /* أي تغيير في النص، ولو بحركة واحدة، يغيّر البصمة. وترتيب الكلمات فيه هو ما تشير إليه علامات التسميع المحفوظة */
  assert.equal(crypto.createHash("sha256").update(t).digest("hex"), "f810dd61d19025c5040d542e43d37e6ab577dae5cda322215719ef8dbfa2cb45");
});
test("pull request previews build, and never on the teachers' database", () => {
  const cfg = JSON.parse(fs.readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
  assert.ok(cfg.previews, "من دون previews يفشل فحص Cloudflare على كل طلب دمج"); for (const d of cfg.d1_databases) assert.ok(!JSON.stringify(cfg.previews).includes(d.database_id));
});
test("the offline copy lists every file the app loads", () => {
  const pub = new URL("../public/", import.meta.url), sw = fs.readFileSync(new URL("sw.js", pub), "utf8"), SHELL = new Function(sw.slice(sw.indexOf("const SHELL"), sw.indexOf("const url")) + "return SHELL")();
  SHELL.filter(f => f !== "./").forEach(f => assert.ok(fs.existsSync(new URL(f, pub)), f + " غير موجود"));
  for (const d of ["js", "css", "fonts", "data"]) for (const f of fs.readdirSync(new URL(d + "/", pub))) if (!/^(OFL|LICENSE|README)/i.test(f)) assert.ok(SHELL.includes(d + "/" + f), `${d}/${f} غير مذكور في sw.js`);
});
