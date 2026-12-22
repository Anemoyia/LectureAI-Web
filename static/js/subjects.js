const form = document.getElementById("subject-form");
const list = document.getElementById("subject-list");
const message = document.getElementById("message");
 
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
 
async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) {
    window.location.href = "/login/";
    return;
  }
  list.replaceChildren();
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
  for (const field of ["id", "name", "description", "color"]) {
    form.elements[field].value = subject[field];
  }
}
 
async function remove(subject) {
  if (!confirm(`Usunąć "${subject.name}" razem z zadaniami?`)) return;
  const result = await api(`/api/subjects/${subject.id}/`, "DELETE");
  if (!result.ok) showMessage("Nie udało się usunąć.", "danger");
  loadSubjects();
}
 
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { id, ...data } = Object.fromEntries(new FormData(form));
  const result = id
    ? await api(`/api/subjects/${id}/`, "PATCH", data)
    : await api("/api/subjects/", "POST", data);
  if (result.ok) {
    showMessage("Zapisano.", "success");
    form.reset();
    form.elements.id.value = "";
    loadSubjects();
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 
loadSubjects();
 