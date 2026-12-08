# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Beforreal is the backend and Chrome extension behind the webmark moodboard (`app/webmark/` in the parent site, served at aidanpkane.com/webmark). The extension saves images, videos, text, screenshots, and screen recordings of a chosen area of a page. It consists of a Node.js/Express backend deployed on Vercel and a Chrome Extension (Manifest v3) in `imageToAidanpkaneExtension/`, both tracked in the parent `portfolio-site-jaunt` repo.

## Tech Stack

- **Backend**: Express.js, deployed as a Vercel serverless function (Vercel project `beforreal`, production alias `beforreal-alpha.vercel.app`)
- **Database**: MongoDB Atlas (`moodboard.images` collection)
- **Media hosting**: Cloudinary. Images/videos are uploaded server-side by URL; screen recordings are uploaded directly by the extension
- **Extension**: Chrome Manifest v3: context menu, toolbar action, tab capture, offscreen document

## Commands

- `npm install`: install dependencies
- `vercel dev`: run locally (reads `.env`)
- `vercel --prod`: deploy. Pushing to git does **not** deploy this backend
- No build step, test suite or linter

## Environment Variables

`MONGODB_URI`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: in `.env` locally (gitignored) and in the `beforreal` Vercel project for production. `lib/mongoClient.js` throws at import if `MONGODB_URI` is missing, so every route 500s without it.

## Architecture

All HTTP requests are rewritten to `/api` via `vercel.json`. The Express app (`api/index.ts`) mounts three routes:

- **POST `/add-image`** (`api/routes/addImage.js`): saves an item. Media URLs are re-uploaded to Cloudinary when applicable. `type: "recording"` items arrive already uploaded: the route only validates `publicId`/`version`/`crop` and builds the delivery URLs.
- **GET `/get-images`**: returns all items, newest first. CORS is limited to aidanpkane.com; the site reads it through its own proxy (`app/webmark/images/route.ts`, upstream set by `WEBMARK_API_URL`).
- **POST `/sign-upload`** (`api/routes/signUpload.js`): returns a signed Cloudinary upload for one recording, with the crop and transcode baked into the signature.

Shared MongoDB connection: `lib/mongoClient.js`. Recording settings (Cloudinary folder, transcode, crop validation, URL building): `lib/recordings.js`.

## Screen Recordings

Videos can't pass through a Vercel Function (4.5 MB request body limit), so recordings go from the extension straight to Cloudinary:

1. The extension records the **whole tab** (`tabCapture` can't capture part of one) and computes the crop box in captured pixels.
2. `/sign-upload` signs an eager transform: `c_crop,…/vc_h264:high,q_auto:good,fps_60,ki_0.5,ac_none,c_limit,w_2560,h_2560` for the mp4, plus a poster jpg. Cloudinary crops and transcodes while the upload request is still open (`eager_async: false`).
3. The extension posts `type: "recording"` with `publicId`, `version`, `crop`, `width`, `height`, `duration` to `/add-image`.

The transcode is designed for frame-by-frame review on webmark: constant 60fps (tab capture is variable frame rate), a keyframe every 0.5s for fast seeking, and H.264 for Safari. Change it only in `lib/recordings.js`. Stored URLs embed the transform, so changing it doesn't affect existing items.

## Chrome Extension (`imageToAidanpkaneExtension/`)

Part of the parent `portfolio-site-jaunt` repo (no separate git repo). Changes take effect after reloading it in `chrome://extensions`.

- `config.js`: `API_BASE` (backend URL) and `MAX_RECORDING_MS`; shared by the service worker and the offscreen page
- `background.js`: right-click "Send to Moodboard" (images, videos, selections, screenshots, YouTube/X links → `/add-image`), and the recording state machine (kept in `chrome.storage.session`), badge and message routing
- `recorder-ui.js`: injected on demand. Box selection overlay, recording outline + stop chip, note popup, upload/save status pill. Closed shadow root inside a top-layer popover
- `offscreen.html` / `offscreen.js`: owns the tab-capture stream, runs `MediaRecorder` on it directly, and uploads (XHR for progress)

Every save asks for a note first. `background.js` keeps the item in `chrome.storage.session` (`pending:<id>`) until the popup answers: Enter saves (empty note allowed), Esc drops it. If the popup can't be shown (chrome:// pages, PDFs) or the tab navigates or closes, the item is saved with no note. Recordings start uploading at Stop; the offscreen job waits for the note before calling `/add-image`, and Esc aborts it (a file already on Cloudinary is left there unused).

Recording flow: toolbar icon or Alt+Shift+R → draw box (Enter to record, Esc to cancel; the last box is offered again) → stop via the chip, icon or shortcut (auto-stops at 60s). Don't crop per frame in the offscreen page with canvas / `MediaStreamTrackGenerator`: in real use that kept only the first couple of frames.

## Database Schema (`moodboard.images`)

- `type`: text | screenshot | media | youtube | x | recording (some old items have no type)
- `dateImageAdded`: ISO timestamp
- `imageUrl`: media URL (Cloudinary, or a base64 data URI for screenshots)
- `textContent`: saved text (text type)
- `pageUrl`, `pageTitle`: source page. On webmark every tile (except YouTube/X embeds) opens the lightbox; a `pageUrl` adds a link chip there and makes the media clickable
- `note`: why it was saved, typed in the extension's save popup (trimmed, max 2000 chars, `null` if left empty). Shown in the lightbox as a tab behind the media's bottom-left corner that unfolds into a card beside it
- Recordings only: `sourceUrl` (source page; deliberately not `pageUrl`), `posterUrl`, `width`, `height`, `duration`, `fps` (always 60)

## Known Issues

- No auth: anyone with the backend URL can add items or request upload signatures
- Screenshots are stored as base64 in MongoDB, making `/get-images` ~21 MB
- Mixed .js/.ts file extensions with no TypeScript config
