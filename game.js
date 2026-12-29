/**
 * Orrery Spectroscope - Phase 4: Game Controls & State Management
 * Keyboard & mouse controls for selecting and rotating planetary mechanisms,
 * plus playing, paused, won, and lost states with instant restart.
 */

class OrreryEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");

    // HUD elements
    this.hudLevelEl = document.getElementById("hudLevel");
    this.hudTimerEl = document.getElementById("hudTimer");
    this.hudScoreEl = document.getElementById("hudScore");
    this.hudProgressEl = document.getElementById("hudProgress");
    this.hudTideEl = document.getElementById("hudTide");
    this.statusEl = document.getElementById("statusDisplay");
    this.btnPause = document.getElementById("btnPause");
    this.btnRestart = document.getElementById("btnRestart");
    this.btnMenu = document.getElementById("btnMenu");
    this.tutorialBannerEl = document.getElementById("tutorialBanner");

    // Menu & State overlay
    this.menuOverlay = document.getElementById("menuOverlay");
    this.panels = {
      main: document.getElementById("panelMain"),
      levels: document.getElementById("panelLevels"),
      instructions: document.getElementById("panelInstructions"),
      settings: document.getElementById("panelSettings"),
      state: document.getElementById("panelState")
    };

    this.stateEyebrowEl = document.getElementById("stateEyebrow");
    this.stateTitleEl = document.getElementById("stateTitle");
    this.stateMessageEl = document.getElementById("stateMessage");
    this.btnStatePrimary = document.getElementById("btnStatePrimary");
    this.btnStateRestart = document.getElementById("btnStateRestart");
    this.btnStateMenu = document.getElementById("btnStateMenu");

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

    // Game state: "menu" | "playing" | "paused" | "won" | "lost"
    this.state = "menu";
    this.level = 1;
    this.stage = 1;
    this.maxStages = 1;
    this.attempts = 3;
    this.score = 0;
    this.timeLeft = 60;
    this.settings = {
      effects: true,
      speed: 1,
      sound: true
    };

    // Planetary mechanisms (3 concentric rings)
    this.rings = [];
    this.shadows = [];
    this.selectedRing = 0;
    this.selectedRingB = 0;
    this.dualNetwork = false;
    this.alignTolerance = 0.14; // radians (~8 deg)

    // Input state
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false, lastAngle: 0 };

    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.stars = this.createStarfield(140);
    this.progress = this.loadProgress();
    this.setupLevelData(1);
    this.bindEvents();
    this.bindMenuEvents();
    this.updateLevelCards();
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

  setupLevelData(level) {
    const durations = { 1: 60, 2: 50, 3: 45, 4: 40, 5: 40 };
    this.timeLeft = durations[level] || 60;
    this.stage = 1;
    this.maxStages = level >= 4 ? 2 : 1;
    this.attempts = level >= 4 ? 3 : Infinity;
    this.selectedRing = 0;
    this.selectedRingB = 0;
    this.dualNetwork = level >= 3;
    const tidePeriod = level === 1 ? 8 : level === 2 ? 6.5 : level === 3 ? 5.5 : 5.0;
    this.tide = {
      phase: "Flood",
      direction: 1,
      period: tidePeriod,
      timer: tidePeriod,
      warningThreshold: 2.0
    };

    // Moving celestial shadows that obstruct beam paths (active in Level 2+)
    this.shadows = level >= 2
      ? [
          { ratio: 0.48, angle: 0.8, speed: 0.35, radius: 11 },
          { ratio: 0.68, angle: 3.9, speed: -0.28, radius: 13 }
        ]
      : [];

    const ratios = [0.78, 0.58, 0.38];
    const colors = ["#e5b869", "#38bdf8", "#f472b6"];
    const elements = [
      { symbol: "H", name: "Hydrogen", lines: [0.18, 0.48, 0.82] },
      { symbol: "He", name: "Helium", lines: [0.25, 0.62, 0.88] },
      { symbol: "Na", name: "Sodium", lines: [0.35, 0.52, 0.74] }
    ];

    this.rings = ratios.map((ratio, idx) => {
      const targetAngle = ((idx * 2.1 + level * 1.15) % (Math.PI * 2));
      const offset = 1.2 + idx * 0.65;
      // Mechanical movement limits (full 360 for ring 0, constrained arc for inner/outer)
      const hasLimit = idx === 2 && level >= 2;
      const minAngle = hasLimit ? targetAngle - Math.PI * 0.85 : -Infinity;
      const maxAngle = hasLimit ? targetAngle + Math.PI * 0.85 : Infinity;
      const startAngle = hasLimit
        ? targetAngle - 1.1
        : (targetAngle + offset) % (Math.PI * 2);

      const startAngleB = (targetAngle + Math.PI + 0.8) % (Math.PI * 2);
      const targetAngleB = (targetAngle + Math.PI) % (Math.PI * 2);
      const elementsB = [
        { symbol: "Fe", name: "Iron", lines: [0.22, 0.55, 0.78] },
        { symbol: "Ca", name: "Calcium", lines: [0.3, 0.6, 0.85] },
        { symbol: "Mg", name: "Magnesium", lines: [0.15, 0.45, 0.7] }
      ];

      return {
        ratio,
        color: colors[idx],
        element: elements[idx],
        elementB: elementsB[idx],
        angle: startAngle,
        targetInputAngle: startAngle,
        targetAngle,
        angleB: startAngleB,
        targetInputAngleB: startAngleB,
        targetAngleB,
        minAngle,
        maxAngle,
        hasLimit,
        retrograde: idx === 1 || (level >= 2 && idx === 2),
        retrogradeActive: level >= 2 && (idx === 1 || idx === 2),
        retrogradeSpeed: (idx % 2 === 0 ? 1 : -1) * (0.22 + level * 0.05),
        cyclePeriod: Math.max(2.5, 4.5 - level * 0.5),
        cycleTimer: Math.max(2.5, 4.5 - level * 0.5),
        epicycleAngle: idx * 0.9,
        epicycleRadius: 16 + idx * 4,
        epicycleSpeed: (idx % 2 === 0 ? 1 : -1) * (1.4 + idx * 0.45),
        aligned: false,
        locked: false,
        lockedB: false
      };
    });
  }

  clampRingAngle(ring, angle) {
    if (ring.hasLimit) {
      return Math.max(ring.minAngle, Math.min(ring.maxAngle, angle));
    }
    return this.normalizeAngle(angle);
  }
  normalizeAngle(a) {
    const twoPi = Math.PI * 2;
    return ((a % twoPi) + twoPi) % twoPi;
  }

  angleDiff(a, b) {
    const d = Math.abs(this.normalizeAngle(a) - this.normalizeAngle(b));
    return Math.min(d, Math.PI * 2 - d);
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
      }
      this.keys.add(e.key.toLowerCase());

      if (e.key === "1" || e.key === "2" || e.key === "3") {
        this.selectedRing = Number(e.key) - 1;
      } else if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
        this.selectedRing = (this.selectedRing + this.rings.length - 1) % this.rings.length;
      } else if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") {
        this.selectedRing = (this.selectedRing + 1) % this.rings.length;
      } else if (e.key.toLowerCase() === "i") {
        this.selectedRingB = (this.selectedRingB + this.rings.length - 1) % this.rings.length;
      } else if (e.key.toLowerCase() === "k") {
        this.selectedRingB = (this.selectedRingB + 1) % this.rings.length;
      } else if (e.key.toLowerCase() === "p" || e.key === "Escape") {
        if (this.state === "playing") this.pauseGame();
        else if (this.state === "paused") this.resumeGame();
      } else if (e.key.toLowerCase() === "r") {
        if (this.state !== "menu") this.restartLevel();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.state !== "playing") return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
      this.pointer.down = true;

      // Select nearest ring by distance from center
      const dx = this.pointer.x - this.bounds.cx;
      const dy = this.pointer.y - this.bounds.cy;
      const dist = Math.hypot(dx, dy);
      let bestIdx = 0;
      let bestDiff = Infinity;
      this.rings.forEach((ring, idx) => {
        const r = this.bounds.orreryRadius * ring.ratio;
        const diff = Math.abs(dist - r);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = idx;
        }
      });
      this.selectedRing = bestIdx;
      this.pointer.lastAngle = Math.atan2(dy, dx);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;

      if (this.pointer.down && this.state === "playing") {
        const dx = this.pointer.x - this.bounds.cx;
        const dy = this.pointer.y - this.bounds.cy;
        const currentAngle = Math.atan2(dy, dx);
        const delta = currentAngle - this.pointer.lastAngle;
        this.pointer.lastAngle = currentAngle;
        const ring = this.rings[this.selectedRing];
        ring.targetInputAngle = this.clampRingAngle(ring, ring.targetInputAngle + delta);
      }
    });

    window.addEventListener("pointerup", () => {
      this.pointer.down = false;
    });

    this.canvas.addEventListener("wheel", (e) => {
      if (this.state !== "playing") return;
      e.preventDefault();
      const step = (e.deltaY > 0 ? 1 : -1) * 0.08;
      const ring = this.rings[this.selectedRing];
      ring.targetInputAngle = this.clampRingAngle(ring, ring.targetInputAngle + step);
    }, { passive: false });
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
      if (this.ambientGain && this.audioCtx) {
        this.ambientGain.gain.setTargetAtTime(
          this.settings.sound ? 0.025 : 0,
          this.audioCtx.currentTime,
          0.2
        );
      }
    });

    this.btnPause.addEventListener("click", () => {
      if (this.state === "playing") this.pauseGame();
      else if (this.state === "paused") this.resumeGame();
    });

    this.btnRestart.addEventListener("click", () => {
      if (this.state !== "menu") this.restartLevel();
    });

    this.btnMenu.addEventListener("click", () => {
      this.openMenu();
    });

    this.btnStatePrimary.addEventListener("click", () => {
      if (this.state === "paused") this.resumeGame();
      else if (this.state === "won") this.startGame(this.level < 5 ? this.level + 1 : 1);
      else if (this.state === "lost") this.restartLevel();
    });

    this.btnStateRestart.addEventListener("click", () => {
      this.restartLevel();
    });

    this.btnStateMenu.addEventListener("click", () => {
      this.openMenu();
    });
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem("orrery_spectroscope_progress");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.min(5, Math.max(1, Number(parsed.unlockedLevel) || 1)),
          bestScores: parsed.bestScores || {}
        };
      }
    } catch (_) {
      // Ignore storage errors
    }
    return { unlockedLevel: 1, bestScores: {} };
  }

  saveProgress() {
    try {
      localStorage.setItem("orrery_spectroscope_progress", JSON.stringify(this.progress));
    } catch (_) {
      // Ignore storage errors
    }
  }

  updateLevelCards() {
    document.querySelectorAll(".level-card").forEach((card) => {
      const lvl = Number(card.dataset.level) || 1;
      const isUnlocked = lvl <= this.progress.unlockedLevel;
      card.disabled = !isUnlocked;
      card.classList.toggle("locked", !isUnlocked);
      const numEl = card.querySelector(".level-num");
      if (numEl) {
        const best = this.progress.bestScores[lvl];
        numEl.textContent = isUnlocked
          ? best
            ? `Level ${lvl} · Best: ${best}`
            : `Level ${lvl}`
          : `Level ${lvl} · Locked`;
      }
    });
  }

  showPanel(name) {
    Object.entries(this.panels).forEach(([key, el]) => {
      el.classList.toggle("hidden", key !== name);
    });
  }

  startAmbientMusic() {
    if (!this.settings.sound || this.ambientStarted) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      this.ambientGain = this.audioCtx.createGain();
      this.ambientGain.gain.value = 0.025;
      this.ambientGain.connect(this.audioCtx.destination);

      [110, 164.81].forEach((freq) => {
        const osc = this.audioCtx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        osc.connect(this.ambientGain);
        osc.start();
      });
      this.ambientStarted = true;
    } catch (_) {
      // Ignore audio errors
    }
  }

  playTone(freq, duration = 0.12) {
    if (!this.settings.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (_) {
      // Ignore audio errors when autoplay is blocked
    }
  }

  openMenu() {
    this.state = "menu";
    if (this.tutorialBannerEl) this.tutorialBannerEl.style.display = "none";
    this.showPanel("main");
    this.menuOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  startGame(level = 1) {
    this.startAmbientMusic();
    this.level = level;
    this.score = 0;
    this.setupLevelData(level);
    this.state = "playing";
    this.menuOverlay.classList.add("hidden");
    this.updateHUD();
  }

  restartLevel() {
    this.startGame(this.level);
  }

  pauseGame() {
    this.state = "paused";
    this.stateEyebrowEl.textContent = "Observatory Paused";
    this.stateTitleEl.textContent = "Paused";
    this.stateMessageEl.textContent = "Press P or Resume to continue calibrating.";
    this.btnStatePrimary.textContent = "Resume";
    this.showPanel("state");
    this.menuOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  resumeGame() {
    this.state = "playing";
    this.menuOverlay.classList.add("hidden");
    this.updateHUD();
  }

  winGame() {
    this.state = "won";
    this.playTone(660, 0.25);
    this.score += Math.round(this.timeLeft * 25) + this.level * 250;
    const isFinal = this.level === 5;
    if (this.level < 5 && this.progress.unlockedLevel < this.level + 1) {
      this.progress.unlockedLevel = this.level + 1;
    }
    const prevBest = this.progress.bestScores[this.level] || 0;
    if (this.score > prevBest) {
      this.progress.bestScores[this.level] = this.score;
    }
    this.saveProgress();
    this.updateLevelCards();
    this.stateEyebrowEl.textContent = isFinal ? "Observatory Restored" : "Spectrum Aligned";
    this.stateTitleEl.textContent = isFinal ? "Celestial Restoration!" : "Level Complete!";
    this.stateMessageEl.textContent = `Final Score: ${this.score} · Time Left: ${this.formatTime(this.timeLeft)}`;
    this.btnStatePrimary.textContent = this.level < 5 ? "Next Level" : "Play Again";
    this.showPanel("state");
    this.menuOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  loseGame() {
    this.state = "lost";
    this.playTone(220, 0.3);
    this.timeLeft = 0;
    this.stateEyebrowEl.textContent = "Calibration Failed";
    this.stateTitleEl.textContent = "Time Expired";
    this.stateMessageEl.textContent = "The celestial alignment window closed. Try again!";
    this.btnStatePrimary.textContent = "Try Again";
    this.showPanel("state");
    this.menuOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  formatTime(seconds) {
    const clamped = Math.max(0, seconds);
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  updateHUD() {
    this.hudLevelEl.textContent = String(this.level);
    this.hudTimerEl.textContent = this.formatTime(this.timeLeft);
    this.hudScoreEl.textContent = String(this.score);
    if (this.hudProgressEl) {
      const requiredLocks = this.dualNetwork ? this.rings.length * 2 : this.rings.length;
      let lockedCount = 0;
      for (const r of this.rings) {
        if (r.locked) lockedCount++;
        if (this.dualNetwork && r.lockedB) lockedCount++;
      }
      this.hudProgressEl.textContent = `${lockedCount}/${requiredLocks}`;
    }

    if (this.hudTideEl && this.tide) {
      if (this.state === "playing" && this.tide.timer <= this.tide.warningThreshold) {
        const nextPhase = this.tide.phase === "Flood" ? "Ebb" : "Flood";
        this.hudTideEl.textContent = `${this.tide.phase} → ${nextPhase} (${this.tide.timer.toFixed(1)}s)`;
        this.hudTideEl.style.color = "#f59e0b";
      } else {
        this.hudTideEl.textContent = this.tide.phase;
        this.hudTideEl.style.color = this.tide.phase === "Flood" ? "#38bdf8" : "#f472b6";
      }
    }

    const statusLabels = {
      menu: "Menu",
      playing: "Playing",
      paused: "Paused",
      won: "Won",
      lost: "Lost"
    };
    this.statusEl.textContent = statusLabels[this.state] || "Menu";
    this.btnPause.textContent = this.state === "paused" ? "Resume" : "Pause";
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

    if (this.state !== "playing") return;

    // Ebb & Flood tide interval updates and automatic current reversal
    this.tide.timer -= speedDt;
    if (this.tide.timer <= 0) {
      this.tide.phase = this.tide.phase === "Flood" ? "Ebb" : "Flood";
      this.tide.direction = -this.tide.direction;
      this.tide.timer = this.tide.period;
      this.playTone(this.tide.phase === "Flood" ? 392 : 330, 0.16);
    }

    // Keyboard rotation for selected planetary mechanism
    const rotSpeed = 1.9 * this.settings.speed;
    const activeRing = this.rings[this.selectedRing];
    if (this.keys.has("arrowleft") || this.keys.has("a") || this.keys.has("q")) {
      activeRing.targetInputAngle = this.clampRingAngle(activeRing, activeRing.targetInputAngle - rotSpeed * dt);
    }
    if (this.keys.has("arrowright") || this.keys.has("d") || this.keys.has("e")) {
      activeRing.targetInputAngle = this.clampRingAngle(activeRing, activeRing.targetInputAngle + rotSpeed * dt);
    }

    // Separate controls for Network B (J/L)
    if (this.dualNetwork) {
      const activeRingB = this.rings[this.selectedRingB];
      if (this.keys.has("j")) {
        activeRingB.targetInputAngleB = this.normalizeAngle(activeRingB.targetInputAngleB - rotSpeed * dt);
      }
      if (this.keys.has("l")) {
        activeRingB.targetInputAngleB = this.normalizeAngle(activeRingB.targetInputAngleB + rotSpeed * dt);
      }
    }

    // Independent epicycle arm rotation controls (Z/X) for selected ring
    if (this.keys.has("z")) {
      activeRing.epicycleAngle = this.normalizeAngle(activeRing.epicycleAngle - rotSpeed * 1.4 * dt);
    }
    if (this.keys.has("x")) {
      activeRing.epicycleAngle = this.normalizeAngle(activeRing.epicycleAngle + rotSpeed * 1.4 * dt);
    }

    // Update moving celestial shadows (coupled to tide direction)
    for (const shadow of this.shadows) {
      shadow.angle = this.normalizeAngle(
        shadow.angle + shadow.speed * this.tide.direction * speedDt
      );
    }

    // Smooth mechanical interpolation & epicycle rotation
    const smoothFactor = Math.min(1, dt * 12);
    let alignedCount = 0;
    for (const ring of this.rings) {
      // Apply gentle ebb/flood tide current drift to unlocked spectroscopes
      if (!ring.locked) {
        const tideStrength = 0.035 + (this.level - 1) * 0.015;
        ring.targetInputAngle = this.clampRingAngle(
          ring,
          ring.targetInputAngle + this.tide.direction * tideStrength * speedDt
        );
      }

      if (ring.retrogradeActive && !ring.locked) {
        ring.cycleTimer -= speedDt;
        if (ring.cycleTimer <= 0) {
          ring.retrogradeSpeed = -ring.retrogradeSpeed;
          ring.cycleTimer = ring.cyclePeriod;
        }
        ring.targetInputAngle = this.clampRingAngle(
          ring,
          ring.targetInputAngle + ring.retrogradeSpeed * speedDt
        );
        ring.epicycleSpeed = (ring.retrogradeSpeed >= 0 ? 1 : -1) * (1.8 + 0.45);
      }

      if (ring.hasLimit) {
        ring.angle += (ring.targetInputAngle - ring.angle) * smoothFactor;
      } else {
        let diff = this.normalizeAngle(ring.targetInputAngle) - this.normalizeAngle(ring.angle);
        if (diff > Math.PI) diff -= Math.PI * 2;
        if (diff < -Math.PI) diff += Math.PI * 2;
        ring.angle = this.normalizeAngle(ring.angle + diff * smoothFactor);
      }

      const wasLocked = ring.locked;
      ring.epicycleAngle = this.normalizeAngle(ring.epicycleAngle + ring.epicycleSpeed * speedDt);
      ring.obstructed = this.shadows.some(
        (s) => s.ratio < ring.ratio && this.angleDiff(s.angle, ring.angle) <= 0.16
      );
      ring.aligned = !ring.obstructed && this.angleDiff(ring.angle, ring.targetAngle) <= this.alignTolerance;
      ring.locked = ring.aligned;
      if (ring.locked && !wasLocked) {
        this.playTone(520 + alignedCount * 110, 0.14);
      }
      if (ring.locked) alignedCount++;

      if (this.dualNetwork) {
        if (!ring.lockedB) {
          const tideStrength = 0.035 + (this.level - 1) * 0.015;
          ring.targetInputAngleB = this.normalizeAngle(
            ring.targetInputAngleB + this.tide.direction * tideStrength * speedDt
          );
        }

        let diffB = this.normalizeAngle(ring.targetInputAngleB) - this.normalizeAngle(ring.angleB);
        if (diffB > Math.PI) diffB -= Math.PI * 2;
        if (diffB < -Math.PI) diffB += Math.PI * 2;
        ring.angleB = this.normalizeAngle(ring.angleB + diffB * smoothFactor);

        ring.obstructedB = this.shadows.some(
          (s) => s.ratio < ring.ratio && this.angleDiff(s.angle, ring.angleB) <= 0.16
        );
        const wasLockedB = ring.lockedB;
        ring.lockedB = !ring.obstructedB && this.angleDiff(ring.angleB, ring.targetAngleB) <= this.alignTolerance;
        if (ring.lockedB && !wasLockedB) {
          this.playTone(620 + alignedCount * 90, 0.14);
        }
        if (ring.lockedB) alignedCount++;
      }
    }

    // Activate retrograde planetary arm cycling once first elemental lock is achieved
    if (alignedCount >= 1) {
      this.rings.forEach((r) => {
        if (r.retrograde && !r.retrogradeActive) {
          r.retrogradeActive = true;
        }
      });
    }

    // Level 1 tutorial & Level 3 dual-network coordination prompt
    if (this.tutorialBannerEl) {
      if (this.level === 1 && this.state === "playing") {
        this.tutorialBannerEl.style.display = "block";
        if (alignedCount === 0) {
          this.tutorialBannerEl.textContent =
            "Tutorial: Select a ring (1-3 or click) and rotate (A/D or drag) to match an elemental lock.";
        } else {
          this.tutorialBannerEl.textContent =
            "Elemental Lock Active! Retrograde planetary arm is now cycling — lock all 3 elements.";
        }
      } else if (this.level === 3 && this.state === "playing") {
        this.tutorialBannerEl.style.display = "block";
        this.tutorialBannerEl.textContent =
          `Dual Networks: Brass (1-3 + A/D) & Cyan (I/K + J/L) — Locks: ${alignedCount}/${requiredLocks}`;
      } else if (this.level >= 4 && this.state === "playing") {
        this.tutorialBannerEl.style.display = "block";
        this.tutorialBannerEl.textContent =
          `Level ${this.level} Stage ${this.stage}/${this.maxStages} · Attempts Left: ${this.attempts} · Locks: ${alignedCount}/${requiredLocks}`;
      } else {
        this.tutorialBannerEl.style.display = "none";
      }
    }
    const requiredLocks = this.dualNetwork ? this.rings.length * 2 : this.rings.length;
    this.score = alignedCount * 100;

    if (alignedCount === requiredLocks) {
      if (this.stage < this.maxStages) {
        this.stage++;
        this.playTone(587, 0.2);
        this.rings.forEach((r, idx) => {
          r.targetAngle = this.normalizeAngle(r.targetAngle + 1.3 + idx * 0.4);
          r.targetAngleB = this.normalizeAngle(r.targetAngleB + 1.1);
          r.locked = false;
          r.lockedB = false;
        });
        this.timeLeft = 40;
      } else {
        this.winGame();
        return;
      }
    }

    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      if (this.attempts > 1 && this.level >= 4) {
        this.attempts--;
        this.timeLeft = 40;
        this.playTone(260, 0.2);
      } else {
        this.loseGame();
        return;
      }
    }

    this.updateHUD();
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

    // Planetary mechanisms
    this.rings.forEach((ring, idx) => {
      const r = orreryRadius * ring.ratio;
      const isSelected = idx === this.selectedRing && this.state === "playing";

      ctx.strokeStyle = isSelected
        ? "rgba(255, 255, 255, 0.65)"
        : ring.aligned
          ? "rgba(74, 222, 128, 0.55)"
          : "rgba(212, 168, 83, 0.35)";
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Target alignment marker & elemental lock receptor
      const tx = cx + Math.cos(ring.targetAngle) * r;
      const ty = cy + Math.sin(ring.targetAngle) * r;
      const receptorR = Math.max(7, orreryRadius * 0.036);
      ctx.strokeStyle = ring.locked ? "#4ade80" : "rgba(245, 208, 125, 0.7)";
      ctx.lineWidth = ring.locked ? 2.8 : 1.8;
      ctx.beginPath();
      ctx.arc(tx, ty, receptorR, 0, Math.PI * 2);
      ctx.stroke();

      if (ring.locked) {
        ctx.fillStyle = "rgba(74, 222, 128, 0.22)";
        ctx.fill();
        if (this.settings.effects) {
          const pulse = 1 + 0.35 * Math.sin(this.elapsed * 5);
          ctx.strokeStyle = "rgba(74, 222, 128, 0.35)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tx, ty, receptorR * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = ring.locked ? "#4ade80" : "rgba(245, 208, 125, 0.85)";
      ctx.font = "700 10px ui-monospace, SFMono-Regular, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ring.element.symbol, tx, ty);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";

      // Mechanical movement limit stops (if constrained)
      if (ring.hasLimit) {
        [ring.minAngle, ring.maxAngle].forEach((limitAngle) => {
          const lx = cx + Math.cos(limitAngle) * r;
          const ly = cy + Math.sin(limitAngle) * r;
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Planetary node & brass epicycle arm
      const px = cx + Math.cos(ring.angle) * r;
      const py = cy + Math.sin(ring.angle) * r;

      // Primary brass arm from center to planetary pivot
      ctx.strokeStyle = isSelected ? "rgba(245, 208, 125, 0.75)" : "rgba(180, 138, 68, 0.32)";
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();

      // Incident stellar light beam from central star to spectroscope prism
      ctx.save();
      if (this.settings.effects) {
        ctx.globalCompositeOperation = "lighter";
      }
      ctx.strokeStyle = ring.obstructed
        ? "rgba(239, 68, 68, 0.25)"
        : ring.aligned
          ? "rgba(253, 224, 71, 0.65)"
          : "rgba(251, 191, 36, 0.28)";
      ctx.lineWidth = ring.aligned ? 2.4 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();

      // Spectral beam dispersion fan projecting outward from the epicycle spectroscope
      const spectrum = [
        "rgba(239, 68, 68, 0.55)",
        "rgba(249, 115, 22, 0.55)",
        "rgba(234, 179, 8, 0.55)",
        "rgba(34, 197, 94, 0.55)",
        "rgba(56, 189, 248, 0.55)",
        "rgba(99, 102, 241, 0.55)",
        "rgba(168, 85, 247, 0.55)"
      ];
      const beamLength = Math.max(28, orreryRadius * (1.02 - ring.ratio));
      const spread = ring.aligned ? 0.14 : 0.22;
      spectrum.forEach((col, sIdx) => {
        const offset = ((sIdx / (spectrum.length - 1)) - 0.5) * spread;
        const rayAngle = ring.angle + offset;
        const rx = px + Math.cos(rayAngle) * beamLength;
        const ry = py + Math.sin(rayAngle) * beamLength;
        ctx.strokeStyle = col;
        ctx.lineWidth = ring.aligned ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(rx, ry);
        ctx.stroke();
      });

      // Fraunhofer absorption line pattern across the dispersed beam
      ring.element.lines.forEach((pos) => {
        const dist = beamLength * pos;
        const halfArc = spread * 0.55;
        ctx.strokeStyle = ring.locked ? "rgba(74, 222, 128, 0.9)" : "rgba(4, 6, 12, 0.85)";
        ctx.lineWidth = ring.locked ? 2 : 2.5;
        ctx.beginPath();
        ctx.arc(px, py, dist, ring.angle - halfArc, ring.angle + halfArc);
        ctx.stroke();
      });
      ctx.restore();

      // Secondary epicycle sub-arm & satellite
      const sx = px + Math.cos(ring.epicycleAngle) * ring.epicycleRadius;
      const sy = py + Math.sin(ring.epicycleAngle) * ring.epicycleRadius;

      ctx.strokeStyle = "rgba(212, 168, 83, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      // Satellite node (additional spectroscope interaction point)
      ctx.fillStyle = ring.locked ? "#4ade80" : "#cbd5e1";
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(3, orreryRadius * 0.015), 0, Math.PI * 2);
      ctx.fill();

      // Interconnected harmonic link to next epicycle arm
      const nextRing = this.rings[(idx + 1) % this.rings.length];
      const nextR = orreryRadius * nextRing.ratio;
      const nx = cx + Math.cos(nextRing.angle) * nextR;
      const ny = cy + Math.sin(nextRing.angle) * nextR;
      ctx.strokeStyle = ring.locked && nextRing.locked
        ? "rgba(74, 222, 128, 0.35)"
        : "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.setLineDash([]);

      // Primary planetary pivot node
      const nodeR = Math.max(5, orreryRadius * 0.026);
      ctx.fillStyle = ring.aligned ? "#4ade80" : ring.color;
      ctx.beginPath();
      ctx.arc(px, py, nodeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8c6223";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Retrograde cycle timing indicator around active retrograde pivot
      if (ring.retrogradeActive && !ring.locked) {
        const progress = Math.max(0, ring.cycleTimer / ring.cyclePeriod);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, nodeR + 5, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.stroke();

        const dirLabel = ring.retrogradeSpeed >= 0 ? "CW" : "CCW";
        ctx.fillStyle = "#38bdf8";
        ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText(`${dirLabel} ${ring.cycleTimer.toFixed(1)}s`, px + nodeR + 6, py + 12);
      }

      // Angle tracking readout on selected ring
      if (isSelected) {
        const deg = Math.round((this.normalizeAngle(ring.angle) * 180) / Math.PI);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
        ctx.fillText(`${deg}°`, px + nodeR + 6, py - 4);
      }

      // Network B: Secondary independent epicycle-arm spectroscope (dual spectral path)
      if (this.dualNetwork) {
        const txB = cx + Math.cos(ring.targetAngleB) * r;
        const tyB = cy + Math.sin(ring.targetAngleB) * r;
        ctx.strokeStyle = ring.lockedB ? "#4ade80" : "rgba(56, 189, 248, 0.7)";
        ctx.lineWidth = ring.lockedB ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(txB, tyB, receptorR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = ring.lockedB ? "#4ade80" : "#38bdf8";
        ctx.font = "700 10px ui-monospace, SFMono-Regular, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ring.elementB.symbol, txB, tyB);
        ctx.textAlign = "start";
        ctx.textBaseline = "alphabetic";

        const pxB = cx + Math.cos(ring.angleB) * r;
        const pyB = cy + Math.sin(ring.angleB) * r;
        const isSelectedB = idx === this.selectedRingB && this.state === "playing";

        ctx.strokeStyle = ring.obstructedB
          ? "rgba(239, 68, 68, 0.35)"
          : isSelectedB
            ? "rgba(56, 189, 248, 0.85)"
            : "rgba(56, 189, 248, 0.3)";
        ctx.lineWidth = isSelectedB ? 2.2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(pxB, pyB);
        ctx.stroke();

        // Dual spectral dispersion fan
        const beamLenB = Math.max(24, orreryRadius * (1.0 - ring.ratio));
        ["rgba(56, 189, 248, 0.55)", "rgba(129, 140, 248, 0.55)", "rgba(192, 132, 252, 0.55)"].forEach((col, bIdx) => {
          const rayA = ring.angleB + (bIdx - 1) * 0.08;
          ctx.strokeStyle = col;
          ctx.lineWidth = ring.lockedB ? 2 : 1.3;
          ctx.beginPath();
          ctx.moveTo(pxB, pyB);
          ctx.lineTo(pxB + Math.cos(rayA) * beamLenB, pyB + Math.sin(rayA) * beamLenB);
          ctx.stroke();
        });

        // Network B absorption lines
        ring.elementB.lines.forEach((pos) => {
          ctx.strokeStyle = ring.lockedB ? "rgba(74, 222, 128, 0.9)" : "rgba(4, 6, 12, 0.85)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pxB, pyB, beamLenB * pos, ring.angleB - 0.1, ring.angleB + 0.1);
          ctx.stroke();
        });

        ctx.fillStyle = ring.lockedB ? "#4ade80" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(pxB, pyB, Math.max(4, orreryRadius * 0.022), 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Render moving celestial shadows
    for (const shadow of this.shadows) {
      const sr = orreryRadius * shadow.ratio;
      const sx = cx + Math.cos(shadow.angle) * sr;
      const sy = cy + Math.sin(shadow.angle) * sr;

      ctx.fillStyle = "rgba(4, 6, 12, 0.92)";
      ctx.beginPath();
      ctx.arc(sx, sy, shadow.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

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
