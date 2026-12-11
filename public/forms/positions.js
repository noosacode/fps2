const findButton = document.getElementById("findButton");
const firstPosition = document.getElementById("firstPosition");
const results = document.getElementById("results");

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
    const response = await fetch(`/api/trees/positions/${start}/${end}`, {
      headers: {
        Authorization: token,
      },
    });

    const trees = await response.json();

    const treeMap = new Map(trees.map((t) => [t.position, t]));

    const rows = [];
    for (let pos = start; pos <= end; pos++) {
      const tree = treeMap.get(pos);
      rows.push(
        tree
          ? `
            <tr>
                <td>${tree.position}</td>
                <td>${tree.tag}</td>
                <td>${tree.colour}</td>
                <td><input type="checkbox" data-tag="${tree.tag}" data-position="${tree.position}"></td>
            </tr>`
          : `
            <tr>
                <td>${pos}</td>
                <td></td>
                <td></td>
                <td></td>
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
          <th>Flower colour</th>
          <th>Moved</th>
        </tr>
        ${rows.join("")}
      </table>
    `;
  });

  const saveButton = document.getElementById("saveButton");
  saveButton.addEventListener("click", async function () {
    await withLoading(async () => {
      const checked = document.querySelectorAll(
        'input[type="checkbox"]:checked',
      );

      const token = localStorage.getItem("token");

      if (!token) {
        alert("Please login before submitting.");
        return;
      }

      if (checked.length === 0) {
        alert("Please select at least one tree.");
        return;
      }

      for (const checkbox of checked) {
        const tag = checkbox.dataset.tag;
        const position = Number(checkbox.dataset.position);
        const newPosition = position < 70000 ? position + 70000 : position;

        const response = await fetch(`/api/trees/${tag}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: localStorage.getItem("token"),
          },
          body: JSON.stringify({
            position: newPosition,
          }),
        });

        if (handleAuthFailure(response)) return;

        const savedTree = await response.json();
      }

      findButton.click();
    });
  });
});
