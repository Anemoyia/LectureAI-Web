const form = document.getElementById("task-form");
const filters = document.getElementById("filter-form");
const list = document.getElementById("task-list");
const editor = createEditor(form, document.getElementById("form-title"));

let subjectNames = {};
let loading = null;

async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) {
    showError(result);
    return false;
  }
  form.elements.subject.replaceChildren(new Option("Wybierz przedmiot", ""));
  filters.elements.subject.replaceChildren(new Option("Wszystkie", ""));
  for (const subject of result.data) {
    subjectNames[subject.id] = subject.name;
    form.elements.subject.add(new Option(subject.name, subject.id));
    filters.elements.subject.add(new Option(subject.name, subject.id));
  }
  document.getElementById("no-subjects").classList.toggle("d-none", result.data.length > 0);
  return true;
}

function showTasks(tasks, filtered) {
  list.replaceChildren();
  if (!tasks.length) {
    emptyRow(list, filtered
      ? "Żadne zadanie nie pasuje do filtrów."
      : "Nie masz jeszcze zadań. Dodaj pierwsze w formularzu powyżej.");
  }
  for (const task of tasks) {
    const row = list.insertRow();
    if (task.is_overdue) row.className = "table-danger";
    const link = element("a", "", task.title);
    link.href = `/tasks/${task.id}/`;
    row.insertCell().append(link);
    row.insertCell().textContent = subjectNames[task.subject] ?? "";
    row.insertCell().textContent = formatDateTime(task.due_date);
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
}

async function loadTasks() {
  const query = new URLSearchParams(new FormData(filters));
  for (const [key, value] of [...query]) {
    if (!value) query.delete(key);
  }

  // Nowe zapytanie przerywa poprzednie, żeby starsza odpowiedź nie nadpisała nowszej.
  loading?.abort();
  loading = new AbortController();
  const result = await api("/api/tasks/?" + query, "GET", null, loading.signal);
  if (result.aborted) return;
  if (!result.ok) return showError(result);

  // Najpierw niewykonane według terminu, potem wykonane od najnowszych.
  const open = result.data.filter((task) => task.status !== "done");
  const done = result.data.filter((task) => task.status === "done").reverse();
  showTasks([...open, ...done], query.toString() !== "");
  loadSummary();
}

async function loadSummary() {
  const result = await api("/api/tasks/summary/");
  if (!result.ok) return;
  const s = result.data;
  document.getElementById("summary").textContent =
    `Wszystkie: ${s.total}, wykonane: ${s.done}, niewykonane: ${s.not_done}, po terminie: ${s.overdue}`;
}

function edit(task) {
  for (const field of ["title", "subject", "priority", "status", "description"]) {
    form.elements[field].value = task[field];
  }
  form.elements.due_date.value = toLocalInput(task.due_date);
  form.elements.estimated_minutes.value = task.estimated_minutes ?? "";
  editor.start(task.id, task.title);
}

async function markDone(task) {
  const result = await api(`/api/tasks/${task.id}/`, "PATCH", { status: "done" });
  if (!result.ok) return showError(result);
  if (editor.id === task.id) form.elements.status.value = "done";
  loadTasks();
}

async function remove(task) {
  if (!confirm(`Usunąć „${task.title}”? Zapisany czas nauki zostanie w historii.`)) return;
  const result = await api(`/api/tasks/${task.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  if (editor.id === task.id) editor.stop();
  loadTasks();
}

async function save() {
  const data = Object.fromEntries(new FormData(form));
  data.due_date = data.due_date ? new Date(data.due_date).toISOString() : null;
  data.estimated_minutes = data.estimated_minutes || null;
  const result = editor.id
    ? await api(`/api/tasks/${editor.id}/`, "PATCH", data)
    : await api("/api/tasks/", "POST", data);
  if (!result.ok) return showError(result);
  showMessage(editor.id ? "Zapisano zmiany." : "Dodano zadanie.");
  editor.stop();
  loadTasks();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(editor.submit, save);
});

let typing = null;
filters.addEventListener("input", () => {
  clearTimeout(typing);
  typing = setTimeout(loadTasks, 300);
});
filters.addEventListener("reset", () => setTimeout(loadTasks));
filters.addEventListener("submit", (event) => event.preventDefault());

// Adres /tasks/?edit=5 (przycisk „Edytuj” na stronie zadania) otwiera formularz z tym zadaniem.
async function openFromAddress() {
  const id = new URLSearchParams(location.search).get("edit");
  if (!id) return;
  history.replaceState(null, "", "/tasks/");
  const result = await api(`/api/tasks/${encodeURIComponent(id)}/`);
  if (result.ok) edit(result.data);
  else showError(result);
}

loadSubjects().then((ready) => {
  if (!ready) return;
  loadTasks();
  openFromAddress();
});
