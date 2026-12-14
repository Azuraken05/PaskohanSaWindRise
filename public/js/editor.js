import { initSnow } from "./snow.js";
import {
  TREE_LOGICAL_WIDTH,
  TREE_LOGICAL_HEIGHT,
  drawChristmasTree,
  composeTreeWithLayers
} from "./tree-renderer.js";
import { CHRISTMAS_SWATCHES, drawStroke } from "./brushes.js";
import {
  STICKER_TYPES,
  createSticker,
  drawSticker,
  drawStickerControls,
  hitTestStickers,
  createStickerPreviewDataUrl
} from "./stickers.js";
import { exportDrawingLayer, hasDrawingContent } from "./export-layer.js";
import {
  checkEventOpen,
  checkExistingSubmission,
  submitDrawing
} from "./submission-gate.js";
import { normalizeHex, formatFirebaseError } from "./utils.js";
import { isConfigured, auth } from "./firebase-init.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

const AUTOSAVE_KEY = "cct_draft_v1";
const RECENT_COLORS_KEY = "cct_recent_colors_v1";
const MAX_UNDO = 30;

// DOM references
const snowCanvas = document.getElementById("snowCanvas");
const snowToggleBtn = document.getElementById("snowToggleBtn");
const statusBanner = document.getElementById("statusBanner");

const editorSection = document.getElementById("editorSection");
const alreadySubmittedSection = document.getElementById("alreadySubmittedSection");
const submittedMeta = document.getElementById("submittedMeta");
const submittedPreviewImg = document.getElementById("submittedPreviewImg");
const submittedWish = document.getElementById("submittedWish");
const eventClosedSection = document.getElementById("eventClosedSection");

const treeBgCanvas = document.getElementById("treeBgCanvas");
const paintCanvas = document.getElementById("paintCanvas");
const overlayCanvas = document.getElementById("overlayCanvas");
const canvasStage = document.getElementById("canvasStage");

const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const clearBtn = document.getElementById("clearBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomResetBtn = document.getElementById("zoomResetBtn");
const zoomLabel = document.getElementById("zoomLabel");

const toolBtns = Array.from(document.querySelectorAll(".tool-btn"));
const brushSizeInput = document.getElementById("brushSizeInput");
const brushSizeVal = document.getElementById("brushSizeVal");
const brushOpacityInput = document.getElementById("brushOpacityInput");
const brushOpacityVal = document.getElementById("brushOpacityVal");

const swatchGrid = document.getElementById("swatchGrid");
const colorPreviewDot = document.getElementById("colorPreviewDot");
const colorPickerInput = document.getElementById("colorPickerInput");
const hexInput = document.getElementById("hexInput");
const hexError = document.getElementById("hexError");
const recentColorsRow = document.getElementById("recentColorsRow");

const stickerGrid = document.getElementById("stickerGrid");
const stickerInspector = document.getElementById("stickerInspector");
const stickerScaleInput = document.getElementById("stickerScaleInput");
const stickerScaleVal = document.getElementById("stickerScaleVal");
const stickerRotateInput = document.getElementById("stickerRotateInput");
const stickerRotateVal = document.getElementById("stickerRotateVal");
const stickerDeselectBtn = document.getElementById("stickerDeselectBtn");
const stickerDeleteBtn = document.getElementById("stickerDeleteBtn");

const submitForm = document.getElementById("submitForm");
const nameInput = document.getElementById("nameInput");
const nameCounter = document.getElementById("nameCounter");
const nameError = document.getElementById("nameError");
const wishInput = document.getElementById("wishInput");
const wishCounter = document.getElementById("wishCounter");

const clearModal = document.getElementById("clearModal");
const cancelClearBtn = document.getElementById("cancelClearBtn");
const confirmClearBtn = document.getElementById("confirmClearBtn");

const previewModal = document.getElementById("previewModal");
const previewSummary = document.getElementById("previewSummary");
const previewTreeImg = document.getElementById("previewTreeImg");
const submitErrorMsg = document.getElementById("submitErrorMsg");
const goBackBtn = document.getElementById("goBackBtn");
const confirmSubmitBtn = document.getElementById("confirmSubmitBtn");

const bgCtx = treeBgCanvas.getContext("2d");
const paintCtx = paintCanvas.getContext("2d", { willReadFrequently: true });
const overlayCtx = overlayCanvas.getContext("2d");

// Editor state
const state = {
  tool: "brush",
  color: "#D62828",
  size: 14,
  opacity: 1,
  zoom: 1,
  stickers: [],
  selectedStickerId: null,
  undoStack: [],
  redoStack: [],
  recentColors: [],
  activePointerId: null,
  interactionMode: null, // "draw" | "move" | "resize" | "rotate"
  lastPt: null,
  stickerDragStart: null,
  pendingExportLayer: null
};

let autosaveTimer = null;

function showBanner(message, type = "info") {
  statusBanner.textContent = message;
  statusBanner.className = `banner banner-${type}`;
}

function hideBanner() {
  statusBanner.className = "banner hidden";
  statusBanner.textContent = "";
}

function renderOverlay() {
  overlayCtx.clearRect(0, 0, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);
  for (const sticker of state.stickers) {
    drawSticker(overlayCtx, sticker);
  }
  if (state.selectedStickerId) {
    const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
    if (sel) {
      drawStickerControls(overlayCtx, sel);
    }
  }
}

function updateStickerInspector() {
  const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
  if (!sel) {
    stickerInspector.classList.add("hidden");
    return;
  }
  stickerInspector.classList.remove("hidden");
  const scalePct = Math.round((sel.scale || 1) * 100);
  const deg = Math.round(((sel.rotation || 0) * 180) / Math.PI);
  stickerScaleInput.value = String(scalePct);
  stickerScaleVal.textContent = `${scalePct}%`;
  stickerRotateInput.value = String(deg);
  stickerRotateVal.textContent = `${deg}°`;
}

function pushUndoSnapshot() {
  const snapshot = {
    paintDataUrl: paintCanvas.toDataURL("image/png"),
    stickers: JSON.parse(JSON.stringify(state.stickers))
  };
  state.undoStack.push(snapshot);
  if (state.undoStack.length > MAX_UNDO) {
    state.undoStack.shift();
  }
  state.redoStack = [];
  updateHistoryButtons();
}

function updateHistoryButtons() {
  undoBtn.disabled = state.undoStack.length === 0;
  redoBtn.disabled = state.redoStack.length === 0;
}

function restoreSnapshot(snapshot) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      paintCtx.clearRect(0, 0, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);
      paintCtx.drawImage(img, 0, 0);
      state.stickers = JSON.parse(JSON.stringify(snapshot.stickers || []));
      if (!state.stickers.some((s) => s.id === state.selectedStickerId)) {
        state.selectedStickerId = null;
      }
      renderOverlay();
      updateStickerInspector();
      scheduleAutosave();
      resolve();
    };
    img.src = snapshot.paintDataUrl;
  });
}

async function handleUndo() {
  if (state.undoStack.length === 0) return;
  const current = {
    paintDataUrl: paintCanvas.toDataURL("image/png"),
    stickers: JSON.parse(JSON.stringify(state.stickers))
  };
  state.redoStack.push(current);
  const prev = state.undoStack.pop();
  updateHistoryButtons();
  await restoreSnapshot(prev);
}

async function handleRedo() {
  if (state.redoStack.length === 0) return;
  const current = {
    paintDataUrl: paintCanvas.toDataURL("image/png"),
    stickers: JSON.parse(JSON.stringify(state.stickers))
  };
  state.undoStack.push(current);
  const next = state.redoStack.pop();
  updateHistoryButtons();
  await restoreSnapshot(next);
}

function scheduleAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    try {
      const payload = {
        paintDataUrl: paintCanvas.toDataURL("image/png"),
        stickers: state.stickers,
        name: nameInput.value,
        wish: wishInput.value
      };
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, 350);
}

async function loadAutosave() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return;
    const draft = JSON.parse(raw);
    if (draft.name) nameInput.value = String(draft.name).slice(0, 30);
    if (draft.wish) wishInput.value = String(draft.wish).slice(0, 140);
    updateCounters();

    if (draft.paintDataUrl && draft.paintDataUrl.startsWith("data:image/")) {
      await restoreSnapshot({
        paintDataUrl: draft.paintDataUrl,
        stickers: Array.isArray(draft.stickers) ? draft.stickers : []
      });
      state.undoStack = [];
      state.redoStack = [];
      updateHistoryButtons();
    }
  } catch {
    // Ignore corrupted draft
  }
}

function setZoom(nextZoom) {
  state.zoom = Math.min(2.2, Math.max(0.6, Number(nextZoom.toFixed(2))));
  canvasStage.style.width = `calc(min(100%, 540px) * ${state.zoom})`;
  zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
}

function setActiveTool(tool) {
  state.tool = tool;
  for (const btn of toolBtns) {
    btn.setAttribute("aria-pressed", String(btn.dataset.tool === tool));
  }
  overlayCanvas.style.cursor = tool === "select" ? "move" : "crosshair";
}

function loadRecentColors() {
  try {
    const raw = localStorage.getItem(RECENT_COLORS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    state.recentColors = Array.isArray(arr) ? arr.slice(0, 8) : [];
  } catch {
    state.recentColors = [];
  }
  renderRecentColors();
}

function recordRecentColor(hex) {
  const normalized = normalizeHex(hex);
  if (!normalized) return;
  state.recentColors = [
    normalized,
    ...state.recentColors.filter((c) => c !== normalized)
  ].slice(0, 8);
  try {
    localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(state.recentColors));
  } catch {
    // ignore
  }
  renderRecentColors();
}

function renderRecentColors() {
  recentColorsRow.replaceChildren();
  if (state.recentColors.length === 0) {
    const empty = document.createElement("span");
    empty.className = "char-count";
    empty.textContent = "Colors you paint with appear here.";
    recentColorsRow.appendChild(empty);
    return;
  }
  for (const hex of state.recentColors) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "recent-swatch";
    btn.style.backgroundColor = hex;
    btn.title = hex;
    btn.setAttribute("aria-label", `Recent color ${hex}`);
    btn.addEventListener("click", () => applyColor(hex, false));
    recentColorsRow.appendChild(btn);
  }
}

function applyColor(rawHex, recordRecent = true) {
  const normalized = normalizeHex(rawHex);
  if (!normalized) return false;
  state.color = normalized;
  colorPickerInput.value = normalized;
  hexInput.value = normalized;
  hexInput.setAttribute("aria-invalid", "false");
  hexError.classList.add("hidden");
  colorPreviewDot.style.backgroundColor = normalized;

  for (const btn of swatchGrid.querySelectorAll(".swatch-btn")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.hex === normalized));
  }

  if (recordRecent) {
    recordRecentColor(normalized);
  }
  return true;
}

function buildSwatches() {
  swatchGrid.replaceChildren();
  for (const swatch of CHRISTMAS_SWATCHES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch-btn";
    btn.dataset.hex = swatch.hex;
    btn.style.backgroundColor = swatch.hex;
    btn.title = `${swatch.name} (${swatch.hex})`;
    btn.setAttribute("aria-label", `${swatch.name} ${swatch.hex}`);
    btn.setAttribute("aria-pressed", String(swatch.hex === state.color));
    btn.addEventListener("click", () => applyColor(swatch.hex, true));
    swatchGrid.appendChild(btn);
  }
}

function buildStickerTray() {
  stickerGrid.replaceChildren();
  for (const item of STICKER_TYPES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sticker-btn";

    const img = document.createElement("img");
    img.src = createStickerPreviewDataUrl(item.type, item.defaultColor);
    img.alt = "";

    const label = document.createElement("span");
    label.textContent = item.label;

    btn.append(img, label);
    btn.addEventListener("click", () => {
      pushUndoSnapshot();
      const offset = ((state.stickers.length % 5) - 2) * 24;
      const sticker = createSticker(
        item.type,
        TREE_LOGICAL_WIDTH / 2 + offset,
        TREE_LOGICAL_HEIGHT * 0.48 + offset,
        item.type === "star" || item.type === "bell" ? "#F5C542" : state.color
      );
      state.stickers.push(sticker);
      state.selectedStickerId = sticker.id;
      renderOverlay();
      updateStickerInspector();
      scheduleAutosave();
    });

    stickerGrid.appendChild(btn);
  }
}

function getLogicalPoint(ev) {
  const rect = overlayCanvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * TREE_LOGICAL_WIDTH,
    y: ((ev.clientY - rect.top) / rect.height) * TREE_LOGICAL_HEIGHT
  };
}

function handlePointerDown(ev) {
  if (state.activePointerId !== null) return;
  ev.preventDefault();
  overlayCanvas.setPointerCapture(ev.pointerId);
  state.activePointerId = ev.pointerId;

  const pt = getLogicalPoint(ev);
  const hit = hitTestStickers(
    state.stickers,
    state.selectedStickerId,
    pt.x,
    pt.y
  );

  if (hit) {
    if (hit.kind === "delete") {
      pushUndoSnapshot();
      state.stickers = state.stickers.filter((s) => s.id !== hit.sticker.id);
      state.selectedStickerId = null;
      renderOverlay();
      updateStickerInspector();
      scheduleAutosave();
      state.interactionMode = null;
      return;
    }

    if (
      state.tool === "select" ||
      hit.sticker.id === state.selectedStickerId ||
      hit.kind !== "move"
    ) {
      pushUndoSnapshot();
      state.selectedStickerId = hit.sticker.id;
      state.interactionMode = hit.kind;
      state.stickerDragStart = {
        px: pt.x,
        py: pt.y,
        x: hit.sticker.x,
        y: hit.sticker.y,
        scale: hit.sticker.scale,
        rotation: hit.sticker.rotation,
        startDist: Math.max(10, Math.hypot(pt.x - hit.sticker.x, pt.y - hit.sticker.y)),
        startAngle: Math.atan2(pt.y - hit.sticker.y, pt.x - hit.sticker.x)
      };
      renderOverlay();
      updateStickerInspector();
      return;
    }
  }

  if (state.tool === "select") {
    state.selectedStickerId = null;
    state.interactionMode = null;
    renderOverlay();
    updateStickerInspector();
    return;
  }

  // Start painting
  state.selectedStickerId = null;
  updateStickerInspector();
  renderOverlay();

  pushUndoSnapshot();
  if (state.tool !== "eraser") {
    recordRecentColor(state.color);
  }
  state.interactionMode = "draw";
  state.lastPt = pt;
  drawStroke(paintCtx, state.tool, pt, pt, {
    color: state.color,
    size: state.size,
    opacity: state.opacity
  });
}

function handlePointerMove(ev) {
  if (state.activePointerId !== ev.pointerId || !state.interactionMode) return;
  ev.preventDefault();
  const pt = getLogicalPoint(ev);

  if (state.interactionMode === "draw") {
    drawStroke(paintCtx, state.tool, state.lastPt, pt, {
      color: state.color,
      size: state.size,
      opacity: state.opacity
    });
    state.lastPt = pt;
    return;
  }

  const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
  if (!sel || !state.stickerDragStart) return;

  if (state.interactionMode === "move") {
    sel.x = Math.max(
      20,
      Math.min(TREE_LOGICAL_WIDTH - 20, state.stickerDragStart.x + (pt.x - state.stickerDragStart.px))
    );
    sel.y = Math.max(
      20,
      Math.min(TREE_LOGICAL_HEIGHT - 20, state.stickerDragStart.y + (pt.y - state.stickerDragStart.py))
    );
  } else if (state.interactionMode === "resize") {
    const dist = Math.max(10, Math.hypot(pt.x - sel.x, pt.y - sel.y));
    const ratio = dist / state.stickerDragStart.startDist;
    sel.scale = Math.min(2.6, Math.max(0.4, state.stickerDragStart.scale * ratio));
  } else if (state.interactionMode === "rotate") {
    const angle = Math.atan2(pt.y - sel.y, pt.x - sel.x);
    sel.rotation =
      state.stickerDragStart.rotation + (angle - state.stickerDragStart.startAngle);
  }

  renderOverlay();
  updateStickerInspector();
}

function handlePointerUp(ev) {
  if (state.activePointerId !== ev.pointerId) return;
  if (overlayCanvas.hasPointerCapture(ev.pointerId)) {
    overlayCanvas.releasePointerCapture(ev.pointerId);
  }
  if (state.interactionMode) {
    scheduleAutosave();
  }
  state.activePointerId = null;
  state.interactionMode = null;
  state.lastPt = null;
  state.stickerDragStart = null;
}

function updateCounters() {
  nameCounter.textContent = `${nameInput.value.length}/30`;
  wishCounter.textContent = `${wishInput.value.length}/140`;
}

async function showAlreadySubmitted(record) {
  editorSection.classList.add("hidden");
  eventClosedSection.classList.add("hidden");
  alreadySubmittedSection.classList.remove("hidden");

  submittedMeta.textContent = `Submitted by ${record.name}`;
  submittedWish.textContent = record.message ? `“${record.message}”` : "";

  try {
    const canvas = await composeTreeWithLayers([record.layer]);
    submittedPreviewImg.src = canvas.toDataURL("image/png");
  } catch {
    submittedPreviewImg.alt = "Your submitted tree is saved on the wall.";
  }
}

async function initPageState() {
  if (!isConfigured) {
    showBanner(
      "Firebase is using placeholder keys. You can draw now; add your Firebase config in firebase-config.js to submit.",
      "info"
    );
  }

  const existing = await checkExistingSubmission();
  if (existing) {
    await showAlreadySubmitted(existing);
    return;
  }

  const open = await checkEventOpen();
  if (!open) {
    editorSection.classList.add("hidden");
    alreadySubmittedSection.classList.add("hidden");
    eventClosedSection.classList.remove("hidden");
    return;
  }

  editorSection.classList.remove("hidden");
  alreadySubmittedSection.classList.add("hidden");
  eventClosedSection.classList.add("hidden");
}

function bindEvents() {
  undoBtn.addEventListener("click", handleUndo);
  redoBtn.addEventListener("click", handleRedo);

  clearBtn.addEventListener("click", () => {
    clearModal.hidden = false;
    cancelClearBtn.focus();
  });

  cancelClearBtn.addEventListener("click", () => {
    clearModal.hidden = true;
  });

  confirmClearBtn.addEventListener("click", () => {
    pushUndoSnapshot();
    paintCtx.clearRect(0, 0, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);
    state.stickers = [];
    state.selectedStickerId = null;
    renderOverlay();
    updateStickerInspector();
    scheduleAutosave();
    clearModal.hidden = true;
  });

  zoomInBtn.addEventListener("click", () => setZoom(state.zoom + 0.2));
  zoomOutBtn.addEventListener("click", () => setZoom(state.zoom - 0.2));
  zoomResetBtn.addEventListener("click", () => setZoom(1));

  for (const btn of toolBtns) {
    btn.addEventListener("click", () => setActiveTool(btn.dataset.tool));
  }

  brushSizeInput.addEventListener("input", () => {
    state.size = Number(brushSizeInput.value);
    brushSizeVal.textContent = `${state.size} px`;
  });

  brushOpacityInput.addEventListener("input", () => {
    const pct = Number(brushOpacityInput.value);
    state.opacity = pct / 100;
    brushOpacityVal.textContent = `${pct}%`;
  });

  colorPickerInput.addEventListener("input", () => {
    applyColor(colorPickerInput.value, false);
  });
  colorPickerInput.addEventListener("change", () => {
    applyColor(colorPickerInput.value, true);
  });

  hexInput.addEventListener("input", () => {
    const normalized = normalizeHex(hexInput.value);
    if (normalized) {
      state.color = normalized;
      colorPickerInput.value = normalized;
      colorPreviewDot.style.backgroundColor = normalized;
      hexInput.setAttribute("aria-invalid", "false");
      hexError.classList.add("hidden");
    } else {
      hexInput.setAttribute("aria-invalid", "true");
      hexError.textContent = "Enter a valid HEX color like #F5C542 or #FFF.";
      hexError.classList.remove("hidden");
    }
  });

  hexInput.addEventListener("blur", () => {
    const normalized = normalizeHex(hexInput.value);
    if (normalized) {
      applyColor(normalized, true);
    }
  });

  stickerScaleInput.addEventListener("input", () => {
    const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
    if (!sel) return;
    const pct = Number(stickerScaleInput.value);
    sel.scale = pct / 100;
    stickerScaleVal.textContent = `${pct}%`;
    renderOverlay();
    scheduleAutosave();
  });

  stickerRotateInput.addEventListener("input", () => {
    const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
    if (!sel) return;
    const deg = Number(stickerRotateInput.value);
    sel.rotation = (deg * Math.PI) / 180;
    stickerRotateVal.textContent = `${deg}°`;
    renderOverlay();
    scheduleAutosave();
  });

  stickerDeselectBtn.addEventListener("click", () => {
    state.selectedStickerId = null;
    renderOverlay();
    updateStickerInspector();
  });

  stickerDeleteBtn.addEventListener("click", () => {
    if (!state.selectedStickerId) return;
    pushUndoSnapshot();
    state.stickers = state.stickers.filter((s) => s.id !== state.selectedStickerId);
    state.selectedStickerId = null;
    renderOverlay();
    updateStickerInspector();
    scheduleAutosave();
  });

  overlayCanvas.addEventListener("pointerdown", handlePointerDown);
  overlayCanvas.addEventListener("pointermove", handlePointerMove);
  overlayCanvas.addEventListener("pointerup", handlePointerUp);
  overlayCanvas.addEventListener("pointercancel", handlePointerUp);

  window.addEventListener("keydown", (ev) => {
    if (
      (ev.key === "Delete" || ev.key === "Backspace") &&
      state.selectedStickerId &&
      document.activeElement === document.body
    ) {
      ev.preventDefault();
      stickerDeleteBtn.click();
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
      ev.preventDefault();
      if (ev.shiftKey) handleRedo();
      else handleUndo();
    }
  });

  nameInput.addEventListener("input", () => {
    updateCounters();
    nameError.classList.add("hidden");
    scheduleAutosave();
  });
  wishInput.addEventListener("input", () => {
    updateCounters();
    scheduleAutosave();
  });

  submitForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    hideBanner();
    submitErrorMsg.classList.add("hidden");

    const cleanName = nameInput.value.trim();
    if (!cleanName) {
      nameError.textContent = "Please enter your name or nickname before submitting.";
      nameError.classList.remove("hidden");
      nameInput.focus();
      return;
    }

    if (!hasDrawingContent(paintCanvas, state.stickers)) {
      showBanner("Add at least a few strokes or stickers to your tree first!", "info");
      return;
    }

    try {
      const exported = exportDrawingLayer(paintCanvas, state.stickers);
      state.pendingExportLayer = exported.dataUrl;
      const mergedCanvas = await composeTreeWithLayers([exported.dataUrl]);
      previewTreeImg.src = mergedCanvas.toDataURL("image/png");
      const wishText = wishInput.value.trim();
      previewSummary.textContent = wishText
        ? `By ${cleanName} — “${wishText}”`
        : `By ${cleanName}`;
      previewModal.hidden = false;
      confirmSubmitBtn.focus();
    } catch (err) {
      showBanner(err.message || "Could not prepare your drawing preview.", "error");
    }
  });

  goBackBtn.addEventListener("click", () => {
    previewModal.hidden = true;
    state.pendingExportLayer = null;
  });

  confirmSubmitBtn.addEventListener("click", async () => {
    if (!state.pendingExportLayer) return;
    confirmSubmitBtn.disabled = true;
    goBackBtn.disabled = true;
    confirmSubmitBtn.textContent = "Posting...";
    submitErrorMsg.classList.add("hidden");

    try {
      const saved = await submitDrawing({
        name: nameInput.value,
        message: wishInput.value,
        layer: state.pendingExportLayer
      });
      localStorage.removeItem(AUTOSAVE_KEY);
      previewModal.hidden = true;
      showBanner("Your decorated tree has been posted!", "success");
      await showAlreadySubmitted(saved);
    } catch (err) {
      submitErrorMsg.textContent = err?.code
        ? formatFirebaseError(err)
        : err?.message || "Submission failed. Please try again.";
      submitErrorMsg.classList.remove("hidden");
    } finally {
      confirmSubmitBtn.disabled = false;
      goBackBtn.disabled = false;
      confirmSubmitBtn.textContent = "Confirm";
    }
  });
}

// Initialize
initSnow(snowCanvas, snowToggleBtn);
drawChristmasTree(bgCtx, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);
buildSwatches();
buildStickerTray();
loadRecentColors();
applyColor("#D62828", false);
updateCounters();
bindEvents();
await loadAutosave();
await initPageState();

onAuthStateChanged(auth, () => {
  initPageState();
});
