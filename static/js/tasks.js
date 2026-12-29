const dialog = document.getElementById("task-dialog");
const form = dialog.querySelector("form");
const filters = document.getElementById("filter-form");
const list = document.getElementById("task-list");
const editor = createEditor(dialog);

const GROUPS = ["Po terminie", "Dzisiaj", "Najbliższe 7 dni", "Później", "Bez terminu", "Wykonane"];
let subjects = new Map();
let loading = null;
let showDone = false;

async function loadSubjects() {
  const data = await getSubjects();
  if (!data) return false;
  subjects = new Map(data.map((subject) => [subject.id, subject]));
  fillSubjects(form.elements.subject, data, "Wybierz przedmiot");
  fillSubjects(filters.elements.subject, data, "Wszystkie");
  document.getElementById("no-subjects").classList.toggle("d-none", data.length > 0);
  document.getElementById("add").disabled = !data.length;
  return true;
}

function groupName(task) {
  if (task.status === "done") return "Wykonane";
  if (task.is_overdue) return "Po terminie";
  if (!task.due_date) return "Bez terminu";
  const days = daysFromToday(toLocalInput(task.due_date).slice(0, 10));
  if (days === 0) return "Dzisiaj";
  return days <= 7 ? "Najbliższe 7 dni" : "Później";
}

function taskGroup(name, tasks) {
  const heading = element("summary", "", name);
  heading.append(element("span", "count", tasks.length));
  const items = element("ul", "card task-list");
  items.append(
    ...tasks.map((task) =>
      taskItem(task, subjects.get(task.subject), toggle, [
        iconButton("pencil", "Edytuj", () => edit(task)),
        iconButton("trash", "Usuń", () => remove(task), "danger"),
      ])
    )
  );

  const group = element("details", "task-group");
  group.append(heading, items);
  group.open = true;
  if (name === "Wykonane") {
    group.open = showDone || filters.elements.status.value === "done";
    heading.addEventListener("click", () => (showDone = !group.open));
  }
  return group;
}

function showTasks(tasks, filtered) {
  const groups = Map.groupBy(tasks, groupName);
  groups.get("Wykonane")?.reverse();
  list.replaceChildren(
    ...GROUPS.filter((name) => groups.has(name)).map((name) => taskGroup(name, groups.get(name)))
  );
  if (!tasks.length) {
    list.append(
      filtered
        ? emptyState("search", "Żadne zadanie nie pasuje do filtrów.")
        : emptyState("check2-square", "Nie masz jeszcze zadań. Dodaj pierwsze przyciskiem „Nowe zadanie”.")
    );
  }
}

async function loadTasks() {
  const query = new URLSearchParams(new FormData(filters));
  for (const [key, value] of [...query]) {
    if (!value) query.delete(key);
  }

  loading?.abort();
  loading = new AbortController();
  const result = await api("/api/tasks/?" + query, "GET", null, loading.signal);
  if (result.aborted) return;
  if (!result.ok) return showError(result);
  showTasks(result.data, query.toString() !== "");
  loadSummary();
}

async function loadSummary() {
  const result = await api("/api/tasks/summary/");
  if (!result.ok) return;
  document.getElementById("count-open").textContent = result.data.not_done;
  const overdue = document.getElementById("count-overdue");
  overdue.textContent = result.data.overdue;
  overdue.parentElement.classList.toggle("text-danger", result.data.overdue > 0);
  document.getElementById("count-done").textContent = result.data.done;
}

function edit(task) {
  for (const field of ["title", "subject", "priority", "status", "description"]) {
    form.elements[field].value = task[field];
  }
  form.elements.due_date.value = toLocalInput(task.due_date);
  form.elements.estimated_minutes.value = task.estimated_minutes ?? "";
  editor.edit(task.id, task.title);
}

async function toggle(task) {
  const status = task.status === "done" ? "todo" : "done";
  const result = await api(`/api/tasks/${task.id}/`, "PATCH", { status });
  if (!result.ok) return showError(result);
  showMessage(status === "done" ? "Zadanie wykonane." : "Zadanie wróciło do niewykonanych.");
  loadTasks();
}

async function remove(task) {
  if (!confirm(`Usunąć „${task.title}”? Zapisany czas nauki zostanie w historii.`)) return;
  const result = await api(`/api/tasks/${task.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  showMessage("Usunięto zadanie.");
  loadTasks();
}

async function save() {
  const { id } = editor;
  const data = Object.fromEntries(new FormData(form));
  data.due_date = data.due_date ? new Date(data.due_date).toISOString() : null;
  data.estimated_minutes = data.estimated_minutes || null;
  const result = id
    ? await api(`/api/tasks/${id}/`, "PATCH", data)
    : await api("/api/tasks/", "POST", data);
  if (!result.ok) return showError(result);
  editor.close();
  showMessage(id ? "Zapisano zmiany." : "Dodano zadanie.");
  loadTasks();
}

document.getElementById("add").addEventListener("click", editor.add);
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

async function openFromAddress() {
  const params = new URLSearchParams(location.search);
  filters.elements.subject.value = params.get("subject") ?? "";
  history.replaceState(null, "", "/tasks/");
  loadTasks();
  if (!params.has("edit")) return;
  const result = await api(`/api/tasks/${encodeURIComponent(params.get("edit"))}/`);
  if (result.ok) edit(result.data);
  else showError(result);
}

loadSubjects().then((ready) => ready && openFromAddress());
