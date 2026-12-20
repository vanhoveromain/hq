// toast.js — a small message at the bottom of the screen that disappears
// by itself, optionally with one button (e.g. "Undo").
//
//   showToast("Linked to your planned Leg workout", { actionLabel: "Undo", onAction: () => … });

let current = null;

// Fade the toast out (style.css .is-leaving), then take it away.
function dismiss(toast) {
  toast.classList.add("is-leaving");
  setTimeout(() => toast.remove(), 160);
}

export function showToast(message, { actionLabel, onAction, seconds = 6 } = {}) {
  if (current) current.remove(); // only one toast at a time

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  const text = document.createElement("span");
  text.textContent = message;
  toast.appendChild(text);

  if (actionLabel && onAction) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = actionLabel;
    button.addEventListener("click", async () => {
      dismiss(toast);
      // Catch here, once, for every Undo: without it a failed Undo (e.g. no
      // internet) did nothing and said nothing. An Undo that already shows
      // its own message (catches its own error) is not affected.
      try {
        await onAction();
      } catch (error) {
        showToast(`Could not ${actionLabel.toLowerCase()}: ${error.message}`);
      }
    });
    toast.appendChild(button);
  }

  document.body.appendChild(toast);
  current = toast;
  setTimeout(() => dismiss(toast), seconds * 1000);
}
