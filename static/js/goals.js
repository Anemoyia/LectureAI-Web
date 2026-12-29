const form = document.getElementById("goal-form");
const list = document.getElementById("goal-list");
const target = form.elements.target_value;
const editor = createEditor(form, document.getElementById("form-title"), resetDefaults);

let subjectNames = {};

const countsTime = (goal) => goal.goal_type === "study_minutes";
const hours = (minutes) => (minutes / 60).toLocaleString("pl-PL", { maximumFractionDigits: 2 });

function readForm() {
  const data = Object.fromEntries(new FormData(form));
  if (countsTime(data)) data.target_value = Math.round(data.target_value * 60);
  data.subject = data.subject || null;
  return data;
}

function autoTitle(goal) {
  const subject = goal.subject ? subjectNames[goal.subject] : "wszystkie przedmioty";
  const amount = countsTime(goal)
    ? `Godziny nauki: ${hours(goal.target_value)}`
    : `Zadania do wykonania: ${goal.target_value}`;
  const period = goal.period === "weekly" ? "tydzień" : "miesiąc";
  return `${amount} (${period}, ${subject})`;
}

function updateForm() {
  const goal = readForm();
  document.getElementById("target-label").textContent = countsTime(goal) ? "Ile godzin" : "Ile zadań";
  target.min = countsTime(goal) ? 0 : 1;
  target.step = countsTime(goal) ? "any" : 1;
  document.getElementById("preview").textContent = "Twój cel: " + autoTitle(goal);
}

function resetDefaults() {
  form.elements.start_date.value = today();
  updateForm();
}

function edit(goal) {
  for (const field of ["goal_type", "period", "start_date", "title"]) {
    form.elements[field].value = goal[field];
  }
  form.elements.subject.value = goal.subject ?? "";
  target.value = countsTime(goal) ? Number((goal.target_value / 60).toFixed(2)) : goal.target_value;
  updateForm();
  editor.start(goal.id, goal.title);
}

async function save() {
  const data = readForm();
  data.title = data.title.trim() || autoTitle(data);
  const result = editor.id
    ? await api(`/api/goals/${editor.id}/`, "PATCH", data)
    : await api("/api/goals/", "POST", data);
  if (!result.ok) return showError(result);
  showMessage(editor.id ? "Zapisano zmiany." : "Dodano cel.");
  editor.stop();
  loadGoals();
}

async function remove(goal) {
  if (!confirm(`Usunąć cel „${goal.title}”?`)) return;
  const result = await api(`/api/goals/${goal.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  if (editor.id === goal.id) editor.stop();
  loadGoals();
}

function describe(goal, progress) {
  const text = countsTime(goal)
    ? `Czas nauki: ${hours(progress.done)} z ${hours(progress.target)} godz.`
    : `Wykonane zadania: ${progress.done} z ${progress.target}`;
  return `${text} (${progress.percent}%)`;
}

function state(goal, progress) {
  if (progress.done >= progress.target) return ["Osiągnięty", "bg-success", "Brawo, cel wykonany."];
  if (today() < goal.start_date) return ["Zaplanowany", "bg-secondary", `Zacznie się ${formatDay(goal.start_date)}.`];
  if (today() > progress.last_day) return ["Nieosiągnięty", "bg-danger", "Czas minął."];
  const missing = countsTime(goal)
    ? `Do zrobienia zostało ${hours(progress.target - progress.done)} godz.`
    : `Liczba zadań do zrobienia: ${progress.target - progress.done}.`;
  const left = Math.round((new Date(progress.last_day) - new Date(today())) / 86400000) + 1;
  return ["W trakcie", "bg-primary", `${missing} Dni do końca (z dzisiejszym): ${left}.`];
}

function goalCard(goal, progress) {
  const card = element("div", "card mb-3");
  const body = element("div", "card-body");
  const heading = element("h2", "h5 card-title", goal.title + " ");
  const actions = [
    button("Edytuj", "btn-outline-primary", () => edit(goal)),
    button("Usuń", "btn-outline-danger", () => remove(goal)),
  ];
  body.append(heading);

  if (progress) {
    const [label, color, hint] = state(goal, progress);
    const subject = subjectNames[goal.subject] ?? "Wszystkie przedmioty";
    heading.append(element("span", "badge " + color, label));

    const bar = element("div", "progress mb-2");
    const fill = element("div", "progress-bar " + color);
    fill.style.width = progress.percent + "%";
    bar.append(fill);

    body.append(
      element("p", "text-muted mb-2", `${subject}, od ${formatDay(goal.start_date)} do ${formatDay(progress.last_day)}`),
      element("p", "mb-1", describe(goal, progress)),
      bar,
      element("p", "mb-2", hint)
    );
    if (label === "W trakcie") {
      const link = element("a", "btn btn-sm btn-outline-success mb-1", countsTime(goal) ? "Włącz stoper" : "Przejdź do zadań");
      link.href = countsTime(goal) ? "/sessions/" : "/tasks/";
      actions.push(link);
    }
  } else {
    body.append(element("p", "text-danger", "Nie udało się policzyć postępu. Odśwież stronę."));
  }

  body.append(...actions);
  card.append(body);
  return card;
}

async function loadGoals() {
  const result = await api("/api/goals/");
  if (!result.ok) return showError(result);
  const goals = result.data.sort((a, b) => b.start_date.localeCompare(a.start_date));
  const progress = await Promise.all(goals.map((goal) => api(`/api/goals/${goal.id}/progress/`)));
  list.replaceChildren(...goals.map((goal, i) => goalCard(goal, progress[i].ok ? progress[i].data : null)));
  if (!goals.length) list.textContent = "Nie masz jeszcze celów. Dodaj pierwszy w formularzu powyżej.";
}

async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) {
    showError(result);
    return false;
  }
  form.elements.subject.replaceChildren(new Option("Wszystkie przedmioty", ""));
  for (const subject of result.data) {
    subjectNames[subject.id] = subject.name;
    form.elements.subject.add(new Option(subject.name, subject.id));
  }
  resetDefaults();
  return true;
}

form.addEventListener("input", updateForm);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(editor.submit, save);
});

loadSubjects().then((ready) => ready && loadGoals());