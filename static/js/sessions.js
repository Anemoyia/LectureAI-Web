const dialog = document.getElementById("session-dialog");
const form = dialog.querySelector("form");
const list = document.getElementById("session-list");
const showAllButton = document.getElementById("show-all");
const timerSubject = document.getElementById("timer-subject");
const timerTask = document.getElementById("timer-task");
const editor = createEditor(dialog, () => fillTasks());

const VISIBLE_DAYS = 7;
let subjects = new Map();
let tasks = [];
let showAll = false;

function taskLabel(task, withSubject) {
  let label = task.title;
  if (withSubject) label += ` · ${subjects.get(task.subject).name}`;
  if (task.due_date) {
    label += ` (termin ${new Date(task.due_date).toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit" })})`;
  }
  return label;
}

function addGroup(select, label, items, withSubject) {
  if (!items.length) return;
  const group = document.createElement("optgroup");
  group.label = label;
  for (const task of items) group.append(new Option(taskLabel(task, withSubject), task.id));
  select.append(group);
}

function fillTasks(subjectSelect = form.elements.subject, taskSelect = form.elements.task) {
  const subject = subjectSelect.value;
  const matching = tasks.filter((task) => !subject || String(task.subject) === subject);
  const open = matching.filter((task) => task.status !== "done");
  taskSelect.replaceChildren(new Option("Bez zadania", ""));
  addGroup(taskSelect, "Do zrobienia (najbliższy termin na górze)", open, !subject);
  if (taskSelect !== timerTask) {
    const done = matching.filter((task) => task.status === "done").reverse();
    addGroup(taskSelect, "Wykonane (najnowsze na górze)", done, !subject);
  }
}

function pickSubject(subjectSelect, taskSelect) {
  const task = tasks.find((t) => String(t.id) === taskSelect.value);
  if (!task) return;
  subjectSelect.value = task.subject;
  fillTasks(subjectSelect, taskSelect);
  taskSelect.value = task.id;
}

async function loadOptions() {
  const [data, allTasks] = await Promise.all([getSubjects(), api("/api/tasks/")]);
  if (!data) return false;
  if (!allTasks.ok) {
    showError(allTasks);
    return false;
  }
  subjects = new Map(data.map((subject) => [subject.id, subject]));
  tasks = allTasks.data;
  fillSubjects(form.elements.subject, data, "Bez przedmiotu");
  fillSubjects(timerSubject, data, "Bez przedmiotu");
  fillTasks();
  fillTasks(timerSubject, timerTask);
  showTimer();
  return true;
}

const dayOf = (session) => toLocalInput(session.started_at).slice(0, 10);

const minutesOf = (sessions) => sessions.reduce((sum, session) => sum + session.duration_minutes, 0);

function sessionItem(session) {
  const task = tasks.find((t) => t.id === session.task);
  const text = element("div", "session-text");
  const heading = element("div", "fw-semibold");
  heading.append(subjectTag(subjects.get(session.subject)));
  text.append(heading);
  if (task) {
    const link = element("a", "d-block", task.title);
    link.href = `/tasks/${task.id}/`;
    text.append(link);
  }
  if (session.notes) text.append(element("div", "text-muted", session.notes));

  const item = element("li", "session");
  item.append(
    element("span", "session-time", toLocalInput(session.started_at).slice(11)),
    text,
    element("span", "session-length", formatMinutes(session.duration_minutes)),
    iconButton("pencil", "Edytuj", () => edit(session)),
    iconButton("trash", "Usuń", () => remove(session), "danger")
  );
  return item;
}

function dayGroup(day, sessions) {
  const heading = element("h3", "day-heading");
  heading.append(element("span", "", dayName(day)), element("span", "count", formatMinutes(minutesOf(sessions))));
  const items = element("ul", "card task-list");
  items.append(...sessions.map(sessionItem));
  const group = element("section", "mb-4");
  group.append(heading, items);
  return group;
}

async function loadSessions() {
  const result = await api("/api/study-sessions/");
  if (!result.ok) return showError(result);
  const sessions = result.data;
  const recent = sessions.filter((session) => daysFromToday(dayOf(session)) > -7);
  document.getElementById("total-today").textContent = formatMinutes(minutesOf(sessions.filter((s) => dayOf(s) === today())));
  document.getElementById("total-week").textContent = formatMinutes(minutesOf(recent));
  document.getElementById("total").textContent = formatMinutes(minutesOf(sessions));

  const days = [...Map.groupBy(sessions, dayOf)];
  showAllButton.classList.toggle("d-none", days.length <= VISIBLE_DAYS);
  showAllButton.textContent = showAll ? "Pokaż tylko ostatnie dni" : `Pokaż wszystkie dni (${days.length})`;
  list.replaceChildren(
    ...(showAll ? days : days.slice(0, VISIBLE_DAYS)).map(([day, group]) => dayGroup(day, group))
  );
  if (!sessions.length) {
    list.append(emptyState("stopwatch", "Nie masz jeszcze zapisanej nauki. Włącz stoper albo dodaj sesję ręcznie."));
  }
}

function edit(session) {
  form.elements.subject.value = session.subject ?? "";
  fillTasks();
  form.elements.task.value = session.task ?? "";
  form.elements.started_at.value = toLocalInput(session.started_at);
  form.elements.ended_at.value = toLocalInput(session.ended_at);
  form.elements.notes.value = session.notes;
  editor.edit(session.id, `nauka z ${formatDateTime(session.started_at)}`);
}

async function remove(session) {
  if (!confirm(`Usunąć sesję nauki z ${formatDateTime(session.started_at)}?`)) return;
  const result = await api(`/api/study-sessions/${session.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  showMessage("Usunięto sesję.");
  loadSessions();
}

async function save() {
  const { id } = editor;
  const data = Object.fromEntries(new FormData(form));
  data.subject = data.subject || null;
  data.task = data.task || null;
  data.started_at = new Date(data.started_at).toISOString();
  data.ended_at = new Date(data.ended_at).toISOString();
  const result = id
    ? await api(`/api/study-sessions/${id}/`, "PATCH", data)
    : await api("/api/study-sessions/", "POST", data);
  if (!result.ok) return showError(result);
  editor.close();
  showMessage(id ? "Zapisano zmiany." : "Dodano sesję.");
  loadSessions();
}

const TIMER_KEY = "studyTimer-" + document.body.dataset.userId;
let tick = null;

function readTimer() {
  try {
    const timer = JSON.parse(localStorage.getItem(TIMER_KEY));
    return timer && !Number.isNaN(Date.parse(timer.start)) ? timer : null;
  } catch {
    return null;
  }
}

function writeTimer(timer) {
  if (timer) localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
  else localStorage.removeItem(TIMER_KEY);
  showTimer();
}

function studiedTime(timer) {
  const end = timer.pausedAt ? new Date(timer.pausedAt) : new Date();
  return Math.max(0, end - new Date(timer.start) - (timer.breaks ?? 0));
}

function showClock(timer) {
  const seconds = timer ? Math.floor(studiedTime(timer) / 1000) : 0;
  document.getElementById("timer-clock").textContent = [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");
}

function showTimer() {
  const timer = readTimer();
  const pause = document.getElementById("timer-pause");
  document.getElementById("timer-start").classList.toggle("d-none", timer !== null);
  for (const id of ["timer-pause", "timer-stop", "timer-cancel"]) {
    document.getElementById(id).classList.toggle("d-none", timer === null);
  }
  timerSubject.disabled = timer !== null;
  timerTask.disabled = timer !== null;
  clearInterval(tick);
  showClock(timer);

  const info = document.getElementById("timer-info");
  if (!timer) {
    info.textContent = "Stoper nie jest włączony.";
    return;
  }
  timerSubject.value = timer.subject;
  fillTasks(timerSubject, timerTask);
  timerTask.value = timer.task;
  pause.textContent = timer.pausedAt ? "Wznów" : "Pauza";
  info.textContent = timer.pausedAt
    ? "Przerwa. Nie wlicza się do czasu nauki."
    : `Nauka trwa, początek: ${formatDateTime(timer.start)}.`;
  if (!timer.pausedAt) tick = setInterval(() => showClock(timer), 1000);
}

function togglePause() {
  const timer = readTimer();
  if (!timer) return showTimer();
  if (timer.pausedAt) {
    timer.breaks = (timer.breaks ?? 0) + (new Date() - new Date(timer.pausedAt));
    timer.pausedAt = null;
  } else {
    timer.pausedAt = new Date().toISOString();
  }
  writeTimer(timer);
}

async function stopTimer() {
  const timer = readTimer();
  if (!timer) return showTimer();
  const studied = studiedTime(timer);
  if (studied < 60000) {
    showMessage("Minęła mniej niż minuta nauki. Ucz się dalej albo kliknij „Anuluj”.", "warning");
    return;
  }

  const hasTask = tasks.some((task) => String(task.id) === timer.task);
  const result = await api("/api/study-sessions/", "POST", {
    subject: !hasTask && subjects.has(Number(timer.subject)) ? timer.subject : null,
    task: hasTask ? timer.task : null,
    started_at: timer.start,
    ended_at: new Date(new Date(timer.start).getTime() + studied).toISOString(),
  });
  if (!result.ok) return showError(result);
  writeTimer(null);
  showMessage(`Zapisano sesję: ${formatMinutes(result.data.duration_minutes)}.`);
  loadSessions();
}

document.getElementById("timer-start").addEventListener("click", () => {
  hideMessage();
  writeTimer({
    start: new Date().toISOString(),
    subject: timerSubject.value,
    task: timerTask.value,
    breaks: 0,
    pausedAt: null,
  });
});
document.getElementById("timer-pause").addEventListener("click", togglePause);
document.getElementById("timer-stop").addEventListener("click", (event) => withLock(event.currentTarget, stopTimer));
document.getElementById("timer-cancel").addEventListener("click", () => {
  if (confirm("Anulować bez zapisywania?")) writeTimer(null);
});
window.addEventListener("storage", showTimer);

timerSubject.addEventListener("change", () => fillTasks(timerSubject, timerTask));
timerTask.addEventListener("change", () => pickSubject(timerSubject, timerTask));
form.elements.subject.addEventListener("change", () => fillTasks());
form.elements.task.addEventListener("change", () => pickSubject(form.elements.subject, form.elements.task));
document.getElementById("add").addEventListener("click", editor.add);
showAllButton.addEventListener("click", () => {
  showAll = !showAll;
  loadSessions();
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(editor.submit, save);
});

loadOptions().then((ready) => ready && loadSessions());
