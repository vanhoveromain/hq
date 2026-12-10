// backNav.js: the "back" link takes you to the exact screen you came from
// (Romain, 2026-12-10): same screen, same tab, same scroll position. Before,
// the project page always went to Projects / Sales and Focus mode always to
// Priorities.
//
// How: every screen in the browser history gets a key (history.state.qedKey)
// the first time it is drawn, plus where you came from (qedFrom: address +
// name). The scroll of each screen is kept by key (sessionStorage, so a reload
// keeps it). The back link = the browser's own Back (history.back()), so the
// history stays clean; the browser's Back button also gets the scroll back.
// No "from" (page opened directly, new tab): the link keeps its fixed target.

import { escapeHtml, icon } from "./html.js";

const STORE = "qedhq.scroll";
const KEEP = 60; // screens whose scroll we remember

let positions = {};
try { positions = JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch { positions = {}; }

let shown = null; // the screen on show: { key, hash }
let restoring = 0; // bumps to cancel a scroll restore on its way

// We put the scroll back ourselves, once the screen has its content.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

function save() {
  const keys = Object.keys(positions);
  if (keys.length > KEEP) for (const k of keys.slice(0, keys.length - KEEP)) delete positions[k];
  try { sessionStorage.setItem(STORE, JSON.stringify(positions)); } catch { /* private mode: memory only */ }
}

// main.js, before drawing the screen of the current address. leavingLabel =
// the name of the screen on show (null if none). Returns the scroll to put back
// (a screen you come back to), or null (a new screen: top of the page).
export function enterScreen(leavingLabel) {
  restoring++;
  if (shown) {
    positions[shown.key] = window.scrollY;
    save();
  }
  let state = history.state || {};
  const known = Boolean(state.qedKey);
  if (!known) {
    const from = shown && shown.hash !== location.hash
      ? { hash: shown.hash, label: leavingLabel || "Back" }
      : null;
    state = { ...state, qedKey: Math.random().toString(36).slice(2, 10), qedFrom: from };
    history.replaceState(state, "");
  }
  shown = { key: state.qedKey, hash: location.hash };
  return known && positions[state.qedKey] != null ? positions[state.qedKey] : null;
}

// After the screen is drawn: scroll back to y. Content can still be loading,
// so try for a moment until the page is long enough. Stops if you scroll.
export function restoreScroll(y) {
  const mine = ++restoring;
  const started = performance.now();
  const step = () => {
    if (mine !== restoring) return;
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, Math.min(y, max));
    if (max >= y || performance.now() - started > 1500) return;
    requestAnimationFrame(step);
  };
  step();
}

// You scroll or tap yourself: never fight you.
for (const type of ["wheel", "touchstart", "keydown"]) {
  window.addEventListener(type, () => { restoring++; }, { passive: true });
}

// The back link: to where you came from, or the fixed target if unknown.
export function backLinkHtml(fallbackHref, fallbackLabel) {
  const from = history.state && history.state.qedFrom;
  const href = from ? from.hash : fallbackHref;
  const label = from ? from.label : fallbackLabel;
  return `<a class="back" href="${escapeHtml(href)}" data-back${from ? ` title="Back to ${escapeHtml(label)}"` : ""}>${icon("back")} <span>${escapeHtml(label)}</span></a>`;
}

// One listener for every back link: the browser's Back when we know the way.
document.addEventListener("click", (event) => {
  const link = event.target.closest && event.target.closest("[data-back]");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  if (!(history.state && history.state.qedFrom)) return; // plain link
  event.preventDefault();
  history.back();
});
