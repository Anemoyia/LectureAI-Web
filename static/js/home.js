const NEXT_TASKS = 5;

document.getElementById("date").textContent = new Date().toLocaleDateString("pl-PL", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
});

function showWeek(days, minutes) {
  const total = minutes.reduce((sum, value) => sum + value, 0);
  const highest = Math.max(...minutes, 1);
  document.getElementById("week-total").textContent = formatMinutes(total);
  document.getElementById("week").replaceChildren(
    ...days.map((day, i) => {
      const bar = element("div", "week-bar");
      const fill = element("div", "week-fill");
      fill.style.height = (minutes[i] / highest) * 85 + "%";
      const name = new Date(day + "T00:00").toLocaleDateString("pl-PL", { weekday: "short" });
      const area = element("div", "week-area");
      area.append(element("span", "", minutes[i] || ""), fill);
      bar.append(area, element("span", "week-day", name));
      bar.classList.toggle("today", day === today());
      return bar;
    })
  );
}

function showTasks(tasks, subjects) {
  const list = document.getElementById("next-tasks");
  const open = tasks.filter((task) => task.status !== "done").slice(0, NEXT_TASKS);
  list.replaceChildren(...open.map((task) => taskItem(task, subjects.get(task.subject), markDone)));
  if (!open.length) list.append(emptyState("check2-circle", "Nie masz nic do zrobienia."));
}

async function markDone(task) {
  const result = await api(`/api/tasks/${task.id}/`, "PATCH", { status: "done" });
  if (!result.ok) return showError(result);
  showMessage("Zadanie wykonane.");
  load();
}

async function showGoals(goals) {
  const box = document.getElementById("goals");
  const progress = await Promise.all(goals.map((goal) => api(`/api/goals/${goal.id}/progress/`)));
  const active = goals
    .map((goal, i) => ({ ...goal, ...progress[i].data }))
    .filter((goal) => goal.start_date <= today() && goal.last_day >= today());
  box.replaceChildren(
    ...active.map((goal) => {
      const item = element("div", "goal-ring");
      const text = element("div", "");
      text.append(element("strong", "", goal.title), element("div", "text-muted", `do ${formatDay(goal.last_day)}`));
      item.append(ring(goal.percent), text);
      return item;
    })
  );
  if (!active.length) box.append(emptyState("bullseye", "Nie masz teraz żadnego celu."));
}

async function load() {
  const [subjects, tasks, goals, dashboard] = await Promise.all([
    api("/api/subjects/"), api("/api/tasks/"), api("/api/goals/"), api("/api/dashboard/"),
  ]);
  const failed = [subjects, tasks, goals, dashboard].find((result) => !result.ok);
  if (failed) return showError(failed);

  const isNew = !tasks.data.length && !dashboard.data.minutes.some(Boolean);
  if (subjects.data.length) {
    const nextStep = document.getElementById("next-step");
    nextStep.textContent = "Dodaj pierwsze zadanie";
    nextStep.href = "/tasks/";
  }
  document.getElementById("first-steps").classList.toggle("d-none", !isNew);
  document.getElementById("overview").classList.toggle("d-none", isNew);
  showWeek(dashboard.data.days.slice(-7), dashboard.data.minutes.slice(-7));
  showTasks(tasks.data, new Map(subjects.data.map((subject) => [subject.id, subject])));
  showGoals(goals.data);
}

load();
