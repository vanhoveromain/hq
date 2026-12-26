/* Ridge 100: race engine. No DOM here, so the same file runs in the page and in Node (balance.mjs).
   The whole race is one plain object (S), which is what gets saved. Time is in race minutes. */
const Sim = (() => {
  const LENGTH = 100, START_CLOCK = 12 * 60, CUTOFF = 20 * 60;

  /* ---------- Course ---------- */
  // [km, elevation]. The line between points is eased; total climb is 5,000 m.
  const POINTS = [[0,1030],[4,1120],[10,1830],[14,1240],[21,2080],[27,1350],[31,1480],[37,2280],[42,1560],[46,1650],
    [52,2140],[57,1180],[62,1320],[69,2190],[74,1480],[78,1600],[83,2020],[87,1300],[91,1520],[93,1400],[95,1480],[100,1030]];
  const AIDS = [[14,'Combe Noire'],[27,'Lac aux Fées'],[42,'Refuge du Vent'],[57,'Val-Serein'],[74,'Les Airelles'],[87,'Pont-Cassé'],[93,'La Chapelle']]
    .map(([km, name]) => ({ km, name }));
  const PEAKS = [[10,'Col du Corbeau'],[21,'Tête Grise'],[37,'Grand Replat'],[52,"Pas de l'Ours"],[69,'Crête du Soir'],[83,'La Dernière']]
    .map(([km, name]) => ({ km, name }));

  function exactElev(km) {
    km = Math.max(0, Math.min(LENGTH, km));
    let i = 1;
    while (i < POINTS.length - 1 && POINTS[i][0] < km) i++;
    const [a, ea] = POINTS[i - 1], [b, eb] = POINTS[i];
    return ea + (eb - ea) * (1 - Math.cos(Math.PI * (km - a) / (b - a))) / 2;
  }
  // Looked up from a table (one value per 10 m): the race asks for the slope thousands of times
  const TABLE = Array.from({ length: LENGTH * 100 + 2 }, (_, i) => exactElev(i / 100));
  function elev(km) {
    const x = Math.max(0, Math.min(LENGTH, km)) * 100, i = Math.floor(x);
    return TABLE[i] + (TABLE[i + 1] - TABLE[i]) * (x - i);
  }
  const grade = km => (elev(km + .05) - elev(km - .05)) / 100;
  function climbBetween(a, b) {
    let up = 0;
    for (let k = a; k < b; k += .1) up += Math.max(0, elev(Math.min(b, k + .1)) - elev(k));
    return up;
  }

  /* ---------- Tuning tables ---------- */
  // v: flat-equivalent km/h. burn: energy points per hour (1 point = 5 g carbs). legs: damage per hour.
  const EFFORTS = [
    { id: 'easy',   name: 'Easy',   v: 11.5, burn: 12, legs: 2.8, gut: 4 },
    { id: 'steady', name: 'Steady', v: 12.9, burn: 16, legs: 4.2, gut: 3 },
    { id: 'push',   name: 'Push',   v: 14.2, burn: 22.5, legs: 6.4, gut: 0 },
    { id: 'attack', name: 'Attack', v: 15.6, burn: 35, legs: 11.5, gut: -9 }];
  const FOODS = {
    compote: { name: 'Compote', carbs: 20, stomach: -1, morale: 0, note: 'Gentle' },
    gel:     { name: 'Gel', carbs: 28, stomach: -4, morale: 0, note: 'Strong, hard on the stomach' },
    bar:     { name: 'Bar', carbs: 40, stomach: -3, morale: 1, note: 'Most carbs, bad at high effort' },
    candy:   { name: 'Candy', carbs: 15, stomach: -1, morale: 4, note: 'Lifts morale' } };
  const DRINKS = [{ name: 'Sip', ml: 350 }, { name: 'Normal', ml: 600 }, { name: 'Drink a lot', ml: 900 }];
  const TYPES = {
    climber:   { name: 'Climber', note: '5% faster uphill' },
    diesel:    { name: 'Diesel', note: 'Burns 10% less energy' },
    descender: { name: 'Descender', note: 'Descents hurt the legs 35% less' } };
  const BAG_MAX = 10, WATER_MAX = 1500, SALT_MAX = 5;
  const AID_ACTIONS = {
    soup:    { name: 'Soup and potatoes', min: 3, note: '45 g carbs, salt, settles the stomach' },
    cola:    { name: 'Cola', min: 1, note: '25 g carbs, morale' },
    cool:    { name: 'Cold sponge', min: 1, note: 'Less sweating for an hour' },
    massage: { name: 'Leg massage', min: 5, note: 'Legs +10' },
    shoes:   { name: 'Fresh shoes', min: 4, note: 'Legs +4, then 18% less damage. Once only' },
    nap:     { name: 'Short nap', min: 15, note: 'Morale +25, stomach +20, legs +6' } };

  /* ---------- Rivals (all invented) ---------- */
  // v: pace, fade: how much they start fast and slow down, up/down: terrain skill, risk: chance to drop out
  const RIVALS = [
    ['Ilse Brandt', 12.75, .5, 1.03, 1, .06], ['Marek Dvorsky', 12.95, 1.6, 1, 1.04, .22], ['Noa Peretti', 12.6, .1, 1, 1.03, .04],
    ['Tomás Arrieta', 12.55, .9, 1.05, .97, .12], ['Signe Aune', 12.4, -.3, 1.01, 1, .03], ['Luc Verhelst', 12.3, .8, .98, 1.05, .12],
    ['Yuki Tanabe', 12.1, .2, 1.02, .99, .05], ['Owen Pryce', 12.3, 1.9, .99, 1.02, .28], ['Carla Montes', 11.8, .3, 1, 1, .06],
    ['Jonas Eklund', 11.6, .5, 1, 1, .08], ['Aïcha Benali', 11.5, 0, 1.02, 1, .05], ['Pieter Maes', 11.2, .8, 1, 1.01, .1],
    ['Rosa Lindqvist', 10.9, .3, 1, 1, .08], ['Hugo Ferrand', 10.6, .9, .99, 1, .12], ['Elena Moravec', 10.2, .2, 1, 1, .05]];

  const RIVAL_PACE = .91;                                // one dial for overall difficulty

  /* ---------- Helpers ---------- */
  const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
  // Seeded random numbers: the seed lives in S, so a saved race continues the same way.
  function rnd(S) {
    S.seed = (S.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const between = (S, a, b) => a + (b - a) * rnd(S);
  function add(S, o) { for (const k in o) S[k] = clamp(S[k] + o[k]); }
  function log(S, text, tone = '') { S.log.unshift({ t: S.t, text, tone }); S.log.length = Math.min(S.log.length, 40); }
  const clockMin = S => START_CLOCK + S.t;
  const isNight = S => clockMin(S) > 20.5 * 60;
  // 0 at cool, 1 at the hottest moment (15:00)
  const heat = S => S.stormT > 0 ? 0 : clamp(1 - Math.abs(clockMin(S) - 15 * 60) / 240, 0, 1);
  const slopeSpeed = g => g >= 0 ? 1 / (1 + 10 * g) : g > -.1 ? 1 - 1.2 * g : Math.max(.75, 1.12 + 1.7 * (g + .1));

  /* ---------- New race ---------- */
  function create({ seed = (Math.random() * 2 ** 31) | 0, name = 'You', type = 'diesel', bag } = {}) {
    const S = { v: 1, seed, name, type, t: 0, km: 0, energy: 100, water: 100, salt: 100, stomach: 100, legs: 100, morale: 75,
      gut: 0, recent: [], bag: { compote: 3, gel: 3, bar: 2, candy: 2, ...bag }, flask: WATER_MAX, tabs: SALT_MAX,
      effort: 1, hike: true, drink: 1, stop: 0, pending: null, done: null, log: [], warned: {},
      stormT: 0, jacket: false, coolT: 0, shoes: false, surgeT: 0, lamp: 1, bonk: 0, cramp: 0, eaten: 0, aidMin: 0,
      marks: [0], splits: [], rank: 1, place: 0, events: [], nextAid: 0 };
    S.rivals = RIVALS.map(([n, v, fade, up, down, risk]) => ({ name: n, v: v * RIVAL_PACE * between(S, .972, 1.022), fade, up, down, km: 0, stop: 0, aid: 0,
      boost: 0, quit: rnd(S) < risk ? between(S, 35, 92) : 0, out: false, marks: [0], end: 0 }));
    // Random events: one per slot, drawn without repeats. The storm has its own window.
    const pool = ['attack', 'turn', 'stone', 'fans', 'pack', 'stream', 'poles', 'slip', 'friend'];
    for (const km of [7, 18, 32, 45, 62, 79]) {
      const id = pool.splice(Math.floor(rnd(S) * pool.length), 1)[0];
      S.events.push({ km: km + between(S, 0, 5), id });
    }
    S.events.push({ km: between(S, 50, 56), id: 'storm' }, { km: between(S, 88.5, 91.5), id: 'finalmove' }, { km: between(S, 75, 78), id: 'lamp' });
    S.events.sort((a, b) => a.km - b.km);
    log(S, 'The gun goes. 100 km and 5,000 m of climbing ahead.');
    return S;
  }

  /* ---------- Events ---------- */
  // Each choice changes S and returns the sentence shown in the race log.
  const nearest = S => S.rivals.filter(r => !r.out && !r.end).sort((a, b) => Math.abs(a.km - S.km) - Math.abs(b.km - S.km))[0];
  const follow = (S, cost) => { S.surgeT = 25; add(S, { energy: -5 * cost, legs: -3.5 * cost, morale: 6 }); };
  const EVENTS = {
    attack: { title: 'A rival attacks', text: S => `${nearest(S)?.name || 'A rival'} surges clear. It looks fast, maybe too fast.`,
      enter: S => { const r = nearest(S); if (r) r.boost = 30; },
      choices: [
        { label: 'Go with the move', hint: 'Faster for 25 min, costs energy and legs', run: S => (follow(S, 1), 'You match the attack. Breathing hard.') },
        { label: 'Hold your own pace', hint: 'Small morale hit', run: S => (add(S, { morale: -4 }), 'You let the move go. It is a long race.') }] },
    finalmove: { title: 'The last climb', text: () => 'Nine kilometres left. Everyone near you is hurting too. This is the moment to spend what you have saved.',
      choices: [
        { label: 'Empty the tank', hint: 'Faster for 25 min, needs energy and legs', run: S => { const ok = S.energy > 25 && S.legs > 20; if (ok) follow(S, 1.2); else add(S, { energy: -8, legs: -6, morale: -6 }); return ok ? 'You go. Nobody expected that.' : 'You try to go, but there is nothing left.'; } },
        { label: 'Stay in control', hint: 'No risk', run: () => 'You keep it tidy to the line.' }] },
    storm: { title: 'Storm on the ridge', text: () => 'Black clouds, thunder, and the first cold drops. The next hour and a half will be wet.',
      enter: S => { S.stormT = 90; S.jacket = false; },
      choices: [
        { label: 'Stop and put on the jacket', hint: '2 min', run: S => (S.stop += 2, S.jacket = true, 'Jacket on. Warm enough to keep moving well.') },
        { label: 'Keep running', hint: 'You get cold: slower, more energy burned', run: S => (add(S, { morale: -5 }), 'You run on, soaked within minutes.') }] },
    lamp: { title: 'Headlamp flickers', text: () => 'The beam is fading and the technical part has not started yet.',
      choices: [
        { label: 'Change the battery now', hint: '2 min', run: S => (S.stop += 2, 'Fresh battery. The trail is bright again.') },
        { label: 'Use low mode', hint: '6% slower at night', run: S => (S.lamp = .94, 'Low mode. You pick your way through the dark.') },
        { label: 'Hope it lasts', hint: 'Even odds: fine, or a fall in the dark', run: S => { if (rnd(S) < .5) return 'The lamp holds. Lucky.'; S.stop += 4; add(S, { legs: -8, morale: -8 }); return 'The lamp dies and you fall. Four minutes gone and a sore knee.'; } }] },
    turn: { title: 'No markers in sight', text: () => 'You have not seen a flag for a few minutes. The path ahead looks well used.',
      choices: [
        { label: 'Check the map', hint: '1 min', run: S => (S.stop += 1, 'The map says right at the wall. Back on course.') },
        { label: 'Trust your instinct', hint: 'Could cost 7 min', run: S => { if (rnd(S) < .6) { add(S, { morale: 3 }); return 'A flag appears. You were right.'; } S.stop += 7; add(S, { morale: -9 }); return 'Wrong valley. Seven minutes lost climbing back.'; } }] },
    stone: { title: 'Stone in the shoe', text: () => 'Something sharp is rubbing under your heel.',
      choices: [
        { label: 'Stop and empty it', hint: '1 min', run: S => (S.stop += 1, 'Stone out. Much better.') },
        { label: 'Ignore it', hint: 'Costs legs and morale', run: S => (add(S, { legs: -6, morale: -4 }), 'It turns into a blister.') }] },
    fans: { title: 'Cowbells on the climb', text: () => 'A crowd lines the path, shouting your name.',
      choices: [
        { label: 'Feed off the noise', hint: 'Morale up, costs some energy', run: S => (add(S, { morale: 14, energy: -4 }), 'You fly through the crowd, grinning.') },
        { label: 'Smile and stay calm', hint: 'Small morale lift', run: S => (add(S, { morale: 6 }), 'High fives, same rhythm.') }] },
    pack: { title: 'Company', text: () => 'A small group runs at a slightly easier rhythm. Someone offers to share the work.',
      choices: [
        { label: 'Run with them for a while', hint: 'Lose about 2 min, morale and stomach recover', run: S => (S.stop += 2, add(S, { morale: 12, stomach: 8 }), 'Stories and jokes. The kilometres pass.') },
        { label: 'Move on alone', hint: 'No change', run: () => 'You wish them luck and move ahead.' }] },
    stream: { title: 'A clear stream', text: () => 'Cold water crosses the trail.',
      choices: [
        { label: 'Fill the flasks', hint: '1 min, small risk for the stomach', run: S => { S.stop += 1; S.flask = WATER_MAX; add(S, { water: 10 }); if (rnd(S) < .2) { add(S, { stomach: -18 }); return 'Flasks full, but the water sits badly.'; } return 'Flasks full of ice-cold water.'; } },
        { label: 'Run through', hint: 'No change', run: () => 'Wet feet, no time lost.' }] },
    poles: { title: 'Broken pole', text: () => 'One of your poles snaps between two rocks.',
      choices: [
        { label: 'Tape it together', hint: '2 min', run: S => (S.stop += 2, 'An ugly fix, but it holds.') },
        { label: 'Carry on with one', hint: 'Costs legs', run: S => (add(S, { legs: -6 }), 'One pole it is. Your legs notice.') }] },
    slip: { title: 'Loose descent', text: () => 'The path drops away over loose stones.',
      choices: [
        { label: 'Take it carefully', hint: 'About 1 min', run: S => (S.stop += 1, 'Slow feet, no drama.') },
        { label: 'Let it run', hint: 'One in three chance of a fall', run: S => { if (rnd(S) > .34) { add(S, { morale: 6 }); return 'You float over the stones.'; } add(S, { legs: -9, morale: -6 }); S.stop += 1; return 'You go down hard. Bruised, but moving.'; } }] },
    friend: { title: 'A runner in trouble', text: () => 'Someone from the early-start race sits by the trail, shivering.',
      choices: [
        { label: 'Stop and help', hint: '3 min, big morale lift', run: S => (S.stop += 3, add(S, { morale: 20 }), 'You share a blanket and call the medics. It feels right.') },
        { label: 'Alert the next marshal', hint: 'Small morale hit', run: S => (add(S, { morale: -5 }), 'You report it at the next post.') }] },
    cramp: { title: 'Cramp', text: S => S.salt < 30 ? 'Your calf locks solid. You are low on salt.' : 'Your quads lock. The legs have taken a beating.',
      choices: [
        { label: 'Stretch it out', hint: '3 min', run: S => (S.stop += 3, add(S, { legs: 3 }), 'The muscle lets go at last.') },
        { label: 'Limp through it', hint: '1 min, costs legs and morale', run: S => (S.stop += 1, add(S, { legs: -7, morale: -7 }), 'You grit your teeth and hobble on.') }] },
    nausea: { title: 'Your stomach turns', text: () => 'Cold sweat. Nothing wants to stay down.',
      choices: [
        { label: 'Walk until it settles', hint: '6 min', run: S => (S.stop += 6, add(S, { stomach: 28 }), 'Slow breathing. The nausea fades.') },
        { label: 'Get it over with', hint: '2 min, lose food and water', run: S => (S.stop += 2, S.gut = 0, add(S, { stomach: 22, water: -12, energy: -5, morale: -8 }), 'Not pretty, but you feel lighter.') }] } };

  function choose(S, i) {
    const id = S.pending?.event;
    if (!id) return;
    S.pending = null;
    log(S, EVENTS[id].choices[i].run(S), 'event');
  }
  function openEvent(S, id) { EVENTS[id].enter?.(S); S.pending = { event: id }; }

  /* ---------- Player actions ---------- */
  function eat(S, id) {
    if (S.done || S.pending || !S.bag[id]) return false;
    const f = FOODS[id];
    if (S.stomach < 12) { log(S, 'You cannot face any food. Ease off first.', 'bad'); return false; }
    S.bag[id]--; S.eaten += f.carbs; S.gut += f.carbs;
    const repeats = S.recent.filter(x => x === id).length;       // the same food again and again gets harder
    const hard = id === 'bar' && S.effort >= 2 ? -4 : 0;
    add(S, { stomach: f.stomach - repeats * 1.1 + hard, morale: f.morale - (repeats > 1 ? 1 : 0) });
    S.recent = [id, ...S.recent].slice(0, 3);
    if (S.gut > 85) log(S, 'That is a lot of food at once. Your stomach protests.', 'bad');
    return true;
  }
  function takeSalt(S) {
    if (S.done || S.pending || !S.tabs) return false;
    S.tabs--;
    if (S.salt > 85) add(S, { stomach: -6 });
    add(S, { salt: 22 });
    return true;
  }
  const aidMinutes = acts => 1 + acts.reduce((s, a) => s + AID_ACTIONS[a].min, 0);
  function leaveAid(S, acts, bag) {
    const i = S.pending?.aid;
    if (i == null) return;
    S.pending = null; S.bag = { ...bag }; S.flask = WATER_MAX; S.tabs = SALT_MAX;
    add(S, { water: 12, morale: 4 });
    for (const a of acts) {
      if (a === 'soup') { S.gut += 45; S.eaten += 45; add(S, { salt: 25, stomach: 9, morale: 3, water: 6 }); }
      if (a === 'cola') { S.gut += 25; S.eaten += 25; add(S, { morale: 5, stomach: 2 }); }
      if (a === 'cool') S.coolT = 60;
      if (a === 'massage') add(S, { legs: 10 });
      if (a === 'shoes' && !S.shoes) { S.shoes = true; add(S, { legs: 4, morale: 3 }); }
      if (a === 'nap') add(S, { morale: 25, stomach: 20, legs: 6 });
    }
    const m = aidMinutes(acts);
    S.stop += m; S.aidMin += m;
    log(S, `${AIDS[i].name}: ${m} min stop.`, 'aid');
  }

  /* ---------- One time step ---------- */
  const condition = S => (S.energy > 35 ? 1 : .55 + .45 * S.energy / 35) * (S.water > 45 ? 1 : .7 + .3 * S.water / 45)
    * (.72 + .28 * (S.legs / 100) ** .8) * (.93 + .07 * Math.min(1, S.morale / 70)) * (S.stomach > 25 ? 1 : .93);

  function speed(S) {
    const g = grade(S.km), e = EFFORTS[S.effort];
    let v = e.v * slopeSpeed(g) * condition(S);
    if (g > .08) v *= S.hike ? .93 : 1;
    if (g > 0 && S.type === 'climber') v *= 1 + .05 * Math.min(1, g / .06);
    if (isNight(S)) v *= .97 * S.lamp;
    if (S.stormT > 0) v *= S.jacket ? .98 : .93;
    if (S.surgeT > 0) v *= 1.07;
    return v;
  }
  function mark(o, from, to, t0, dt) {                   // remember the time at every whole km
    for (let k = Math.floor(from) + 1; k <= Math.floor(to + 1e-9); k++) o.marks[k] = t0 + dt * (k - from) / (to - from);
  }
  function stepRivals(S, dt) {
    for (const r of S.rivals) {
      if (r.out || r.end) continue;
      if (r.quit && r.km >= r.quit) { r.out = true; if (!S.done) log(S, `${r.name} is out of the race at km ${Math.round(r.km)}.`); continue; }
      if (r.stop > 0) { r.stop -= dt; continue; }
      const g = grade(r.km);
      let v = r.v * slopeSpeed(g) * (1 + r.fade * (.035 - .08 * r.km / 100)) * (g > .02 ? r.up : g < -.02 ? r.down : 1);
      if (r.boost > 0) { v *= 1.08; r.boost -= dt; if (r.boost <= 0) r.v *= .985; }
      const from = r.km;
      r.km = Math.min(LENGTH, r.km + v * dt / 60);
      mark(r, from, r.km, S.t, dt);
      if (AIDS[r.aid] && r.km >= AIDS[r.aid].km) { r.aid++; r.stop = between(S, 2, 4.5); }
      if (r.km >= LENGTH) r.end = r.marks[LENGTH];
    }
  }
  function warn(S, key, bad, text) {
    if (bad && !S.warned[key]) { S.warned[key] = 1; log(S, text, 'bad'); }
    else if (!bad && S.warned[key]) S.warned[key] = 0;
  }
  function body(S, dt, moving) {
    const h = dt / 60, e = EFFORTS[S.effort], g = grade(S.km), hot = heat(S), work = moving ? 1 : .25;
    // Energy: burn by effort, refill from the gut
    let burn = e.burn * (g > .03 ? (S.hike ? .84 : 1.15) : g < -.03 ? .85 : 1) * work;
    if (S.type === 'diesel') burn *= .9;
    if (S.stormT > 0 && !S.jacket) burn *= 1.2;
    const absorb = Math.min(S.gut, (50 + .38 * S.stomach) * (S.effort === 3 ? .75 : 1) * (S.water < 35 ? .7 : 1) * h);
    S.gut -= absorb;
    // Water and salt
    const sweat = (380 + 90 * S.effort + 520 * hot * (S.coolT > 0 ? .6 : 1)) * (moving ? 1 : .4);
    const sip = Math.min(S.flask, DRINKS[S.drink].ml * h);
    S.flask -= sip;
    if (S.water >= 99.5 && sip > sweat * h) add(S, { salt: -6 * h, stomach: -5 * h });   // over-drinking
    let gut = e.gut + (S.gut > 70 ? -(S.gut - 70) * .6 : 0) + (S.water < 40 ? -7 : 0) - 3 * hot;
    if (!moving) gut = 8;
    add(S, { energy: absorb / 5 - burn * h, water: (sip - sweat * h) / 30, salt: -(sweat / 62) * h, stomach: gut * h });
    // Legs: descents at speed do the damage
    if (moving) {
      let d = e.legs * (g < -.03 ? 1 + 5 * Math.min(.25, -g) * (S.type === 'descender' ? .3 : 1) : g > .08 ? (S.hike ? .75 : 1.3) : 1);
      if (S.type === 'descender' && g < -.03) d *= .8;
      if (S.shoes) d *= .82;
      if (S.energy < 20) d *= 1.4;
      S.legs = clamp(S.legs - d * h);
    }
    // Morale drifts towards how the race feels
    const feel = 72 + (S.rank <= 3 ? 12 : 0) - (isNight(S) ? 10 : 0) - (S.stormT > 0 ? 8 : 0) - (S.energy < 25 ? 25 : 0)
      - (S.water < 35 ? 15 : 0) - (S.stomach < 35 ? 15 : 0) - (S.legs < 30 ? 12 : 0);
    S.morale = clamp(S.morale + (feel - S.morale) * .35 * h);
    for (const k of ['stormT', 'coolT', 'surgeT', 'cramp']) S[k] = Math.max(0, S[k] - dt);
    S.bonk = S.energy <= 1 ? S.bonk + dt : 0;
    warn(S, 'energy', S.energy < 30, 'Energy is low. Eat now, it takes a while to work.');
    warn(S, 'water', S.water < 45, 'You are getting dehydrated.');
    warn(S, 'flask', S.flask < 1, 'Flasks empty. Hold on until the next aid station.');
    warn(S, 'salt', S.salt < 35, 'Low on salt. Cramps are coming.');
    warn(S, 'stomach', S.stomach < 35, 'Your stomach is unhappy. Ease off, or change food.');
    warn(S, 'legs', S.legs < 35, 'Legs are heavy. Take the descents gently.');
    warn(S, 'bonk', S.bonk > 5, 'You have hit the wall. Eat something or the race is over.');
  }
  function end(S, why) {
    S.done = why;
    let t = S.t;
    // Let the others finish so the ranking and the chart are complete
    const real = S.t;
    while (S.rivals.some(r => !r.out && !r.end) && S.t < CUTOFF + 600) { stepRivals(S, .5); S.t += .5; }
    S.t = real;
    S.place = why === 'finish' ? 1 + S.rivals.filter(r => r.end && r.end < t).length : 0;
    S.rank = S.place || S.rank;
  }
  function updateRank(S) {
    const was = S.rank;
    S.rank = 1 + S.rivals.filter(r => !r.out && r.km > S.km).length;
    if (S.t < 20 || S.rank === was || S.t - (S.rankT || 0) < 6) return;
    S.rankT = S.t;
    add(S, { morale: S.rank < was ? 2 : -2 });
    log(S, S.rank < was ? `You move up to position ${S.rank}.` : `You drop to position ${S.rank}.`, S.rank < was ? 'good' : 'bad');
  }
  function step(S, dt = .25) {
    if (S.done || S.pending) return;
    const moving = S.stop <= 0;
    body(S, dt, moving);
    if (!moving) S.stop = Math.max(0, S.stop - dt);
    else {
      const from = S.km;
      S.km = Math.min(LENGTH, S.km + speed(S) * dt / 60);
      const aid = AIDS[S.nextAid];
      if (aid && S.km >= aid.km) S.km = aid.km;
      mark(S, from, S.km, S.t, dt);
      if (aid && S.km >= aid.km) {
        S.splits.push({ aid: S.nextAid, t: S.t, rank: S.rank }); S.pending = { aid: S.nextAid }; S.nextAid++;
      }
    }
    stepRivals(S, dt);
    S.t += dt;
    updateRank(S);
    if (S.km >= LENGTH) { S.t = S.marks[LENGTH]; return end(S, 'finish'); }
    if (S.water <= 3) return end(S, 'The medics stop you: severe dehydration.');
    if (S.legs <= 2) return end(S, 'Your legs are gone. You cannot take another step.');
    if (S.bonk > 50) return end(S, 'Out of energy for too long. You sit down and do not get up.');
    if (S.t >= CUTOFF) return end(S, 'You miss the 20-hour cut-off.');
    if (S.pending || !moving) return;
    if (S.events.length && S.km >= S.events[0].km) return openEvent(S, S.events.shift().id);
    if (S.cramp <= 0 && (S.salt < 28 || S.legs < 18) && rnd(S) < 1.6 * dt / 60) { S.cramp = 70; return openEvent(S, 'cramp'); }
    if (S.cramp <= 0 && S.stomach < 25 && rnd(S) < 2.5 * dt / 60) { S.cramp = 50; return openEvent(S, 'nausea'); }
  }

  /* ---------- Read-outs ---------- */
  const at = (o, km) => { const a = Math.floor(km), x = o.marks[a], y = o.marks[a + 1]; return y == null ? x : x + (y - x) * (km - a); };
  // Minutes to a rival: positive = the rival is ahead of you
  function gap(S, r) {
    if (r.km >= S.km) return Math.max(0, S.t - (at(r, S.km) ?? S.t));
    const v = Math.max(3, r.v * .85 * slopeSpeed(grade(r.km)));
    const mine = at(S, r.km);
    return -Math.max(0, mine != null ? S.t - mine : (S.km - r.km) / v * 60);
  }
  // Your time minus the best rival's time at each km (negative = you were ahead)
  function gapCurve(S) {
    const out = [];
    for (let k = 0; k < S.marks.length; k++) {
      const best = Math.min(...S.rivals.filter(r => r.marks[k] != null).map(r => r.marks[k]));
      if (isFinite(best) && S.marks[k] != null) out.push({ km: k, gap: S.marks[k] - best });
    }
    return out;
  }
  return { LENGTH, CUTOFF, AIDS, PEAKS, EFFORTS, FOODS, DRINKS, TYPES, AID_ACTIONS, EVENTS, BAG_MAX, WATER_MAX, SALT_MAX, START_CLOCK,
    elev, grade, climbBetween, clamp, create, step, eat, takeSalt, choose, leaveAid, aidMinutes, speed, gap, gapCurve, isNight, heat, clockMin };
})();
if (typeof module !== 'undefined') module.exports = Sim;
