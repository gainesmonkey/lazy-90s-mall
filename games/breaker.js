// CABINET #05: REWIND BREAKER (32-Bit Arkanoid Tribute)
// Glossy VHS-cassette paddle, spinning tape-spool ball, Late Fee / Unrewound / Gold Staff Pick /
// Gold Jackpot bricks, Wave Score Multiplier (1x, 2x, 3x...), WIDE VHS, MULTI-BALL, SLOW-MO,
// Wave 2+ Twin LASER cannons, rare Wave 3+ 1-UP extra life capsules, and Wave Clear Fireworks!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.breaker = (function () {
  const LEFT_WALL = 28;
  const RIGHT_WALL = 732;
  const TOP_WALL = 46;
  const PLAY_W = RIGHT_WALL - LEFT_WALL;
  const PADDLE_Y = 422;
  const PADDLE_H = 22;
  const BASE_PADDLE_W = 116;
  const WIDE_PADDLE_W = 170;
  const BALL_R = 7.5;

  let paddleX = 380;
  let paddleW = BASE_PADDLE_W;
  let targetPaddleW = BASE_PADDLE_W;
  let pointerTargetX = null;
  let pointerDragging = false;
  let pointerBound = false;

  let balls = [];
  let bricks = [];
  let capsules = [];
  let lasers = [];
  let flashBricks = [];
  let fireworks = [];
  let fireworkRings = [];

  let wideTimer = 0;
  let slowTimer = 0;
  let laserTimer = 0;
  let laserCooldown = 0;
  let oneUpSpawnedThisWave = false;
  let combo = 0;
  let launchPulse = 0;
  let waveBannerTimer = 0;
  let bricksClearedThisWave = 0;

  function bindCanvasDrag() {
    if (pointerBound) return;
    const canvas = document.getElementById("tapper-canvas");
    if (!canvas) return;
    pointerBound = true;
    canvas.addEventListener("pointermove", (e) => {
      if (!pointerDragging) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      pointerTargetX = ((e.clientX - rect.left) / rect.width) * 760;
    });
    const endDrag = () => { pointerDragging = false; };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  function baseBallSpeed(wave) {
    return Math.min(435, 295 + (wave - 1) * 24);
  }

  function spawnFireworkBurst(cx, cy, palette) {
    const colors = palette || ["#ffd24c", "#18e0c8", "#ff4d6d", "#4ef2b8", "#c084fc"];
    const mainCol = colors[Math.floor(Math.random() * colors.length)];
    const secCol = colors[(Math.floor(Math.random() * colors.length) + 1) % colors.length];
    fireworkRings.push({
      x: cx,
      y: cy,
      r: 4,
      maxR: 54 + Math.random() * 24,
      color: mainCol,
      life: 0.45,
      maxLife: 0.45,
    });
    const rays = 20;
    for (let i = 0; i < rays; i++) {
      const a = (Math.PI * 2 * i) / rays + (Math.random() - 0.5) * 0.14;
      const spd = 75 + (i % 2 === 0 ? 95 : 48) + Math.random() * 35;
      fireworks.push({
        x: cx,
        y: cy,
        px: cx,
        py: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 18,
        color: i % 2 === 0 ? mainCol : secCol,
        size: i % 2 === 0 ? 3.2 : 2.2,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
      });
    }
  }

  function spawnCelebrationFireworks() {
    const spots = [
      [200, 145],
      [380, 118],
      [560, 145],
      [290, 205],
      [470, 205],
    ];
    spots.forEach(([fx, fy]) => {
      spawnFireworkBurst(fx + (Math.random() - 0.5) * 32, fy + (Math.random() - 0.5) * 24);
    });
  }

  function spawnDockedBall(wave) {
    const spd = baseBallSpeed(wave);
    balls = [{
      x: paddleX,
      y: PADDLE_Y - PADDLE_H / 2 - BALL_R - 2,
      vx: spd * 0.42 * (Math.random() < 0.5 ? -1 : 1),
      vy: -spd * 0.9,
      stuck: true,
      spin: 0,
      trail: [],
    }];
  }

  function buildWave(wave) {
    bricks = [];
    capsules = [];
    lasers = [];
    flashBricks = [];
    bricksClearedThisWave = 0;
    oneUpSpawnedThisWave = false;
    combo = 0;
    waveBannerTimer = 1.85;

    const cols = 9;
    const rows = Math.min(6, 5 + Math.floor((wave - 1) / 2));
    const gapX = 6;
    const gapY = 6;
    const marginX = 16;
    const bw = Math.floor((PLAY_W - marginX * 2 - gapX * (cols - 1)) / cols);
    const bh = 23;
    const startX = LEFT_WALL + Math.floor((PLAY_W - (bw * cols + gapX * (cols - 1))) / 2);
    const startY = TOP_WALL + 24;

    const pattern = (wave - 1) % 4;
    const palettes = [
      { kind: "staff", label: "STAFF PICK", c1: "#fff2a6", c2: "#f5b82e", c3: "#9e6508", text: "#3d2200", hp: 2, pts: 150 },
      { kind: "late", label: "LATE FEE $2", c1: "#ff8c9e", c2: "#e62e4d", c3: "#7d0e22", text: "#fff7e6", hp: 1, pts: 80 },
      { kind: "unrewound", label: "UNREWOUND", c1: "#7afff0", c2: "#16bfa8", c3: "#095c55", text: "#042624", hp: 1, pts: 60 },
      { kind: "unrewound", label: "UNREWOUND", c1: "#d69cff", c2: "#8f3ce6", c3: "#48157d", text: "#fff5ff", hp: 1, pts: 60 },
      { kind: "late", label: "LATE FEE $2", c1: "#ffc371", c2: "#f27d16", c3: "#8a3c06", text: "#2e1200", hp: 1, pts: 70 },
      { kind: "unrewound", label: "BE KIND", c1: "#8cd4ff", c2: "#267ce6", c3: "#103a7d", text: "#f2faff", hp: 1, pts: 60 },
    ];

    const jackpotSpec = {
      kind: "jackpot",
      label: "JACKPOT!",
      c1: "#fffbe0",
      c2: "#ffd23f",
      c3: "#b87400",
      text: "#331a00",
      hp: 2,
      pts: 300, // multiplied by wave on break => +300 * wave
    };

    // Wave 2+ Gold Jackpot brick coordinates
    const jackpotSpots = [];
    if (wave >= 2) {
      jackpotSpots.push("1,2", "1,6");
      if (wave >= 3) jackpotSpots.push("2,4");
      if (wave >= 4) jackpotSpots.push("0,4");
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Wave formation shapes
        if (pattern === 1 && r > 0 && r < rows - 1 && c === 4 && !jackpotSpots.includes(`${r},${c}`)) continue;
        if (pattern === 2 && ((r + c) % 2 === 1) && r === rows - 1) continue;
        if (pattern === 3 && r === 2 && (c === 2 || c === 6)) continue;

        let spec = palettes[r % palettes.length];
        const isJackpot = jackpotSpots.includes(`${r},${c}`);
        const isGoldSpot =
          !isJackpot &&
          (r === 0 ||
            (pattern === 1 && r === 2 && (c === 1 || c === 7)) ||
            (pattern === 2 && r === 1 && c % 2 === 0) ||
            (pattern === 3 && r === 1 && c >= 3 && c <= 5) ||
            (wave >= 3 && r === 2 && c === 4));

        if (isJackpot) spec = jackpotSpec;
        else if (isGoldSpot) spec = palettes[0];

        bricks.push({
          x: startX + c * (bw + gapX),
          y: startY + r * (bh + gapY),
          w: bw,
          h: bh,
          hp: spec.hp,
          maxHp: spec.hp,
          kind: spec.kind,
          label: spec.label,
          c1: spec.c1,
          c2: spec.c2,
          c3: spec.c3,
          text: spec.text,
          pts: spec.pts,
          hitFlash: 0,
        });
      }
    }
  }

  function init(api) {
    bindCanvasDrag();
    paddleX = 380;
    paddleW = BASE_PADDLE_W;
    targetPaddleW = BASE_PADDLE_W;
    pointerTargetX = null;
    pointerDragging = false;
    wideTimer = 0;
    slowTimer = 0;
    laserTimer = 0;
    laserCooldown = 0;
    lasers = [];
    fireworks = [];
    fireworkRings = [];
    combo = 0;
    launchPulse = 0;
    buildWave(api ? api.getWave() : 1);
    spawnDockedBall(api ? api.getWave() : 1);
  }

  function launchStuckBalls(api) {
    let launched = false;
    const spd = baseBallSpeed(api.getWave());
    balls.forEach((b) => {
      if (b.stuck) {
        b.stuck = false;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.65;
        b.vx = Math.cos(angle) * spd;
        b.vy = Math.sin(angle) * spd;
        launched = true;
      }
    });
    if (launched) {
      api.sfx.slide();
      api.spawnParticles(paddleX, PADDLE_Y - PADDLE_H / 2 - 4, "#18e0c8", 8);
    }
    return launched;
  }

  function fireTwinLasers(api) {
    if (laserTimer <= 0 || laserCooldown > 0) return false;
    laserCooldown = 0.22;
    const halfW = paddleW / 2;
    const lx = paddleX - halfW + 7;
    const rx = paddleX + halfW - 7;
    const muzzleY = PADDLE_Y - PADDLE_H / 2 - 6;

    lasers.push(
      { x: lx, y: muzzleY, vy: -580, life: 1.2 },
      { x: rx, y: muzzleY, vy: -580, life: 1.2 }
    );
    api.sfx.shoot();
    api.spawnParticles(lx, muzzleY, "#ff4d94", 4);
    api.spawnParticles(rx, muzzleY, "#18e0c8", 4);
    return true;
  }

  function maybeSpawnCapsule(bx, by, wave, isStaff, forceDrop) {
    if (!forceDrop) {
      const chance = isStaff ? 0.42 : 0.17;
      if (Math.random() > chance) return;
    }

    let type = "wide";
    // Rare green 1-UP extra life capsule on Wave 3+ (at most 1 per wave)
    if (wave >= 3 && !oneUpSpawnedThisWave && Math.random() < (forceDrop ? 0.18 : 0.1)) {
      type = "oneup";
      oneUpSpawnedThisWave = true;
    } else if (wave >= 2) {
      // Wave 2+ includes LASER power-up capsule!
      const roll = Math.random();
      if (roll < 0.28) type = "laser";
      else if (roll < 0.54) type = "wide";
      else if (roll < 0.80) type = "multi";
      else type = "slow";
    } else {
      const roll = Math.random();
      if (roll < 0.36) type = "wide";
      else if (roll < 0.72) type = "multi";
      else type = "slow";
    }

    capsules.push({
      x: bx,
      y: by,
      vy: 112 + Math.random() * 24,
      type,
      w: 58,
      h: 18,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  function applyCapsule(cap, api) {
    const wave = api.getWave();
    const capPts = 100 * wave;
    api.addScore(capPts);

    if (cap.type === "oneup") {
      api.setLives(Math.min(9, api.getLives() + 1));
      api.sfx.wave();
      api.addPopup(cap.x, cap.y - 18, `1-UP! EXTRA LIFE! +${capPts}`, "#4ef276");
      api.spawnParticles(cap.x, cap.y, "#4ef276", 18);
      api.spawnParticles(cap.x, cap.y, "#ffd24c", 12);
    } else if (cap.type === "laser") {
      laserTimer = 14.0;
      api.sfx.bonus();
      api.addPopup(cap.x, cap.y - 16, `TWIN LASER! +${capPts} (${wave}x)`, "#ff4d94");
      api.spawnParticles(cap.x, cap.y, "#ff4d94", 16);
      api.spawnParticles(cap.x, cap.y, "#18e0c8", 10);
    } else if (cap.type === "wide") {
      wideTimer = 14.0;
      targetPaddleW = WIDE_PADDLE_W;
      api.sfx.bonus();
      api.addPopup(cap.x, cap.y - 16, `WIDE VHS! +${capPts} (${wave}x)`, "#18e0c8");
      api.spawnParticles(cap.x, cap.y, "#18e0c8", 14);
    } else if (cap.type === "slow") {
      slowTimer = 11.0;
      api.sfx.bonus();
      api.addPopup(cap.x, cap.y - 16, `SLOW-MO! +${capPts} (${wave}x)`, "#4ef2b8");
      api.spawnParticles(cap.x, cap.y, "#4ef2b8", 14);
    } else if (cap.type === "multi") {
      api.sfx.bonus();
      api.addPopup(cap.x, cap.y - 16, `MULTI-BALL! +${capPts} (${wave}x)`, "#ff66cc");
      api.spawnParticles(cap.x, cap.y, "#ff66cc", 16);
      const current = balls.slice();
      for (let i = 0; i < current.length && balls.length < 6; i++) {
        const src = current[i];
        const spd = Math.hypot(src.vx, src.vy) || baseBallSpeed(wave);
        const baseA = Math.atan2(src.vy, src.vx);
        [-0.36, 0.36].forEach((offset) => {
          if (balls.length >= 6) return;
          const a = baseA + offset;
          let nvx = Math.cos(a) * spd;
          let nvy = Math.sin(a) * spd;
          if (Math.abs(nvy) < spd * 0.35) nvy = -Math.abs(spd * 0.55);
          balls.push({
            x: src.x,
            y: src.y,
            vx: nvx,
            vy: nvy,
            stuck: false,
            spin: src.spin,
            trail: [],
          });
        });
      }
    }
  }

  function damageBrick(brickIndex, api, fromLaser) {
    const br = bricks[brickIndex];
    if (!br) return;
    const wave = api.getWave();
    const cx = br.x + br.w / 2;
    const cy = br.y + br.h / 2;

    br.hp -= 1;
    br.hitFlash = 0.12;
    if (!fromLaser) combo += 1;

    if (br.hp <= 0) {
      let earned = 0;
      if (br.kind === "jackpot") {
        // Special Gold Jackpot Brick: +300 * wave + guaranteed bonus capsule!
        earned = 300 * wave;
        api.addScore(earned);
        api.sfx.bonus();
        api.spawnParticles(cx, cy, "#ffd24c", 18);
        api.spawnParticles(cx, cy, "#ffffff", 10);
        spawnFireworkBurst(cx, cy, ["#ffd24c", "#fff5a8", "#ff9f1c"]);
        api.addPopup(cx, cy - 8, `+${earned} JACKPOT! (${wave}x)`, "#ffd24c");
        maybeSpawnCapsule(cx, cy, wave, true, true);
      } else {
        const comboBonus = fromLaser ? 0 : Math.min(100, (combo - 1) * 10);
        earned = (br.pts + comboBonus) * wave;
        api.addScore(earned);
        api.sfx.hit();
        api.spawnParticles(cx, cy, br.c2, 11);
        if (br.kind === "staff") {
          api.addPopup(cx, cy - 6, `+${earned} STAFF PICK! (${wave}x)`, "#ffd24c");
        } else if (!fromLaser && combo >= 4) {
          api.addPopup(cx, cy - 6, `+${earned} x${combo} (${wave}x)!`, "#18e0c8");
        } else if (wave >= 2) {
          api.addPopup(cx, cy - 6, `+${earned} (${wave}x)`, br.c1);
        }
        maybeSpawnCapsule(cx, cy, wave, br.kind === "staff", false);
      }
      flashBricks.push({ x: br.x, y: br.y, w: br.w, h: br.h, color: br.c1, life: 0.16 });
      bricks.splice(brickIndex, 1);
      bricksClearedThisWave += 1;
    } else {
      const crackPts = 50 * wave;
      api.addScore(crackPts);
      api.sfx.step();
      api.spawnParticles(cx, cy, "#fff2a6", 8);
      api.addPopup(cx, br.y - 4, `CRACKED! +${crackPts} (${wave}x)`, "#ffd24c");
    }
  }

  function normalizeBallSpeed(b, wave) {
    const target = baseBallSpeed(wave) * (slowTimer > 0 ? 0.68 : 1.0);
    const cur = Math.hypot(b.vx, b.vy) || 1;
    b.vx = (b.vx / cur) * target;
    b.vy = (b.vy / cur) * target;
    // Prevent flat infinite horizontal bounce
    const minVy = target * 0.28;
    if (Math.abs(b.vy) < minVy) {
      b.vy = (b.vy < 0 ? -1 : 1) * minVy;
      const rem = Math.sqrt(Math.max(1, target * target - b.vy * b.vy));
      b.vx = (b.vx < 0 ? -1 : 1) * rem;
    }
  }

  function update(dt, api) {
    launchPulse += dt * 5;
    if (waveBannerTimer > 0) waveBannerTimer -= dt;
    if (laserCooldown > 0) laserCooldown -= dt;

    if (wideTimer > 0) {
      wideTimer -= dt;
      if (wideTimer <= 0) targetPaddleW = BASE_PADDLE_W;
    }
    if (slowTimer > 0) slowTimer -= dt;
    if (laserTimer > 0) {
      laserTimer -= dt;
      if (laserTimer < 0) laserTimer = 0;
    }

    paddleW += (targetPaddleW - paddleW) * Math.min(1, dt * 10);

    // Paddle movement: Keyboard / D-Pad takes precedence and clears pointer target
    const padSpeed = 490;
    if (api.input.left || api.input.right) {
      pointerTargetX = null;
      if (api.input.left) paddleX -= padSpeed * dt;
      if (api.input.right) paddleX += padSpeed * dt;
    } else if (pointerTargetX !== null) {
      const diff = pointerTargetX - paddleX;
      const maxStep = 760 * dt;
      if (Math.abs(diff) <= maxStep) paddleX = pointerTargetX;
      else paddleX += Math.sign(diff) * maxStep;
    }

    const halfW = paddleW / 2;
    paddleX = Math.max(LEFT_WALL + halfW + 4, Math.min(RIGHT_WALL - halfW - 4, paddleX));

    // Hold Action/Space to continuously fire twin lasers when active
    if (api.input.action && laserTimer > 0 && !balls.some((b) => b.stuck)) {
      fireTwinLasers(api);
    }

    // Flash effects on bricks
    for (let i = 0; i < bricks.length; i++) {
      if (bricks[i].hitFlash > 0) bricks[i].hitFlash -= dt;
    }
    for (let i = flashBricks.length - 1; i >= 0; i--) {
      flashBricks[i].life -= dt;
      if (flashBricks[i].life <= 0) flashBricks.splice(i, 1);
    }

    // Update celebratory starburst fireworks
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.px = fw.x;
      fw.py = fw.y;
      fw.x += fw.vx * dt;
      fw.y += fw.vy * dt;
      fw.vy += 125 * dt;
      fw.vx *= 0.985;
      fw.life -= dt;
      if (fw.life <= 0) fireworks.splice(i, 1);
    }
    for (let i = fireworkRings.length - 1; i >= 0; i--) {
      const rg = fireworkRings[i];
      rg.life -= dt;
      const progress = 1 - Math.max(0, rg.life / rg.maxLife);
      rg.r = 4 + rg.maxR * progress;
      if (rg.life <= 0) fireworkRings.splice(i, 1);
    }

    // Update Twin Neon Lasers
    for (let li = lasers.length - 1; li >= 0; li--) {
      const ls = lasers[li];
      ls.y += ls.vy * dt;
      ls.life -= dt;
      if (ls.y < TOP_WALL + 4 || ls.life <= 0) {
        api.spawnParticles(ls.x, TOP_WALL + 4, "#ff4d94", 3);
        lasers.splice(li, 1);
        continue;
      }
      // Check laser collision with bricks
      let hit = false;
      for (let k = bricks.length - 1; k >= 0; k--) {
        const br = bricks[k];
        if (ls.x >= br.x - 2 && ls.x <= br.x + br.w + 2 && ls.y <= br.y + br.h && ls.y + 16 >= br.y) {
          damageBrick(k, api, true);
          lasers.splice(li, 1);
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }

    // Update Balls
    const wave = api.getWave();
    for (let bi = balls.length - 1; bi >= 0; bi--) {
      const b = balls[bi];
      b.spin += dt * (b.stuck ? 4 : 18);

      if (b.stuck) {
        b.x = paddleX;
        b.y = PADDLE_Y - PADDLE_H / 2 - BALL_R - 2;
        continue;
      }

      normalizeBallSpeed(b, wave);

      // Sub-step to prevent tunneling through bricks
      const steps = 2;
      const subDt = dt / steps;
      let removed = false;

      for (let s = 0; s < steps; s++) {
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Walls
        if (b.x - BALL_R < LEFT_WALL) {
          b.x = LEFT_WALL + BALL_R;
          b.vx = Math.abs(b.vx);
          api.sfx.step();
          api.spawnParticles(LEFT_WALL + 2, b.y, "#8cd4ff", 4);
        } else if (b.x + BALL_R > RIGHT_WALL) {
          b.x = RIGHT_WALL - BALL_R;
          b.vx = -Math.abs(b.vx);
          api.sfx.step();
          api.spawnParticles(RIGHT_WALL - 2, b.y, "#8cd4ff", 4);
        }
        if (b.y - BALL_R < TOP_WALL) {
          b.y = TOP_WALL + BALL_R;
          b.vy = Math.abs(b.vy);
          api.sfx.step();
          api.spawnParticles(b.x, TOP_WALL + 2, "#ffd24c", 4);
        }

        // Paddle collision
        const padTop = PADDLE_Y - PADDLE_H / 2;
        const padBot = PADDLE_Y + PADDLE_H / 2;
        if (
          b.vy > 0 &&
          b.y + BALL_R >= padTop &&
          b.y - BALL_R <= padBot &&
          b.x + BALL_R >= paddleX - halfW - 3 &&
          b.x - BALL_R <= paddleX + halfW + 3
        ) {
          b.y = padTop - BALL_R;
          const hitNorm = Math.max(-1, Math.min(1, (b.x - paddleX) / (halfW + 2)));
          const bounceAngle = -Math.PI / 2 + hitNorm * 1.12;
          const spd = baseBallSpeed(wave) * (slowTimer > 0 ? 0.68 : 1.0);
          b.vx = Math.cos(bounceAngle) * spd;
          b.vy = Math.sin(bounceAngle) * spd;
          combo = 0;
          api.sfx.slide();
          api.spawnParticles(b.x, padTop, "#ffd24c", 7);
        }

        // Brick collisions
        for (let k = bricks.length - 1; k >= 0; k--) {
          const br = bricks[k];
          const closestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
          const closestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
          const dx = b.x - closestX;
          const dy = b.y - closestY;
          if (dx * dx + dy * dy <= BALL_R * BALL_R) {
            // Determine reflection axis
            const overlapL = b.x + BALL_R - br.x;
            const overlapR = br.x + br.w - (b.x - BALL_R);
            const overlapT = b.y + BALL_R - br.y;
            const overlapB = br.y + br.h - (b.y - BALL_R);
            const minX = Math.min(overlapL, overlapR);
            const minY = Math.min(overlapT, overlapB);
            if (minX < minY) b.vx = -b.vx;
            else b.vy = -b.vy;

            damageBrick(k, api, false);
            break;
          }
        }

        // Bottom drain
        if (b.y - BALL_R > api.H + 14) {
          balls.splice(bi, 1);
          removed = true;
          break;
        }
      }

      if (!removed) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 7) b.trail.shift();
      }
    }

    // Update Capsules
    for (let i = capsules.length - 1; i >= 0; i--) {
      const cap = capsules[i];
      cap.y += cap.vy * dt;
      cap.pulse += dt * 10;
      const halfWNow = paddleW / 2;
      if (
        cap.y + cap.h / 2 >= PADDLE_Y - PADDLE_H / 2 - 2 &&
        cap.y - cap.h / 2 <= PADDLE_Y + PADDLE_H / 2 + 2 &&
        cap.x + cap.w / 2 >= paddleX - halfWNow &&
        cap.x - cap.w / 2 <= paddleX + halfWNow
      ) {
        applyCapsule(cap, api);
        capsules.splice(i, 1);
        continue;
      }
      if (cap.y > api.H + 24) capsules.splice(i, 1);
    }

    // Check lost all balls
    if (balls.length === 0) {
      wideTimer = 0;
      slowTimer = 0;
      laserTimer = 0;
      lasers = [];
      targetPaddleW = BASE_PADDLE_W;
      combo = 0;
      capsules = [];
      const dead = api.loseLife("TAPE UNSPOOLED!");
      if (!dead) {
        spawnDockedBall(api.getWave());
      }
      return;
    }

    // Check Wave Clear -> Escalating Wave Clear Bonus (+500 * wave) + Starburst Fireworks!
    if (bricks.length === 0) {
      const clearedWave = api.getWave();
      const waveBonus = 500 * clearedWave;
      const nextWave = clearedWave + 1;
      api.addScore(waveBonus);
      api.setWave(nextWave);
      api.sfx.wave();
      spawnCelebrationFireworks();
      api.addPopup(api.W / 2, 175, `WAVE ${clearedWave} CLEAR! +${waveBonus} (${nextWave}x NEXT!)`, "#ffd24c");
      api.spawnParticles(api.W / 2, 195, "#ffd24c", 28);
      api.spawnParticles(api.W / 2, 195, "#18e0c8", 20);
      buildWave(nextWave);
      spawnDockedBall(nextWave);
    }
  }

  function drawBackdrop(ctx, api, t) {
    const wave = api.getWave();

    // 32-bit synthwave video store vault
    const bgGrad = ctx.createLinearGradient(0, 0, 0, api.H);
    bgGrad.addColorStop(0, "#0c1028");
    bgGrad.addColorStop(0.55, "#19153c");
    bgGrad.addColorStop(1, "#241238");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, api.W, api.H);

    // Subtle beveled brick/tile mosaic inside playfield
    ctx.fillStyle = "rgba(255,255,255,0.025)";
    for (let y = TOP_WALL; y < api.H; y += 28) {
      const offset = ((y / 28) % 2) * 24;
      for (let x = LEFT_WALL; x < RIGHT_WALL; x += 48) {
        ctx.fillRect(x + offset, y + 2, 44, 24);
      }
    }

    // Retro VHS perspective floor grid behind paddle
    ctx.save();
    ctx.strokeStyle = "rgba(24, 224, 200, 0.14)";
    ctx.lineWidth = 1;
    const horizon = 340;
    for (let i = 0; i <= 5; i++) {
      const gy = horizon + i * i * 5;
      if (gy <= api.H) {
        ctx.beginPath();
        ctx.moveTo(LEFT_WALL, gy);
        ctx.lineTo(RIGHT_WALL, gy);
        ctx.stroke();
      }
    }
    for (let x = -4; x <= 4; x++) {
      ctx.beginPath();
      ctx.moveTo(api.W / 2 + x * 46, horizon);
      ctx.lineTo(api.W / 2 + x * 118, api.H);
      ctx.stroke();
    }
    ctx.restore();

    // Top 32-bit Marquee Header Bar
    const topGrad = ctx.createLinearGradient(0, 0, 0, TOP_WALL);
    topGrad.addColorStop(0, "#1d254d");
    topGrad.addColorStop(1, "#0d1229");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, api.W, TOP_WALL);
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(0, TOP_WALL - 3, api.W, 3);
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(0, TOP_WALL - 6, api.W, 2);

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 14px Consolas, monospace";
    ctx.fillText("REWIND BREAKER", 32, 26);

    // Prominent Wave Score Multiplier Badge (1x, 2x, 3x...)
    const multBadgeX = 166;
    const multPulse = wave >= 2 && Math.floor(t * 5) % 2 === 0;
    ctx.fillStyle = wave >= 2 ? "rgba(255, 210, 76, 0.2)" : "rgba(24, 224, 200, 0.14)";
    ctx.beginPath();
    ctx.roundRect(multBadgeX, 9, 76, 22, 6);
    ctx.fill();
    ctx.strokeStyle = multPulse ? "#ffffff" : wave >= 2 ? "#ffd24c" : "#18e0c8";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = wave >= 2 ? "#ffe87a" : "#7afff0";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(`MULT ${wave}x`, multBadgeX + 38, 24);

    // Center active power-up & brick status
    ctx.textAlign = "center";
    ctx.fillStyle = laserTimer > 0 ? "#ff7ab3" : "#18e0c8";
    ctx.font = "bold 11px Consolas, monospace";
    const statusParts = [];
    if (laserTimer > 0) statusParts.push(`LASER ${Math.ceil(laserTimer)}s`);
    if (wideTimer > 0) statusParts.push(`WIDE ${Math.ceil(wideTimer)}s`);
    if (slowTimer > 0) statusParts.push(`SLOW ${Math.ceil(slowTimer)}s`);
    if (balls.length > 1) statusParts.push(`x${balls.length} BALLS`);
    const statusText = statusParts.length ? statusParts.join(" | ") : `BRICKS LEFT: ${bricks.length}`;
    ctx.fillText(statusText, api.W / 2 + 24, 25);

    ctx.textAlign = "right";
    ctx.fillStyle = combo >= 3 ? "#ff9f1c" : "#b9c8ef";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(combo >= 2 ? `COMBO x${combo}` : `WAVE ${wave} (${wave}x)`, api.W - 32, 26);

    // Metallic Side Walls with rivets
    [0, RIGHT_WALL].forEach((wx, idx) => {
      const ww = idx === 0 ? LEFT_WALL : api.W - RIGHT_WALL;
      const wg = ctx.createLinearGradient(wx, 0, wx + ww, 0);
      wg.addColorStop(0, "#2f385c");
      wg.addColorStop(0.45, "#6b79a8");
      wg.addColorStop(0.8, "#3e4973");
      wg.addColorStop(1, "#1b213b");
      ctx.fillStyle = wg;
      ctx.fillRect(wx, TOP_WALL, ww, api.H - TOP_WALL);
      ctx.strokeStyle = "#121629";
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, TOP_WALL, ww, api.H - TOP_WALL);

      for (let ry = TOP_WALL + 18; ry < api.H - 12; ry += 38) {
        ctx.fillStyle = "#a6b5e0";
        ctx.fillRect(wx + 8, ry, 5, 5);
        ctx.fillStyle = "#1e2540";
        ctx.fillRect(wx + 10, ry + 2, 3, 3);
      }
      // Neon inner edge strip
      ctx.fillStyle = Math.floor(t * 4) % 2 === 0 ? "#18e0c8" : "#35f5de";
      ctx.fillRect(idx === 0 ? LEFT_WALL - 3 : RIGHT_WALL, TOP_WALL, 3, api.H - TOP_WALL);
    });
  }

  function drawBricks(ctx, t) {
    for (let i = 0; i < bricks.length; i++) {
      const br = bricks[i];
      const isJackpot = br.kind === "jackpot";
      const isCracked = br.maxHp > 1 && br.hp === 1;

      // Golden pulsing outer aura on Special Gold Jackpot Bricks!
      if (isJackpot) {
        const pulse = 0.25 + Math.sin(t * 9 + br.x) * 0.14;
        ctx.fillStyle = `rgba(255, 214, 64, ${pulse})`;
        ctx.fillRect(br.x - 3, br.y - 3, br.w + 6, br.h + 6);
      }

      // Drop shadow
      ctx.fillStyle = "rgba(0,0,0,0.44)";
      ctx.fillRect(br.x + 3, br.y + 4, br.w, br.h);

      const grad = ctx.createLinearGradient(br.x, br.y, br.x, br.y + br.h);
      if (br.hitFlash > 0) {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(1, "#ffe89e");
      } else if (isJackpot) {
        if (isCracked) {
          grad.addColorStop(0, "#ffe57a");
          grad.addColorStop(0.5, "#e69c12");
          grad.addColorStop(1, "#8c5100");
        } else {
          grad.addColorStop(0, "#ffffe0");
          grad.addColorStop(0.32, "#ffd94a");
          grad.addColorStop(0.75, "#f59e0b");
          grad.addColorStop(1, "#9a5600");
        }
      } else if (isCracked) {
        grad.addColorStop(0, "#e3b249");
        grad.addColorStop(0.55, "#b37b16");
        grad.addColorStop(1, "#694105");
      } else {
        grad.addColorStop(0, br.c1);
        grad.addColorStop(0.35, br.c2);
        grad.addColorStop(1, br.c3);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(br.x, br.y, br.w, br.h);

      // 32-bit specular top bevel
      ctx.fillStyle = "rgba(255,255,255,0.48)";
      ctx.fillRect(br.x + 2, br.y + 2, br.w - 4, 3);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(br.x + 2, br.y + br.h - 3, br.w - 4, 2);

      // Sweeping metallic gold shimmer on Staff Pick & Gold Jackpot bricks
      if ((br.kind === "staff" || isJackpot) && !isCracked) {
        const speed = isJackpot ? 105 : 70;
        const shimmerX = br.x + (((t * speed + br.x) % (br.w + 22)) - 10);
        if (shimmerX > br.x && shimmerX < br.x + br.w - 8) {
          ctx.fillStyle = isJackpot ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.48)";
          ctx.fillRect(shimmerX, br.y + 2, isJackpot ? 9 : 6, br.h - 4);
        }
      }

      // Twinkling corner star glint on Gold Jackpot Bricks
      if (isJackpot) {
        const gl = Math.sin(t * 11 + br.x * 0.2);
        if (gl > 0.2) {
          const sx = br.x + 8;
          const sy = br.y + 6;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx - 3, sy, 7, 1.5);
          ctx.fillRect(sx, sy - 3, 1.5, 7);
        }
      }

      // Cracks on 1-HP multi-hit bricks
      if (isCracked) {
        ctx.strokeStyle = "#2b1600";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(br.x + br.w * 0.25, br.y + 2);
        ctx.lineTo(br.x + br.w * 0.36, br.y + 11);
        ctx.lineTo(br.x + br.w * 0.3, br.y + br.h - 2);
        ctx.moveTo(br.x + br.w * 0.72, br.y + 2);
        ctx.lineTo(br.x + br.w * 0.62, br.y + 14);
        ctx.lineTo(br.x + br.w * 0.78, br.y + br.h - 3);
        ctx.stroke();
      }

      ctx.strokeStyle = isJackpot ? "#fff8b8" : "#101324";
      ctx.lineWidth = isJackpot ? 1.8 : 1.5;
      ctx.strokeRect(br.x, br.y, br.w, br.h);

      ctx.fillStyle = isCracked && !isJackpot ? "#fff2c2" : br.text;
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(br.label, br.x + br.w / 2, br.y + 15);
    }

    // Shatter flash silhouettes
    flashBricks.forEach((f) => {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, f.life * 5)})`;
      ctx.fillRect(f.x, f.y, f.w, f.h);
    });
  }

  function drawCapsules(ctx) {
    capsules.forEach((cap) => {
      const x = cap.x - cap.w / 2;
      const y = cap.y - cap.h / 2;
      let bg1 = "#7afff0", bg2 = "#109e8d", label = "WIDE VHS", txt = "#042420";
      if (cap.type === "multi") {
        bg1 = "#ff99e6"; bg2 = "#c41e8e"; label = "MULTI"; txt = "#ffffff";
      } else if (cap.type === "slow") {
        bg1 = "#b8ff8c"; bg2 = "#2ea836"; label = "SLOW-MO"; txt = "#0a290c";
      } else if (cap.type === "laser") {
        bg1 = "#ff7aa8"; bg2 = "#c9144a"; label = "LASER"; txt = "#ffffff";
      } else if (cap.type === "oneup") {
        bg1 = "#a6ff96"; bg2 = "#0f9e3a"; label = "1-UP"; txt = "#ffffff";
      }

      ctx.save();
      // Special glowing halo for LASER & 1-UP capsules
      if (cap.type === "laser" || cap.type === "oneup") {
        ctx.fillStyle = cap.type === "oneup" ? "rgba(78, 242, 118, 0.34)" : "rgba(255, 77, 148, 0.34)";
        ctx.beginPath();
        ctx.roundRect(x - 3, y - 3, cap.w + 6, cap.h + 6, 11);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 3, cap.w, cap.h, 9);
      ctx.fill();

      const g = ctx.createLinearGradient(x, y, x, y + cap.h);
      g.addColorStop(0, bg1);
      g.addColorStop(1, bg2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, cap.w, cap.h, 9);
      ctx.fill();

      ctx.strokeStyle = Math.sin(cap.pulse) > 0 ? "#ffffff" : "#ffd24c";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = txt;
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(label, cap.x, cap.y + 3);
      ctx.restore();
    });
  }

  function drawLasers(ctx) {
    for (let i = 0; i < lasers.length; i++) {
      const ls = lasers[i];
      ctx.save();
      // Neon outer bloom
      ctx.fillStyle = "rgba(255, 77, 148, 0.42)";
      ctx.fillRect(ls.x - 4.5, ls.y - 2, 9, 22);
      // Bright laser shaft
      const lg = ctx.createLinearGradient(ls.x, ls.y, ls.x, ls.y + 18);
      lg.addColorStop(0, "#ffffff");
      lg.addColorStop(0.35, "#7afff0");
      lg.addColorStop(1, "#ff2a78");
      ctx.fillStyle = lg;
      ctx.fillRect(ls.x - 2, ls.y, 4, 18);
      ctx.restore();
    }
  }

  function drawFireworks(ctx) {
    for (let i = 0; i < fireworkRings.length; i++) {
      const rg = fireworkRings[i];
      const alpha = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < fireworks.length; i++) {
      const fw = fireworks[i];
      const alpha = Math.max(0, fw.life / fw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = fw.color;
      ctx.lineWidth = fw.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fw.px, fw.py);
      ctx.lineTo(fw.x, fw.y);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fw.x - 1, fw.y - 1, 2, 2);
      ctx.restore();
    }
  }

  function drawPaddle(ctx, api, t) {
    const x = paddleX - paddleW / 2;
    const y = PADDLE_Y - PADDLE_H / 2;

    // Thruster glow under paddle
    const glowGrad = ctx.createRadialGradient(paddleX, PADDLE_Y + 12, 6, paddleX, PADDLE_Y + 12, paddleW * 0.52);
    glowGrad.addColorStop(
      0,
      laserTimer > 0
        ? "rgba(255, 77, 148, 0.48)"
        : wideTimer > 0
        ? "rgba(24,224,200,0.45)"
        : "rgba(255,210,76,0.32)"
    );
    glowGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(x - 10, PADDLE_Y, paddleW + 20, 26);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x + 4, y + 6, paddleW, PADDLE_H);

    // Glossy VHS Cassette Core
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + PADDLE_H);
    bodyGrad.addColorStop(0, "#3a4054");
    bodyGrad.addColorStop(0.3, "#1b1f2e");
    bodyGrad.addColorStop(1, "#0d1018");
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x + 12, y, paddleW - 24, PADDLE_H);

    // Draw scaled api.imgs.vhsFresh over the cassette center
    const vhs = api.imgs.vhsFresh;
    if (vhs && vhs.complete && vhs.naturalWidth) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(vhs, x + 15, y + 1, paddleW - 30, PADDLE_H - 2);
      ctx.restore();
    } else {
      ctx.fillStyle = "#e8ecf7";
      ctx.fillRect(paddleX - 24, y + 5, 48, 10);
      ctx.fillStyle = "#18e0c8";
      ctx.fillRect(paddleX - 18, y + 7, 36, 4);
    }

    // Gloss highlight across VHS top edge
    ctx.fillStyle = "rgba(255,255,255,0.36)";
    ctx.fillRect(x + 14, y + 2, paddleW - 28, 3);

    // Brass Bumpers (Left & Right) + Twin Neon Laser Cannons when LASER is active!
    const bumperW = 14;
    [x, x + paddleW - bumperW].forEach((bx, side) => {
      const bg = ctx.createLinearGradient(bx, y, bx, y + PADDLE_H);
      if (laserTimer > 0) {
        bg.addColorStop(0, "#ffb3cf");
        bg.addColorStop(0.45, "#e62e6e");
        bg.addColorStop(1, "#6b0b2c");
      } else {
        bg.addColorStop(0, "#fff2b2");
        bg.addColorStop(0.4, "#e0a526");
        bg.addColorStop(1, "#7d5106");
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(bx, y - 1, bumperW, PADDLE_H + 2, side === 0 ? [8, 2, 2, 8] : [2, 8, 8, 2]);
      ctx.fill();
      ctx.strokeStyle = "#2b1900";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Bolt highlight
      ctx.fillStyle = "#fff9d6";
      ctx.fillRect(bx + 4, y + 4, 4, 4);

      // Mounted Neon Laser Emitter Barrel on each end
      if (laserTimer > 0) {
        const cx = bx + bumperW / 2;
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(cx - 3.5, y - 9, 7, 9);
        ctx.fillStyle = Math.floor(t * 14) % 2 === 0 ? "#7afff0" : "#ff4d94";
        ctx.fillRect(cx - 2, y - 11, 4, 5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cx - 1, y - 11, 2, 2);
      }
    });

    // Subtle cassette label border
    ctx.strokeStyle = laserTimer > 0 ? "#ff4d94" : wideTimer > 0 ? "#18e0c8" : "#ffd24c";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 13, y + 1, paddleW - 26, PADDLE_H - 2);

    // Subtle mini animated neon tape indicator
    const blink = Math.floor(t * 6) % 2 === 0;
    ctx.fillStyle = blink ? "#ff4d6d" : "#7d1c2e";
    ctx.fillRect(paddleX - 3, y + PADDLE_H - 5, 6, 3);
  }

  function drawBalls(ctx) {
    balls.forEach((b) => {
      // Neon trail
      for (let i = 0; i < b.trail.length; i++) {
        const pt = b.trail[i];
        const alpha = ((i + 1) / b.trail.length) * 0.35;
        ctx.fillStyle = slowTimer > 0 ? `rgba(78, 242, 184, ${alpha})` : `rgba(24, 224, 200, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * (0.45 + (i / b.trail.length) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer glow
      ctx.save();
      ctx.translate(b.x, b.y);
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, BALL_R + 5);
      halo.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      halo.addColorStop(0.6, slowTimer > 0 ? "rgba(78, 242, 184, 0.5)" : "rgba(24, 224, 200, 0.45)");
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R + 5, 0, Math.PI * 2);
      ctx.fill();

      // Spinning VHS Tape Spool
      ctx.rotate(b.spin);
      ctx.fillStyle = "#f2f6ff";
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#182040";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Dark magnetic spool ring + sprocket notches
      ctx.fillStyle = "#1b233d";
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffd24c";
      for (let s = 0; s < 3; s++) {
        const a = (s * Math.PI * 2) / 3;
        ctx.fillRect(Math.cos(a) * 3 - 1.2, Math.sin(a) * 3 - 1.2, 2.4, 2.4);
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-1.3, -1.3, 2.6, 2.6);
      ctx.restore();
    });
  }

  function draw(ctx, api, running) {
    const t = api.getTime();
    const wave = api.getWave();
    drawBackdrop(ctx, api, t);
    drawBricks(ctx, t);
    drawCapsules(ctx);
    drawLasers(ctx);
    drawPaddle(ctx, api, t);
    drawBalls(ctx);
    drawFireworks(ctx);

    // Docked launch prompt
    if (running && balls.some((b) => b.stuck)) {
      const alpha = 0.65 + Math.sin(launchPulse) * 0.35;
      ctx.fillStyle = `rgba(255, 210, 76, ${alpha})`;
      ctx.font = "bold 14px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("PRESS ACTION / SPACE OR TAP TO LAUNCH SPOOL!", api.W / 2, PADDLE_Y - 38);
    } else if (running && laserTimer > 0 && Math.floor(t * 4) % 2 === 0) {
      ctx.fillStyle = "rgba(255, 122, 179, 0.85)";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("LASERS ONLINE! PRESS ACTION / SPACE OR TAP TO FIRE!", api.W / 2, PADDLE_Y - 26);
    }

    if (running && waveBannerTimer > 0) {
      ctx.fillStyle = "rgba(12, 16, 40, 0.8)";
      ctx.fillRect(api.W / 2 - 205, 236, 410, 44);
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 2;
      ctx.strokeRect(api.W / 2 - 205, 236, 410, 44);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${wave} - ${wave}x SCORE MULTIPLIER!`, api.W / 2, 263);
    }
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter") {
      const launched = launchStuckBalls(api);
      if (!launched && laserTimer > 0) {
        fireTwinLasers(api);
      }
    }
  }

  function onPointerDown(x, y, api) {
    pointerDragging = true;
    pointerTargetX = x;
    if (balls.some((b) => b.stuck)) {
      launchStuckBalls(api);
    } else if (laserTimer > 0) {
      fireTwinLasers(api);
    }
  }

  return {
    hint: "Desktop: Left/Right + Space (Launch / Twin Lasers) | Mobile/Tablet: Slide canvas to move VHS paddle, Tap or ACTION to Launch / Fire!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
