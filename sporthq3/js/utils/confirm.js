// confirm.js — the app's own "are you sure?" question (step 40), instead of
// the browser's grey window.confirm() box ("OK / Cancel", the site address on
// iPhone, nothing like the app). Built on the bottom sheet (utils/sheet.js):
// slides up on a phone, sits in the middle on a laptop.
//
// Rule: never call window.confirm() in this app; use one of these.
//
//   if (!(await askConfirm({ title: "Delete this race?", message: "…", confirmLabel: "Delete race", danger: true }))) return;
//
//   const choice = await askChoice({
//     title: "Delete this pair?", message: "…",
//     choices: [
//       { value: "delete", label: "Delete pair", kind: "danger" },
//       { value: "retire", label: "Retire instead" },
//     ],
//   }); // "delete" / "retire", or null for Cancel, Escape, a tap outside
//
// Like confirm(), the answer only comes once you tap, so the code that asks
// must `await` it (and sit in an async function).

import { openSheet } from "./sheet.js?v=202612202312";
import { escapeHtml } from "./format.js?v=202612202312";

// The look of each kind of button: the main action (violet), a destructive one
// (red), or a quiet alternative ("Retire instead").
const KIND_CLASS = { primary: "button primary", danger: "button confirm-danger", secondary: "button" };

// Several possible answers + Cancel. Returns the chosen value, or null.
export async function askChoice({ title, message = "", choices, cancelLabel = "Cancel" }) {
  const buttons = choices.map(({ value, label, kind = "secondary" }) =>
    `<button type="button" class="${KIND_CLASS[kind] || KIND_CLASS.secondary}" data-value="${escapeHtml(value)}">${escapeHtml(label)}</button>`
  ).join("");
  // `autofocus` on Cancel: the keyboard cursor starts on the safe answer, so
  // pressing Enter by reflex never deletes anything.
  const html = `
    ${message ? `<p class="confirm-message pre-line">${escapeHtml(message)}</p>` : ""}
    <div class="sheet-actions confirm-actions">
      ${buttons}
      <button type="button" class="button confirm-cancel" data-value="" autofocus>${escapeHtml(cancelLabel)}</button>
    </div>`;
  return openSheet({ title, html });
}

// Yes / no. Returns true only when the action button was tapped.
export async function askConfirm({ title, message = "", confirmLabel, danger = false, cancelLabel = "Cancel" }) {
  const choice = await askChoice({
    title, message, cancelLabel,
    choices: [{ value: "yes", label: confirmLabel, kind: danger ? "danger" : "primary" }],
  });
  return choice === "yes";
}
