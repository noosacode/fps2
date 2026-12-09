const form = document.getElementById("sales-list-form");
const salesGroupInput = document.getElementById("salesGroup");
const message = document.getElementById("message");
const results = document.getElementById("results");
const clearBtn = document.getElementById("clearBtn");

function clearResults() {
  results.innerHTML = "";
}

// Update the flower colours and varieties that appear in each group here!
const salesGroups = {
  Pink: [
    "Pink",
    "Pink Sunrise",
    "Petite Pink",
    "Hot Pink",
    "Coconut Pink",
    "Bubblegum Dream",
    "Sharna's Rose",
    "Ruby Gold",
  ],

  White: [
    "Bowen White",
    "White (cream)",
    "Petite White",
    "Singapore",
  ],

  Yellow: [
    "Aztec Gold",
    "Banana Milkshake",
    "Buttercup",
    "Yellow (Heidi)",
  ],

  Orange: [
    "Orange Glow",
    "Sunset",
    "California Sunset",
  ],

  Red: [
    "Red (Red Bull)",
    "Blackjack",
  ],

  Rainbow: [
    "Candy Rainbow",
    "Tricolour",
    "Fiesta",
    "Venus",
    "Razzmic Honey",
  ],

  Pudica: [
    "Pudica White",
    "Pudica Pink",
  ],

  Mystery: [
    "Mystery",
    "Unknown",
    "Not recorded",
  ]
};

function renderTrees(trees) {
  if (!trees.length) {
    message.textContent = "No trees matched the selected group.";
    clearResults();
    return;
  }

  const table = document.createElement("table");

  table.innerHTML = `
    <thead>
      <tr>
        <th>Position</th>
        <th>Bag</th>
        <th>Price</th>
        <th>Variety</th>
        <th>Tag</th>
        <th>Score</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${trees
        .map(
          (tree) => `
          <tr>
            <td>${tree.position ?? ""}</td>
            <td>${tree.bagSize ?? ""}</td>
            <td>${tree.price ?? ""}</td>
            <td>${tree.colour ?? ""}</td>
            <td>
              <a href="/tree-data/tree-view.html?tag=${encodeURIComponent(tree.tag)}">
                ${tree.tag}
              </a>
            </td>
            <td>${tree.sellScore ?? ""}</td>
            <td>${tree.wcStatus ?? ""}</td>
          </tr>
        `,
        )
        .join("")}
    </tbody>
  `;

  clearResults();
  results.appendChild(table);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const selectedGroup = salesGroupInput.value;

  if (!selectedGroup) {
    message.textContent = "Please select a category.";
    return;
  }

  const varieties = salesGroups[selectedGroup];

  try {
    await withLoading(async () => {
      const response = await fetch("/api/sales-list");

      const trees = await response.json();

      if (!response.ok) {
        message.textContent = "Unable to fetch trees.";
        return;
      }

      const filtered = trees.filter((tree) => varieties.includes(tree.colour));

      message.textContent = `Displaying ${filtered.length} trees`;

      renderTrees(filtered);
    });
  } catch (err) {
    console.error(err);
    message.textContent = "Unable to connect to the server.";
  }
});

clearBtn.addEventListener("click", () => {
  salesGroupInput.value = "";
  message.textContent = "";
  clearResults();
});
