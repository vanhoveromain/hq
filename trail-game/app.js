/* The page: builds the controls, runs the clock, shows dialogs and the finish. */
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const KEY = 'ridge100.race', BEST = 'ridge100.best', NAME = 'ridge100.runner';
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } } };
  const hm = t => { const m = Math.max(0, Math.round(t)); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
  const span = t => t < 59.5 ? `${Math.max(1, Math.round(t))} min` : hm(t);
  const clock = m => { m = Math.floor(m) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (id, html) => { const e = $(id); if (e._h !== html) { e._h = html; e.innerHTML = html; } };   // only touch the page when something changed

  let S = null, demo = Sim.create({ seed: 4 }), paused = false, rate = 1, phase = 0, owed = 0, last = 0, lastUi = 0, lastSave = 0, open = '';
  let setup = { type: 'diesel', bag: { compote: 3, gel: 3, bar: 2, candy: 2 } }, aid = null;
  demo.km = 9.3; demo.t = 390; demo.rivals.forEach((r, i) => { r.km = i < 3 ? 9.1 + i * .29 : 7 + i * .1; });

  /* ---------- Bag steppers, shared by the start screen and the aid stations ---------- */
  const total = bag => Object.values(bag).reduce((a, b) => a + b, 0);
  const steppers = (bag, where) => Object.entries(Sim.FOODS).map(([id, f]) => `<div class="item"><span><b>${f.name}</b><small>${f.carbs} g carbs. ${f.note}</small></span>
    <button type="button" id="${where}-${id}-less" data-food="${id}" data-d="-1" aria-label="One less ${f.name.toLowerCase()}" ${bag[id] ? '' : 'disabled'}>−</button><output>${bag[id]}</output>
    <button type="button" id="${where}-${id}-more" data-food="${id}" data-d="1" aria-label="One more ${f.name.toLowerCase()}" ${total(bag) < Sim.BAG_MAX ? '' : 'disabled'}>+</button></div>`).join('');
  function redraw(el, html) {                                 // rebuild a block but keep keyboard focus
    const id = document.activeElement?.id; el.innerHTML = html; if (id) { const e = $(id); e && !e.disabled ? e.focus() : 0; }
  }
  const packed = bag => { const g = Object.entries(bag).reduce((a, [k, n]) => a + n * Sim.FOODS[k].carbs, 0); return `${total(bag)} of ${Sim.BAG_MAX} items, ${g} g carbs`; };

  /* ---------- Start screen ---------- */
  function drawSetup() {
    redraw($('types'), Object.entries(Sim.TYPES).map(([id, t]) => `<button type="button" id="type-${id}" data-type="${id}" aria-pressed="${setup.type === id}">${t.name}<small>${t.note}</small></button>`).join(''));
    redraw($('pack'), steppers(setup.bag, 'pack')); $('packCount').textContent = packed(setup.bag);
    const best = store.get(BEST) || [];
    $('records').innerHTML = best.length ? `<h2>Your best races</h2><table>${best.slice(0, 3).map(b => `<tr><td>${esc(b.name)}</td><td>${hm(b.t)}</td><td>place ${Number(b.place)}</td></tr>`).join('')}</table>` : '';
  }
  $('types').onclick = e => { const b = e.target.closest('[data-type]'); if (b) { setup.type = b.dataset.type; drawSetup(); } };
  const bump = (bag, e) => { const b = e.target.closest('[data-food]'); if (!b) return false; const n = bag[b.dataset.food] + +b.dataset.d; if (n < 0 || (+b.dataset.d > 0 && total(bag) >= Sim.BAG_MAX)) return false; bag[b.dataset.food] = n; return true; };
  $('pack').onclick = e => { if (bump(setup.bag, e)) drawSetup(); };
  $('form').onsubmit = e => {
    e.preventDefault(); const name = $('name').value.trim() || 'You'; store.set(NAME, { name: $('name').value.trim(), ...setup });
    S = Sim.create({ name, type: setup.type, bag: setup.bag }); paused = false; rate = 1; show();
    scrollTo(0, 0);
  };

  /* ---------- Race controls ---------- */
  const FOOD_KEYS = { q: 'compote', w: 'gel', e: 'bar', r: 'candy' };
  function drawControls() {
    set('speed', `<button id="pause" data-pause aria-pressed="${paused}">${paused ? 'Resume' : 'Pause'}</button>` + [1, 2, 4].map(r => `<button id="rate-${r}" data-rate="${r}" aria-pressed="${!paused && rate === r}" aria-label="Speed ${r} times">${r}×</button>`).join(''));
    set('effort', Sim.EFFORTS.map((x, i) => `<button id="effort-${i}" data-i="${i}" aria-pressed="${S.effort === i}">${x.name}</button>`).join(''));
    set('drink', Sim.DRINKS.map((x, i) => `<button id="drink-${i}" data-i="${i}" aria-pressed="${S.drink === i}">${x.name}</button>`).join(''));
    set('foods', Object.entries(Sim.FOODS).map(([id, f]) => `<button id="food-${id}" data-food="${id}" ${S.bag[id] ? '' : 'disabled'}>${f.name}<small>${S.bag[id]} left</small></button>`).join('') + `<button id="food-salt" data-salt ${S.tabs ? '' : 'disabled'}>Salt<small>${S.tabs} left</small></button>`);
    $('hike').checked = S.hike;
  }
  // Rebuilding buttons would drop keyboard focus, so put it back
  function ui() { const id = document.activeElement?.id; drawControls(); drawRead(); if (id && document.activeElement?.id !== id) $(id)?.focus({ preventScroll: true }); }
  $('speed').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.rate) { rate = +b.dataset.rate; paused = false; } else paused = !paused; save(); ui(); };
  $('effort').onclick = e => { const b = e.target.closest('button'); if (b) { S.effort = +b.dataset.i; ui(); } };
  $('drink').onclick = e => { const b = e.target.closest('button'); if (b) { S.drink = +b.dataset.i; ui(); } };
  $('hike').onchange = e => { S.hike = e.target.checked; };
  $('foods').onclick = e => { const b = e.target.closest('button'); if (!b) return; 'salt' in b.dataset ? Sim.takeSalt(S) : Sim.eat(S, b.dataset.food); ui(); };
  addEventListener('keydown', e => {
    if (!S || S.done || $('dlg').open || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'p' || (k === ' ' && !e.target.closest('button,input'))) { paused = !paused; e.preventDefault(); }
    else if (k >= '1' && k <= '4') S.effort = +k - 1;
    else if (FOOD_KEYS[k]) Sim.eat(S, FOOD_KEYS[k]);
    else if (k === 's') Sim.takeSalt(S);
    else return;
    ui();
  });

  const BARS = [['energy', 'Energy', 30], ['water', 'Hydration', 45], ['salt', 'Salt', 35], ['stomach', 'Stomach', 35], ['legs', 'Legs', 35], ['morale', 'Morale', 35]];
  function field() {
    return [...S.rivals.filter(r => !r.out).map(r => ({ r, name: r.name, km: r.km, end: r.end })), { me: 1, name: S.name, km: S.km, end: S.done === 'finish' ? S.t : 0 }]
      .sort((a, b) => a.end && b.end ? a.end - b.end : a.end ? -1 : b.end ? 1 : b.km - a.km || (a.me ? -1 : 1));
  }
  function gapText(x) { if (x.me) return S.stop > 0 ? 'stopped' : ''; if (x.end && !S.done) return 'finished'; const g = Math.round(Sim.gap(S, x.r)); return g === 0 ? 'with you' : `${Math.abs(g)} min ${g > 0 ? 'ahead' : 'behind'}`; }
  function drawRead() {
    const rank = S.done ? S.rank : field().findIndex(x => x.me) + 1, g = Sim.grade(S.km);
    $('clock').textContent = clock(Sim.clockMin(S)); $('time').textContent = hm(S.t); $('rank').textContent = S.t < 1 ? '–' : `${rank} of ${S.rivals.length + 1}`; $('dist').textContent = `${S.km.toFixed(1)} km`;
    set('bars', BARS.map(([k, n, low]) => `<div class="bar ${S[k] < low ? 'low' : ''}"><span>${n}</span><i><b style="width:${Math.round(S[k])}%"></b></i><span>${Math.round(S[k])}</span></div>`).join(''));
    $('gut').textContent = `${Math.round(S.gut)} g still digesting${S.gut > 70 ? ', too much' : ''}`; $('flask').textContent = `${(S.flask / 1000).toFixed(1)} L left`;
    $('who').textContent = S.name === 'You' ? 'Your runner' : S.name;
    const a = Sim.AIDS[S.nextAid] || { km: 100, name: 'the finish' }, d = a.km - S.km;
    const up = Math.round(Sim.climbBetween(S.km, a.km) / 10) * 10;
    set('next', `<b>${d.toFixed(1)} km to ${a.name}</b>, ${up ? `${up} m still to climb` : 'no more climbing'}`);
    $('caption').textContent = S.stop > 0 ? `Stopped, ${Math.ceil(S.stop)} min left` : `${g > .02 ? `Climbing, ${Math.round(g * 100)}%` : g < -.02 ? `Descending, ${Math.round(-g * 100)}%` : 'Rolling'}. ${Sim.speed(S).toFixed(1)} km/h`;
    $('banner').hidden = !(paused && !$('dlg').open); $('banner').textContent = 'Paused';
    const f = field(), me = f.findIndex(x => x.me), pick = new Set([0, 1, 2, me - 2, me - 1, me, me + 1, me + 2]);
    set('standings', f.map((x, i) => pick.has(i) ? `<li class="${x.me ? 'me' : ''}"><span>${i + 1}</span><span>${esc(x.name)}</span><span>${gapText(x)}</span></li>` : '').join(''));
    set('log', S.log.map(l => `<li class="${l.tone}"><time>${clock(Sim.START_CLOCK + l.t)}</time>${esc(l.text)}</li>`).join(''));
  }

  /* ---------- Dialogs ---------- */
  const dlg = $('dlg');
  dlg.addEventListener('cancel', e => e.preventDefault());     // a decision is needed, Escape cannot skip it
  function drawAid() {
    const i = S.pending.aid, a = Sim.AIDS[i], next = Sim.AIDS[i + 1] || { km: 100, name: 'the finish' }, m = Sim.aidMinutes(aid.acts);
    redraw(dlg, `<h2>${a.name}, km ${a.km}</h2><p>You are in position ${S.rank}. Next: ${next.name} in ${next.km - a.km} km, with ${Math.round(Sim.climbBetween(a.km, next.km) / 10) * 10} m of climbing.</p>
      <p><small>Energy ${Math.round(S.energy)}, hydration ${Math.round(S.water)}, salt ${Math.round(S.salt)}, stomach ${Math.round(S.stomach)}, legs ${Math.round(S.legs)}, morale ${Math.round(S.morale)}</small></p>
      <h3>What do you do here?</h3><div class="acts">${Object.entries(Sim.AID_ACTIONS).map(([id, x]) => `<button id="act-${id}" data-act="${id}" aria-pressed="${aid.acts.includes(id)}" ${id === 'shoes' && S.shoes ? 'disabled' : ''}><span>${x.name}, ${x.min} min</span><small>${x.note}</small></button>`).join('')}</div>
      <h3>Restock the bag</h3><p><small>${packed(aid.bag)}. Water and salt are refilled for you.</small></p>${steppers(aid.bag, 'aid')}
      <button class="go" id="leave">Leave after ${m} min</button>`);
  }
  function dialogs() {
    const p = S?.pending, id = p ? (p.event || 'aid' + p.aid) : '';
    if (id === open) return;
    open = id;
    if (!p) { if (dlg.open) dlg.close(); return; }
    if (p.event) {
      const ev = Sim.EVENTS[p.event];
      dlg.innerHTML = `<h2>${ev.title}</h2><p>${esc(ev.text(S))}</p><div class="choices">${ev.choices.map((c, i) => `<button data-choice="${i}">${c.label}<small>${c.hint}</small></button>`).join('')}</div>`;
    } else { aid = { acts: [], bag: { ...setup.bag } }; drawAid(); }
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  dlg.onclick = e => {
    const b = e.target.closest('button'); if (!b || !S?.pending) return;
    if (b.dataset.choice) Sim.choose(S, +b.dataset.choice);
    else if (b.dataset.act) { const a = b.dataset.act; aid.acts = aid.acts.includes(a) ? aid.acts.filter(x => x !== a) : [...aid.acts, a]; return drawAid(); }
    else if (b.dataset.food) { if (bump(aid.bag, e)) drawAid(); return; }
    else if (b.id === 'leave') { setup.bag = { ...aid.bag }; Sim.leaveAid(S, aid.acts, aid.bag); }
    dialogs(); save(); ui();
  };

  /* ---------- Finish ---------- */
  let zones = [];
  function drawResult() {
    const ok = S.done === 'finish', curve = Sim.gapCurve(S), g = k => curve.find(p => p.km === k)?.gap, stops = [0, ...Sim.AIDS.map(a => a.km), 100];
    const secs = stops.slice(1).map((b, i) => ({ a: stops[i], b, d: g(stops[i]) - g(b) })).filter(s => Number.isFinite(s.d)).sort((x, y) => y.d - x.d);
    const best = secs[0]?.d > .5 ? secs[0] : null, worst = secs.at(-1)?.d < -.5 ? secs.at(-1) : null; zones = [best, worst];
    const title = !ok ? `Race over at km ${Math.floor(S.km)}` : S.place === 1 ? `${S.name === 'You' ? 'You win' : esc(S.name) + ' wins'} the Ridge 100` : `Place ${S.place} of ${S.rivals.length + 1}`;
    const rows = S.splits.map(s => [Sim.AIDS[s.aid].name, s.t, s.rank]); if (ok) rows.push(['Finish', S.t, S.place]);
    const tips = [];
    if (S.eaten / (S.t / 60) < 45) tips.push(`You ate ${Math.round(S.eaten / (S.t / 60))} g of carbs per hour. Aim for 50 to 65.`);
    if (S.aidMin > 40) tips.push(`You spent ${Math.round(S.aidMin)} min in aid stations.`);
    if (ok && S.legs > 50) tips.push('Your legs still had plenty left. You can push earlier.');
    if (ok && S.energy > 60) tips.push('You finished with energy to spare. Spend more of it in the last third.');
    if (S.legs < 25) tips.push('Your legs were empty. Take the early descents more gently.');
    if (S.stomach < 25) tips.push('Your stomach suffered. Vary the food and take soup at an aid station.');
    const win = field().find(x => x.end && !x.me)?.end;
    $('result').innerHTML = `<p class="big">${title}</p><p>${ok ? `Finished in ${hm(S.t)}${S.place > 1 && win ? `, ${span(S.t - win)} behind the winner` : win ? `, ${span(win - S.t)} ahead of second place` : ''}.` : esc(S.done)}</p>
      ${tips.length ? `<p><b>Next time:</b> ${tips.slice(0, 3).join(' ')}</p>` : ''}
      <div class="row"><button class="go" id="again">Race again</button></div>
      <div class="cols"><div><h2>Gap to the best rival</h2><p><small>Above level, you were ahead.${best ? ` Best section: km ${best.a} to ${best.b}, ${Math.round(best.d)} min gained (blue).` : ''}${worst ? ` Worst: km ${worst.a} to ${worst.b}, ${Math.round(-worst.d)} min lost (red).` : ''}</small></p><canvas id="gapchart" role="img" aria-label="Gap to the best rival over the race"></canvas>
      <h2>Splits</h2><table><tr><th>Point</th><th>Race time</th><th>Position</th></tr>${rows.map(r => `<tr><td>${r[0]}</td><td>${hm(r[1])}</td><td>${r[2]}</td></tr>`).join('')}</table></div>
      <div><h2>${ok ? 'Final ranking' : 'Finishers'}</h2><table>${field().filter(x => x.end).map((x, i) => `<tr><td>${i + 1}. ${x.me ? `<b>${esc(x.name)}</b>` : esc(x.name)}</td><td>${hm(x.end)}</td></tr>`).join('')}${S.rivals.filter(r => r.out).map(r => `<tr><td>${r.name}</td><td>out, km ${Math.round(r.km)}</td></tr>`).join('')}${ok ? '' : `<tr><td><b>${esc(S.name)}</b></td><td>out, km ${Math.floor(S.km)}</td></tr>`}</table></div></div>`;
    $('again').onclick = () => { S = null; store.set(KEY, null); drawSetup(); show(); scrollTo(0, 0); };
    Scene.gapChart($('gapchart'), S, ...zones);
  }
  function finish() {
    if (S.done === 'finish' && !S.saved) { S.saved = 1; store.set(BEST, [...(store.get(BEST) || []), { name: S.name, t: S.t, place: S.place }].sort((a, b) => a.t - b.t).slice(0, 5)); }
    save(); drawRead(); show(); scrollTo(0, 0);
  }

  /* ---------- Views, saving and the main loop ---------- */
  function show() {
    $('setup').hidden = !!S; $('race').hidden = !S || !!S.done; $('result').hidden = !S?.done; $('caption').hidden = !S || !!S.done; $('banner').hidden = true; $('top').hidden = !S;
    if (S?.done) drawResult(); else if (S) ui();
    dialogs();
  }
  const save = () => { if (S) store.set(KEY, S); };
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden && S && !S.done) { paused = true; save(); ui(); } });
  addEventListener('resize', () => { if (S?.done) Scene.gapChart($('gapchart'), S, ...zones); });
  new MutationObserver(() => { if (S?.done) Scene.gapChart($('gapchart'), S, ...zones); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    const running = S && !S.done && !S.pending && !paused;
    if (running) {
      owed += dt * rate;                                       // one real second is one race minute at 1x
      while (owed >= .25 && !S.done && !S.pending) { Sim.step(S); owed -= .25; }
      if (S.done) finish(); else if (S.pending) { owed = 0; ui(); dialogs(); save(); }
      if (now - lastUi > 200 && !S.done) { lastUi = now; ui(); }
      if (now - lastSave > 4000) { lastSave = now; save(); }
    }
    if (running || !S) phase += dt * 9 * (S ? Math.min(1.5, .8 + rate * .2) : 1);
    // Draw between steps so the trail scrolls smoothly
    let view = S || demo;
    if (running && !S.done && S.stop <= 0) view = { ...S, km: Math.min(100, S.km + Sim.speed(S) * owed / 60) };
    if (!S && !calm.matches) demo.km = 9.3 + (now / 1000 * .02) % 12;
    if (!S) demo.rivals.forEach((r, i) => { if (i < 3) r.km = demo.km - .2 + i * .27; });
    Scene.draw($('scene'), view, phase, calm.matches || (S && !running)); Scene.profile($('profile'), S ? view : { km: 0, rivals: [] });
    requestAnimationFrame(frame);
  }
  function start(d) {
    const who = store.get(NAME); if (who?.bag) { setup = { type: Sim.TYPES[who.type] ? who.type : 'diesel', bag: { ...setup.bag, ...who.bag } }; $('name').value = who.name || ''; }
    if (d?.name) $('name').value = d.name; if (d?.setup) setup = d.setup;
    const old = d?.S || store.get(KEY); if (old?.v === 1) { S = old; paused = !S.done; }
    drawSetup(); show(); requestAnimationFrame(frame);
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ S, setup, name: $('name').value }));
  hot?.ready ? hot.ready(start) : start(hot?.data);
}
