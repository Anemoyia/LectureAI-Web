const PRIORITY = { low: "Niski", medium: "Średni", high: "Wysoki" };
const STATUS = { todo: "Do zrobienia", in_progress: "W trakcie", done: "Wykonane" };

// ---------- Komunikaty ----------

const message = document.getElementById("message");
let messageTimer = null;

function hideMessage() {
  message.className = "alert d-none";
}

// Potwierdzenia znikają same, a błędy zostają do następnej akcji.
function showMessage(text, type = "success") {
  clearTimeout(messageTimer);
  message.textContent = text;
  message.className = "alert alert-" + type;
  message.scrollIntoView({ block: "nearest" });
  if (type === "success") messageTimer = setTimeout(hideMessage, 5000);
}

// Sesja wygasła: na logowanie i z powrotem. Pozostałe błędy: komunikat.
function showError(result) {
  if (result.status === 403) {
    window.location.href = "/login/?next=" + encodeURIComponent(location.pathname + location.search);
    return;
  }
  showMessage(errorText(result.data), "danger");
}

// ---------- Elementy strony ----------

function element(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

// Blokuje przycisk na czas zapytania, żeby podwójne kliknięcie nie zapisało czegoś dwa razy.
async function withLock(button, action) {
  if (button.disabled) return;
  button.disabled = true;
  try {
    await action();
  } finally {
    button.disabled = false;
  }
}

function button(label, style, onClick) {
  const node = element("button", "btn btn-sm me-1 mb-1 " + style, label);
  node.type = "button";
  node.addEventListener("click", () => withLock(node, async () => onClick()));
  return node;
}

function emptyRow(tbody, text) {
  const cell = tbody.insertRow().insertCell();
  cell.colSpan = tbody.closest("table").tHead.rows[0].cells.length;
  cell.className = "text-muted text-center py-4";
  cell.textContent = text;
}

/* Formularz, który dodaje nowy rekord albo zmienia istniejący.
   start(id, nazwa) włącza tryb edycji, stop() wraca do dodawania. */
function createEditor(form, heading, onStop = () => {}) {
  const submit = form.querySelector("[type=submit]");
  const cancel = form.querySelector(".cancel-edit");
  const texts = { heading: heading.textContent, submit: submit.textContent };

  function show(headingText, submitText, editing) {
    heading.textContent = headingText;
    submit.textContent = submitText;
    cancel.classList.toggle("d-none", !editing);
    form.closest(".card").classList.toggle("border-warning", editing);
  }

  const editor = {
    id: null,
    submit: submit,
    start(id, name) {
      editor.id = id;
      show(`Edytujesz: ${name}`, "Zapisz zmiany", true);
      heading.scrollIntoView({ block: "center" });
    },
    stop() {
      editor.id = null;
      form.reset();
      show(texts.heading, texts.submit, false);
      onStop();
    },
  };
  cancel.addEventListener("click", editor.stop);
  return editor;
}

// ---------- Daty ----------

// Data i godzina z API w formacie pola datetime-local.
function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

const today = () => toLocalInput(new Date()).slice(0, 10);

// "2026-12-29" → "29.12.2026" (bez new Date, które zależy od strefy czasowej)
const formatDay = (value) => value.split("-").reverse().join(".");

function formatDateTime(value) {
  if (!value) return "–";
  return new Date(value).toLocaleString("pl-PL", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

const formatNumber = (value) => (value === null ? "–" : value.toLocaleString("pl-PL"));

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} godz. ${rest} min` : `${hours} godz.`;
}
