const days = document.getElementById("days");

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
  const color = task.status === "done" ? "success" : task.is_overdue ? "danger" : "primary";
  const link = element("a", `badge bg-${color} d-block text-start text-truncate mt-1 text-decoration-none`, task.title);
  link.href = `/tasks/${task.id}/?month=${month}`;
  link.title = task.title;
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

  days.replaceChildren();
  let row = days.insertRow();
  for (let i = 0; i < (first.getDay() + 6) % 7; i++) row.insertCell();

  for (let day = 1; day <= last.getDate(); day++) {
    if (row.cells.length === 7) row = days.insertRow();
    const date = isoDay(new Date(first.getFullYear(), first.getMonth(), day));
    const cell = row.insertCell();
    cell.style.height = "90px";
    cell.append(element("div", date === today() ? "badge bg-dark" : "", day));
    for (const task of result.data.filter((t) => isoDay(new Date(t.due_date)) === date)) {
      cell.append(taskLink(task, month));
    }
  }
  while (row.cells.length < 7) row.insertCell();
}

function move(months) {
  shown = new Date(shown.getFullYear(), shown.getMonth() + months, 1);
  draw();
}

document.getElementById("prev").addEventListener("click", () => move(-1));
document.getElementById("next").addEventListener("click", () => move(1));

draw();
