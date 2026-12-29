const form = document.getElementById("session-form");
const list = document.getElementById("session-list");
const message = document.getElementById("message");
 
let subjectNames = {};
let tasks = [];
let showAll = false;
const showAllButton = document.getElementById("show-all");
 
function showMessage(text, type) {
  message.textContent = text;
  message.className = "alert alert-" + type;
}
 
function button(label, style, onClick) {
  const element = document.createElement("button");
  element.textContent = label;
  element.className = "btn btn-sm me-1 " + style;
  element.addEventListener("click", onClick);
  return element;
}
 
function toLocalInput(value) {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
 
const timerSubject = document.getElementById("timer-subject");
const timerTask = document.getElementById("timer-task");
 
function taskLabel(task, withSubject) {
  let label = task.title;
  if (withSubject) label += ` · ${subjectNames[task.subject]}`;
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
  const time = (value) => (value ? new Date(value).getTime() : Infinity);
  const matching = tasks.filter((task) => !subject || String(task.subject) === subject);
  const open = matching
    .filter((task) => task.status !== "done")
    .sort((a, b) => time(a.due_date) - time(b.due_date));
  taskSelect.replaceChildren(new Option("Bez zadania", ""));
  addGroup(taskSelect, "Do zrobienia (najbliższy termin na górze)", open, !subject);
  if (taskSelect !== timerTask) {
    const done = matching
      .filter((task) => task.status === "done")
      .sort((a, b) => time(b.due_date) - time(a.due_date));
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
  const subjects = await api("/api/subjects/");
  if (!subjects.ok) {
    window.location.href = "/login/";
    return false;
  }
  form.elements.subject.replaceChildren(new Option("Bez przedmiotu", ""));
  timerSubject.replaceChildren(new Option("Bez przedmiotu", ""));
  for (const subject of subjects.data) {
    subjectNames[subject.id] = subject.name;
    form.elements.subject.add(new Option(subject.name, subject.id));
    timerSubject.add(new Option(subject.name, subject.id));
  }
  const result = await api("/api/tasks/");
  tasks = result.ok ? result.data : [];
  fillTasks();
  fillTasks(timerSubject, timerTask);
  showTimer();
  return true;
}
 
async function loadSessions() {
  const result = await api("/api/study-sessions/");
  if (!result.ok) {
    showMessage(errorText(result.data), "danger");
    return;
  }
  const sessions = result.data.sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
  const total = sessions.reduce((sum, s) => sum + s.duration_minutes, 0);
  document.getElementById("total").textContent =
    `Łącznie: ${Math.floor(total / 60)} godz. ${total % 60} min`;
 
  list.replaceChildren();
  showAllButton.classList.toggle("d-none", sessions.length <= 15);
  showAllButton.textContent = showAll ? "Pokaż tylko ostatnie 15" : `Pokaż wszystkie (${sessions.length})`;
  for (const session of showAll ? sessions : sessions.slice(0, 15)) {
    const row = list.insertRow();
    row.insertCell().textContent = new Date(session.started_at).toLocaleString("pl-PL");
    row.insertCell().textContent = session.duration_minutes;
    row.insertCell().textContent = subjectNames[session.subject] ?? "–";
    row.insertCell().textContent = tasks.find((t) => t.id === session.task)?.title ?? "–";
    row.insertCell().textContent = session.notes;
    const actions = row.insertCell();
    actions.className = "text-end";
    actions.append(
      button("Edytuj", "btn-outline-primary", () => edit(session)),
      button("Usuń", "btn-outline-danger", () => remove(session))
    );
  }
}
 
function edit(session) {
  form.elements.id.value = session.id;
  form.elements.subject.value = session.subject ?? "";
  fillTasks();
  form.elements.task.value = session.task ?? "";
  form.elements.started_at.value = toLocalInput(session.started_at);
  form.elements.ended_at.value = toLocalInput(session.ended_at);
  form.elements.notes.value = session.notes;
  document.getElementById("manual").open = true;
  window.scrollTo(0, 0);
}
 
async function remove(session) {
  if (!confirm("Usunąć tę sesję nauki?")) return;
  const result = await api(`/api/study-sessions/${session.id}/`, "DELETE");
  if (!result.ok) showMessage("Nie udało się usunąć.", "danger");
  loadSessions();
}
 
let tick = null;
 
function showTimer() {
  const timer = JSON.parse(localStorage.getItem("studyTimer"));
  const running = timer !== null;
  document.getElementById("timer-start").classList.toggle("d-none", running);
  document.getElementById("timer-stop").classList.toggle("d-none", !running);
  document.getElementById("timer-cancel").classList.toggle("d-none", !running);
  timerSubject.disabled = running;
  timerTask.disabled = running;
  clearInterval(tick);
 
  const info = document.getElementById("timer-info");
  const clock = document.getElementById("timer-clock");
  if (!running) {
    info.textContent = "Stoper nie jest włączony.";
    clock.textContent = "00:00:00";
    return;
  }
  timerSubject.value = timer.subject;
  fillTasks(timerSubject, timerTask);
  timerTask.value = timer.task;
  info.textContent = "Nauka trwa od " + new Date(timer.start).toLocaleTimeString("pl-PL");
  const update = () => {
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(timer.start)) / 1000));
    clock.textContent = [seconds / 3600, (seconds / 60) % 60, seconds % 60]
      .map((n) => String(Math.floor(n)).padStart(2, "0"))
      .join(":");
  };
  update();
  tick = setInterval(update, 1000);
}
 
document.getElementById("timer-start").addEventListener("click", () => {
  const timer = { start: new Date().toISOString(), subject: timerSubject.value, task: timerTask.value };
  localStorage.setItem("studyTimer", JSON.stringify(timer));
  message.className = "alert d-none";
  showTimer();
});
 
document.getElementById("timer-stop").addEventListener("click", async () => {
  const timer = JSON.parse(localStorage.getItem("studyTimer"));
  const result = await api("/api/study-sessions/", "POST", {
    subject: timer.subject || null,
    task: timer.task || null,
    started_at: timer.start,
    ended_at: new Date().toISOString(),
  });
  if (!result.ok) {
    showMessage(errorText(result.data), "danger");
    return;
  }
  localStorage.removeItem("studyTimer");
  showTimer();
  showMessage(`Zapisano sesję: ${result.data.duration_minutes} min.`, "success");
  loadSessions();
});
 
document.getElementById("timer-cancel").addEventListener("click", () => {
  if (!confirm("Anulować bez zapisywania?")) return;
  localStorage.removeItem("studyTimer");
  showTimer();
});
 
timerSubject.addEventListener("change", () => fillTasks(timerSubject, timerTask));
form.elements.subject.addEventListener("change", () => fillTasks());
timerTask.addEventListener("change", () => pickSubject(timerSubject, timerTask));
form.elements.task.addEventListener("change", () => pickSubject(form.elements.subject, form.elements.task));
showAllButton.addEventListener("click", () => {
  showAll = !showAll;
  loadSessions();
});
 
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { id, ...data } = Object.fromEntries(new FormData(form));
  data.subject = data.subject || null;
  data.task = data.task || null;
  data.started_at = new Date(data.started_at).toISOString();
  data.ended_at = new Date(data.ended_at).toISOString();
  const result = id
    ? await api(`/api/study-sessions/${id}/`, "PATCH", data)
    : await api("/api/study-sessions/", "POST", data);
  if (result.ok) {
    showMessage("Zapisano.", "success");
    form.reset();
    form.elements.id.value = "";
    fillTasks();
    loadSessions();
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 
loadOptions().then((loggedIn) => loggedIn && loadSessions());