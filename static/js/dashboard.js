const message = document.getElementById("message");
const period = document.getElementById("period");

function showError(data) {
  message.textContent = errorText(data);
  message.className = "alert alert-danger";
}

function compare(label, now, before) {
  const difference = now - before;
  const sign = difference > 0 ? "+" : "";
  const item = document.createElement("li");
  item.textContent = `${label}: ${now} (poprzednio ${before}, ${sign}${difference})`;
  return item;
}

async function loadReport() {
  const result = await api(`/api/reports/progress/?period=${period.value}`);
  if (!result.ok) {
    if (result.status === 403) window.location.href = "/login/";
    showError(result.data);
    return;
  }
  const { from, to, current, previous } = result.data;
  const day = (value) => new Date(value).toLocaleDateString("pl-PL");
  document.getElementById("report-range").textContent = `Od ${day(from)} do ${day(to)}`;
  document.getElementById("report").replaceChildren(
    compare("Minuty nauki", current.minutes, previous.minutes),
    compare("Sesje nauki", current.sessions, previous.sessions),
    compare("Wykonane zadania", current.tasks_done, previous.tasks_done)
  );
}

function chart(id, type, labels, values, label) {
  new Chart(document.getElementById(id), {
    type: type,
    data: { labels: labels, datasets: [{ label: label, data: values }] },
    options: type === "bar"
      ? { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
      : {},
  });
}

async function loadCharts() {
  const result = await api("/api/dashboard/");
  if (!result.ok) return;
  const data = result.data;
  const labels = data.days.map((d) => d.slice(8) + "." + d.slice(5, 7));
  chart("minutes-chart", "bar", labels, data.minutes, "Minuty");
  chart("tasks-chart", "bar", labels, data.tasks_done, "Zadania");
  if (data.subjects.length) {
    chart("subjects-chart", "doughnut", data.subjects, data.subject_minutes, "Minuty");
  } else {
    document.getElementById("no-subjects").classList.remove("d-none");
  }
}

period.addEventListener("change", loadReport);
loadReport();
loadCharts();