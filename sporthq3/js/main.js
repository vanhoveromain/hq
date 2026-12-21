// main.js — starts the app and decides which screen to show.
//
// The app is a single page. The part of the address after "#" says which
// screen you're on, e.g. index.html#/planner. Changing it doesn't reload the
// page; we just draw a different view inside <main>. This is a "hash router".

import { requireLogin, loginUrl, onAuthChange } from "./storage.js?v=202612211835";
import * as dashboardView from "./views/dashboard.js?v=202612211835";
import * as plannerView from "./views/planner.js?v=202612211835";
import * as logView from "./views/log.js?v=202612211835";
import * as racesView from "./views/races.js?v=202612211835";
import * as meView from "./views/me.js?v=202612211835";
import * as shoesView from "./views/shoes.js?v=202612211835";
import * as blocksView from "./views/blocks.js?v=202612211835";
import * as bodyView from "./views/body.js?v=202612211835";
import * as settingsView from "./views/settings.js?v=202612211835";
import * as catalogueView from "./views/catalogue.js?v=202612211835";
import * as weekTemplatesView from "./views/weekTemplates.js?v=202612211835";
import * as workoutView from "./views/workout.js?v=202612211835";
import * as customSessionView from "./views/customSession.js?v=202612211835";
import * as reviewView from "./views/review.js?v=202612211835";
import { clearTopbar, setTopbarBack } from "./utils/topbar.js?v=202612211835";
import { startShortcuts } from "./utils/shortcuts.js?v=202612211835";

// The HQ switcher in the top bar (<hq-switcher>, step 37): shared by every HQ,
// served by ownhq.app like the login (localhost: serve.py's /_hq/). Loaded on
// the side: if it can't load, the Sport HQ name in the top bar simply stays a
// link to Home.
const ON_OWNHQ = /(^|\.)ownhq\.app$/.test(window.location.hostname);
import(ON_OWNHQ ? "https://ownhq.app/switcher.js" : "/_hq/switcher.js").catch(() => {});

// The list of screens: address name -> title + module that draws it.
// `tab` = which bottom tab lights up, for screens that live "inside" another tab.
// `back(params)` = the "‹ Back" link in the top bar instead of the logo (20d),
// for screens inside another one. The log form sets its own "Cancel".
const toMe = () => ({ href: "#/me", label: "Me" });
const toPlan = () => ({ href: "#/planner", label: "Plan" });
const routes = {
  dashboard: { title: "Home", view: dashboardView },
  planner:   { title: "Weekly plan", view: plannerView },
  log:       { title: "Activity log", view: logView },
  races:     { title: "Races", view: racesView, back: (p) => (p[0] ? { href: "#/races", label: "Races" } : null) },
  me:        { title: "Me", view: meView },
  shoes:     { title: "Shoes", view: shoesView, tab: "me", back: (p) => (p[0] ? { href: "#/shoes", label: "Shoes" } : toMe()) },
  blocks:    { title: (p) => (p[0] ? "Training block" : "Training blocks"), view: blocksView, tab: "me", back: (p) => (p[0] ? { href: "#/blocks", label: "Blocks" } : toMe()) },
  body:      { title: "Body & goals", view: bodyView, tab: "me", back: toMe },
  settings:  { title: "Settings", view: settingsView, tab: "me", back: toMe },
  catalogue: { title: "Session catalogue", view: catalogueView, tab: "planner",
               back: (p) => (p[0] ? { href: "#/catalogue", label: "Catalogue" } : toPlan()) },
  weektemplates: { title: "Week templates", view: weekTemplatesView, tab: "planner", back: toPlan },
  workout:   { title: "Workout", view: workoutView, tab: "planner" },
  custom:    { title: "Custom session", view: customSessionView, tab: "planner",
               back: (p) => ({ href: p[0] === "new" && p[1] ? `#/planner/${p[1]}` : "#/planner", label: "Plan" }) },
  review:    { title: "Week review", view: reviewView, tab: "planner",
               back: (p) => ({ href: p[0] ? `#/planner/${p[0]}` : "#/planner", label: "Plan" }) },
};
const DEFAULT_ROUTE = "dashboard";

const viewEl = document.getElementById("view");
const titleEl = document.getElementById("page-title");
const tabbarEl = document.getElementById("tabbar");

let currentUser = null;


// Splits the address after "#" into the screen name and extra parts:
//   "#/log"         -> { name: "log", params: [] }
//   "#/log/new"     -> { name: "log", params: ["new"] }
//   "#/log/abc-123" -> { name: "log", params: ["abc-123"] }  (edit that activity)
// Unknown screen -> name is null.
function currentRoute() {
  const [name, ...params] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { name: routes[name] ? name : null, params };
}

// Draws the right screen for the current state (logged in? which tab?).
function render() {
  if (!currentUser) return; // on the way to the hq login page

  const { name, params } = currentRoute();
  if (!name) {
    // Unknown or empty address: go to the default screen. replaceState
    // swaps the address without adding a "back" step in the browser.
    history.replaceState(null, "", "#/" + DEFAULT_ROUTE);
    return render();
  }

  // Workout mode is full screen: no tab bar (the pinned rest bar lives there).
  const isWorkout = name === "workout";
  tabbarEl.hidden = isWorkout;
  document.body.classList.toggle("is-workout", isWorkout);
  // The log form (new / edit) is like a pop-up page (20c): "Cancel" in the
  // top bar, a Save bar pinned at the bottom, no tab bar on a phone (CSS).
  document.body.classList.toggle("is-form", name === "log" && Boolean(params[0]) && params[0] !== "stats");
  // A title can depend on the address ("Training blocks" list vs one "Training block").
  const title = routes[name].title;
  titleEl.textContent = typeof title === "function" ? title(params) : title;
  // Screen readers: say which screen opened (45c; <main> is no longer a live region).
  document.getElementById("screen-announce").textContent = titleEl.textContent;
  for (const link of tabbarEl.querySelectorAll("a")) {
    link.classList.toggle("active", link.dataset.route === (routes[name].tab || name));
  }
  window.scrollTo(0, 0); // a new screen starts at the top
  clearTopbar(); // the new screen sets its own top-bar action / back link
  const back = routes[name].back && routes[name].back(params);
  if (back) setTopbarBack(back);
  routes[name].view.render(viewEl, { user: currentUser, params });
}

async function start() {
  // Not logged in: requireLogin sends you to the hq login page (ownhq.app),
  // which brings you back to this exact screen afterwards.
  currentUser = await requireLogin();

  onAuthChange((user) => {
    if (!user) {
      // Logged out (here or on another hq site): to the hq login page.
      currentUser = null;
      window.location.replace(loginUrl(window.location.href));
      return;
    }
    currentUser = user;
  });

  window.addEventListener("hashchange", render);
  startShortcuts(); // laptop keyboard shortcuts (29d): N, ← →, T, /, ?
  render();
}

start();
