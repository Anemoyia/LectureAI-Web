function getCookie(name) {
  const found = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
  return found ? found.split("=")[1] : "";
}
 
async function api(url, method = "GET", body = null) {
  try {
    const response = await fetch(url, {
      method: method,
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": getCookie("csrftoken"),
      },
      body: body ? JSON.stringify(body) : null,
    });
    const data = response.status === 204 ? null : await response.json();
    if (response.status === 404) data.detail = "Nie znaleziono.";
    return { ok: response.ok, status: response.status, data: data };
  } catch (error) {
    return { ok: false, status: 0, data: { detail: "Błąd połączenia z serwerem." } };
  }
}

const FIELD_NAMES = {
  username: "Login", password: "Hasło", email: "E-mail", name: "Nazwa",
  title: "Tytuł", subject: "Przedmiot", due_date: "Termin",
};
 
function errorText(data) {
  return Object.entries(data)
    .map(([field, errors]) => {
      const text = [errors].flat().join(" ");
      return FIELD_NAMES[field] ? `${FIELD_NAMES[field]}: ${text}` : text;
    })
    .join(" ");
}
 
async function showUser() {
  const me = await api("/api/auth/me/");
  if (me.ok) {
    document.getElementById("nav-user").textContent = me.data.username;
    document.getElementById("nav-logout").classList.remove("d-none");
  } else {
    document.getElementById("nav-login").classList.remove("d-none");
  }
}
 
document.getElementById("nav-logout").addEventListener("click", async () => {
  await api("/api/auth/logout/", "POST");
  window.location.href = "/login/";
});
 
showUser();
 