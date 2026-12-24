import test from "node:test";
import assert from "node:assert/strict";
import { handleApi } from "../src/api.js";
import { fakeD1 } from "./d1.mjs";

const mk = () => {
  const env = { DB: fakeD1(), ADMIN_CODE: "adm", JOIN_CODE: "join" };
  const call = async (token, method, path, body) => {
    const u = new URL("http://x/api/" + path);
    const r = await handleApi(new Request(u, { method, headers: token ? { authorization: "Bearer " + token } : {}, body: body && JSON.stringify(body) }), env, u.pathname.slice(5).split("/").filter(Boolean));
    return { s: r.status, j: await r.json() };
  };
  const reg = async (name, code = "join") => (await call(null, "POST", "register", { name, code })).j;
  return { env, call, reg };
};
const rec = (sid, date, hid, x = {}) => ({ sid, date, rec: { sid, date, hid, name: "ط", mode: "hifz", att: "حاضر", t: 1, ...x }, t: 1 });
const setup = async () => {
  const m = mk(), a = await m.reg("مشرف", "adm"), t1 = await m.reg("أ"), t2 = await m.reg("ب");
  for (const [id, t] of [["s1", t1], ["s2", t2]]) await m.call(t.token, "PUT", "doc?p=students/" + id, { name: id, hid: t.tid, mode: "hifz", order: 1 });
  const S = async id => (await m.call(a.token, "GET", "doc?p=students/" + id)).j.data;
  return { ...m, a, t1, t2, S };
};

test("saving, editing an old day and deleting keep the student's position right", async () => {
  const { call, t1, S } = await setup();
  const save = async (d, x) => assert.equal((await call(t1.token, "POST", "recs", { items: [rec("s1", d, t1.tid, x)] })).s, 200);
  await save("2026-12-20", { surah: 78, from: 1, surah2: 78, to: 10, gNew: "جيد" });
  await save("2026-12-22", { surah: 78, from: 11, surah2: 78, to: 20, gNew: "جيد" });
  assert.deepEqual((await S("s1")).last, { surah: 78, to: 20, size: 10 });
  await save("2026-12-20", { surah: 78, from: 1, surah2: 78, to: 8, gNew: "جيد" });       // تعديل يوم قديم
  assert.equal((await S("s1")).last.to, 20);
  await call(t1.token, "POST", "recs", { items: [{ sid: "s1", date: "2026-12-22", rec: null, t: 2 }] });
  assert.equal((await S("s1")).last.to, 8);
  await call(t1.token, "POST", "recs", { items: [{ sid: "s1", date: "2026-12-20", rec: null, t: 2 }] });
  assert.equal((await S("s1")).last.surah, undefined);
});
test("a passage graded «يعاد» is kept to repeat until it passes", async () => {
  const { call, t1, S } = await setup(), P = { surah: 78, from: 1, surah2: 78, to: 10 }, save = (d, x) => call(t1.token, "POST", "recs", { items: [rec("s1", d, t1.tid, x)] });
  const r = await save("2026-12-20", { ...P, gNew: "يعاد" }); assert.equal(r.s, 200); assert.deepEqual((await S("s1")).last.redo, P);
  await save("2026-12-21", { att: "غائب" }); assert.deepEqual((await S("s1")).last.redo, P, "الغياب لا يُسقط الإعادة");
  await save("2026-12-22", { ...P, gNew: "جيد" }); assert.equal((await S("s1")).last.redo, undefined);
});
test("a queued offline save never overwrites a newer record", async () => {
  const { call, t1 } = await setup();
  await call(t1.token, "POST", "recs", { items: [rec("s1", "2026-12-22", t1.tid, { t: 50, note: "new" })] });
  const r = await call(t1.token, "POST", "recs", { items: [{ ...rec("s1", "2026-12-22", t1.tid, { t: 10, note: "old" }), t: 10, queued: true }] });
  assert.equal(r.j.items[0].stale, true); assert.equal(r.j.items[0].rec.note, "new");
});
test("a teacher cannot write another halaqa's records by any route", async () => {
  const { call, a, t1, t2 } = await setup();
  await call(t2.token, "POST", "recs", { items: [rec("s2", "2026-12-22", t2.tid, { note: "mine" })] });
  assert.equal((await call(t1.token, "POST", "recs", { items: [rec("s2", "2026-12-22", t1.tid)] })).s, 403);
  assert.equal((await call(t1.token, "POST", "recs", { items: [rec("s2", "2026-12-23", t1.tid)] })).s, 403);
  assert.equal((await call(t1.token, "PUT", "doc?p=recs/s2_2026-12-23", rec("s2", "2026-12-23", t1.tid).rec)).s, 403);
  assert.equal((await call(t1.token, "PUT", "doc?p=recs/s1_2026-12-23", rec("s2", "2026-12-23", t1.tid).rec)).s, 403);
  await call(t1.token, "POST", "import", { app: "halaqa", v: 2, data: { "recs/x": { sid: "s2", date: "2026-12-22", note: "forged" }, "recs/y": { sid: "s1", date: "2026-12-21", note: "ok" } } });
  assert.equal((await call(a.token, "GET", "doc?p=recs/s2_2026-12-22")).j.data.note, "mine");
  assert.equal((await call(a.token, "GET", "doc?p=recs/s1_2026-12-21")).j.data.note, "ok");
  assert.equal((await call(t1.token, "POST", "order", { ids: ["s1", "s2"] })).s, 403);
});
test("a full batch stays under D1's 50 queries per request", async () => {
  const { env, call, t1 } = await setup(); const ids = [];
  for (let i = 0; i < 10; i++) { ids.push("b" + i); await call(t1.token, "PUT", "doc?p=students/b" + i, { name: "b" + i, hid: t1.tid, order: i }); }
  env.DB.queries = 0;
  const r = await call(t1.token, "POST", "recs", { items: ids.map(i => rec(i, "2026-12-22", t1.tid, { surah: 114, from: 1, surah2: 114, to: 6, gNew: "جيد" })) });
  assert.equal(r.s, 200); assert.ok(env.DB.queries < 50, String(env.DB.queries));
});
test("collections page past the limit, internal paths stay hidden", async () => {
  const { call, a } = await setup();
  const p1 = (await call(a.token, "GET", "coll?p=students&limit=1")).j; assert.equal(p1.docs.length, 1); assert.equal(p1.next, "s1");
  const p2 = (await call(a.token, "GET", "coll?p=students&limit=1&after=s1")).j; assert.equal(p2.docs[0].id, "s2"); assert.equal(p2.next, null);
  assert.equal((await call(a.token, "GET", "coll?p=_rl")).s, 400);
});
test("wrong codes are throttled, students keep their numbers", async () => {
  const { call, S } = await setup(), n = (await S("s1")).num;
  for (let i = 0; i < 10; i++) assert.equal((await call(null, "POST", "register", { name: "x", code: "no" + i })).s, 403);
  assert.equal((await call(null, "POST", "register", { name: "x", code: "join" })).s, 429);
  assert.equal(n, 1);
});
test("reordering writes a clean sequence", async () => {
  const { call, t1, S } = await setup();
  await call(t1.token, "PUT", "doc?p=students/s3", { name: "s3", hid: t1.tid, order: 1 });
  assert.equal((await call(t1.token, "POST", "order", { ids: ["s3", "s1"] })).s, 200);
  assert.deepEqual([(await S("s3")).order, (await S("s1")).order], [1, 2]);
});
