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

const hours = (minutes) => (minutes / 60).toFixed(1).replace(".0", "").replace(".", ",");

function today() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

const day = (value) => value.split("-").reverse().join(".");

function describe(goal, progress) {
  if (goal.goal_type === "tasks_done") {
    return `Wykonane zadania: ${progress.done} z ${progress.target}`;
  }
  return `Czas nauki: ${hours(progress.done)} z ${hours(progress.target)} godz.`;
}

function state(goal, progress) {
  const missing = goal.goal_type === "tasks_done"
    ? `Liczba zadań do zrobienia: ${progress.target - progress.done}.`
    : `Do zrobienia zostało ${hours(progress.target - progress.done)} godz.`;
  if (progress.done >= progress.target) return ["Osiągnięty", "bg-success", "Brawo, cel wykonany."];
  if (today() < goal.start_date) return ["Zaplanowany", "bg-secondary", `Zacznie się ${day(goal.start_date)}.`];
  if (today() > progress.last_day) return ["Nieosiągnięty", "bg-danger", "Czas minął."];
  const left = Math.round((new Date(progress.last_day) - new Date(today())) / 86400000) + 1;
  return ["W trakcie", "bg-primary", `${missing} Dni do końca (z dzisiejszym): ${left}.`];
}

function autoTitle(data) {
  const subject = data.subject ? subjectNames[data.subject] : "wszystkie przedmioty";
  const amount = data.goal_type === "tasks_done"
    ? `Zadania do wykonania: ${data.target_value}`
    : `Godziny nauki: ${data.target_value}`;
  const period = data.period === "weekly" ? "tydzień" : "miesiąc";
  return `${amount} (${period}, ${subject})`;
}

function updateForm() {
  const data = Object.fromEntries(new FormData(form));
  document.getElementById("target-label").textContent =
    data.goal_type === "study_minutes" ? "Ile godzin" : "Ile zadań";
  document.getElementById("preview").textContent = "Twój cel: " + autoTitle(data);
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
  form.elements.start_date.value = today();
  updateForm();
  return true;
}
 
async function loadGoals() {
  const result = await api("/api/goals/");
  if (!result.ok) {
    showMessage(errorText(result.data), "danger");
    return;
  }
  const goals = [];
  for (const goal of result.data) {
    const progress = (await api(`/api/goals/${goal.id}/progress/`)).data;
    goals.push({ goal, progress });
  }
  // Najnowsze na górze.
  goals.sort((a, b) => b.goal.start_date.localeCompare(a.goal.start_date));

  const cards = goals.map(({ goal, progress }) => {
    const card = element("div", "card mb-3");
    const body = element("div", "card-body");
    const subject = subjectNames[goal.subject] ?? "Wszystkie przedmioty";
    const [label, color, hint] = state(goal, progress);

    const heading = element("h5", "card-title", goal.title + " ");
    heading.append(element("span", "badge " + color, label));

    const bar = element("div", "progress mb-2");
    const fill = element("div", "progress-bar " + color, progress.percent + "%");
    fill.style.width = progress.percent + "%";
    bar.append(fill);

    const remove = element("button", "btn btn-sm btn-outline-danger me-2", "Usuń");
    remove.addEventListener("click", async () => {
      if (!confirm(`Usunąć cel "${goal.title}"?`)) return;
      await api(`/api/goals/${goal.id}/`, "DELETE");
      loadGoals();
    });

    const link = element("a", "btn btn-sm btn-outline-primary",
      goal.goal_type === "tasks_done" ? "Przejdź do zadań" : "Włącz stoper");
    link.href = goal.goal_type === "tasks_done" ? "/tasks/" : "/sessions/";

    body.append(
      heading,
      element("p", "text-muted mb-2", `${subject}, od ${day(goal.start_date)} do ${day(progress.last_day)}`),
      element("p", "mb-1", describe(goal, progress)),
      bar,
      element("p", "mb-2", hint),
      remove
    );
    if (label === "W trakcie") body.append(link);
    card.append(body);
    return card;
  });
  list.replaceChildren(...cards);
  if (!cards.length) list.textContent = "Nie masz jeszcze celów. Dodaj pierwszy w formularzu powyżej.";
}

form.addEventListener("input", updateForm);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.title = data.title.trim() || autoTitle(data);
  data.subject = data.subject || null;
  if (data.goal_type === "study_minutes") data.target_value = data.target_value * 60;
  const result = await api("/api/goals/", "POST", data);
  if (result.ok) {
    showMessage("Dodano cel.", "success");
    form.reset();
    form.elements.start_date.value = today();
    updateForm();
    loadGoals();
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 
loadSubjects().then((loggedIn) => loggedIn && loadGoals());