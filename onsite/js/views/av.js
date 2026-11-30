// av.js: an event's AV run of show (tab "AV run of show"), one day at a time.
//   #/event/<id>/av/<day id>
//
// Laid out like the AV team's PDF (Romain, 2026-11-30): time · session code +
// title · on stage (incl. moderator, in room + online) · moderator and
// speakers with organisation, online ones highlighted · a tick per session
// (finished). Breaks are bands without a tick.
//   - On the day (Brussels time): the session on stage is marked (stays until
//     ticked, like the run of show), "Next" on the one after, refresh 30 s.
//   - "Remote speakers today": who joins online, at what time.
//   - "Import": paste the AV run of show as text (format in rules.js
//     parseAvText), optionally replacing the AV lines already on those days.
//   - Tap a session = edit (times, code, title, counts, people, notes) /
//     delete (Undo).
// Separate from the run of show tab and from the crew share link.

import * as store from "../storage.js";
import { escapeHtml, icon } from "../utils/html.js";
import { openDialog } from "../utils/dialog.js";
import { showToast } from "../utils/toast.js";
import { brusselsToday, formatDay } from "../utils/dates.js";
import { orderedDays, hhmm, brusselsNow, parseAvText, avPeopleText, parseAvPeople, avStage, sortAv, avNow } from "../rules.js";

let clock = null;

export function leave() {
  clearInterval(clock);
  clock = null;
}

export function render(el, event, dayParam) {
  const days = orderedDays(store.list("days", (d) => d.event_id === event.id));
  if (!days.length) {
    el.innerHTML = `<p class="empty">This event has no days yet. Use “Edit” to set its dates.</p>`;
    return;
  }
  const all = store.list("av", (r) => r.event_id === event.id);
  const today = brusselsToday();
  const hasAv = (d) => all.some((r) => r.day_id === d.id);
  const day = days.find((d) => d.id === dayParam)
    || days.find((d) => d.day === today)
    || days.find((d) => d.day > today && hasAv(d))
    || days.find(hasAv)
    || days[0];
  const lines = sortAv(all.filter((r) => r.day_id === day.id));
  const live = day.day === today;
  const now = brusselsNow();
  const { current, next, overBy } = live ? avNow(lines, now) : { current: null, next: null, overBy: 0 };
  const remote = lines.filter((l) => l.kind === "session").flatMap((l) =>
    (l.people || []).filter((p) => p.online).map((p) => ({ ...p, at: hhmm(l.start_time), code: l.code })));
  const sessions = lines.filter((l) => l.kind === "session");
  const done = sessions.filter((l) => l.done_at).length;

  el.innerHTML = `
    <div class="ros-bar">
      <nav class="day-tabs" aria-label="Days">
        ${days.map((d) => `<a href="#/event/${event.id}/av/${d.id}" class="${d.id === day.id ? "active" : ""}">
          <b>${escapeHtml(d.tabLabel)}</b><small>${escapeHtml(formatDay(d.day).replace(/ \d{4}$/, ""))}${d.day === today ? " · today" : ""}</small></a>`).join("")}
      </nav>
      <div class="btn-row">
        <button type="button" class="btn secondary small" data-av-import>Import</button>
      </div>
    </div>
    ${lines.length ? `
      <div class="av-summary">
        <span><b>${done}/${sessions.length}</b> sessions finished</span>
        ${remote.length ? `<span class="av-remote"><span class="av-online-tag">Online</span> ${remote.length} remote speaker${remote.length > 1 ? "s" : ""}:
          ${remote.map((p) => `${escapeHtml(p.name)} <small>(${escapeHtml(p.at)}${p.code ? ` · ${escapeHtml(p.code.split("·")[0].trim())}` : ""})</small>`).join(", ")}</span>` : ""}
      </div>
      <ol class="av-list">${lines.map((l) => rowHtml(l, { current, next, overBy })).join("")}</ol>`
    : `<div class="empty">No AV run of show for ${escapeHtml(day.tabLabel)} yet.
        <p><button type="button" class="btn" data-av-import>Import the AV run of show</button></p></div>`}`;

  const redraw = () => render(el, event, day.id);
  el.onclick = (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.avTick) return tick(t.dataset.avTick, redraw);
    if (t.dataset.avEdit) return openEdit(event, store.get("av", t.dataset.avEdit), redraw);
    if ("avImport" in t.dataset) return openImport(event, day, days, redraw);
  };

  clearInterval(clock);
  clock = live ? setInterval(() => {
    if (!document.querySelector("dialog[open]") && el.isConnected) redraw();
  }, 30000) : null;
}

function rowHtml(l, { current, next, overBy }) {
  const time = `${escapeHtml(hhmm(l.start_time))}${l.end_time ? `<small>– ${escapeHtml(hhmm(l.end_time))}</small>` : ""}`;
  if (l.kind === "break") {
    return `<li class="av-row is-break">
      <span class="av-time">${time}</span>
      <button type="button" class="av-break-title" data-av-edit="${l.id}">${escapeHtml(l.title)}${l.notes ? ` <small>· ${escapeHtml(l.notes)}</small>` : ""}</button>
    </li>`;
  }
  const isNow = current && current.id === l.id;
  const isNext = next && next.id === l.id;
  const st = avStage(l);
  const people = [...(l.people || [])].sort((a, b) => (a.role === "moderator" ? -1 : 0) - (b.role === "moderator" ? -1 : 0));
  return `<li class="av-row${l.done_at ? " is-done" : ""}${isNow ? " is-now" : ""}${(l.people || []).some((p) => p.online) ? " has-online" : ""}">
    <span class="av-time">${time}</span>
    <button type="button" class="av-session" data-av-edit="${l.id}">
      ${isNow ? `<span class="pill on-stage">On stage${overBy ? ` · ${overBy} min over` : ""}</span>` : isNext ? `<span class="pill av-next">Next</span>` : ""}
      ${l.code ? `<span class="av-code">${escapeHtml(l.code)}</span>` : ""}
      <b>${escapeHtml(l.title)}</b>
      ${l.notes ? `<small class="line-notes">${escapeHtml(l.notes)}</small>` : ""}
    </button>
    <span class="av-stage">${st.total != null ? `<b>${st.total}</b>` : ""}<small>${escapeHtml(st.mod)}</small><small>${escapeHtml(st.where)}</small></span>
    <ul class="av-people">${people.map((p) => `<li class="${p.online ? "is-online" : ""}">
      ${p.role === "moderator" ? `<span class="av-mod-tag">Moderator</span>` : ""}${p.online ? `<span class="av-online-tag">Online</span>` : ""}
      <b>${escapeHtml(p.name)}</b>${p.org ? `<small>${escapeHtml(p.org)}</small>` : ""}</li>`).join("")}</ul>
    <button type="button" class="tick prog" data-av-tick="${l.id}" aria-pressed="${Boolean(l.done_at)}" aria-label="Session finished: ${escapeHtml(l.title)}" title="Session finished">${icon("check")}</button>
  </li>`;
}

function tick(id, redraw) {
  const line = store.get("av", id);
  if (!line) return;
  const doneAt = line.done_at ? null : new Date().toISOString();
  store.update("av", id, { done_at: doneAt });
  if (doneAt) showToast(`Finished: ${line.title}`, { actionLabel: "Undo", onAction: () => { store.update("av", id, { done_at: null }); redraw(); } });
  redraw();
}


// ---------------------------------------------------------------------
// Import (paste)
// ---------------------------------------------------------------------

function openImport(event, day, days, redraw) {
  const existing = store.list("av", (r) => r.event_id === event.id);
  openDialog({
    title: "Import the AV run of show",
    submitLabel: "Import",
    body: `
      <p class="muted small">One line per item. Lines before any “Day” line go to <b>${escapeHtml(day.tabLabel)}</b>.</p>
      <pre class="av-format">Day 2026-12-01
09:20-10:05 | P1 · Panel | MiCA is here! | 5 | 5 | 0
- MOD Robert Kopitsch | BC4EU
- Astrid Cousin | DG FISMA
- ONLINE Richard Gabbert | SEC
> note for the AV team
10:30-10:45 | Break</pre>
      <p class="muted small">Session: time | code | title | on stage | in room | online. One field after the time = a break.</p>
      <label class="field"><span>AV run of show</span><textarea name="text" rows="12" spellcheck="false"></textarea></label>
      ${existing.length ? `<label class="pick-row"><input type="checkbox" name="replace" checked> Replace the AV lines already on those days (ticks included)</label>` : ""}
      <p class="paste-preview muted small" aria-live="polite"></p>`,
    onOpen(form) {
      const preview = form.querySelector(".paste-preview");
      form.text.addEventListener("input", () => {
        const { days: found, errors } = parseAvText(form.text.value);
        const parts = found.map((g) => {
          const d = g.date ? days.find((x) => x.day === g.date) : day;
          const sessions = g.items.filter((i) => i.kind === "session").length;
          return `${d ? d.tabLabel : `${g.date} (not an event day)`}: ${sessions} session${sessions === 1 ? "" : "s"} + ${g.items.length - sessions} break${g.items.length - sessions === 1 ? "" : "s"}`;
        });
        preview.textContent = [parts.join(" · "), errors.length ? `${errors.length} line${errors.length > 1 ? "s" : ""} not understood (shown on Import).` : ""].filter(Boolean).join(" ");
      });
    },
    async onSubmit(form) {
      const { days: found, errors } = parseAvText(form.text.value);
      if (errors.length) throw new Error(errors.slice(0, 4).join(" ") + (errors.length > 4 ? ` (+${errors.length - 4} more)` : ""));
      if (!found.some((g) => g.items.length)) throw new Error("Paste at least one session.");
      const groups = found.map((g) => {
        const d = g.date ? days.find((x) => x.day === g.date) : day;
        if (!d) throw new Error(`${formatDay(g.date)} is not one of this event's days.`);
        return { day: d, items: g.items };
      });
      const replace = Boolean(form.replace && form.replace.checked);
      let removed = [];
      const created = store.batch(() => {
        if (replace) {
          const dayIds = new Set(groups.map((g) => g.day.id));
          for (const r of store.list("av", (x) => x.event_id === event.id && dayIds.has(x.day_id))) removed.push(...store.remove("av", r.id));
        }
        return groups.flatMap((g) => g.items.map((it, i) => store.create("av", {
          event_id: event.id, day_id: g.day.id, kind: it.kind,
          start_time: it.start, end_time: it.end, code: it.code, title: it.title,
          on_stage: it.on_stage, in_room: it.in_room, online: it.online,
          people: it.people, notes: it.notes, position: i, done_at: null,
        })));
      });
      showToast(`${created.length} AV lines imported${removed.length ? ` · ${removed.length} replaced` : ""}`, {
        actionLabel: "Undo",
        duration: 10000,
        onAction: () => {
          store.batch(() => {
            created.forEach((r) => store.remove("av", r.id));
            if (removed.length) store.restore(removed);
          });
          redraw();
        },
      });
      redraw();
    },
  });
}


// ---------------------------------------------------------------------
// Edit one line
// ---------------------------------------------------------------------

function openEdit(event, line, redraw) {
  if (!line) return;
  const days = orderedDays(store.list("days", (d) => d.event_id === event.id));
  const isSession = line.kind === "session";
  openDialog({
    title: isSession ? "AV session" : "Break",
    body: `
      <div class="field-row">
        <label class="field"><span>Start</span><input name="start" type="time" required value="${escapeHtml(hhmm(line.start_time))}"></label>
        <label class="field"><span>End</span><input name="end" type="time" value="${escapeHtml(hhmm(line.end_time))}"></label>
        <label class="field"><span>Day</span><select name="day">${days.map((d) => `<option value="${d.id}" ${d.id === line.day_id ? "selected" : ""}>${escapeHtml(d.tabLabel)}</option>`).join("")}</select></label>
      </div>
      ${isSession ? `<label class="field"><span>Code <small class="muted">(e.g. P1 · Panel)</small></span><input name="code" maxlength="100" value="${escapeHtml(line.code)}"></label>` : ""}
      <label class="field"><span>Title</span><input name="title" required maxlength="300" value="${escapeHtml(line.title)}"></label>
      ${isSession ? `
      <div class="field-row">
        <label class="field"><span>On stage</span><input name="on_stage" type="number" min="0" max="50" inputmode="numeric" value="${escapeHtml(line.on_stage ?? "")}"></label>
        <label class="field"><span>In room</span><input name="in_room" type="number" min="0" max="50" inputmode="numeric" value="${escapeHtml(line.in_room ?? "")}"></label>
        <label class="field"><span>Online</span><input name="online" type="number" min="0" max="50" inputmode="numeric" value="${escapeHtml(line.online ?? "")}"></label>
      </div>
      <label class="field"><span>People <small class="muted">(one per line: <code>- MOD Name | Org</code>, <code>- ONLINE Name | Org</code>)</small></span>
        <textarea name="people" rows="6" spellcheck="false">${escapeHtml(avPeopleText(line.people))}</textarea></label>` : ""}
      <label class="field"><span>Notes for the AV team</span><textarea name="notes" rows="2" maxlength="2000">${escapeHtml(line.notes)}</textarea></label>`,
    async onSubmit(form) {
      const title = form.title.value.trim();
      if (!title) throw new Error("Give it a title.");
      if (!form.start.value) throw new Error("Pick a start time.");
      const changes = { title, start_time: form.start.value, end_time: form.end.value || null, day_id: form.day.value, notes: form.notes.value.trim() || null };
      if (isSession) {
        const count = (input) => {
          if (input.value === "") return null;
          const n = Number(input.value);
          if (!Number.isInteger(n) || n < 0 || n > 50) throw new Error("Counts: a whole number from 0 to 50, or empty.");
          return n;
        };
        const { people, errors } = parseAvPeople(form.people.value);
        if (errors.length) throw new Error(errors.join(" "));
        Object.assign(changes, { code: form.code.value.trim() || null, on_stage: count(form.on_stage), in_room: count(form.in_room), online: count(form.online), people });
      }
      store.update("av", line.id, changes);
      redraw();
    },
    actions: [{
      label: "Delete", kind: "danger", confirm: "Click again to delete",
      onClick() {
        const removed = store.remove("av", line.id);
        showToast(`“${line.title}” deleted`, { actionLabel: "Undo", onAction: () => { store.restore(removed); redraw(); } });
        redraw();
      },
    }],
  });
}
