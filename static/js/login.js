const message = document.getElementById("message");
 
function showMessage(text, type) {
  message.textContent = text;
  message.className = "alert alert-" + type;
}
 
document.getElementById("login-form").addEventListener("submit", async (event) => {
  event.preventDefault(); // nie przeładowuj strony
  const data = Object.fromEntries(new FormData(event.target));
  const result = await api("/api/auth/login/", "POST", data);
  if (result.ok) {
    window.location.href = "/";
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 
document.getElementById("register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  const result = await api("/api/auth/register/", "POST", data);
  if (result.ok) {
    showMessage("Konto założone. Możesz się zalogować.", "success");
    event.target.reset();
  } else {
    showMessage(errorText(result.data), "danger");
  }
});
 