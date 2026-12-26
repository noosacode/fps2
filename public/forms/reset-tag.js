const form = document.getElementById("reset-tag-form");
const tagInput = document.getElementById("tag");
const message = document.getElementById("message");
const summary = document.getElementById("tree-summary");
const resetButton = document.getElementById("reset-button");

const normaliseTag = (value) => value.trim().toLowerCase();
const isValidTag = (tag) => /^(?:[1-9]\d{2}|\d+[a-z]+)$/.test(tag);
let currentTag = "";

function displayValue(value) {
  return value === null || value === undefined || value === "" ? "Not recorded" : String(value);
}

async function findTag(tag) {
  currentTag = "";
  summary.hidden = true;
  message.textContent = "";
  tagInput.value = tag;

  if (!isValidTag(tag)) {
    message.textContent = "Enter a three-digit tag (100-999) or digits followed by letters, such as 12w.";
    return;
  }

  window.history.replaceState({}, "", `${window.location.pathname}?tag=${encodeURIComponent(tag)}`);

  await withLoading(async () => {
    try {
      const response = await fetch(`/api/trees/${encodeURIComponent(tag)}`);
      const tree = await response.json().catch(() => ({}));

      if (!response.ok) {
        message.textContent = response.status === 404
          ? `Tree ${tag} was not found.`
          : tree.message || "Unable to find this tree.";
        return;
      }

      currentTag = tree.tag;
      document.getElementById("summary-tag").textContent = tree.tag;
      document.getElementById("summary-colour").textContent = displayValue(tree.colour);
      document.getElementById("summary-bag-size").textContent = displayValue(tree.bagSize);
      document.getElementById("summary-wc-status").textContent = displayValue(tree.wcStatus);
      summary.hidden = false;
    } catch {
      message.textContent = "Unable to connect to the server.";
    }
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  findTag(normaliseTag(tagInput.value));
});

resetButton.addEventListener("click", async () => {
  if (!currentTag) return;

  if (!localStorage.getItem("token")) {
    const returnTo = `${window.location.pathname}?tag=${encodeURIComponent(currentTag)}`;
    window.location.href = loginUrl(returnTo);
    return;
  }

  const confirmed = window.confirm(
    `Reset all tree details for tag ${currentTag}?\n\nThe tag will be kept, its history will be kept, and its fields will be cleared for a new tree.`,
  );
  if (!confirmed) return;

  await withLoading(async () => {
    try {
      const response = await fetch(`/api/trees/${encodeURIComponent(currentTag)}/reset`, {
        method: "POST",
        headers: { Authorization: localStorage.getItem("token") },
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        message.textContent = data.message || "Unable to reset this tag.";
        return;
      }

      window.location.href = `/forms/edit-tree.html?mode=update&tag=${encodeURIComponent(currentTag)}&reset=complete`;
    } catch {
      message.textContent = "Unable to connect to the server.";
    }
  });
});

const initialTag = new URLSearchParams(window.location.search).get("tag");
if (initialTag) findTag(normaliseTag(initialTag));
