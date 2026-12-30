const searchForm = document.getElementById("position-search-form");
const firstPositionInput = document.getElementById("first-position");
const results = document.getElementById("results");
const message = document.getElementById("position-message");
const newTreeDialog = document.getElementById("new-tree-dialog");
const newTreeForm = document.getElementById("new-tree-form");
const newTreeTagInput = document.getElementById("new-tree-tag");
const newTreePositionInput = document.getElementById("new-tree-position");
const newTreeColourInput = document.getElementById("new-tree-colour");
const newTreeMessage = document.getElementById("new-tree-message");
const cancelNewTreeButton = document.getElementById("cancel-new-tree");

let firstPosition = null;
let rowsByPosition = new Map();
let pendingNewTree = null;

function normaliseTag(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function abbreviateColour(colour) {
  return String(colour || "")
    .trim()
    .split(/\s+/)
    .map((word) => word.slice(0, 3))
    .join(" ");
}

function rowMessage(row) {
  return row.nextElementSibling.querySelector(".position-row-message");
}

function setRowMessage(row, text, isError = false) {
  const output = rowMessage(row);
  output.textContent = text;
  output.classList.toggle("message", isError);
  output.classList.toggle("success-message", Boolean(text) && !isError);

  const messageRow = row.nextElementSibling;
  if (messageRow && messageRow.classList.contains("position-message-row")) {
    messageRow.hidden = !text;
  }
}

function collapseRow(row) {
  row.querySelector(".position-check").checked = false;
  row.querySelector(".position-row-editor").hidden = true;
  row.classList.remove("position-row-expanded");
}

function updateDisplayedRow(position, tag, colour = "") {
  const row = rowsByPosition.get(Number(position));
  if (!row) return;

  row.dataset.currentTag = tag || "";
  row.dataset.currentColour = colour || "";

  row.querySelector(".current-tag").textContent = tag || "";
  row.querySelector(".current-colour").textContent = abbreviateColour(colour);

  setRowMessage(row, "");
  collapseRow(row);
}

function successMessage(result, position) {
  if (result.status === "cleared") {
    return `Moved tag ${result.displacedTag} to position ${position + 70000}. Position ${position} is now vacant.`;
  }
  if (result.status === "created") {
    const moved = result.displacedTag
      ? `Moved tag ${result.displacedTag} to position ${position + 70000}. `
      : "";
    return `${moved}Added tag ${result.tag} at position ${position}.`;
  }
  if (result.status === "reassigned") {
    const moved = result.displacedTag
      ? `Moved tag ${result.displacedTag} to position ${position + 70000}. `
      : "";
    const previous = result.previousPosition
      ? ` Its previous position ${result.previousPosition} is now vacant.`
      : "";
    return `${moved}Moved tag ${result.tag} to position ${position}.${previous}`;
  }
  return "No change needed.";
}

function finishSuccessfulUpdate(result, position, inputTag = "") {
  updateDisplayedRow(position, result.tag || inputTag, result.colour || "");

  if (result.previousPosition && result.previousPosition !== position) {
    updateDisplayedRow(result.previousPosition, "", "");
  }

  const row = rowsByPosition.get(Number(position));
  if (row) setRowMessage(row, successMessage(result, position));
}

function makePositionRow(position, currentTag, currentColour) {
  const row = document.createElement("tr");
  row.dataset.position = String(position);
  row.dataset.currentTag = currentTag || "";
  row.dataset.currentColour = currentColour || "";

  const positionCell = document.createElement("td");
  positionCell.textContent = String(position);

  const tagCell = document.createElement("td");
  tagCell.className = "current-tag";
  tagCell.textContent = currentTag || "";

  const colourCell = document.createElement("td");
  colourCell.className = "current-colour";
  colourCell.textContent = abbreviateColour(currentColour);

  const actionCell = document.createElement("td");
  const checkbox = document.createElement("input");
  checkbox.className = "position-check";
  checkbox.type = "checkbox";
  checkbox.setAttribute("aria-label", `Edit position ${position}`);

  const editor = document.createElement("div");
  editor.className = "position-row-editor";
  editor.hidden = true;

  const inputLabel = document.createElement("label");
  inputLabel.textContent = "Replacement tag";
  const tagInput = document.createElement("input");
  tagInput.type = "text";
  tagInput.autocomplete = "off";
  tagInput.spellcheck = false;
  tagInput.maxLength = 20;
  tagInput.placeholder = "Leave blank to clear";
  inputLabel.appendChild(tagInput);

  const updateButton = document.createElement("button");
  updateButton.type = "button";
  updateButton.textContent = "Update";

  const feedback = document.createElement("span");
  feedback.className = "position-row-message";
  feedback.setAttribute("aria-live", "polite");

  const messageRow = document.createElement("tr");
  messageRow.className = "position-message-row";
  messageRow.hidden = true;

  const messageCell = document.createElement("td");
  messageCell.colSpan = 4;
  messageCell.appendChild(feedback);
  messageRow.appendChild(messageCell);

  editor.append(inputLabel, updateButton);
  actionCell.append(checkbox, editor);
  row.append(actionCell, positionCell, tagCell, colourCell);

  checkbox.addEventListener("change", () => {
    if (!checkbox.checked) {
      editor.hidden = true;
      row.classList.remove("position-row-expanded");
      return;
    }

    if (!localStorage.getItem("token")) {
      checkbox.checked = false;
      window.alert("Please login before using this page.");
      message.textContent = "Please log in to update positions.";
      return;
    }

    message.textContent = "";
    editor.hidden = false;
    row.classList.add("position-row-expanded");
    tagInput.value = "";
    setRowMessage(row, "");
    tagInput.focus();
  });

  async function sendUpdate(tag, colour) {
    const body = {
      tag,
      expectedCurrentTag: row.dataset.currentTag,
    };
    if (colour) body.colour = colour;

    const response = await fetch(`/api/positions/${position}/update`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: localStorage.getItem("token"),
      },
      body: JSON.stringify(body),
    });

    if (handleAuthFailure(response)) return { authFailed: true };
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(
        data.message || "Could not update this position.",
      );
      error.code = data.code;
      throw error;
    }
    return data;
  }

  updateButton.addEventListener("click", async () => {
    if (!localStorage.getItem("token")) {
      window.alert("Please login before using this page.");
      return;
    }

    const tag = normaliseTag(tagInput.value);
    updateButton.disabled = true;
    setRowMessage(row, "Updating…");

    await withLoading(async () => {
      try {
        const result = await sendUpdate(tag);
        if (result.authFailed) return;

        if (result.needsNewTree) {
          row.dataset.currentTag = "";
          row.dataset.currentColour = "";
          row.querySelector(".current-tag").textContent = "";
          row.querySelector(".current-colour").textContent = "";
          pendingNewTree = {
            tag,
            position,
            expectedCurrentTag: "",
            row,
          };
          newTreeTagInput.value = tag;
          newTreePositionInput.value = String(position);
          newTreeColourInput.value = "";
          newTreeMessage.textContent = "";
          const movedMessage = result.displacedTag
            ? `Moved tag ${result.displacedTag} to position ${result.temporaryPosition}. `
            : "";
          setRowMessage(
            row,
            `${movedMessage}Choose the flower colour in Add Tree to finish this update.`,
          );
          newTreeDialog.showModal();
          return;
        }

        finishSuccessfulUpdate(result, position, tag);
      } catch (error) {
        if (error.code === "DUPLICATE_TAG") window.alert(error.message);
        setRowMessage(
          row,
          error.message || "Could not update this position.",
          true,
        );
      } finally {
        updateButton.disabled = false;
      }
    });
  });

  rowsByPosition.set(position, row);

  const rowGroup = document.createDocumentFragment();
  rowGroup.append(row, messageRow);
  return rowGroup;
}

async function showPositions() {
  const requestedStart = Number(firstPositionInput.value);
  results.replaceChildren();
  rowsByPosition = new Map();
  message.textContent = "";

  if (!Number.isInteger(requestedStart) || requestedStart < 100 || requestedStart > 99900) {
    message.textContent = "Enter a whole-number starting position from 100 to 99900.";
    return;
  }

  firstPosition = requestedStart;
  const lastPosition = firstPosition + 99;

  await withLoading(async () => {
    try {
      const response = await fetch(`/api/trees/positions/${firstPosition}/${lastPosition}`);
      const trees = await response.json().catch(() => []);
      if (!response.ok) {
        message.textContent = trees.message || "Could not load positions.";
        return;
      }

      const treeByPosition = new Map(trees.map((tree) => [Number(tree.position), tree]));
      const table = document.createElement("table");
      table.className = "position-table";
      const thead = document.createElement("thead");
      const header = document.createElement("tr");
      ["Edit", "Position", "Current tag number", "Flower colour"].forEach(
        (text) => {
          const cell = document.createElement("th");
          cell.scope = "col";
          cell.textContent = text;
          header.appendChild(cell);
        },
      );
      thead.appendChild(header);

      const tbody = document.createElement("tbody");
      for (let position = firstPosition; position <= lastPosition; position += 1) {
        const tree = treeByPosition.get(position);
        tbody.appendChild(makePositionRow(position, tree ? tree.tag : "", tree ? tree.colour : ""));
      }

      table.append(thead, tbody);
      results.appendChild(table);
    } catch {
      message.textContent = "Unable to connect to the server.";
    }
  });
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  showPositions();
});

newTreeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!pendingNewTree) return;

  const colour = newTreeColourInput.value;
  if (!colour) {
    newTreeMessage.textContent = "Choose a flower colour, or choose Unknown if you are not sure.";
    return;
  }

  const pending = pendingNewTree;
  const submitButton = newTreeForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  newTreeMessage.textContent = "Adding tree…";

  await withLoading(async () => {
    try {
      const response = await fetch(`/api/positions/${pending.position}/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: localStorage.getItem("token"),
        },
        body: JSON.stringify({
          tag: pending.tag,
          colour,
          expectedCurrentTag: pending.expectedCurrentTag,
        }),
      });
      if (handleAuthFailure(response)) return;

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Could not add this tree.");
      }
      if (data.needsNewTree) {
        throw new Error("The new tag could not be created. Check the tag and try again.");
      }

      finishSuccessfulUpdate(data, pending.position, pending.tag);
      newTreeDialog.close();
      pendingNewTree = null;
      newTreeForm.reset();
    } catch (error) {
      newTreeMessage.textContent = error.message || "Could not add this tree.";
      setRowMessage(pending.row, error.message || "Could not add this tree.", true);
    } finally {
      submitButton.disabled = false;
    }
  });
});

cancelNewTreeButton.addEventListener("click", () => {
  if (pendingNewTree) setRowMessage(pendingNewTree.row, "");
  newTreeDialog.close();
  newTreeForm.reset();
  newTreeMessage.textContent = "";
  pendingNewTree = null;
});
