const dialog = document.getElementById("subject-dialog");
const form = dialog.querySelector("form");
const list = document.getElementById("subject-list");
const editor = createEditor(dialog);

const COLORS = [...document.querySelectorAll("#colors option")].map((option) => option.value);
let usedColors = [];

function notebook(subject, tasks, sessions) {
  const open = tasks.filter((task) => task.subject === subject.id && task.status !== "done").length;
  const minutes = sessions
    .filter((session) => session.subject === subject.id)
    .reduce((sum, session) => sum + session.duration_minutes, 0);

  const link = element("a", "stretched-link", subject.name);
  link.href = "/tasks/?subject=" + subject.id;
  const name = element("h2", "");
  name.append(link);
  const label = element("div", "notebook-label");
  label.append(name, element("p", "", subject.description));
  const tools = element("div", "notebook-tools");
  tools.append(
    iconButton("pencil", "Edytuj", () => edit(subject)),
    iconButton("trash", "Usuń", () => remove(subject), "danger")
  );
  const cover = element("div", "notebook-cover");
  cover.append(label, tools);

  const card = element("article", "notebook");
  card.style.setProperty("--color", subject.color);
  card.append(
    cover,
    element("div", "fw-semibold", `Do zrobienia: ${open}`),
    element("div", "text-muted", `Nauka: ${formatMinutes(minutes)}`)
  );
  return card;
}

async function loadSubjects() {
  const [subjects, tasks, sessions] = await Promise.all([
    api("/api/subjects/"), api("/api/tasks/"), api("/api/study-sessions/"),
  ]);
  const failed = [subjects, tasks, sessions].find((result) => !result.ok);
  if (failed) return showError(failed);

  usedColors = subjects.data.map((subject) => subject.color);
  list.replaceChildren(...subjects.data.map((subject) => notebook(subject, tasks.data, sessions.data)));
  if (!subjects.data.length) {
    list.append(emptyState("journals", "Nie masz jeszcze przedmiotów. Dodaj pierwszy przyciskiem „Nowy przedmiot”."));
  }
}

function add() {
  form.elements.color.value = COLORS.find((color) => !usedColors.includes(color)) ?? COLORS[0];
  editor.add();
}

function edit(subject) {
  for (const field of ["name", "description", "color"]) {
    form.elements[field].value = subject[field];
  }
  editor.edit(subject.id, subject.name);
}

async function remove(subject) {
  const question = `Usunąć „${subject.name}” razem ze wszystkimi zadaniami i celami tego przedmiotu? ` +
    "Zapisany czas nauki zostanie w historii, ale bez przedmiotu.";
  if (!confirm(question)) return;
  const result = await api(`/api/subjects/${subject.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  showMessage("Usunięto przedmiot.");
  loadSubjects();
}

async function save() {
  const { id } = editor;
  const data = Object.fromEntries(new FormData(form));
  const result = id
    ? await api(`/api/subjects/${id}/`, "PATCH", data)
    : await api("/api/subjects/", "POST", data);
  if (!result.ok) return showError(result);
  editor.close();
  showMessage(id ? "Zapisano zmiany." : "Dodano przedmiot.");
  loadSubjects();
}

document.getElementById("add").addEventListener("click", add);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(editor.submit, save);
});

loadSubjects();
