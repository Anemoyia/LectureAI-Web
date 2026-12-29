const days = document.getElementById("days");
let subjects = new Map();

function isoDay(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function startMonth() {
  const wanted = new URLSearchParams(location.search).get("month") ?? "";
  if (/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(wanted)) return new Date(wanted + "-01T00:00");
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

let shown = startMonth();

function taskLink(task, month) {
  const link = element("a", "event", task.title);
  link.classList.toggle("done", task.status === "done");
  link.classList.toggle("overdue", task.is_overdue);
  link.href = `/tasks/${task.id}/?month=${month}`;
  link.title = task.title;
  link.style.setProperty("--color", subjects.get(task.subject)?.color ?? "");
  return link;
}

async function draw() {
  const first = shown;
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const month = isoDay(first).slice(0, 7);
  document.getElementById("month").textContent =
    first.toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
  history.replaceState(null, "", "?month=" + month);

  const result = await api(`/api/calendar/?start=${isoDay(first)}&end=${isoDay(last)}`);
  if (first !== shown) return;
  if (!result.ok) return showError(result);

  document.getElementById("no-tasks").classList.toggle("d-none", result.data.length > 0);
  days.replaceChildren();
  let row = days.insertRow();
  for (let i = 0; i < (first.getDay() + 6) % 7; i++) row.insertCell();

  for (let day = 1; day <= last.getDate(); day++) {
    if (row.cells.length === 7) row = days.insertRow();
    const date = new Date(first.getFullYear(), first.getMonth(), day);
    const tasks = result.data.filter((task) => isoDay(new Date(task.due_date)) === isoDay(date));
    const cell = row.insertCell();
    cell.className = tasks.length ? "day busy" : "day";
    cell.classList.toggle("today", isoDay(date) === today());
    cell.append(
      element("span", "day-number", day),
      element("span", "day-name", date.toLocaleDateString("pl-PL", { weekday: "long" }))
    );
    cell.append(...tasks.map((task) => taskLink(task, month)));
  }
  while (row.cells.length < 7) row.insertCell();
}

function move(months) {
  shown = new Date(shown.getFullYear(), shown.getMonth() + months, 1);
  draw();
}

document.getElementById("prev").addEventListener("click", () => move(-1));
document.getElementById("next").addEventListener("click", () => move(1));

getSubjects().then((data) => {
  if (!data) return;
  subjects = new Map(data.map((subject) => [subject.id, subject]));
  draw();
});
