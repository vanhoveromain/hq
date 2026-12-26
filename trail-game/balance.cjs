// Balance check: plays many races with different coaching styles. Run: node balance.cjs [races] [part] [parts]
const Sim = require('./sim.js');
const N = +process.argv[2] || 200;
const BAG = { compote: 3, gel: 3, bar: 2, candy: 2 }, GELS = { compote: 0, gel: 10, bar: 0, candy: 0 };
const best = S => { const o = ['bar', 'gel', 'compote', 'candy'].filter(f => S.bag[f] && !(f === 'bar' && S.effort > 1)); return o.sort((a, b) => S.recent.filter(x => x === a).length - S.recent.filter(x => x === b).length)[0] || Object.keys(S.bag).find(f => S.bag[f]); };
const fuel = perHour => S => { S.debt = (S.debt || 0) + perHour / 240; if (S.debt > 20) { const f = best(S); if (f && Sim.eat(S, f)) S.debt -= Sim.FOODS[f].carbs; else S.debt = 20; } if (S.salt < 65) Sim.takeSalt(S); S.drink = S.water < 80 ? 2 : S.water > 95 ? 0 : 1; };
const smartAid = S => { const a = ['cola']; if (S.salt < 70 || S.stomach < 60 || S.energy < 60) a.push('soup'); if (Sim.heat(S) > .3) a.push('cool'); if (S.km === 57) a.push('shoes'); return a; };
const pace = (up, flat, down) => S => { const g = Sim.grade(S.km); S.effort = g > .04 ? up : g < -.04 ? down : flat; };
const saver = S => { pace(1, 1, 1)(S); if (S.km > 57) S.effort = Sim.grade(S.km) < -.04 && S.legs < 45 ? 1 : S.energy > 30 ? 2 : 1; if (S.km > 87 && S.energy > 35) S.effort = 3; };
const adaptive = S => { pace(2, 2, 1)(S); if (S.energy < 40 || S.stomach < 40) S.effort = 1; if (S.km > 90 && S.energy > 30) S.effort = 3; };
const STYLES = {
  'Easy all day': { pace: pace(0, 0, 0), fuel: fuel(45), aid: smartAid },
  'Steady all day': { pace: pace(1, 1, 1), fuel: fuel(55), aid: smartAid },
  'Save, then push (diesel)': { pace: saver, fuel: fuel(65), aid: smartAid },
  'Push climbs, steady down (climber)': { type: 'climber', pace: pace(2, 1, 1), fuel: fuel(70), aid: smartAid },
  'Push downhill (descender)': { type: 'descender', pace: pace(1, 1, 2), fuel: fuel(62), aid: smartAid },
  'Adaptive push': { pace: adaptive, fuel: fuel(75), aid: smartAid },
  'Push all day': { pace: pace(2, 2, 2), fuel: fuel(75), aid: smartAid },
  'Attack all day': { pace: pace(3, 3, 3), fuel: fuel(75), aid: smartAid },
  'Steady, only gels': { pace: pace(1, 1, 1), fuel: fuel(60), aid: () => [], bag: GELS },
  'Steady, never eats': { pace: pace(1, 1, 1), fuel: () => {}, aid: () => [] },
  'Hands off (defaults)': { pace: () => {}, fuel: () => {}, aid: () => ['soup'] } };
const f = t => `${Math.floor(t / 60)}h${String(Math.round(t % 60)).padStart(2, '0')}`;
const part = +process.argv[3] || 0, parts = +process.argv[4] || 1;   // split over several processes
for (const [name, s] of Object.entries(STYLES).filter((_, i) => i % parts === part)) {
  let win = 0, podium = 0, dnf = 0, times = [], places = [], end = { energy: 0, legs: 0, stomach: 0, water: 0, salt: 0 };
  for (let i = 0; i < N; i++) {
    const S = Sim.create({ seed: i * 7919 + 13, type: s.type || 'diesel', bag: s.bag || BAG });
    for (let n = 0; !S.done && n < 20000; n++) {
      if (S.pending?.event) Sim.choose(S, 0);
      else if (S.pending) Sim.leaveAid(S, s.aid(S), s.bag || BAG);
      else { s.pace(S); s.fuel(S); Sim.step(S); }
      for (const k of ['energy', 'legs', 'km', 't']) if (!Number.isFinite(S[k])) throw Error(name + ' ' + k);
    }
    if (!S.done) throw Error('race never ends: ' + name);
    if (S.done === 'finish') { times.push(S.t); places.push(S.place); if (S.place === 1) win++; if (S.place <= 3) podium++; } else dnf++;
    for (const k in end) end[k] += S[k] / N;
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(name.padEnd(36), `win ${Math.round(win / N * 100)}%`.padEnd(9), `podium ${Math.round(podium / N * 100)}%`.padEnd(12), `dnf ${Math.round(dnf / N * 100)}%`.padEnd(9), times.length ? `${f(avg(times))} place ${avg(places).toFixed(1)}`.padEnd(18) : '-'.padEnd(18), Object.entries(end).map(([k, v]) => k + ' ' + Math.round(v)).join(', '));
}
if (!part) console.log('Course climb:', Math.round(Sim.climbBetween(0, 100)), 'm');
