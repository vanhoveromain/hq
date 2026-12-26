/* Drawing: the mountain scene and the course profile. Reads the race state, never changes it. */
const Scene = (() => {
  const PX = 700;                                             // screen pixels per km of trail
  const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // [clock hour, sky top, sky low, far range, middle range, near hills, ground, darkness]
  const SKY = [[12,'#4fb0cf','#d3eef0','#8fb8c4','#5e97a0','#3c7a72','#c9a87c',0],[18,'#5aa9c4','#f6dfb8','#9db3b8','#65919a','#3b706b','#c49d70',0],
    [20,'#3f7f9d','#f7a877','#a9868c','#5f6f80','#2f5560','#9c7458',.15],[21,'#1f4a63','#c9705f','#5a5f74','#31495a','#1b3a44','#5c4b46',.5],
    [22.5,'#081d2b','#1e4657','#1c3d4d','#132f3c','#0c232c','#2f3436',1],[33,'#081d2b','#1e4657','#1c3d4d','#132f3c','#0c232c','#2f3436',1]];
  function palette(hour) {
    let i = 1; while (i < SKY.length - 1 && SKY[i][0] < hour) i++;
    const a = SKY[i - 1], b = SKY[i], t = Sim.clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
    return a.slice(1).map((c, k) => k < 6 ? mix(c, b[k + 1], t) : c + (b[k + 1] - c) * t);
  }
  function fit(cv) {
    const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    return [c, w, h];
  }
  const poly = (c, color, pts) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill(); };

  function range(c, W, H, shift, gap, base, height, color, snow, light) {      // big peaks: body, lit side, snow
    for (let i = Math.floor(shift / gap) - 2; i <= (shift + W) / gap + 2; i++) {
      const x = i * gap - shift + hash(i) * gap * .5, h = height * (.6 + hash(i + 50) * .5), w = gap * (1 + hash(i + 9) * .35), top = base - h;
      poly(c, color, [[x - w, H], [x - w, base], [x - w * .45, base - h * .5], [x - w * .3, base - h * .56], [x, top], [x + w * .3, base - h * .6], [x + w * .5, base - h * .42], [x + w, base], [x + w, H]]);
      poly(c, light, [[x, top], [x + w * .3, base - h * .6], [x + w * .5, base - h * .42], [x + w, base], [x + w * .3, base], [x + w * .12, base - h * .45], [x + w * .16, base - h * .62]]);
      if (snow) poly(c, snow, [[x, top], [x + w * .2, top + h * .27], [x + w * .1, top + h * .22], [x + w * .03, top + h * .36], [x - w * .06, top + h * .22], [x - w * .15, top + h * .3]]);
    }
  }
  function hills(c, W, H, shift, base, amp, color) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) { const u = (x + shift) / 100; c.lineTo(x, base - amp * (.5 + .3 * Math.sin(u * .9) + .2 * Math.sin(u * 2.1 + 1))); }
    c.lineTo(W, H); c.fill();
  }
  function tree(c, x, y, s, dark, lit) {
    c.fillStyle = '#4a3a30'; c.fillRect(x - s * .04, y - s * .15, s * .08, s * .2);
    for (let k = 0; k < 3; k++) { const top = y - s * (1 - k * .27), low = top + s * .42, w = s * (.17 + k * .07);
      poly(c, dark, [[x, top], [x + w, low], [x - w, low]]); poly(c, lit, [[x, top], [x + w, low], [x + w * .25, low]]); }
  }
  // A runner about 58 px tall. phase: running cycle, lean follows the slope
  function runner(c, x, y, phase, o) {
    c.save(); c.translate(x, y); c.scale(o.size || 1, o.size || 1); c.lineCap = c.lineJoin = 'round';
    const go = o.still ? 0 : 1, sw = Math.sin(phase) * go, bob = Math.abs(Math.cos(phase)) * 3 * go, lean = o.hike ? 9 : 5;
    const hip = [0, -25 - bob], neck = [lean, -44 - bob];
    const limb = (from, a1, l1, a2, l2, w, col, foot) => {
      const k = [from[0] + Math.sin(a1) * l1, from[1] + Math.cos(a1) * l1], e = [k[0] + Math.sin(a2) * l2, k[1] + Math.cos(a2) * l2];
      c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...from); c.lineTo(...k); c.lineTo(...e); c.stroke();
      if (foot) { c.strokeStyle = foot; c.lineWidth = 5; c.beginPath(); c.moveTo(e[0] - 1, e[1]); c.lineTo(e[0] + 5, e[1] + .5); c.stroke(); }
      return e; };
    const stride = o.hike ? .55 : .85, leg = (s, col) => limb(hip, s * stride + .12 * go, 13, s * stride - (.35 + .55 * Math.max(0, -s)) * go, 12, 5.5, col, o.shoe || '#f4f8f7');
    const arm = (s, col) => limb([neck[0] - .5, neck[1] + 3], s * .8, 9, s * .8 + 1.2 * (go || .3), 9, 4, col);
    c.fillStyle = '#0003'; c.beginPath(); c.ellipse(2, 1, 15, 3, 0, 0, 7); c.fill();
    leg(-sw, '#8a5a41'); const hand = arm(sw, '#8a5a41');
    c.strokeStyle = o.shirt; c.lineWidth = 11; c.beginPath(); c.moveTo(hip[0], hip[1] - 2); c.lineTo(neck[0], neck[1] + 5); c.stroke();
    c.strokeStyle = '#173a41'; c.lineWidth = 6; c.beginPath(); c.moveTo(hip[0] - 4, hip[1] - 7); c.lineTo(neck[0] - 5, neck[1] + 6); c.stroke();
    c.strokeStyle = '#173a41'; c.lineWidth = 9; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(hip[0], hip[1] + 2); c.stroke();
    leg(sw, '#a8714f'); const h2 = arm(-sw, '#a8714f');
    if (o.hike) { c.strokeStyle = '#d5dcdc'; c.lineWidth = 1.6; for (const h of [hand, h2]) { c.beginPath(); c.moveTo(...h); c.lineTo(h[0] - 7, 1); c.stroke(); } }
    c.fillStyle = '#a8714f'; c.beginPath(); c.arc(neck[0] + 3, neck[1] - 5, 6.2, 0, 7); c.fill();
    c.fillStyle = o.cap; c.beginPath(); c.arc(neck[0] + 3, neck[1] - 6.5, 6.4, Math.PI, 0); c.fill(); c.fillRect(neck[0] + 6, neck[1] - 8, 9, 2.4);
    c.restore();
    return [x + (neck[0] + 10) * (o.size || 1), y + (neck[1] - 7) * (o.size || 1)];
  }
  const SHIRTS = ['#2b6cb0', '#e3b23c', '#7a4a8c', '#2f8f6b', '#d9d9d9', '#e07b39', '#29333a'];

  function draw(cv, S, phase, calm) {
    const [c, W, H] = fit(cv), hour = Sim.clockMin(S) / 60, storm = S.stormT > 0;
    let [top, low, far, midc, near, ground, dark] = palette(hour);
    if (storm) { top = mix(top, '#33454d', .75); low = mix(low, '#66797d', .7); far = mix(far, '#4d6067', .6); }
    const km = S.km, x0 = W * .38, y0 = H * .76, here = Sim.elev(km), sc = PX / 1000 * 1.25;
    const yAt = k => y0 - (Sim.elev(k) - here) * sc;
    const sky = c.createLinearGradient(0, 0, 0, H * .8); sky.addColorStop(0, top); sky.addColorStop(1, low); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    if (dark > .4) { c.fillStyle = '#eaf4f2'; c.globalAlpha = (dark - .4) * 1.4; for (let i = 0; i < 60; i++) c.fillRect(hash(i) * W, hash(i + 99) * H * .5, 1.6, 1.6); c.globalAlpha = 1; }
    if (!storm) {
      const night = hour > 20.8, p = night ? (hour - 20.8) / 9 : (hour - 12) / 9, sx = W * (.6 + p * .3), sy = night ? H * (.3 - .1 * p) : H * (.12 + .5 * p * p);
      c.fillStyle = night ? '#eef3ea' : mix('#fff6d8', '#ffb06b', Sim.clamp(p, 0, 1)); c.beginPath(); c.arc(sx, sy, night ? 15 : 24, 0, 7); c.fill();
      if (night) { c.fillStyle = top; c.beginPath(); c.arc(sx - 7, sy - 3, 13, 0, 7); c.fill(); }
    }
    range(c, W, H, km * 16, 230, H * .72, H * .52, far, mix('#f7fbfb', far, .15 + dark * .55), mix(far, low, .35));
    range(c, W, H, km * 45 + 90, 170, H * .8, H * .34, midc, null, mix(midc, low, .18));
    hills(c, W, H, km * 110, H * .84, H * .24, near);
    // Ground follows the true course profile
    const left = km - x0 / PX, right = km + (W - x0) / PX;
    c.fillStyle = ground; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, yAt(km + (x - x0) / PX));
    c.lineTo(W + 8, H); c.fill();
    c.strokeStyle = mix(ground, '#fff4da', .5 - dark * .3); c.lineWidth = 5; c.beginPath();
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, yAt(km + (x - x0) / PX)); c.stroke();
    const dk = mix('#1f5c4a', '#0a2328', dark), lt = mix('#358060', '#113138', dark), rock = mix('#8b8f8d', '#26343a', dark), rockL = mix('#b9bcb6', '#34454b', dark);
    for (let i = Math.floor(left / .045) - 2; i < right / .045 + 2; i++) {
      const k = (i + hash(i) * .8) * .045, x = x0 + (k - km) * PX, y = yAt(k), h = hash(i + 300), e = Sim.elev(k);
      if (k < 0 || k > 100 || Sim.AIDS.some(a => Math.abs(a.km - k) < .09)) continue;
      if (e < 1850 && h < .72) tree(c, x, y + 1, 46 + hash(i + 7) * 62, dk, lt);
      else if (h > .8) { const s = 8 + hash(i + 5) * 16; poly(c, rock, [[x - s, y + 3], [x - s * .6, y - s * .6], [x, y - s * .8], [x + s, y + 3]]); poly(c, rockL, [[x, y - s * .8], [x + s, y + 3], [x + s * .1, y + 3]]); }
    }
    for (let k = Math.max(0, Math.ceil(left)); k <= Math.min(100, right); k++) {     // km boards
      const x = x0 + (k - km) * PX, y = yAt(k); c.fillStyle = '#5b4636'; c.fillRect(x - 1.5, y - 30, 3, 31);
      c.fillStyle = '#fff'; c.fillRect(x - 15, y - 45, 30, 18); c.fillStyle = '#0c2b31'; c.font = '700 14px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.fillText(k, x, y - 31);
    }
    for (const a of [...Sim.AIDS, { km: 0, arch: 'Start' }, { km: 100, arch: 'Finish' }]) {
      if (a.km < left - .15 || a.km > right + .15) continue;
      const x = x0 + (a.km - km) * PX, y = yAt(a.km);
      if (a.arch) { c.strokeStyle = '#d8351f'; c.lineWidth = 12; c.beginPath(); c.moveTo(x - 42, y + 3); c.lineTo(x - 42, y - 88); c.lineTo(x + 42, y - 88); c.lineTo(x + 42, y + 3); c.stroke(); c.fillStyle = '#d8351f'; c.fillRect(x - 48, y - 106, 96, 26); c.fillStyle = '#fff'; c.font = '700 20px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.fillText(a.arch, x, y - 86); continue; }
      const tx = x + 62;
      poly(c, '#f4f8f7', [[tx - 48, y + 14], [tx - 48, y - 42], [tx + 48, y - 42], [tx + 48, y + 14]]); poly(c, '#cfdedd', [[tx + 16, y + 14], [tx + 16, y - 42], [tx + 48, y - 42], [tx + 48, y + 14]]);
      poly(c, '#d8351f', [[tx - 56, y - 40], [tx, y - 74], [tx + 56, y - 40]]); poly(c, '#a92513', [[tx, y - 74], [tx + 56, y - 40], [tx + 16, y - 40]]);
      c.fillStyle = '#0c2b31'; c.font = '600 13px Barlow,sans-serif'; c.textAlign = 'center'; c.fillText(a.name, tx, y - 24);
      c.fillStyle = '#7b5a3e'; c.fillRect(tx - 40, y - 12, 80, 6);
    }
    const steep = k => Sim.grade(k) > .08;
    S.rivals.forEach((r, i) => {
      if (r.out || r.end || r.km < left || r.km > right || (S.t < .5 && i > 8)) return;
      const x = x0 + (r.km - km) * PX + (S.km < .3 ? (i % 6) * 11 - 50 : 0), y = yAt(r.km) - 3 - (i % 3);
      const head = runner(c, x, y, phase * .97 + i * 1.7, { shirt: SHIRTS[i % 7], cap: SHIRTS[(i + 3) % 7], still: calm || r.stop > 0, hike: steep(r.km), size: .9 });
      if (dark > .5) { c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(...head, 2.5, 0, 7); c.fill(); }
      if (Math.abs(r.km - km) > .03 && S.km > .3) { c.fillStyle = dark > .4 || storm ? '#fff' : '#0c2b31'; c.font = '600 13px Barlow,sans-serif'; c.textAlign = 'center'; c.fillText(r.name.split(' ')[0], x, y - 62); }
    });
    if (dark > 0) { c.fillStyle = '#04141b'; c.globalAlpha = dark * .3; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    const hike = S.hike && steep(km), me = { shirt: S.jacket && storm ? '#f0c23a' : '#d8351f', cap: '#f4f8f7', still: calm || S.stop > 0 || !!S.done, hike, size: 1.12 };
    if (dark > .3) {                                           // headlamp beam sits behind the runner
      const hx = x0 + 17, hy = y0 - 61, g = c.createLinearGradient(hx, 0, hx + 230, 0), a = .5 * dark * (S.lamp < 1 ? .5 : 1), s = Sim.grade(km) * 1.25 * 200;
      g.addColorStop(0, `rgba(255,243,196,${a})`); g.addColorStop(1, 'rgba(255,243,196,0)'); poly(c, g, [[hx, hy], [hx + 230, hy + 5 - s], [hx + 230, hy + 100 - s]]);
    }
    runner(c, x0, y0 - 1, phase, me);
    if (storm) { c.strokeStyle = '#dbe9ec88'; c.lineWidth = 1.3; c.beginPath(); const t = calm ? 0 : phase * 60;
      for (let i = 0; i < 110; i++) { const x = (hash(i) * (W + 60) - t * .4 % W + W * 2) % (W + 60), y = (hash(i + 40) * H + t * (1 + hash(i))) % H; c.moveTo(x, y); c.lineTo(x - 5, y + 14); } c.stroke(); }
  }

  function profile(cv, S) {
    const [c, W, H] = fit(cv), pad = Math.max(16, (W - 1240) / 2), w = W - pad * 2, X = k => pad + k / 100 * w, Y = e => H - 22 - (e - 950) / 1400 * (H - 48);
    const area = (a, b, col) => { if (b <= a) return; c.fillStyle = col; c.beginPath(); c.moveTo(X(a), H - 20); for (let k = a; k < b; k += .5) c.lineTo(X(k), Y(Sim.elev(k))); c.lineTo(X(b), Y(Sim.elev(b))); c.lineTo(X(b), H - 20); c.fill(); };
    area(0, 100, '#3c7f89'); area(0, S.km, '#cfe6e5');
    c.textAlign = 'center'; c.font = '600 13px Barlow,sans-serif';
    Sim.AIDS.forEach((a, i) => { const x = X(a.km), y = Y(Sim.elev(a.km)); c.fillStyle = '#ffffff70'; c.fillRect(x - .5, y, 1, H - 20 - y); c.fillStyle = '#fff'; c.fillText(W > 900 ? `${a.name} ${a.km}` : a.km, x + (W > 900 && i === 5 ? -28 : W > 900 && i === 6 ? 26 : 0), H - 5); });
    for (const r of S.rivals) if (!r.out && !r.end) { c.fillStyle = '#ffd9a8'; c.beginPath(); c.arc(X(r.km), Y(Sim.elev(r.km)), 3, 0, 7); c.fill(); }
    const x = X(S.km), y = Y(Sim.elev(S.km));
    c.fillStyle = '#d8351f'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7, y - 11); c.arc(x, y - 14, 7.5, Math.PI * .85, Math.PI * .15); c.closePath(); c.fill(); c.stroke();
  }

  // Finish chart: gap to the best rival at each km. Above the line = you were ahead.
  function gapChart(cv, S, best, worst) {
    const [c, W, H] = fit(cv), css = getComputedStyle(cv), ink = css.color, pts = Sim.gapCurve(S); if (pts.length < 2) return;
    const probe = n => { cv.style.color = `var(${n})`; const v = getComputedStyle(cv).color; cv.style.color = ''; return v; }, line = probe('--line'), soft = probe('--soft'), fill = probe('--fill');
    const hi = Math.max(4, ...pts.map(p => -p.gap)), lo = Math.min(-4, ...pts.map(p => -p.gap)), L = 52, X = k => L + k / 100 * (W - L - 14), Y = v => 22 + (hi - v) / (hi - lo) * (H - 56);
    c.font = '500 13px Barlow,sans-serif';
    const band = (sec, col) => { if (!sec) return; c.globalAlpha = .16; c.fillStyle = col; c.fillRect(X(sec.a), 14, X(sec.b) - X(sec.a), H - 42); c.globalAlpha = 1; };
    band(best, fill); band(worst, '#d8351f');
    const raw = (hi - lo) / 4, stepv = [1, 2, 5, 10, 15, 30, 60, 120, 240].find(s => s >= raw) || 240;
    c.textAlign = 'right';
    for (let v = Math.ceil(lo / stepv) * stepv; v <= hi; v += stepv) { c.strokeStyle = v ? line : ink; c.lineWidth = 1; c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - 14, Y(v)); c.stroke(); c.fillStyle = soft; c.fillText(v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} min` : 'level', L - 6, Y(v) + 4); }
    c.textAlign = 'center'; for (const k of [0, 20, 40, 60, 80, 100]) c.fillText(k ? `${k} km` : '0', Math.min(X(k), W - 24), H - 8);
    c.strokeStyle = '#d8351f'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(X(p.km), Y(-p.gap))); c.stroke();
  }
  return { draw, profile, gapChart };
})();
