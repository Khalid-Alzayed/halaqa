// API سجل الحلقة — Cloudflare Worker + D1 (binding اسمه DB)
// المتغيرات المطلوبة: JOIN_CODE (رمز المعلمين) و ADMIN_CODE (رمز المشرف)
const J = (d, s = 200) => new Response(JSON.stringify(d), {
  status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const SEG = /^[A-Za-z0-9_\-.~:@+]{1,200}$/;
const okPath = (p, even) => { const a = p.split("/");
  return p.length <= 1000 && a.length <= 16 && a.every(s => SEG.test(s) && s !== "." && s !== "..") && (a.length % 2 === 0) === even; };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); };
const same = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const merge = (a, b) => { for (const k in b) { if (isObj(b[k]) && isObj(a[k])) merge(a[k], b[k]); else a[k] = b[k]; } return a; };
const MAX = 256 * 1024;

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
  const route = parts.join("/");
  const url = new URL(request.url), m = request.method;
  try {
    if (!db) return J({ error: "no_db" }, 500);

    // تسجيل معلم جديد
    if (route === "register" && m === "POST") {
      const { name, code } = await body(request);
      const n = String(name || "").trim().slice(0, 60);
      if (!n) return J({ error: "name" }, 400);
      const admin = !!env.ADMIN_CODE && same(String(code || ""), env.ADMIN_CODE);
      if (!admin && !(env.JOIN_CODE && same(String(code || ""), env.JOIN_CODE))) return J({ error: "code" }, 403);
      const tid = "t" + rnd(8), token = rnd(24);
      // only the FIRST supervisor's halaqa lives at the root paths (studs/, days/); every other halaqa, including
      // later supervisors', lives under h/<id>/ so two halaqas never share data
      const legacyTaken = await db.prepare("SELECT 1 FROM docs WHERE parent='teachers' AND json_extract(data,'$.legacy')=1 LIMIT 1").first();
      const legacy = admin && !legacyTaken;
      await db.batch([
        db.prepare("INSERT INTO auth(token_hash,tid,admin,created) VALUES(?,?,?,?)").bind(await sha(token), tid, admin ? 1 : 0, Date.now()),
        put("teachers/" + tid, { name: n, legacy, t: Date.now() }),
      ]);
      return J({ token, tid, admin });
    }

    // التحقق من الرمز
    const h = request.headers.get("authorization") || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    const u = token && await db.prepare("SELECT tid,admin FROM auth WHERE token_hash=?").bind(await sha(token)).first();
    if (!u) return J({ error: "auth" }, 401);
    const canWrite = p => u.admin === 1 || p === "teachers/" + u.tid || p.startsWith("h/" + u.tid + "/");

    if (route === "me") return J({ tid: u.tid, admin: u.admin === 1 });

    if (route === "doc") {
      const p = url.searchParams.get("p") || "";
      if (!okPath(p, true)) return J({ error: "path" }, 400);
      if (m === "GET") {
        const r = await db.prepare("SELECT data FROM docs WHERE path=?").bind(p).first();
        return J({ exists: !!r, data: r ? JSON.parse(r.data) : null });
      }
      if (!canWrite(p)) return J({ error: "forbidden" }, 403);
      if (m === "PUT") { await put(p, await body(request)).run(); return J({ ok: 1 }); }
      if (m === "PATCH") {
        const r = await db.prepare("SELECT data FROM docs WHERE path=?").bind(p).first();
        if (!r) return J({ error: "missing" }, 400);
        await put(p, merge(JSON.parse(r.data), await body(request))).run();
        return J({ ok: 1 });
      }
      if (m === "DELETE") { await db.prepare("DELETE FROM docs WHERE path=?").bind(p).run(); return J({ ok: 1 }); }
    }

    if (route === "coll" && m === "GET") {
      const p = url.searchParams.get("p") || "";
      if (!okPath(p, false)) return J({ error: "path" }, 400);
      let q = "SELECT path,data FROM docs WHERE parent=?"; const b = [p];
      const gte = url.searchParams.get("gte"), lte = url.searchParams.get("lte");
      if (gte) { q += " AND date>=?"; b.push(gte); }
      if (lte) { q += " AND date<=?"; b.push(lte); }
      const { results } = await db.prepare(q + " ORDER BY path LIMIT 2000").bind(...b).all();
      return J({ docs: results.map(r => ({ id: r.path.split("/").pop(), data: JSON.parse(r.data) })) });
    }

    // استيراد ملف تصدير/نسخة احتياطية إلى حلقة المستخدم
    if (route === "import" && m === "POST") {
      const t = await request.text();
      if (t.length > 20 * 1024 * 1024) return J({ error: "too_large" }, 413);
      const j = JSON.parse(t);
      if (!j || j.app !== "halaqa" || !isObj(j.data)) return J({ error: "bad_file" }, 400);
      const me = await db.prepare("SELECT data FROM docs WHERE path=?").bind("teachers/" + u.tid).first();
      const base = me && JSON.parse(me.data).legacy === true ? "" : "h/" + u.tid + "/";
      const st = [];
      for (const [k, v] of Object.entries(j.data)) {
        if (!/^(studs|days)\/[^/]+$/.test(k) || !okPath(k, true) || !isObj(v)) continue;
        st.push(put(base + k, v));
      }
      for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
      return J({ imported: st.length });
    }

    return J({ error: "not_found" }, 404);
  } catch (e) {
    if (e && e.status) return J({ error: "bad_request" }, e.status);
    if (e instanceof SyntaxError) return J({ error: "bad_json" }, 400);
    return J({ error: "server" }, 500);
  }
}
