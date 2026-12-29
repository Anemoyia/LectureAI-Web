const dialog = document.getElementById("goal-dialog");
const form = dialog.querySelector("form");
const list = document.getElementById("goal-list");
const target = form.elements.target_value;
const editor = createEditor(dialog, resetDefaults);

let subjects = new Map();

const countsTime = (goal) => goal.goal_type === "study_minutes";
const hours = (minutes) => (minutes / 60).toLocaleString("pl-PL", { maximumFractionDigits: 2 });

function readForm() {
  const data = Object.fromEntries(new FormData(form));
  if (countsTime(data)) data.target_value = Math.round(data.target_value * 60);
  data.subject = data.subject || null;
  return data;
}

function autoTitle(goal) {
  const subject = subjects.get(Number(goal.subject))?.name ?? "wszystkie przedmioty";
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
  editor.edit(goal.id, goal.title);
}

async function save() {
  const { id } = editor;
  const data = readForm();
  data.title = data.title.trim() || autoTitle(data);
  const result = id
    ? await api(`/api/goals/${id}/`, "PATCH", data)
    : await api("/api/goals/", "POST", data);
  if (!result.ok) return showError(result);
  editor.close();
  showMessage(id ? "Zapisano zmiany." : "Dodano cel.");
  loadGoals();
}

async function remove(goal) {
  if (!confirm(`Usunąć cel „${goal.title}”?`)) return;
  const result = await api(`/api/goals/${goal.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  showMessage("Usunięto cel.");
  loadGoals();
}

function describe(goal, progress) {
  return countsTime(goal)
    ? `${hours(progress.done)} z ${hours(progress.target)} godz. nauki`
    : `${progress.done} z ${progress.target} zadań`;
}

function state(goal, progress) {
  if (progress.done >= progress.target) return ["Osiągnięty", "reached", "Brawo, cel wykonany."];
  if (today() < goal.start_date) return ["Zaplanowany", "planned", `Zacznie się ${formatDay(goal.start_date)}.`];
  if (today() > progress.last_day) return ["Nieosiągnięty", "missed", "Czas minął."];
  const missing = countsTime(goal)
    ? `Do zrobienia zostało ${hours(progress.target - progress.done)} godz.`
    : `Liczba zadań do zrobienia: ${progress.target - progress.done}.`;
  return ["W trakcie", "active", `${missing} Dni do końca (z dzisiejszym): ${daysFromToday(progress.last_day) + 1}.`];
}

function goalCard(goal, progress) {
  const card = element("article", "card goal");
  const text = element("div", "goal-text");
  const footer = element("div", "goal-footer");
  text.append(element("h2", "", goal.title));

  if (progress) {
    const [label, style, hint] = state(goal, progress);
    const subject = element("div", "text-muted");
    subject.append(goal.subject ? subjectTag(subjects.get(goal.subject)) : "Wszystkie przedmioty");
    text.append(
      element("span", "goal-state " + style, label),
      element("p", "fw-semibold", describe(goal, progress)),
      element("p", "", hint),
      subject,
      element("div", "text-muted", `od ${formatDay(goal.start_date)} do ${formatDay(progress.last_day)}`)
    );
    card.append(ring(progress.percent));
    if (style === "active") {
      const link = element("a", "btn btn-soft", countsTime(goal) ? "Włącz stoper" : "Przejdź do zadań");
      link.href = countsTime(goal) ? "/sessions/" : "/tasks/";
      footer.append(link);
    }
  } else {
    text.append(element("p", "text-danger", "Nie udało się policzyć postępu. Odśwież stronę."));
  }

  const buttons = element("div", "ms-auto");
  buttons.append(
    iconButton("pencil", "Edytuj", () => edit(goal)),
    iconButton("trash", "Usuń", () => remove(goal), "danger")
  );
  footer.append(buttons);
  card.append(text, footer);
  return card;
}

async function loadGoals() {
  const result = await api("/api/goals/");
  if (!result.ok) return showError(result);
  const goals = result.data.sort((a, b) => b.start_date.localeCompare(a.start_date));
  const progress = await Promise.all(goals.map((goal) => api(`/api/goals/${goal.id}/progress/`)));
  list.replaceChildren(...goals.map((goal, i) => goalCard(goal, progress[i].ok ? progress[i].data : null)));
  if (!goals.length) list.append(emptyState("bullseye", "Nie masz jeszcze celów. Dodaj pierwszy przyciskiem „Nowy cel”."));
}

async function loadSubjects() {
  const data = await getSubjects();
  if (!data) return false;
  subjects = new Map(data.map((subject) => [subject.id, subject]));
  fillSubjects(form.elements.subject, data, "Wszystkie przedmioty");
  resetDefaults();
  return true;
}

document.getElementById("add").addEventListener("click", editor.add);
form.addEventListener("input", updateForm);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(editor.submit, save);
});

loadSubjects().then((ready) => ready && loadGoals());
