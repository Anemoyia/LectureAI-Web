const form = document.getElementById("estimate-form");
const message = document.getElementById("message");

function barChart(id, labels, values, label) {
  new Chart(document.getElementById(id), {
    type: "bar",
    data: { labels: labels, datasets: [{ label: label, data: values }] },
    options: { scales: { y: { beginAtZero: true } } },
  });
}

async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) {
    window.location.href = "/login/";
    return false;
  }
  for (const subject of result.data) {
    form.elements.subject.add(new Option(subject.name, subject.id));
  }
  return true;
}

async function loadBestTimes() {
  const result = await api("/api/analytics/best-times/");
  if (!result.ok) return;
  const data = result.data;
  document.getElementById("best").textContent = data.best_weekday
    ? `Najwięcej uczysz się w: ${data.best_weekday}, pora: ${data.best_day_part}.`
    : "Za mało danych. Zapisz co najmniej 5 sesji nauki.";
  barChart("weekday-chart", data.weekdays.map((r) => r.name), data.weekdays.map((r) => r.minutes), "Minuty nauki");
  barChart("daypart-chart", data.day_parts.map((r) => r.name.split(" ")[0]), data.day_parts.map((r) => r.average_session), "Średnia długość sesji [min]");
}

async function loadProductivity() {
  const result = await api("/api/analytics/productivity/");
  if (!result.ok) return;
  const weeks = result.data.weeks;
  barChart("weeks-chart", weeks.map((w) => "od " + w.week.slice(8) + "." + w.week.slice(5, 7)), weeks.map((w) => w.tasks_per_hour), "Zadań na godzinę");
  const body = document.getElementById("subjects");
  for (const row of result.data.subjects) {
    const tr = body.insertRow();
    for (const value of [row.subject, row.hours, row.tasks_done, row.tasks_per_hour]) {
      tr.insertCell().textContent = value;
    }
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const result = await api("/api/analytics/estimate/", "POST", Object.fromEntries(new FormData(form)));
  const output = document.getElementById("estimate-result");
  const details = document.getElementById("estimate-details");
  if (!result.ok) {
    message.textContent = errorText(result.data);
    message.className = "alert alert-danger";
    return;
  }
  const data = result.data;
  if (data.minutes === null) {
    output.textContent = "Brak danych: wykonaj kilka zadań i zapisz dla nich sesje nauki.";
    details.textContent = "";
    return;
  }
  output.textContent = `Przewidywany czas: około ${data.minutes} min`;
  let text = `Metoda: ${data.method}, na podstawie ${data.tasks_used} wykonanych zadań.`;
  if (data.error_model !== null) {
    text += ` Średni błąd w walidacji krzyżowej: model ${data.error_model} min, mediana ${data.error_median} min.`;
  }
  if (data.error_user !== null) {
    text += ` Twoje własne szacunki myliły się średnio o ${data.error_user} min.`;
  }
  details.textContent = text;
});

loadSubjects().then((loggedIn) => {
  if (!loggedIn) return;
  loadBestTimes();
  loadProductivity();
});