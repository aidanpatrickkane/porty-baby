// Where the beforreal backend lives. Shared by the service worker
// (importScripts) and the offscreen recorder page (<script>).
// This is the production alias, so it keeps pointing at the latest
// `vercel --prod` deploy and doesn't need changing when the backend changes.
const API_BASE = "https://beforreal-alpha.vercel.app";

// Longest recording before it stops by itself, to keep uploads reasonable.
const MAX_RECORDING_MS = 60_000;
