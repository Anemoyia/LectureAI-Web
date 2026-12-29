const form = document.getElementById("estimate-form");

const show = (id, visible) => document.getElementById(id).classList.toggle("d-none", !visible);

function barChart(id, labels, values, label) {
  new Chart(document.getElementById(id), {
    type: "bar",
    data: { labels: labels, datasets: [{ label: label, data: values }] },
    options: { scales: { y: { beginAtZero: true } } },
  });
}

async function loadSubjects() {
  const result = await api("/api/subjects/");
  if (!result.ok) return showError(result);
  for (const subject of result.data) {
    form.elements.subject.add(new Option(subject.name, subject.id));
  }
  show("estimate-form", result.data.length > 0);
  show("no-subjects", result.data.length === 0);
}

async function loadBestTimes() {
  const result = await api("/api/analytics/best-times/");
  if (!result.ok) return showError(result);
  const data = result.data;
  const best = document.getElementById("best");
  if (!data.best_weekday) {
    best.textContent = "Za mało danych. Zapisz co najmniej 5 sesji nauki.";
    return;
  }
  best.textContent = `Dzień: ${data.best_weekday}, pora: ${data.best_day_part}.`;
  show("best-charts", true);
  barChart("weekday-chart", data.weekdays.map((r) => r.name), data.weekdays.map((r) => r.minutes), "Minuty nauki");
  barChart(
    "daypart-chart",
    data.day_parts.map((r) => r.name.split(" ")),
    data.day_parts.map((r) => r.average_session),
    "Średnia długość sesji [min]"
  );
}

async function loadProductivity() {
  const result = await api("/api/analytics/productivity/");
  if (!result.ok) return showError(result);
  const { weeks, subjects } = result.data;
  show("productivity", subjects.length > 0);
  show("no-productivity", subjects.length === 0);
  if (!subjects.length) return;

  barChart(
    "weeks-chart",
    weeks.map((w) => "od " + formatDay(w.week).slice(0, 5)),
    weeks.map((w) => w.tasks_per_hour),
    "Zadań na godzinę"
  );
  const body = document.getElementById("subjects");
  for (const row of subjects) {
    const tr = body.insertRow();
    tr.insertCell().textContent = row.subject;
    for (const value of [row.hours, row.tasks_done, row.tasks_per_hour]) {
      tr.insertCell().textContent = formatNumber(value);
    }
  }
}

function explain(data) {
  const sentences = [`Metoda: ${data.method}.`, `Liczba wykorzystanych zadań: ${data.tasks_used}.`];
  if (data.error_model !== null) {
    sentences.push(`Średni błąd w walidacji krzyżowej: model ${data.error_model} min, mediana ${data.error_median} min.`);
  }
  if (data.error_user !== null) {
    sentences.push(`Twoje własne szacunki myliły się średnio o ${data.error_user} min.`);
  }
  return sentences.join(" ");
}

async function estimate() {
  const output = document.getElementById("estimate-result");
  const details = document.getElementById("estimate-details");
  const result = await api("/api/analytics/estimate/", "POST", Object.fromEntries(new FormData(form)));
  if (!result.ok) return showError(result);
  hideMessage();
  const data = result.data;
  if (data.minutes === null) {
    output.textContent = "Brak danych: wykonaj kilka zadań i zapisz dla nich sesje nauki.";
    details.textContent = "";
    return;
  }
  output.textContent = `Przewidywany czas: około ${formatMinutes(data.minutes)}`;
  details.textContent = explain(data);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  withLock(form.querySelector("[type=submit]"), estimate);
});

loadSubjects();
loadBestTimes();
loadProductivity();
