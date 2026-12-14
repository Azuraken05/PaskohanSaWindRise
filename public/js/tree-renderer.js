export const TREE_LOGICAL_WIDTH = 900;
export const TREE_LOGICAL_HEIGHT = 1200;

/**
 * Draw the locked Christmas tree background procedurally in code.
 * Scales cleanly to any target (width, height) while preserving the 3:4 proportions.
 */
export function drawChristmasTree(
  ctx,
  width = TREE_LOGICAL_WIDTH,
  height = TREE_LOGICAL_HEIGHT
) {
  ctx.save();
  ctx.scale(width / TREE_LOGICAL_WIDTH, height / TREE_LOGICAL_HEIGHT);

  const W = TREE_LOGICAL_WIDTH;
  const H = TREE_LOGICAL_HEIGHT;

  // Deep festive night backdrop behind the tree
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, "#061125");
  skyGrad.addColorStop(0.55, "#0b1e3f");
  skyGrad.addColorStop(1, "#10274d");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft WindRise emerald-teal & gold winter aurora
  const aurora = ctx.createRadialGradient(220, 180, 20, 260, 220, 380);
  aurora.addColorStop(0, "rgba(79, 227, 193, 0.14)");
  aurora.addColorStop(0.6, "rgba(79, 227, 193, 0.04)");
  aurora.addColorStop(1, "rgba(8, 20, 43, 0)");
  ctx.fillStyle = aurora;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient stars in the night sky
  const starPoints = [
    [110, 95, 2.2], [210, 175, 1.8], [320, 72, 2.4], [585, 86, 2.1],
    [710, 155, 2.5], [810, 110, 1.9], [140, 320, 1.7], [770, 310, 2.0],
    [95, 510, 1.6], [820, 480, 1.8], [160, 740, 1.5], [785, 720, 1.6]
  ];
  for (const [sx, sy, sr] of starPoints) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 238, 185, 0.55)";
    ctx.fill();
  }

  // Warm golden aura behind the tree
  const glow = ctx.createRadialGradient(W / 2, 560, 40, W / 2, 560, 460);
  glow.addColorStop(0, "rgba(245, 197, 66, 0.16)");
  glow.addColorStop(0.55, "rgba(62, 145, 110, 0.10)");
  glow.addColorStop(1, "rgba(8, 20, 43, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Snow-covered ground hill at the bottom
  const snowGround = ctx.createLinearGradient(0, 1020, 0, H);
  snowGround.addColorStop(0, "#dbe9ff");
  snowGround.addColorStop(0.5, "#b9cff0");
  snowGround.addColorStop(1, "#8ea9d4");
  ctx.beginPath();
  ctx.moveTo(0, 1075);
  ctx.quadraticCurveTo(W * 0.25, 1030, W * 0.5, 1045);
  ctx.quadraticCurveTo(W * 0.78, 1060, W, 1035);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = snowGround;
  ctx.fill();

  // Soft shadow on snow under tree
  ctx.beginPath();
  ctx.ellipse(W / 2, 1075, 235, 34, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(12, 27, 58, 0.35)";
  ctx.fill();

  // Wooden trunk
  const trunkGrad = ctx.createLinearGradient(405, 920, 495, 920);
  trunkGrad.addColorStop(0, "#4b2c1a");
  trunkGrad.addColorStop(0.45, "#74472c");
  trunkGrad.addColorStop(1, "#3b2113");
  ctx.fillStyle = trunkGrad;
  ctx.beginPath();
  ctx.roundRect(410, 915, 80, 158, 12);
  ctx.fill();

  // Layered evergreen boughs (bottom to top)
  const tiers = [
    { topY: 575, bottomY: 965, halfWidth: 345, curveDip: 34, cTop: "#19633c", cBot: "#0c3b23" },
    { topY: 425, bottomY: 790, halfWidth: 288, curveDip: 28, cTop: "#1f7347", cBot: "#0f4629" },
    { topY: 295, bottomY: 615, halfWidth: 226, curveDip: 24, cTop: "#248451", cBot: "#135230" },
    { topY: 185, bottomY: 445, halfWidth: 162, curveDip: 18, cTop: "#2b945c", cBot: "#175e38" },
    { topY: 96, bottomY: 292, halfWidth: 100, curveDip: 12, cTop: "#33a368", cBot: "#1c6b41" }
  ];

  for (const t of tiers) {
    const cx = W / 2;
    const leftX = cx - t.halfWidth;
    const rightX = cx + t.halfWidth;

    const grad = ctx.createLinearGradient(cx, t.topY, cx, t.bottomY);
    grad.addColorStop(0, t.cTop);
    grad.addColorStop(1, t.cBot);

    ctx.beginPath();
    ctx.moveTo(cx, t.topY);
    ctx.quadraticCurveTo(cx + t.halfWidth * 0.42, (t.topY + t.bottomY) * 0.52, rightX, t.bottomY - 14);
    ctx.quadraticCurveTo(cx + t.halfWidth * 0.5, t.bottomY + t.curveDip, cx, t.bottomY + 8);
    ctx.quadraticCurveTo(cx - t.halfWidth * 0.5, t.bottomY + t.curveDip, leftX, t.bottomY - 14);
    ctx.quadraticCurveTo(cx - t.halfWidth * 0.42, (t.topY + t.bottomY) * 0.52, cx, t.topY);
    ctx.closePath();

    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Subtle needle highlights along the tier
    ctx.strokeStyle = "rgba(130, 224, 170, 0.16)";
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i += 1) {
      const startX = cx + i * (t.halfWidth * 0.12);
      const startY = t.topY + (t.bottomY - t.topY) * 0.25 + Math.abs(i) * 8;
      const endX = cx + i * (t.halfWidth * 0.23);
      const endY = t.bottomY - 14;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    // Soft snow frost along the lower bough rim
    ctx.strokeStyle = "rgba(232, 244, 255, 0.26)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftX + 14, t.bottomY - 12);
    ctx.quadraticCurveTo(cx - t.halfWidth * 0.45, t.bottomY + t.curveDip - 2, cx, t.bottomY + 6);
    ctx.quadraticCurveTo(cx + t.halfWidth * 0.45, t.bottomY + t.curveDip - 2, rightX - 14, t.bottomY - 12);
    ctx.stroke();
  }

  // Subtle garland guide ribbons (very faint so user art shines)
  ctx.strokeStyle = "rgba(245, 197, 66, 0.18)";
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 12]);
  const garlands = [
    [355, 290, 450, 345, 545, 290],
    [290, 455, 450, 535, 610, 455],
    [225, 635, 450, 730, 675, 635],
    [175, 815, 450, 920, 725, 815]
  ];
  for (const [x1, y1, qx, qy, x2, y2] of garlands) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(qx, qy, x2, y2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Wooden holiday plaque at the base of the tree
  drawWindRisePlaque(ctx, W / 2, 1118);

  // Top glowing star outline (kept warm & inviting; users can still add their own star!)
  drawTopTreeGlow(ctx, W / 2, 92);

  ctx.restore();
}

function drawWindRisePlaque(ctx, cx, cy) {
  ctx.save();
  ctx.fillStyle = "rgba(10, 22, 46, 0.35)";
  ctx.beginPath();
  ctx.roundRect(cx - 102, cy - 20, 204, 46, 12);
  ctx.fill();

  const wood = ctx.createLinearGradient(cx - 100, cy - 22, cx + 100, cy + 22);
  wood.addColorStop(0, "#4b2c1a");
  wood.addColorStop(0.5, "#6b4128");
  wood.addColorStop(1, "#3f2414");
  ctx.fillStyle = wood;
  ctx.strokeStyle = "#f5c542";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - 100, cy - 24, 200, 44, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffd978";
  ctx.font = "bold 20px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("✦ WindRise ✦", cx, cy - 2);
  ctx.restore();
}

function drawTopTreeGlow(ctx, cx, cy) {
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
  halo.addColorStop(0, "rgba(255, 232, 138, 0.72)");
  halo.addColorStop(0.5, "rgba(245, 197, 66, 0.22)");
  halo.addColorStop(1, "rgba(245, 197, 66, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Load an image from a URL / data URL cleanly.
 */
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load drawing image"));
    img.src = src;
  });
}

/**
 * Render the base tree + one or more transparent layer data URLs onto a single canvas.
 */
export async function composeTreeWithLayers(
  layerUrls,
  width = TREE_LOGICAL_WIDTH,
  height = TREE_LOGICAL_HEIGHT
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  drawChristmasTree(ctx, width, height);

  const images = await Promise.allSettled(layerUrls.map((url) => loadImage(url)));
  for (const res of images) {
    if (res.status === "fulfilled") {
      ctx.drawImage(res.value, 0, 0, width, height);
    }
  }
  return canvas;
}
