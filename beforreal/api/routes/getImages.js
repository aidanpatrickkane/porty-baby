const express = require("express");
const router = express.Router();
const clientPromise = require("../../lib/mongoClient");

router.get("/", async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "https://aidanpkane.com");

  try {
    const client = await clientPromise;
    const db = client.db("moodboard");
    const collection = db.collection("images");

    const images = await collection
      .find({})
      .sort({ dateImageAdded: -1 })
      .toArray();

    res.status(200).json(images);
  } catch (err) {
    console.error("Mongo error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

module.exports = router;
