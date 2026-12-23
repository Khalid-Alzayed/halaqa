// غلاف صغير يحاكي واجهة D1 فوق node:sqlite، لتشغيل src/api.js كما هو في الاختبارات
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
export function fakeD1() {
  const db = new DatabaseSync(":memory:"); db.exec(fs.readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const o = { queries: 0 };
  o.prepare = sql => { let args = []; const st = { bind: (...a) => { args = a; return st; },
    first: async () => { o.queries++; return db.prepare(sql).get(...args) || null; },
    all: async () => { o.queries++; return { results: db.prepare(sql).all(...args) }; },
    run: async () => { o.queries++; return db.prepare(sql).run(...args); } }; return st; };
  o.batch = async list => { db.exec("BEGIN"); try { for (const s of list) await s.run(); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } };
  return o;
}
