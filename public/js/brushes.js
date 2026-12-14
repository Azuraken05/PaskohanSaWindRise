/**
 * Drawing brush implementations for the transparent user layer.
 * Supports: brush, eraser, glitter, snow, lights.
 */

export const CHRISTMAS_SWATCHES = [
  { name: "Crimson Red", hex: "#D62828" },
  { name: "Berry Red", hex: "#9E1B32" },
  { name: "Pine Green", hex: "#1B6B3A" },
  { name: "Holly Green", hex: "#2FA84F" },
  { name: "Warm Gold", hex: "#F5C542" },
  { name: "Amber Glow", hex: "#FF9F1C" },
  { name: "Silver Frost", hex: "#C8D3E6" },
  { name: "Snow White", hex: "#FFFFFF" },
  { name: "Ice Blue", hex: "#64B5F6" },
  { name: "Royal Blue", hex: "#1D4ED8" }
];

function drawSparkleStar(ctx, x, y, radius, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.lineTo(
      Math.cos(angle + Math.PI / 4) * (radius * 0.35),
      Math.sin(angle + Math.PI / 4) * (radius * 0.35)
    );
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGlowingLight(ctx, x, y, size, color, opacity) {
  ctx.save();
  const haloR = Math.max(10, size * 1.35);
  const coreR = Math.max(3, size * 0.38);

  const grad = ctx.createRadialGradient(x, y, coreR * 0.2, x, y, haloR);
  grad.addColorStop(0, "#FFFFFF");
  grad.addColorStop(0.28, color);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.globalAlpha = Math.min(1, opacity * 0.92);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = opacity;
  ctx.fillStyle = "#FFFDF2";
  ctx.beginPath();
  ctx.arc(x, y, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSnowPuff(ctx, x, y, size, opacity) {
  ctx.save();
  const r = Math.max(4, size * 0.65);
  const grad = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  grad.addColorStop(0.65, "rgba(225, 240, 255, 0.72)");
  grad.addColorStop(1, "rgba(225, 240, 255, 0)");
  ctx.globalAlpha = opacity;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw a continuous stroke segment between two points on the paint canvas.
 */
export function drawStroke(ctx, tool, from, to, options) {
  const { color, size, opacity } = options;

  if (tool === "brush" || tool === "eraser") {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = size;
    ctx.globalAlpha = tool === "eraser" ? 1 : opacity;
    ctx.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = color;

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    // Single-point tap support
    if (from.x === to.x && from.y === to.y) {
      ctx.lineTo(to.x + 0.01, to.y + 0.01);
    } else {
      ctx.lineTo(to.x, to.y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  if (tool === "glitter") {
    const step = Math.max(5, size * 0.35);
    const count = Math.max(1, Math.ceil(dist / step));
    const spread = size * 0.95;

    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0 : i / count;
      const bx = from.x + dx * t;
      const by = from.y + dy * t;
      const specks = 3;
      for (let s = 0; s < specks; s += 1) {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * spread;
        const px = bx + Math.cos(angle) * r;
        const py = by + Math.sin(angle) * r;
        const sparkleSize = 2 + Math.random() * (size * 0.28);
        const tint =
          s % 3 === 0 ? "#FFF8DC" : s % 3 === 1 ? color : "#FFD978";
        drawSparkleStar(
          ctx,
          px,
          py,
          sparkleSize,
          tint,
          opacity * (0.55 + Math.random() * 0.45)
        );
      }
    }
    return;
  }

  if (tool === "snow") {
    const step = Math.max(4, size * 0.35);
    const count = Math.max(1, Math.ceil(dist / step));
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0 : i / count;
      const px = from.x + dx * t + (Math.random() - 0.5) * size * 0.45;
      const py = from.y + dy * t + (Math.random() - 0.5) * size * 0.45;
      drawSnowPuff(ctx, px, py, size * (0.7 + Math.random() * 0.4), opacity);
    }
    return;
  }

  if (tool === "lights") {
    // Space bulbs out nicely along the drag path
    const spacing = Math.max(18, size * 1.45);
    if (dist === 0) {
      drawGlowingLight(ctx, to.x, to.y, size, color, opacity);
      return;
    }
    const count = Math.max(1, Math.floor(dist / spacing));
    for (let i = 0; i <= count; i += 1) {
      const t = count === 0 ? 1 : i / count;
      const px = from.x + dx * t;
      const py = from.y + dy * t;
      drawGlowingLight(ctx, px, py, size, color, opacity);
    }
  }
}
