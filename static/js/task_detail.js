const page = document.getElementById("detail");
const back = document.getElementById("back");

const month = new URLSearchParams(location.search).get("month");
if (month) {
  back.href = "/calendar/?month=" + encodeURIComponent(month);
  back.querySelector("span").textContent = "Wróć do kalendarza";
}

function showFields(task, subject) {
  const values = {
    "Przedmiot": subjectTag(subject),
    "Termin": formatDateTime(task.due_date) + (task.is_overdue ? " (po terminie)" : ""),
    "Priorytet": PRIORITY[task.priority],
    "Status": STATUS[task.status],
    "Szacowany czas": task.estimated_minutes ? formatMinutes(task.estimated_minutes) : "–",
    "Utworzone": formatDateTime(task.created_at),
    "Wykonane": formatDateTime(task.completed_at),
  };
  document.getElementById("fields").replaceChildren(
    ...Object.entries(values).flatMap(([label, value]) => {
      const field = element("dd", "");
      field.append(value);
      return [element("dt", "", label), field];
    })
  );
}

function showSessions(sessions) {
  const total = sessions.reduce((sum, session) => sum + session.duration_minutes, 0);
  document.getElementById("study-total").textContent = formatMinutes(total);
  const list = document.getElementById("sessions");
  list.replaceChildren(
    ...sessions.map((session) => {
      const item = element("li", "", `${formatDateTime(session.started_at)}, ${formatMinutes(session.duration_minutes)}`);
      if (session.notes) item.append(element("div", "text-muted", session.notes));
      return item;
    })
  );
  if (!sessions.length) list.append(emptyState("stopwatch", "Nie ma jeszcze zapisanych sesji nauki dla tego zadania."));
}

function showActions(task) {
  const edit = element("a", "btn btn-soft", "Edytuj");
  edit.href = `/tasks/?edit=${task.id}`;
  const actions = document.getElementById("actions");
  actions.replaceChildren(edit, button("Usuń", "btn-outline-danger", () => remove(task)));
  if (task.status !== "done") actions.prepend(button("Zrobione", "btn-primary", () => markDone(task)));
}

async function markDone(task) {
  const result = await api(`/api/tasks/${task.id}/`, "PATCH", { status: "done" });
  if (!result.ok) return showError(result);
  showMessage("Zadanie wykonane.");
  loadTask();
}

async function remove(task) {
  if (!confirm(`Usunąć „${task.title}”? Zapisany czas nauki zostanie w historii.`)) return;
  const result = await api(`/api/tasks/${task.id}/`, "DELETE");
  if (!result.ok) return showError(result);
  window.location.href = back.href;
}

async function loadTask() {
  const result = await api(`/api/tasks/${page.dataset.id}/`);
  if (!result.ok) return showError(result);
  const task = result.data;
  const [subject, sessions] = await Promise.all([
    api(`/api/subjects/${task.subject}/`),
    api(`/api/study-sessions/?task=${task.id}`),
  ]);

  document.getElementById("title").textContent = task.title;
  document.getElementById("description").textContent = task.description;
  showActions(task);
  showFields(task, subject.ok ? subject.data : null);
  showSessions(sessions.ok ? sessions.data : []);
  page.classList.remove("d-none");
}

loadTask();
