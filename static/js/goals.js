const form = document.getElementById("goal-form");
const list = document.getElementById("goal-list");
const message = document.getElementById("message");
 
let subjectNames = {};
 
function showMessage(text, type) {
  message.textContent = text;
  message.className = "alert alert-" + type;
}
 
function element(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function describe(goal, progress) {
  if (goal.goal_type === "tasks_done") {
    return `${progress.done} z ${progress.target} zadań`;
  }
  const hours = (minutes) => (minutes / 60).toFixed(1).replace(".0", "").replace(".", ",");
  return `${hours(progress.done)} z ${hours(progress.target)} godz.`;
}
 
async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) {
    window.location.href = "/login/";
    return false;
  }
  form.elements.subject.replaceChildren(new Option("Wszystkie przedmioty", ""));
  for (const subject of result.data) {
    subjectNames[subject.id] = subject.name;
    form.elements.subject.add(new Option(subject.name, subject.id));
  }
  return true;
}
 
async function loadGoals() {
  const result = await api("/api/goals/");
  if (!result.ok) {
    showMessage(errorText(result.data), "danger");
    return;
  }
  const cards = [];
  for (const goal of result.data) {
    const progress = (await api(`/api/goals/${goal.id}/progress/`)).data;
    const card = element("div", "card mb-3");
    const body = element("div", "card-body");
    const from = new Date(goal.start_date).toLocaleDateString("pl-PL");
    const to = new Date(progress.last_day).toLocaleDateString("pl-PL");
    const subject = subjectNames[goal.subject] ?? "Wszystkie przedmioty";
 
    const bar = element("div", "progress mb-2");
    const fill = element("div", "progress-bar", progress.percent + "%");
    fill.style.width = progress.percent + "%";
    if (progress.percent === 100) fill.classList.add("bg-success");
    bar.append(fill);
 
    const remove = element("button", "btn btn-sm btn-outline-danger", "Usuń");
    remove.addEventListener("click", async () => {
      if (!confirm(`Usunąć cel "${goal.title}"?`)) return;
      await api(`/api/goals/${goal.id}/`, "DELETE");
      loadGoals();
    });
 
    body.append(
      element("h5", "card-title", goal.title),
      element("p", "text-muted mb-2", `${subject}, od ${from} do ${to}`),
      element("p", "mb-1", describe(goal, progress)),
      bar,
      remove
    );
    card.append(body);
    cards.push(card);
  }
  list.replaceChildren(...cards);
  if (!cards.length) list.textContent = "Nie masz jeszcze żadnych celów.";
}
 
form.elements.goal_type.addEventListener("change", () => {
  document.getElementById("target-label").textContent =
    form.elements.goal_type.value === "study_minutes" ? "Ile godzin" : "Ile zadań";
});
 
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.subject = data.subject || null;
  if (data.goal_type === "study_minutes") data.target_value = data.target_value * 60;
  const result = await api("/api/goals/", "POST", data);
  if (result.ok) {
    showMessage("Dodano cel.", "success");
    form.reset();
    form.elements.goal_type.dispatchEvent(new Event("change"));
    loadGoals();
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 
loadSubjects().then((loggedIn) => loggedIn && loadGoals());
 