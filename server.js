require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const FrangipaniTree = require("./backend/models/FrangipaniTree");
const Fp2Event = require("./backend/models/Fp2Event");
const ColourPriority = require("./backend/models/ColourPriority");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const User = require("./backend/models/User");
const auth = require("./backend/middleware/auth");

const app = express();
app.use(express.json());

const taskRoutes = require("./backend/routes/tasks");
app.use("/api/tasks", taskRoutes);

const treeFields = [
  "tag",
  "position",
  "colour",
  "wcStatus",
  "wcLastChanged",
  "sellScore",
  "rootsScore",
  "shapeScore",
  "foliageScore",
  "bagSize",
  "price",
  "photoQuality",
  "bestPhotoDate",
  "recentPhotoDate",
  "transportSize",
  "relativeSize",
  "soilPercent",
  "dateAdded",
  "saleDate",
  "notes",
  "outsideTasks",
  "insideTasks",
  "bentTrunk",
  "cutoffBranch",
  "fertilize",
  "flowerColourUnknown",
  "fruitSpottingBug",
  "gatherStats",
  "getPhoto",
  "health",
  "ingroundRoots",
  "leafProblem",
  "lichen",
  "lowSoil",
  "prune",
  "rootsStrength",
  "rust",
  "skinnyShape",
  "shapeUnbalanced",
  "smallSize",
  "softBranch",
  "stringed",
  "sunburnt",
  "tipDamage",
  "unbalancedShape",
  "upsize",
  "whiteScale",
];
const dateFields = new Set([
  "wcLastChanged",
  "bestPhotoDate",
  "recentPhotoDate",
  "dateAdded",
  "saleDate",
]);

function eventValue(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return value === undefined ? null : value;
}

function valuesMatch(field, first, second) {
  const firstValue = eventValue(first);
  const secondValue = eventValue(second);

  if (dateFields.has(field) && typeof firstValue === "string" && typeof secondValue === "string") {
    const firstDate = Date.parse(firstValue);
    const secondDate = Date.parse(secondValue);
    if (!Number.isNaN(firstDate) && !Number.isNaN(secondDate)) {
      return firstDate === secondDate;
    }
  }

  return firstValue === secondValue;
}

function changedFields(before, after) {
  return treeFields
    .filter((field) => !valuesMatch(field, before[field], after[field]))
    .map((field) => ({
      field,
      previousValue: eventValue(before[field]),
      newValue: eventValue(after[field]),
    }));
}

async function writeJournalEvent({ tag, eventType, username, changes }) {
  if (changes.length === 0) {
    return;
  }

  await Fp2Event.create({ tag, eventType, username, changes });
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("Mongoose connected");
  })
  .catch((error) => {
    console.log("MongoDB connection failed");
    console.log(error.message);
  });

app.use(express.static("public"));

const FrangipaniTrees = require("./backend/models/FrangipaniTree");

app.get("/api/trees/turnon", async (req, res) => {
    try {
      const items = await FrangipaniTree.find({
        wcStatus: {
          $in: ["off", "0", "Never added to WC"],
        },
        sellScore: { $gte: 7 },
      });

      res.json(items);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
});

app.get("/api/trees/turnoff", async (req, res) => {
  try {
    const items = await FrangipaniTree.find({
      wcStatus: "on",
      sellScore: { $lt: 7 },
    }).sort({ sellScore: -1 });

    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/summary/colours", async (req, res) => {
  try {
    const colours = await FrangipaniTree.aggregate([
      {
        $group: {
          _id: "$colour",

          nursery: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$position", 100] },
                    { $lte: ["$position", 6999] },
                  ],
                },
                1,
                0,
              ],
            },
          },

          published: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$position", 100] },
                    { $lte: ["$position", 6999] },
                    { $eq: ["$wcStatus", "on"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $sort: {
          nursery: -1,
          published: 1,
          _id: 1,
        },
      },
    ]);

    app.get("/api/summary/colours/:colour/sizes", async (req, res) => {
      try {
        const sizeCounts = await FrangipaniTree.aggregate([
          {
            $match: {
              colour: req.params.colour,
              position: { $gte: 100, $lte: 6999 },
            },
          },
          {
            $group: {
              _id: "$bagSize",
              nursery: { $sum: 1 },
              published: {
                $sum: {
                  $cond: [{ $eq: ["$wcStatus", "on"] }, 1, 0],
                },
              },
            },
          },
        ]);

        const sizeOrder = [
          "0",
          "2",
          "20",
          "25",
          "35",
          "45",
          "75",
          "100",
          "150",
          "200",
          "250",
          "300",
          "350",
          "400",
          "500",
        ];

        const sizeMap = new Map();

        sizeOrder.forEach((size) => {
          sizeMap.set(size, {
            size,
            nursery: 0,
            published: 0,
          });
        });

        sizeCounts.forEach((item) => {
          let size = String(item._id ?? "0");

          if (size === "Not recorded yet") {
            size = "0";
          }

          if (sizeMap.has(size)) {
            sizeMap.set(size, {
              size,
              nursery: item.nursery,
              published: item.published,
            });
          } else {
            // Preserve any unexpected sizes rather than losing their counts.
            sizeMap.set(size, {
              size,
              nursery: item.nursery,
              published: item.published,
            });
          }
        });

        res.json({
          colour: req.params.colour,
          sizes: [...sizeMap.values()],
        });
      } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to load colour size summary" });
      }
    });

    const priorities = await ColourPriority.find();

    const priorityMap = {};

    priorities.forEach((item) => {
      priorityMap[item.colour] = item.priority;
    });

    const summary = colours.map((item) => ({
      ...item,
      priority: priorityMap[item._id] ?? 0,
    }));

    res.json(summary);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load colour summary" });
  }
});


app.put("/api/summary/colours/:colour", auth, async (req, res) => {
  try {
    const priority = Number(req.body.priority);

    if (!Number.isInteger(priority) || priority < 0 || priority > 100) {
      return res
        .status(400)
        .json({ error: "Priority must be a whole number from 0 to 100" });
    }

    const result = await ColourPriority.findOneAndUpdate(
      { colour: req.params.colour },
      { priority },
      { returnDocument: "after", upsert: true, runValidators: true },
    );

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to save priority" });
  }
});

app.post("/register", async (req, res) => {
  try {
    const { username, password } = req.body;

    // hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // create user
    const user = new User({
      username,
      password: hashedPassword,
    });

    await user.save();
    res.send("User registered");
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    // find the user
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).send("Invalid username or password");
    }

    // compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).send("Invalid username or password");
    }

    // create JWT token
    const token = jwt.sign(
      { id: user._id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: "5h" },
    );

    res.json({ token });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get("/", function (req, res) {
  res.sendFile(__dirname + "/public/index.html");
});

app.get("/api/trees/cleanup-notes", auth, async (req, res) => {
  try {
    const startPosition = Number(req.query.start) || 0;

const tree = await FrangipaniTree.findOne({
  position: { $gte: startPosition },
  notes: { $nin: [null, ""] },
}).sort({ position: 1 });

    res.json(tree);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/trees/cleanup-notes/:tag", auth, async (req, res) => {
  try {
    const tree = await FrangipaniTree.findOne({ tag: req.params.tag });

    if (!tree) {
      return res.status(404).json({
        message: "Tree not found.",
      });
    }

    const allowedFields = [
      "notes",
      "outsideTasks",
      "insideTasks",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        tree[field] = req.body[field];
      }
    });

    await tree.save();

    res.json(tree);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});


app.get("/api/trees/duplicates", auth, async function (req, res) {
  try {
    // Find tags that appear more than once.
    const duplicateTagGroups = await FrangipaniTree.aggregate([
      {
        $group: {
          _id: "$tag",
          count: { $sum: 1 },
        },
      },
      {
        $match: {
          count: { $gt: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    const duplicateTags = duplicateTagGroups.map((group) => group._id);

    // Find positions that appear more than once.
    const duplicatePositionGroups = await FrangipaniTree.aggregate([
      {
        $match: {
          position: { $lt: 9000 },
        },
      },
      {
        $group: {
          _id: "$position",
          count: { $sum: 1 },
        },
      },
      {
        $match: {
          count: { $gt: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    const duplicatePositions = duplicatePositionGroups.map(
      (group) => group._id,
    );

    // Retrieve all tree records belonging to those duplicates.
    const [tagTrees, positionTrees] = await Promise.all([
      FrangipaniTree.find({
        tag: { $in: duplicateTags },
      }).sort({ tag: 1, position: 1 }),

      FrangipaniTree.find({
        position: { $in: duplicatePositions },
      }).sort({ position: 1, tag: 1 }),
    ]);

    res.json({
      duplicateTags: tagTrees,
      duplicatePositions: positionTrees,
    });
  } catch (error) {
    console.error("Duplicate check error:", error);
    res.status(500).json({
      message: "Could not load duplicate records.",
    });
  }
});

app.get("/api/trees/:tag", async function (req, res) {
  const tree = await FrangipaniTree.findOne({
    tag: req.params.tag,
  });

  if (!tree) {
    return res.status(404).json({
      message: "Tree not found.",
    });
  }

  res.json(tree);
});

app.get("/api/trees/positions/:first/:last", async function (req, res) {
  const trees = await FrangipaniTree.find({
    position: {
      $gte: Number(req.params.first),
      $lte: Number(req.params.last),
    },
  }).sort({ position: 1 });

  res.json(trees);
});

app.get("/api/sales-list", async function (req, res) {
  const trees = await FrangipaniTree.find().sort({ position: 1 });

  res.json(trees);
});

app.post("/api/trees/fill-positions", auth, async (req, res) => {
  try {
    const { entries } = req.body;

    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({
        message: "No position entries supplied.",
      });
    }

    const results = [];
    const seenTags = new Set();
    const seenPositions = new Set();

    for (const entry of entries) {
      const tag = String(entry.tag).trim();
      const position = Number(entry.position);

      // Check for a repeated tag
      if (seenTags.has(tag)) {
        results.push({
          tag,
          position,
          status: "rejected",
          reason: "Tag entered more than once.",
        });
        continue;
      }

      seenTags.add(tag);

      // Check for a repeated destination
      if (seenPositions.has(position)) {
        results.push({
          tag,
          position,
          status: "rejected",
          reason: "Position entered more than once.",
        });
        continue;
      }

      seenPositions.add(position);

      // Check that the tag exists
      const tree = await FrangipaniTree.findOne({ tag });

      if (!tree) {
        results.push({
          tag,
          position,
          status: "rejected",
          reason: "Tag not found in database.",
        });
        continue;
      }

      // Check that the destination is still vacant
      const occupied = await FrangipaniTree.findOne({ position });

      if (occupied) {
        results.push({
          tag,
          position,
          status: "rejected",
          reason: "Destination position is no longer vacant.",
        });
        continue;
      }

      // Update the tree's position
      const before = tree.toObject();
      tree.position = position;

      await tree.validate();

      const changes = changedFields(before, tree.toObject());

      if (changes.length > 0) {
        await tree.save();

        await writeJournalEvent({
          tag: tree.tag,
          eventType: "updated",
          username: req.user.username,
          changes,
        });
      }

      results.push({
        tag,
        position,
        status: "saved",
      });
    }

    res.json({ results });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.get("/api/trees/position/:position", auth, async (req, res) => {
  try {
    const tree = await FrangipaniTree.findOne({
      position: Number(req.params.position),
    });

    res.json(tree);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/trees/:tag", auth, async function (req, res) {
  try {
    const tree = await FrangipaniTree.findOne({ tag: req.params.tag });

    if (!tree) {
      return res.status(404).json({
        message: "Tree not found.",
      });
    }

    const before = tree.toObject();
    const updates = Object.fromEntries(
      Object.entries(req.body).filter(
        ([field, value]) => treeFields.includes(field) && field !== "tag" && value !== undefined,
      ),
    );

    if (req.body.clearRecentPhotoDate === true) {
      updates.recentPhotoDate = null;
    }

    if (req.body.clearBestPhotoDate === true) {
      updates.bestPhotoDate = null;
    }

    if (req.body.clearWcLastChanged === true) {
      updates.wcLastChanged = null;
    }

    tree.set(updates);
    await tree.validate();
    const changes = changedFields(before, tree.toObject());

    if (changes.length > 0) {
      await tree.save();
      await writeJournalEvent({
        tag: tree.tag,
        eventType: "updated",
        username: req.user.username,
        changes,
      });
    }

    res.json(tree);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.post("/api/trees/:tag/reset", auth, async (req, res) => {
  try {
    const tree = await FrangipaniTree.findOne({ tag: req.params.tag });

    if (!tree) {
      return res.status(404).json({ message: "Tree not found." });
    }

    const before = tree.toObject();
    const featureFields = [
      "bentTrunk",
      "cutoffBranch",
      "fertilize",
      "flowerColourUnknown",
      "fruitSpottingBug",
      "gatherStats",
      "getPhoto",
      "health",
      "ingroundRoots",
      "leafProblem",
      "lichen",
      "lowSoil",
      "prune",
      "rootsStrength",
      "rust",
      "skinnyShape",
      "shapeUnbalanced",
      "smallSize",
      "softBranch",
      "stringed",
      "sunburnt",
      "tipDamage",
      "unbalancedShape",
      "upsize",
      "whiteScale",
    ];
    const resetValues = {
      position: 0,
      colour: "Not recorded yet",
      wcStatus: "Never added to WC",
      wcLastChanged: null,
      sellScore: 0,
      bagSize: "Not recorded yet",
      price: null,
      photoQuality: null,
      bestPhotoDate: null,
      recentPhotoDate: null,
      saleDate: null,
      transportSize: "Not recorded yet",
      relativeSize: "Not recorded yet",
      soilPercent: null,
      dateAdded: new Date(),
      notes: "",
      outsideTasks: "",
      insideTasks: "",
      ...Object.fromEntries(featureFields.map((field) => [field, null])),
    };

    tree.set(resetValues);
    await tree.validate();
    const changes = changedFields(before, tree.toObject());
    await tree.save();

    // Reset is always a meaningful history boundary, even if the record was blank.
    await Fp2Event.create({
      tag: tree.tag,
      eventType: "reset",
      username: req.user.username,
      changes,
    });

    res.json(tree);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.post("/api/trees/:tag/sold", auth, async (req, res) => {
  try {
    const customerFirstName = String(req.body.customerFirstName || "").trim();
    const saleDateText = String(req.body.saleDate || "").trim();
    const allowedStatuses = new Set(["sold - on", "sold - off", "sold - Never added"]);
    const wcStatus = String(req.body.wcStatus || "");

    if (!customerFirstName) {
      return res.status(400).json({ message: "Enter the customer’s first name." });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDateText)) {
      return res.status(400).json({ message: "Choose a valid sale date." });
    }

    const saleDate = new Date(`${saleDateText}T00:00:00.000Z`);
    if (Number.isNaN(saleDate.getTime()) || saleDate.toISOString().slice(0, 10) !== saleDateText) {
      return res.status(400).json({ message: "Choose a valid sale date." });
    }

    if (!allowedStatuses.has(wcStatus)) {
      return res.status(400).json({ message: "Choose a WooCommerce status for this sale." });
    }

    const tree = await FrangipaniTree.findOne({ tag: req.params.tag });
    if (!tree) {
      return res.status(404).json({ message: "Tree not found." });
    }

    console.log("SOLD CHECK:", {
      tag: tree.tag,
      position: tree.position,
      positionType: typeof tree.position,
      wcStatus: tree.wcStatus,
    });

    if (String(tree.wcStatus || "").toLowerCase().startsWith("sold -") || tree.position >= 90000) {
      return res.status(409).json({ message: "This tree already appears to be sold. Check its current status and position." });
    }

    const monthCode = String.fromCharCode("A".charCodeAt(0) + saleDate.getUTCMonth());
    const saleNote = `${String(saleDate.getUTCFullYear()).slice(-2)}${monthCode} sold ${customerFirstName}`;
    const currentNotes = String(tree.notes || "").trim();
    const notes = ["No notes", "Not recorded yet"].includes(currentNotes)
      ? saleNote
      : currentNotes
        ? `${currentNotes}\n${saleNote}`
        : saleNote;

    const before = tree.toObject();
    tree.set({
      saleDate,
      notes,
      wcStatus,
      position: (Number(tree.position || 0) % 10000) + 90000,
    });
    await tree.validate();
    const changes = changedFields(before, tree.toObject());
    await tree.save();
    await writeJournalEvent({
      tag: tree.tag,
      eventType: "sold",
      username: req.user.username,
      changes,
    });

    res.json(tree);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.get("/api/history-search", auth, async function (req, res) {
  try {
    const { from, to, username, field, newValue } = req.query;

    if (!from || !to) {
      return res.status(400).json({
        message: "From and To dates are required.",
      });
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);

    if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
      return res.status(400).json({
        message: "Invalid date range.",
      });
    }

    const eventFilter = {
      occurredAt: {
        $gte: fromDate,
        $lte: toDate,
      },
    };

    if (username) {
      eventFilter.username = username;
    }

    if (field || newValue) {
      const changeFilter = {};

      if (field) {
        changeFilter.field = field;
      }

      if (newValue !== undefined && newValue !== "") {
        changeFilter.newValue = newValue;
      }

      eventFilter.changes = {
        $elemMatch: changeFilter,
      };
    }

    const events = await Fp2Event.find(eventFilter)
      .sort({ occurredAt: 1 })
      .lean();

    const results = [];

    for (const event of events) {
      const matchingChanges = event.changes.filter((change) => {
        if (field && change.field !== field) {
          return false;
        }

        if (
          newValue !== undefined &&
          newValue !== "" &&
          String(change.newValue) !== String(newValue)
        ) {
          return false;
        }

        return true;
      });

      if (matchingChanges.length === 0) {
        continue;
      }

      const tree = await FrangipaniTree.findOne({
        tag: event.tag,
      }).lean();

      for (const change of matchingChanges) {
        results.push({
          occurredAt: event.occurredAt,
          tag: event.tag,
          username: event.username || "",
          field: change.field,
          previousValue: change.previousValue,
          newValue: change.newValue,
          colour: tree ? tree.colour : "",
          bagSize: tree ? tree.bagSize : "",
          price: tree ? tree.price : "",
          transportSize: tree ? tree.transportSize : "",
        });
      }
    }

    res.json({ results });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to search history.",
    });
  }
});

app.delete("/api/trees/:tag", auth, async (req, res) => {
  try {
    const tree = await FrangipaniTree.findOneAndDelete({
      tag: req.params.tag,
    });

    if (!tree) {
      return res.status(404).json({ message: "Tree not found." });
    }

    res.json({ message: "Tree deleted." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/events/:tag", async function (req, res) {
  const tree = await FrangipaniTree.findOne({
    tag: req.params.tag,
  });

  const events = await Fp2Event.find({
    tag: req.params.tag,
  }).sort({ occurredAt: -1 });

  res.json({
    colour: tree ? tree.colour : "",
    events: events,
  });
});

app.delete("/api/events/:tag/:eventId", auth, async function (req, res) {
  try {
    const result = await Fp2Event.deleteOne({
      _id: req.params.eventId,
      tag: req.params.tag,
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        error: "History entry not found",
      });
    }

    res.json({ message: "History entry deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Failed to delete history entry",
    });
  }
});

app.post("/api/trees", auth, async function (req, res) {
  try {
    const tree = new FrangipaniTree(req.body);
    await tree.save();

    await writeJournalEvent({
      tag: tree.tag,
      eventType: "created",
      username: req.user.username,
      changes: changedFields({}, tree.toObject()),
    });

    res.status(201).json(tree);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

if (require.main === module) {
  app.listen(3000, function () {
    console.log("Server running on http://localhost:3000");
  });
}

module.exports = app;
