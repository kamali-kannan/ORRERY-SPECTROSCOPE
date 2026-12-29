/**
 * Orrery Spectroscope - Phase 2: Antique Brass Celestial Observatory
 * Single-screen 2D Canvas scene with rendering loop, observatory background,
 * antique brass orrery compound, and responsive game boundaries.
 */

class OrreryEngine {
  constructor(canvasId, statusId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.statusEl = document.getElementById(statusId);

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Responsive game boundaries
    this.bounds = {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      cx: 0,
      cy: 0,
      orreryRadius: 0
    };

    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.pointer = { x: 0, y: 0, down: false };
    this.stars = this.createStarfield(140);
    this.bindEvents();
  }

  createStarfield(count) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        nx: Math.random(),
        ny: Math.random(),
        radius: 0.5 + Math.random() * 1.4,
        alpha: 0.25 + Math.random() * 0.65,
        twinkleSpeed: 0.8 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2
      });
    }
    return stars;
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());

    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
    });

    this.canvas.addEventListener("pointerdown", () => {
      this.pointer.down = true;
    });

    window.addEventListener("pointerup", () => {
      this.pointer.down = false;
    });
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Compute responsive single-screen game boundaries with HUD margin
    const topMargin = 76;
    const sideMargin = 24;
    const bottomMargin = 24;

    const availW = Math.max(240, this.width - sideMargin * 2);
    const availH = Math.max(240, this.height - topMargin - bottomMargin);

    this.bounds = {
      x: sideMargin,
      y: topMargin,
      width: availW,
      height: availH,
      cx: sideMargin + availW / 2,
      cy: topMargin + availH / 2,
      orreryRadius: Math.min(availW, availH) * 0.44
    };
  }

  init() {
    this.resize();
    this.lastTime = performance.now();
    if (this.statusEl) {
      this.statusEl.textContent = "Observatory Active";
    }
    this.loop(this.lastTime);
  }

  update(dt) {
    this.elapsed += dt;
  }

  renderBackground(ctx) {
    const { cx, cy, orreryRadius } = this.bounds;

    // Deep observatory dome sky gradient
    const skyGrad = ctx.createRadialGradient(cx, cy, orreryRadius * 0.1, cx, cy, Math.max(this.width, this.height) * 0.75);
    skyGrad.addColorStop(0, "#10172d");
    skyGrad.addColorStop(0.55, "#090d1b");
    skyGrad.addColorStop(1, "#04060c");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Twinkling starfield
    for (const s of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(this.elapsed * s.twinkleSpeed + s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.nx * this.width, s.ny * this.height, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Observatory dome structural ribs
    ctx.save();
    ctx.strokeStyle = "rgba(180, 138, 68, 0.08)";
    ctx.lineWidth = 1.5;
    const ribCount = 8;
    const outerR = Math.max(this.width, this.height) * 0.75;
    for (let i = 0; i < ribCount; i++) {
      const angle = (i / ribCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * (orreryRadius * 1.08), cy + Math.sin(angle) * (orreryRadius * 1.08));
      ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderOrreryCompound(ctx) {
    const { cx, cy, orreryRadius } = this.bounds;
    if (orreryRadius <= 0) return;

    ctx.save();

    // Outer antique brass bezel
    const bezelGrad = ctx.createLinearGradient(cx - orreryRadius, cy - orreryRadius, cx + orreryRadius, cy + orreryRadius);
    bezelGrad.addColorStop(0, "#d4a853");
    bezelGrad.addColorStop(0.5, "#8c6223");
    bezelGrad.addColorStop(1, "#c99a45");

    ctx.strokeStyle = bezelGrad;
    ctx.lineWidth = Math.max(4, orreryRadius * 0.032);
    ctx.beginPath();
    ctx.arc(cx, cy, orreryRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Graduated degree ticks on outer bezel
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.elapsed * 0.02);
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const isMajor = deg % 30 === 0;
      const inner = orreryRadius * (isMajor ? 0.91 : 0.945);
      const outer = orreryRadius * 0.98;
      ctx.strokeStyle = isMajor ? "rgba(245, 208, 125, 0.75)" : "rgba(212, 168, 83, 0.35)";
      ctx.lineWidth = isMajor ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
      ctx.lineTo(Math.cos(rad) * outer, Math.sin(rad) * outer);
      ctx.stroke();
    }
    ctx.restore();

    // Concentric brass orbital tracks
    const trackRatios = [0.78, 0.58, 0.38];
    trackRatios.forEach((ratio, idx) => {
      const r = orreryRadius * ratio;
      ctx.strokeStyle = idx % 2 === 0 ? "rgba(212, 168, 83, 0.38)" : "rgba(56, 189, 248, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating brass arm/node on each track
      const speed = (idx % 2 === 0 ? 1 : -1) * (0.25 + idx * 0.14);
      const angle = this.elapsed * speed + idx * 1.4;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;

      ctx.strokeStyle = "rgba(180, 138, 68, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = idx === 1 ? "#38bdf8" : "#e5b869";
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3.5, orreryRadius * 0.022), 0, Math.PI * 2);
      ctx.fill();
    });

    // Central brass-mounted sun & corona
    const sunRadius = Math.max(10, orreryRadius * 0.075);
    const corona = ctx.createRadialGradient(cx, cy, sunRadius * 0.2, cx, cy, sunRadius * 2.6);
    corona.addColorStop(0, "rgba(251, 191, 36, 0.95)");
    corona.addColorStop(0.45, "rgba(245, 158, 11, 0.35)");
    corona.addColorStop(1, "rgba(245, 158, 11, 0)");

    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, sunRadius * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#8c6223";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    this.renderBackground(ctx);
    this.renderOrreryCompound(ctx);
  }

  loop(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const engine = new OrreryEngine("gameCanvas", "statusDisplay");
  engine.init();
});
