const form = document.getElementById("photo-data-form");
const firstPosition = document.getElementById("firstPosition");
const findButton = document.getElementById("findButton");
const clearBtn = document.getElementById("clearBtn");
const results = document.getElementById("results");
const loading = document.getElementById("loading");
const message = document.getElementById("message");

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-AU");
}

function displayWcStatus(status) {
  if (status === "on") return "On";
  if (status === "off") return "Off";

  return escapeHTML(status || "");
}

function displayTrees(trees) {
  if (trees.length === 0) {
    results.innerHTML = "<p>No trees found in this position range.</p>";
    return;
  }

  const rows = trees
    .map(
      (tree) => `
        <tr>
            <td>${escapeHTML(tree.position)}</td>
            <td>${escapeHTML(tree.tag)}</td>
            <td>${displayWcStatus(tree.wcStatus)}</td>
            <td>${escapeHTML(tree.photoQuality ?? "")}</td>
            <td>${formatDate(tree.bestPhotoDate)}</td>
            <td>${formatDate(tree.recentPhotoDate)}</td>
        </tr>
    `,
    )
    .join("");

  results.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Position</th>
                    <th>Tag</th>
                    <th>WC Status</th>
                    <th>Photo Quality</th>
                    <th>Best Photo Date</th>
                    <th>Recent Photo Date</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const first = firstPosition.value.trim();

  message.textContent = "";
  results.innerHTML = "";

  if (!first) {
    alert("Please enter a starting position.");
    return;
  }

  if (!/^\d+$/.test(first) || Number(first) < 100 || Number(first) > 99999) {
    alert("Please enter a starting position between 100 and 99999.");
    return;
  }

  const start = Number(first) + 1;
  const end = Number(first) + 99;

  await withLoading(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      alert("Please login before using this page.");
      return;
    }

    const response = await fetch(`/api/trees/positions/${start}/${end}`, {
      headers: {
        Authorization: token,
      },
    });

    if (handleAuthFailure(response)) return;

    if (!response.ok) {
      alert("Could not load photo data.");
      return;
    }

    const trees = await response.json();

    displayTrees(trees);
  });
});

clearBtn.addEventListener("click", () => {
  form.reset();
  results.innerHTML = "";
  message.textContent = "";
  firstPosition.focus();
});
