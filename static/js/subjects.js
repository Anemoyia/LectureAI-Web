const form = document.getElementById("subject-form");
const list = document.getElementById("subject-list");
const editor = createEditor(form, document.getElementById("form-title"));

async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) return showError(result);

  list.replaceChildren();
  if (!result.data.length) emptyRow(list, "Nie masz jeszcze przedmiotów. Dodaj pierwszy w formularzu powyżej.");
  for (const subject of result.data) {
    const row = list.insertRow();
    const name = row.insertCell();
    name.textContent = subject.name;
    name.style.borderLeft = "6px solid " + subject.color;
    row.insertCell().textContent = subject.description;
    const actions = row.insertCell();
    actions.className = "text-end";
    actions.append(
      button("Edytuj", "btn-outline-primary", () => edit(subject)),
      button("Usuń", "btn-outline-danger", () => remove(subject))
    );
  }
}

function edit(subject) {
  for (const field of ["name", "description", "color"]) {
    form.elements[field].value = subject[field];
  }
  editor.start(subject.id, subject.name);
}

async function remove(subject) {
  const question = `Usunąć „${subject.name}” razem ze wszystkimi zadaniami i celami tego przedmiotu? ` +
    "Zapisany czas nauki zostanie w historii, ale bez przedmiotu.";
  if (!confirm(question)) return;
  const result = await api(`/api/subjects/${subject.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  if (editor.id === subject.id) editor.stop();
  loadSubjects();
}

async function save() {
  const data = Object.fromEntries(new FormData(form));
  const result = editor.id
    ? await api(`/api/subjects/${editor.id}/`, "PATCH", data)
    : await api("/api/subjects/", "POST", data);
  if (!result.ok) return showError(result);
  showMessage(editor.id ? "Zapisano zmiany." : "Dodano przedmiot.");
  editor.stop();
  loadSubjects();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(editor.submit, save);
});

loadSubjects();
