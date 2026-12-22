const form = document.getElementById("task-form");
const filters = document.getElementById("filter-form");
const list = document.getElementById("task-list");
const message = document.getElementById("message");
 
const PRIORITY = { low: "Niski", medium: "Średni", high: "Wysoki" };
const STATUS = { todo: "Do zrobienia", in_progress: "W trakcie", done: "Wykonane" };
let subjectNames = {};
 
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

function toLocalInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
 
async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) {
    window.location.href = "/login/";
    return false;
  }
  form.elements.subject.replaceChildren(new Option("Wybierz przedmiot", ""));
  filters.elements.subject.replaceChildren(new Option("Wszystkie przedmioty", ""));
  for (const subject of result.data) {
    subjectNames[subject.id] = subject.name;
    form.elements.subject.add(new Option(subject.name, subject.id));
    filters.elements.subject.add(new Option(subject.name, subject.id));
  }
  return true;
}
 
async function loadTasks() {
  const query = new URLSearchParams(new FormData(filters));
  for (const [key, value] of [...query]) {
    if (!value) query.delete(key);
  }
  const result = await api("/api/tasks/?" + query);
  if (!result.ok) {
    showMessage(errorText(result.data), "danger");
    return;
  }
  list.replaceChildren();
  for (const task of result.data) {
    const row = list.insertRow();
    if (task.is_overdue) row.className = "table-danger";
    const link = document.createElement("a");
    link.href = `/tasks/${task.id}/`;
    link.textContent = task.title;
    row.insertCell().append(link);
    row.insertCell().textContent = subjectNames[task.subject] ?? "";
    row.insertCell().textContent = task.due_date ? new Date(task.due_date).toLocaleString("pl-PL") : "–";
    row.insertCell().textContent = PRIORITY[task.priority];
    row.insertCell().textContent = STATUS[task.status];
    const actions = row.insertCell();
    actions.className = "text-end";
    if (task.status !== "done") {
      actions.append(button("Zrobione", "btn-outline-success", () => markDone(task)));
    }
    actions.append(
      button("Edytuj", "btn-outline-primary", () => edit(task)),
      button("Usuń", "btn-outline-danger", () => remove(task))
    );
  }
  loadSummary();
}
 
async function loadSummary() {
  const result = await api("/api/tasks/summary/");
  if (result.ok) {
    const s = result.data;
    document.getElementById("summary").textContent =
      `Wszystkie: ${s.total}, wykonane: ${s.done}, niewykonane: ${s.not_done}, po terminie: ${s.overdue}`;
  }
}
 
function edit(task) {
  for (const field of ["id", "title", "subject", "priority", "status", "description"]) {
    form.elements[field].value = task[field];
  }
  form.elements.due_date.value = toLocalInput(task.due_date);
  window.scrollTo(0, 0);
}
 
async function markDone(task) {
  const result = await api(`/api/tasks/${task.id}/`, "PATCH", { status: "done" });
  if (!result.ok) showMessage(errorText(result.data), "danger");
  loadTasks();
}
 
async function remove(task) {
  if (!confirm(`Usunąć "${task.title}"?`)) return;
  const result = await api(`/api/tasks/${task.id}/`, "DELETE");
  if (!result.ok) showMessage("Nie udało się usunąć.", "danger");
  loadTasks();
}
 
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { id, ...data } = Object.fromEntries(new FormData(form));
  data.due_date = data.due_date ? new Date(data.due_date).toISOString() : null;
  const result = id
    ? await api(`/api/tasks/${id}/`, "PATCH", data)
    : await api("/api/tasks/", "POST", data);
  if (result.ok) {
    showMessage("Zapisano.", "success");
    form.reset();
    form.elements.id.value = "";
    loadTasks();
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 
filters.addEventListener("input", loadTasks);
filters.addEventListener("submit", (event) => event.preventDefault());
 
loadSubjects().then((loggedIn) => loggedIn && loadTasks());
 