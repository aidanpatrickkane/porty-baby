import { v2 as cloudinary } from 'cloudinary';
const express = require("express");
const router = express.Router();
const clientPromise = require("../../lib/mongoClient");

router.post("/", async (req, res) => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });

  const {
    imageUrl,
    dateImageAdded,
    type,
    pageUrl,
    textContent,     // ← new
    pageTitle        // ← optional
  } = req.body;

  // Validation per type
  if (!dateImageAdded || !type) {
    return res.status(400).json({ error: "Missing fields" });
  }
  if (type === "text" && !textContent) {
    return res.status(400).json({ error: "Missing textContent" });
  }
  if (type !== "text" && !imageUrl) {
    return res.status(400).json({ error: "Missing imageUrl" });
  }

  try {
    const isYouTube = /youtube\.com|youtu\.be/.test(imageUrl || "");
    const isX       = /(?:x|twitter)\.com/.test(imageUrl || "");
    const isShot    = type === "screenshot";

    let finalUrl = imageUrl || null;

    if (type === "youtube" && finalUrl) {
      const idMatch = (finalUrl.match(/(?:v=|\/shorts\/|youtu\.be\/)([\w-]{11})/) || [])[1];
      if (idMatch) {
        finalUrl = `https://www.youtube.com/embed/${idMatch}`;
      }
    }

    // Only upload remote media (not data URIs, not YouTube/X, not screenshots, not text)
    if (type !== "text" && finalUrl && !isYouTube && !isX && !isShot) {
      const isVideo = finalUrl.endsWith(".mp4");
      const upload  = await cloudinary.uploader.upload(finalUrl, {
        folder: "images_for_apk",
        resource_type: isVideo ? "video" : "image"
      });
      finalUrl = upload.secure_url;
    }

    const db = (await clientPromise).db("moodboard");
    const doc = {
      type,
      dateImageAdded,
      pageUrl: pageUrl || null,
      pageTitle: pageTitle || null
    };

    if (type === "text") {
      doc.textContent = textContent;
    } else {
      doc.imageUrl = finalUrl;
    }

    const out = await db.collection("images").insertOne(doc);
    return res.status(200).json({ id: out.insertedId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;

