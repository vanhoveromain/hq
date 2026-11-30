// rules.js: Onsite HQ's lists and rules, in one place (never in screen code).

// Who can own a run-of-show line. Plain text in the database, so adding a
// person is a change here only. First = default for a new task.
export const OWNERS = [
  "Romain", "Gabriella", "Paula", "Cristina", "Kevin", "Flavio", "Emmanuella", "Adriana",
  "Hosts", "AV supplier", "Caterer", "Venue", "Client",
];
export const DEFAULT_OWNER = "Romain";

// Rooms offered for a new event (editable per event).
export const DEFAULT_ROOMS = ["Plenary", "Breakout room", "Registration desk", "Foyer", "Control room"];

export const DAY_KINDS = [
  { value: "setup", label: "Setup" },
  { value: "event", label: "Event day" },
  { value: "teardown", label: "Teardown" },
];

// An event's days in order, each with its tab label: "Setup", "Day 1",
// "Day 2", "Teardown" (or the label typed for that day).
export function orderedDays(days) {
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  let n = 0;
  return sorted.map((d) => {
    if (d.kind === "event") n++;
    const auto = d.kind === "setup" ? "Setup" : d.kind === "teardown" ? "Teardown" : `Day ${n}`;
    return { ...d, tabLabel: d.label || auto };
  });
}

// An event's first and last calendar day (all kinds), for lists.
export function eventSpan(days) {
  if (!days.length) return { start: null, end: null };
  const sorted = days.map((d) => d.day).sort();
  return { start: sorted[0], end: sorted[sorted.length - 1] };
}

// "Plenary, Breakout room" / one per line -> clean list, no doubles.
export function parseRooms(text) {
  const seen = new Set();
  const out = [];
  for (const part of String(text || "").split(/[\n,]/)) {
    const name = part.trim();
    if (name && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      out.push(name);
    }
  }
  return out;
}

// Packing order of the categories (boxes): the smallest position found in
// each one (master list first, then the event's items).
export function categoryOrder(rows) {
  const order = new Map();
  for (const r of rows) {
    const key = r.category || "Other";
    const pos = r.position ?? 0;
    if (!order.has(key) || pos < order.get(key)) order.set(key, pos);
  }
  return order;
}

// Position for a new item: right after the last one of its category, or after
// everything if the category is new. Positions are spaced by 100 (seed), so
// there is room in between.
export function nextPosition(rows, category) {
  const same = rows.filter((r) => (r.category || null) === (category || null));
  const pool = same.length ? same : rows;
  return pool.length ? Math.max(...pool.map((r) => r.position ?? 0)) + 1 : 0;
}


// ---------------------------------------------------------------------
// Run of show
// ---------------------------------------------------------------------

// "09:00:00" (database) or "09:00" -> "09:00". Empty stays "".
export function hhmm(time) {
  return time ? String(time).slice(0, 5) : "";
}

// The time now in Brussels, "HH:MM" (whatever the device's own time zone).
export function brusselsNow() {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
}

// Minutes from "09:10" to "09:45" (same day) -> 35.
export function minutesBetween(from, to) {
  const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(to) - m(from);
}

// Timeline order: start time, then programme before tasks at the same time
// (what's on stage first), then position, then title.
export function sortLines(lines) {
  return [...lines].sort((a, b) =>
    hhmm(a.start_time).localeCompare(hhmm(b.start_time))
    || (a.kind === b.kind ? 0 : a.kind === "programme" ? -1 : 1)
    || (a.position ?? 0) - (b.position ?? 0)
    || a.title.localeCompare(b.title));
}

// When a programme line ends: its end time, or else the start of the next
// programme line in the same room (or with no room), or else end of day.
export function programmeEnd(line, programme) {
  if (line.end_time) return hhmm(line.end_time);
  const start = hhmm(line.start_time);
  const next = programme
    .filter((p) => hhmm(p.start_time) > start && (!line.room || !p.room || p.room === line.room))
    .map((p) => hhmm(p.start_time))
    .sort()[0];
  return next || "23:59";
}

// Pasted text -> lines. Understands:
//   "09:00 - 09:20 Keynote", "09:00–09:20: Keynote", "9.00 Open doors",
//   "18:05 Networking drinks", Excel rows (tabs): start, [end], title, owner,
//   room, notes. A line with no time at the start goes into the notes of the
//   line above (a speaker list, a description). Returns { lines, skipped }.
// A time: "08:00", "8.00", "8h00", or four digits "0800" (Romain, 2026-11-26).
// Four digits only when exactly four (so "100 chairs" is not a time).
const TIME = String.raw`(\d{1,2}[:.hH]\d{2}|\d{4}(?!\d))`;
const LINE_RE = new RegExp(String.raw`^${TIME}(?:\s*(?:-|–|—|to)\s*${TIME})?\s*[-–—:|]?\s*(.*)$`);
export function parsePastedLines(text) {
  const lines = [];
  const skipped = [];
  for (const raw of String(text || "").split(/\r?\n/)) {
    const row = raw.trim();
    if (!row) continue;
    if (raw.includes("\t")) {
      const cols = raw.split("\t").map((c) => c.trim());
      const start = toTime(cols[0]);
      if (start) {
        const hasEnd = Boolean(toTime(cols[1]));
        const [title, owner, room, notes] = cols.slice(hasEnd ? 2 : 1);
        if (title) {
          lines.push({ start, end: hasEnd ? toTime(cols[1]) : null, title: title.slice(0, 300), owner: owner || null, room: room || null, notes: notes || null });
          continue;
        }
      }
    }
    const m = row.match(LINE_RE);
    if (m && toTime(m[1]) && m[3].trim()) {
      lines.push({
        start: toTime(m[1]),
        end: m[2] ? toTime(m[2]) : null,
        title: m[3].trim().slice(0, 300), owner: null, room: null, notes: null,
      });
    } else if (lines.length) {
      const last = lines[lines.length - 1];
      last.notes = (last.notes ? last.notes + "\n" : "") + row;
    } else {
      skipped.push(row);
    }
  }
  return { lines, skipped };
}
function toTime(value) {
  const m = String(value || "").trim().match(/^(?:(\d{1,2})[:.hH](\d{2})(?::\d{2})?|(\d{2})(\d{2}))$/);
  if (!m) return null;
  const [h, min] = m[1] ? [m[1], m[2]] : [m[3], m[4]];
  return validTime(h, min) ? pad(h, min) : null;
}
function validTime(h, m) {
  return Number(h) < 24 && Number(m) < 60;
}
function pad(h, m) {
  return `${String(h).padStart(2, "0")}:${m}`;
}


// People on stage (counts only, never names): "3 + 1 mod · 4 on stage",
// "2 speakers", "1 speaker", "1 mod". "" when nothing is known.
export function stageLabel(line) {
  const sp = Number.isInteger(line.speakers) ? line.speakers : null;
  const mod = Number.isInteger(line.moderators) ? line.moderators : null;
  if (sp === null && mod === null) return "";
  if (sp && mod) return `${sp} + ${mod} mod · ${sp + mod} on stage`;
  if (sp) return `${sp} speaker${sp > 1 ? "s" : ""}`;
  if (mod) return `${mod} mod`;
  return "";
}


// What is on stage now, per room (Romain, 2026-11-26: sessions run late, so a
// session stays on stage until it is ticked, whatever the clock says):
//   onStage: per room, the first unticked programme line that has started,
//            with overBy = minutes past its end (0 when on time);
//   waiting: unticked programme lines whose start has passed but that are
//            queued behind the one on stage in their room.
export function stageState(lines, now) {
  const programme = sortLines(lines.filter((r) => r.kind === "programme"));
  // A session with no room is on the main stage: the room most sessions use.
  const counts = new Map();
  for (const p of programme) if (p.room) counts.set(p.room, (counts.get(p.room) || 0) + 1);
  const mainRoom = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const rooms = new Map();
  for (const p of programme) {
    if (p.done_at) continue;
    const key = p.room || mainRoom;
    if (!rooms.has(key)) rooms.set(key, []);
    rooms.get(key).push(p);
  }
  const onStage = [];
  const waiting = [];
  for (const queue of rooms.values()) {
    const started = queue.filter((p) => hhmm(p.start_time) <= now);
    if (!started.length) continue;
    const [current, ...behind] = started;
    const end = programmeEnd(current, programme);
    onStage.push({ line: current, end, overBy: end < now ? minutesBetween(end, now) : 0 });
    waiting.push(...behind);
  }
  return { onStage, waiting };
}


// ---------------------------------------------------------------------
// AV run of show (tab "AV run of show", views/av.js)
// ---------------------------------------------------------------------
//
// Pasted text -> AV lines (Romain, 2026-11-30). One line per item:
//
//   Day 2026-12-01                                   which event day (by date)
//   09:20-10:05 | P1 · Panel | MiCA is here! | 5 | 5 | 0
//                 code         title           on stage · in room · online
//   - MOD Robert Kopitsch | BC4EU                    moderator
//   - Astrid Cousin | DG FISMA                       speaker
//   - ONLINE Richard Gabbert | SEC                   speaker joining online
//   > Any note for the AV team                       note on the item above
//   10:30-10:45 | Break                              one field = break (no tick)
//   # comment                                        ignored
//
// Lines before any "Day" line go to the day you're on. Returns
// { days: [{ date, items }], errors: ["Line 12: …"] }.
const AV_TIME = String.raw`(\d{1,2}[:.hH]\d{2})`;
const AV_ITEM_RE = new RegExp(String.raw`^${AV_TIME}(?:\s*(?:-|–|—|to)\s*${AV_TIME})?\s*\|(.*)$`);
export function parseAvText(text) {
  const days = [];
  const errors = [];
  let day = null;
  let last = null;
  const dayFor = (date) => {
    let d = days.find((x) => x.date === date);
    if (!d) days.push(d = { date, items: [] });
    return d;
  };
  String(text || "").split(/\r?\n/).forEach((raw, i) => {
    const row = raw.trim();
    const n = i + 1;
    if (!row || row.startsWith("#")) return;
    const dm = row.match(/^day\s+(\d{4}-\d{2}-\d{2})\b/i);
    if (dm) { day = dayFor(dm[1]); last = null; return; }
    const im = row.match(AV_ITEM_RE);
    if (im) {
      const start = toTime(im[1]);
      const end = im[2] ? toTime(im[2]) : null;
      const f = im[3].split("|").map((x) => x.trim());
      if (!start || (im[2] && !end)) { errors.push(`Line ${n}: the time isn't valid.`); return; }
      let item;
      if (f.length === 1) {
        if (!f[0]) { errors.push(`Line ${n}: no title.`); return; }
        item = { kind: "break", start, end, code: null, title: f[0].slice(0, 300), on_stage: null, in_room: null, online: null, people: [], notes: null };
      } else {
        const [code, title, ...counts] = f;
        if (!title) { errors.push(`Line ${n}: no title (code | title | on stage | in room | online).`); return; }
        const num = (v) => (v && /^\d{1,2}$/.test(v) ? Number(v) : null);
        item = { kind: "session", start, end, code: code ? code.slice(0, 100) : null, title: title.slice(0, 300),
          on_stage: num(counts[0]), in_room: num(counts[1]), online: num(counts[2]), people: [], notes: null };
      }
      (day || dayFor(null)).items.push(item);
      last = item;
      return;
    }
    const pm = row.match(/^-\s*(.+)$/);
    if (pm) {
      if (!last || last.kind !== "session") { errors.push(`Line ${n}: a person needs a session line above it.`); return; }
      const person = parsePerson(pm[1]);
      if (!person) { errors.push(`Line ${n}: no name.`); return; }
      if (last.people.length >= 30) { errors.push(`Line ${n}: 30 people at most per session.`); return; }
      last.people.push(person);
      return;
    }
    const nm = row.match(/^>\s*(.*)$/);
    if (nm) {
      if (!last) { errors.push(`Line ${n}: a note needs a line above it.`); return; }
      last.notes = ((last.notes ? last.notes + "\n" : "") + nm[1]).slice(0, 2000);
      return;
    }
    errors.push(`Line ${n} not understood: “${row.slice(0, 50)}”`);
  });
  return { days, errors };
}

// "MOD ONLINE Name | Organisation" -> { name, org, role, online }
function parsePerson(text) {
  let rest = text.trim();
  let role = "speaker";
  let online = false;
  for (;;) {
    const m = rest.match(/^(MODERATOR|MOD|ONLINE)\b[:\s]*/i);
    if (!m) break;
    if (m[1].toUpperCase() === "ONLINE") online = true; else role = "moderator";
    rest = rest.slice(m[0].length);
  }
  const [name, ...org] = rest.split("|").map((x) => x.trim());
  if (!name) return null;
  return { name: name.slice(0, 120), org: org.join(" | ").slice(0, 200) || null, role, online };
}

// The people of an AV line back to text (edit form), same format.
export function avPeopleText(people) {
  return (people || []).map((p) =>
    `- ${p.role === "moderator" ? "MOD " : ""}${p.online ? "ONLINE " : ""}${p.name}${p.org ? ` | ${p.org}` : ""}`).join("\n");
}
export function parseAvPeople(text) {
  const people = [];
  const errors = [];
  String(text || "").split(/\r?\n/).forEach((raw, i) => {
    const row = raw.trim().replace(/^-\s*/, "");
    if (!row) return;
    const p = parsePerson(row);
    if (p) people.push(p); else errors.push(`People, line ${i + 1}: no name.`);
  });
  if (people.length > 30) errors.push("30 people at most per session.");
  return { people, errors };
}

// "4 · incl. moderator · 2 in room + 2 online" pieces for the stage column.
export function avStage(line) {
  const people = line.people || [];
  const hasMod = people.some((p) => p.role === "moderator");
  const total = Number.isInteger(line.on_stage) ? line.on_stage : people.length || null;
  const online = Number.isInteger(line.online) ? line.online : people.filter((p) => p.online).length;
  const inRoom = Number.isInteger(line.in_room) ? line.in_room : (total != null ? total - online : null);
  return {
    total,
    mod: people.length ? (hasMod ? "incl. moderator" : "no moderator") : "",
    where: inRoom == null ? "" : online ? `${inRoom} in room + ${online} online` : `${inRoom} in room`,
  };
}

// AV lines in order: time, then position.
export function sortAv(lines) {
  return [...lines].sort((a, b) =>
    hhmm(a.start_time).localeCompare(hhmm(b.start_time)) || (a.position ?? 0) - (b.position ?? 0));
}

// On the day: the session on stage = the first unticked session that has
// started (a late one stays until ticked, like the run of show); next = the
// first unticked session after it. overBy = minutes past its end.
export function avNow(lines, now) {
  const sessions = sortAv(lines).filter((l) => l.kind === "session" && !l.done_at);
  const started = sessions.filter((l) => hhmm(l.start_time) <= now);
  const current = started[0] || null;
  const next = sessions.find((l) => l !== current && (!current || hhmm(l.start_time) >= hhmm(current.start_time))) || null;
  const end = current && current.end_time ? hhmm(current.end_time) : null;
  return { current, next, overBy: end && end < now ? minutesBetween(end, now) : 0 };
}
