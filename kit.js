/* shared helpers for the school pages: chart kit, tabs, quiz, question line, route */
const K = (() => {
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const fmt = v => String(Math.round(v * 100) / 100);
let uid = 0;

/* ---------- tiny chart kit: data → pixels at real size ---------- */
function chart(svg, cfg) {
  const clip = 'clip' + (uid++);
  let st = cfg.st;
  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const nar = W < 420;
    const m = { l: nar ? 36 : 46, r: cfg.mr[nar ? 1 : 0], t: 30, b: 30 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const [x0, x1] = cfg.x, [y0, y1] = cfg.y;
    const g = { m, pw, ph, nar, W, clip, x: cfg.x, y: cfg.y, labs: [], ticks: [],
      X: v => m.l + (v - x0) / (x1 - x0) * pw,
      Y: v => m.t + (y1 - v) / (y1 - y0) * ph };
    const body = cfg.paint(g, st);
    svg.innerHTML = `<defs><clipPath id="${clip}"><rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}"/></clipPath></defs>`
      + `<path class="ax" d="M${m.l} ${m.t - 12}V${m.t + ph}H${m.l + pw + 12}"/>`
      + `<text x="${m.l - 8}" y="${m.t - 12}" text-anchor="end">${cfg.yl}</text>`
      + `<text x="${m.l + pw + 12}" y="${m.t + ph + 24}" text-anchor="end">${cfg.xl}</text>`
      + body + ticksSVG(g) + labsSVG(g);
  };
  const ro = new ResizeObserver(draw);
  ro.observe(svg);
  return { set(v) { st = v; draw(); } };
}
function path(g, f) {
  const [a, b] = g.x, [y0, y1] = g.y, span = y1 - y0;
  let d = '';
  for (let i = 0; i <= 64; i++) {
    const v = a + (b - a) * i / 64;
    const w = Math.max(y0 - span, Math.min(y1 + span, f(v)));
    d += (i ? 'L' : 'M') + g.X(v).toFixed(1) + ' ' + g.Y(w).toFixed(1);
  }
  return d;
}
function curve(g, f, cls, text) {
  if (text) endLab(g, f, text, cls);
  return `<path class="c ${cls}" d="${path(g, f)}" clip-path="url(#${g.clip})"/>`;
}
function endLab(g, f, text, cls) {
  const [x0, x1] = g.x, [y0, y1] = g.y, v = f(x1), muted = cls.includes('old');
  if (v >= y0 && v <= y1) { g.labs.push({ side: 'r', x: g.X(x1) + 6, y: g.Y(v) + 5, text, cls, muted }); return; }
  if (v < y1) return;
  let lo = x0, hi = x1;
  for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (f(mid) > y1) hi = mid; else lo = mid; }
  g.labs.push({ side: 't', x: g.X(hi), y: g.m.t - 12, text, cls, muted });
}
function vline(g, xv, text) {
  g.labs.push({ side: 't', x: g.X(xv), y: g.m.t - 12, text, cls: 'as', muted: false });
  return `<path class="c as" d="M${g.X(xv).toFixed(1)} ${g.m.t}V${g.m.t + g.ph}"/>`;
}
function guide(g, xv, yv, h = true, v = true) {
  const x = g.X(xv).toFixed(1), y = g.Y(yv).toFixed(1);
  let d = '';
  if (h) d += `M${g.m.l} ${y}H${x}`;
  if (v) d += `M${x} ${y}V${g.m.t + g.ph}`;
  return `<path class="gd" d="${d}"/>`;
}
function point(g, xv, yv, text, o = {}) {
  const x = g.X(xv), y = g.Y(yv);
  let s = `<circle class="pt${o.old ? ' old' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${o.old ? 5 : 6.5}"/>`;
  if (text) s += `<text x="${(x + (o.dx ?? 12)).toFixed(1)}" y="${(y + (o.dy ?? 5)).toFixed(1)}" text-anchor="${o.a || 'start'}"${o.old ? ' class="tm"' : ''}>${text}</text>`;
  return s;
}
/* straight pieces in data units: a polyline, a filled box, a free label */
const poly = (g, pts, cls) => `<path class="c ${cls}" d="${pts.map((p, i) => (i ? 'L' : 'M') + g.X(p[0]).toFixed(1) + ' ' + g.Y(p[1]).toFixed(1)).join('')}" clip-path="url(#${g.clip})"/>`;
const box = (g, x0, y0, x1, y1, cls) => `<rect class="${cls}" x="${g.X(Math.min(x0, x1)).toFixed(1)}" y="${g.Y(Math.max(y0, y1)).toFixed(1)}" width="${Math.abs(g.X(x1) - g.X(x0)).toFixed(1)}" height="${Math.abs(g.Y(y1) - g.Y(y0)).toFixed(1)}"/>`;
const note = (g, xv, yv, text, a = 'middle', cls = '') => `<text x="${g.X(xv).toFixed(1)}" y="${(g.Y(yv) + 5).toFixed(1)}" text-anchor="${a}"${cls ? ` class="${cls}"` : ''}>${text}</text>`;
const tick = (g, axis, v, text, muted = false) => g.ticks.push({ axis, v, text, muted });
function ticksSVG(g) {
  /* ticks keep the order they were added (first = most important); a clashing one slides aside */
  let s = '';
  const PX = [], PY = [];
  for (const t of g.ticks.filter(t => t.axis === 'x')) {
    const w = t.text.length * 8 + 6;
    let x = g.X(t.v);
    for (const p of PX) if (Math.abs(x - p.x) < (w + p.w) / 2) x = t.v < p.v ? p.x - (w + p.w) / 2 : p.x + (w + p.w) / 2;
    if (x - w / 2 < g.m.l - 6 || x + w / 2 > g.m.l + g.pw + 6) continue;
    PX.push({ x, w, v: t.v });
    s += `<text x="${x.toFixed(1)}" y="${g.m.t + g.ph + 19}" text-anchor="middle"${t.muted ? ' class="tm"' : ''}>${t.text}</text>`;
  }
  for (const t of g.ticks.filter(t => t.axis === 'y')) {
    let y = g.Y(t.v) + 5;
    for (const p of PY) if (Math.abs(y - p.y) < 15) y = t.v > p.v ? p.y - 15 : p.y + 15;
    PY.push({ y, v: t.v });
    s += `<text x="${g.m.l - 7}" y="${y.toFixed(1)}" text-anchor="end"${t.muted ? ' class="tm"' : ''}>${t.text}</text>`;
  }
  return s;
}
function labsSVG(g) {
  const est = t => t.length * 8.5 + 6;
  const R = [], T = [];
  for (const l of g.labs.filter(l => l.side === 'r' && !l.muted).sort((a, b) => a.y - b.y)) {
    for (const p of R) if (Math.abs(l.y - p.y) < 15) l.y = p.y + 15;
    R.push(l);
  }
  for (const l of g.labs.filter(l => l.side === 'r' && l.muted)) if (R.every(p => Math.abs(l.y - p.y) >= 15)) R.push(l);
  for (const l of g.labs.filter(l => l.side === 't' && !l.muted).sort((a, b) => a.x - b.x)) {
    l.w = est(l.text);
    l.x = Math.min(l.x, g.W - l.w / 2 - 2);
    for (const p of T) if (Math.abs(l.x - p.x) < (l.w + p.w) / 2 + 4) l.x = p.x + (l.w + p.w) / 2 + 4;
    T.push(l);
  }
  for (const l of g.labs.filter(l => l.side === 't' && l.muted)) { l.w = est(l.text); if (T.every(p => Math.abs(l.x - p.x) >= (l.w + p.w) / 2 + 4)) T.push(l); }
  const tx = (l, a) => `<text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${a}" class="t-${l.cls.split(' ')[0]}${l.muted ? ' tm' : ''}">${l.text}</text>`;
  return R.map(l => tx(l, 'start')).join('') + T.map(l => tx(l, 'middle')).join('');
}
function tabs(box, ch, say, extra) {
  const bs = $$('button', box);
  const set = k => {
    bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    if (say) $$('[data-s]', say).forEach(p => { p.hidden = p.dataset.s !== k; });
    if (ch) ch.set(k);
    if (extra) extra(k);
  };
  bs.forEach(b => b.addEventListener('click', () => set(b.dataset.k)));
  return set;
}

/* ---------- tables: label cells for the phone layout ---------- */
$$('table.stack').forEach(t => {
  const h = [...t.rows[0].cells].map(c => c.textContent.trim());
  [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach((c, i) => { if (i) c.dataset.l = h[i]; }));
});

/* ---------- quiz ---------- */
const score = $('#score'), qs = $$('.q');
let right = 0, answered = 0;
qs.forEach(q => {
  const ans = +q.dataset.a, bs = $$('.opts button', q);
  bs.forEach((b, i) => b.addEventListener('click', () => {
    if (q.dataset.done) return;
    q.dataset.done = '1';
    bs.forEach((x, j) => { x.disabled = true; if (j === ans) x.classList.add('ok'); });
    if (i === ans) right++; else b.classList.add('no');
    answered++;
    $('.why', q).hidden = false;
    score.textContent = `答對 ${right} / ${answered} 題` + (answered === qs.length ? (right === qs.length ? '，全對！' : '，看完解說再重做一次') : '');
  }));
});
if (score) $('#redo').addEventListener('click', () => {
  right = 0; answered = 0; score.textContent = '每題點一個答案';
  qs.forEach(q => {
    delete q.dataset.done;
    $('.why', q).hidden = true;
    $$('.opts button', q).forEach(b => { b.disabled = false; b.classList.remove('ok', 'no'); });
  });
});

/* ---------- question line: try first, then open the explanation ---------- */
const num = s => {
  s = s.replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[−–—]/g, '-').replace(/[\s,]/g, '');
  const m = s.match(/^(-?[\d.]+)\/(-?[\d.]+)$/);
  return m ? +m[1] / +m[2] : (s ? +s : NaN);
};
$$('.stop.v').forEach(sec => {
  const opts = $$('.qa .opts', sec), forms = $$('.qa .chk', sec), dets = $$('.qa details', sec);
  const sc = $('.qsc', sec), openB = $('[data-open]', sec), resetB = $('[data-reset]', sec);
  const tot = opts.length + forms.length;
  const upd = () => {
    const ok = opts.filter(o => o.dataset.res === 'ok').length + forms.filter(f => f.dataset.ok).length;
    sc.hidden = !tot;
    sc.textContent = !forms.length ? `選擇題答對 ${ok} / ${tot}` : `答對 ${ok} / ${tot}` + (opts.length ? `（選擇 ${opts.length}＋計算 ${forms.length}）` : '（計算題）');
  };
  opts.forEach(o => {
    const ans = +o.dataset.a, bs = $$('button', o);
    bs.forEach((b, i) => b.addEventListener('click', () => {
      if (o.dataset.res) return;
      o.dataset.res = i === ans ? 'ok' : 'no';
      bs.forEach((x, j) => { x.disabled = true; if (j === ans) x.classList.add('ok'); });
      if (i !== ans) b.classList.add('no');
      $('details', o.closest('.qa')).open = true;
      upd();
    }));
  });
  forms.forEach(f => {
    const inp = $('input', f), out = $('output', f), ans = +f.dataset.ans;
    f.addEventListener('submit', e => {
      e.preventDefault();
      const v = num(inp.value);
      if (!Number.isFinite(v)) { out.className = 'no'; out.textContent = '請輸入數字，例如 -10、740 或 5/2'; return; }
      const ok = Math.abs(v - ans) <= Math.max(Math.abs(ans) * 0.01, 0.05);
      if (ok) f.dataset.ok = '1';
      out.className = ok ? 'ok' : 'no';
      out.textContent = ok ? '✓ 答對了！打開步驟對一下過程。' : '✗ 還不對。提示：' + f.dataset.hint;
      upd();
    });
  });
  const label = () => { openB.textContent = dets.every(d => d.open) ? '全部收起' : '全部展開'; };
  openB.addEventListener('click', () => { const o = !dets.every(d => d.open); dets.forEach(d => { d.open = o; }); label(); });
  dets.forEach(d => d.addEventListener('toggle', label));
  resetB.addEventListener('click', () => {
    opts.forEach(o => { delete o.dataset.res; $$('button', o).forEach(b => { b.disabled = false; b.classList.remove('ok', 'no'); }); });
    forms.forEach(f => { delete f.dataset.ok; $('input', f).value = ''; const out = $('output', f); out.textContent = ''; out.className = ''; });
    dets.forEach(d => { d.open = false; });
    upd();
  });
  upd();
});

/* ---------- route: light up the station you are reading ---------- */
const links = $$('.route a');
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-35% 0px -60% 0px' });
$$('.stop').forEach(s => io.observe(s));

return { $, $$, fmt, chart, curve, vline, guide, point, poly, box, note, tick, tabs };
})();
