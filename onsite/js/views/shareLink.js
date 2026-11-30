// shareLink.js: "Share" on the event page — the event's secret link for the
// crew (Romain, 2026-11-30). Anyone with the link opens the run of show
// without a login and may tick lines (if "Crew can tick" is on). Nothing
// else: no packing list, no editing, no other event.
//
//   No link yet      -> "Create link"
//   Link             -> address + Copy, Crew can tick, Link on / off,
//                       "New link" (the old one stops working at once)
//
// Needs a connection (storage.js: the key must be in the database).

import * as store from "../storage.js";
import { escapeHtml } from "../utils/html.js";
import { openDialog } from "../utils/dialog.js";
import { showToast } from "../utils/toast.js";

export async function openShareLink(event) {
  let link;
  try {
    link = await store.getShareLink(event.id);
  } catch (error) {
    showToast(error.message);
    return;
  }
  if (!link) return openCreate(event);
  return openManage(event, link);
}

function openCreate(event) {
  openDialog({
    title: "Share the run of show",
    submitLabel: "Create link",
    body: `
      <p>A secret link for the crew: they open <b>${escapeHtml(event.name)}</b>'s run of show without a login
        (day tabs, Now / Next, timeline) and can tick lines as done.</p>
      <ul class="share-facts muted small">
        <li>No packing list, no editing, no other event.</li>
        <li>Line notes, owners and rooms are shown: keep phone numbers and contacts out of the notes.</li>
        <li>Anyone who has the link can tick: share it with the crew only. You can change it or turn it off any time.</li>
      </ul>`,
    async onSubmit() {
      const link = await store.createShareLink(event.id);
      setTimeout(() => openManage(event, link, { justCreated: true }), 0);
    },
  });
}

function openManage(event, link, { justCreated = false } = {}) {
  const url = store.shareUrl(link.key);
  openDialog({
    title: "Share the run of show",
    submitLabel: "Save",
    body: `
      ${justCreated ? `<p class="share-ok">Link created.</p>` : ""}
      <div class="field"><span>Crew link</span>
        <div class="share-url">
          <input name="url" readonly value="${escapeHtml(url)}" aria-label="Crew link" ${link.enabled ? "" : "disabled"}>
          <button type="button" class="btn small" data-copy ${link.enabled ? "" : "disabled"}>Copy</button>
        </div>
      </div>
      ${link.enabled ? "" : `<p class="share-off">This link is turned off: it opens nothing.</p>`}
      <label class="pick-row"><input type="checkbox" name="enabled" ${link.enabled ? "checked" : ""}> Link on</label>
      <label class="pick-row"><input type="checkbox" name="can_tick" ${link.can_tick ? "checked" : ""}> Crew can tick lines (off = view only)</label>
      <p class="muted small">Line notes, owners and rooms are shown to whoever has the link. Leaked? “New link” and the old one stops working at once.</p>`,
    onOpen(form) {
      const copy = form.querySelector("[data-copy]");
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(url);
          copy.textContent = "Copied";
        } catch {
          // No clipboard (older iPad, no permission): select it to copy by hand.
          form.url.focus();
          form.url.select();
          copy.textContent = "Select + copy";
        }
        setTimeout(() => { copy.textContent = "Copy"; }, 2500);
      });
      form.url.addEventListener("focus", () => form.url.select());
    },
    async onSubmit(form) {
      const changes = { enabled: form.enabled.checked, can_tick: form.can_tick.checked };
      if (changes.enabled === link.enabled && changes.can_tick === link.can_tick) return;
      await store.updateShareLink(event.id, changes);
      showToast(!changes.enabled ? "Share link turned off" : changes.can_tick ? "Share link saved · crew can tick" : "Share link saved · view only");
    },
    actions: [{
      label: "New link",
      kind: "danger",
      confirm: "Click again: the old link stops",
      async onClick() {
        const fresh = await store.updateShareLink(event.id, { newKey: true });
        showToast("New link made · the old one no longer works");
        setTimeout(() => openManage(event, fresh), 0);
      },
    }],
  });
}
