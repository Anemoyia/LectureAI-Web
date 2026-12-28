const card = document.getElementById("detail");
const message = document.getElementById("message");

const month = new URLSearchParams(location.search).get("month");
if (month) {
  const back = document.getElementById("back");
  back.href = "/calendar/?month=" + month;
  back.textContent = "← Wróć do kalendarza";
}
 
const PRIORITY = { low: "Niski", medium: "Średni", high: "Wysoki" };
const STATUS = { todo: "Do zrobienia", in_progress: "W trakcie", done: "Wykonane" };
 
const date = (value) => (value ? new Date(value).toLocaleString("pl-PL") : "–");
 
function addField(label, value) {
  const dt = document.createElement("dt");
  dt.className = "col-sm-3";
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.className = "col-sm-9";
  dd.textContent = value;
  document.getElementById("fields").append(dt, dd);
}
 
async function loadTask() {
  const result = await api(`/api/tasks/${card.dataset.id}/`);
  if (!result.ok) {
    if (result.status === 403) {
      window.location.href = "/login/";
      return;
    }
    message.textContent = errorText(result.data);
    message.className = "alert alert-danger mt-3";
    return;
  }
  const task = result.data;
  const subject = await api(`/api/subjects/${task.subject}/`);
 
  document.getElementById("title").textContent = task.title;
  addField("Przedmiot", subject.ok ? subject.data.name : "–");
  addField("Opis", task.description || "–");
  addField("Termin", date(task.due_date) + (task.is_overdue ? " (po terminie)" : ""));
  addField("Priorytet", PRIORITY[task.priority]);
  addField("Status", STATUS[task.status]);
  addField("Utworzone", date(task.created_at));
  addField("Wykonane", date(task.completed_at));
  card.classList.remove("d-none");
}
 
loadTask();