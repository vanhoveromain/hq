// loadError.js — what a screen shows when its data could not be loaded (42 F4).
//
// One clear message and a "Try again" button, instead of the same error
// repeated in every card. `retry` is called when the button is tapped (it
// usually draws the screen again).

export function showLoadError(el, message, retry) {
  el.hidden = false;
  el.innerHTML = `
    <div class="load-error" role="alert">
      <p class="status error"></p>
      <button type="button" class="button small-button">Try again</button>
    </div>`;
  // textContent: the message comes from the network / database, never HTML.
  el.querySelector(".status").textContent = message;
  el.querySelector("button").addEventListener("click", retry, { once: true });
}
