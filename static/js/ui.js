const PRIORITY = { low: "Niski", medium: "Średni", high: "Wysoki" };
const STATUS = { todo: "Do zrobienia", in_progress: "W trakcie", done: "Wykonane" };

const message = document.getElementById("message");
let messageTimer = null;

function hideMessage() {
  message.className = "alert d-none";
}

function showMessage(text, type = "success") {
  const box = document.querySelector("dialog[open] .alert") ?? message;
  clearTimeout(messageTimer);
  box.textContent = text;
  box.className = "alert alert-" + type;
  if (type === "success") messageTimer = setTimeout(hideMessage, 5000);
}

message?.addEventListener("click", hideMessage);

function showError(result) {
  if (result.status === 403) {
    window.location.href = "/login/?next=" + encodeURIComponent(location.pathname + location.search);
    return;
  }
  showMessage(errorText(result.data), "danger");
}

function element(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function icon(name) {
  const node = element("i", "bi bi-" + name);
  node.setAttribute("aria-hidden", "true");
  return node;
}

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
  const node = element("button", "btn " + style, label);
  node.type = "button";
  node.addEventListener("click", () => withLock(node, async () => onClick()));
  return node;
}

function iconButton(iconName, label, onClick, style = "") {
  const node = button("", "btn-icon " + style, onClick);
  node.append(icon(iconName));
  node.title = label;
  node.setAttribute("aria-label", label);
  return node;
}

function emptyState(iconName, text) {
  const box = element("div", "empty");
  box.append(icon(iconName), element("p", "", text));
  return box;
}

function ring(percent) {
  const node = element("div", "ring", percent + "%");
  node.style.setProperty("--percent", percent);
  return node;
}

function barRow(label, value, percent) {
  const text = element("div", "bar-text");
  text.append(element("span", "", label), element("strong", "", value));
  const row = element("div", "");
  row.append(text);
  if (percent > 0) {
    const bar = element("div", "bar");
    bar.style.width = percent + "%";
    row.append(bar);
  }
  return row;
}

function createEditor(dialog, onClose = () => {}) {
  const form = dialog.querySelector("form");
  const heading = dialog.querySelector("h2");
  const submit = form.querySelector("[type=submit]");
  const texts = { heading: heading.textContent, submit: submit.textContent };

  const editor = {
    id: null,
    submit: submit,
    add() {
      dialog.showModal();
    },
    edit(id, name) {
      editor.id = id;
      heading.textContent = "Edytujesz: " + name;
      submit.textContent = "Zapisz zmiany";
      dialog.showModal();
    },
    close() {
      dialog.close();
    },
  };

  dialog.addEventListener("close", () => {
    editor.id = null;
    form.reset();
    heading.textContent = texts.heading;
    submit.textContent = texts.submit;
    dialog.querySelector(".alert").className = "alert d-none";
    onClose();
  });
  dialog.querySelector(".cancel").addEventListener("click", editor.close);
  return editor;
}

async function getSubjects() {
  const result = await api("/api/subjects/");
  if (result.ok) return result.data;
  showError(result);
  return null;
}

function fillSubjects(select, subjects, firstLabel) {
  const options = subjects.map((subject) => new Option(subject.name, subject.id));
  select.replaceChildren(new Option(firstLabel, ""), ...options);
}

function subjectTag(subject) {
  const tag = element("span", "subject-tag", subject?.name ?? "Bez przedmiotu");
  if (subject) tag.style.setProperty("--color", subject.color);
  return tag;
}

function taskItem(task, subject, onToggle, buttons = []) {
  const done = task.status === "done";
  const item = element("li", "task");
  item.classList.toggle("done", done);

  const link = element("a", "task-title", task.title);
  link.href = `/tasks/${task.id}/`;

  const details = element("div", "task-details");
  details.append(subjectTag(subject));
  if (task.due_date) {
    const due = element("span", task.is_overdue ? "text-danger fw-semibold" : "");
    due.append(icon("calendar3"), " " + formatDue(task.due_date));
    details.append(due);
  }
  if (task.priority !== "medium") {
    const priority = element("span", "priority-" + task.priority);
    priority.append(icon("flag-fill"), ` ${PRIORITY[task.priority]} priorytet`);
    details.append(priority);
  }
  if (task.status === "in_progress") details.append(element("span", "status-tag", STATUS.in_progress));

  const text = element("div", "task-text");
  text.append(link, details);
  item.append(
    done
      ? iconButton("check-circle-fill", "Cofnij wykonanie", () => onToggle(task), "check")
      : iconButton("circle", "Oznacz jako wykonane", () => onToggle(task), "check"),
    text,
    ...buttons
  );
  return item;
}

function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

const today = () => toLocalInput(new Date()).slice(0, 10);

const daysFromToday = (day) => Math.round((new Date(day) - new Date(today())) / 86400000);

const formatDay = (value) => value.split("-").reverse().join(".");

function dayName(day) {
  const near = { "-1": "wczoraj", 0: "dzisiaj", 1: "jutro" }[daysFromToday(day)];
  if (near) return near;
  const sameYear = day.slice(0, 4) === today().slice(0, 4);
  return new Date(day + "T00:00").toLocaleDateString("pl-PL", {
    weekday: "long", day: "numeric", month: "long", year: sameYear ? undefined : "numeric",
  });
}

function formatDue(value) {
  const [day, time] = toLocalInput(value).split("T");
  return `${dayName(day)}, ${time}`;
}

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
