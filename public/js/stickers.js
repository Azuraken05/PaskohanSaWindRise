/**
 * Procedural Canvas 2D stickers: bauble, star, candy-cane, gift, bell, ribbon.
 * Users can place, move, resize, rotate, and delete stickers before submitting.
 */

export const STICKER_TYPES = [
  { type: "bauble", label: "Bauble", defaultColor: "#D62828" },
  { type: "star", label: "Star", defaultColor: "#F5C542" },
  { type: "candy-cane", label: "Candy Cane", defaultColor: "#D62828" },
  { type: "gift", label: "Gift", defaultColor: "#1B6B3A" },
  { type: "bell", label: "Bell", defaultColor: "#F5C542" },
  { type: "ribbon", label: "Ribbon", defaultColor: "#D62828" }
];

export const STICKER_BASE_RADIUS = 44;

export function createSticker(type, x, y, color) {
  return {
    id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    x,
    y,
    scale: 1,
    rotation: 0,
    color: color || "#D62828"
  };
}

/**
 * Draw a single sticker centered at (sticker.x, sticker.y) in logical coordinates.
 */
export function drawSticker(ctx, sticker) {
  ctx.save();
  ctx.translate(sticker.x, sticker.y);
  ctx.rotate(sticker.rotation || 0);
  ctx.scale(sticker.scale || 1, sticker.scale || 1);

  switch (sticker.type) {
    case "bauble":
      drawBauble(ctx, sticker.color);
      break;
    case "star":
      drawStar(ctx, sticker.color);
      break;
    case "candy-cane":
      drawCandyCane(ctx, sticker.color);
      break;
    case "gift":
      drawGift(ctx, sticker.color);
      break;
    case "bell":
      drawBell(ctx, sticker.color);
      break;
    case "ribbon":
      drawRibbon(ctx, sticker.color);
      break;
    default:
      drawBauble(ctx, sticker.color);
  }

  ctx.restore();
}

function drawBauble(ctx, color) {
  // Gold hanging ring
  ctx.strokeStyle = "#F5C542";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -37, 6, 0, Math.PI * 2);
  ctx.stroke();

  // Cap
  ctx.fillStyle = "#D4A017";
  ctx.beginPath();
  ctx.roundRect(-9, -33, 18, 10, 3);
  ctx.fill();

  // Glossy sphere
  const grad = ctx.createRadialGradient(-10, -10, 4, 0, 4, 34);
  grad.addColorStop(0, "#FFFFFF");
  grad.addColorStop(0.24, color);
  grad.addColorStop(1, "#121826");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 4, 30, 0, Math.PI * 2);
  ctx.fill();

  // Decorative gold band
  ctx.strokeStyle = "rgba(255, 226, 138, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 4, 24, 0.3, Math.PI - 0.3);
  ctx.stroke();

  // Highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.beginPath();
  ctx.ellipse(-11, -7, 5, 9, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, color) {
  const outer = 36;
  const inner = 15;
  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, outer);
  grad.addColorStop(0, "#FFF9D6");
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, "#B8840E");

  ctx.shadowColor = "rgba(255, 224, 115, 0.7)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = "#FFF3B8";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawCandyCane(ctx, stripeColor) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawPath = () => {
    ctx.beginPath();
    ctx.moveTo(14, -12);
    ctx.arc(0, -12, 14, 0, Math.PI, true);
    ctx.lineTo(-14, 30);
  };

  // White sugar base
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 15;
  drawPath();
  ctx.stroke();

  // Diagonal stripes clipped to cane
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 15;
  ctx.setLineDash([9, 10]);
  drawPath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle shine
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-17, -12);
  ctx.lineTo(-17, 28);
  ctx.stroke();
}

function drawGift(ctx, boxColor) {
  // Box body
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(-28, -14, 56, 44, 6);
  ctx.fill();

  // Lid
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(-32, -24, 64, 14, 5);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Gold ribbon cross
  ctx.fillStyle = "#F5C542";
  ctx.fillRect(-6, -24, 12, 54);
  ctx.fillRect(-28, 3, 56, 10);

  // Bow loops on top
  ctx.strokeStyle = "#F5C542";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(-10, -29, 10, 6, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(10, -29, 10, 6, 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#FFD978";
  ctx.beginPath();
  ctx.arc(0, -26, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBell(ctx, bellColor) {
  const grad = ctx.createLinearGradient(-25, -25, 25, 25);
  grad.addColorStop(0, "#FFF3B8");
  grad.addColorStop(0.45, bellColor);
  grad.addColorStop(1, "#9E700D");

  // Clapper
  ctx.fillStyle = "#7C5608";
  ctx.beginPath();
  ctx.arc(0, 26, 7, 0, Math.PI * 2);
  ctx.fill();

  // Bell dome
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-28, 22);
  ctx.quadraticCurveTo(-20, 6, -18, -10);
  ctx.arc(0, -10, 18, Math.PI, 0, false);
  ctx.quadraticCurveTo(20, 6, 28, 22);
  ctx.closePath();
  ctx.fill();

  // Top loop
  ctx.strokeStyle = "#FFD978";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -31, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Rim highlight
  ctx.strokeStyle = "#FFF4C2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-25, 21);
  ctx.lineTo(25, 21);
  ctx.stroke();
}

function drawRibbon(ctx, ribbonColor) {
  ctx.fillStyle = ribbonColor;
  ctx.strokeStyle = "rgba(255, 236, 179, 0.55)";
  ctx.lineWidth = 2;

  // Flowing tails
  ctx.beginPath();
  ctx.moveTo(-4, 2);
  ctx.lineTo(-24, 34);
  ctx.lineTo(-10, 28);
  ctx.lineTo(-3, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, 2);
  ctx.lineTo(24, 34);
  ctx.lineTo(10, 28);
  ctx.lineTo(3, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left & right bow loops
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-34, -28, -40, 16, 0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(34, -28, 40, 16, 0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center knot
  ctx.fillStyle = "#F5C542";
  ctx.beginPath();
  ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Compute screen/logical positions for the selected sticker's bounding box & handles.
 */
export function getStickerHandles(sticker) {
  const half = STICKER_BASE_RADIUS * (sticker.scale || 1);
  const rot = sticker.rotation || 0;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);

  const rotatePt = (lx, ly) => ({
    x: sticker.x + lx * cos - ly * sin,
    y: sticker.y + lx * sin + ly * cos
  });

  return {
    half,
    rotateHandle: rotatePt(0, -(half + 28)),
    resizeHandle: rotatePt(half, half),
    deleteHandle: rotatePt(half, -half)
  };
}

/**
 * Draw selection box + Rotate, Resize, and Delete handles on the overlay canvas.
 */
export function drawStickerControls(ctx, sticker) {
  const { half, rotateHandle, resizeHandle, deleteHandle } =
    getStickerHandles(sticker);

  ctx.save();
  ctx.translate(sticker.x, sticker.y);
  ctx.rotate(sticker.rotation || 0);

  ctx.strokeStyle = "#FFD978";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(-half, -half, half * 2, half * 2);
  ctx.setLineDash([]);

  // Stem to rotate handle
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(0, -(half + 28));
  ctx.stroke();
  ctx.restore();

  // Rotate handle (top)
  drawHandleCircle(ctx, rotateHandle.x, rotateHandle.y, "#64B5F6", "↻");
  // Resize handle (bottom-right)
  drawHandleCircle(ctx, resizeHandle.x, resizeHandle.y, "#F5C542", "⤡");
  // Delete handle (top-right)
  drawHandleCircle(ctx, deleteHandle.x, deleteHandle.y, "#FF6B6B", "✕");
}

function drawHandleCircle(ctx, x, y, bg, glyph) {
  ctx.save();
  ctx.fillStyle = bg;
  ctx.strokeStyle = "#081226";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#081226";
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(glyph, x, y + 0.5);
  ctx.restore();
}

/**
 * Hit-test handles and stickers (top-most sticker first).
 */
export function hitTestStickers(stickers, selectedId, px, py) {
  if (selectedId) {
    const sel = stickers.find((s) => s.id === selectedId);
    if (sel) {
      const h = getStickerHandles(sel);
      if (Math.hypot(px - h.deleteHandle.x, py - h.deleteHandle.y) <= 18) {
        return { kind: "delete", sticker: sel };
      }
      if (Math.hypot(px - h.rotateHandle.x, py - h.rotateHandle.y) <= 18) {
        return { kind: "rotate", sticker: sel };
      }
      if (Math.hypot(px - h.resizeHandle.x, py - h.resizeHandle.y) <= 18) {
        return { kind: "resize", sticker: sel };
      }
    }
  }

  for (let i = stickers.length - 1; i >= 0; i -= 1) {
    const s = stickers[i];
    const half = STICKER_BASE_RADIUS * (s.scale || 1);
    const dx = px - s.x;
    const dy = py - s.y;
    const rot = -(s.rotation || 0);
    const lx = dx * Math.cos(rot) - dy * Math.sin(rot);
    const ly = dx * Math.sin(rot) + dy * Math.cos(rot);
    if (Math.abs(lx) <= half + 6 && Math.abs(ly) <= half + 6) {
      return { kind: "move", sticker: s };
    }
  }

  return null;
}

/**
 * Render a mini preview thumbnail of a sticker type for the sticker tray buttons.
 */
export function createStickerPreviewDataUrl(type, color) {
  const c = document.createElement("canvas");
  c.width = 72;
  c.height = 72;
  const ctx = c.getContext("2d");
  ctx.save();
  ctx.translate(36, 36);
  ctx.scale(0.68, 0.68);
  drawSticker(ctx, { type, x: 0, y: 0, scale: 1, rotation: 0, color });
  ctx.restore();
  return c.toDataURL("image/png");
}
