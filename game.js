/**
 * Orrery Spectroscope - Phase 3: Main Menu & Interactive HUD
 * Single-screen 2D Canvas scene with Main Menu, Level Selection,
 * Instructions, Settings, and live HUD (level, timer, score, status).
 */

class OrreryEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");

    // HUD elements
    this.hudLevelEl = document.getElementById("hudLevel");
    this.hudTimerEl = document.getElementById("hudTimer");
    this.hudScoreEl = document.getElementById("hudScore");
    this.statusEl = document.getElementById("statusDisplay");
    this.btnMenu = document.getElementById("btnMenu");

    // Menu overlay & panels
    this.menuOverlay = document.getElementById("menuOverlay");
    this.panels = {
      main: document.getElementById("panelMain"),
      levels: document.getElementById("panelLevels"),
      instructions: document.getElementById("panelInstructions"),
      settings: document.getElementById("panelSettings")
    };

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.bounds = {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      cx: 0,
      cy: 0,
      orreryRadius: 0
    };

    // Game state
    this.state = "menu"; // "menu" | "playing"
    this.level = 1;
    this.score = 0;
    this.timer = 0;
    this.settings = {
      effects: true,
      speed: 1,
      sound: true
    };

    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.pointer = { x: 0, y: 0, down: false };
    this.stars = this.createStarfield(140);
    this.bindEvents();
    this.bindMenuEvents();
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

  bindMenuEvents() {
    document.getElementById("btnStartGame").addEventListener("click", () => {
      this.startGame(this.level);
    });

    document.getElementById("btnLevelSelect").addEventListener("click", () => {
      this.showPanel("levels");
    });

    document.getElementById("btnInstructions").addEventListener("click", () => {
      this.showPanel("instructions");
    });

    document.getElementById("btnSettings").addEventListener("click", () => {
      this.showPanel("settings");
    });

    document.querySelectorAll("[data-back]").forEach((btn) => {
      btn.addEventListener("click", () => this.showPanel("main"));
    });

    document.querySelectorAll(".level-card").forEach((card) => {
      card.addEventListener("click", () => {
        const selectedLevel = Number(card.dataset.level) || 1;
        this.startGame(selectedLevel);
      });
    });

    document.getElementById("settingEffects").addEventListener("change", (e) => {
      this.settings.effects = e.target.checked;
    });

    document.getElementById("settingSpeed").addEventListener("change", (e) => {
      this.settings.speed = Number(e.target.value) || 1;
    });

    document.getElementById("settingSound").addEventListener("change", (e) => {
      this.settings.sound = e.target.checked;
    });

    this.btnMenu.addEventListener("click", () => {
      this.openMenu();
    });
  }

  showPanel(name) {
    Object.entries(this.panels).forEach(([key, el]) => {
      el.classList.toggle("hidden", key !== name);
    });
  }

  openMenu() {
    this.state = "menu";
    this.showPanel("main");
    this.menuOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  startGame(level = 1) {
    this.level = level;
    this.score = 0;
    this.timer = 0;
    this.state = "playing";
    this.menuOverlay.classList.add("hidden");
    this.updateHUD();
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  updateHUD() {
    this.hudLevelEl.textContent = String(this.level);
    this.hudTimerEl.textContent = this.formatTime(this.timer);
    this.hudScoreEl.textContent = String(this.score);
    this.statusEl.textContent = this.state === "playing" ? "Observing" : "Menu";
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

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
    this.openMenu();
    this.loop(this.lastTime);
  }

  update(dt) {
    const speedDt = dt * this.settings.speed;
    this.elapsed += speedDt;

    if (this.state === "playing") {
      this.timer += dt;
      this.updateHUD();
    }
  }

  renderBackground(ctx) {
    const { cx, cy, orreryRadius } = this.bounds;

    const skyGrad = ctx.createRadialGradient(
      cx,
      cy,
      orreryRadius * 0.1,
      cx,
      cy,
      Math.max(this.width, this.height) * 0.75
    );
    skyGrad.addColorStop(0, "#10172d");
    skyGrad.addColorStop(0.55, "#090d1b");
    skyGrad.addColorStop(1, "#04060c");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (this.settings.effects) {
      for (const s of this.stars) {
        const twinkle = 0.65 + 0.35 * Math.sin(this.elapsed * s.twinkleSpeed + s.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.nx * this.width, s.ny * this.height, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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

    const bezelGrad = ctx.createLinearGradient(cx - orreryRadius, cy - orreryRadius, cx + orreryRadius, cy + orreryRadius);
    bezelGrad.addColorStop(0, "#d4a853");
    bezelGrad.addColorStop(0.5, "#8c6223");
    bezelGrad.addColorStop(1, "#c99a45");

    ctx.strokeStyle = bezelGrad;
    ctx.lineWidth = Math.max(4, orreryRadius * 0.032);
    ctx.beginPath();
    ctx.arc(cx, cy, orreryRadius, 0, Math.PI * 2);
    ctx.stroke();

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

    const trackRatios = [0.78, 0.58, 0.38];
    trackRatios.forEach((ratio, idx) => {
      const r = orreryRadius * ratio;
      ctx.strokeStyle = idx % 2 === 0 ? "rgba(212, 168, 83, 0.38)" : "rgba(56, 189, 248, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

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

    const sunRadius = Math.max(10, orreryRadius * 0.075);
    if (this.settings.effects) {
      const corona = ctx.createRadialGradient(cx, cy, sunRadius * 0.2, cx, cy, sunRadius * 2.6);
      corona.addColorStop(0, "rgba(251, 191, 36, 0.95)");
      corona.addColorStop(0.45, "rgba(245, 158, 11, 0.35)");
      corona.addColorStop(1, "rgba(245, 158, 11, 0)");

      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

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
  const engine = new OrreryEngine("gameCanvas");
  engine.init();
});
