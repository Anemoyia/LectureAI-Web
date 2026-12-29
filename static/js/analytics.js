const form = document.getElementById("estimate-form");

const show = (id, visible) => document.getElementById(id).classList.toggle("d-none", !visible);

const DAY_NAMES = {
  Pon: "Poniedziałek", Wt: "Wtorek", Śr: "Środa", Czw: "Czwartek", Pt: "Piątek", Sob: "Sobota", Ndz: "Niedziela",
};

async function loadSubjects() {
  const subjects = await getSubjects();
  if (!subjects) return;
  form.elements.subject.append(...subjects.map((subject) => new Option(subject.name, subject.id)));
  show("estimate-form", subjects.length > 0);
  show("no-subjects", subjects.length === 0);
}

function showDayParts(parts, best) {
  const highest = Math.max(...parts.map((part) => part.minutes));
  document.getElementById("day-parts").replaceChildren(
    ...parts.map((part) => {
      const row = barRow(part.name, formatMinutes(part.minutes), (part.minutes / highest) * 100);
      row.classList.toggle("best", part.name === best);
      const average = part.minutes ? `średnia sesja: ${formatMinutes(part.average_session)}` : "brak sesji";
      row.append(element("small", "text-muted", average));
      return row;
    })
  );
}

async function loadBestTimes() {
  const result = await api("/api/analytics/best-times/");
  if (!result.ok) return showError(result);
  const { weekdays, day_parts, best_weekday, best_day_part } = result.data;
  show("best", best_weekday !== null);
  show("best-charts", best_weekday !== null);
  show("no-best", best_weekday === null);
  if (!best_weekday) return;

  document.getElementById("best").textContent = `${DAY_NAMES[best_weekday]}, ${best_day_part.toLowerCase()}`;
  const names = weekdays.map((day) => day.name);
  barChart("weekday-chart", names, weekdays.map((day) => day.minutes), "Minuty nauki", names.indexOf(best_weekday));
  showDayParts(day_parts, best_day_part);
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
    weeks.map((w) => formatDay(w.week).slice(0, 5)),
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
  show("estimate", true);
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
