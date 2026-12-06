// TIMBER'S VIDEO TAPPER - 4-Lane HTML5 Canvas Arcade Cabinet
// Desktop: Up/Down (or W/S) to switch lanes, Space/Enter to slide VHS.
// Mobile/Tablet: Tap any lane directly to jump Timber there, or use thumb controls.

(function () {
  const canvas = document.getElementById("tapper-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const W = canvas.width;   // 760
  const H = canvas.height;  // 460
  const LANES = 4;
  const LANE_Y = [108, 198, 288, 378];
  const COUNTER_LEFT = 76;
  const COUNTER_RIGHT = 640;
  const TIMBER_X = 668;

  // Web Audio 8-bit Synth SFX
  let audioCtx = null;
  function beep(freq, dur, type = "square", vol = 0.08, slideTo = null) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  let running = false;
  let score = 0;
  let best = Number(localStorage.getItem("lazy_tapper_best") || 0);
  let lives = 3;
  let wave = 1;
  let timberLane = 0;
  let customers = [];
  let outgoingTapes = [];
  let returnTapes = [];
  let popups = [];
  let spawnTimer = 0;
  let waveServed = 0;
  let lastTs = 0;
  let flashTimer = 0;

  const hudScore = document.getElementById("tap-score");
  const hudBest = document.getElementById("tap-best");
  const hudLives = document.getElementById("tap-lives");
  const hudWave = document.getElementById("tap-wave");
  const btnStart = document.getElementById("btn-tap-start");
  const btnUp = document.getElementById("btn-tap-up");
  const btnDown = document.getElementById("btn-tap-down");
  const btnSlide = document.getElementById("btn-tap-slide");

  hudBest.textContent = String(best);

  function syncHud() {
    hudScore.textContent = String(score);
    hudBest.textContent = String(best);
    hudLives.textContent = String(lives);
    hudWave.textContent = String(wave);
  }

  function addPopup(x, y, text, color = "#ffd24c") {
    popups.push({ x, y, text, color, life: 0.85 });
  }

  function resetGame() {
    running = true;
    score = 0;
    lives = 3;
    wave = 1;
    timberLane = 0;
    customers = [];
    outgoingTapes = [];
    returnTapes = [];
    popups = [];
    spawnTimer = 0.6;
    waveServed = 0;
    flashTimer = 0;
    btnStart.textContent = "Restart Shift";
    beep(523, 0.08, "square", 0.08, 784);
    setTimeout(() => beep(784, 0.12, "square", 0.08, 1046), 80);
    syncHud();
  }

  function loseLife(reason) {
    lives -= 1;
    flashTimer = 0.35;
    beep(180, 0.28, "sawtooth", 0.1, 70);
    addPopup(W / 2, 56, reason, "#ff4d6d");
    customers = [];
    outgoingTapes = [];
    returnTapes = [];
    spawnTimer = 1.1;
    if (lives <= 0) {
      running = false;
      if (score > best) {
        best = score;
        localStorage.setItem("lazy_tapper_best", String(best));
      }
      btnStart.textContent = "Insert Quarter (Play Again)";
    }
    syncHud();
  }

  function slideVhs() {
    if (!running) {
      resetGame();
      return;
    }
    outgoingTapes.push({
      lane: timberLane,
      x: COUNTER_RIGHT - 16,
      speed: 420,
    });
    beep(340, 0.07, "triangle", 0.08, 520);
  }

  function moveLane(delta) {
    if (!running) return;
    timberLane = (timberLane + delta + LANES) % LANES;
    beep(240, 0.03, "square", 0.04);
  }

  function spawnCustomer() {
    const lane = Math.floor(Math.random() * LANES);
    const colors = ["#e63946", "#457b9d", "#2a9d8f", "#e9c46a", "#9b5de5"];
    customers.push({
      lane,
      x: COUNTER_LEFT + 6,
      speed: 44 + wave * 9 + Math.random() * 14,
      color: colors[Math.floor(Math.random() * colors.length)],
      pushed: 0,
    });
  }

  function update(dt) {
    if (flashTimer > 0) flashTimer -= dt;
    popups.forEach((p) => {
      p.y -= 28 * dt;
      p.life -= dt;
    });
    popups = popups.filter((p) => p.life > 0);

    if (!running) return;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCustomer();
      spawnTimer = Math.max(0.75, 2.2 - wave * 0.18);
    }

    // Update outgoing VHS tapes (right -> left)
    for (let i = outgoingTapes.length - 1; i >= 0; i--) {
      const t = outgoingTapes[i];
      t.x -= t.speed * dt;

      // Check hit with customer on same lane
      let hitIdx = -1;
      let bestX = -1;
      for (let c = 0; c < customers.length; c++) {
        const cust = customers[c];
        if (cust.lane === t.lane && Math.abs(cust.x - t.x) < 26 && cust.x > bestX) {
          bestX = cust.x;
          hitIdx = c;
        }
      }

      if (hitIdx !== -1) {
        const cust = customers[hitIdx];
        outgoingTapes.splice(i, 1);
        cust.x -= 95;
        beep(620, 0.06, "square", 0.07, 880);

        if (cust.x <= COUNTER_LEFT + 10) {
          // Customer served and leaves out the door!
          customers.splice(hitIdx, 1);
          score += 100;
          waveServed += 1;
          addPopup(COUNTER_LEFT + 40, LANE_Y[cust.lane] - 24, "+100 SERVED!", "#4ef2b8");

          // 65% chance they slide a return VHS back down the counter!
          if (Math.random() < 0.68) {
            const unrewound = Math.random() < 0.5;
            returnTapes.push({
              lane: cust.lane,
              x: COUNTER_LEFT + 28,
              speed: 135 + wave * 16,
              unrewound,
            });
          }

          if (waveServed >= 6 + wave * 2) {
            wave += 1;
            waveServed = 0;
            beep(523, 0.09, "square", 0.09);
            setTimeout(() => beep(659, 0.09, "square", 0.09), 90);
            setTimeout(() => beep(784, 0.16, "square", 0.09), 180);
            addPopup(W / 2, 58, `WAVE ${wave} - FRIDAY RUSH!`, "#ffd24c");
          }
          syncHud();
        }
        continue;
      }

      // Tape flew off the left end with no customer -> wasted tape!
      if (t.x < COUNTER_LEFT - 8) {
        outgoingTapes.splice(i, 1);
        loseLife("TAPE SMASHED ON FLOOR!");
        return;
      }
    }

    // Update customers (left -> right)
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      c.x += c.speed * dt;
      if (c.x >= COUNTER_RIGHT - 16) {
        loseLife("CUSTOMER REACHED COUNTER!");
        return;
      }
    }

    // Update returning VHS tapes (left -> right, Timber must catch!)
    for (let i = returnTapes.length - 1; i >= 0; i--) {
      const r = returnTapes[i];
      r.x += r.speed * dt;
      if (r.x >= COUNTER_RIGHT - 20) {
        if (timberLane === r.lane) {
          returnTapes.splice(i, 1);
          const pts = r.unrewound ? 75 : 50;
          score += pts;
          beep(r.unrewound ? 980 : 740, 0.09, "triangle", 0.08, 1280);
          addPopup(
            COUNTER_RIGHT - 30,
            LANE_Y[r.lane] - 24,
            r.unrewound ? "+75 REWOUND!" : "+50 CAUGHT!",
            r.unrewound ? "#ff9f1c" : "#ffd24c"
          );
          syncHud();
        } else if (r.x >= COUNTER_RIGHT + 14) {
          returnTapes.splice(i, 1);
          loseLife("DROPPED RETURNED VHS!");
          return;
        }
      }
    }
  }

  function draw() {
    // Checkered 90s Video Store Floor
    ctx.fillStyle = "#161929";
    ctx.fillRect(0, 0, W, H);

    // Top Arcade Marquee Bar
    ctx.fillStyle = "#0e101c";
    ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 17px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("TIMBER'S VIDEO TAPPER  |  SLIDE VHS LEFT, CATCH RETURNS RIGHT!", W / 2, 28);

    // Draw 4 Rental Counters (Lanes)
    for (let l = 0; l < LANES; l++) {
      const y = LANE_Y[l];
      const active = l === timberLane;

      // Lane carpet
      ctx.fillStyle = active ? "rgba(255, 210, 76, 0.11)" : "rgba(255, 255, 255, 0.03)";
      ctx.fillRect(14, y - 42, W - 28, 76);

      // Left entry door
      ctx.fillStyle = "#2b304a";
      ctx.fillRect(18, y - 34, 48, 58);
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 2;
      ctx.strokeRect(18, y - 34, 48, 58);
      ctx.fillStyle = "#aab3c8";
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`AISLE ${l + 1}`, 42, y - 2);

      // Wood-grain rental counter
      ctx.fillStyle = "#8c5327";
      ctx.fillRect(COUNTER_LEFT, y + 6, COUNTER_RIGHT - COUNTER_LEFT, 18);
      ctx.fillStyle = "#b8743d";
      ctx.fillRect(COUNTER_LEFT, y + 6, COUNTER_RIGHT - COUNTER_LEFT, 5);
      ctx.strokeStyle = "#3a210f";
      ctx.lineWidth = 2;
      ctx.strokeRect(COUNTER_LEFT, y + 6, COUNTER_RIGHT - COUNTER_LEFT, 18);
    }

    // Draw Timber on active lane (right side)
    const ty = LANE_Y[timberLane];
    // Timber body (90s vest + cap)
    ctx.fillStyle = "#184e3c";
    ctx.fillRect(TIMBER_X - 14, ty - 22, 28, 34);
    ctx.fillStyle = "#f2c6a0";
    ctx.fillRect(TIMBER_X - 10, ty - 38, 20, 16);
    ctx.fillStyle = "#d6263c";
    ctx.fillRect(TIMBER_X - 14, ty - 44, 24, 7); // backwards cap
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("TIMBER", TIMBER_X, ty + 24);

    // Draw Customers
    customers.forEach((c) => {
      const cy = LANE_Y[c.lane];
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x - 13, cy - 22, 26, 28);
      ctx.fillStyle = "#f5d0b5";
      ctx.fillRect(c.x - 9, cy - 36, 18, 14);
      ctx.fillStyle = "#111";
      ctx.fillRect(c.x + 1, cy - 32, 3, 3);
    });

    // Draw Outgoing VHS Tapes (teal/gold)
    outgoingTapes.forEach((t) => {
      const y = LANE_Y[t.lane];
      ctx.fillStyle = "#111";
      ctx.fillRect(t.x - 14, y - 6, 28, 13);
      ctx.fillStyle = "#18e0c8";
      ctx.fillRect(t.x - 10, y - 3, 20, 6);
    });

    // Draw Returning VHS Tapes (amber or flashing red if un-rewound)
    returnTapes.forEach((r) => {
      const y = LANE_Y[r.lane];
      ctx.fillStyle = "#111";
      ctx.fillRect(r.x - 14, y - 6, 28, 13);
      ctx.fillStyle = r.unrewound ? "#ff4d6d" : "#ffd24c";
      ctx.fillRect(r.x - 10, y - 3, 20, 6);
      if (r.unrewound) {
        ctx.fillStyle = "#ff4d6d";
        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("REWIND!", r.x, y - 10);
      }
    });

    // Floating Score Popups
    popups.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.font = "bold 14px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x, p.y);
    });

    // Damage flash
    if (flashTimer > 0) {
      ctx.fillStyle = "rgba(214, 38, 60, 0.25)";
      ctx.fillRect(0, 0, W, H);
    }

    // Attract / Game Over Overlay
    if (!running) {
      ctx.fillStyle = "rgba(12, 14, 24, 0.78)";
      ctx.fillRect(0, 44, W, H - 44);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 32px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(lives <= 0 ? `GAME OVER - ${score} PTS` : "TIMBER'S VIDEO TAPPER", W / 2, 205);
      ctx.fillStyle = "#f6f1e3";
      ctx.font = "15px Consolas, monospace";
      ctx.fillText("Desktop: UP/DOWN + SPACE   |   Mobile: TAP ANY LANE + SLIDE VHS", W / 2, 248);
      ctx.fillStyle = "#18e0c8";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.fillText("PRESS START SHIFT TO PLAY", W / 2, 290);
    }
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Controls: Keyboard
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
    }
  });

  // Controls: Direct Canvas Tap (Mobile/Tablet friendly!)
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const y = ((e.clientY - rect.top) / rect.height) * H;
    if (!running) {
      resetGame();
      return;
    }
    // Snap Timber to whichever lane was tapped, and slide a tape!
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
    slideVhs();
  });

  // Controls: Thumb Buttons
  btnStart.addEventListener("click", resetGame);
  btnUp.addEventListener("click", () => moveLane(-1));
  btnDown.addEventListener("click", () => moveLane(1));
  btnSlide.addEventListener("click", slideVhs);

  requestAnimationFrame(loop);
})();
