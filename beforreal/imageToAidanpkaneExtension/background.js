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
        "https://beforreal-4nav9eaoy-aidans-projects-e5f3f09f.vercel.app/add-image",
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
      "https://beforreal-4nav9eaoy-aidans-projects-e5f3f09f.vercel.app/add-image",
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

