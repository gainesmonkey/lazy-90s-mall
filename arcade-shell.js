// SUNRISE PLAZA 1994 ARCADE SHELL - Shared 10-Cabinet Engine
// Handles: 10-game cabinet selector, 3 Free Quarters + $1/$5/$20 Change Machine,
// 16-bit FM Synth SFX/Music, Shared High Scores, Desktop Keyboard + Mobile/Tablet D-Pad & Touch.

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_ARCADE = (function () {
  const CABINET_LIST = [
    { id: "tapper", num: "01", name: "Timber's Video Tapper", spoof: "Tapper", tag: "Slide VHS, Catch Returns" },
    { id: "stockroom", num: "02", name: "Stockroom Shelf Climb", spoof: "Donkey Kong", tag: "Climb Ladders, Dodge Reels" },
    { id: "dialup", num: "03", name: "Dial-Up Invaders", spoof: "Space Invaders", tag: "Blast 1994 Trial CDs" },
    { id: "parking", num: "04", name: "Mall Parking Lot Dash", spoof: "Frogger", tag: "Beat the 9PM Gate" },
    { id: "breaker", num: "05", name: "Rewind Breaker", spoof: "Arkanoid", tag: "Smash Late-Fee Bricks" },
    { id: "latefee", num: "06", name: "Late Fee Collector", spoof: "Paperboy", tag: "Skateboard Overdue Toss" },
    { id: "rampage", num: "07", name: "Food Court Rampage", spoof: "Rampage", tag: "Giant Timber Mall Smash" },
    { id: "aislerunner", num: "08", name: "Aisle Runner 1994", spoof: "Pac-Man", tag: "Grab Quarters in Aisles" },
    { id: "lander", num: "09", name: "VCR Drop-Box Lander", spoof: "Lunar Lander", tag: "Soft-Land the Rented VCR" },
    { id: "y2k", num: "10", name: "Y2K Bug Defense", spoof: "Missile Command", tag: "Save the 6 Mall CRTs" },
  ];

  // Shared 16-bit Sprites preloaded once for every cartridge
  const SHARED_IMG_SRC = {
    bg: "./assets/sprites/video_store_bg.jpg",
    timber: "./assets/sprites/timber.png",
    timberSkate: "./assets/sprites/timber_skate.png",
    timberRampage: "./assets/sprites/timber_rampage.png",
    crtPc: "./assets/sprites/crt_pc.png",
    foodcourtBg: "./assets/sprites/foodcourt_bg.jpg",
    y2kBg: "./assets/sprites/y2k_bg.jpg",
    teen: "./assets/sprites/cust_teen.png",
    dad: "./assets/sprites/cust_dad.png",
    grunge: "./assets/sprites/cust_grunge.png",
    vhsFresh: "./assets/sprites/vhs_fresh.png",
    vhsRewind: "./assets/sprites/vhs_rewind.png",
  };
  const imgs = {};
  let loadedCount = 0;
  const totalImgs = Object.keys(SHARED_IMG_SRC).length;
  Object.entries(SHARED_IMG_SRC).forEach(([k, src]) => {
    const im = new Image();
    im.onload = () => { loadedCount += 1; };
    im.onerror = () => { loadedCount += 1; };
    im.src = src;
    imgs[k] = im;
  });

  // 16-bit Web Audio FM Synth
  let audioCtx = null;
  let musicEnabled = true;
  let musicStep = 0;
  let musicAccum = 0;
  const BASS = [110, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 98];
  const LEAD = [440, 0, 523.25, 587.3, 659.25, 0, 587.3, 523.25];

  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function fmTone(freq, dur, type = "sawtooth", vol = 0.06, slideTo = null, detune = 6) {
    try {
      ensureAudio();
      const now = audioCtx.currentTime;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      [0, detune].forEach((dt) => {
        const osc = audioCtx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(dt, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + dur);
      });
      g.connect(audioCtx.destination);
    } catch (_) {}
  }

  const sfx = {
    coin: () => { fmTone(987.77, 0.08, "square", 0.06); setTimeout(() => fmTone(1318.5, 0.22, "square", 0.07), 75); },
    shoot: () => fmTone(520, 0.08, "square", 0.06, 220),
    slide: () => fmTone(320, 0.09, "triangle", 0.07, 620),
    jump: () => fmTone(260, 0.14, "square", 0.06, 620),
    hit: () => fmTone(520, 0.07, "square", 0.06, 840),
    bonus: () => { fmTone(660, 0.07, "sawtooth", 0.06, 1320); setTimeout(() => fmTone(1046, 0.12, "triangle", 0.07, 1568), 65); },
    miss: () => fmTone(190, 0.3, "sawtooth", 0.09, 62, 18),
    wave: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => fmTone(f, 0.12, "square", 0.07), i * 80)),
    step: () => fmTone(280, 0.03, "square", 0.03),
  };

  // State
  let canvas, ctx;
  const W = 760, H = 460;
  let activeId = "tapper";
  let running = false;
  let score = 0;
  let lives = 3;
  let wave = 1;
  let quarters = Number(localStorage.getItem("lazy_arcade_quarters") ?? 3);
  if (Number.isNaN(quarters)) quarters = 3;
  let popups = [];
  let particles = [];
  let flashTimer = 0;
  let shakeTimer = 0;
  let lastTs = 0;
  let clockTime = 0;

  const input = { up: false, down: false, left: false, right: false, action: false };

  function bestKey(id) { return `lazy_best_${id}`; }
  function getBest(id) { return Number(localStorage.getItem(bestKey(id)) || 0); }
  function saveBest(id, val) {
    if (val > getBest(id)) localStorage.setItem(bestKey(id), String(val));
  }

  function syncHud() {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    set("tap-score", score);
    set("tap-wave", wave);
    set("tap-lives", lives);
    set("tap-best", getBest(activeId));
    set("tap-quarters", quarters);
    const meta = CABINET_LIST.find((c) => c.id === activeId);
    set("active-cab-title", meta ? `#${meta.num} ${meta.name}` : activeId);
    const g = window.LAZY_GAMES[activeId];
    set("tapper-hint-text", (g && g.hint) || "Desktop: Arrow Keys / WASD + Space | Mobile/Tablet: D-Pad + ACTION or Tap Screen");
  }

  function addPopup(x, y, text, color = "#ffd24c") {
    popups.push({ x, y, text, color, life: 0.95 });
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 125;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 25, color, size: 3 + Math.random() * 3, life: 0.35 + Math.random() * 0.25 });
    }
  }

  function drawSprite(img, cx, bottomY, drawH, flipX = false, tilt = 0) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const scale = drawH / img.naturalHeight;
    const drawW = img.naturalWidth * scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, bottomY - drawH / 2);
    if (tilt) ctx.rotate(tilt);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  function openChangeMachine() {
    const m = document.getElementById("change-machine-modal");
    if (m) m.classList.remove("hidden");
  }
  function closeChangeMachine() {
    const m = document.getElementById("change-machine-modal");
    if (m) m.classList.add("hidden");
  }

  const api = {
    W, H, imgs, sfx, input,
    isSpritesReady: () => loadedCount >= totalImgs,
    getScore: () => score,
    getWave: () => wave,
    getLives: () => lives,
    getTime: () => clockTime,
    addScore: (pts) => { score = Math.max(0, score + pts); saveBest(activeId, score); syncHud(); },
    setWave: (w) => { wave = w; syncHud(); },
    setLives: (lv) => { lives = lv; syncHud(); },
    triggerFlash: (shake = 0.28) => { flashTimer = 0.35; shakeTimer = shake; },
    addPopup,
    spawnParticles,
    drawSprite,
    loseLife: (reason) => {
      lives -= 1;
      flashTimer = 0.38;
      shakeTimer = 0.3;
      sfx.miss();
      addPopup(W / 2, 160, reason || "OUCH!", "#ff4d6d");
      if (lives <= 0) {
        running = false;
        saveBest(activeId, score);
        const btnStart = document.getElementById("btn-tap-start");
        if (btnStart) btnStart.textContent = quarters > 0 ? "Insert Quarter (Play Again)" : "Open Change Machine";
      }
      syncHud();
      return lives <= 0;
    },
    gameOver: (msg) => {
      running = false;
      lives = 0;
      saveBest(activeId, score);
      if (msg) addPopup(W / 2, 160, msg, "#ff4d6d");
      const btnStart = document.getElementById("btn-tap-start");
      if (btnStart) btnStart.textContent = quarters > 0 ? "Insert Quarter (Play Again)" : "Open Change Machine";
      syncHud();
    },
  };

  function selectCabinet(id) {
    activeId = id;
    running = false;
    score = 0;
    lives = 3;
    wave = 1;
    popups = [];
    particles = [];
    document.querySelectorAll(".cab-pill").forEach((b) => {
      const isSelected = b.dataset.cab === id;
      b.classList.toggle("active", isSelected);
      b.setAttribute("aria-selected", isSelected ? "true" : "false");
    });
    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.textContent = quarters > 0 ? "Start Game (1 Quarter)" : "Open Change Machine";
    const g = window.LAZY_GAMES[activeId];
    if (g && g.init) g.init(api);
    syncHud();
  }

  function startGame() {
    const g = window.LAZY_GAMES[activeId];
    if (!g) return;
    if (quarters <= 0) {
      openChangeMachine();
      return;
    }
    quarters -= 1;
    localStorage.setItem("lazy_arcade_quarters", String(quarters));
    running = true;
    score = 0;
    lives = 3;
    wave = 1;
    popups = [];
    particles = [];
    flashTimer = 0;
    shakeTimer = 0;
    sfx.coin();
    if (g.init) g.init(api);
    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.textContent = "Restart (1 Quarter)";
    syncHud();
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    clockTime += dt;
    if (flashTimer > 0) flashTimer -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;

    particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt; });
    particles = particles.filter((p) => p.life > 0);
    popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    popups = popups.filter((p) => p.life > 0);

    const g = window.LAZY_GAMES[activeId];
    if (running && g) {
      if (musicEnabled) {
        musicAccum += dt;
        const stepDur = Math.max(0.14, 0.21 - wave * 0.006);
        if (musicAccum >= stepDur) {
          musicAccum -= stepDur;
          const b = BASS[musicStep % BASS.length];
          const l = LEAD[musicStep % LEAD.length];
          fmTone(b, 0.11, "triangle", 0.022, null, 2);
          if (l > 0) fmTone(l, 0.09, "square", 0.012, null, 5);
          musicStep += 1;
        }
      }
      if (g.update) g.update(dt, api);
    }

    // Draw Frame
    ctx.save();
    if (shakeTimer > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    ctx.fillStyle = "#121524";
    ctx.fillRect(0, 0, W, H);

    if (g && g.draw) g.draw(ctx, api, running);

    particles.forEach((p) => { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); });
    popups.forEach((p) => {
      ctx.fillStyle = "#000";
      ctx.font = "bold 14px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x + 1, p.y + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    });

    if (flashTimer > 0) {
      ctx.fillStyle = "rgba(214, 38, 60, 0.28)";
      ctx.fillRect(0, 0, W, H);
    }

    if (!running) {
      const meta = CABINET_LIST.find((c) => c.id === activeId);
      ctx.fillStyle = "rgba(10, 12, 22, 0.76)";
      ctx.fillRect(0, 125, W, H - 125);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 28px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(lives <= 0 ? `GAME OVER - ${score} PTS` : (meta ? meta.name.toUpperCase() : "ARCADE"), W / 2, 230);
      ctx.fillStyle = "#f6f1e3";
      ctx.font = "bold 14px Consolas, monospace";
      ctx.fillText(meta ? `${meta.tag} (Classic ${meta.spoof} Tribute)` : "", W / 2, 268);
      ctx.fillStyle = "#18e0c8";
      ctx.font = "13px Consolas, monospace";
      ctx.fillText((g && g.hint) || "Desktop: Arrows + Space | Mobile/Tablet: D-Pad + ACTION", W / 2, 304);
      ctx.fillStyle = "#ff9f1c";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.fillText(
        quarters > 0 ? `TAP SCREEN OR START GAME (1 QUARTER - ${quarters} LEFT)` : "OUT OF QUARTERS! OPEN CHANGE MACHINE",
        W / 2,
        352
      );
    }
    ctx.restore();
    requestAnimationFrame(loop);
  }

  function boot() {
    canvas = document.getElementById("tapper-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");

    // Render 10-Cabinet Floor Selector
    const shelf = document.getElementById("cabinet-selector");
    if (shelf) {
      shelf.innerHTML = CABINET_LIST.map((c) => {
        const isActive = c.id === activeId;
        return `
          <button type="button" class="cab-pill arcade-cabinet ${isActive ? "active" : ""}" data-cab="${c.id}" role="tab" aria-selected="${isActive ? "true" : "false"}">
            <span class="cab-now-playing" aria-hidden="true">NOW PLAYING</span>
            <span class="cab-marquee-art-box">
              <img class="cab-marquee-img" src="./assets/marquees/${c.id}.jpg" alt="${c.name}" loading="lazy" />
              <span class="cab-marquee-glass" aria-hidden="true"></span>
              <span class="cab-num-badge">#${c.num}</span>
            </span>
            <span class="cab-bezel">
              <span class="cab-speaker-grille" aria-hidden="true"></span>
              <span class="cab-crt-square">
                <span class="cab-crt-title">${c.name}</span>
                <span class="cab-spoof-badge">${c.spoof.toUpperCase()}</span>
                <small class="cab-crt-tag">${c.tag}</small>
                <span class="cab-crt-prompt">INSERT 25&cent; &bull; CLICK TO PLAY</span>
              </span>
            </span>
            <span class="cab-deck-3d" aria-hidden="true">
              <span class="cab-deck-top">
                <span class="cab-joy-3d">
                  <span class="cab-joy-washer"></span>
                  <span class="cab-joy-shaft"></span>
                  <span class="cab-joy-sphere"></span>
                </span>
                <span class="cab-p1-btn">1P</span>
                <span class="cab-btns-3d">
                  <span class="cab-btn-3d cab-btn-3d-1"><span class="cab-btn-cap"></span></span>
                  <span class="cab-btn-3d cab-btn-3d-2"><span class="cab-btn-cap"></span></span>
                </span>
              </span>
              <span class="cab-deck-lip"></span>
            </span>
            <span class="cab-base" aria-hidden="true">
              <span class="cab-side-stripe cab-side-left"></span>
              <span class="cab-coin-door-dual">
                <span class="cab-coin-slot">25&cent;</span>
                <span class="cab-coin-slot">25&cent;</span>
              </span>
              <span class="cab-side-stripe cab-side-right"></span>
            </span>
          </button>
        `;
      }).join("");
      shelf.querySelectorAll(".cab-pill").forEach((btn) => {
        btn.addEventListener("click", () => selectCabinet(btn.dataset.cab));
      });
    }

    // Keyboard
    window.addEventListener("keydown", (e) => {
      const panel = document.getElementById("panel-video");
      if (!panel || !panel.classList.contains("active")) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") input.up = true;
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") input.down = true;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") input.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") input.right = true;
      if (e.key === " " || e.key === "Enter") {
        input.action = true;
        if (!running) { startGame(); return; }
      }
      const g = window.LAZY_GAMES[activeId];
      if (running && g && g.onKeyDown) g.onKeyDown(e.key, api);
    });
    window.addEventListener("keyup", (e) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") input.up = false;
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") input.down = false;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") input.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") input.right = false;
      if (e.key === " " || e.key === "Enter") input.action = false;
    });

    // Direct Canvas Touch / Click
    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      const y = ((e.clientY - rect.top) / rect.height) * H;
      if (!running) { startGame(); return; }
      const g = window.LAZY_GAMES[activeId];
      if (g && g.onPointerDown) g.onPointerDown(x, y, api);
    });

    // Touch D-Pad + Action Buttons (hold-friendly for mobile/tablet!)
    function bindHold(id, key, synthKey) {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        input[key] = true;
        if (!running && key === "action") { startGame(); return; }
        const g = window.LAZY_GAMES[activeId];
        if (running && g && g.onKeyDown && synthKey) g.onKeyDown(synthKey, api);
      };
      const up = (e) => { e.preventDefault(); input[key] = false; };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      el.addEventListener("pointercancel", up);
    }
    bindHold("btn-dpad-up", "up", "ArrowUp");
    bindHold("btn-dpad-down", "down", "ArrowDown");
    bindHold("btn-dpad-left", "left", "ArrowLeft");
    bindHold("btn-dpad-right", "right", "ArrowRight");
    bindHold("btn-tap-slide", "action", " ");

    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.addEventListener("click", startGame);
    const btnMute = document.getElementById("btn-tap-mute");
    if (btnMute) btnMute.addEventListener("click", () => {
      musicEnabled = !musicEnabled;
      btnMute.textContent = musicEnabled ? "Music: ON" : "Music: OFF";
    });
    const btnOpenChange = document.getElementById("btn-open-change");
    if (btnOpenChange) btnOpenChange.addEventListener("click", openChangeMachine);
    const btnCloseChange = document.getElementById("btn-close-change");
    if (btnCloseChange) btnCloseChange.addEventListener("click", closeChangeMachine);
    document.querySelectorAll("[data-add-quarters]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const add = Number(btn.dataset.addQuarters) || 4;
        quarters += add;
        localStorage.setItem("lazy_arcade_quarters", String(quarters));
        sfx.coin();
        syncHud();
        closeChangeMachine();
        addPopup(W / 2, 160, `+${add} QUARTERS LOADED!`, "#4ef2b8");
      });
    });

    selectCabinet("tapper");
    requestAnimationFrame(loop);
  }

  window.addEventListener("DOMContentLoaded", boot);
  return { selectCabinet, CABINET_LIST };
})();
