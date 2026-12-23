/* يجعل التطبيق يفتح بلا اتصال.
   مع الاتصال: كل الملفات من الشبكة دائماً، فلا يبقى أحد على نسخة قديمة، ثم تُجدَّد النسخة المحفوظة كاملة دفعة واحدة.
   بلا اتصال: تُخدم النسخة المحفوظة كلها، فلا تختلط ملفات إصدارين. طلبات /api لا تمر من هنا أبداً. */
const CACHE = "halaqa-shell", WAIT = 4000, EVERY = 30 * 60e3;
const SHELL = ["./", "manifest.webmanifest", "favicon.png", "apple-touch-icon.png",
  ...["base", "circle", "session", "views", "print"].map(f => `css/${f}.css`),
  ...["main", "ui", "store", "theme", "dates", "quran", "records", "planner", "rosette", "ring", "circle", "session", "mushaf", "share", "students", "reports", "plan", "manage", "login", "excel", "demo"].map(f => `js/${f}.js`),
  ...["halaqa-icon.svg", "halaqa-icon-512.png", "halaqa-mark-white.svg", "logo-brown.png", "logo-white.png"].map(f => `assets/${f}`),
  ...["400", "500", "700"].flatMap(w => ["arabic", "latin"].map(s => `fonts/ibm-plex-sans-arabic-${s}-${w}-normal.woff2`)), "fonts/reem-kufi-arabic-wght-normal.woff2", "fonts/reem-kufi-latin-wght-normal.woff2", "fonts/UthmanicHafs-v3.ttf", "data/mushaf.txt"];
const url = p => new URL(p, self.registration.scope).href;
let saved = false, at = 0;

async function renew() {
  if (Date.now() - at < EVERY) return; at = Date.now();
  try {
    /* أُعيدت النسخة السابقة من التطبيق: احذف المحفوظ وانسحب، فلا تظهر هذه الواجهة لأحد عند ضعف الشبكة */
    if ((await fetch(url("js/main.js"), { cache: "no-cache" })).status === 404) { await caches.delete(CACHE); await self.registration.unregister(); return; }
    const all = await Promise.all(SHELL.map(async p => { const r = await fetch(url(p), { cache: "no-cache" }); if (!r.ok || r.redirected) throw new Error(p); return [url(p), r]; }));
    const c = await caches.open(CACHE); await Promise.all(all.map(([u, r]) => c.put(u, r)));
  } catch (e) { at = 0; }
}
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(renew()); });
self.addEventListener("activate", e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith("halaqa-") && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));

const fromCache = async r => (await caches.open(CACHE)).match(r.mode === "navigate" ? url("./") : r.url.split(/[?#]/)[0]);
async function page(e) {
  const hit = fromCache(e.request), net = fetch(e.request).then(r => { if (r.status >= 500) throw r; return r; });
  try {
    const r = await Promise.race([net, new Promise((_, no) => setTimeout(async () => { if (await hit) no(0); }, WAIT))]);
    saved = false; e.waitUntil(renew()); return r;
  } catch (x) { net.catch(() => {}); saved = true; return (await hit) || net; }
}
async function file(e) {
  if (saved) return (await fromCache(e.request)) || fetch(e.request);
  try { const r = await fetch(e.request); if (r.ok && /\/vendor\//.test(e.request.url)) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request.url, c))); } return r; }
  catch (x) { const hit = await fromCache(e.request); if (hit) return hit; throw x; }
}
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url), root = new URL(self.registration.scope);
  if (r.method !== "GET" || u.origin !== root.origin || !u.pathname.startsWith(root.pathname) || u.pathname.slice(root.pathname.length).startsWith("api/")) return;
  e.respondWith(r.mode === "navigate" ? page(e) : file(e));
});
