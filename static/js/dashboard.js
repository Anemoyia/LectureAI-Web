const period = document.getElementById("period");

function reportNumber(label, now, before, format = String) {
  const difference = now - before;
  const box = element("div", "");
  const change = element("div", "change");
  if (difference === 0) change.append("tyle samo co poprzednio");
  else {
    change.append(
      icon(difference > 0 ? "arrow-up-right" : "arrow-down-right"),
      ` ${format(Math.abs(difference))} ${difference > 0 ? "więcej" : "mniej"} niż poprzednio`
    );
  }
  box.append(element("div", "", label), element("div", "figure", format(now)), change);
  return box;
}

async function loadReport() {
  const result = await api(`/api/reports/progress/?period=${period.value}`);
  if (!result.ok) return showError(result);
  const { from, to, current, previous } = result.data;
  document.getElementById("report-range").textContent = `Od ${formatDay(from)} do ${formatDay(to)}`;
  document.getElementById("report").replaceChildren(
    reportNumber("Czas nauki", current.minutes, previous.minutes, formatMinutes),
    reportNumber("Sesje nauki", current.sessions, previous.sessions),
    reportNumber("Wykonane zadania", current.tasks_done, previous.tasks_done)
  );
}

function showSubjects(names, totals, subjects) {
  const box = document.getElementById("subjects");
  const rows = names.map((name, i) => ({ name, minutes: totals[i] })).sort((a, b) => b.minutes - a.minutes);
  box.replaceChildren(
    ...rows.map(({ name, minutes }) => {
      const row = barRow(name, formatMinutes(minutes), (minutes / rows[0].minutes) * 100);
      row.style.setProperty("--color", subjects.find((subject) => subject.name === name)?.color ?? "");
      return row;
    })
  );
  if (!rows.length) box.append(emptyState("stopwatch", "Brak sesji z ostatnich 14 dni."));
}

async function loadCharts() {
  const [dashboard, subjects] = await Promise.all([api("/api/dashboard/"), getSubjects()]);
  if (!dashboard.ok) return showError(dashboard);
  const data = dashboard.data;
  const labels = data.days.map((day) => formatDay(day).slice(0, 5));
  barChart("minutes-chart", labels, data.minutes, "Minuty");
  barChart("tasks-chart", labels, data.tasks_done, "Zadania");
  showSubjects(data.subjects, data.subject_minutes, subjects ?? []);
}

period.addEventListener("change", loadReport);
loadReport();
loadCharts();
