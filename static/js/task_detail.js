const card = document.getElementById("detail");
const back = document.getElementById("back");

const month = new URLSearchParams(location.search).get("month");
if (month) {
  back.href = "/calendar/?month=" + encodeURIComponent(month);
  back.textContent = "← Wróć do kalendarza";
}

function showFields(task, subjectName) {
  const values = {
    "Przedmiot": subjectName,
    "Opis": task.description || "–",
    "Termin": formatDateTime(task.due_date) + (task.is_overdue ? " (po terminie)" : ""),
    "Priorytet": PRIORITY[task.priority],
    "Status": STATUS[task.status],
    "Szacowany czas": task.estimated_minutes ? formatMinutes(task.estimated_minutes) : "–",
    "Utworzone": formatDateTime(task.created_at),
    "Wykonane": formatDateTime(task.completed_at),
  };
  document.getElementById("fields").replaceChildren(
    ...Object.entries(values).flatMap(([label, value]) => [
      element("dt", "col-sm-3", label),
      element("dd", "col-sm-9", value),
    ])
  );
}

function showSessions(sessions) {
  const total = sessions.reduce((sum, session) => sum + session.duration_minutes, 0);
  document.getElementById("study-total").textContent = sessions.length
    ? `Razem: ${formatMinutes(total)}`
    : "Nie ma jeszcze zapisanych sesji nauki dla tego zadania.";
  document.getElementById("sessions").replaceChildren(
    ...sessions.map((session) => {
      const notes = session.notes ? `, ${session.notes}` : "";
      return element("li", "", `${formatDateTime(session.started_at)}: ${formatMinutes(session.duration_minutes)}${notes}`);
    })
  );
}

function showActions(task) {
  const actions = document.getElementById("actions");
  actions.replaceChildren();
  if (task.status !== "done") {
    actions.append(button("Zrobione", "btn-success", () => markDone(task)));
  }
  const edit = element("a", "btn btn-sm btn-outline-primary me-1 mb-1", "Edytuj");
  edit.href = `/tasks/?edit=${task.id}`;
  actions.append(edit, button("Usuń", "btn-outline-danger", () => remove(task)));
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
  const result = await api(`/api/tasks/${card.dataset.id}/`);
  if (!result.ok) return showError(result);
  const task = result.data;
  const [subject, sessions] = await Promise.all([
    api(`/api/subjects/${task.subject}/`),
    api(`/api/study-sessions/?task=${task.id}`),
  ]);

  document.getElementById("title").textContent = task.title;
  showActions(task);
  showFields(task, subject.ok ? subject.data.name : "–");
  showSessions(sessions.ok ? sessions.data : []);
  card.classList.remove("d-none");
}

loadTask();
