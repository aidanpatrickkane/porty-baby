// Offscreen recorder.
//
// Pipeline:   tab capture ─▶ MediaRecorder ─▶ upload ─▶ Cloudinary crops + transcodes
//
// tabCapture can only capture a whole tab, so the whole tab is recorded and
// the crop to the chosen box is applied by Cloudinary as part of the same
// transcode that compresses it. Feeding the capture straight into
// MediaRecorder is Chrome's own recipe for tab recording and needs no
// per-frame JavaScript in this hidden page. (An earlier version cropped each
// frame on a canvas here, and in real use kept only the first couple of
// frames.)

const PREFERRED_TYPES = [
  "video/mp4;codecs=avc1.640033",
  "video/mp4;codecs=avc1",
  "video/webm;codecs=h264",
  "video/webm;codecs=vp9",
  "video/webm",
];
// Lets the "selecting" overlay leave the screen before recording starts.
const START_DELAY_MS = 150;
// After Stop, the page removes the stop chip; that repaint is the frame that
// carries the clip up to the moment Stop was pressed (capture only produces
// frames when something repaints). Wait for it before closing the file.
const TAIL_MS = 250;

let capture = null; // { stream, track }
let session = null; // the recording in progress, if any
let maxTimer = null;
let heartbeat = null;

const send = (msg) =>
  chrome.runtime.sendMessage({ target: "background", ...msg }).catch(() => {});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== "offscreen") return;
  const handlers = { prepare, start, stop, cancel, note, discard };
  const handler = handlers[msg.type];
  if (!handler) return;
  Promise.resolve(handler(msg)).then(
    (result) => sendResponse({ ok: true, ...result }),
    (err) => sendResponse({ ok: false, error: String(err?.message || err) })
  );
  return true; // async response
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Capture ────────────────────────────────────────────────────────────────

// Starts capturing the tab while the user is still drawing their box, so the
// recording can begin the instant they confirm it.
async function prepare({ streamId, viewport }) {
  releaseCapture();
  const width = Math.round(viewport.width * viewport.dpr);
  const height = Math.round(viewport.height * viewport.dpr);
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId,
        // Capture at the tab's real pixel size (retina included) so the crop
        // stays sharp.
        minWidth: width,
        maxWidth: width,
        minHeight: height,
        maxHeight: height,
        maxFrameRate: 60,
      },
    },
  });
  const [track] = stream.getVideoTracks();
  capture = { stream, track };

  // The tab closed or was otherwise lost: finish with what we have.
  track.addEventListener("ended", () => {
    if (session) send({ type: "request-stop", reason: "capture-ended" });
  });

  startHeartbeat();
  return {};
}

function releaseCapture() {
  const cap = capture;
  capture = null;
  cap?.stream.getTracks().forEach((t) => t.stop());
}

// Maps the box (CSS pixels) onto the captured video's pixels.
function cropFor(rect, viewport, settings) {
  const fw = settings.width || Math.round(viewport.width * viewport.dpr);
  const fh = settings.height || Math.round(viewport.height * viewport.dpr);
  // Should be the device pixel ratio, but derive it from the real capture in
  // case Chrome scaled or letterboxed it.
  const scale = Math.min(fw / viewport.width, fh / viewport.height);
  const offsetX = (fw - viewport.width * scale) / 2;
  const offsetY = (fh - viewport.height * scale) / 2;
  // Round inward so the outline drawn just outside the box never bleeds in,
  // and keep sizes even for H.264.
  const x0 = Math.max(0, Math.ceil(offsetX + rect.x * scale));
  const y0 = Math.max(0, Math.ceil(offsetY + rect.y * scale));
  const x1 = Math.min(fw, Math.floor(offsetX + (rect.x + rect.width) * scale));
  const y1 = Math.min(fh, Math.floor(offsetY + (rect.y + rect.height) * scale));
  const even = (n) => Math.max(2, Math.floor(n / 2) * 2);
  return { x: x0, y: y0, width: even(x1 - x0), height: even(y1 - y0) };
}

// ─── Recording ──────────────────────────────────────────────────────────────

async function start({ rect, viewport }) {
  if (!capture) throw new Error("Capture is not ready");
  if (session) throw new Error("Already recording");

  // Give the selection overlay time to leave the screen (and that clean
  // repaint time to come through the capture) before recording begins.
  await wait(START_DELAY_MS);
  if (!capture) throw new Error("Capture ended");

  const settings = capture.track.getSettings();
  const crop = cropFor(rect, viewport, settings);

  const mimeType = PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || "";
  // Generous master quality (Cloudinary does the real compressing), capped so
  // a full minute stays well under Cloudinary's upload limit.
  const pixels = (settings.width || 1920) * (settings.height || 1080);
  const bitrate = Math.min(12e6, Math.max(4e6, pixels * 60 * 0.05));
  const recorder = new MediaRecorder(capture.stream, {
    mimeType,
    videoBitsPerSecond: Math.round(bitrate),
  });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  session = {
    recorder,
    chunks,
    crop,
    mimeType: recorder.mimeType || mimeType || "video/webm",
  };
  recorder.start(1000);

  clearTimeout(maxTimer);
  maxTimer = setTimeout(
    () => send({ type: "request-stop", reason: "max-duration" }),
    MAX_RECORDING_MS
  );
  return { crop };
}

async function stop({ sourceUrl, pageTitle, tabId }) {
  const s = session;
  if (!s) throw new Error("Not recording");
  session = null;
  clearTimeout(maxTimer);

  await wait(TAIL_MS);
  const blob = await new Promise((resolve) => {
    const finish = () => resolve(new Blob(s.chunks, { type: s.mimeType }));
    s.recorder.onstop = finish;
    try {
      s.recorder.stop();
    } catch {
      finish();
    }
    // Never let a stuck encoder hold Stop hostage.
    setTimeout(finish, 4000);
  });
  releaseCapture();

  if (blob.size === 0) {
    stopHeartbeatIfIdle();
    throw new Error("Nothing was captured");
  }

  const job = {
    id: crypto.randomUUID(),
    tabId,
    blob,
    crop: s.crop,
    sourceUrl,
    pageTitle,
    dateImageAdded: new Date().toISOString(),
  };
  // Settled by the note popup (see note/discard below).
  job.decision = new Promise((resolve) => (job.decide = resolve));
  jobs.set(job.id, job);
  uploadJob(job).finally(() => {
    jobs.delete(job.id);
    stopHeartbeatIfIdle();
  });
  return { jobId: job.id, bytes: blob.size };
}

async function cancel() {
  clearTimeout(maxTimer);
  const s = session;
  session = null;
  if (s) {
    try {
      s.recorder.stop();
    } catch {}
  }
  releaseCapture();
  stopHeartbeatIfIdle();
  return {};
}

// ─── Upload ─────────────────────────────────────────────────────────────────

const jobs = new Map(); // id -> job
// If no answer ever comes back from the note popup, save without a note.
const NOTE_TIMEOUT_MS = 10 * 60_000;

function note({ jobId, note }) {
  jobs.get(jobId)?.decide({ note: note ?? null });
  return {};
}

// Esc in the note popup: drop the recording, aborting the upload if it's
// still going. (A file that already reached Cloudinary stays there, unused.)
function discard({ jobId }) {
  const job = jobs.get(jobId);
  if (!job) return {};
  job.discarded = true;
  job.xhr?.abort();
  job.decide({ discard: true });
  return {};
}

function report(job, phase, extra = {}) {
  send({ type: "job-status", jobId: job.id, tabId: job.tabId, phase, ...extra });
}

async function uploadJob(job) {
  try {
    report(job, "uploading", { progress: 0 });

    // The crop is part of the signed transcode, so it has to be known here.
    const signRes = await fetch(`${API_BASE}/sign-upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ crop: job.crop }),
    });
    if (!signRes.ok) throw new Error(`Couldn't get an upload signature (${signRes.status})`);
    const { uploadUrl, fields } = await signRes.json();

    const ext = job.blob.type.includes("mp4") ? "mp4" : "webm";
    const form = new FormData();
    form.append("file", job.blob, `recording.${ext}`);
    for (const [key, value] of Object.entries(fields)) form.append(key, String(value));

    const asset = await xhrUpload(uploadUrl, form, job, {
      onProgress: (p) => report(job, "uploading", { progress: p }),
      // Bytes are all sent; Cloudinary is now transcoding before it answers.
      onSent: () => report(job, "processing"),
    });
    const video = asset.eager?.[0] || asset;

    // Uploading started the moment Stop was pressed, so the note is usually
    // typed while it runs; here it waits for whatever's still to come.
    const decision = await Promise.race([
      job.decision,
      new Promise((r) => setTimeout(() => r({ note: null }), NOTE_TIMEOUT_MS)),
    ]);
    if (decision.discard) return report(job, "discarded");

    report(job, "saving");
    const body = {
      type: "recording",
      publicId: asset.public_id,
      version: asset.version,
      width: video.width,
      height: video.height,
      duration: asset.duration,
      crop: job.crop,
      note: decision.note,
      sourceUrl: job.sourceUrl,
      pageTitle: job.pageTitle,
      dateImageAdded: job.dateImageAdded,
    };
    await withRetry(async () => {
      const res = await fetch(`${API_BASE}/add-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Couldn't save to webmark (${res.status})`);
    });

    report(job, "done");
  } catch (err) {
    if (job.discarded) return report(job, "discarded");
    console.error(err);
    report(job, "error", { message: String(err?.message || err) });
  }
}

// fetch() can't report upload progress; XHR can.
function xhrUpload(url, form, job, { onProgress, onSent }) {
  return new Promise((resolve, reject) => {
    if (job.discarded) return reject(new Error("Discarded"));
    const xhr = new XMLHttpRequest();
    job.xhr = xhr;
    xhr.open("POST", url);
    xhr.responseType = "json";
    let last = -1;
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const p = e.loaded / e.total;
      // Don't flood the message channel.
      if (p - last >= 0.02 || p === 1) {
        last = p;
        onProgress(p);
      }
    };
    xhr.upload.onload = onSent;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) resolve(xhr.response);
      else reject(new Error(xhr.response?.error?.message || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    xhr.onabort = () => reject(new Error("Discarded"));
    xhr.send(form);
  });
}

async function withRetry(fn, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 800 * i));
    }
  }
}

// ─── Lifetime ───────────────────────────────────────────────────────────────

// MV3 service workers are shut down after ~30s without events. While there's
// work in flight here, keep it awake so status updates still reach the tab.
function startHeartbeat() {
  if (heartbeat) return;
  heartbeat = setInterval(() => send({ type: "heartbeat" }), 15_000);
}

function stopHeartbeatIfIdle() {
  if (capture || session || jobs.size) return;
  clearInterval(heartbeat);
  heartbeat = null;
  send({ type: "idle" });
}
