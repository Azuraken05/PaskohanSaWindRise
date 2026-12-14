const SNOW_PREF_KEY = "cct_snow_enabled";

/**
 * Gentle falling snow animation with an accessible on/off toggle
 * and automatic respect for prefers-reduced-motion.
 */
export function initSnow(canvas, toggleButton) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stored = localStorage.getItem(SNOW_PREF_KEY);

  let enabled =
    stored !== null ? stored === "true" : !motionQuery.matches;
  let rafId = null;
  let width = 0;
  let height = 0;
  let flakes = [];

  function createFlakes() {
    const count = Math.min(85, Math.max(28, Math.floor((width * height) / 22000)));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.6,
      speedY: 0.35 + Math.random() * 0.95,
      drift: (Math.random() - 0.5) * 0.45,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5
    }));
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    createFlakes();
  }

  function updateButtonUI() {
    if (!toggleButton) return;
    toggleButton.setAttribute("aria-pressed", String(enabled));
    toggleButton.textContent = enabled ? "Snow: On" : "Snow: Off";
  }

  function step() {
    if (!enabled) return;
    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      f.phase += 0.015;
      f.y += f.speedY;
      f.x += f.drift + Math.sin(f.phase) * 0.3;

      if (f.y > height + 6) {
        f.y = -6;
        f.x = Math.random() * width;
      }
      if (f.x > width + 6) f.x = -6;
      if (f.x < -6) f.x = width + 6;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(240, 247, 255, ${f.alpha})`;
      ctx.fill();
    }

    rafId = window.requestAnimationFrame(step);
  }

  function start() {
    if (rafId !== null) return;
    resize();
    rafId = window.requestAnimationFrame(step);
  }

  function stop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    ctx.clearRect(0, 0, width, height);
  }

  function setEnabled(next, persist = true) {
    enabled = Boolean(next);
    if (persist) {
      localStorage.setItem(SNOW_PREF_KEY, String(enabled));
    }
    updateButtonUI();
    if (enabled) {
      start();
    } else {
      stop();
    }
  }

  window.addEventListener("resize", () => {
    if (enabled) resize();
  });

  motionQuery.addEventListener("change", (ev) => {
    if (ev.matches && localStorage.getItem(SNOW_PREF_KEY) === null) {
      setEnabled(false, false);
    }
  });

  if (toggleButton) {
    toggleButton.addEventListener("click", () => {
      setEnabled(!enabled, true);
    });
  }

  updateButtonUI();
  if (enabled) {
    start();
  }
}
