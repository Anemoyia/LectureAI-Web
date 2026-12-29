const period = document.getElementById("period");

function compare(label, now, before) {
  const difference = now - before;
  const sign = difference > 0 ? "+" : "";
  return element("li", "", `${label}: ${now} (poprzednio ${before}, ${sign}${difference})`);
}

async function loadReport() {
  const result = await api(`/api/reports/progress/?period=${period.value}`);
  if (!result.ok) return showError(result);
  const { from, to, current, previous } = result.data;
  document.getElementById("report-range").textContent = `Od ${formatDay(from)} do ${formatDay(to)}`;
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
  if (!result.ok) return showError(result);
  const data = result.data;
  const labels = data.days.map((day) => formatDay(day).slice(0, 5));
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