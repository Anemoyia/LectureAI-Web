function getCookie(name) {
  const found = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : "";
}

async function api(url, method = "GET", body = null, signal = null) {
  try {
    const response = await fetch(url, {
      method: method,
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": getCookie("csrftoken"),
      },
      body: body ? JSON.stringify(body) : null,
      signal: signal,
    });
    const isJson = response.headers.get("content-type")?.includes("application/json");
    let data = isJson ? await response.json() : null;
    if (response.status === 404) {
      data = { detail: "Nie znaleziono." };
    } else if (!response.ok && !isJson) {
      data = { detail: `Błąd serwera (kod ${response.status}). Spróbuj ponownie za chwilę.` };
    }
    return { ok: response.ok, status: response.status, data: data };
  } catch (error) {
    if (error.name === "AbortError") return { ok: false, status: 0, aborted: true, data: {} };
    return { ok: false, status: 0, data: { detail: "Brak połączenia z serwerem." } };
  }
}

const FIELD_NAMES = {
  username: "Login", password: "Hasło", email: "E-mail",
  name: "Nazwa", description: "Opis", color: "Kolor",
  title: "Tytuł", subject: "Przedmiot", due_date: "Termin", priority: "Priorytet",
  status: "Status", estimated_minutes: "Szacowany czas",
  task: "Zadanie", started_at: "Początek", ended_at: "Koniec", notes: "Notatki",
  goal_type: "Rodzaj celu", target_value: "Wartość celu", period: "Okres", start_date: "Początek celu",
};

function errorText(data) {
  return Object.entries(data ?? {})
    .map(([field, errors]) => {
      const text = [errors].flat().join(" ");
      return FIELD_NAMES[field] ? `${FIELD_NAMES[field]}: ${text}` : text;
    })
    .join(" ");
}

document.getElementById("nav-logout")?.addEventListener("click", async () => {
  await api("/api/auth/logout/", "POST");
  window.location.href = "/login/";
});
