const styles = getComputedStyle(document.documentElement);
const color = (name) => styles.getPropertyValue("--" + name).trim();

Chart.defaults.font.family = "Figtree, sans-serif";
Chart.defaults.font.size = 13;
Chart.defaults.color = color("muted");
Chart.defaults.locale = "pl-PL";
Chart.defaults.maintainAspectRatio = false;

async function barChart(id, labels, values, label, best = -1) {
  const canvas = document.getElementById(id);
  if (!values.some(Boolean)) {
    canvas.replaceWith(emptyState("bar-chart", "Brak danych z tego okresu."));
    return;
  }
  await document.fonts.ready;
  const highlighted = values.map((_, i) => best === -1 || i === best);
  const wholeNumbers = values.every(Number.isInteger);
  new Chart(canvas, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: label,
        data: values,
        backgroundColor: highlighted.map((strong) => color(strong ? "brand" : "brand-light")),
        borderRadius: 4,
        maxBarThickness: 28,
      }],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { maxRotation: 0 }, grid: { display: false }, border: { color: color("line") } },
        y: {
          beginAtZero: true,
          ticks: { maxTicksLimit: 6, precision: wholeNumbers ? 0 : undefined },
          grid: { color: color("line") },
          border: { display: false },
        },
      },
    },
  });
}
