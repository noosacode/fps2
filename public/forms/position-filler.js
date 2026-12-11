const findButton = document.getElementById("findButton");
const firstPosition = document.getElementById("firstPosition");
const results = document.getElementById("results");

// Allow Enter to find positions
firstPosition.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    findButton.click();
  }
});

findButton.addEventListener("click", async () => {
  const first = firstPosition.value;

  if (!first) {
    alert("Please enter a starting position.");
    return;
  }

  if (!/^\d+$/.test(first) || Number(first) < 100 || Number(first) > 99999) {
    alert("Please enter a starting position between 100 and 99999.");
    return;
  }

  const start = Number(first);
  const end = start + 99;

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
      alert("Could not load positions.");
      return;
    }

    const trees = await response.json();

    // Create a map of occupied positions
    const treeMap = new Map(trees.map((tree) => [tree.position, tree]));

    // Build all 100 rows
    const rows = [];

    for (let pos = start; pos <= end; pos++) {
      const tree = treeMap.get(pos);

      rows.push(
        tree
          ? `
            <tr>
                <td>${tree.position}</td>
                <td>${tree.tag}</td>
                <td>${tree.colour || ""}</td>
                <td></td>
            </tr>`
          : `
            <tr>
                <td>${pos}</td>
                <td></td>
                <td></td>
                <td>
                    <input
                        type="text"
                        class="new-tag"
                        data-position="${pos}"
                        placeholder="Enter tag number"
                    >
                </td>
            </tr>`,
      );
    }

    results.innerHTML = `
      <div class="save-area">
        <button id="saveButton">Submit</button>
      </div>

      <table border="1">
        <tr>
          <th>Position</th>
          <th>Tag</th>
          <th>Flower Colour</th>
          <th>New Tag Number</th>
        </tr>
        ${rows.join("")}
      </table>
    `;

    // Submit entered tags
    const saveButton = document.getElementById("saveButton");

    saveButton.addEventListener("click", async () => {
      const entries = [...document.querySelectorAll(".new-tag")]
        .map((input) => ({
          position: Number(input.dataset.position),
          tag: input.value.trim(),
        }))
        .filter((entry) => entry.tag !== "");

      if (entries.length === 0) {
        alert("Please enter at least one tag number.");
        return;
      }

      await withLoading(async () => {
        const token = localStorage.getItem("token");

        if (!token) {
          alert("Please login before submitting.");
          return;
        }

        const response = await fetch("/api/trees/fill-positions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: token,
          },
          body: JSON.stringify({ entries }),
        });

        if (handleAuthFailure(response)) return;

        const data = await response.json();

        if (!response.ok) {
          alert(data.message || "Could not save positions.");
          return;
        }

        const saved = data.results.filter((item) => item.status === "saved");

        const rejected = data.results.filter(
          (item) => item.status === "rejected",
        );

        let message = `${saved.length} position(s) successfully filled.`;

        if (rejected.length > 0) {
          message += "\n\nNot saved:";

          rejected.forEach((item) => {
            message += `\nTag ${item.tag} – ${item.reason}`;
          });
        }

        alert(message);
      });

      findButton.click();
      });
  });
});