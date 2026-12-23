// حلقة المقاعد: يجلس الطلاب في دائرة والمعلم أسفلها. السحب يدير الحلقة، والمقعد الأمامي هو صاحب الدور.
// كلما كثر الطلاب اتسعت الدائرة عرضاً، فإن ضاقت عن الأسماء صارت المقاعد حبات مسبحة تكبر كلما اقتربت من المقدمة
import { RM, DESK, shortNames, buzz } from "./ui.js";
import { rosette } from "./rosette.js";
const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n, K = 120;

export class Ring {
  constructor(box, { onTap, onFocus }) {
    this.box = box; this.onTap = onTap; this.onFocus = onFocus; this.pos = 0; this.v = 0; this.to = 0; this.n = 0; this.items = []; this.raf = 0;
    box.innerHTML = '<div class="rg-glow"></div><div class="rg-rose"></div><div class="rg-count"></div><div class="rg-seats"></div>';
    [this.glow, this.rose, this.count, this.seats] = box.children;
    this.ro = new ResizeObserver(() => { this.measure(); this.place(); }); this.ro.observe(box);
    box.addEventListener("pointerdown", e => this.down(e)); box.addEventListener("pointermove", e => this.move(e));
    box.addEventListener("pointerup", e => this.up(e)); box.addEventListener("pointercancel", e => this.up(e, true));
    box.addEventListener("click", e => { if (this.dragged) { e.stopPropagation(); return; } const b = e.target.closest(".seat") || this.near(e); if (b) this.onTap(b.dataset.id); });
    box.addEventListener("keydown", e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d && this.n) { e.preventDefault(); this.spin(this.to + d, true); this.seats.children[this.focus]?.focus({ preventScroll: true }); } });
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.raf); this.dead = true; }
  get focus() { return this.n ? mod(Math.round(this.to), this.n) : 0; }
  /* items: [{ id, name, state: "" | "on" | "abs", grade: 0..5, plan, pick }] */
  set(items, countHTML, done) {
    const names = shortNames(items), re = items.length !== this.n; this.items = items; this.n = items.length;
    this.box.classList.toggle("done", !!done);
    const live = new Map([...this.seats.children].map(b => [b.dataset.id, b]));
    items.forEach((x, i) => {
      let b = live.get(x.id); live.delete(x.id);
      if (!b) { b = document.createElement("button"); b.type = "button"; b.dataset.id = x.id; b.className = "seat"; b.innerHTML = '<span class="disc"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="a0" cx="24" cy="24" r="22.5"/><circle class="a1" cx="24" cy="24" r="22.5" pathLength="100"/></svg><i></i></span><span class="sn"></span>'; }
      if (this.seats.children[i] !== b) this.seats.insertBefore(b, this.seats.children[i] || null);
      const cls = "seat " + x.state + (x.plan ? " p-" + x.plan : "") + (x.pick ? " pick" : ""); if (b.cls !== cls) { b.className = cls + (b.classList.contains("fr") ? " fr" : ""); b.cls = cls; }
      const arc = b.querySelector(".a1").style; arc.strokeDashoffset = 100 - (x.grade || 0) * 20; arc.opacity = x.grade ? 1 : 0;
      const L = x.state === "abs" ? "✕" : [...names[i].replace(/^(عبد|أبو|ابو) /, "")][0]; const it = b.querySelector("i"); if (it.textContent !== L) it.textContent = L;
      const sn = b.querySelector(".sn"); if (sn.textContent !== names[i]) sn.textContent = names[i];
      b.setAttribute("aria-label", x.name + "، " + (x.state === "on" ? "سُجّل" : x.state === "abs" ? "غائب" : "لم يُسجّل"));
    });
    live.forEach(b => b.remove());
    const st = items.map(x => x.state);
    if (this.roseN !== this.n) { this.rose.innerHTML = rosette(st); this.roseN = this.n; this.P = [...this.rose.querySelectorAll(".r-p")]; this.per = this.P.length / Math.max(1, this.n); }
    else this.P.forEach((p, i) => { const c = "r-p " + (st[Math.floor(i / this.per)] || ""); if (p.getAttribute("class") !== c) p.setAttribute("class", c); });
    this.count.innerHTML = countHTML;
    if (re) { this.measure(); if (this.to >= this.n) { this.to = this.pos = 0; } }
    this.place();
  }
  measure() {
    const W = this.box.clientWidth, H = this.box.clientHeight, N = Math.max(1, this.n), big = W > 560 && H > 380, max = big ? 62 : H < 290 ? 42 : 48, lab = big ? 22 : DESK.matches ? 20 : 18; if (!W) return;
    /* up وlow نصف ارتفاع المقعد الخلفي والأمامي، وwant المحيط المطلوب: دائرة إن كفت، وإلا قطع ناقص أعرض */
    const curve = (up, low, want) => {
      const Ry = this.Ry = Math.max(60, Math.min((H - up - low - 6) / 2, 330)), m = want / TAU; this.cy = up + 3 + Ry; if (Ry === 330) this.cy = H / 2;
      const Rx = this.Rx = Math.max(Ry, Math.min(W / 2 - max / 2 - 10, Ry * 1.75, Math.sqrt(Math.max(0, 2 * m * m - Ry * Ry)))), L = this.L = [0];
      /* جدول طول القوس، لتتساوى المسافات بين المقاعد وإن لم تكن الحلقة دائرة تامة */
      for (let i = 1, x0 = 0, y0 = Ry; i <= K; i++) { const a = Math.PI / 2 + TAU * i / K, x = Rx * Math.cos(a), y = Ry * Math.sin(a); L.push(L[i - 1] + Math.hypot(x - x0, y - y0)); x0 = x; y0 = y; }
      return L[K];
    };
    this.zoom = .22; this.sig = .7; this.air = .5; const half = (max + lab) / 2;
    let gap = curve(half, half * 1.22, (max + lab + 14) * (N + .7)) / (N + .7), seat = Math.min(max, gap - lab - 4), rose = this.Ry - half * 1.22 - 3; const beads = seat < (big ? 40 : 35) && N > 5;
    if (beads) { this.sig = 1.3; seat = 30; for (let i = 0; i < 8; i++) { const C = curve(seat / 2, 25, 1e9); this.zoom = this.air = Math.max(.25, 48 / seat - 1); gap = C / (N + 2 * this.air * this.sig); seat = Math.max(10, Math.min(38, gap - 5)); } rose = this.Ry - 36; }
    this.span = N + 2 * this.air * this.sig * Math.tanh(N / 2 / this.sig);
    /* طول القوس لا يكفي وحده: على الجانبين يقع اسم الطالب فوق المقعد التالي مباشرة، فيصغر المقعد حتى يبقى بينهما فراغ */
    if (!beads) {
      const P = Array.from({ length: Math.ceil(N / 2) + 1 }, (_, d) => { const a = this.angle(this.lens(d)), h = Math.tanh(d / this.sig); return [this.Rx * Math.cos(a), this.Ry * Math.sin(a), 1 + (1 - h * h) * this.zoom]; });
      const room = s => Math.min(...P.slice(1).map((q, i) => { const [up, lo] = q[1] < P[i][1] ? [q, P[i]] : [P[i], q], r = s / 2 * lo[2], x = Math.max(0, Math.abs(up[0] - lo[0]) - 25); return x < r ? lo[1] - lab / 2 * lo[2] - Math.sqrt(r * r - x * x) - up[1] - (s + lab) / 2 * up[2] : 99; }));
      while (seat > 34 && room(seat) < 3) seat--;
    }
    this.box.classList.toggle("beads", beads); this.box.classList.toggle("tiny", rose < 48); this.cx = W / 2;
    const st = this.box.style; st.setProperty("--seat", seat.toFixed(1) + "px"); st.setProperty("--rose", Math.max(56, 2.08 * rose).toFixed(0) + "px"); st.setProperty("--lab", Math.max(seat + 14, Math.min(gap - 2, 84)).toFixed(0) + "px");
  }
  /* العدسة: d بُعد المقعد عن المقدمة، والناتج موضعه من المحيط */
  lens(d) { return (d + this.air * this.sig * Math.tanh(d / this.sig)) / this.span; }
  unlens(u) { const y = u * this.span; let d = y; for (let i = 0; i < 8; i++) { const h = Math.tanh(d / this.sig); d -= (d + this.air * this.sig * h - y) / (1 + this.air * (1 - h * h)); } return d; }
  angle(u) { const s = mod(u, 1) * this.L[K]; let lo = 0, hi = K; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.L[m] <= s) lo = m; else hi = m; } return Math.PI / 2 + TAU * (lo + (s - this.L[lo]) / (this.L[hi] - this.L[lo])) / K; }
  place() {
    if (!this.n || !this.L) return; const step = TAU / this.n, f = this.focus, N = this.n;
    [...this.seats.children].forEach((b, i) => {
      const d = mod(i - this.pos + N / 2, N) - N / 2, a = this.angle(this.lens(d)), h = Math.tanh(d / this.sig), near = 1 - h * h;
      b.style.transform = `translate(${(this.cx + this.Rx * Math.cos(a)).toFixed(1)}px,${(this.cy + this.Ry * Math.sin(a)).toFixed(1)}px) translate(-50%,-50%) scale(${(1 + near * this.zoom).toFixed(3)})`;
      b.style.zIndex = near > .5 ? 2 : 1; b.classList.toggle("fr", i === f); b.tabIndex = i === f ? 0 : -1;
    });
    this.rose.style.transform = `translate(${this.cx}px,${this.cy}px) translate(-50%,-50%) rotate(${(-this.pos * step * 180 / Math.PI).toFixed(2)}deg)`;
    this.count.style.transform = `translate(${this.cx}px,${this.cy}px) translate(-50%,-50%)`; this.glow.style.transform = this.count.style.transform;
  }
  /* لمسة بين الحبات تذهب إلى أقربها */
  near(e) { let best = null, m = 30; for (const b of this.seats.children) { const r = b.firstChild.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < m) { m = d; best = b; } } return best; }
  /* نابض حرج التخميد: يستمر من سرعته الحالية إن قوطع */
  spin(to, quiet) {
    if (!this.n) return; const was = this.focus; this.to = to; if (was !== this.focus || !quiet) this.onFocus(this.focus);
    if (RM.matches) { this.pos = to; this.v = 0; this.place(); return; }
    let t = performance.now(); cancelAnimationFrame(this.raf);
    const tick = now => {
      if (this.dead) return; const dt = Math.min(.032, (now - t) / 1000); t = now; const k = 130, c = 2 * Math.sqrt(k);
      this.v += (-(this.pos - this.to) * k - this.v * c) * dt; this.pos += this.v * dt;
      if (Math.abs(this.pos - this.to) < .002 && Math.abs(this.v) < .01) { this.pos = this.to = mod(this.to, this.n); this.v = 0; this.place(); return; }
      this.place(); this.raf = requestAnimationFrame(tick);
    }; this.raf = requestAnimationFrame(tick);
  }
  /* أقصر طريق إلى المقعد i */
  goTo(i, quiet) { if (!this.n) return; const d = mod(i - this.to + this.n / 2, this.n) - this.n / 2; if (Math.abs(d) > .001 || !quiet) this.spin(Math.round(this.to + d), quiet); }
  jump(i) { cancelAnimationFrame(this.raf); this.pos = this.to = i; this.v = 0; this.place(); }
  /* القرعة: دورات كاملة تتباطأ حتى تقف عند i */
  lottery(i) {
    return new Promise(res => {
      const from = this.pos, turns = Math.max(2, Math.ceil(18 / this.n)) * this.n, end = Math.round(from + turns + mod(i - from, this.n)), T = RM.matches ? 1 : 2400, t0 = performance.now(); let last = Math.round(from);
      cancelAnimationFrame(this.raf); this.box.classList.add("lot");
      const tick = now => {
        if (this.dead) return res(); const x = Math.min(1, (now - t0) / T), e = 1 - Math.pow(1 - x, 3.2); this.pos = from + (end - from) * e; this.to = this.pos;
        if (Math.round(this.pos) !== last) { last = Math.round(this.pos); buzz(4); } this.place();
        if (x < 1) this.raf = requestAnimationFrame(tick); else { this.box.classList.remove("lot"); this.jump(mod(end, this.n)); buzz([20, 40, 60]); this.onFocus(this.focus); res(); }
      }; this.raf = requestAnimationFrame(tick);
    });
  }
  /* أي مقعد تحت الإصبع، مقيساً من المقدمة. فارغ قرب المركز لأن الزاوية هناك تقفز */
  under(e) {
    const r = this.box.getBoundingClientRect(), x = (e.clientX - r.left - this.cx) / this.Rx, y = (e.clientY - r.top - this.cy) / this.Ry; if (Math.hypot(x, y) < .22) return null;
    const k = mod(Math.atan2(y, x) - Math.PI / 2, TAU) / TAU * K, i = Math.min(K - 1, Math.floor(k)), u = (this.L[i] + (k - i) * (this.L[i + 1] - this.L[i])) / this.L[K]; return this.unlens(u > .5 ? u - 1 : u);
  }
  down(e) { this.dragged = false; if (e.button || !this.n || this.box.classList.contains("lot")) return; this.p = { id: e.pointerId, x: e.clientX, y: e.clientY, d: null, t: performance.now(), v: 0 }; }
  move(e) {
    const p = this.p; if (!p || e.pointerId !== p.id) return;
    if (!this.dragged) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return; this.dragged = true; cancelAnimationFrame(this.raf); this.box.setPointerCapture(p.id); }
    const d = this.under(e), was = p.d; p.d = d; if (d === null || was === null) return;
    const k = mod(was - d + this.n / 2, this.n) - this.n / 2, now = performance.now(), f = this.focus; p.v = .7 * p.v + .3 * k / Math.max(.001, (now - p.t) / 1000); p.t = now;
    this.pos += k; this.to = this.pos; this.place(); if (f !== this.focus) buzz(4);
  }
  up(e, cancel) {
    const p = this.p; if (!p || e.pointerId !== p.id) return; this.p = null; if (!this.dragged) return;
    this.v = performance.now() - p.t > 80 ? 0 : p.v; this.spin(Math.round(this.pos + (cancel ? 0 : Math.max(-4, Math.min(4, this.v * .18)))));
    setTimeout(() => this.dragged = false, 0);
  }
}
