// sharedStore.js: the data behind the crew's shared view (#k=<key>, no login).
//
// Same read interface as storage.js (list / get / subscribe), so the run of
// show screen (views/ros.js) works on it unchanged, plus:
//   - load():  asks the database for the link's event (storage.sharedRead),
//              keeps the last copy on this device (venue Wi-Fi drops), and
//              does it again every 20 s while the page is visible, when the
//              network comes back and when you come back to the page.
//   - update("ros", id, { done_at }): a tick. Shown at once, sent at once
//              (storage.sharedTick); refused or no connection = put back + the
//              error is thrown for the screen to show. Only done_at can change.
//
// Nothing else is ever written: no editing, no adding, no deleting.

import * as storage from "./storage.js";

const REFRESH_MS = 20000;
const CACHE_KEY = "onsite.shared";

let key = null;
let data = null;            // { event, days, ros, can_tick }
let state = { status: "loading", error: null, at: null, dead: false };
const listeners = new Set();
let timer = null;
let loading = null;

export function open(linkKey) {
  key = linkKey;
  const cached = readCache();
  if (cached && cached.key === key) {
    data = cached.data;
    state = { ...state, status: "cached", at: cached.at };
  }
  window.addEventListener("online", () => load());
  window.addEventListener("offline", () => setState({ status: "offline" }));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(); });
  timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, REFRESH_MS);
  return load();
}

export function load() {
  if (loading) return loading;
  loading = (async () => {
    if (navigator.onLine === false) return setState({ status: "offline" });
    try {
      const fresh = await storage.sharedRead(key);
      if (!fresh) {
        // Wrong key, link turned off or event archived: show nothing anymore.
        data = null;
        clearCache();
        clearInterval(timer);
        return setState({ status: "dead", dead: true, error: null });
      }
      data = fresh;
      const at = new Date().toISOString();
      writeCache({ key, data, at });
      setState({ status: "live", error: null, at });
    } catch (error) {
      setState({ status: navigator.onLine === false || /connection/i.test(error.message) ? "offline" : "error", error: error.message });
    }
  })().finally(() => { loading = null; });
  return loading;
}

export function status() {
  return { ...state, hasData: Boolean(data), canTick: Boolean(data && data.can_tick) };
}
export function event() {
  return data ? { ...data.event } : null;
}

// --- Same read interface as storage.js ---------------------------------

export function list(kind, filter) {
  const rows = ((data && data[kind]) || []).map((r) => ({ ...r }));
  return filter ? rows.filter(filter) : rows;
}
export function get(kind, id) {
  const row = ((data && data[kind]) || []).find((r) => r.id === id);
  return row ? { ...row } : null;
}
export function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

// A tick (the only change the crew can make). Returns a promise.
export async function update(kind, id, changes) {
  if (kind !== "ros" || !("done_at" in changes)) throw new Error("Only ticks can be changed here.");
  if (!data || !data.can_tick) throw new Error("This link is view only.");
  const row = data.ros.find((r) => r.id === id);
  if (!row) throw new Error("This line is no longer in the run of show.");
  const before = row.done_at;
  row.done_at = changes.done_at;        // shown at once
  emit();
  try {
    row.done_at = await storage.sharedTick(key, id, Boolean(changes.done_at));
    writeCache({ key, data, at: state.at });
    emit();
  } catch (error) {
    row.done_at = before;               // put back
    emit();
    throw error;
  }
}

// --- Helpers -----------------------------------------------------------

function setState(next) {
  state = { ...state, ...next };
  emit();
}
function emit() {
  for (const fn of listeners) {
    try { fn(); } catch (error) { console.error(error); }
  }
}
function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
}
function writeCache(value) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(value)); } catch { /* full or blocked: live only */ }
}
function clearCache() {
  try { localStorage.removeItem(CACHE_KEY); } catch { /* nothing to clear */ }
}
