function nextPage() {
  try {
    const url = new URL(new URLSearchParams(location.search).get("next") ?? "/", location.origin);
    return url.origin === location.origin ? url.href : "/";
  } catch {
    return "/";
  }
}

async function logIn(username, password) {
  const result = await api("/api/auth/login/", "POST", { username, password });
  if (result.ok) {
    window.location.href = nextPage();
  } else {
    showMessage(errorText(result.data), "danger");
  }
}

document.querySelector(".switch").addEventListener("click", hideMessage);

document.getElementById("login-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const { username, password } = Object.fromEntries(new FormData(event.target));
  withLock(event.target.querySelector("[type=submit]"), () => logIn(username, password));
});

document.getElementById("register-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  withLock(event.target.querySelector("[type=submit]"), async () => {
    const result = await api("/api/auth/register/", "POST", data);
    if (result.ok) {
      await logIn(data.username, data.password);
    } else {
      showMessage(errorText(result.data), "danger");
    }
  });
});
