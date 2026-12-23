import { SA } from "../public/js/quran.js";
import { ymd, addD, isCls } from "../public/js/dates.js";
import { GR } from "../public/js/records.js";
/* مولّد أرقام ثابت البذرة */
export const rng = seed => { let a = (seed + 1) * 0x9e3779b1 >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export function randomStudent(seed) {
  const R = rng(seed), I = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[I(0, a.length - 1)];
  const dir = R() < .3 ? "up" : "down", s = { id: "s" + seed, name: "طالب " + seed, dir, hid: "t1", mode: "hifz", last: {} };
  let su = dir === "up" ? I(1, 20) : I(60, 114), ay = 1, d = addD(ymd(new Date()), -I(30, 200)); const now = ymd(new Date()), rs = [];
  for (; d <= now; d = addD(d, 1)) {
    if (!isCls(d) || R() < .08) continue;
    const e = { sid: s.id, name: s.name, date: d, hid: "t1", att: R() < .1 ? "غائب" : R() < .1 ? "عن بعد" : R() < .03 ? "مستأذن" : "حاضر", mode: "hifz" };
    if (e.att !== "غائب") {
      if (R() < .85) {
        const n = I(2, 25); let b = su, to = ay + n - 1;
        if (to > SA[su - 1]) { if (R() < .5) to = SA[su - 1]; else { b = Math.min(114, Math.max(1, su + (dir === "up" ? 1 : -1))); to = b === su ? SA[su - 1] : Math.min(SA[b - 1], 5); } }
        Object.assign(e, { surah: su, from: ay, surah2: b, to, gNew: pick(GR) });
        su = b; ay = to + 1; if (ay > SA[su - 1]) { su = Math.min(114, Math.max(1, su + (dir === "up" ? 1 : -1))); ay = 1; }
      }
      if (R() < .5) Object.assign(e, { rFrom: I(78, 100), rTo: I(101, 114), gRev: pick(GR) });
      if (R() < .06) { const sc = I(40, 100); e.ex = [{ j: pick([30, 29, 28, 101]), sc, ok: sc >= 60 }]; }
      if (R() < .05) e.note = "ملاحظة";
    }
    rs.push(e);
  }
  const w = [...rs].reverse().find(e => e.surah); if (w) s.last = { surah: w.surah2, to: w.to, size: 5 };
  const plan = { dir, sS: dir === "up" ? 2 : 114, sA: 1, start: addD(now, -I(5, 120)), goalN: I(1, 6), goalU: "juz", deadline: addD(now, I(60, 400)), pace: I(2, 9), paceU: R() < .7 ? "week" : "day",
    mem: [1, 1, 1, 1, 1, I(0, 1), 1], cls: [1, 0, 1, 1, 0, 0, 0], hol: R() < .4 ? [{ a: addD(now, -10), b: addD(now, -4), n: "إجازة" }] : [], bJ: I(0, 10), bL: I(0, 14), pre: 0 };
  return { s, rs, plan };
}
