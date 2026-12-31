const logoutBtn = document.getElementById("logout-btn");

const loginForm = document.getElementById("login-form");
const loggedInArea = document.getElementById("logged-in-area");
const loginMessage = document.getElementById("login-message");
const query = new URLSearchParams(window.location.search);
const returnTo = query.get("returnTo");

if (query.get("login") === "required") {
  loginMessage.textContent = "Please log in to continue. Your previous page will reopen after login.";
}

function updateLoginDisplay(isLoggedIn) {
  loginForm.style.display = isLoggedIn ? "none" : "block";
  loggedInArea.style.display = isLoggedIn ? "block" : "none";
}

// Check whether a token already exists when the page loads
updateLoginDisplay(!!localStorage.getItem("token"));

// LOGIN
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  try {
    await withLoading(async () => {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("token", data.token);
        updateLoginDisplay(true);
        document.getElementById("username").value = "";
        document.getElementById("password").value = "";
        if (returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")) {
          window.location.replace(returnTo);
          return;
        }
        loginMessage.textContent = "Login successful.";
      } else {
        loginMessage.textContent = data.message || "Login failed. Check your username and password.";
      }
    });
  } catch (err) {
    console.error(err);
    loginMessage.textContent = "Unable to connect to the server.";
  }
});

// LOGOUT
logoutBtn.addEventListener("click", () => {
  localStorage.removeItem("token");
  updateLoginDisplay(false);
  loginMessage.textContent = "Logout successful.";
});
