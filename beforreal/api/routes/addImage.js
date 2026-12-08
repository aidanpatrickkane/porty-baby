import { v2 as cloudinary } from 'cloudinary';
const express = require("express");
const router = express.Router();
const clientPromise = require("../../lib/mongoClient");
const { FPS, cropStep, deliveryUrls, isRecordingPublicId } = require("../../lib/recordings");

// Coerce an optional numeric field from the client, dropping junk.
const positiveNumber = (v) => (Number.isFinite(v) && v > 0 ? v : null);

// The "why I saved this" note typed in the extension's save popup.
const NOTE_MAX = 2000;
const cleanNote = (v) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, NOTE_MAX) : null;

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

  // Screen recordings were already uploaded (and transcoded) by the extension,
  // straight to Cloudinary. All that's left is to record where they live.
  if (type === "recording") {
    const { publicId, version, width, height, duration, sourceUrl, crop } = req.body;
    const step = cropStep(crop);
    if (!isRecordingPublicId(publicId) || !/^\d+$/.test(String(version)) || step == null) {
      return res.status(400).json({ error: "Invalid recording" });
    }
    try {
      const doc = {
        type,
        dateImageAdded,
        // Not `pageUrl`: on webmark that turns a tile into a link, and a
        // recording should open in the lightbox for scrubbing instead.
        sourceUrl: typeof sourceUrl === "string" ? sourceUrl : null,
        note: cleanNote(req.body.note),
        pageTitle: typeof pageTitle === "string" ? pageTitle : null,
        ...deliveryUrls(process.env.CLOUDINARY_CLOUD_NAME, publicId, version, step),
        width: positiveNumber(width),
        height: positiveNumber(height),
        duration: positiveNumber(duration),
        fps: FPS,
      };
      const db = (await clientPromise).db("moodboard");
      const out = await db.collection("images").insertOne(doc);
      return res.status(200).json({ id: out.insertedId });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Server error" });
    }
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
      pageTitle: pageTitle || null,
      note: cleanNote(req.body.note)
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

