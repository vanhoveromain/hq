// project.js: one project's page (#/project/<id>).
//
//   - header: name, status / type / owner, dates, Notion link, Edit
//   - open tasks (by due date, then score) + quick add
//   - done tasks, folded
//   - notes: free text, saved by itself while you type

import { getProject, updateProject, listProjectTasks, listMeetingNames } from "../storage.js";
import { PROJECT_TYPES, SALES_STATUSES, OWNERS, DEFAULT_OWNER, labelOf, compareByDueThenScore, projectStatusLabel, hasDates } from "../rules.js";
import { openProjectForm, markProjectDone, restoreProject } from "./projectForm.js";
import { openTaskSheet } from "./taskSheet.js";
import { taskListInnerHtml, wireTaskList, quickAddHtml, wireQuickAdd } from "./taskList.js";
import { escapeHtml, safeUrl, icon, errorHtml } from "../utils/html.js";
import { formatRange, brusselsToday, friendlyDay } from "../utils/dates.js";
import { renderMarkdown } from "../utils/markdown.js";
import { rememberOpened } from "./search.js";
import { showToast } from "../utils/toast.js";
import { backLinkHtml } from "../utils/backNav.js";

// Remembered while the app is open: is the Done list unfolded?
let showDone = false;
// A notes save still on its way (redraws wait for it, so they never show
// older notes than what you typed).
let notesSaving = Promise.resolve();

export async function render(el, { params }) {
  const id = params[0];
  await notesSaving;
  if (!el.querySelector(".project-head")) el.innerHTML = `<p class="muted">Loading…</p>`;

  let project;
  let tasks;
  let meetingNames = [];
  try {
    [project, tasks, meetingNames] = await Promise.all([
      getProject(id), listProjectTasks(id), listMeetingNames().catch(() => []),
    ]);
  } catch (error) {
    el.innerHTML = errorHtml("Could not load the project: " + error.message);
    return;
  }
  if (!project) {
    el.innerHTML = `<p class="empty">This project doesn't exist any more. <a href="#/home">Back to Home</a></p>`;
    return;
  }

  const today = brusselsToday();
  const open = tasks.filter((t) => !t.done).sort((a, b) => compareByDueThenScore(a, b, today));
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.done_at || "").localeCompare(a.done_at || ""));
  const redraw = () => render(el, { params });
  const isSales = project.type === "sales";
  const backHref = isSales ? "#/sales" : "#/home";
  // A lead's page belongs to Sales: light that tab instead of Home.
  document.querySelectorAll("[data-route]").forEach((link) => {
    const active = link.dataset.route === (isSales ? "sales" : "home");
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });

  document.title = `${project.name} · Tasks HQ`;
  rememberOpened({ kind: "project", id: project.id, label: project.name, sub: isSales ? "Lead" : projectStatusLabel(project) });
  el.innerHTML = `
    ${backLinkHtml(backHref, isSales ? "Sales" : "Projects")}
    <header class="project-head">
      <div>
        <h1 class="project-name">${escapeHtml(project.name)}</h1>
        <p class="project-meta">
          ${headerTags(project)}
          ${hasDates(project.type) ? `<span class="muted">${escapeHtml(formatRange(project.date_start, project.date_end) || "No date yet")}</span>` : ""}
        </p>
        ${isSales ? contactLine(project) : ""}
        ${progressLine(open, done, today)}
      </div>
      <div class="project-actions">
        ${notionLink(project)}
        ${doneButton(project)}
        <button type="button" class="btn secondary small" id="edit-project">${icon("pencil")} Edit</button>
      </div>
    </header>

    <section class="section">
      <div class="section-head"><h2 class="section-title">Tasks <span class="count">${open.length} open</span></h2></div>
      ${quickAddHtml({ today })}
      ${open.length
        ? `<ul class="task-list" id="open-tasks">${taskListInnerHtml(open, { today })}</ul>`
        : `<p class="empty">No open tasks. Add one above.</p>`}
      ${done.length ? `
        <details class="done-list"${showDone ? " open" : ""}>
          <summary>Done (${done.length})</summary>
          <ul class="task-list" id="done-tasks">${taskListInnerHtml(done, { today })}</ul>
        </details>` : ""}
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">Notes</h2>
        <span class="save-state muted" id="notes-state" aria-live="polite"></span>
      </div>
      <div class="notes-view md" id="notes-view" tabindex="0" role="button" aria-label="Edit the notes"></div>
      <textarea class="notes" id="notes" rows="10" maxlength="100000" hidden placeholder="Meeting notes, contacts, decisions…&#10;# Title · - list · **bold** · https://links">${escapeHtml(project.notes || "")}</textarea>
    </section>
  `;

  const onOpen = (task) => openTaskSheet(task, { onChange: redraw, meetingNames });
  const listOptions = { onOpen, onChange: redraw, rowOptions: { today }, meetingNames };
  const openEl = el.querySelector("#open-tasks");
  if (openEl) wireTaskList(openEl, open, listOptions);
  const doneEl = el.querySelector("#done-tasks");
  if (doneEl) wireTaskList(doneEl, done, listOptions);
  const details = el.querySelector(".done-list");
  if (details) details.addEventListener("toggle", () => { showDone = details.open; });

  wireQuickAdd(el.querySelector(".quick-add"), { defaults: { project_id: project.id }, onAdded: redraw });

  const doneBtn = el.querySelector("#project-done");
  if (doneBtn) {
    doneBtn.addEventListener("click", () => {
      doneBtn.disabled = true;
      const action = project.status === "archived" ? restoreProject : markProjectDone;
      action(project, redraw).catch((error) => {
        doneBtn.disabled = false;
        showToast("Could not save: " + error.message);
      });
    });
  }

  el.querySelector("#edit-project").addEventListener("click", () => {
    openProjectForm({ project, onChange: redraw, onDeleted: () => { window.location.hash = "#/home"; } });
  });

  wireNotes(el.querySelector("#notes"), el.querySelector("#notes-state"), project, el.querySelector("#notes-view"));
}

// A lead's contact person (UX review #16): name, email as a mail link.
function contactLine(p) {
  if (!p.contact_name && !p.contact_email) return "";
  const mail = p.contact_email
    ? `<a href="mailto:${escapeHtml(p.contact_email)}">${escapeHtml(p.contact_email)}</a>` : "";
  return `<p class="project-contact">${icon("meeting")} ${[escapeHtml(p.contact_name || ""), mail].filter(Boolean).join(" · ")}</p>`;
}

// "12 open · 3 overdue · next due Thu 20 Nov · 28 done" (UX review #15).
function progressLine(open, done, today) {
  if (!open.length && !done.length) return "";
  const overdue = open.filter((t) => t.due_date && t.due_date < today).length;
  const next = open.map((t) => t.due_date).filter((d) => d && d >= today).sort()[0];
  const parts = [`${open.length} open`];
  if (overdue) parts.push(`<span class="is-overdue">${overdue} overdue</span>`);
  if (next) parts.push(`next due ${escapeHtml(friendlyDay(next, today))}`);
  parts.push(`${done.length} done`);
  return `<p class="project-progress">${parts.join(" · ")}</p>`;
}

function headerTags(p) {
  const tags = [];
  if (p.type === "sales" && p.sales_status) tags.push(`<span class="pill">${escapeHtml(labelOf(SALES_STATUSES, p.sales_status))}</span>`);
  if (p.status) tags.push(`<span class="pill status-${p.status}">${escapeHtml(projectStatusLabel(p))}</span>`);
  tags.push(`<span class="pill">${escapeHtml(labelOf(PROJECT_TYPES, p.type))}</span>`);
  if (p.owner !== DEFAULT_OWNER) tags.push(`<span class="pill owner">${escapeHtml(labelOf(OWNERS, p.owner) || p.owner)}</span>`);
  return tags.join("");
}

// "Event done" (or "Done" on a non-event project) in one click, with Undo;
// once done, the button puts the project back (Romain, 2026-11-15).
// Not on sales leads: they have their own Sales status.
function doneButton(p) {
  if (p.type === "sales") return "";
  if (p.status === "archived") {
    return `<button type="button" class="btn secondary small" id="project-done">${icon("back")} Reopen</button>`;
  }
  return `<button type="button" class="btn secondary small" id="project-done">${icon("check")} ${p.type === "non_event" ? "Done" : "Event done"}</button>`;
}

function notionLink(p) {
  const url = safeUrl(p.notion_url);
  return url ? `<a class="btn secondary small" href="${escapeHtml(url)}" target="_blank" rel="noopener">${icon("external")} Notion</a>` : "";
}

// Notes save by themselves: 1 second after you stop typing, and when you
// leave the field. "Saving… / Saved" shows next to the title.
// Outside the field they show formatted (# titles, - lists, **bold**, links:
// utils/markdown.js); a click on them (not on a link) edits them again.
function wireNotes(textarea, stateEl, project, viewEl) {
  let timer = null;
  let lastSaved = project.notes || "";
  const showView = () => {
    viewEl.innerHTML = textarea.value.trim()
      ? renderMarkdown(textarea.value)
      : `<p class="muted">Add notes: meeting notes, contacts, decisions… (# title, - list, **bold**, links)</p>`;
    viewEl.hidden = false;
    textarea.hidden = true;
  };
  const edit = () => {
    viewEl.hidden = true;
    textarea.hidden = false;
    textarea.style.height = "";
    textarea.style.height = Math.max(textarea.scrollHeight + 2, 200) + "px";
    textarea.focus();
  };
  viewEl.addEventListener("click", (event) => {
    if (event.target.closest("a")) return; // a link opens, it doesn't edit
    if (window.getSelection && String(window.getSelection()).length) return; // copying text
    edit();
  });
  viewEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target === viewEl) { event.preventDefault(); edit(); }
  });
  textarea.addEventListener("blur", () => showView());
  showView();

  function save() {
    clearTimeout(timer);
    if (textarea.value === lastSaved) return notesSaving;
    notesSaving = saveNow();
    return notesSaving;
  }

  async function saveNow() {
    const value = textarea.value;
    stateEl.textContent = "Saving…";
    try {
      await updateProject(project.id, { notes: value.trim() ? value : null });
      lastSaved = value;
      stateEl.textContent = "Saved";
    } catch (error) {
      stateEl.textContent = "Not saved: " + error.message;
    }
  }

  textarea.addEventListener("input", () => {
    stateEl.textContent = "";
    clearTimeout(timer);
    timer = setTimeout(save, 1000);
  });
  textarea.addEventListener("blur", save);
}
