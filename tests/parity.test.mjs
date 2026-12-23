// يقارن المنطق المستخرج في الوحدات بالمنطق الأصلي (نسخة ما قبل إعادة التصميم) على بيانات عشوائية ثابتة البذرة
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as Q from "../public/js/quran.js";
import * as R from "../public/js/records.js";
import * as P from "../public/js/planner.js";
import { ymd } from "../public/js/dates.js";
import { randomStudent } from "./helpers.mjs";

const file = new URL("./fixtures/legacy-logic.js", import.meta.url);
const old = vm.runInNewContext(fs.readFileSync(file, "utf8"), { console, Intl, Date, Math, Object, JSON });

test("page arithmetic and coverage match the original", () => {
  for (let i = 0; i < 300; i++) {
    const { s, rs } = randomStudent(i);
    // فرق 0.1 ممكن عند حدّ التقريب فقط
    assert.ok(Math.abs(R.cov(s, rs) - old.cov(s, rs)) < .11, "cov " + i);
    for (const e of rs) {
      // الآية الواحدة صارت «آية 5» بدل «5–5» في النصوص، لا في ملفات Excel
      assert.equal(R.summary(e), old.summary(e).replace(/ (\d+)–\1(?!\d)/, " آية $1"));
      assert.deepEqual(R.recCols(e), [...old.recCols(e)]);
      if (e.surah) { const b = e.surah2; assert.equal(Q.spg(e.surah, e.from, b, e.to), old.spg(e.surah, e.from, b, e.to)); assert.equal(Q.cnt(e.surah, e.from, b, e.to), old.cnt(e.surah, e.from, b, e.to)); }
    }
  }
});
test("averages, weekly stats and exams match the original", () => {
  for (let i = 0; i < 300; i++) {
    const { rs } = randomStudent(i), d = [...rs].sort((a, b) => a.date < b.date ? 1 : -1);
    assert.equal(R.wAvg(R.gOf(d), true), old.wAvg(old.gOf(d), true));
    assert.equal(R.wAvg(R.gOf(d)), old.wAvg(old.gOf(d)));
    const a = R.wkStats(d), b = old.wkStats(d);
    for (const k of ["n", "act", "pg", "avg", "avgAy", "per", "avg4", "n4", "rate"]) assert.equal(a[k], b[k], k);
    assert.equal(R.exStats(d).avg, old.exStats(d).avg);
  }
});
test("plan simulation, status and pace match the original", () => {
  for (let i = 0; i < 40; i++) {
    const { s, rs, plan } = randomStudent(i); s.plan = plan;
    const at = ymd(new Date());
    const a = P.planStatus(s, rs, at), b = old.planStatus(s, rs, at);
    assert.equal(JSON.stringify(a), JSON.stringify(b).replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)), "status " + i);
    const r = P.simulate({ ...P.planDefaults(), ...plan }), o = old.simulate(plan);
    assert.equal(r.end, o.end); assert.equal(r.gI, o.gI); assert.equal(r.days.length, o.days.length); assert.equal(JSON.stringify(r.ev), JSON.stringify(o.ev));
  }
  for (let i = 0; i < 4; i++) { const { plan } = randomStudent(i); assert.equal(P.needPace({ ...P.planDefaults(), ...plan }), old.needPace(plan)); }
});
