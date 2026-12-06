// TIMBER'S VIDEO TAPPER (16-Bit Arcade Edition) - L.A.Z.Y. Entertainment
// Desktop: Up/Down (or W/S) to switch aisles, Space/Enter to slide VHS, M to mute music.
// Mobile/Tablet: Tap LEFT/MIDDLE of any aisle to jump & slide VHS; tap RIGHT side of an aisle to jump & catch returns without throwing!

(function () {
  const canvas = document.getElementById("tapper-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const W = canvas.width;   // 760
  const H = canvas.height;  // 460
  const LANES = 4;
  // Positioned cleanly over the lower carpet zone below the NEW RELEASES / STAFF PICKS shelves
  const LANE_Y = [194, 266, 338, 410];
  const LANE_NAMES = ["ACTION", "COMEDY", "HORROR", "SCI-FI"];
  const COUNTER_LEFT = 84;
  const COUNTER_RIGHT = 626;
  const TIMBER_X = 692;

  // --- Load 16-Bit Sprite Assets ---
  const ASSETS = {
    bg: "./assets/sprites/video_store_bg.jpg",
    timber: "./assets/sprites/timber.png",
    teen: "./assets/sprites/cust_teen.png",
    dad: "./assets/sprites/cust_dad.png",
    grunge: "./assets/sprites/cust_grunge.png",
    vhsFresh: "./assets/sprites/vhs_fresh.png",
    vhsRewind: "./assets/sprites/vhs_rewind.png",
  };
  const imgs = {};
  Object.entries(ASSETS).forEach(([k, src]) => {
    const im = new Image();
    im.src = src;
    imgs[k] = im;
  });
  const CUST_KEYS = ["teen", "dad", "grunge"];

  // --- 16-Bit Genesis/SNES Style Web Audio Engine ---
  let audioCtx = null;
  let musicEnabled = true;
  let musicStep = 0;
  let musicAccum = 0;
  const BASS_SEQ = [110, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 98];
  const LEAD_SEQ = [440, 0, 523.25, 587.3, 659.25, 0, 587.3, 523.25];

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

  function sfxCoin() {
    fmTone(987.77, 0.08, "square", 0.06);
    setTimeout(() => fmTone(1318.5, 0.22, "square", 0.07), 75);
  }
  function sfxSlide() { fmTone(320, 0.09, "triangle", 0.07, 620); }
  function sfxHit() { fmTone(520, 0.07, "square", 0.06, 840); }
  function sfxCatch(rewound) {
    if (rewound) {
      fmTone(660, 0.07, "sawtooth", 0.06, 1320);
      setTimeout(() => fmTone(1046, 0.12, "triangle", 0.07, 1568), 65);
    } else {
      fmTone(740, 0.08, "triangle", 0.06, 988);
    }
  }
  function sfxMiss() { fmTone(190, 0.32, "sawtooth", 0.09, 62, 18); }
  function sfxWave() {
    [523, 659, 784, 1046].forEach((f, idx) =>
      setTimeout(() => fmTone(f, 0.12, "square", 0.07), idx * 80)
    );
  }

  // --- Quarter Wallet (3 Free Quarters + Change Machine) ---
  let quarters = Number(localStorage.getItem("lazy_arcade_quarters") ?? 3);
  if (Number.isNaN(quarters)) quarters = 3;

  // --- Game State ---
  let running = false;
  let score = 0;
  let best = Number(localStorage.getItem("lazy_tapper_best") || 0);
  let lives = 3;
  let wave = 1;
  let timberLane = 0;
  let timberThrowAnim = 0;
  let timberCatchAnim = 0;
  let customers = [];
  let outgoingTapes = [];
  let returnTapes = [];
  let particles = [];
  let popups = [];
  let spawnTimer = 0;
  let waveServed = 0;
  let clockTime = 0;
  let lastTs = 0;
  let flashTimer = 0;
  let shakeTimer = 0;

  const hudScore = document.getElementById("tap-score");
  const hudBest = document.getElementById("tap-best");
  const hudLives = document.getElementById("tap-lives");
  const hudWave = document.getElementById("tap-wave");
  const hudQuarters = document.getElementById("tap-quarters");
  const btnStart = document.getElementById("btn-tap-start");
  const btnUp = document.getElementById("btn-tap-up");
  const btnDown = document.getElementById("btn-tap-down");
  const btnSlide = document.getElementById("btn-tap-slide");
  const btnMute = document.getElementById("btn-tap-mute");
  const changeMachineEl = document.getElementById("change-machine-modal");

  function saveQuarters() {
    localStorage.setItem("lazy_arcade_quarters", String(quarters));
  }

  function syncHud() {
    if (hudScore) hudScore.textContent = String(score);
    if (hudBest) hudBest.textContent = String(best);
    if (hudLives) hudLives.textContent = String(lives);
    if (hudWave) hudWave.textContent = String(wave);
    if (hudQuarters) hudQuarters.textContent = String(quarters);
  }
  syncHud();

  function addPopup(x, y, text, color = "#ffd24c") {
    popups.push({ x, y, text, color, life: 0.95 });
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 120;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        color,
        size: 3 + Math.random() * 3,
        life: 0.35 + Math.random() * 0.25,
      });
    }
  }

  function openChangeMachine() {
    if (changeMachineEl) changeMachineEl.classList.remove("hidden");
  }
  function closeChangeMachine() {
    if (changeMachineEl) changeMachineEl.classList.add("hidden");
  }

  // Wire Change Machine buttons
  document.querySelectorAll("[data-add-quarters]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const add = Number(btn.dataset.addQuarters) || 4;
      quarters += add;
      saveQuarters();
      sfxCoin();
      syncHud();
      closeChangeMachine();
      addPopup(W / 2, 165, `+${add} QUARTERS LOADED!`, "#4ef2b8");
    });
  });
  const btnCloseChange = document.getElementById("btn-close-change");
  if (btnCloseChange) btnCloseChange.addEventListener("click", closeChangeMachine);

  function startShift() {
    if (quarters <= 0) {
      openChangeMachine();
      return;
    }
    quarters -= 1;
    saveQuarters();
    running = true;
    score = 0;
    lives = 3;
    wave = 1;
    timberLane = 0;
    timberThrowAnim = 0;
    timberCatchAnim = 0;
    customers = [];
    outgoingTapes = [];
    returnTapes = [];
    particles = [];
    popups = [];
    spawnTimer = 0.55;
    waveServed = 0;
    flashTimer = 0;
    shakeTimer = 0;
    btnStart.textContent = "Restart (1 Quarter)";
    sfxCoin();
    addPopup(W / 2, 165, "WAVE 1 - FRIDAY NIGHT RUSH!", "#ffd24c");
    syncHud();
  }

  function loseLife(reason) {
    lives -= 1;
    flashTimer = 0.38;
    shakeTimer = 0.3;
    sfxMiss();
    addPopup(W / 2, 170, reason, "#ff4d6d");
    customers = [];
    outgoingTapes = [];
    returnTapes = [];
    spawnTimer = 1.15;
    if (lives <= 0) {
      running = false;
      if (score > best) {
        best = score;
        localStorage.setItem("lazy_tapper_best", String(best));
      }
      btnStart.textContent = quarters > 0 ? "Insert Quarter (Play Again)" : "Open Change Machine";
    }
    syncHud();
  }

  function slideVhs() {
    if (!running) {
      startShift();
      return;
    }
    timberThrowAnim = 0.18;
    outgoingTapes.push({
      lane: timberLane,
      x: COUNTER_RIGHT - 18,
      speed: 440,
    });
    sfxSlide();
  }

  function moveLane(delta) {
    if (!running) return;
    timberLane = (timberLane + delta + LANES) % LANES;
    fmTone(280, 0.03, "square", 0.03);
  }

  function spawnCustomer() {
    const lane = Math.floor(Math.random() * LANES);
    const kind = CUST_KEYS[Math.floor(Math.random() * CUST_KEYS.length)];
    customers.push({
      lane,
      kind,
      x: COUNTER_LEFT + 8,
      speed: 42 + wave * 8 + Math.random() * 14,
      bobOffset: Math.random() * Math.PI * 2,
      knockTimer: 0,
    });
  }

  function update(dt) {
    clockTime += dt;
    if (flashTimer > 0) flashTimer -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;
    if (timberThrowAnim > 0) timberThrowAnim -= dt;
    if (timberCatchAnim > 0) timberCatchAnim -= dt;

    particles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
    });
    particles = particles.filter((p) => p.life > 0);

    popups.forEach((p) => {
      p.y -= 30 * dt;
      p.life -= dt;
    });
    popups = popups.filter((p) => p.life > 0);

    if (!running) return;

    // 16-bit background groove while playing
    if (musicEnabled) {
      musicAccum += dt;
      const stepDur = Math.max(0.14, 0.21 - wave * 0.008);
      if (musicAccum >= stepDur) {
        musicAccum -= stepDur;
        const b = BASS_SEQ[musicStep % BASS_SEQ.length];
        const l = LEAD_SEQ[musicStep % LEAD_SEQ.length];
        fmTone(b, 0.11, "triangle", 0.025, null, 2);
        if (l > 0) fmTone(l, 0.09, "square", 0.015, null, 5);
        musicStep += 1;
      }
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCustomer();
      spawnTimer = Math.max(0.78, 2.25 - wave * 0.17);
    }

    // Outgoing VHS tapes (Right -> Left)
    for (let i = outgoingTapes.length - 1; i >= 0; i--) {
      const t = outgoingTapes[i];
      t.x -= t.speed * dt;

      let hitIdx = -1;
      let bestX = -1;
      for (let c = 0; c < customers.length; c++) {
        const cust = customers[c];
        if (cust.lane === t.lane && Math.abs(cust.x - t.x) < 28 && cust.x > bestX) {
          bestX = cust.x;
          hitIdx = c;
        }
      }

      if (hitIdx !== -1) {
        const cust = customers[hitIdx];
        outgoingTapes.splice(i, 1);
        cust.x -= 102;
        cust.knockTimer = 0.22;
        sfxHit();
        spawnParticles(cust.x + 12, LANE_Y[cust.lane] - 10, "#18e0c8", 8);

        if (cust.x <= COUNTER_LEFT + 12) {
          customers.splice(hitIdx, 1);
          score += 100;
          waveServed += 1;
          addPopup(COUNTER_LEFT + 52, LANE_Y[cust.lane] - 28, "+100 RENTED!", "#4ef2b8");
          spawnParticles(COUNTER_LEFT + 22, LANE_Y[cust.lane] - 12, "#ffd24c", 12);

          // 70% chance customer slides a return tape back down the counter
          if (Math.random() < 0.7) {
            const unrewound = Math.random() < 0.5;
            returnTapes.push({
              lane: cust.lane,
              x: COUNTER_LEFT + 26,
              speed: 132 + wave * 15,
              unrewound,
            });
          }

          if (waveServed >= 6 + wave * 2) {
            wave += 1;
            waveServed = 0;
            sfxWave();
            addPopup(W / 2, 165, `WAVE ${wave} - MORE CUSTOMERS!`, "#ffd24c");
          }
          syncHud();
        }
        continue;
      }

      if (t.x < COUNTER_LEFT - 10) {
        outgoingTapes.splice(i, 1);
        spawnParticles(COUNTER_LEFT, LANE_Y[t.lane], "#ff4d6d", 14);
        loseLife("WASTED VHS SMASHED!");
        return;
      }
    }

    // Customers marching Left -> Right
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      if (c.knockTimer > 0) c.knockTimer -= dt;
      else c.x += c.speed * dt;

      if (c.x >= COUNTER_RIGHT - 18) {
        loseLife("CUSTOMER REACHED TIMBER!");
        return;
      }
    }

    // Returning VHS tapes sliding Left -> Right (Catch on right edge!)
    for (let i = returnTapes.length - 1; i >= 0; i--) {
      const r = returnTapes[i];
      r.x += r.speed * dt;
      if (r.x >= COUNTER_RIGHT - 22) {
        if (timberLane === r.lane) {
          returnTapes.splice(i, 1);
          timberCatchAnim = 0.22;
          const pts = r.unrewound ? 150 : 50;
          score += pts;
          sfxCatch(r.unrewound);
          spawnParticles(
            COUNTER_RIGHT,
            LANE_Y[r.lane] - 8,
            r.unrewound ? "#ff9f1c" : "#ffd24c",
            r.unrewound ? 16 : 9
          );
          addPopup(
            COUNTER_RIGHT - 36,
            LANE_Y[r.lane] - 32,
            r.unrewound ? "+150 REWOUND!" : "+50 RETURN CAUGHT!",
            r.unrewound ? "#ff9f1c" : "#ffd24c"
          );
          syncHud();
        } else if (r.x >= COUNTER_RIGHT + 14) {
          returnTapes.splice(i, 1);
          spawnParticles(COUNTER_RIGHT + 10, LANE_Y[r.lane], "#ff4d6d", 16);
          loseLife("DROPPED RETURNED VHS!");
          return;
        }
      }
    }
  }

  function drawCounter(l, y, isActive) {
    // Active lane warm spotlight on carpet
    if (isActive) {
      ctx.fillStyle = "rgba(255, 210, 76, 0.14)";
      ctx.fillRect(10, y - 34, W - 20, 62);
    }

    // Left Aisle Entry Arch / Sign
    ctx.fillStyle = "#14182a";
    ctx.fillRect(12, y - 28, 66, 48);
    ctx.strokeStyle = isActive ? "#ffd24c" : "#4b5678";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, y - 28, 66, 48);
    ctx.fillStyle = isActive ? "#ffd24c" : "#8fb3d9";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(LANE_NAMES[l], 45, y - 10);
    ctx.fillStyle = "#5c6687";
    ctx.fillText(`AISLE ${l + 1}`, 45, y + 8);

    // 16-bit Polished Oak Video Rental Counter (top bevel + body + brass trim + drop shadow)
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(COUNTER_LEFT + 3, y + 18, COUNTER_RIGHT - COUNTER_LEFT, 8);

    const grad = ctx.createLinearGradient(0, y - 2, 0, y + 20);
    grad.addColorStop(0, "#d49553");
    grad.addColorStop(0.28, "#a6632d");
    grad.addColorStop(1, "#5c3314");
    ctx.fillStyle = grad;
    ctx.fillRect(COUNTER_LEFT, y - 2, COUNTER_RIGHT - COUNTER_LEFT, 22);

    // Gloss shine strip on counter top
    ctx.fillStyle = "rgba(255, 240, 200, 0.35)";
    ctx.fillRect(COUNTER_LEFT + 2, y, COUNTER_RIGHT - COUNTER_LEFT - 4, 3);

    // Brass end cap on right (Timber's rewind dock)
    ctx.fillStyle = "#d9a441";
    ctx.fillRect(COUNTER_RIGHT - 8, y - 3, 10, 24);
    ctx.strokeStyle = "#2b1608";
    ctx.lineWidth = 2;
    ctx.strokeRect(COUNTER_LEFT, y - 2, COUNTER_RIGHT - COUNTER_LEFT, 22);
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

  function draw() {
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }

    // 1. 16-Bit Video Store Interior Background
    if (imgs.bg && imgs.bg.complete && imgs.bg.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(imgs.bg, 0, 0, W, H);
    } else {
      ctx.fillStyle = "#161929";
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle dark gradient over carpet floor so counters & sprites pop cleanly
    const floorShade = ctx.createLinearGradient(0, 145, 0, H);
    floorShade.addColorStop(0, "rgba(10, 12, 22, 0.25)");
    floorShade.addColorStop(1, "rgba(10, 12, 22, 0.52)");
    ctx.fillStyle = floorShade;
    ctx.fillRect(0, 145, W, H - 145);

    // 2. Draw all 4 lanes (back to front for crisp 3/4 depth)
    for (let l = 0; l < LANES; l++) {
      const y = LANE_Y[l];
      const active = l === timberLane;
      drawCounter(l, y, active);

      // Customers on this lane
      customers
        .filter((c) => c.lane === l)
        .forEach((c) => {
          const bob = Math.sin(clockTime * 11 + c.bobOffset) * 2.5;
          const tilt = c.knockTimer > 0 ? -0.18 : 0;
          // Ground shadow
          ctx.fillStyle = "rgba(0,0,0,0.4)";
          ctx.beginPath();
          ctx.ellipse(c.x, y + 6, 18, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          drawSprite(imgs[c.kind], c.x, y + 8 + bob, 66, false, tilt);
        });

      // Outgoing VHS tapes (Fresh teal-label VHS)
      outgoingTapes
        .filter((t) => t.lane === l)
        .forEach((t) => {
          // Motion trail
          ctx.fillStyle = "rgba(24, 224, 200, 0.35)";
          ctx.fillRect(t.x + 12, y - 9, 24, 6);
          drawSprite(imgs.vhsFresh, t.x, y + 4, 28, false, 0);
        });

      // Returning VHS tapes (Fresh or Flashing Red Un-Rewound!)
      returnTapes
        .filter((r) => r.lane === l)
        .forEach((r) => {
          const wobble = r.unrewound ? Math.sin(clockTime * 22) * 0.12 : 0;
          drawSprite(r.unrewound ? imgs.vhsRewind : imgs.vhsFresh, r.x, y + 4, 30, false, wobble);
          if (r.unrewound && Math.floor(clockTime * 10) % 2 === 0) {
            ctx.fillStyle = "#ff4d6d";
            ctx.font = "bold 10px Consolas, monospace";
            ctx.textAlign = "center";
            ctx.fillText("REWIND!", r.x, y - 24);
          }
        });

      // Draw Canonical TIMBER (flannel chimp!) on the active lane
      if (active) {
        const idleBob = Math.sin(clockTime * 6) * 2;
        const lungeX = timberThrowAnim > 0 ? -12 : 0;
        const tilt = timberThrowAnim > 0 ? -0.1 : timberCatchAnim > 0 ? 0.08 : 0;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(TIMBER_X + lungeX, y + 18, 24, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        drawSprite(imgs.timber, TIMBER_X + lungeX, y + 20 + idleBob, 78, false, tilt);
      }
    }

    // 3. Particles & Floating Score Popups
    particles.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    });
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

    // 4. 16-Bit Attract / Game Over Overlay
    if (!running) {
      ctx.fillStyle = "rgba(10, 12, 22, 0.72)";
      ctx.fillRect(0, 145, W, H - 145);

      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 30px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(lives <= 0 ? `SHIFT OVER - ${score} PTS` : "TIMBER'S VIDEO TAPPER", W / 2, 245);

      ctx.fillStyle = "#f6f1e3";
      ctx.font = "bold 14px Consolas, monospace";
      ctx.fillText("SLIDE FRESH VHS TAPES LEFT  |  CATCH & REWIND RETURNS RIGHT", W / 2, 282);

      ctx.fillStyle = "#18e0c8";
      ctx.font = "13px Consolas, monospace";
      ctx.fillText("Desktop: UP/DOWN + SPACE  |  Mobile/Tablet: TAP ANY AISLE TO JUMP & SLIDE", W / 2, 314);

      const prompt = quarters > 0
        ? `PRESS START SHIFT (1 QUARTER - ${quarters} LEFT)`
        : "OUT OF QUARTERS! TAP CHANGE MACHINE BELOW";
      ctx.fillStyle = "#ff9f1c";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.fillText(prompt, W / 2, 360);
    }

    ctx.restore();
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // --- Controls: Keyboard ---
  window.addEventListener("keydown", (e) => {
    const panel = document.getElementById("panel-video");
    if (!panel || !panel.classList.contains("active")) return;
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      e.preventDefault();
      moveLane(-1);
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      e.preventDefault();
      moveLane(1);
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      slideVhs();
    } else if (e.key === "m" || e.key === "M") {
      musicEnabled = !musicEnabled;
      if (btnMute) btnMute.textContent = musicEnabled ? "SFX/Music: ON" : "SFX/Music: OFF";
    }
  });

  // --- Controls: Smart Mobile/Tablet Canvas Touch ---
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    if (!running) {
      startShift();
      return;
    }
    let closest = 0;
    let bestDist = Infinity;
    for (let l = 0; l < LANES; l++) {
      const d = Math.abs(y - LANE_Y[l]);
      if (d < bestDist) {
        bestDist = d;
        closest = l;
      }
    }
    timberLane = closest;
    // Tap on the right dock (near Timber) = jump to catch returns WITHOUT throwing a wasted tape!
    // Tap anywhere on the counter/left = jump & slide a VHS!
    if (x < COUNTER_RIGHT - 40) {
      slideVhs();
    } else {
      fmTone(280, 0.03, "square", 0.03);
    }
  });

  btnStart.addEventListener("click", startShift);
  btnUp.addEventListener("click", () => moveLane(-1));
  btnDown.addEventListener("click", () => moveLane(1));
  btnSlide.addEventListener("click", slideVhs);
  if (btnMute) {
    btnMute.addEventListener("click", () => {
      musicEnabled = !musicEnabled;
      btnMute.textContent = musicEnabled ? "Music: ON" : "Music: OFF";
    });
  }
  const btnOpenChange = document.getElementById("btn-open-change");
  if (btnOpenChange) btnOpenChange.addEventListener("click", openChangeMachine);

  requestAnimationFrame(loop);
})();
