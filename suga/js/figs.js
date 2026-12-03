(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (c1, c2, t) => `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t))).join(',')})`;

  const S = (tag, attrs, parent, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  };
  const svgIn = (host, w, h, label) => {
    host.textContent = '';
    return S('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': label }, host);
  };
  // Text with math-italic, subscript and superscript runs: parts are strings or [kind, string],
  // kind being any of 'i', 'sub', 'sup', 'isub', 'isup'.
  const rich = (parent, attrs, parts) => {
    const fs = parseFloat(attrs['font-size']) || 13;
    const t = S('text', attrs, parent);
    let off = 0;
    (Array.isArray(parts) ? parts : [parts]).forEach(p => {
      const [kind, str] = Array.isArray(p) ? p : ['', p];
      const a = {};
      let want = 0;
      if (kind.includes('sub')) { want = fs * 0.3; a['font-size'] = (fs * 0.72).toFixed(1); }
      if (kind.includes('sup')) { want = -fs * 0.4; a['font-size'] = (fs * 0.72).toFixed(1); }
      if (kind.includes('i')) a.class = 'mi';
      if (want !== off) a.dy = (want - off).toFixed(2);
      off = want;
      S('tspan', a, t, str);
    });
    return t;
  };
  const headPts = (x, y, a, s = 9) => {
    const c = Math.cos(a), n = Math.sin(a), bx = x - s * c, by = y - s * n, w = s * 0.46;
    return `${x},${y} ${bx - w * n},${by + w * c} ${bx + w * n},${by - w * c}`;
  };
  const arrowHead = (svg, x, y, a, fill, s) => S('polygon', { points: headPts(x, y, a, s), fill }, svg);

  // fn runs each time the host scrolls into view; leave resets it once it is fully off screen, so the entrance replays
  const onView = (host, fn, threshold = 0.3, leave) => {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    let on = false;
    new IntersectionObserver((es, io) => es.forEach(e => {
      if (!on && e.isIntersecting && e.intersectionRatio >= threshold) { on = true; fn(); if (!leave || reduced) io.disconnect(); }
      else if (on && !e.isIntersecting) { on = false; leave(); }
    }), { threshold: [0, threshold] }).observe(host);
  };
  const snapOff = (host, fn) => { host.classList.add('noanim'); fn(); void host.getBoundingClientRect(); host.classList.remove('noanim'); };
  const reveal = (host, threshold) => onView(host, () => host.classList.add('in'), threshold, () => snapOff(host, () => host.classList.remove('in')));
  // Runs tick(seconds, dt) only while the host is on screen.
  const whileVisible = (host, tick) => {
    if (reduced || !('IntersectionObserver' in window)) { tick(0, 1); return; }
    let raf = 0, last = 0, acc = 0, vis = false;
    const frame = now => {
      if (!vis) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; acc += dt;
      tick(acc, dt);
      raf = requestAnimationFrame(frame);
    };
    new IntersectionObserver(es => es.forEach(e => {
      vis = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (vis) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }), { threshold: 0.15 }).observe(host);
  };

  const C = {
    ink: '#16181a', ink2: '#464c52', ink3: '#747c84',
    blue: '#244B63', blueMid: '#4F83A6', blueLt: '#73A5C6',
    coral: '#A8423B', coralFill: '#DE958E', green: '#3A8A6E', suInk: '#C2570C'
  };
  const RGB = { neg: [152, 56, 49], negLt: [228, 163, 157], mid: [248, 249, 250], posLt: [150, 190, 219], pos: [36, 75, 99], blue: [36, 75, 99], coral: [168, 66, 59] };
  const diverge = (v, vmax) => {
    const t = clamp(v / vmax, -1, 1), e = Math.abs(t);
    const lt = t < 0 ? RGB.negLt : RGB.posLt, dk = t < 0 ? RGB.neg : RGB.pos;
    return e < 0.5 ? mix(RGB.mid, lt, e * 2) : mix(lt, dk, (e - 0.5) * 2);
  };
  const signed = (v, d = 2) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d);
  const PI05 = [['i', 'π'], ['sub', '0.5']], PI05D = [['i', 'π'], ['sub', '0.5'], ['sup', '†']];
  const XR1D = ['XR-1', ['sup', '†']];
  const bin = k => [['i', 'b'], ['sub', String(k)]];

  /* ───────── grouped bars: ST / MT / SuGA ───────── */
  function groupedBars(host, o) {
    if (!host) return;
    const W = o.w || 500, H = o.h || 290;
    const m = { l: o.ylabel ? 50 : 34, r: 8, t: 26, b: o.twoLine ? 50 : 34 };
    const svg = svgIn(host, W, H, o.label);
    const pw = W - m.l - m.r, ph = H - m.t - m.b, y = v => m.t + ph * (1 - v / o.ymax);
    o.ticks.forEach(v => {
      if (v) S('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: 'grid' }, svg);
      S('text', { x: m.l - 8, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' }, svg, v);
    });
    if (o.ylabel) S('text', { transform: `translate(13 ${m.t + ph / 2}) rotate(-90)`, class: 'ylab', 'text-anchor': 'middle' }, svg, o.ylabel);
    const n = o.groups.length, gw = pw / n, gap = 2.5, bw = Math.min(o.bw || 30, (gw * 0.78 - 2 * gap) / 3);
    const names = ['Specialists', 'Naive MT', 'SuGA'];
    o.groups.forEach((g, gi) => {
      const cx = m.l + gw * (gi + 0.5), x0 = cx - (3 * bw + 2 * gap) / 2;
      if (g.sep) S('line', { x1: m.l + gw * gi, x2: m.l + gw * gi, y1: m.t - 8, y2: m.t + ph, class: 'sep' }, svg);
      g.vals.forEach((v, k) => {
        const x = x0 + k * (bw + gap), d = gi * 110 + k * 80, cls = ['st', 'mt', 'su'][k];
        if (v > 0) {
          const r = S('rect', { x, y: y(v), width: bw, height: y(0) - y(v), class: `bar ${cls} rise`, style: `--d:${d}` }, svg);
          S('title', {}, r, `${names[k]}: ${v}%`);
        }
        if (!o.deltaOnly) {
          const zero = v === 0;
          S('text', { x: x + bw / 2, y: y(v) - 5, class: `val fade ${cls}${zero ? ' nil' : ''}`, 'text-anchor': 'middle', style: `--d:${d + 620}` }, svg,
            zero ? '0%' : (Number.isInteger(v) ? v : v.toFixed(1)));
        }
      });
      if (g.delta) {
        S('text', { x: x0 + 2 * (bw + gap) + bw / 2, y: y(g.vals[2]) - 6, class: 'val delta fade', 'text-anchor': 'middle', style: `--d:${gi * 110 + 800}` }, svg, g.delta);
      }
      rich(svg, { x: cx, y: m.t + ph + 19, class: 'xlab', 'text-anchor': 'middle', 'font-size': 13.5 }, g.lab);
      if (g.lab2) rich(svg, { x: cx, y: m.t + ph + 37, class: 'xlab sub', 'text-anchor': 'middle', 'font-size': 13 }, g.lab2);
    });
    S('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), class: 'axis' }, svg);
    reveal(host);
  }

  /* ───────── radar ───────── */
  function radar(host, o) {
    if (!host) return;
    const W = 440, H = 296, cx = 220, cy = 158, R = 112, n = o.axes.length;
    const svg = svgIn(host, W, H, o.label);
    const pt = (k, v) => {
      const a = -Math.PI / 2 + k * 2 * Math.PI / n;
      return [cx + R * v / 100 * Math.cos(a), cy + R * v / 100 * Math.sin(a)];
    };
    const poly = v => o.axes.map((_, k) => pt(k, typeof v === 'number' ? v : v[k]).map(x => x.toFixed(1)).join(',')).join(' ');
    S('polygon', { points: poly(100), class: 'ring outer' }, svg);
    S('polygon', { points: poly(50), class: 'ring' }, svg);
    o.axes.forEach((name, k) => {
      const [x, y] = pt(k, 100);
      S('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'spoke' }, svg);
      const [lx, ly] = pt(k, 100 + 15), c = Math.cos(-Math.PI / 2 + k * 2 * Math.PI / n);
      S('text', { x: lx, y: ly + (k === 0 ? -1 : 5), class: 'xlab', 'text-anchor': Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end' }, svg, name);
    });
    const origin = `transform-origin:${cx}px ${cy}px`;
    ['st', 'mt', 'su'].forEach((k, i) => {
      S('polygon', { points: poly(o.series[k]), class: `shape ${k} pop`, style: `${origin};--d:${i * 220}` }, svg);
    });
    S('text', { x: cx - 7, y: cy - R * 0.5 + 4, class: 'tick halo', 'text-anchor': 'end' }, svg, '50');
    S('text', { x: cx - 7, y: cy - R + 13, class: 'tick halo', 'text-anchor': 'end' }, svg, '100%');
    o.axes.forEach((name, k) => {
      const [x, y] = pt(k, o.series.su[k]);
      S('circle', { cx: x, cy: y, r: 3.6, class: 'vertex fade', style: '--d:1100' }, svg);
    });
    // hover / focus / tap an axis to read the three values on it
    const names = { st: 'Specialists', mt: 'Naive MT', su: 'SuGA' };
    const tip = S('g', { class: 'radar-tip', 'aria-hidden': 'true' }, svg);
    const hi = S('line', { x1: cx, y1: cy, class: 'spoke-hi' }, tip);
    const marks = ['st', 'mt', 'su'].map(s => S('circle', { r: 4.6, class: `tipdot ${s}` }, tip));
    const TW = 138, TH = 84;
    const card = S('g', {}, tip);
    S('rect', { width: TW, height: TH, rx: 7, class: 'tipbox' }, card);
    const tTitle = S('text', { x: 11, y: 19, class: 'tiptitle' }, card);
    const tRows = ['st', 'mt', 'su'].map((s, r) => {
      S('circle', { cx: 15, cy: 34 + r * 17, r: 4, class: `tipdot ${s}` }, card);
      S('text', { x: 26, y: 38 + r * 17, class: 'tiprow' }, card, names[s]);
      return S('text', { x: TW - 11, y: 38 + r * 17, class: 'tipval', 'text-anchor': 'end' }, card);
    });
    const show = k => {
      const [ex, ey] = pt(k, 100);
      hi.setAttribute('x2', ex); hi.setAttribute('y2', ey);
      ['st', 'mt', 'su'].forEach((s, r) => {
        const [mx, my] = pt(k, o.series[s][k]);
        marks[r].setAttribute('cx', mx); marks[r].setAttribute('cy', my);
        tRows[r].textContent = `${o.series[s][k]}%`;
      });
      tTitle.textContent = name(k);
      const a = -Math.PI / 2 + k * 2 * Math.PI / n, c = Math.cos(a), sn = Math.sin(a);
      // park the card beside the axis, on the side away from the chart centre
      let tx = Math.abs(c) < 0.2 ? cx + 22 : c > 0 ? cx + R * c * 0.55 + 16 : cx + R * c * 0.55 - TW - 16;
      let ty = cy + R * sn * 0.55 - TH / 2;
      tx = Math.max(2, Math.min(W - TW - 2, tx)); ty = Math.max(2, Math.min(H - TH - 2, ty));
      card.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)})`);
      tip.classList.add('on');
    };
    const name = k => o.axes[k];
    const hide = () => tip.classList.remove('on');
    o.axes.forEach((nm, k) => {
      const [ex, ey] = pt(k, 128);
      const hit = S('line', { x1: cx, y1: cy, x2: ex, y2: ey, class: 'axis-hit', tabindex: 0, role: 'img',
        'aria-label': `${nm}: specialists ${o.series.st[k]}%, naive multi-task ${o.series.mt[k]}%, SuGA ${o.series.su[k]}%` }, svg);
      hit.addEventListener('pointerenter', () => show(k));
      hit.addEventListener('pointerdown', () => show(k));
      hit.addEventListener('pointerleave', hide);
      hit.addEventListener('focus', () => show(k));
      hit.addEventListener('blur', hide);
    });
    reveal(host);
  }

  /* ───────── heatmap (drawn into an existing svg) ───────── */
  function heat(svg, o) {
    const rows = o.vals.length, cols = o.vals[0].length, cells = [];
    o.vals.forEach((row, r) => {
      rich(svg, { x: o.x - 9, y: o.y + o.ch * (r + 0.5) + 4.5, class: 'rlab', 'text-anchor': 'end', 'font-size': o.labFs || 13 }, o.rows[r]);
      cells.push(row.map((v, c) => {
        const d = o.delay ? o.delay(r, c) : (r + c) * 45;
        const g = S('g', { class: 'cell fade', style: `--d:${d}` }, svg);
        const rect = S('rect', { x: o.x + o.cw * c, y: o.y + o.ch * r, width: o.cw - 1.5, height: o.ch - 1.5, rx: 2, fill: o.fill(v) }, g);
        if (o.fmt) S('text', { x: o.x + o.cw * (c + 0.5) - 0.75, y: o.y + o.ch * (r + 0.5) + 4, class: 'cellv', 'text-anchor': 'middle', fill: o.ink(v), 'font-size': o.fs || 12.5 }, g, o.fmt(v));
        return { g, rect, v, r, c };
      }));
    });
    if (o.cols) o.cols.forEach((lab, c) => {
      rich(svg, { x: o.x + o.cw * (c + 0.5), y: o.y + o.ch * rows + 18, class: 'rlab', 'text-anchor': 'middle', 'font-size': o.labFs || 13 }, lab);
    });
    return cells;
  }
  const divInk = vmax => v => Math.abs(v) / vmax > 0.62 ? '#fff' : (v < 0 && Math.abs(v) / vmax > 0.12 ? '#7c2b25' : C.ink);

  const TASKS = ['Bottles', 'Sweep', 'Turn mug', 'Plates', 'Hang mug'];
  // Task–flow validation gain G(i, b), ABC-Sim π0.5 (rows: source task i, cols: flow bins b1..b8)
  const GAIN = [
    [0.19, 0.15, 0.13, 0.05, -0.04, -0.18, -0.29, -0.37],
    [-0.28, -0.50, -0.60, -0.65, -0.64, -0.65, -0.75, -0.78],
    [-0.29, -0.21, -0.07, 0.13, 0.46, 0.93, 1.11, 1.01],
    [-0.38, -0.42, -0.47, -0.52, -0.52, -0.43, -0.43, -0.60],
    [-0.13, -0.10, 0.03, 0.35, 0.85, 1.64, 1.78, 1.50]
  ];

  /* ───────── 2.1 gradient geometry (looping, pointer-steerable) ───────── */
  function geometry(host) {
    if (!host) return;
    const W = 420, H = 300, O = [168, 218], L = 132;
    const svg = svgIn(host, W, H, 'A training gradient for task i swings from an acute to an obtuse angle against the validation gradient of task j; the projection turns from positive (synergy) to negative (conflict).');
    S('line', { x1: 24, x2: O[0], y1: O[1], y2: O[1], class: 'guide' }, svg);
    S('line', { x1: O[0], x2: O[0], y1: 74, y2: O[1] + 14, class: 'guide' }, svg);
    const proj = S('line', { x1: O[0], y1: O[1], y2: O[1], 'stroke-width': 7, opacity: 0.4 }, svg);
    const drop = S('line', { class: 'guide' }, svg);
    S('line', { x1: O[0], y1: O[1], x2: O[0] + 142, y2: O[1], stroke: C.ink, 'stroke-width': 2.2 }, svg);
    arrowHead(svg, O[0] + 151, O[1], 0, C.ink, 10);
    rich(svg, { x: O[0] + 126, y: O[1] + 26, 'font-size': 16, fill: C.ink }, [['i', 'g'], ['isub', 'j'], ['sup', 'val']]);
    const arc = S('path', { fill: 'none', 'stroke-width': 1.4 }, svg);
    const gtr = S('line', { x1: O[0], y1: O[1], 'stroke-width': 2.8, 'stroke-linecap': 'round' }, svg);
    const hd = S('polygon', {}, svg);
    const glab = rich(svg, { 'font-size': 16, 'text-anchor': 'middle' }, [['i', 'g'], ['isub', 'i'], ['sup', 'tr']]);
    const state = S('text', { x: 24, y: 30, class: 'g-state' }, svg);
    const read = S('text', { x: 24, y: 52, class: 'g-read' }, svg);
    // validation-loss gauge
    const gx = 372, gy = 150;
    S('text', { x: gx, y: 96, class: 'tick', 'text-anchor': 'middle' }, svg, 'val. loss');
    S('text', { x: gx, y: 110, class: 'tick', 'text-anchor': 'middle' }, svg, 'of task j');
    S('line', { x1: gx - 18, x2: gx + 18, y1: gy, y2: gy, class: 'axis' }, svg);
    const gl = S('line', { x1: gx, x2: gx, y1: gy, 'stroke-width': 3.2 }, svg);
    const gh = S('polygon', {}, svg);
    S('text', { x: W / 2, y: H - 5, class: 'hint', 'text-anchor': 'middle' }, svg, 'Move the pointer over the diagram to turn the gradient');

    const set = deg => {
      const th = deg * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
      const tx = O[0] + L * c, ty = O[1] - L * s;
      const col = mix(RGB.blue, RGB.coral, clamp((deg - 82) / 16, 0, 1));
      gtr.setAttribute('x2', tx - 8 * c); gtr.setAttribute('y2', ty + 8 * s); gtr.setAttribute('stroke', col);
      hd.setAttribute('points', headPts(tx, ty, -th, 11)); hd.setAttribute('fill', col);
      glab.setAttribute('x', O[0] + (L + 22) * c); glab.setAttribute('y', O[1] - (L + 22) * s + 5); glab.setAttribute('fill', col);
      proj.setAttribute('x2', tx); proj.setAttribute('stroke', col);
      drop.setAttribute('x1', tx); drop.setAttribute('x2', tx); drop.setAttribute('y1', ty); drop.setAttribute('y2', O[1]);
      const r = 30;
      arc.setAttribute('d', `M${O[0] + r} ${O[1]} A${r} ${r} 0 0 0 ${O[0] + r * c} ${O[1] - r * s}`); arc.setAttribute('stroke', col);
      const len = 58 * c;
      gl.setAttribute('y2', gy + len - Math.sign(len) * Math.min(8, Math.abs(len))); gl.setAttribute('stroke', col);
      gh.setAttribute('points', Math.abs(len) > 4 ? headPts(gx, gy + len, len > 0 ? Math.PI / 2 : -Math.PI / 2, 10) : ''); gh.setAttribute('fill', col);
      state.textContent = c > 0.04 ? 'Synergy' : c < -0.04 ? 'Conflict' : 'Orthogonal';
      state.setAttribute('fill', col);
      read.textContent = `cos θ = ${signed(c)}, so task j's validation loss ${c > 0.04 ? 'falls' : c < -0.04 ? 'rises' : 'holds'}`;
    };
    let manual = null, cur = 32;
    svg.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(svg.getScreenCTM().inverse());
      const th = Math.atan2(O[1] - q.y, q.x - O[0]) * 180 / Math.PI;
      manual = th < 0 ? (q.x > O[0] ? 14 : 166) : clamp(th, 14, 166);
      if (reduced) set(manual);
    });
    svg.addEventListener('pointerleave', () => { manual = null; });
    whileVisible(host, (t, dt) => {
      const target = manual != null ? manual : 90 - 58 * Math.cos(2 * Math.PI * t / 9);
      cur += (target - cur) * Math.min(1, dt * 7);
      set(cur);
    });
  }

  /* ───────── 2.1 pairwise matrix ───────── */
  function pairMatrix(host) {
    if (!host) return;
    const A = [
      [0.04, 0.28, 0.39, -0.03, 0.43],
      [0.33, 0.14, -0.19, 0.32, -0.27],
      [-0.12, 0.21, 0.71, -0.01, 0.56],
      [0.04, 0.17, -0.15, 0.39, -0.08],
      [0.01, 0.30, 0.57, 0.12, 0.58]
    ];
    const short = ['Bottles', 'Sweep', 'Turn', 'Plates', 'Hang'];
    const W = 440, H = 300, svg = svgIn(host, W, H, 'Five by five matrix of pairwise gradient alignment between ABC-Sim tasks');
    heat(svg, { x: 92, y: 8, cw: 68, ch: 48, vals: A, rows: short, cols: short, fill: v => diverge(v, 0.7), ink: divInk(0.7), fmt: v => signed(v) });
    rich(svg, { x: 92 + 170, y: 291, class: 'ylab', 'text-anchor': 'middle', 'font-size': 13 }, ['Source training task ', ['i', 'i']]);
    rich(svg, { transform: 'translate(14 128) rotate(-90)', class: 'ylab', 'text-anchor': 'middle', 'font-size': 13 }, ['Held-out target task ', ['i', 'j']]);
    reveal(host);
  }

  /* ───────── 2.2 alignment along flow noise ───────── */
  function flowLines(host) {
    if (!host) return;
    const W = 580, H = 336, m = { l: 52, r: 86, t: 14, b: 54 };
    const svg = svgIn(host, W, H, 'Net cross-task alignment of four source tasks across eight flow-noise bins; Hang mug and Turn mug cross from negative to strongly positive at high noise.');
    const pw = W - m.l - m.r, ph = H - m.t - m.b, lo = -1, hi = 2.1;
    const x = b => m.l + pw * (b + 0.5) / 8, y = v => m.t + ph * (1 - (v - lo) / (hi - lo));
    S('rect', { x: m.l + pw * 5 / 8, y: m.t, width: pw * 3 / 8, height: ph, class: 'zone fade', style: '--d:900' }, svg);
    rich(svg, { x: m.l + pw * 6.5 / 8, y: m.t + 17, class: 'zone-lab fade', 'text-anchor': 'middle', 'font-size': 12.5, style: '--d:1100' }, 'High-noise synergy');
    [-0.5, 0, 0.5, 1, 1.5, 2].forEach(v => {
      S('line', { x1: m.l, x2: m.l + pw, y1: y(v), y2: y(v), class: v ? 'grid' : 'zero' }, svg);
      S('text', { x: m.l - 8, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' }, svg, v.toFixed(1).replace('-', '−'));
    });
    S('line', { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph, class: 'axis' }, svg);
    S('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, class: 'axis' }, svg);
    for (let b = 0; b < 8; b++) rich(svg, { x: x(b), y: m.t + ph + 19, class: 'xlab', 'text-anchor': 'middle', 'font-size': 14 }, bin(b + 1));
    S('text', { x: m.l, y: H - 8, class: 'tick' }, svg, '← fine contact (t → 0)');
    S('text', { x: m.l + pw, y: H - 8, class: 'tick', 'text-anchor': 'end' }, svg, 'coarse reach (t → 1) →');
    S('text', { transform: `translate(13 ${m.t + ph / 2}) rotate(-90)`, class: 'ylab', 'text-anchor': 'middle' }, svg, 'Net cross-task alignment');
    [[4, C.blue, 'Hang mug'], [2, C.green, 'Turn mug'], [0, C.blueLt, 'Bottles'], [1, C.coral, 'Sweep']].forEach(([ti, col, name], si) => {
      const v = GAIN[ti];
      S('path', { d: v.map((u, b) => `${b ? 'L' : 'M'}${x(b).toFixed(1)} ${y(u).toFixed(1)}`).join(''), pathLength: 1, class: 'line draw', stroke: col, style: `--d:${si * 160}` }, svg);
      v.forEach((u, b) => {
        const dot = S('circle', { cx: x(b), cy: y(u), r: 4, fill: col, class: 'mark fade', style: `--d:${si * 160 + 150 + b * 170}` }, svg);
        S('title', {}, dot, `${name}, b${b + 1}: ${signed(u)}`);
      });
      S('text', { x: x(7) + 10, y: y(v[7]) + 4.5, class: 'endlab fade', fill: col, style: `--d:${si * 160 + 1500}` }, svg, name);
    });
    reveal(host);
  }

  function flowBars(host) {
    if (!host) return;
    const lowN = [0.07, -0.22, -0.03, 0.04, 0.01], highN = [0.39, 0.10, 0.65, 0.04, 0.60];
    const W = 420, H = 336, m = { l: 80, r: 16, t: 14, b: 54 };
    const svg = svgIn(host, W, H, 'Pairwise transfer from Hang mug to each target task at low noise b1 and high noise b7');
    const pw = W - m.l - m.r, ph = H - m.t - m.b, lo = -0.3, hi = 0.7;
    const x = v => m.l + pw * (v - lo) / (hi - lo), rh = ph / 5;
    [-0.2, 0, 0.2, 0.4, 0.6].forEach(v => {
      if (v) S('line', { x1: x(v), x2: x(v), y1: m.t, y2: m.t + ph, class: 'grid' }, svg);
      S('text', { x: x(v), y: m.t + ph + 18, class: 'tick', 'text-anchor': 'middle' }, svg, v.toFixed(1).replace('-', '−'));
    });
    const origin = `transform-origin:${x(0)}px 0`;
    TASKS.forEach((name, r) => {
      const cy = m.t + rh * (r + 0.5);
      S('text', { x: m.l - 10, y: cy + 4.5, class: 'xlab', 'text-anchor': 'end' }, svg, name);
      [[lowN[r], 'lo', -15], [highN[r], 'hi', 1]].forEach(([v, cls, dy], k) => {
        const bar = S('rect', { x: Math.min(x(0), x(v)), y: cy + dy, width: Math.max(1.5, Math.abs(x(v) - x(0))), height: 14, class: `hb ${cls} growx`, style: `${origin};--d:${r * 110 + k * 380}` }, svg);
        S('title', {}, bar, `Hang mug → ${name} at ${k ? 'b7' : 'b1'}: ${signed(v)}`);
      });
    });
    S('line', { x1: x(0), x2: x(0), y1: m.t - 4, y2: m.t + ph, class: 'zero' }, svg);
    S('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, class: 'axis' }, svg);
    rich(svg, { x: m.l + pw / 2, y: H - 8, class: 'ylab', 'text-anchor': 'middle', 'font-size': 13 }, ['Pairwise transfer to target task ', ['i', 'j']]);
    reveal(host);
  }

  /* ───────── 4-D probe tensor drawn as a stack of module slabs ───────── */
  const MODS = [
    { name: 'Vision', edge: '#7FA6C4', fill: '#EEF4F9', ink: '#244B63', cells: [.5, .3, .7, .7, .8, .4, .9, .6, .5] },
    { name: 'Language', edge: '#C99A84', fill: '#FBF2EC', ink: '#6b3a26', cells: [-.6, .7, 1, -.7, .6, -.9, .5, -.8, .9] },
    { name: 'Flow expert', edge: '#7DB5A0', fill: '#ECF5F0', ink: '#1f5a45', cells: [.5, .3, .9, .4, .8, .5, .75, .55, .65] },
    { name: 'Heads', edge: '#A3A9B2', fill: '#F3F4F6', ink: '#33383e', cells: [.2, .1, .45, .1, .4, .2, .3, .15, .5] }
  ];
  function tensorStack(svg, x, y, pitch) {
    const w = 208, h = 44, dx = 30, dy = -13;
    MODS.forEach((mod, k) => {
      const g = S('g', { class: 'slab', style: `--d:${k * 140}` }, svg), yy = y + k * pitch;
      S('polygon', { points: `${x},${yy} ${x + dx},${yy + dy} ${x + w + dx},${yy + dy} ${x + w},${yy}`, fill: mod.fill, stroke: mod.edge, 'stroke-width': 1.2 }, g);
      S('polygon', { points: `${x + w},${yy} ${x + w + dx},${yy + dy} ${x + w + dx},${yy + h + dy} ${x + w},${yy + h}`, fill: mod.fill, stroke: mod.edge, 'stroke-width': 1.2 }, g);
      S('rect', { x, y: yy, width: w, height: h, fill: '#fff', stroke: mod.edge, 'stroke-width': 1.4 }, g);
      S('text', { x: x + 56, y: yy + h / 2 + 5, class: 'slab-lab', 'text-anchor': 'middle', fill: mod.ink }, g, mod.name);
      mod.cells.forEach((v, i) => {
        S('rect', { x: x + 116 + (i % 3) * 29, y: yy + 5 + Math.floor(i / 3) * 12, width: 27, height: 10.5, fill: diverge(v, 1.15) }, g);
      });
    });
    const bottom = y + 3 * pitch + h;
    rich(svg, { x: x + w / 2, y: bottom + 22, class: 'tick', 'text-anchor': 'middle', 'font-size': 13 }, ['task pairs (', ['i', 'i'], ', ', ['i', 'j'], ')']);
    rich(svg, { x: x + w + dx + 6, y: y + dy + 4, class: 'tick', 'font-size': 13 }, ['flow ', ['i', 'b']]);
    rich(svg, { transform: `translate(${x - 16} ${(y + bottom) / 2}) rotate(-90)`, class: 'tick', 'text-anchor': 'middle', 'font-size': 13 }, ['module ', ['i', 'm']]);
    S('line', { x1: x - 8, x2: x - 8, y1: y + 2, y2: bottom - 2, stroke: '#9aa3ab', 'stroke-width': 1.2 }, svg);
    return { right: x + w + dx, centers: MODS.map((_, k) => y + k * pitch + h / 2) };
  }

  function tensorGain(host) {
    if (!host) return;
    const W = 960, H = 336, svg = svgIn(host, W, H, 'The 4-D alignment tensor, drawn as four module slabs, contracts over modules and target tasks into a five by eight task–flow validation gain matrix.');
    rich(svg, { x: 152, y: 24, class: 'ptitle', 'text-anchor': 'middle', 'font-size': 15.5 }, 'Online 4-D probe');
    rich(svg, { x: 152, y: 43, class: 'tick', 'text-anchor': 'middle', 'font-size': 13 }, [['i', 'T'], ' × ', ['i', 'T'], ' × ', ['i', 'B'], ' × ', ['i', 'M'], ' = 5 × 5 × 8 × 4']);
    const st = tensorStack(svg, 48, 70, 60);
    const ax = st.right + 26, ay = 182;
    S('path', { d: `M${ax} ${ay}H${ax + 78}`, pathLength: 1, class: 'flow-arrow draw', style: '--d:700' }, svg);
    S('polygon', { points: headPts(ax + 88, ay, 0, 10), class: 'flow-head fade', style: '--d:1500' }, svg);
    rich(svg, { x: ax + 42, y: ay - 14, class: 'zone-lab fade', 'text-anchor': 'middle', 'font-size': 13, style: '--d:900' }, 'contract over');
    rich(svg, { x: ax + 42, y: ay + 22, class: 'zone-lab fade', 'text-anchor': 'middle', 'font-size': 13, style: '--d:900' }, [['i', 'm'], ' and ', ['i', 'j']]);
    const hx = 500;
    rich(svg, { x: hx, y: 24, class: 'ptitle', 'font-size': 15.5 }, ['Validation gain ', ['i', 'G'], '(', ['i', 'i'], ', ', ['i', 'b'], ')']);
    heat(svg, { x: hx, y: 40, cw: 56, ch: 52, vals: GAIN, rows: TASKS, cols: [1, 2, 3, 4, 5, 6, 7, 8].map(bin), labFs: 13.5,
      fill: v => diverge(v, 1.7), ink: divInk(1.7), fmt: v => signed(v), fs: 12, delay: (r, c) => 1300 + c * 120 + r * 35 });
    reveal(host);
  }

  function tensorConflict(host) {
    if (!host) return;
    // worst cross-task cosine per module: [q10, q90, median], conflict %
    const rowsD = [
      ['Vision', 0.056, 0.184, 0.113, '0.0%', false],
      ['Language', -0.383, 0.128, -0.192, '30.5%', true],
      ['Flow expert', 0.085, 0.222, 0.172, '1.0%', false],
      ['Heads', 0.014, 0.070, 0.035, '0.5%', false],
      ['Global (shared)', 0.020, 0.062, 0.035, '0.0% (masked)', true]
    ];
    const W = 960, H = 398, svg = svgIn(host, W, H, 'Slicing the alignment tensor per module shows Language with 30.5 percent conflict while the globally concatenated gradient shows 0.0 percent.');
    rich(svg, { x: 152, y: 24, class: 'ptitle', 'text-anchor': 'middle', 'font-size': 15.5 }, 'Online 4-D probe');
    const st = tensorStack(svg, 48, 70, 60);
    const px0 = 520, px1 = 800, lo = -0.45, hi = 0.3, x = v => px0 + (px1 - px0) * (v - lo) / (hi - lo);
    const top = 44, bottom = 360;
    [-0.4, -0.2, 0, 0.2].forEach(v => {
      if (v) S('line', { x1: x(v), x2: x(v), y1: top, y2: bottom, class: 'grid' }, svg);
      S('text', { x: x(v), y: bottom + 17, class: 'tick', 'text-anchor': 'middle' }, svg, v.toFixed(1).replace('-', '−'));
    });
    S('text', { x: x(-0.2), y: 34, class: 'colhead', 'text-anchor': 'middle', fill: C.coral }, svg, 'Conflict (< 0)');
    S('text', { x: x(0.16), y: 34, class: 'colhead', 'text-anchor': 'middle', fill: C.blue }, svg, 'Synergy (> 0)');
    S('text', { x: px1 + 26, y: 34, class: 'colhead', fill: C.ink2 }, svg, 'Conflict rate');
    const origin = `transform-origin:${x(0)}px 0`;
    rowsD.forEach(([name, q10, q90, med, pct, bad], r) => {
      const global = r === 4, cy = global ? 332 : st.centers[r], d = global ? 2100 : 800 + r * 200;
      if (!global) {
        const col = bad ? C.coral : C.blueMid;
        S('path', { d: `M${st.right + 14} ${cy}H${px0 - 138}`, pathLength: 1, class: 'flow-arrow thin draw', style: `stroke:${col};--d:${d - 300}` }, svg);
        S('polygon', { points: headPts(px0 - 130, cy, 0, 8), fill: col, class: 'fade', style: `--d:${d + 300}` }, svg);
      } else {
        S('line', { x1: px0 - 120, x2: W - 8, y1: 303, y2: 303, class: 'sep' }, svg);
      }
      S('text', { x: px0 - 12, y: cy + 4.5, class: `xlab${global ? ' em' : ''}`, 'text-anchor': 'end' }, svg, name);
      S('rect', { x: x(q10), y: cy - 15, width: x(q90) - x(q10), height: 30, rx: 2, class: `range ${global ? 'glob' : bad ? 'neg' : 'pos'} growx`, style: `${origin};--d:${d}` }, svg);
      S('circle', { cx: x(med), cy, r: 4.5, class: 'median fade', stroke: bad && !global ? C.coral : C.blue, style: `--d:${d + 700}` }, svg);
      S('text', { x: px1 + 26, y: cy + 4.5, class: `pct fade${bad ? ' bad' : ''}`, style: `--d:${d + 700}` }, svg, pct);
    });
    S('line', { x1: x(0), x2: x(0), y1: top, y2: bottom, class: 'zero' }, svg);
    S('line', { x1: px0 - 4, x2: px1 + 8, y1: bottom, y2: bottom, class: 'axis' }, svg);
    rich(svg, { x: (px0 + px1) / 2, y: H - 3, class: 'ylab', 'text-anchor': 'middle', 'font-size': 12.5 }, ['Worst cross-task cosine, 10th–90th percentile and median (', ...PI05, ', ABC-Sim)']);
    reveal(host);
  }

  /* ───────── 3.1 forward surgery: uniform sampling morphs into the SuGA curriculum ───────── */
  function forward(root) {
    if (!root) return;
    const pStar = [14.8, 8.3, 25.6, 9.5, 41.9];
    // π*(t | i) = r0(t) × PCHIP-smoothed bin ratio, sampled at 81 baseline quantiles: same construction as the paper figure
    const FT = [0.001, 0.055, 0.086, 0.113, 0.137, 0.158, 0.179, 0.198, 0.216, 0.234, 0.251, 0.267, 0.283, 0.298, 0.314, 0.328, 0.343, 0.357, 0.371, 0.384, 0.397, 0.411, 0.423, 0.436, 0.449, 0.461, 0.473, 0.485, 0.497, 0.509, 0.521, 0.532, 0.543, 0.555, 0.566, 0.577, 0.588, 0.598, 0.609, 0.620, 0.630, 0.641, 0.651, 0.661, 0.672, 0.682, 0.692, 0.702, 0.712, 0.722, 0.731, 0.741, 0.751, 0.760, 0.770, 0.779, 0.789, 0.798, 0.807, 0.816, 0.826, 0.835, 0.844, 0.853, 0.862, 0.871, 0.880, 0.889, 0.897, 0.906, 0.915, 0.924, 0.932, 0.941, 0.949, 0.958, 0.966, 0.975, 0.983, 0.992, 1.000];
    const R0 = [0.000, 0.348, 0.439, 0.503, 0.553, 0.596, 0.633, 0.667, 0.697, 0.725, 0.751, 0.775, 0.798, 0.819, 0.840, 0.859, 0.878, 0.896, 0.913, 0.930, 0.946, 0.961, 0.976, 0.991, 1.005, 1.019, 1.032, 1.045, 1.058, 1.071, 1.083, 1.095, 1.106, 1.118, 1.129, 1.140, 1.151, 1.161, 1.172, 1.182, 1.192, 1.202, 1.211, 1.221, 1.230, 1.239, 1.249, 1.258, 1.266, 1.275, 1.284, 1.292, 1.301, 1.309, 1.317, 1.325, 1.333, 1.341, 1.349, 1.357, 1.364, 1.372, 1.379, 1.387, 1.394, 1.401, 1.408, 1.415, 1.422, 1.429, 1.436, 1.443, 1.450, 1.456, 1.463, 1.470, 1.476, 1.482, 1.489, 1.495, 1.502];
    const DENS = [
      [0.000, 0.440, 0.552, 0.629, 0.690, 0.741, 0.784, 0.822, 0.856, 0.887, 0.915, 0.939, 0.961, 0.983, 1.004, 1.024, 1.043, 1.063, 1.082, 1.102, 1.121, 1.144, 1.164, 1.181, 1.196, 1.208, 1.216, 1.222, 1.225, 1.224, 1.220, 1.225, 1.228, 1.231, 1.233, 1.235, 1.236, 1.236, 1.236, 1.235, 1.233, 1.238, 1.240, 1.241, 1.239, 1.235, 1.230, 1.222, 1.212, 1.199, 1.184, 1.175, 1.165, 1.156, 1.148, 1.140, 1.133, 1.127, 1.121, 1.116, 1.112, 1.103, 1.096, 1.089, 1.083, 1.077, 1.073, 1.069, 1.066, 1.065, 1.064, 1.061, 1.057, 1.054, 1.050, 1.046, 1.042, 1.038, 1.033, 1.029, 1.024],
      [0.000, 0.516, 0.639, 0.718, 0.776, 0.819, 0.852, 0.878, 0.897, 0.911, 0.919, 0.922, 0.925, 0.928, 0.932, 0.937, 0.944, 0.953, 0.964, 0.978, 0.994, 0.997, 1.001, 1.005, 1.009, 1.015, 1.021, 1.027, 1.035, 1.044, 1.054, 1.053, 1.054, 1.057, 1.062, 1.069, 1.079, 1.090, 1.104, 1.121, 1.140, 1.155, 1.168, 1.181, 1.192, 1.202, 1.210, 1.218, 1.224, 1.228, 1.231, 1.246, 1.259, 1.268, 1.273, 1.276, 1.275, 1.270, 1.262, 1.250, 1.235, 1.224, 1.215, 1.208, 1.203, 1.200, 1.199, 1.200, 1.204, 1.209, 1.218, 1.219, 1.221, 1.222, 1.223, 1.224, 1.225, 1.226, 1.227, 1.228, 1.228],
      [0.000, 0.149, 0.189, 0.218, 0.242, 0.263, 0.282, 0.299, 0.316, 0.331, 0.345, 0.357, 0.370, 0.382, 0.395, 0.409, 0.423, 0.437, 0.452, 0.468, 0.485, 0.497, 0.511, 0.525, 0.541, 0.557, 0.575, 0.593, 0.613, 0.634, 0.657, 0.671, 0.688, 0.708, 0.730, 0.757, 0.786, 0.818, 0.854, 0.893, 0.936, 0.969, 1.006, 1.048, 1.095, 1.147, 1.204, 1.266, 1.334, 1.407, 1.485, 1.631, 1.762, 1.878, 1.978, 2.062, 2.130, 2.182, 2.216, 2.233, 2.233, 2.347, 2.442, 2.517, 2.571, 2.605, 2.617, 2.609, 2.578, 2.526, 2.451, 2.440, 2.429, 2.417, 2.404, 2.390, 2.376, 2.361, 2.345, 2.329, 2.312],
      [0.000, 0.391, 0.490, 0.558, 0.612, 0.656, 0.694, 0.727, 0.756, 0.783, 0.807, 0.829, 0.850, 0.868, 0.886, 0.902, 0.918, 0.932, 0.945, 0.958, 0.969, 0.981, 0.992, 1.002, 1.011, 1.020, 1.028, 1.036, 1.043, 1.049, 1.055, 1.057, 1.059, 1.063, 1.068, 1.075, 1.083, 1.093, 1.105, 1.118, 1.133, 1.133, 1.137, 1.143, 1.153, 1.165, 1.181, 1.201, 1.224, 1.250, 1.280, 1.312, 1.341, 1.366, 1.387, 1.404, 1.417, 1.427, 1.432, 1.433, 1.429, 1.459, 1.481, 1.495, 1.502, 1.501, 1.492, 1.475, 1.450, 1.417, 1.376, 1.362, 1.348, 1.332, 1.316, 1.299, 1.281, 1.262, 1.242, 1.221, 1.200],
      [0.000, 0.109, 0.138, 0.158, 0.175, 0.189, 0.201, 0.213, 0.223, 0.233, 0.242, 0.248, 0.255, 0.262, 0.269, 0.277, 0.286, 0.296, 0.306, 0.318, 0.330, 0.335, 0.342, 0.350, 0.360, 0.373, 0.387, 0.404, 0.423, 0.444, 0.468, 0.482, 0.499, 0.520, 0.543, 0.571, 0.601, 0.636, 0.674, 0.716, 0.761, 0.796, 0.838, 0.889, 0.949, 1.018, 1.095, 1.182, 1.278, 1.383, 1.498, 1.815, 2.092, 2.327, 2.519, 2.667, 2.771, 2.830, 2.843, 2.809, 2.727, 2.889, 3.014, 3.103, 3.154, 3.168, 3.143, 3.080, 2.976, 2.833, 2.649, 2.604, 2.556, 2.504, 2.448, 2.388, 2.324, 2.256, 2.184, 2.107, 2.027]
    ];
    const cols = [[143, 178, 207], [222, 149, 142], [58, 138, 110], [150, 157, 166], [36, 75, 99]];
    const grey = [205, 210, 216];

    // context thumbnail
    const mini = $('#vFwdGain', root);
    if (mini) {
      const svg = svgIn(mini, 196, 250, 'Thumbnail of the validation gain matrix');
      heat(svg, { x: 58, y: 34, cw: 18, ch: 30, vals: GAIN, rows: ['Bottles', 'Sweep', 'Turn', 'Plates', 'Hang'], labFs: 12.5, fill: v => diverge(v, 1.7), ink: () => '', delay: (r, c) => c * 70 + r * 30 });
      rich(svg, { x: 6, y: 18, class: 'ptitle', 'font-size': 14 }, ['Gain ', ['i', 'G'], '(', ['i', 'i'], ', ', ['i', 'b'], ')']);
      rich(svg, { x: 58 + 18 * 6.5, y: 204, class: 'zone-lab', 'text-anchor': 'middle', 'font-size': 12 }, [...bin(6), '–', ...bin(8)]);
      S('path', { d: `M${58 + 18 * 5} 190H${58 + 18 * 8 - 2}`, stroke: C.blue, 'stroke-width': 1.5, fill: 'none' }, svg);
      S('text', { x: 6, y: 232, class: 'zone-lab', 'font-size': 12.5 }, svg, 'Donors align at high noise');
      reveal(mini);
    }

    const bHost = $('#vFwdTask', root), sHost = $('#vFwdSched', root);
    const W1 = 320, H1 = 244, m1 = { l: 74, r: 50, t: 10, b: 30 };
    const bsvg = svgIn(bHost, W1, H1, 'Task sampling probability: uniform 20 percent per task versus the adapted SuGA marginal, where Hang mug rises to 41.9 percent and Sweep falls to 8.3 percent.');
    const pw1 = W1 - m1.l - m1.r, ph1 = H1 - m1.t - m1.b, bx = v => m1.l + pw1 * v / 45, rh = ph1 / 5;
    [0, 20, 40].forEach(v => {
      S('line', { x1: bx(v), x2: bx(v), y1: m1.t, y2: m1.t + ph1, class: v === 20 ? 'zero' : v ? 'grid' : 'axis' }, bsvg);
      S('text', { x: bx(v), y: m1.t + ph1 + 18, class: 'tick', 'text-anchor': 'middle' }, bsvg, v + '%');
    });
    const bars = TASKS.map((name, r) => {
      const cy = m1.t + rh * (r + 0.5);
      S('text', { x: m1.l - 9, y: cy + 4.5, class: 'xlab', 'text-anchor': 'end' }, bsvg, name);
      return { rect: S('rect', { x: m1.l, y: cy - 13, height: 26, rx: 2 }, bsvg), lab: S('text', { y: cy + 4.5, class: 'val' }, bsvg) };
    });

    const W2 = 400, H2 = 262, m2 = { l: 34, r: 10, t: 10, b: 46 };
    const ssvg = svgIn(sHost, W2, H2, 'Per-task flow-noise density against the baseline: donor tasks Hang mug and Turn mug concentrate on high noise, peaking near t = 0.87.');
    const pw2 = W2 - m2.l - m2.r, ph2 = H2 - m2.t - m2.b;
    const sx = t => m2.l + pw2 * t, sy = v => m2.t + ph2 * (1 - v / 3.4);
    const zoneT = 0.625; // same shaded span as the paper figure
    S('rect', { x: sx(zoneT), y: m2.t, width: sx(1) - sx(zoneT), height: ph2, class: 'zone' }, ssvg);
    rich(ssvg, { x: (sx(zoneT) + sx(1)) / 2, y: m2.t + ph2 - 9, class: 'zone-lab', 'text-anchor': 'middle', 'font-size': 12 }, [...bin(6), '–', ...bin(8)]);
    [0, 1, 2, 3].forEach(v => {
      S('line', { x1: m2.l, x2: m2.l + pw2, y1: sy(v), y2: sy(v), class: v ? 'grid' : 'axis' }, ssvg);
      S('text', { x: m2.l - 8, y: sy(v) + 4, class: 'tick', 'text-anchor': 'end' }, ssvg, v);
    });
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(v => S('text', { x: sx(v), y: m2.t + ph2 + 17, class: 'tick', 'text-anchor': 'middle' }, ssvg, v.toFixed(1)));
    rich(ssvg, { x: m2.l + pw2 / 2, y: H2 - 6, class: 'ylab', 'text-anchor': 'middle', 'font-size': 12.5 }, ['Flow noise ', ['i', 't'], '  (0: contact, 1: reach)']);
    const pathOf = ys => ys.map((v, k) => `${k ? 'L' : 'M'}${sx(FT[k]).toFixed(1)} ${sy(v).toFixed(1)}`).join('');
    S('path', { d: pathOf(R0), class: 'line base' }, ssvg);
    const lines = DENS.map((_, r) => S('path', { class: 'line', 'stroke-width': r === 4 || r === 2 ? 2.6 : 1.8 }, ssvg));

    const draw = s => {
      bars.forEach((b, r) => {
        const v = lerp(20, pStar[r], s), w = bx(v) - m1.l;
        b.rect.setAttribute('width', w); b.rect.setAttribute('fill', mix(grey, cols[r], s));
        b.lab.setAttribute('x', m1.l + w + 7); b.lab.textContent = v.toFixed(1) + '%';
      });
      lines.forEach((ln, r) => {
        ln.setAttribute('d', pathOf(DENS[r].map((v, k) => lerp(R0[k], v, s))));
        ln.setAttribute('stroke', mix(grey, cols[r], s));
      });
    };
    let s = 0, goal = 0, raf = 0;
    const btns = [...root.querySelectorAll('.seg button')];
    const go = to => {
      goal = to;
      btns.forEach(b => { const on = +b.dataset.s === to; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      cancelAnimationFrame(raf);
      if (reduced) { s = to; draw(s); return; }
      const from = s, t0 = performance.now();
      const step = now => {
        const u = clamp((now - t0) / 1100, 0, 1), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        s = lerp(from, goal, e); draw(s);
        if (u < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    btns.forEach(b => b.addEventListener('click', () => go(+b.dataset.s)));
    draw(0);
    let pend = 0;
    if (reduced) go(1); else onView(sHost, () => { pend = setTimeout(() => go(1), 650); }, 0.45, () => { clearTimeout(pend); go(0); });
  }

  /* ───────── 3.2 backward surgery: two-path backprop tied to the gate matrix ───────── */
  function backward(root) {
    if (!root) return;
    const mods = ['Vision', 'Language', 'Flow expert', 'Heads'], tasks = ['Bottles', 'Sweep', 'Turn', 'Plates', 'Hang'];
    const G = [[0.59, 0.85, 1.0, 0.5, 0.58], [0.57, 0.89, 0.54, 0.85, 1.0], [0.7, 1.0, 0.84, 0.59, 1.0], [0.99, 0.62, 1.0, 0.5, 1.0]];
    const lowC = [229, 172, 163], midC = [244, 234, 222], hiC = [196, 220, 235];
    const gateFill = v => { const t = (v - 0.5) / 0.5; return t < 0.5 ? mix(lowC, midC, t * 2) : mix(midC, hiC, (t - 0.5) * 2); };

    const dHost = $('#vBackFlow', root), mHost = $('#vBackGate', root);
    const W = 500, H = 310, svg = svgIn(dHost, W, H, 'Backward pass for one task: the gradient into the shared trunk is scaled by the gate alpha while the gradient into the task-routed LoRA branch passes at full strength.');
    const read = S('text', { x: 20, y: 24, class: 'g-read strong' }, svg);
    const box = (x, y, w, h, cls) => S('rect', { x, y, width: w, height: h, rx: 8, class: `box ${cls}` }, svg);
    box(20, 58, 178, 78, 'trunk');
    rich(svg, { x: 109, y: 92, class: 'box-t', 'text-anchor': 'middle', 'font-size': 15, fill: '#7c2b25' }, ['Shared trunk ', ['i', 'W'], ['isub', 'm']]);
    S('text', { x: 109, y: 113, class: 'box-s', 'text-anchor': 'middle' }, svg, 'conflict damped');
    box(20, 204, 178, 78, 'lora');
    rich(svg, { x: 109, y: 238, class: 'box-t', 'text-anchor': 'middle', 'font-size': 15, fill: C.blue }, ['Routed LoRA Δ', ['i', 'W'], ['isub', 'm'], ['sup', '(i)']]);
    S('text', { x: 109, y: 259, class: 'box-s', 'text-anchor': 'middle' }, svg, 'full task gradient');
    box(376, 132, 108, 76, 'src');
    const srcT = S('text', { x: 430, y: 165, class: 'box-t', 'text-anchor': 'middle', 'font-size': 14.5 }, svg);
    S('text', { x: 430, y: 185, class: 'box-s', 'text-anchor': 'middle' }, svg, 'backprop');
    const pTrunk = S('path', { d: 'M376 156 C318 156 300 97 208 97', class: 'wire trunk' }, svg);
    const pLora = S('path', { d: 'M376 184 C318 184 300 243 208 243', class: 'wire lora' }, svg);
    arrowHead(svg, 199, 97, Math.PI, C.coral, 9);
    arrowHead(svg, 199, 243, Math.PI, C.blue, 9);
    const lenT = pTrunk.getTotalLength(), lenL = pLora.getTotalLength();
    const gatePt = pTrunk.getPointAtLength(lenT * 0.45);
    const gate = S('g', { transform: `translate(${gatePt.x} ${gatePt.y})` }, svg);
    S('circle', { r: 15, class: 'valve' }, gate);
    const valveBar = S('rect', { x: -2, y: -11, width: 4, height: 22, rx: 2, fill: C.coral }, gate);
    const gateLab = rich(svg, { x: gatePt.x + 22, y: gatePt.y - 16, 'font-size': 14.5, class: 'gate-lab' }, [['i', 'α'], ' = ', '0.57']);
    rich(svg, { x: 308, y: 262, 'font-size': 14.5, class: 'gate-lab lora' }, '1.00 ×');
    const N = 6;
    const dotsT = Array.from({ length: N }, () => S('circle', { fill: C.coral }, svg));
    const dotsL = Array.from({ length: N }, () => S('circle', { fill: C.blue, r: 4.6 }, svg));

    const mW = 450, mH = 310, msvg = svgIn(mHost, mW, mH, 'Online gate matrix: one gate value between 0.5 and 1 for each module and task.');
    const cells = heat(msvg, { x: 96, y: 14, cw: 68, ch: 62, vals: G, rows: mods, cols: tasks, fill: gateFill, ink: v => v < 0.72 ? '#7c2b25' : C.ink, fmt: v => v.toFixed(2), fs: 13.5 });
    const ring = S('rect', { width: 66.5, height: 60.5, rx: 3, class: 'pick' }, msvg);
    rich(msvg, { x: 96 + 170, y: mH - 6, class: 'ylab', 'text-anchor': 'middle', 'font-size': 13 }, ['Task ', ['i', 'i'], '  (1.00 open, 0.50 damped)']);
    reveal(mHost);

    let alpha = 0.57, shown = 0.57;
    const pick = (r, c) => {
      alpha = G[r][c];
      ring.setAttribute('x', 96 + 68 * c); ring.setAttribute('y', 14 + 62 * r);
      read.textContent = `${TASKS[c]} gradient into ${mods[r]}`;
      srcT.textContent = TASKS[c];
      gateLab.lastChild.textContent = alpha.toFixed(2);
    };
    const tour = [[1, 0], [0, 3], [1, 4], [3, 1], [2, 1], [1, 2], [0, 2], [3, 3]];
    let pinned = false, idx = -1, nextAt = 0;
    cells.forEach(row => row.forEach(cell => {
      cell.g.addEventListener('pointerenter', () => { pinned = true; pick(cell.r, cell.c); });
    }));
    msvg.addEventListener('pointerleave', () => { pinned = false; });
    pick(1, 0);
    whileVisible(dHost, (t, dt) => {
      if (!pinned && t >= nextAt) { idx = (idx + 1) % tour.length; pick(...tour[idx]); nextAt = t + 2.6; }
      shown += (alpha - shown) * Math.min(1, dt * 6);
      valveBar.setAttribute('transform', `rotate(${(1 - shown) * 2 * 78})`);
      dotsT.forEach((d, k) => {
        const u = (t * 0.2 + k / N) % 1, p = pTrunk.getPointAtLength(u * lenT);
        const past = clamp((u - 0.42) / 0.08, 0, 1), k2 = lerp(1, (shown - 0.5) / 0.5 * 0.75 + 0.25, past);
        d.setAttribute('cx', p.x); d.setAttribute('cy', p.y);
        d.setAttribute('r', 4.6 * Math.sqrt(k2)); d.setAttribute('opacity', lerp(1, 0.35 + 0.65 * k2, past) * clamp(u * 12, 0, 1) * clamp((1 - u) * 12, 0, 1));
      });
      dotsL.forEach((d, k) => {
        const u = (t * 0.2 + k / N + 0.08) % 1, p = pLora.getPointAtLength(u * lenL);
        d.setAttribute('cx', p.x); d.setAttribute('cy', p.y);
        d.setAttribute('opacity', clamp(u * 12, 0, 1) * clamp((1 - u) * 12, 0, 1));
      });
    });
  }

  /* ───────── 3.3 closed training loop ───────── */
  function loop(host) {
    if (!host) return;
    const W = 990, H = 318, svg = svgIn(host, W, H, 'Closed loop: the sampler draws a task and flow level, the batch passes forward through four gated modules to the flow loss, gradients flow back, and every 2000 steps the alignment probe updates the sampler and the gates.');
    const top = 20, bh = 100, bw = 146, bx = i => 214 + i * 160, yf = top + 34, yb = top + 70;
    const pTop = 208, pH = 62;
    const mods = [['Vision', 'encoder', 'vis'], ['Language', 'backbone', 'lang'], ['Flow action', 'expert', 'flow'], ['Action/time', 'heads', 'head']];
    const mk = (x, w, cls) => S('rect', { x, y: top, width: w, height: bh, rx: 9, class: `box ${cls}` }, svg);
    const sampler = mk(14, 168, 'samp');
    const boxes = mods.map((m, i) => mk(bx(i), bw, m[2]));
    const lossX = bx(4), loss = mk(lossX, 122, 'loss');
    const probe = S('rect', { x: bx(0), y: pTop, width: bx(3) + bw - bx(0), height: pH, rx: 9, class: 'box probe' }, svg);
    const fwd = S('circle', { r: 7, fill: '#8DB8D6', opacity: 0 }, svg);
    const bwd = S('circle', { r: 7, fill: '#E6A39C', opacity: 0 }, svg);
    rich(svg, { x: 98, y: top + 42, class: 'box-t', 'text-anchor': 'middle', 'font-size': 15.5, fill: C.blue }, ['Sampler ', ['i', 'q'], ['sup', '★'], '(', ['i', 'i'], ', ', ['i', 't'], ')']);
    S('text', { x: 98, y: top + 66, class: 'box-s', 'text-anchor': 'middle' }, svg, 'draws task and flow level');
    mods.forEach(([a, b, cls], i) => {
      const cx = bx(i) + bw / 2;
      S('text', { x: cx, y: top + 30, class: `box-t ${cls}`, 'text-anchor': 'middle' }, svg, a);
      S('text', { x: cx, y: top + 48, class: `box-t ${cls}`, 'text-anchor': 'middle' }, svg, b);
      rich(svg, { x: cx, y: top + 82, class: 'box-s', 'text-anchor': 'middle', 'font-size': 13 }, ['gate ', ['i', 'α'], ' + LoRA']);
    });
    rich(svg, { x: lossX + 61, y: top + 46, class: 'box-t', 'text-anchor': 'middle', 'font-size': 15 }, ['Flow loss ', ['i', 'ℓ'], ['isub', 'θ']]);
    S('text', { x: lossX + 61, y: top + 68, class: 'box-s coral', 'text-anchor': 'middle' }, svg, 'backprop');
    // connectors
    const link = (x1, x2, y, col, cls) => {
      S('line', { x1, x2: x2 - Math.sign(x2 - x1) * 5, y1: y, y2: y, stroke: col, 'stroke-width': 1.6, class: cls }, svg);
      arrowHead(svg, x2, y, x2 > x1 ? 0 : Math.PI, col, 6);
    };
    link(182, bx(0), yf, C.ink2);
    for (let i = 0; i < 4; i++) {
      link(bx(i) + bw, bx(i + 1), yf, C.ink2);
      link(bx(i + 1), bx(i) + bw, yb, C.coral);
    }
    // probe
    const pcx = (bx(0) + bx(3) + bw) / 2;
    rich(svg, { x: pcx, y: pTop + 26, class: 'box-t', 'text-anchor': 'middle', 'font-size': 15 }, ['Gradient-alignment probe on ', ['i', 'D'], ['sub', 'val'], ', every ', ['i', 'K'], ' = 2000 steps']);
    rich(svg, { x: pcx, y: pTop + 47, class: 'box-s', 'text-anchor': 'middle', 'font-size': 13 }, ['updates the 4-D tensor, then solves ', ['i', 'q'], ['sup', '★'], ' and the gates ', ['i', 'α']]);
    const chan = mods.map((_, i) => {
      const cx = bx(i) + bw / 2, y1 = top + bh + 6, y2 = pTop - 6;
      S('line', { x1: cx - 26, x2: cx - 26, y1, y2: y2 - 5, class: 'chan down' }, svg);
      arrowHead(svg, cx - 26, y2, Math.PI / 2, '#8a929b', 6);
      S('line', { x1: cx + 26, x2: cx + 26, y1: y2, y2: y1 + 5, class: 'chan up' }, svg);
      arrowHead(svg, cx + 26, y1, -Math.PI / 2, C.green, 6);
      rich(svg, { x: cx - 36, y: (y1 + y2) / 2 + 4, 'text-anchor': 'end', class: 'tick', 'font-size': 13 }, [['i', 'g'], ['isup', 'm']]);
      rich(svg, { x: cx + 36, y: (y1 + y2) / 2 + 4, class: 'tick up', 'font-size': 13 }, [['i', 'α']]);
      return { cx, y1, y2, d: S('circle', { r: 4.5, fill: '#8a929b', opacity: 0 }, svg), u: S('circle', { r: 4.5, fill: C.green, opacity: 0 }, svg) };
    });
    const fbY = pTop + pH / 2, fbEnd = top + bh + 6;
    S('path', { d: `M${bx(0)} ${fbY}H98V${fbEnd + 6}`, class: 'chan back' }, svg);
    arrowHead(svg, 98, fbEnd, -Math.PI / 2, C.blue, 7);
    rich(svg, { x: 108, y: fbY - 9, class: 'tick blue', 'font-size': 13 }, ['new ', ['i', 'q'], ['sup', '★']]);
    const fb = S('circle', { r: 5, fill: C.blue, opacity: 0 }, svg);
    const status = S('text', { x: W / 2, y: H - 8, class: 'status', 'text-anchor': 'middle' }, svg);
    const fx0 = 98, fx1 = lossX + 61, bx1 = bx(0) + bw / 2;
    const spans = [[14, 182, sampler], ...boxes.map((r, i) => [bx(i), bx(i) + bw, r]), [lossX, lossX + 122, loss]];
    const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
    const blip = u => clamp(u * 10, 0, 1) * clamp((1 - u) * 10, 0, 1);
    const fbLen = (bx(0) - 98) + (fbY - fbEnd);
    let lastMsg = '';
    const say = msg => { if (msg !== lastMsg) { lastMsg = msg; status.textContent = msg; } };

    if (reduced) { say('Each step runs forward and backward; every 2000 steps the probe refreshes the sampler and the gates.'); return; }
    whileVisible(host, t => {
      const p = (t / 11) % 1;
      const a = seg(p, 0.02, 0.26), b = seg(p, 0.29, 0.53), c = seg(p, 0.60, 0.74), d = seg(p, 0.76, 0.93);
      const fOn = p >= 0.02 && p < 0.27, bOn = p >= 0.29 && p < 0.54, cOn = p >= 0.60 && p < 0.75, dOn = p >= 0.76 && p < 0.94;
      const fxp = lerp(fx0, fx1, a), bxp = lerp(fx1, bx1, b);
      fwd.setAttribute('cx', fxp); fwd.setAttribute('cy', yf); fwd.setAttribute('opacity', fOn ? blip(a) : 0);
      bwd.setAttribute('cx', bxp); bwd.setAttribute('cy', yb); bwd.setAttribute('opacity', bOn ? blip(b) : 0);
      bwd.setAttribute('r', 7 - 2.6 * b);
      spans.forEach(([x0, x1, r]) => r.classList.toggle('hot', (fOn && fxp >= x0 && fxp <= x1) || (bOn && bxp >= x0 && bxp <= x1) || (dOn && r === sampler && d > 0.7)));
      probe.classList.toggle('hot', cOn || dOn);
      chan.forEach(ch => {
        ch.d.setAttribute('cx', ch.cx - 26); ch.d.setAttribute('cy', lerp(ch.y1, ch.y2, c)); ch.d.setAttribute('opacity', cOn ? blip(c) : 0);
        ch.u.setAttribute('cx', ch.cx + 26); ch.u.setAttribute('cy', lerp(ch.y2, ch.y1, d)); ch.u.setAttribute('opacity', dOn ? blip(d) : 0);
      });
      const dist = d * fbLen, hx = bx(0) - 98;
      fb.setAttribute('cx', dist < hx ? bx(0) - dist : 98); fb.setAttribute('cy', dist < hx ? fbY : fbY - (dist - hx));
      fb.setAttribute('opacity', dOn ? blip(d) : 0);
      say(fOn ? 'Forward: the sampler draws a task and a flow level, and the batch runs through the policy'
        : bOn ? 'Backward: each module scales its trunk gradient by its gate; LoRA gradients pass in full'
        : cOn ? 'Every 2000 steps: the probe reads per-module gradients on held-out data'
        : dOn ? 'The probe returns new gates to the modules and a new curriculum to the sampler' : '');
    });
  }

  /* ───────── horizontal bars (ablation) ───────── */
  function hbars(host, rows, max, base) {
    if (!host) return;
    host.style.setProperty('--base', (base / max * 100).toFixed(2) + '%');
    rows.forEach(([name, v, note, cls]) => {
      const row = document.createElement('div');
      row.className = 'hbar' + (cls === 'full' ? ' ours' : '');
      const w = (v / max * 100).toFixed(2);
      row.innerHTML = `<span class="name">${name}</span><span class="track"><i class="${cls}" data-w="${w}"></i><span class="lab" style="left:calc(${w}% + 9px)"><b>${v.toFixed(1)}%</b>${note}</span></span>`;
      host.append(row);
    });
    onView(host, () => {
      host.classList.add('in');
      host.querySelectorAll('[data-w]').forEach((n, i) => { n.style.transitionDelay = i * 130 + 'ms'; n.style.width = n.dataset.w + '%'; });
    }, 0.3, () => snapOff(host, () => {
      host.classList.remove('in');
      host.querySelectorAll('[data-w]').forEach(n => { n.style.width = '0'; });
    }));
  }

  /* ───────── build everything ───────── */
  const realTasks = (v, avg) => [
    { lab: 'Sort Lego', vals: v[0] }, { lab: 'Insert Pens', vals: v[1] }, { lab: 'Unscrew Caps', vals: v[2] },
    ...(avg ? [{ lab: 'Average', vals: avg, sep: true }] : [])
  ];
  const PI_REAL = [[80, 60, 85], [20, 0, 30], [95, 0, 50]], XR_REAL = [[90, 80, 95], [0, 15, 15], [80, 70, 90]];
  const realOpts = { ymax: 105, ticks: [0, 25, 50, 75, 100], ylabel: 'Strict success (%)' };

  radar($('#vRadarSim'), {
    label: 'ABC-Sim per-task success with pi 0.5: naive multi-task collapses Sweep to 2 percent, and SuGA recovers it to 35 percent.',
    axes: ['Bottles', 'Sweep', 'Turn mug', 'Plates', 'Hang mug'],
    series: { st: [86, 55, 50, 83, 40], mt: [91, 2, 54, 57, 41], su: [90, 35, 64, 69, 32] }
  });
  radar($('#vRadarRT'), {
    label: 'RoboTwin 2.0 randomized per-task success with XR-1: SuGA exceeds naive multi-task on four of five tasks.',
    axes: ['Hang mug', 'Move stapler', 'Stack bowls', 'Turn switch', 'Place can'],
    series: { st: [18, 55, 54, 53, 55], mt: [23, 73, 70, 62, 37], su: [15, 88, 77, 84, 65] }
  });
  groupedBars($('#vBarsRealPi'), { ...realOpts, groups: realTasks(PI_REAL), label: 'Physical ABC-Real success with pi 0.5: naive multi-task scores 0 percent on Insert Pens and Unscrew Caps, and SuGA reaches 30 and 50 percent.' });
  groupedBars($('#vBarsRealXr'), { ...realOpts, groups: realTasks(XR_REAL), label: 'Physical ABC-Real success with XR-1: SuGA matches or exceeds specialists and naive multi-task on all three tasks.' });

  geometry($('#vGeom'));
  pairMatrix($('#vPair'));
  flowLines($('#vFlowLines'));
  flowBars($('#vFlowBars'));
  tensorGain($('#vTensorGain'));
  tensorConflict($('#vTensorConflict'));
  forward($('#vForward'));
  backward($('#vBackward'));
  loop($('#vLoop'));

  const sumOpts = { w: 360, h: 300, ymax: 92, ticks: [0, 20, 40, 60, 80], deltaOnly: true, twoLine: true, bw: 20 };
  groupedBars($('#vSumSim'), { ...sumOpts, ylabel: 'Success rate (%)', label: 'ABC-Sim mean strict success across four backbones',
    groups: [
      { lab: PI05, vals: [56.2, 37.0, 46.8], delta: '+9.8' }, { lab: PI05D, vals: [62.8, 49.0, 58.0], delta: '+9.0' },
      { lab: ['ABC-DiT', ['sup', '†']], vals: [55.0, 47.0, 54.6], delta: '+7.6' }, { lab: XR1D, vals: [67.2, 68.4, 70.8], delta: '+2.4' }
    ] });
  groupedBars($('#vSumRT'), { ...sumOpts, label: 'RoboTwin 2.0 success with the forward controller only',
    groups: [
      { lab: 'Clean', lab2: PI05, vals: [44.8, 51.2, 54.4], delta: '+3.2' }, { lab: 'Rand.', lab2: PI05, vals: [35.0, 42.6, 51.0], delta: '+8.4' },
      { lab: 'Clean', lab2: 'XR-1', vals: [62.8, 64.0, 73.2], delta: '+9.2', sep: true }, { lab: 'Rand.', lab2: 'XR-1', vals: [47.0, 53.0, 65.8], delta: '+12.8' }
    ] });
  groupedBars($('#vSumReal'), { ...sumOpts, label: 'Physical ABC-Real success rate and stage progress',
    groups: [
      { lab: 'Success', lab2: PI05D, vals: [65.0, 20.0, 55.0], delta: '+35.0' }, { lab: 'Progress', lab2: PI05D, vals: [75.7, 40.0, 67.7], delta: '+27.7' },
      { lab: 'Success', lab2: XR1D, vals: [56.7, 55.0, 66.7], delta: '+11.7', sep: true }, { lab: 'Progress', lab2: XR1D, vals: [69.3, 67.0, 76.3], delta: '+9.3' }
    ] });

  hbars($('#vAblation'), [
    ['Naive multi-task (shared trunk)', 37.0, 'baseline', 'mt'],
    ['+ Forward task–flow curriculum only (0% params)', 40.8, '+3.8', 's1'],
    ['+ Forward + routed LoRA only (no trunk gate)', 41.2, '+4.2', 's2'],
    ['+ Forward + routed LoRA + global task gate', 44.4, '+7.4', 's3'],
    ['Full SuGA: forward + LoRA + task×module gate', 46.8, '+9.8', 'full']
  ], 56, 37.0);

  const physOpts = { w: 500, h: 300, ymax: 105, ticks: [0, 20, 40, 60, 80, 100], bw: 26 };
  groupedBars($('#vPhysPi'), { ...physOpts, ylabel: 'Autonomous task success (%)', groups: realTasks(PI_REAL, [65.0, 20.0, 55.0]), label: 'Physical per-task success with pi 0.5 and the three-task average' });
  groupedBars($('#vPhysXr'), { ...physOpts, groups: realTasks(XR_REAL, [56.7, 55.0, 66.7]), label: 'Physical per-task success with XR-1 and the three-task average' });

  /* ───────── scroll reveal for content blocks ───────── */
  const blocks = [...document.querySelectorAll('main figure, .tldr-card, .qa-box, .insight-box, .method-detail, .result-highlight, .regime-card, .step-head, .bib-box')];
  if (!reduced && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); }
    }), { threshold: 0.06, rootMargin: '0px 0px -7% 0px' });
    blocks.forEach(b => {
      if (b.getBoundingClientRect().top < innerHeight * 0.9) return;
      if (b.classList.contains('regime-card')) b.style.setProperty('--rd', [...b.parentNode.children].indexOf(b) * 110 + 'ms');
      b.classList.add('rv');
      io.observe(b);
    });
  }
})();
