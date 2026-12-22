function getCookie(name) {
  const found = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
  return found ? found.split("=")[1] : "";
}
 
async function api(url, method = "GET", body = null) {
  const response = await fetch(url, {
    method: method,
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": getCookie("csrftoken"),
    },
    body: body ? JSON.stringify(body) : null,
  });
  const data = response.status === 204 ? null : await response.json();
  return { ok: response.ok, status: response.status, data: data };
}
 
function errorText(data) {
  return Object.values(data).flat().join(" ");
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
 