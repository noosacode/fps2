const viewParams = new URLSearchParams(window.location.search);
const viewTag = viewParams.get("tag");
const viewMessage = document.getElementById("message");
const table = document.getElementById("tree-data");
const actions = document.getElementById("actions");

const fields = [
  ["Tag", "tag"],
  ["Position", "position"],
  ["Colour", "colour"],
  ["WooCommerce status", "wcStatus"],
  ["WooCommerce last changed", "wcLastChanged", "date"],
  ["Sell score", "sellScore"],
  ["Bag size", "bagSize"],
  ["Price", "price"],
  ["Photo quality", "photoQuality"],
  ["Best photo date", "bestPhotoDate", "date"],
  ["Recent photo date", "recentPhotoDate", "date"],
  ["Transport size", "transportSize"],
  ["Relative size", "relativeSize"],
  ["Soil percent", "soilPercent"],
  ["Date added", "dateAdded", "date"],
  ["Sale date", "saleDate", "date"],
  ["Notes", "notes"],
  ["Outside tasks", "outsideTasks"],
  ["Inside tasks", "insideTasks"],
];
function displayValue(value, type) {
  if (value === null || value === undefined || value === "") return "—";
  return type === "date" ? new Date(value).toLocaleDateString() : String(value);
}
async function loadTree() {
  if (!viewTag) {
    viewMessage.textContent = "No tree tag was supplied.";
    return;
  }
  await withLoading(async () => {
    try {
      const response = await fetch(
        `/api/trees/${encodeURIComponent(viewTag)}`,
        {
          headers: { Authorization: localStorage.getItem("token") },
        },
      );

      if (handleAuthFailure(response)) return;

      const tree = await response.json();
      if (!response.ok) {
        viewMessage.textContent = tree.message || "Unable to load this tree.";
        return;
      }
      currentInsideTask = tree.insideTasks || "";
      const body = table.querySelector("tbody");
      body.replaceChildren();
      fields.forEach(([label, key, type]) => {
        const row = document.createElement("tr");
        const heading = document.createElement("th");
        const value = document.createElement("td");
        heading.textContent = label;
        value.textContent = displayValue(tree[key], type);
        if (key === "notes") {
          value.classList.add("notes-display");
        }
        row.append(heading, value);
        body.appendChild(row);
      });
      document.getElementById("update-link").href =
        `/forms/edit-tree.html?mode=update&tag=${encodeURIComponent(tree.tag)}`;
      document.getElementById("update-link2").href =
        `/forms/tree-history.html?tag=${encodeURIComponent(tree.tag)}`;
      document.getElementById("sold-button").hidden = false;
      table.hidden = false;
      actions.hidden = false;
    } catch {
      viewMessage.textContent = "Unable to connect to the server.";
    }
  });
}

const soldButton = document.getElementById("sold-button");
const salePanel = document.getElementById("sale-panel");
const saleForm = document.getElementById("sale-form");
const saleMessage = document.getElementById("sale-message");
const saleDateInput = document.getElementById("sale-date");
let currentInsideTask = "";

function localDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

soldButton.addEventListener("click", () => {
  saleDateInput.value = localDateInputValue();
  document.getElementById("sold-inside-tasks").value = currentInsideTask;
  saleMessage.textContent = "";
  salePanel.hidden = false;
  document.getElementById("customer-first-name").focus();
});

document.getElementById("cancel-sale").addEventListener("click", () => {
  salePanel.hidden = true;
  saleForm.reset();
  saleMessage.textContent = "";
});

saleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saleMessage.textContent = "";

  const saleDate = saleDateInput.value;
  const customerFirstName = document.getElementById("customer-first-name").value.trim();
  const wcStatus = document.getElementById("sold-status").value;
  const insideTasks = document.getElementById("sold-inside-tasks").value;
  if (!saleDate || !customerFirstName || !wcStatus) {
    saleMessage.textContent = "Enter the sale date and customer first name, then choose a WooCommerce status.";
    return;
  }

  await withLoading(async () => {
    try {
      const response = await fetch(
        `/api/trees/${encodeURIComponent(viewTag)}/sold`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: localStorage.getItem("token"),
          },
          body: JSON.stringify({
            saleDate,
            customerFirstName,
            wcStatus,
            insideTasks,
          }),
        },
      );
      if (handleAuthFailure(response)) return;

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        saleMessage.textContent = data.message || "Unable to record this sale.";
        return;
      }

      salePanel.hidden = true;
      saleForm.reset();
      await loadTree();
      viewMessage.classList.add("success-message");
      viewMessage.textContent = `Sale recorded. Position changed to ${data.position}.`;
    } catch {
      saleMessage.textContent = "Unable to connect to the server.";
    }
  });
});

loadTree();
