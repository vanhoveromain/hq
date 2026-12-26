# Ridge 100

`trail-game/`: a browser game. Lead one runner through a 100 km trail race with 5,000 m of climbing.
Vanilla HTML, CSS and JS, no build step: open `index.html` in a browser.

- `sim.js`: the race engine and every tuning number (no page code). `RIVAL_PACE` is the overall difficulty dial.
- `scene.js`: canvas drawing (mountain scene, course profile, finish chart).
- `app.js`: controls, dialogs, saving (this browser only), main loop.
- `balance.cjs`: plays many races with different styles to check the balance: `node balance.cjs 200`.

Keys: 1 to 4 effort, Q W E R food, S salt, P or space pause.
The course, places and rivals are invented. The body model is made for play, not for training advice.
