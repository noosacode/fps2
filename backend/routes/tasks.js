const express = require("express");
const router = express.Router();
const FrangipaniTree = require("../models/FrangipaniTree"); // adjust path
const auth = require("../middleware/auth"); // adjust path

router.get("/outside", async (req, res) => {
  try {
    const tally = await FrangipaniTree.aggregate([
      {
        $match: {
          outsideTasks: { $nin: [null, "", "Up to date"] },
        },
      },
      {
        $group: {
          _id: "$outsideTasks",
          count: { $sum: 1 },
          onCount: { $sum: { $cond: [{ $eq: ["$wcStatus", "on"] }, 1, 0] } },
        },
      },
      { $sort: { count: -1 } },
      { $project: { _id: 0, task: "$_id", count: 1, onCount: 1 } },
    ]);
    res.json(tally);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/outside/:taskName", async (req, res) => {
  try {
    const trees = await FrangipaniTree.find(
      { outsideTasks: req.params.taskName },
      { _id: 0, tag: 1, position: 1, colour: 1, wcStatus: 1 },
    ).sort({ position: 1 });

    res.json(trees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// The below list is made of of outside tasks from edit-tree.html

router.get("/outside-data-gathering", async (req, res) => {
  try {
    const observationTasks = [
      "Check bag size",
      "Check colour tag",
      "Check number tag",
      "Check position",
      "Check root strength",
      "Check sell score",
      "Check soil level",
      "Check transport height",
      "Check value",
      "Get Stats",
      "Get flower photo",      
      "Get photo",
      "Get photo - replace old one",
      "Get photo - target 6",
      "Get photo - target 7",
      "Get photo - target 8",
    ];

    const trees = await FrangipaniTree.find(
      { outsideTasks: { $in: observationTasks } },
      {
        _id: 0,
        tag: 1,
        position: 1,
        colour: 1,
        outsideTasks: 1,
      },
    ).sort({ position: 1 });

    res.json(trees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/inside", async (req, res) => {
  try {
    const tally = await FrangipaniTree.aggregate([
      {
        $match: {
          insideTasks: { $nin: [null, "", "Up to date"] },
        },
      },
      {
        $group: {
          _id: "$insideTasks",
          count: { $sum: 1 },
          onCount: { $sum: { $cond: [{ $eq: ["$wcStatus", "on"] }, 1, 0] } },
        },
      },
      { $sort: { count: -1 } },
      { $project: { _id: 0, task: "$_id", count: 1, onCount: 1 } },
    ]);
    res.json(tally);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/inside/:taskName", async (req, res) => {
  try {
    const trees = await FrangipaniTree.find(
      { insideTasks: req.params.taskName },
      { _id: 0, tag: 1, position: 1, colour: 1, wcStatus: 1 },
    ).sort({ position: 1 });

    res.json(trees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
