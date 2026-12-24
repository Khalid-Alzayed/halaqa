// API حَلَقة — Cloudflare Worker + D1 (binding اسمه DB)
// المتغيرات المطلوبة: JOIN_CODE (رمز المعلمين) و ADMIN_CODE (رمز المشرف)
//
// نموذج البيانات (v2):
//   teachers/<tid>          { name, legacy, t }                      — كل معلم = حلقة
//   students/<sid>          { name, num, hid, order, mode, last, archived?, moves[] }
//                           hid = رقم المعلم (الحلقة) الحالية للطالب، num = رقم الطالب الدائم
//   recs/<sid>_<date>       { sid, date, hid, name, mode, att, ..., note? }  — سجل يوم واحد لطالب واحد
//                           mk[] = علامات التسميع [سورة، آية، كلمة، النوع: 1 فتح / 2 تنبيه]
//   meta/migrated           { at }                                    — علامة ترحيل البيانات القديمة
//   meta/weights            { ex, nw, rv }                            — أوزان المتوسط العام
//   _rl/<ip-hash>           { n, t }                                  — محاولات الرموز الخاطئة (داخلي، لا يُقرأ من المتصفح)
// المسارات القديمة (studs/, days/, h/<tid>/...) تبقى للقراءة فقط وتُرحَّل تلقائياً.

import { deriveLast } from "../public/js/records.js";

const J = (d, s = 200) => new Response(JSON.stringify(d), {
  status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const SEG = /^[A-Za-z0-9_\-.~:@+]{1,200}$/;
const FIELD = /^[A-Za-z]{1,20}$/;
const okPath = (p, even) => { const a = p.split("/");
  return p.length <= 1000 && a.length <= 16 && a.every(s => SEG.test(s) && s !== "." && s !== "..") && (a.length % 2 === 0) === even; };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); };
const same = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const clone = o => JSON.parse(JSON.stringify(o));
const merge = (a, b) => { for (const k in b) { if (isObj(b[k]) && isObj(a[k])) merge(a[k], b[k]); else a[k] = b[k]; } return a; };
const MAX = 256 * 1024;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/* المسارات التي تبدأ بـ _ داخلية */
const hidden = p => p.startsWith("_");
/* تاريخ اليوم بتوقيت الرياض، لا بتوقيت الخادم */
const localDay = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const RL_MAX = 10, RL_MS = 15 * 60e3;

async function body(req) {
  const t = await req.text();
  if (t.length > MAX) throw { status: 413 };
  const d = JSON.parse(t);
  if (!isObj(d)) throw { status: 400 };
  return d;
}

export async function handleApi(request, env, parts) {
  const db = env.DB;
  const put = (p, d) => db.prepare(
    "INSERT INTO docs(path,parent,date,data,updated) VALUES(?,?,?,?,?) " +
    "ON CONFLICT(path) DO UPDATE SET data=excluded.data,date=excluded.date,updated=excluded.updated")
    .bind(p, p.split("/").slice(0, -1).join("/"), typeof d.date === "string" ? d.date : null, JSON.stringify(d), Date.now());
  const putNew = (p, d) => db.prepare(
    "INSERT OR IGNORE INTO docs(path,parent,date,data,updated) VALUES(?,?,?,?,?)")
    .bind(p, p.split("/").slice(0, -1).join("/"), typeof d.date === "string" ? d.date : null, JSON.stringify(d), Date.now());
  const getDoc = async p => { const r = await db.prepare("SELECT data FROM docs WHERE path=?").bind(p).first(); return r ? JSON.parse(r.data) : null; };
  const listDocs = async parent => (await db.prepare("SELECT path,data FROM docs WHERE parent=?").bind(parent).all()).results
    .map(r => ({ id: r.path.split("/").pop(), data: JSON.parse(r.data) }));
  const nextNum = async () => {
    const r = await db.prepare("SELECT MAX(CAST(json_extract(data,'$.num') AS INTEGER)) AS m FROM docs WHERE parent='students'").first();
    return (r && r.m ? r.m : 0) + 1;
  };
  /* السجل يخص صاحبه: المسار = <sid>_<date>، والمعلم يكتب لطلاب حلقته أو يعدّل سجلاً كتبه في حلقته */
  let me = null;
  const recAllowed = async (id, old, next, student) => {
    if (next && (next.hid !== me || id !== next.sid + "_" + next.date)) return false;
    if (old) return old.hid === me;
    const s = student || await getDoc("students/" + id.slice(0, -11));
    return !!s && s.hid === me;
  };
  const route = parts.join("/");
  const url = new URL(request.url), m = request.method;
  try {
    if (!db) return J({ error: "no_db" }, 500);

    // تسجيل معلم جديد
    if (route === "register" && m === "POST") {
      const { name, code } = await body(request);
      const n = String(name || "").trim().slice(0, 60);
      if (!n) return J({ error: "name" }, 400);
      /* حماية من تخمين الرموز: 10 محاولات خاطئة لكل عنوان خلال ربع ساعة */
      const rl = "_rl/" + (await sha("rl:" + (request.headers.get("cf-connecting-ip") || "local"))).slice(0, 32);
      const tries = await getDoc(rl), live = tries && Date.now() - tries.t < RL_MS;
      if (live && tries.n >= RL_MAX) return J({ error: "slow_down" }, 429);
      const admin = !!env.ADMIN_CODE && same(String(code || ""), env.ADMIN_CODE);
      if (!admin && !(env.JOIN_CODE && same(String(code || ""), env.JOIN_CODE))) {
        await put(rl, live ? { n: tries.n + 1, t: tries.t } : { n: 1, t: Date.now() }).run();
        return J({ error: "code" }, 403);
      }
      const tid = "t" + rnd(8), token = rnd(24);
      await db.batch([
        db.prepare("INSERT INTO auth(token_hash,tid,admin,created) VALUES(?,?,?,?)").bind(await sha(token), tid, admin ? 1 : 0, Date.now()),
        put("teachers/" + tid, { name: n, legacy: false, t: Date.now() }),
      ]);
      return J({ token, tid, admin });
    }

    // التحقق من الرمز
    const h = request.headers.get("authorization") || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    const u = token && await db.prepare("SELECT tid,admin FROM auth WHERE token_hash=?").bind(await sha(token)).first();
    if (!u) return J({ error: "auth" }, 401);
    const isAdmin = u.admin === 1; me = u.tid;

    if (route === "me") return J({ tid: u.tid, admin: isAdmin });

    if (route === "doc") {
      const p = url.searchParams.get("p") || "";
      if (!okPath(p, true) || hidden(p)) return J({ error: "path" }, 400);
      if (m === "GET") { const d = await getDoc(p); return J({ exists: !!d, data: d }); }

      const top = p.split("/")[0];
      const old = await getDoc(p);
      let next = null;
      if (m === "PUT") next = await body(request);
      else if (m === "PATCH") { if (!old) return J({ error: "missing" }, 400); next = merge(clone(old), await body(request)); }
      else if (m !== "DELETE") return J({ error: "method" }, 405);

      // الصلاحيات
      if (!isAdmin) {
        if (top === "teachers") {
          if (p !== "teachers/" + u.tid || m === "DELETE" || !old) return J({ error: "forbidden" }, 403);
          const nm = String(next.name || "").trim().slice(0, 60);
          if (!nm) return J({ error: "name" }, 400);
          next = { ...old, name: nm };                                            // المعلم يغيّر اسمه فقط
        }
        else if (top === "students") {
          if (m === "DELETE") return J({ error: "forbidden" }, 403);            // الطلاب لا يُحذفون، يُؤرشفون
          if (old && old.hid !== u.tid) return J({ error: "forbidden" }, 403);
          if (next.hid !== u.tid) return J({ error: "forbidden" }, 403);         // النقل عبر /api/move فقط
          if (old && old.num !== undefined) next.num = old.num;                  // رقم الطالب ثابت
          if (old && old.moves) next.moves = old.moves;
        }
        else if (top === "recs") {
          if (!(await recAllowed(p.slice(5), old, next))) return J({ error: "forbidden" }, 403);
        }
        else if (!p.startsWith("h/" + u.tid + "/")) return J({ error: "forbidden" }, 403);
      }
      if (top === "students" && next) {
        if (old && old.num !== undefined) next.num = old.num;
        else next.num = await nextNum();                                       // الخادم يعطي الرقم، لا المتصفح
      }
      if (m === "DELETE") { await db.prepare("DELETE FROM docs WHERE path=?").bind(p).run(); return J({ ok: 1 }); }
      await put(p, next).run();
      return J({ ok: 1 });
    }

    if (route === "coll" && m === "GET") {
      const p = url.searchParams.get("p") || "";
      if (!okPath(p, false) || hidden(p)) return J({ error: "path" }, 400);
      let q = "SELECT path,data FROM docs WHERE parent=?"; const b = [p];
      const gte = url.searchParams.get("gte"), lte = url.searchParams.get("lte");
      if (gte) { q += " AND date>=?"; b.push(gte); }
      if (lte) { q += " AND date<=?"; b.push(lte); }
      for (const e of url.searchParams.getAll("eq").slice(0, 3)) {
        const i = e.indexOf(":"); const f = e.slice(0, i), v = e.slice(i + 1);
        if (i < 1 || !FIELD.test(f)) return J({ error: "filter" }, 400);
        q += " AND json_extract(data, ?) = ?"; b.push("$." + f, v);
      }
      /* صفحات: next = آخر مسار في الصفحة، يُرسل في after لطلب ما بعده. بدونها كانت القائمة تُقص بصمت عند 20000 */
      const after = url.searchParams.get("after"), lim = Math.min(20000, Math.max(1, parseInt(url.searchParams.get("limit"), 10) || 20000));
      if (after) { q += " AND path>?"; b.push(p + "/" + after); }
      const { results } = await db.prepare(q + " ORDER BY path LIMIT " + (lim + 1)).bind(...b).all();
      const page = results.slice(0, lim), docs = page.map(r => ({ id: r.path.split("/").pop(), data: JSON.parse(r.data) }));
      return J({ docs, next: results.length > lim ? docs[docs.length - 1].id : null });
    }

    // حفظ/حذف سجلات يوم (حتى 10 في الطلب) مع اشتقاق موضع كل طالب من أحدث سجلاته، في عملية واحدة.
    // العنصر: { sid, date, rec | null, t, queued? } — queued = أُرسل متأخراً بعد انقطاع، فلا يكتب فوق سجل أحدث منه
    if (route === "recs" && m === "POST") {
      const { items } = await body(request);
      if (!Array.isArray(items) || !items.length || items.length > 10) return J({ error: "items" }, 400);
      const ok = items.every(x => isObj(x) && SEG.test(String(x.sid || "")) && DATE.test(String(x.date || "")) && (x.rec === null || isObj(x.rec)));
      if (!ok || new Set(items.map(x => x.sid)).size !== items.length) return J({ error: "items" }, 400);
      const many = async paths => Object.fromEntries((await db.prepare("SELECT path,data FROM docs WHERE path IN (" + paths.map(() => "?").join(",") + ")").bind(...paths).all()).results
        .map(r => [r.path, JSON.parse(r.data)]));
      const have = await many(items.flatMap(x => ["students/" + x.sid, "recs/" + x.sid + "_" + x.date]));
      const st = [], out = [];
      for (const x of items) {
        const id = x.sid + "_" + x.date, s = have["students/" + x.sid], old = have["recs/" + id] || null;
        const next = x.rec && { ...x.rec, sid: x.sid, date: x.date };
        if (!s) return J({ error: "no_student", sid: x.sid }, 404);
        if (!isAdmin && !(await recAllowed(id, old, next, s))) return J({ error: "forbidden", sid: x.sid }, 403);
        if (x.queued && old && (old.t || 0) > (x.t || 0)) { out.push({ sid: x.sid, date: x.date, stale: true, rec: old }); continue; }
        const near = (await db.prepare("SELECT data FROM docs WHERE parent='recs' AND path>=? AND path<? ORDER BY date DESC LIMIT 80")
          .bind("recs/" + x.sid + "_", "recs/" + x.sid + "_~").all()).results.map(r => JSON.parse(r.data)).filter(e => e.sid === x.sid && e.date !== x.date);
        if (next) near.push(next);
        const newest = near.reduce((a, e) => !a || e.date > a.date ? e : a, null);
        const last = deriveLast(s.last, near, s.base, next ? null : old), mode = next && newest === next ? next.mode || s.mode : s.mode;
        st.push(next ? put("recs/" + id, next) : db.prepare("DELETE FROM docs WHERE path=?").bind("recs/" + id));
        if (JSON.stringify(last) !== JSON.stringify(s.last || {}) || mode !== s.mode) st.push(put("students/" + x.sid, { ...s, last, mode }));
        out.push({ sid: x.sid, date: x.date, ok: 1, student: { last, mode } });
      }
      if (st.length) await db.batch(st);
      return J({ items: out });
    }

    // ترتيب طلاب الحلقة دفعة واحدة
    if (route === "order" && m === "POST") {
      const { ids } = await body(request);
      if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(x => SEG.test(String(x)))) return J({ error: "bad" }, 400);
      const cur = (await listDocs("students")).filter(s => ids.includes(s.id));
      if (cur.length !== new Set(ids).size || (!isAdmin && cur.some(s => s.data.hid !== u.tid))) return J({ error: "forbidden" }, 403);
      const st = cur.map(s => [s, ids.indexOf(s.id) + 1]).filter(([s, o]) => s.data.order !== o).map(([s, o]) => put("students/" + s.id, { ...s.data, order: o }));
      for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
      return J({ ok: 1 });
    }

    // نقل طالب إلى حلقة أخرى — المشرف، أو المعلم الحالي للطالب
    if (route === "move" && m === "POST") {
      const { sid, to } = await body(request);
      if (!SEG.test(String(sid || "")) || !SEG.test(String(to || ""))) return J({ error: "bad" }, 400);
      const s = await getDoc("students/" + sid);
      if (!s) return J({ error: "no_student" }, 404);
      if (!isAdmin && s.hid !== u.tid) return J({ error: "forbidden" }, 403);
      if (!await getDoc("teachers/" + to)) return J({ error: "no_halaqa" }, 404);
      if (s.hid === to) return J({ ok: 1 });
      const at = localDay();
      s.moves = [...(Array.isArray(s.moves) ? s.moves : []), { from: s.hid, to, at, by: u.tid }];
      s.hid = to; s.order = Date.now(); delete s.archived;
      await put("students/" + sid, s).run();
      return J({ ok: 1 });
    }

    // إدارة الحلقات (المشرف)
    if (route.startsWith("halaqa/") && m === "POST") {
      if (!isAdmin) return J({ error: "forbidden" }, 403);
      const a = await body(request), tid = String(a.tid || "");
      if (!SEG.test(tid)) return J({ error: "bad" }, 400);
      const t = await getDoc("teachers/" + tid);
      if (!t) return J({ error: "no_halaqa" }, 404);
      const studentsOf = async id => (await db.prepare("SELECT path,data FROM docs WHERE parent='students' AND json_extract(data,'$.hid')=?").bind(id).all()).results
        .map(r => ({ id: r.path.split("/").pop(), data: JSON.parse(r.data) }));
      const moveAll = async (from, to) => {
        const at = localDay(), st = [];
        for (const s of await studentsOf(from)) {
          const d = s.data; d.moves = [...(Array.isArray(d.moves) ? d.moves : []), { from, to, at, by: u.tid }];
          d.hid = to; d.order = (d.order || 0) + Date.now(); st.push(put("students/" + s.id, d));
        }
        for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
        return st.length;
      };
      const sub = route.slice(7);

      if (sub === "rename") {
        const nm = String(a.name || "").trim().slice(0, 60);
        if (!nm) return J({ error: "name" }, 400);
        await put("teachers/" + tid, { ...t, name: nm }).run(); return J({ ok: 1 });
      }
      if (sub === "moveall") {
        const to = String(a.to || "");
        const tt = SEG.test(to) && to !== tid && await getDoc("teachers/" + to);
        if (!tt || tt.deleted) return J({ error: "no_target" }, 400);
        return J({ moved: await moveAll(tid, to) });
      }
      if (sub === "token") {                                                      // رمز دخول جديد (يلغي الرموز القديمة)
        if (t.deleted) return J({ error: "deleted" }, 400);
        if (tid === u.tid) return J({ error: "self" }, 400);
        const wa = await db.prepare("SELECT MAX(admin) AS a FROM auth WHERE tid=?").bind(tid).first();
        const token = rnd(24);
        await db.batch([
          db.prepare("DELETE FROM auth WHERE tid=?").bind(tid),
          db.prepare("INSERT INTO auth(token_hash,tid,admin,created) VALUES(?,?,?,?)").bind(await sha(token), tid, wa && wa.a === 1 ? 1 : 0, Date.now()),
        ]);
        return J({ token });
      }
      if (sub === "delete") {                                                     // حذف ناعم: الاسم والسجلات تبقى للتاريخ
        if (tid === u.tid) return J({ error: "self" }, 400);
        const active = (await studentsOf(tid)).filter(s => !s.data.archived);
        let moved = 0, archivedN = 0;
        if (active.length) {
          if (a.moveTo) {
            const tt = SEG.test(String(a.moveTo)) && a.moveTo !== tid && await getDoc("teachers/" + a.moveTo);
            if (!tt || tt.deleted) return J({ error: "no_target" }, 400);
            moved = await moveAll(tid, a.moveTo);
          } else if (a.archive === true) {
            const st = active.map(s => put("students/" + s.id, { ...s.data, archived: true }));
            for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
            archivedN = st.length;
          } else return J({ error: "has_students", count: active.length }, 409);
        }
        await db.batch([
          put("teachers/" + tid, { ...t, deleted: true, deletedAt: Date.now() }),
          db.prepare("DELETE FROM auth WHERE tid=?").bind(tid),
        ]);
        return J({ ok: 1, moved, archived: archivedN });
      }
      if (sub === "restore") {
        await put("teachers/" + tid, { ...t, deleted: false }).run(); return J({ ok: 1 });
      }
      return J({ error: "not_found" }, 404);
    }

    // ترحيل البيانات القديمة (مرة واحدة، المشرف فقط)
    if (route === "migrate" && m === "POST") {
      if (!isAdmin) return J({ error: "forbidden" }, 403);
      if (await getDoc("meta/migrated")) return J({ migrated: false });
      const teachers = await listDocs("teachers");
      let num = await nextNum(), ns = 0, nr = 0; const st = [];
      for (const t of teachers) {
        const base = t.data.legacy ? "" : "h/" + t.id + "/";
        for (const s of await listDocs(base + "studs")) {
          st.push(putNew("students/" + s.id, { ...s.data, hid: t.id, num: num++ })); ns++;
        }
        for (const d of await listDocs(base + "days")) {
          const en = isObj(d.data.entries) ? d.data.entries : {};
          for (const sid in en) { if (!SEG.test(sid)) continue;
            st.push(putNew("recs/" + sid + "_" + d.data.date, { ...en[sid], sid, date: d.data.date, hid: t.id })); nr++; }
        }
      }
      st.push(put("meta/migrated", { at: Date.now(), students: ns, recs: nr }));
      for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
      return J({ migrated: true, students: ns, recs: nr });
    }

    // استيراد ملف تصدير/نسخة احتياطية إلى حلقة المستخدم (الصيغة القديمة v1 والجديدة v2)
    if (route === "import" && m === "POST") {
      const t = await request.text();
      if (t.length > 20 * 1024 * 1024) return J({ error: "too_large" }, 413);
      const j = JSON.parse(t);
      if (!j || j.app !== "halaqa" || !isObj(j.data)) return J({ error: "bad_file" }, 400);
      const hid = u.tid; let num = await nextNum(); const st = []; let n = 0;
      const known = Object.fromEntries((await listDocs("students")).map(s => [s.id, s.data]));
      const foreign = new Set(isAdmin ? [] : (await db.prepare("SELECT path FROM docs WHERE parent='recs' AND json_extract(data,'$.hid')<>?").bind(hid).all()).results.map(r => r.path));
      const addStudent = (sid, v) => {
        if (!SEG.test(sid) || !isObj(v)) return;
        const old = known[sid];
        if (old && old.hid !== hid && !isAdmin) return;
        st.push(put("students/" + sid, { ...v, hid, num: old && old.num !== undefined ? old.num : num++ })); n++;
      };
      const addRec = (sid, date, v) => {
        if (!SEG.test(sid) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !isObj(v)) return;
        if (foreign.has("recs/" + sid + "_" + date)) return;                          // لا يكتب المعلم فوق سجلات حلقة أخرى
        st.push(put("recs/" + sid + "_" + date, { ...v, sid, date, hid })); n++;
      };
      for (const [k, v] of Object.entries(j.data)) {
        const [top, id] = k.split("/");
        if (k.split("/").length !== 2) continue;
        if (top === "studs" || top === "students") addStudent(id, v);
        else if (top === "days" && isObj(v) && isObj(v.entries)) for (const sid in v.entries) addRec(sid, v.date || id, v.entries[sid]);
        else if (top === "recs" && isObj(v)) addRec(v.sid, v.date, v);
      }
      for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
      return J({ imported: n });
    }

    return J({ error: "not_found" }, 404);
  } catch (e) {
    if (e && e.status) return J({ error: "bad_request" }, e.status);
    if (e instanceof SyntaxError) return J({ error: "bad_json" }, 400);
    console.error(route, e && e.stack || e);
    return J({ error: "server" }, 500);
  }
}
