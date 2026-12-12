const loading = document.getElementById("loading");
const duplicateTagsResults = document.getElementById("duplicate-tags-results");
const duplicatePositionsResults = document.getElementById(
  "duplicate-positions-results",
);

function createTable(trees) {
  if (trees.length === 0) {
    return "<p>No duplicates found.</p>";
  }

  const rows = trees
    .map(
      (tree) => `
        <tr>
            <td>${tree.position ?? ""}</td>
            <td>${escapeHTML(tree.tag)}</td>
            <td>${escapeHTML(tree.colour || "")}</td>
        </tr>
    `,
    )
    .join("");

  return `
        <table>
            <thead>
                <tr>
                    <th>Position</th>
                    <th>Tag</th>
                    <th>Flower Colour</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
}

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

async function loadDuplicates() {
  loading.style.display = "block";

  try {
    const token = localStorage.getItem("token");

    if (!token) {
      alert("Please login before using this page.");
      return;
    }

    const response = await fetch("/api/trees/duplicates", {
      headers: {
        Authorization: token,
      },
    });

    if (handleAuthFailure(response)) return;

    if (!response.ok) {
      throw new Error("Could not load duplicate records.");
    }

    const data = await response.json();

    duplicateTagsResults.innerHTML = createTable(data.duplicateTags);
    duplicatePositionsResults.innerHTML = createTable(data.duplicatePositions);
  } catch (error) {
    console.error(error);
    alert(error.message || "Something went wrong loading duplicates.");
  } finally {
    loading.style.display = "none";
  }
}

loadDuplicates();