const tableBody = document.getElementById("tree-table-body");
const message = document.getElementById("message");

function renderTable(trees) {
  tableBody.innerHTML = "";

  trees.forEach((tree) => {
    const row = document.createElement("tr");

    const positionCell = document.createElement("td");
    positionCell.textContent = tree.position;

    const tagCell = document.createElement("td");
    const tagLink = document.createElement("a");
    tagLink.href = `/tree-data/tree-view.html?tag=${encodeURIComponent(tree.tag)}`;
    tagLink.textContent = tree.tag;
    tagCell.appendChild(tagLink);

    const colourCell = document.createElement("td");
    colourCell.textContent = tree.colour;

    const taskCell = document.createElement("td");
    taskCell.textContent = tree.outsideTasks;

    row.append(positionCell, tagCell, colourCell, taskCell);
    tableBody.appendChild(row);
  });
}

async function loadTrees() {
  await withLoading(async () => {
    try {
      const response = await fetch("/api/tasks/outside-data-gathering", {
        headers: {
          Authorization: localStorage.getItem("token"),
        },
      });

      const trees = await response.json();

      if (!response.ok) {
        message.textContent = trees.message || "Unable to load trees.";
        return;
      }

      if (trees.length === 0) {
        message.textContent = "No trees to observe.";
        return;
      }

      renderTable(trees);
    } catch {
      message.textContent = "Unable to connect to the server.";
    }
  });
}

loadTrees();
