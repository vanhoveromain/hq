// event.js: one event. Header (name, dates, venue, Share, Edit) and three tabs:
//   #/event/<id>/ros/<day id>  Run of show (views/ros.js)
//   #/event/<id>/pack          Packing list (views/packing.js)
//   #/event/<id>/av/<day id>   AV run of show (views/av.js)

import * as store from "../storage.js";
import { escapeHtml, icon } from "../utils/html.js";
import { formatRange } from "../utils/dates.js";
import { eventSpan, orderedDays } from "../rules.js";
import { openEventForm } from "./eventForm.js";
import { openShareLink } from "./shareLink.js";
import { showToast } from "../utils/toast.js";
import * as packing from "./packing.js";
import * as ros from "./ros.js";
import * as av from "./av.js";

export function render(el, { params }) {
  const [id, tab = "ros"] = params;
  const event = store.get("events", id);
  if (!event) {
    el.innerHTML = store.hasEverSynced()
      ? `<p class="empty">This event doesn't exist (anymore). <a href="#/events">Back to events</a></p>`
      : `<p class="empty">Loading…</p>`;
    return;
  }
  const days = orderedDays(store.list("days", (d) => d.event_id === id));
  const span = eventSpan(days);

  el.innerHTML = `
    <header class="event-head">
      <a class="back" href="#/events">${icon("back")} Events</a>
      <div class="event-title-row">
        <h1 class="event-title">${escapeHtml(event.name)}</h1>
        <div class="btn-row">
          <button type="button" class="btn secondary small" id="share-event">${icon("link")} Share</button>
          <button type="button" class="btn secondary small" id="edit-event">${icon("pencil")} Edit</button>
        </div>
      </div>
      <p class="muted event-meta">${escapeHtml([formatRange(span.start, span.end), event.venue, event.address].filter(Boolean).join(" · "))}</p>
      ${event.notes ? `<p class="event-notes">${escapeHtml(event.notes)}</p>` : ""}
    </header>
    <nav class="tabs" aria-label="Event">
      <a href="#/event/${id}/ros" class="${tab === "ros" ? "active" : ""}">Run of show</a>
      <a href="#/event/${id}/pack" class="${tab === "pack" ? "active" : ""}">Packing list</a>
      <a href="#/event/${id}/av" class="${tab === "av" ? "active" : ""}">AV run of show</a>
    </nav>
    <div id="event-body"></div>`;

  const body = el.querySelector("#event-body");
  if (tab === "pack") {
    ros.leave();
    av.leave();
    packing.render(body, event);
  } else if (tab === "av") {
    ros.leave();
    av.render(body, event, params[2]);
  } else {
    av.leave();
    ros.render(body, event, params[2]);
  }

  el.querySelector("#share-event").addEventListener("click", () => openShareLink(event));

  el.querySelector("#edit-event").addEventListener("click", () => {
    openEventForm({
      event,
      onSaved(saved, removed) {
        if (saved) return;
        location.hash = "#/events";
        showToast(`“${event.name}” deleted`, { actionLabel: "Undo", onAction: () => store.restore(removed) });
      },
    });
  });
}

// Leaving the event page: the run of show stops its clock and lets the
// screen sleep again.
export function leave() {
  ros.leave();
  av.leave();
}
