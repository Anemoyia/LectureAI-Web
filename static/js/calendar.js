const days = document.getElementById("days");
const message = document.getElementById("message");

const wanted = new URLSearchParams(location.search).get("month");
let shown = wanted ? new Date(wanted + "-01T00:00") : new Date();
shown.setDate(1);

function isoDay(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

async function draw() {
  const year = shown.getFullYear();
  const month = shown.getMonth();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  document.getElementById("month").textContent =
    first.toLocaleDateString("pl-PL", { month: "long", year: "numeric" });

  const result = await api(`/api/calendar/?start=${isoDay(first)}&end=${isoDay(last)}`);
  if (!result.ok) {
    if (result.status === 403) window.location.href = "/login/";
    message.textContent = errorText(result.data);
    message.className = "alert alert-danger";
    return;
  }

  days.replaceChildren();
  let row = days.insertRow();
  for (let i = 0; i < (first.getDay() + 6) % 7; i++) row.insertCell();

  for (let day = 1; day <= last.getDate(); day++) {
    if (row.cells.length === 7) row = days.insertRow();
    const cell = row.insertCell();
    cell.style.height = "90px";
    const date = isoDay(new Date(year, month, day));
    const number = document.createElement("div");
    number.textContent = day;
    if (date === isoDay(new Date())) number.className = "badge bg-primary";
    cell.append(number);

    for (const task of result.data.filter((t) => isoDay(new Date(t.due_date)) === date)) {
      const link = document.createElement("a");
      const color = task.status === "done" ? "success" : task.is_overdue ? "danger" : "primary";
      link.className = `badge bg-${color} d-block text-start text-truncate mt-1 text-decoration-none`;
      link.href = `/tasks/${task.id}/?month=${date.slice(0, 7)}`;
      link.textContent = task.title;
      link.title = task.title;
      cell.append(link);
    }
  }
  while (row.cells.length < 7) row.insertCell();
}

document.getElementById("prev").addEventListener("click", () => {
  shown.setMonth(shown.getMonth() - 1);
  draw();
});
document.getElementById("next").addEventListener("click", () => {
  shown.setMonth(shown.getMonth() + 1);
  draw();
});

draw();