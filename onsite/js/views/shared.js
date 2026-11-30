// shared.js: the crew's view of one event, opened from its secret link
// without a login (Romain, 2026-11-30).
//
//   #k=<key>             the run of show (opens today's day, else the next)
//   #k=<key>/<day id>    a given day
//
// Event name, dates, venue on top, then the run of show screen (views/ros.js)
// in shared mode: day tabs, Now / Next, timeline, filters, Live view, ticks
// (if the link allows them). No packing list, no editing, no other event.
// Data: sharedStore.js (last copy kept on the device, refreshed every 20 s).

import * as shared from "../sharedStore.js";
import * as ros from "./ros.js";
import { escapeHtml } from "../utils/html.js";
import { formatRange } from "../utils/dates.js";
import { eventSpan, orderedDays } from "../rules.js";

export const KEY_RE = /^#k=([0-9a-f]{64})(?:\/([0-9a-f-]{36}))?$/;

// The key in the address, or null.
export function keyFromHash(hash = location.hash) {
  const m = hash.match(KEY_RE);
  return m ? m[1] : null;
}

export async function start({ viewEl, syncEl, titleEl }) {
  const key = keyFromHash();
  document.body.classList.add("is-shared");
  titleEl.textContent = "";
  ros.useShared({
    store: shared,
    canTick: () => shared.status().canTick,
    dayHref: (day) => `#k=${key}/${day.id}`,
  });

  const draw = () => {
    drawStatus(syncEl);
    render(viewEl);
  };
  // Redraw when the data changes, unless a pop-up is open (preview time).
  let soon = null;
  shared.subscribe(() => {
    clearTimeout(soon);
    soon = setTimeout(function again() {
      if (document.querySelector("dialog[open]")) { soon = setTimeout(again, 500); return; }
      draw();
    }, 100);
  });
  syncEl.addEventListener("click", () => shared.load());
  window.addEventListener("hashchange", () => {
    if (!keyFromHash()) return location.reload(); // left the link: normal app
    if (keyFromHash() !== key) return location.reload(); // another link
    render(viewEl);
  });

  draw();
  await shared.open(key);
}

function render(el) {
  const s = shared.status();
  const event = shared.event();
  if (s.dead) {
    ros.leave();
    document.title = "Onsite HQ";
    el.innerHTML = `<div class="shared-msg"><h1>This link doesn't work anymore</h1>
      <p class="muted">It was changed or turned off. Ask the QED event manager for the current link.</p></div>`;
    return;
  }
  if (!event) {
    el.innerHTML = s.status === "loading"
      ? `<p class="muted loading">Loading the run of show…</p>`
      : `<div class="shared-msg"><h1>The run of show couldn't load</h1>
          <p class="muted">${escapeHtml(s.status === "offline" ? "No connection. It loads as soon as there is one." : s.error || "Try again in a moment.")}</p>
          <button type="button" class="btn" data-retry-shared>Try again</button></div>`;
    const retry = el.querySelector("[data-retry-shared]");
    if (retry) retry.onclick = () => shared.load();
    return;
  }
  document.title = `${event.name} · Run of show`;
  const days = orderedDays(shared.list("days"));
  const span = eventSpan(days);
  const dayId = (location.hash.match(KEY_RE) || [])[2];
  const keepScroll = el.querySelector("#shared-body") ? window.scrollY : null;

  el.innerHTML = `
    <header class="event-head">
      <p class="shared-kicker">Run of show${s.canTick ? "" : " · view only"}</p>
      <h1 class="event-title">${escapeHtml(event.name)}</h1>
      <p class="muted event-meta">${escapeHtml([formatRange(span.start, span.end), event.venue, event.address].filter(Boolean).join(" · "))}</p>
    </header>
    <div id="shared-body"></div>`;
  el.onclick = null; // ros.render sets its own handler on its element
  ros.render(el.querySelector("#shared-body"), event, dayId);
  if (keepScroll !== null) window.scrollTo(0, keepScroll);
}

// The pill top right: Live · 12:03 / Offline · last copy 12:01 / Problem.
function drawStatus(syncEl) {
  const s = shared.status();
  const time = s.at ? new Date(s.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" }) : "";
  let text, kind;
  if (s.dead) { text = "Link off"; kind = "error"; }
  else if (s.status === "offline") { text = time ? `Offline · copy of ${time}` : "Offline"; kind = "offline"; }
  else if (s.status === "error") { text = time ? `Not updated · ${time}` : "Problem"; kind = "error"; }
  else if (s.status === "live") { text = `Live · ${time}`; kind = "ok"; }
  else { text = "Connecting…"; kind = "syncing"; }
  syncEl.className = `sync sync-${kind}`;
  syncEl.innerHTML = `<span class="sync-dot"></span><span class="sync-text">${escapeHtml(text)}</span>`;
  syncEl.title = s.error || "Tap to update now";
}
