importScripts("config.js");

function registerMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "sendToMongoDB",
      title: "Send to Moodboard",
      contexts: ["image", "video", "page", "selection"] // ← add selection
    });
  });
}

registerMenu();
chrome.runtime.onInstalled.addListener(registerMenu);
chrome.runtime.onStartup.addListener(registerMenu);

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const timestamp = new Date().toISOString();

  // New: selection support
  if (info.selectionText && info.selectionText.trim().length) {
    try {
      const body = {
        type: "text",
        textContent: info.selectionText.trim(),
        pageUrl: info.pageUrl,
        pageTitle: tab?.title || null,
        dateImageAdded: timestamp
      };

      const res = await fetch(
        `${API_BASE}/add-image`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }
      );

      chrome.notifications.create({
        type: "basic",
        iconUrl: "flag.png",
        title: res.ok ? "Saved!" : "Error",
        message: res.ok ? "Quote sent to your moodboard ✅" : "Could not add quote ❌"
      });
      return;
    } catch (e) {
      chrome.notifications.create({
        type: "basic",
        iconUrl: "flag.png",
        title: "Error",
        message: "Could not add quote ❌"
      });
      return;
    }
  }

  // Existing: page / image / video / YouTube / screenshot
  let mediaUrl  = info.srcUrl || info.pageUrl;
  let mediaType = "media";
  let linkUrl   = null;

  if (!info.srcUrl) {
    if (/x\.com\/.*\/status|twitter\.com\/.*\/status/.test(info.pageUrl)) {
      mediaType = "x";
      mediaUrl = `<blockquote class="twitter-tweet"><a href="${info.pageUrl}"></a></blockquote>`;
      linkUrl = info.pageUrl;
    } else if (/youtube\.com|youtu\.be/.test(info.pageUrl)) {
      mediaType = "youtube";
    } else {
      mediaType = "screenshot";
      mediaUrl  = await chrome.tabs.captureVisibleTab(
        tab.windowId,
        { format: "jpeg", quality: 70 }
      );
      linkUrl = info.pageUrl;
    }
  } else {
    mediaType = /youtube\.com|youtu\.be/.test(mediaUrl) ? "youtube" : "media";
  }

  try {
    const body = {
      imageUrl:       mediaUrl,
      dateImageAdded: timestamp,
      type:           mediaType
    };
    if (linkUrl) body.pageUrl = linkUrl;

    const res = await fetch(
      `${API_BASE}/add-image`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }
    );

    chrome.notifications.create({
      type: "basic",
      iconUrl: "flag.png",
      title: res.ok ? "Saved!" : "Error",
      message: res.ok ? "Sent to your moodboard ✅" : "Could not add to moodboard ❌"
    });
  } catch (e) {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "flag.png",
      title: "Error",
      message: "Could not add to moodboard ❌"
    });
  }
});


// ─── Record an area ─────────────────────────────────────────────────────────
//
// Toolbar icon / Alt+Shift+R: draw a box on the page, record just that box,
// and upload it to webmark. Pressing it again (or the stop chip) stops.
//
// Responsibilities:
//   background (here)   state machine, tab capture permission, badge, routing
//   recorder-ui.js      box drawing, recording outline + stop chip, status pill
//   offscreen.js        capture, crop, encode, upload (needs a DOM page)
//
// State lives in storage.session so it survives the service worker being
// suspended mid-recording.

const BADGE_RED = "#e5484d";
let preparing = null; // capture warm-up in flight (see startSelection)
let creatingOffscreen = null;

const getRec = async () => (await chrome.storage.session.get("rec")).rec || { mode: "idle" };
const setRec = (rec) => chrome.storage.session.set({ rec });

chrome.action.onClicked.addListener(async (tab) => {
  const rec = await getRec();
  if (rec.mode === "recording") return stopRecording();
  if (rec.mode === "stopping" || rec.mode === "starting") return;
  if (rec.mode === "selecting") {
    await cancelRecording();
    // A second press on the same tab just backs out of selecting.
    if (rec.tabId === tab.id) return;
  }
  startSelection(tab);
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.target !== "background") return;
  switch (msg.type) {
    case "region-selected":
      return void onRegionSelected(msg, sender.tab?.id);
    case "selection-cancelled":
      return void cancelRecording();
    case "ui-stop":
    case "request-stop":
      return void stopRecording();
    case "job-status":
      return void onJobStatus(msg);
    case "idle":
      return void closeOffscreenIfIdle();
    // "heartbeat" needs no handling: receiving it is what keeps us awake.
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const rec = await getRec();
  if (rec.tabId !== tabId) return;
  if (rec.mode === "recording") stopRecording();
  else if (rec.mode === "selecting") cancelRecording();
});

chrome.tabs.onUpdated.addListener(async (tabId, change) => {
  const rec = await getRec();
  if (rec.tabId !== tabId) return;
  // Navigating away while drawing the box throws the overlay away with the page.
  if (rec.mode === "selecting" && change.status === "loading") cancelRecording();
  // Capture survives navigation, but the stop chip doesn't: put it back.
  if (rec.mode === "recording" && change.status === "complete") {
    sendToUI(tabId, { type: "recording-started", rect: rec.rect, startedAt: rec.startedAt });
  }
});

async function startSelection(tab) {
  if (!/^(https?|file):/.test(tab.url || "")) {
    notify("Can't record this page", "Chrome doesn't let extensions capture its own pages.");
    return;
  }
  await setRec({ mode: "selecting", tabId: tab.id });
  try {
    await injectUI(tab.id);
    const [{ result: viewport }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }),
    });
    const { lastRegion } = await chrome.storage.local.get("lastRegion");
    await chrome.tabs.sendMessage(tab.id, { target: "ui", type: "select", lastRegion });

    // Warm the capture up while the box is being drawn, so recording starts
    // the instant it's confirmed. This also has to happen now, while the
    // click/shortcut still counts as the user invoking the extension.
    preparing = (async () => {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
      await ensureOffscreen();
      const res = await toOffscreen({ type: "prepare", streamId, viewport });
      if (!res?.ok) throw new Error(res?.error || "Couldn't capture the tab");
    })();
    await preparing;
  } catch (err) {
    console.error(err);
    const rec = await getRec();
    if (rec.mode === "selecting" && rec.tabId === tab.id) {
      await cancelRecording();
      notify("Couldn't start recording", String(err?.message || err));
    }
  }
}

async function onRegionSelected({ rect, viewport, sourceUrl, pageTitle }, tabId) {
  const rec = await getRec();
  if (rec.mode !== "selecting" || rec.tabId !== tabId) return;
  await setRec({ ...rec, mode: "starting" });
  chrome.storage.local.set({ lastRegion: rect });
  try {
    await preparing;
    const res = await toOffscreen({ type: "start", rect, viewport });
    if (!res?.ok) throw new Error(res?.error || "Couldn't start recording");
    const startedAt = Date.now();
    await setRec({ mode: "recording", tabId, rect, sourceUrl, pageTitle, startedAt });
    setBadge("REC", BADGE_RED);
    // The chip appearing also forces a fresh repaint, which becomes the
    // clip's first frame even if nothing in the box is moving yet.
    sendToUI(tabId, { type: "recording-started", rect, startedAt, maxMs: MAX_RECORDING_MS });
  } catch (err) {
    console.error(err);
    await cancelRecording();
    notify("Couldn't start recording", String(err?.message || err));
  }
}

async function stopRecording() {
  const rec = await getRec();
  if (rec.mode !== "recording") return;
  await setRec({ ...rec, mode: "stopping" });
  // The page and badge react at once; finishing the file can take a moment.
  setBadge("…", "#3a3a3a");
  sendToUI(rec.tabId, { type: "recording-stopped" });
  const res = await toOffscreen({
    type: "stop",
    tabId: rec.tabId,
    sourceUrl: rec.sourceUrl,
    pageTitle: rec.pageTitle,
  }).catch((err) => ({ ok: false, error: String(err) }));
  await setRec({ mode: "idle" });
  if (!res?.ok) {
    setBadge("");
    sendToUI(rec.tabId, { type: "cancelled" });
    notify("Recording not saved", res?.error || "Something went wrong");
    closeOffscreenIfIdle();
  }
}

async function cancelRecording() {
  const rec = await getRec();
  await setRec({ mode: "idle" });
  setBadge("");
  if (rec.tabId != null) sendToUI(rec.tabId, { type: "cancelled" });
  await toOffscreen({ type: "cancel" }).catch(() => {});
}

// Upload progress from the offscreen page → the tab's status pill (and the
// badge, which is the fallback when the tab is gone).
async function onJobStatus({ jobId, tabId, phase, progress, message }) {
  const rec = await getRec();
  if (rec.mode === "idle") {
    if (phase === "uploading") setBadge(`${Math.round((progress || 0) * 100)}%`, "#3a3a3a");
    else if (phase === "processing" || phase === "saving") setBadge("…", "#3a3a3a");
    else if (phase === "done") flashBadge("✓", "#2f9e44");
    else if (phase === "error") flashBadge("!", BADGE_RED);
  }
  const shown = await sendToUI(tabId, { type: "job", jobId, phase, progress, message });
  if (!shown && phase === "done") notify("Saved!", "Recording sent to your moodboard ✅");
  if (!shown && phase === "error") notify("Recording not saved", message || "Upload failed ❌");
}

// ─── Plumbing ───────────────────────────────────────────────────────────────

async function injectUI(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["recorder-ui.js"] });
}

// Delivers to the page UI, re-injecting it if the page has navigated since.
async function sendToUI(tabId, msg) {
  if (tabId == null) return false;
  const payload = { target: "ui", ...msg };
  try {
    await chrome.tabs.sendMessage(tabId, payload);
    return true;
  } catch {}
  if (msg.type !== "job" && msg.type !== "recording-started") return false;
  try {
    await injectUI(tabId);
    await chrome.tabs.sendMessage(tabId, payload);
    return true;
  } catch {
    return false;
  }
}

async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (existing.length) return;
  creatingOffscreen ??= chrome.offscreen
    .createDocument({
      url: "offscreen.html",
      reasons: ["USER_MEDIA"],
      justification: "Record the selected area of the tab",
    })
    .finally(() => (creatingOffscreen = null));
  await creatingOffscreen;
}

async function closeOffscreenIfIdle() {
  const rec = await getRec();
  if (rec.mode !== "idle") return;
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (existing.length) chrome.offscreen.closeDocument().catch(() => {});
}

function toOffscreen(msg) {
  return chrome.runtime.sendMessage({ target: "offscreen", ...msg });
}

function setBadge(text, color) {
  chrome.action.setBadgeText({ text });
  if (color) chrome.action.setBadgeBackgroundColor({ color });
}

function flashBadge(text, color) {
  setBadge(text, color);
  setTimeout(async () => {
    const rec = await getRec();
    if (rec.mode === "idle") setBadge("");
  }, 2500);
}

function notify(title, message) {
  chrome.notifications.create({ type: "basic", iconUrl: "flag.png", title, message });
}
