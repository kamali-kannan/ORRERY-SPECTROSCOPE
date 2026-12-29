/**
 * Orrery Spectroscope - Phase 1 Core Engine
 * Initializes HTML5 Canvas, DPR scaling, game loop, and basic input/state architecture.
 */

class OrreryEngine {
  constructor(canvasId, statusId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.statusEl = document.getElementById(statusId);

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.pointer = { x: 0, y: 0, down: false };
    this.bindEvents();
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
  }

  init() {
    this.resize();
    this.lastTime = performance.now();
    if (this.statusEl) {
      this.statusEl.textContent = "Canvas Ready";
    }
    this.loop(this.lastTime);
  }

  update(dt) {
    this.elapsed += dt;
  }

  render() {
    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 2;

    // Clear space background
    ctx.fillStyle = "#070913";
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle calibration ring to verify canvas & loop
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(cx, cy) * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    // Central star placeholder
    const pulse = 1 + Math.sin(this.elapsed * 2) * 0.06;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(cx, cy, 10 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
