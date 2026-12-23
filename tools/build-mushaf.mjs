// يبني public/data/mushaf.txt من بيانات @quran.ws/text (نص مجمع الملك فهد، مصحف حفص، إصدار 2026)
// الاستعمال:  npm i --prefix /tmp/q @quran.ws/text@0.1.0  &&  node tools/build-mushaf.mjs /tmp/q/node_modules/@quran.ws/text/data
//
// الصيغة: كل سطر في الملف = سطر في صفحة المصحف، والكلمات مفصولة بمسافة، والصفحات (604) مفصولة بسطر فارغ.
// علامات الوقف ملصقة بكلمتها، و ۝ في آخر الكلمة = نهاية آية (الرقم يحسبه التطبيق).
import fs from "node:fs";
import crypto from "node:crypto";
const dir = process.argv[2];
if (!dir) { console.error("usage: node tools/build-mushaf.mjs <data dir>"); process.exit(1); }
const d = JSON.parse(fs.readFileSync(dir + "/hafs.json", "utf8"));
const W = d.words.slice();
const before = {}, after = {};
for (const [w, t] of d.marks) { const m = d.mark_types[t]; const o = m.side === "before" ? before : after; o[w] = (o[w] || "") + m.sign; }
const word = i => (before[i] ? before[i] + "\u00a0" : "") + W[i] + (after[i] || "");
const ayahEnd = new Set(d.ayah_starts.slice(1).map(x => x - 1)); ayahEnd.add(W.length - 1);
const lineStart = new Set(d.line_starts), pageStart = new Set(d.page_starts);
let out = "";
for (let i = 0; i < W.length; i++) {
  if (i) out += pageStart.has(i) ? "\n\n" : lineStart.has(i) ? "\n" : " ";
  out += word(i) + (ayahEnd.has(i) ? "۝" : "");
}
const pages = out.split("\n\n").length, ayahs = (out.match(/۝/g) || []).length;
if (pages !== 604 || ayahs !== 6236) throw new Error(`unexpected shape: ${pages} pages, ${ayahs} ayahs`);
fs.writeFileSync("public/data/mushaf.txt", out);
fs.copyFileSync(dir + "/UthmanicHafs-v-3.0.ttf", "public/fonts/UthmanicHafs-v3.ttf");
console.log(`mushaf.txt: ${W.length} words, sha256 ${crypto.createHash("sha256").update(out).digest("hex")}`);
