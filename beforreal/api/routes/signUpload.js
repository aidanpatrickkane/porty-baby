// Hands the extension a short-lived signature for uploading one recording
// directly to Cloudinary. Only the parameters signed here are honoured, so a
// signature can't be reused to upload into another folder or skip the
// transcode. (Signatures expire an hour after `timestamp`.)
const { v2: cloudinary } = require("cloudinary");
const express = require("express");
const router = express.Router();
const { FOLDER, cropStep, eagerFor } = require("../../lib/recordings");

router.post("/", (req, res) => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return res.status(500).json({ error: "Cloudinary is not configured" });
  }

  const step = cropStep(req.body?.crop);
  if (step == null) return res.status(400).json({ error: "Invalid crop" });

  const params = {
    timestamp: Math.round(Date.now() / 1000),
    folder: FOLDER,
    eager: eagerFor(step),
    eager_async: "false",
  };
  const signature = cloudinary.utils.api_sign_request(params, CLOUDINARY_API_SECRET);

  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`,
    fields: { ...params, api_key: CLOUDINARY_API_KEY, signature },
  });
});

module.exports = router;
