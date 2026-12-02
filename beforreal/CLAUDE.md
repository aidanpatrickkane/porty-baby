# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Beforreal is a moodboard application that lets users save images, videos, text, and screenshots to MongoDB via a Chrome extension. It consists of a Node.js/Express backend deployed on Vercel and a Chrome Extension (Manifest v3) in `imageToAidanpkaneExtension/` (separate git repo).

## Tech Stack

- **Backend**: Express.js, deployed as a Vercel serverless function
- **Database**: MongoDB Atlas (`moodboard.images` collection)
- **Media hosting**: Cloudinary (images/videos uploaded server-side)
- **Extension**: Chrome Manifest v3 with context menu integration

## Commands

- `npm install` — install dependencies
- No build step; Vercel handles deployment directly from source
- No test suite or linter configured

## Architecture

All HTTP requests are rewritten to `/api` via `vercel.json`. The Express app (`api/index.ts`) mounts two routes:

- **POST `/add-image`** (`api/routes/addImage.js`) — Accepts media (image, video, YouTube, text, screenshot), uploads to Cloudinary when applicable, stores metadata in MongoDB
- **GET `/get-images`** (`api/routes/getImages.js`) — Returns all saved items sorted by date (newest first), CORS restricted to aidanpkane.com

Shared MongoDB connection lives in `lib/mongoClient.js`.

## Chrome Extension (`imageToAidanpkaneExtension/`)

Separate git repo. Adds right-click context menu items for saving images, videos, selections, screenshots, and YouTube links. Sends captured content to the backend's `/add-image` endpoint.

## Database Schema (`moodboard.images`)

- `type`: text | screenshot | media | youtube
- `dateImageAdded`: ISO timestamp
- `imageUrl`: URL to Cloudinary-hosted media (optional)
- `textContent`: saved text content (for text type)
- `pageUrl`, `pageTitle`: source page metadata

## Known Issues

- Credentials (MongoDB URI, Cloudinary keys) are hardcoded in source files rather than using environment variables
- Mixed .js/.ts file extensions with no TypeScript config
