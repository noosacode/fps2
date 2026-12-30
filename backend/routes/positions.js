const express = require("express");
const mongoose = require("mongoose");
const FrangipaniTree = require("../models/FrangipaniTree");
const Fp2Event = require("../models/Fp2Event");
const auth = require("../middleware/auth");

const router = express.Router();

function makeError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function normaliseTag(value) {
  return String(value || "").trim();
}

function sameTag(first, second) {
  return normaliseTag(first).toLocaleLowerCase() === normaliseTag(second).toLocaleLowerCase();
}

async function recordPositionChange({ tree, previousPosition, newPosition, username, session }) {
  tree.position = newPosition;
  await tree.validate();
  await tree.save({ session });

  await Fp2Event.create(
    [
      {
        tag: tree.tag,
        eventType: "updated",
        username,
        changes: [
          {
            field: "position",
            previousValue: previousPosition,
            newValue: newPosition,
          },
        ],
      },
    ],
    { session },
  );
}

router.post("/:position/update", auth, async (req, res) => {
  const position = Number(req.params.position);
  const tag = normaliseTag(req.body.tag);
  const colour = String(req.body.colour || "").trim();
  const hasExpectedCurrentTag = Object.prototype.hasOwnProperty.call(
    req.body,
    "expectedCurrentTag",
  );
  const expectedCurrentTag = normaliseTag(req.body.expectedCurrentTag);

  if (!Number.isInteger(position) || position < 100 || position > 99999) {
    return res.status(400).json({ message: "Position must be a whole number from 100 to 99999." });
  }

  if (tag.length > 40) {
    return res.status(400).json({ message: "Tag numbers must be 40 characters or fewer." });
  }

  if (colour && !tag) {
    return res.status(400).json({ message: "A flower colour can only be saved with a tag number." });
  }

  let result;
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const currentTrees = await FrangipaniTree.find({ position })
        .limit(2)
        .session(session);
      if (currentTrees.length > 1) {
        throw makeError(409, `More than one tree is assigned to position ${position}. Resolve the duplicate before changing it.`);
      }

      const currentTree = currentTrees[0] || null;
      const currentTag = normaliseTag(currentTree?.tag);
      if (hasExpectedCurrentTag && !sameTag(currentTag, expectedCurrentTag)) {
        throw makeError(409, `Position ${position} changed since the list was loaded. Refresh the positions list and try again.`);
      }

      if (!tag) {
        if (!currentTree) {
          result = { status: "unchanged", position, tag: "" };
          return;
        }

        const temporaryPosition = position + 70000;
        const temporaryTree = await FrangipaniTree.findOne({ position: temporaryPosition }).session(session);
        if (temporaryTree && String(temporaryTree._id) !== String(currentTree._id)) {
          throw makeError(409, `Temporary position ${temporaryPosition} is already occupied. Nothing was changed.`);
        }

        await recordPositionChange({
          tree: currentTree,
          previousPosition: position,
          newPosition: temporaryPosition,
          username: req.user.username,
          session,
        });
        result = {
          status: "cleared",
          position,
          tag: "",
          displacedTag: currentTree.tag,
          temporaryPosition,
        };
        return;
      }

      const matchingTrees = await FrangipaniTree.find({ tag }).collation({ locale: "en", strength: 2 }).limit(2).session(session);
      if (matchingTrees.length > 1) {
        throw makeError(
          409,
          `You can't move tag number ${tag} because it exists twice. Resolve the duplicate before assigning it.`,
          "DUPLICATE_TAG",
        );
      }

      const incomingTree = matchingTrees[0] || null;
      if (incomingTree && currentTree && String(incomingTree._id) === String(currentTree._id)) {
        result = { status: "unchanged", position, tag };
        return;
      }

      if (!incomingTree && !colour) {
        const temporaryPosition = position + 70000;
        if (currentTree) {
          const temporaryTree = await FrangipaniTree.findOne({ position: temporaryPosition }).session(session);
          if (temporaryTree && String(temporaryTree._id) !== String(currentTree._id)) {
            throw makeError(409, `Temporary position ${temporaryPosition} is already occupied. Nothing was changed.`);
          }
          await recordPositionChange({
            tree: currentTree,
            previousPosition: position,
            newPosition: temporaryPosition,
            username: req.user.username,
            session,
          });
        }
        result = {
          needsNewTree: true,
          position,
          tag,
          displacedTag: currentTree?.tag || "",
          temporaryPosition: currentTree ? temporaryPosition : null,
        };
        return;
      }

      const temporaryPosition = position + 70000;
      if (currentTree) {
        const temporaryTree = await FrangipaniTree.findOne({ position: temporaryPosition }).session(session);
        if (temporaryTree && String(temporaryTree._id) !== String(currentTree._id)) {
          throw makeError(409, `Temporary position ${temporaryPosition} is already occupied. Nothing was changed.`);
        }
        if (incomingTree && incomingTree.position === temporaryPosition) {
          throw makeError(409, `Tag ${tag} is already at temporary position ${temporaryPosition}, which is needed for the current tree. Nothing was changed.`);
        }
      }

      if (!incomingTree) {
        if (!colour) {
          throw makeError(400, "Choose a flower colour, or choose Unknown if you are not sure.");
        }

        const newTree = new FrangipaniTree({ tag, position, colour });
        await newTree.validate();

        if (currentTree) {
          await recordPositionChange({
            tree: currentTree,
            previousPosition: position,
            newPosition: temporaryPosition,
            username: req.user.username,
            session,
          });
        }

        await newTree.save({ session });
        await Fp2Event.create(
          [
            {
              tag,
              eventType: "created",
              username: req.user.username,
              changes: [
                { field: "tag", previousValue: null, newValue: tag },
                { field: "position", previousValue: null, newValue: position },
                { field: "colour", previousValue: null, newValue: colour },
              ],
            },
          ],
          { session },
        );

        result = {
          status: "created",
          position,
          tag,
          colour,
          displacedTag: currentTree?.tag || "",
          temporaryPosition: currentTree ? temporaryPosition : null,
        };
        return;
      }

      const previousPosition = incomingTree.position;
      if (currentTree) {
        await recordPositionChange({
          tree: currentTree,
          previousPosition: position,
          newPosition: temporaryPosition,
          username: req.user.username,
          session,
        });
      }

      await recordPositionChange({
        tree: incomingTree,
        previousPosition,
        newPosition: position,
        username: req.user.username,
        session,
      });

      result = {
        status: "reassigned",
        position,
        tag,
        colour: incomingTree.colour,
        previousPosition,
        displacedTag: currentTree?.tag || "",
        temporaryPosition: currentTree ? temporaryPosition : null,
      };
    });

    return res.json(result);
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.message || "Could not update this position.",
      code: error.code || "POSITION_UPDATE_FAILED",
    });
  } finally {
    await session.endSession();
  }
});

module.exports = router;
