// Authentication helpers
function loginUrl(returnTo = "") {
  const params = new URLSearchParams({ login: "required" });
  if (returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")) {
    params.set("returnTo", returnTo);
  }
  return `/index.html?${params.toString()}`;
}

function handleAuthFailure(response) {
  if (response.status !== 401) return false;

  localStorage.removeItem("token");
  if (window.location.pathname !== "/index.html" && window.location.pathname !== "/") {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    window.location.replace(loginUrl(returnTo));
  }
  return true;
}

// Make the same login prompt work for protected requests on every screen,
// including requests whose caller does not have a local error handler.
const nativeFetch = window.fetch.bind(window);
window.fetch = async (...args) => {
  const response = await nativeFetch(...args);
  const requestUrl = typeof args[0] === "string" ? args[0] : args[0]?.url;
  if (response.status === 401 && requestUrl?.startsWith("/api/")) {
    handleAuthFailure(response);
  }
  return response;
};

function installPrimaryNavigation() {
  const nav = document.querySelector(".nav-left");
  if (!nav) return;

  const contextualLinks = [...nav.querySelectorAll("a")].filter((link) => {
    const href = link.getAttribute("href") || "";
    return link.id === "update-link" || link.id === "update-link2" || link.id === "history-back-link" || href.includes("tree-view.html") || href.includes("tree-history.html") ||
      href.includes("photo-data.html") || href.includes("data-gathering.html");
  });

  const links = [
    ["Home", "/index.html", "/index.html", "/"],
    ["Find Tree", "/forms/find-tree.html", "/forms/find-tree.html", "/forms/add-tree.html", "/forms/edit-tree.html", "/forms/tree-history.html", "/tree-data/tree-view.html"],
    ["Check Positions", "/forms/positions.html", "/forms/positions.html"],
    ["Fill Positions", "/forms/position-filler.html", "/forms/position-filler.html"],
    ["Inside Tasks", "/lists/inside-tasks.html", "/lists/inside-tasks.html", "/lists/inside-task.html"],
    ["Outside Tasks", "/lists/outside-tasks.html", "/lists/outside-tasks.html", "/lists/outside-task.html", "/lists/data-gathering.html", "/lists/photo-data.html"],
    ["Sales & Online", "/lists/lists.html", "/lists/lists.html", "/lists/turnon.html", "/lists/turnoff.html", "/lists/wc-check.html", "/lists/summary.html", "/lists/colour-summary.html", "/forms/sales-list.html"],
    ["Admin", "/tree-data/tools.html", "/tree-data/tools.html", "/forms/reset-tag.html", "/forms/clean-up-notes.html", "/forms/delete-tree.html", "/forms/history-search.html", "/lists/duplicates.html"],
  ];
  const currentPath = window.location.pathname;
  nav.replaceChildren();

  links.forEach(([label, href, ...activePaths]) => {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    if (activePaths.includes(currentPath)) {
      link.classList.add("nav-active");
      link.setAttribute("aria-current", "page");
    }
    nav.appendChild(link);
  });

  contextualLinks.forEach((source) => {
    if (source.id === "update-link" || source.id === "update-link2" || source.id === "history-back-link") {
      source.className = "nav-context-link";
      nav.appendChild(source);
      return;
    }
    const link = document.createElement("a");
    link.href = source.getAttribute("href") || "#";
    link.textContent = source.textContent.trim();
    link.className = "nav-context-link";
    nav.appendChild(link);
  });
}

installPrimaryNavigation();

// Loading message - See ms notes doc.
async function withLoading(task) {
  const loading = document.getElementById("loading");
  loading.style.display = "block";
  try {
    await task();
  } finally {
    loading.style.display = "none";
  }
}
