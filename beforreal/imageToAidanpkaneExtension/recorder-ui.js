// In-page UI for the extension, injected on demand by background.js.
//
//   select     dim the page, drag a box (or move the last one), Enter/Record
//   recording  thin outline just outside the box + a stop chip
//   note       "why are you saving this?" popup shown before every save
//   status     small pill in the top-right while something saves/uploads
//
// Everything lives in a closed shadow root inside a top-layer popover, so page
// styles can't reach it and it sits above the page's own dialogs and popovers.
// Nothing here is ever inside the recorded box: the overlay is removed before
// recording starts, and the outline and chip are drawn outside it.

(() => {
  if (window.__webmarkRecorderUI) return;
  window.__webmarkRecorderUI = true;

  const MIN_SIZE = 16; // smaller drags count as a click, not a box
  const GAP = 3; // outline distance from the recorded box, in CSS px
  const CHIP_SPACE = 44;

  const CSS = `
    * { box-sizing: border-box; }
    .root {
      position: fixed; inset: 0; pointer-events: none;
      font: 500 12px/16px -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
      color: rgba(255, 255, 255, 0.92);
      -webkit-font-smoothing: antialiased;
      font-variant-numeric: tabular-nums;
    }
    button { font: inherit; color: inherit; border: 0; background: none; padding: 0; cursor: pointer; }

    /* ── Selecting ─────────────────────────────────────────────── */
    .scrim {
      position: fixed; inset: 0; pointer-events: auto; cursor: crosshair;
      background: rgba(0, 0, 0, 0.4);
      animation: fade-in 150ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .scrim.has-box { background: transparent; }
    .box {
      position: fixed; display: none; cursor: move;
      outline: 1px solid rgba(255, 255, 255, 0.95);
      box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.4);
    }
    .scrim.has-box .box { display: block; }
    .scrim.drawing .box { cursor: crosshair; }
    .size {
      position: absolute; left: 0; top: calc(100% + 6px);
      padding: 2px 6px; border-radius: 4px;
      background: rgba(0, 0, 0, 0.7); color: rgba(255, 255, 255, 0.85);
      font-size: 11px; white-space: nowrap; pointer-events: none;
    }
    .hint, .bar, .chip, .pill {
      display: flex; align-items: center; gap: 8px; white-space: nowrap;
      background: rgba(24, 24, 27, 0.9);
      -webkit-backdrop-filter: blur(12px) saturate(1.4);
      backdrop-filter: blur(12px) saturate(1.4);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);
      border-radius: 999px;
    }
    .hint {
      position: fixed; top: 16px; left: 50%; translate: -50% 0;
      padding: 7px 8px 7px 14px; pointer-events: none;
    }
    .scrim.has-box .hint { display: none; }
    kbd {
      font: inherit; font-size: 11px; line-height: 14px;
      padding: 1px 5px; border-radius: 4px;
      background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.6);
    }
    .bar {
      position: fixed; padding: 4px; gap: 4px; cursor: default; display: none;
      animation: pop-in 180ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .scrim.has-box:not(.drawing) .bar { display: flex; }
    .bar button {
      display: flex; align-items: center; gap: 6px;
      height: 28px; padding: 0 10px; border-radius: 999px;
      transition: background-color 120ms ease, transform 120ms ease;
    }
    .bar button:hover { background: rgba(255, 255, 255, 0.08); }
    .bar button:active { transform: scale(0.97); }
    .bar .record { background: rgba(255, 255, 255, 0.95); color: #111; padding-right: 6px; }
    .bar .record:hover { background: #fff; }
    .bar .record kbd { background: rgba(0, 0, 0, 0.08); color: rgba(0, 0, 0, 0.5); }

    .dot { width: 8px; height: 8px; border-radius: 50%; background: #e5484d; flex: none; }

    /* ── Recording ─────────────────────────────────────────────── */
    .frame {
      position: fixed; pointer-events: none;
      border: 1px solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35);
      border-radius: 2px;
    }
    .chip {
      position: fixed; padding: 4px 4px 4px 12px; pointer-events: auto;
      animation: pop-in 180ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .chip .dot { animation: pulse 1s ease-in-out infinite alternate; }
    .chip .time { min-width: 30px; }
    .chip button {
      display: flex; align-items: center; gap: 6px;
      height: 26px; padding: 0 10px 0 8px; border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      transition: background-color 120ms ease, transform 120ms ease;
    }
    .chip button:hover { background: rgba(255, 255, 255, 0.16); }
    .chip button:active { transform: scale(0.97); }
    .stop-icon { width: 8px; height: 8px; border-radius: 2px; background: currentColor; }

    /* ── Upload status ─────────────────────────────────────────── */
    .pill {
      position: fixed; top: 16px; right: 16px;
      padding: 6px 12px 6px 8px;
      opacity: 0; translate: 0 -6px; scale: 0.97; transform-origin: top right;
      transition: opacity 160ms ease-in, translate 160ms ease-in, scale 160ms ease-in;
    }
    .pill.in {
      opacity: 1; translate: 0 0; scale: 1;
      transition-duration: 220ms;
      transition-timing-function: cubic-bezier(0.23, 1, 0.32, 1);
    }
    .pill.hidden-for-recording { visibility: hidden; }
    .ring { width: 16px; height: 16px; flex: none; }
    .ring circle { fill: none; stroke-width: 2; }
    .ring .track { stroke: rgba(255, 255, 255, 0.14); }
    .ring .bar-fg {
      stroke: #fff; stroke-linecap: round;
      transform: rotate(-90deg); transform-origin: 50% 50%;
      transition: stroke-dashoffset 240ms linear;
    }
    .pill.indeterminate .bar-fg { animation: spin 0.8s linear infinite; transition: none; }
    .check { width: 16px; height: 16px; flex: none; }
    .check circle { fill: #2f9e44; }
    .check path {
      fill: none; stroke: #fff; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round;
      stroke-dasharray: 12; stroke-dashoffset: 12;
      animation: draw 240ms 60ms cubic-bezier(0.23, 1, 0.32, 1) forwards;
    }
    .error-icon {
      width: 16px; height: 16px; border-radius: 50%; flex: none;
      display: grid; place-items: center;
      background: #e5484d; color: #fff; font-size: 11px; font-weight: 700;
    }
    .muted { color: rgba(255, 255, 255, 0.5); }

    /* ── Note popup ────────────────────────────────────────────── */
    .note-scrim {
      position: fixed; inset: 0; pointer-events: auto;
      display: flex; justify-content: center; align-items: flex-start;
      padding: min(18vh, 160px) 16px 16px;
      background: rgba(0, 0, 0, 0.3);
      animation: fade-in 160ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .note-card {
      width: min(400px, 100%);
      padding: 12px;
      background: rgba(24, 24, 27, 0.97);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
      animation: card-in 220ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .note-scrim.out { animation: fade-out 140ms ease-in forwards; }
    .note-scrim.out .note-card { animation: card-out 140ms ease-in forwards; }
    .note-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; min-width: 0; }
    .note-thumb {
      width: 40px; height: 40px; flex: none; border-radius: 8px; overflow: hidden;
      display: grid; place-items: center;
      background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.7);
      font-size: 16px; font-weight: 600;
    }
    .note-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .note-thumb .dot { width: 10px; height: 10px; }
    .note-meta { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .note-title { font-size: 13px; font-weight: 600; color: #fff; }
    .note-sub {
      font-size: 11px; font-weight: 400; color: rgba(255, 255, 255, 0.5);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .note-card textarea {
      display: block; width: 100%; min-height: 76px; max-height: 40vh; resize: none;
      padding: 10px 12px; border-radius: 10px; outline: none;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.08);
      color: #fff; caret-color: #fff;
      font: 400 14px/1.45 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
      transition: border-color 120ms ease, background-color 120ms ease;
    }
    .note-card textarea::placeholder { color: rgba(255, 255, 255, 0.35); }
    .note-card textarea:focus { border-color: rgba(255, 255, 255, 0.22); background: rgba(255, 255, 255, 0.08); }
    .note-foot { display: flex; justify-content: flex-end; align-items: center; gap: 4px; margin-top: 10px; }
    .note-foot button {
      display: flex; align-items: center; gap: 6px;
      height: 30px; padding: 0 12px; border-radius: 999px;
      transition: background-color 120ms ease, transform 120ms ease;
    }
    .note-foot button:hover { background: rgba(255, 255, 255, 0.08); }
    .note-foot button:active { transform: scale(0.97); }
    .note-foot .save { background: rgba(255, 255, 255, 0.95); color: #111; padding-right: 8px; }
    .note-foot .save:hover { background: #fff; }
    .note-foot .save kbd { background: rgba(0, 0, 0, 0.08); color: rgba(0, 0, 0, 0.5); }

    @keyframes fade-in { from { opacity: 0; } }
    @keyframes fade-out { to { opacity: 0; } }
    @keyframes card-in { from { opacity: 0; translate: 0 8px; scale: 0.98; } }
    @keyframes card-out { to { opacity: 0; translate: 0 4px; scale: 0.98; } }
    @keyframes pop-in { from { opacity: 0; scale: 0.96; } }
    @keyframes pulse { to { opacity: 0.35; } }
    @keyframes spin { to { transform: rotate(270deg); } }
    @keyframes draw { to { stroke-dashoffset: 0; } }

    @media (prefers-reduced-motion: reduce) {
      *, .pill, .pill.in { animation-duration: 0s !important; transition-duration: 0s !important; }
      .pill.indeterminate .bar-fg { animation: spin 1.6s linear infinite !important; }
      .chip .dot { animation: none !important; }
    }
  `;

  // ─── Mount ────────────────────────────────────────────────────────────────

  const host = document.createElement("webmark-recorder");
  host.setAttribute("popover", "manual");
  // Neutralise the popover UA styles; this layer is just a transparent canvas.
  host.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;" +
    "margin:0;padding:0;border:0;background:transparent;overflow:visible;" +
    "pointer-events:none;z-index:2147483647;color-scheme:normal;";
  const shadow = host.attachShadow({ mode: "closed" });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = CSS;
    shadow.append(style);
  }
  const root = el("div", "root");
  shadow.append(root);

  // Typing in the note popup must not reach the page: sites with keyboard
  // shortcuts (YouTube's k/j/l, for one) would otherwise act on every key,
  // because from outside the shadow root the event looks like it came from a
  // plain element, not a text field.
  for (const type of ["keydown", "keyup", "keypress", "input", "beforeinput"]) {
    host.addEventListener(type, (e) => {
      if (noteState) e.stopPropagation();
    });
  }

  function mount() {
    if (!host.isConnected) document.documentElement.append(host);
    try {
      // Re-showing moves us to the top of the top layer.
      if (host.matches(":popover-open")) host.hidePopover();
      host.showPopover();
    } catch {}
  }

  function el(tag, className, html) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (html != null) node.innerHTML = html;
    return node;
  }

  // ─── Selecting ────────────────────────────────────────────────────────────

  let select = null;

  function startSelect(lastRegion) {
    endSelect();
    endRecording();
    mount();
    setPillHidden(true);

    const scrim = el("div", "scrim");
    const box = el("div", "box");
    const size = el("div", "size");
    box.append(size);
    const hint = el(
      "div",
      "hint",
      `Drag to select an area to record <kbd>esc</kbd>`
    );
    const bar = el("div", "bar");
    const cancelBtn = el("button", "cancel", "Cancel");
    const recordBtn = el("button", "record", `<span class="dot"></span>Record <kbd>↵</kbd>`);
    bar.append(cancelBtn, recordBtn);
    scrim.append(box, hint, bar);
    root.append(scrim);

    select = { scrim, box, size, bar, rect: null, drag: null };

    // Offer the last box again if it still fits: recording the same component
    // over and over is the common case.
    if (lastRegion && fits(lastRegion)) setRect(lastRegion);

    scrim.addEventListener("pointerdown", onPointerDown);
    scrim.addEventListener("pointermove", onPointerMove);
    scrim.addEventListener("pointerup", onPointerUp);
    scrim.addEventListener("pointercancel", onPointerUp);
    cancelBtn.addEventListener("click", cancelSelect);
    recordBtn.addEventListener("click", confirmSelect);
    bar.addEventListener("pointerdown", (e) => e.stopPropagation());
    window.addEventListener("keydown", onSelectKey, true);
  }

  function endSelect() {
    if (!select) return;
    window.removeEventListener("keydown", onSelectKey, true);
    select.scrim.remove();
    select = null;
  }

  function fits(r) {
    return (
      r.width >= MIN_SIZE &&
      r.height >= MIN_SIZE &&
      r.x >= 0 &&
      r.y >= 0 &&
      r.x + r.width <= innerWidth &&
      r.y + r.height <= innerHeight
    );
  }

  function setRect(r) {
    select.rect = r;
    const { box, size, scrim } = select;
    scrim.classList.toggle("has-box", Boolean(r));
    if (!r) return;
    Object.assign(box.style, {
      left: `${r.x}px`,
      top: `${r.y}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    size.textContent = `${r.width} × ${r.height}`;
    // Flip the size label inside the box when there's no room below it.
    size.style.top = r.y + r.height + 26 > innerHeight ? "6px" : "";
    size.style.left = r.y + r.height + 26 > innerHeight ? "6px" : "";
    placeBelowOrAbove(select.bar, r, 40, "center");
  }

  // Puts a control under the box, or above it, or failing both, inside it.
  function placeBelowOrAbove(node, r, height, align) {
    let top = r.y + r.height + 10;
    if (top + height > innerHeight - 8) top = r.y - height - 10;
    if (top < 8) top = r.y + r.height - height - 10;
    node.style.top = `${Math.round(top)}px`;
    if (align === "center") {
      node.style.left = `${Math.round(r.x + r.width / 2)}px`;
      node.style.translate = "-50% 0";
    } else {
      node.style.left = "";
      node.style.right = `${Math.max(8, Math.round(innerWidth - (r.x + r.width)))}px`;
    }
  }

  const clampX = (x) => Math.max(0, Math.min(innerWidth, x));
  const clampY = (y) => Math.max(0, Math.min(innerHeight, y));

  function onPointerDown(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    const r = select.rect;
    const inside =
      r && e.clientX >= r.x && e.clientX <= r.x + r.width && e.clientY >= r.y && e.clientY <= r.y + r.height;
    select.drag = inside
      ? { mode: "move", startX: e.clientX, startY: e.clientY, origin: r }
      : { mode: "draw", startX: clampX(e.clientX), startY: clampY(e.clientY), previous: r };
    select.scrim.setPointerCapture(e.pointerId);
    select.scrim.classList.add("drawing");
  }

  function onPointerMove(e) {
    const drag = select?.drag;
    if (!drag) return;
    if (drag.mode === "move") {
      const { origin } = drag;
      const x = Math.max(0, Math.min(innerWidth - origin.width, origin.x + e.clientX - drag.startX));
      const y = Math.max(0, Math.min(innerHeight - origin.height, origin.y + e.clientY - drag.startY));
      setRect({ ...origin, x: Math.round(x), y: Math.round(y) });
      return;
    }
    const x2 = clampX(e.clientX);
    const y2 = clampY(e.clientY);
    setRect({
      x: Math.round(Math.min(drag.startX, x2)),
      y: Math.round(Math.min(drag.startY, y2)),
      width: Math.round(Math.abs(x2 - drag.startX)),
      height: Math.round(Math.abs(y2 - drag.startY)),
    });
  }

  function onPointerUp() {
    const drag = select?.drag;
    if (!drag) return;
    select.drag = null;
    select.scrim.classList.remove("drawing");
    const r = select.rect;
    // A click (or a sliver) rather than a box: keep whatever was there before.
    if (drag.mode === "draw" && (!r || r.width < MIN_SIZE || r.height < MIN_SIZE)) {
      setRect(drag.previous || null);
    }
  }

  function onSelectKey(e) {
    if (e.key === "Escape") cancelSelect();
    else if (e.key === "Enter") confirmSelect();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function cancelSelect() {
    endSelect();
    setPillHidden(false);
    send({ type: "selection-cancelled" });
  }

  function confirmSelect() {
    const rect = select?.rect;
    if (!rect) return;
    endSelect();
    // Wait until the page has actually repainted without the overlay before
    // telling the recorder to start.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        send({
          type: "region-selected",
          rect,
          viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
          sourceUrl: location.href,
          pageTitle: document.title || null,
        })
      )
    );
  }

  // ─── Recording ────────────────────────────────────────────────────────────

  let recording = null;

  function startRecording(rect, startedAt) {
    endRecording();
    mount();
    setPillHidden(true);

    const frame = el("div", "frame");
    Object.assign(frame.style, {
      left: `${rect.x - GAP - 1}px`,
      top: `${rect.y - GAP - 1}px`,
      width: `${rect.width + 2 * (GAP + 1)}px`,
      height: `${rect.height + 2 * (GAP + 1)}px`,
    });
    const chip = el("div", "chip");
    const time = el("span", "time", "0:00");
    const stopBtn = el("button", "", `<span class="stop-icon"></span>Stop`);
    chip.append(el("span", "dot"), time, stopBtn);
    root.append(frame, chip);

    // Below the outline, right-aligned; above it if there's no room.
    const outer = { x: rect.x - GAP - 1, y: rect.y - GAP - 1, width: rect.width + 2 * (GAP + 1), height: rect.height + 2 * (GAP + 1) };
    placeBelowOrAbove(chip, outer, CHIP_SPACE - 8, "right");

    // React on press, not release, and also catch the press at the window:
    // some pages swallow clicks (or stop propagation before it reaches us),
    // and Stop has to work everywhere.
    const onPress = (e) => {
      const r = stopBtn.getBoundingClientRect();
      const hit =
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!hit || e.button !== 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      requestStop();
    };
    window.addEventListener("pointerdown", onPress, true);
    stopBtn.addEventListener("click", requestStop);

    const tick = () => {
      const s = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    };
    tick();
    recording = { frame, chip, onPress, timer: setInterval(tick, 250) };
  }

  // Tear the recording UI down immediately and show the pill straight away,
  // rather than waiting for the recorder to finish writing the file.
  function requestStop() {
    if (!recording) return;
    endRecording();
    setPillHidden(false);
    onJob({ jobId: PENDING, phase: "processing" });
    send({ type: "ui-stop" });
  }

  function endRecording() {
    if (!recording) return;
    window.removeEventListener("pointerdown", recording.onPress, true);
    clearInterval(recording.timer);
    recording.frame.remove();
    recording.chip.remove();
    recording = null;
  }

  // ─── Note popup ───────────────────────────────────────────────────────────

  let noteState = null; // { requestId, scrim, textarea }

  // preview: { kind: text|image|video|screenshot|recording|link, src?, label? }
  function showNotePrompt(requestId, preview = {}) {
    // A second save while one popup is open: keep what was typed in the first.
    if (noteState) submitNote();
    mount();

    const scrim = el("div", "note-scrim");
    const card = el("div", "note-card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "Add a note");

    const head = el("div", "note-head");
    const thumb = el("div", "note-thumb");
    if (preview.src && (preview.kind === "image" || preview.kind === "screenshot")) {
      const img = el("img");
      img.src = preview.src;
      img.alt = "";
      thumb.append(img);
    } else if (preview.kind === "recording") {
      thumb.append(el("span", "dot"));
    } else {
      thumb.textContent = { text: "“", video: "▶", link: "↗" }[preview.kind] || "＋";
    }
    const meta = el("div", "note-meta");
    const title = el("div", "note-title");
    title.textContent =
      { recording: "Save recording", text: "Save quote", screenshot: "Save screenshot" }[preview.kind] ||
      "Save to webmark";
    const sub = el("div", "note-sub");
    sub.textContent = preview.label || "";
    meta.append(title, sub);
    head.append(thumb, meta);

    const textarea = el("textarea");
    textarea.placeholder = "Why are you saving this?";
    textarea.rows = 3;
    textarea.maxLength = 2000;
    textarea.addEventListener("input", () => {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight + 2}px`;
    });

    const foot = el("div", "note-foot");
    const cancelBtn = el("button", "cancel", `Cancel <kbd>esc</kbd>`);
    const saveBtn = el("button", "save", `Save <kbd>↵</kbd>`);
    foot.append(cancelBtn, saveBtn);

    card.append(head, textarea, foot);
    scrim.append(card);
    root.append(scrim);

    noteState = { requestId, scrim, textarea };

    cancelBtn.addEventListener("click", cancelNote);
    saveBtn.addEventListener("click", submitNote);
    card.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        cancelNote();
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        submitNote();
      }
    });
    // Keep focus in the popup: clicking the dimmed page just refocuses it.
    scrim.addEventListener("pointerdown", (e) => {
      if (e.target === scrim) {
        e.preventDefault();
        textarea.focus();
      }
    });
    requestAnimationFrame(() => textarea.focus({ preventScroll: true }));
  }

  function closeNote() {
    const state = noteState;
    noteState = null;
    if (!state) return;
    state.scrim.classList.add("out");
    setTimeout(() => state.scrim.remove(), 150);
  }

  function submitNote() {
    if (!noteState) return;
    const { requestId, textarea } = noteState;
    const note = textarea.value.trim() || null;
    closeNote();
    send({ type: "note-submit", requestId, note });
  }

  function cancelNote() {
    if (!noteState) return;
    const { requestId } = noteState;
    closeNote();
    send({ type: "note-cancel", requestId });
  }

  // ─── Upload status pill ───────────────────────────────────────────────────

  const jobs = new Map(); // jobId -> { phase, progress, message }
  let pill = null;
  let pillHidden = false;
  let hideTimer = null;

  const RING_C = 2 * Math.PI * 6;

  function setPillHidden(hidden) {
    // Hidden (not removed) while selecting/recording, so it never ends up
    // inside a recording.
    pillHidden = hidden;
    pill?.classList.toggle("hidden-for-recording", hidden);
  }

  // Placeholder shown between pressing Stop and the upload starting.
  const PENDING = "pending";

  function onJob({ jobId, phase, progress, message }) {
    if (jobId !== PENDING) jobs.delete(PENDING);
    if (phase === "discarded") {
      jobs.delete(jobId);
      return renderPill();
    }
    jobs.set(jobId, { phase, progress: progress ?? jobs.get(jobId)?.progress ?? 0, message });
    renderPill();
    if (phase === "done" || phase === "error") {
      setTimeout(() => {
        jobs.delete(jobId);
        renderPill();
      }, phase === "done" ? 1800 : 6000);
    }
  }

  function renderPill() {
    const all = [...jobs.values()];
    const active = all.filter((j) => j.phase !== "done" && j.phase !== "error");
    const current = active[active.length - 1] || all[all.length - 1];

    if (!current) return hidePill();
    clearTimeout(hideTimer);
    if (!pill) {
      mount();
      pill = el("div", "pill");
      pill.addEventListener("click", hidePill);
      root.append(pill);
      pill.getBoundingClientRect(); // commit the start state so it transitions in
      pill.classList.add("in");
      pill.classList.toggle("hidden-for-recording", pillHidden);
    }

    const count = active.length > 1 ? `<span class="muted">${active.length}×</span> ` : "";
    const kind =
      current.phase === "processing" || current.phase === "saving" ? "processing" : current.phase;
    pill.title = current.message || "";

    // Upload progress updates in place so the ring can ease between values.
    if (kind === "uploading" && pill.dataset.kind === "uploading" && pill.dataset.count === count) {
      pill.querySelector(".bar-fg").setAttribute("stroke-dashoffset", ringOffset(current.progress));
      pill.querySelector(".pct").textContent = `${Math.round(current.progress * 100)}%`;
      return;
    }
    if (kind === pill.dataset.kind && pill.dataset.count === count) return;
    pill.dataset.kind = kind;
    pill.dataset.count = count;
    pill.classList.toggle("indeterminate", kind === "processing");

    if (kind === "uploading") {
      const pct = Math.round(current.progress * 100);
      pill.innerHTML = `${ring(current.progress)}<span>${count}Uploading <span class="muted pct">${pct}%</span></span>`;
    } else if (kind === "processing") {
      pill.innerHTML = `${ring(0.25)}<span>${count}${current.phase === "saving" ? "Saving" : "Processing"}</span>`;
    } else if (kind === "done") {
      pill.innerHTML = `<svg class="check" viewBox="0 0 16 16"><circle cx="8" cy="8" r="8"/><path d="M4.75 8.25l2.25 2.25 4.25-4.75"/></svg><span>Saved to webmark</span>`;
    } else {
      pill.innerHTML = `<span class="error-icon">!</span><span>Upload failed</span>`;
    }
  }

  const ringOffset = (progress) => RING_C * (1 - Math.max(0, Math.min(1, progress)));

  function ring(progress) {
    const offset = ringOffset(progress);
    return `<svg class="ring" viewBox="0 0 16 16"><circle class="track" cx="8" cy="8" r="6"/><circle class="bar-fg" cx="8" cy="8" r="6" stroke-dasharray="${RING_C}" stroke-dashoffset="${offset}"/></svg>`;
  }

  function hidePill() {
    if (!pill) return;
    const node = pill;
    pill = null;
    node.classList.remove("in");
    hideTimer = setTimeout(() => node.remove(), 200);
  }

  // ─── Messaging ────────────────────────────────────────────────────────────

  function send(msg) {
    chrome.runtime.sendMessage({ target: "background", ...msg }).catch(() => {});
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.target !== "ui") return;
    switch (msg.type) {
      case "select":
        startSelect(msg.lastRegion);
        break;
      case "recording-started":
        startRecording(msg.rect, msg.startedAt);
        break;
      case "cancelled":
        jobs.delete(PENDING);
        renderPill();
      // falls through
      case "recording-stopped":
        endSelect();
        endRecording();
        setPillHidden(false);
        break;
      case "job":
        onJob(msg);
        break;
      case "note-prompt":
        showNotePrompt(msg.requestId, msg.preview);
        break;
    }
  });
})();
