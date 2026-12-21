// main.js: starts QED HQ and decides which screen to show.
//
// One page. The part of the address after "#" says which screen you're on
// (#/priorities, #/sales…). Changing it doesn't reload the page: we just draw
// another screen inside <main>. This is a "hash router", like Sport HQ.

import { HQ_BASE, IS_PREVIEW } from "./hqBase.js";
import { requireLogin, loginUrl, onAuthChange, runRollover, listMyHqs } from "./storage.js";
import * as homeView from "./views/home.js";
import * as projectView from "./views/project.js";
import * as prioritiesView from "./views/priorities.js";
import * as focusView from "./views/focus.js";
import { mountMiniTimer, refreshMiniTimer } from "./views/miniTimer.js";
import * as plannerView from "./views/planner.js";
import * as salesView from "./views/sales.js";
import * as unlockView from "./views/unlock.js";
import * as routineView from "./views/routine.js";
import { openSearch } from "./views/search.js";
import { wireShortcuts } from "./utils/keys.js";
import { openCapture } from "./views/capture.js";
import { wireColumnResize } from "./utils/colResize.js";
import { enterScreen, restoreScroll } from "./utils/backNav.js";

// The shared HQ switcher in the top bar (served by ownhq.app; localhost:
// serve.py's /_hq/). Loaded on the side: if it fails, "Tasks HQ" stays a link.
import(HQ_BASE + "switcher.js").catch(() => {});

// The four tabs. Their order here = their order in the bars.
const routes = {
  home:       { title: "Home", view: homeView },
  // A project's page: draws its own heading; the Home tab stays lit.
  project:    { title: "", view: projectView, tab: "home" },
  // Focus mode: one task full screen (no tabs, no footer), from To do today.
  focus:      { title: "", view: focusView, tab: "priorities" },
  // Plan my day / Close the day: full screen like Focus mode (UX review #11).
  routine:    { title: "", view: routineView, tab: "priorities" },
  priorities: { title: (p) => (p[0] === "tomorrow" ? "Priorities for tomorrow" : "Priorities of the day"), view: prioritiesView },
  planner:    { title: "Task planner", view: plannerView },
  sales:      { title: "Sales", view: salesView },
};
const DEFAULT_ROUTE = "home";

const viewEl = document.getElementById("view");
const titleEl = document.getElementById("page-title");
const navLinks = document.querySelectorAll("[data-route]");

let currentUser = null;
let current = null; // the screen on show
let locked = true;
let currentName = null; // the route on show (for the back link's name)
let currentParams = [];

function currentRoute() {
  const [name, ...params] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { name: routes[name] ? name : null, params };
}

function render() {
  if (!currentUser) return; // on the way to the hq login page

  if (locked) {
    document.body.classList.add("is-locked");
    titleEl.textContent = ""; // the Unlock screen has its own heading
    unlockView.render(viewEl, { user: currentUser, onUnlocked: afterUnlock });
    return;
  }
  document.body.classList.remove("is-locked");

  // Quick capture from the app icon's shortcut (#/capture): Home underneath,
  // the capture sheet on top (UX review #13).
  if (window.location.hash.startsWith("#/capture")) {
    history.replaceState(null, "", "#/" + DEFAULT_ROUTE);
    render();
    openCapture({ onAdded: refreshCurrent });
    return;
  }
  const { name, params } = currentRoute();
  if (!name) {
    history.replaceState(null, "", "#/" + DEFAULT_ROUTE);
    return render();
  }
  const title = typeof routes[name].title === "function" ? routes[name].title(params) : routes[name].title;
  titleEl.textContent = title;
  document.title = name === DEFAULT_ROUTE ? "Tasks HQ" : `${title} · Tasks HQ`;
  for (const link of navLinks) {
    const active = link.dataset.route === (routes[name].tab || name);
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  // Back link (2026-12-10): remember where you were and how far down; a screen
  // you come back to gets its scroll back, a new one starts at the top.
  const scrollBack = enterScreen(screenLabel());
  window.scrollTo(0, 0);
  // Leaving a screen: let it clean up (Focus mode stops its timer).
  if (current && current.view.leave) current.view.leave();
  current = routes[name];
  // Full screen, no tabs: the routines. Focus mode keeps the tabs since
  // 2026-11-20, so you can move around while its timer runs (Romain).
  document.body.classList.toggle("is-focus", name === "routine");
  // Full screen width on a laptop on every screen that lists tasks (Romain,
  // 2026-11-15: planner + Priorities; 2026-11-25: project page + routines too).
  document.body.classList.toggle("is-wide", ["planner", "priorities", "project", "routine"].includes(name));
  currentName = name;
  currentParams = params;
  const drawn = routes[name].view.render(viewEl, { user: currentUser, params });
  if (scrollBack != null) Promise.resolve(drawn).then(() => restoreScroll(scrollBack));
  refreshMiniTimer();
}

// The name of the screen on show, for the next screen's back link.
function screenLabel() {
  if (!current) return null;
  const title = titleEl.textContent.trim();
  if (title) return title;
  if (currentName === "project") return viewEl.querySelector(".project-name")?.textContent.trim() || "Project";
  if (currentName === "focus") return "Focus";
  if (currentName === "routine") return currentParams[0] === "close" ? "Close the day" : "Plan my day";
  return null;
}

// Safety net for the nightly rollover, every time the app opens (or unlocks).
// Silent: if it fails, the hourly database run still does the job.
async function rollover() {
  try {
    await runRollover();
  } catch (error) {
    console.warn("Rollover on open failed:", error.message);
  }
}

function showNoAccess() {
  document.body.classList.add("is-locked"); // hides the tabs, search and "+"
  titleEl.textContent = "";
  document.title = "Tasks HQ";
  viewEl.innerHTML = `
    <section class="unlock">
      <h1>No access to Tasks HQ</h1>
      <p class="muted">Your account can't open Tasks HQ. Your HQs are on the portal.</p>
      <a class="btn" href="${HQ_BASE.startsWith("/") ? HQ_BASE : "https://ownhq.app/"}">Go to my HQs</a>
    </section>
  `;
}

async function afterUnlock() {
  locked = false;
  await rollover();
  render();
}

async function start() {
  // Not logged in to hq: requireLogin sends you to the hq login page, which
  // brings you back to this exact screen afterwards.
  const result = await requireLogin();
  currentUser = result.user;
  locked = result.locked;

  onAuthChange((user) => {
    if (!user) {
      // Logged out (here or on another hq site): to the hq login page.
      currentUser = null;
      window.location.replace(loginUrl(window.location.href));
      return;
    }
    currentUser = user;
  });

  // Test address: say so in the top bar, so it's never mistaken for live.
  if (IS_PREVIEW) document.body.classList.add("is-preview");

  // Access (Romain, 2026-12-19): an account without 'qed' in hq_access (e.g.
  // an Onsite-only login) gets a "no access" screen instead of an empty
  // Tasks HQ. Unknown list (no network, nothing remembered): let in as before.
  // This hides the app; the data itself is protected by RLS (own rows only).
  const hqs = await listMyHqs().catch(() => null);
  if (Array.isArray(hqs) && !hqs.includes("qed")) {
    showNoAccess();
    document.documentElement.dataset.ready = "true";
    return;
  }

  if (!locked) await rollover();
  document.documentElement.dataset.ready = "true";
  render();
  window.addEventListener("hashchange", render);
  wireSearch();
  mountMiniTimer();
  // Keyboard shortcuts (UX review #7): not on the Unlock screen or in Focus mode.
  wireShortcuts(viewEl, () => !locked && !document.body.classList.contains("is-focus"));
  wireColumnResize();
}

// Search (UX review #6): Cmd/Ctrl + K anywhere, "/" when you're not typing,
// or the magnifier in the top bar. Not on the Unlock screen or in Focus mode.
function wireSearch() {
  const allowed = () => !locked && !document.body.classList.contains("is-focus");
  document.getElementById("open-search").addEventListener("click", () => { if (allowed()) openSearch(); });
  document.addEventListener("keydown", (event) => {
    if (!allowed()) return;
    const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
    if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
    } else if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      openSearch();
    }
  });
  // A task changed from search's task sheet: redraw the screen you're on,
  // where you are (no scroll to the top, no leave()).
  window.addEventListener("qedhq:refresh", refreshCurrent);
  // "Try again" on a loading error (UX review #18): redraw the screen.
  viewEl.addEventListener("click", (event) => {
    if (event.target.closest("[data-retry]")) refreshCurrent();
  });
  // Phone: the "＋" in the bottom bar (UX review #13).
  document.getElementById("open-capture").addEventListener("click", () => {
    if (!locked) openCapture({ onAdded: refreshCurrent });
  });
}

function refreshCurrent() {
  if (!current || locked) return;
  current.view.render(viewEl, { user: currentUser, params: currentRoute().params });
}

start().catch((error) => {
  document.documentElement.dataset.ready = "true";
  viewEl.innerHTML = `<p class="error">Tasks HQ could not start: ${String(error.message || error)
    .replaceAll("<", "&lt;")}</p>`;
});
