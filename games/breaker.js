// CABINET #05: REWIND BREAKER (16-Bit Arkanoid Tribute)
// Glossy VHS-cassette paddle, spinning tape-spool ball, Late Fee / Unrewound / Gold Staff Pick bricks,
// and WIDE VHS, MULTI-BALL, and SLOW-MO power-up capsules.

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
  let flashBricks = [];

  let wideTimer = 0;
  let slowTimer = 0;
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
    return Math.min(430, 295 + (wave - 1) * 24);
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
    flashBricks = [];
    bricksClearedThisWave = 0;
    combo = 0;
    waveBannerTimer = 1.6;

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

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Wave formation shapes
        if (pattern === 1 && r > 0 && r < rows - 1 && c === 4) continue;
        if (pattern === 2 && ((r + c) % 2 === 1) && r === rows - 1) continue;
        if (pattern === 3 && (r === 2 && (c === 2 || c === 6))) continue;

        let spec = palettes[r % palettes.length];
        // Add extra Gold Staff Pick bricks on higher waves or key spots
        const isGoldSpot =
          r === 0 ||
          (pattern === 1 && r === 2 && (c === 1 || c === 7)) ||
          (pattern === 2 && r === 1 && c % 2 === 0) ||
          (pattern === 3 && r === 1 && (c >= 3 && c <= 5)) ||
          (wave >= 3 && r === 2 && c === 4);

        if (isGoldSpot) spec = palettes[0];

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
  }

  function maybeSpawnCapsule(bx, by, isGold) {
    const chance = isGold ? 0.42 : 0.16;
    if (Math.random() > chance) return;
    const roll = Math.random();
    let type = "wide";
    if (roll < 0.36) type = "wide";
    else if (roll < 0.72) type = "multi";
    else type = "slow";
    capsules.push({
      x: bx,
      y: by,
      vy: 112 + Math.random() * 26,
      type,
      w: 56,
      h: 18,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  function applyCapsule(cap, api) {
    api.addScore(100);
    api.sfx.bonus();
    if (cap.type === "wide") {
      wideTimer = 14.0;
      targetPaddleW = WIDE_PADDLE_W;
      api.addPopup(cap.x, cap.y - 16, "WIDE VHS! +100", "#18e0c8");
      api.spawnParticles(cap.x, cap.y, "#18e0c8", 14);
    } else if (cap.type === "slow") {
      slowTimer = 11.0;
      api.addPopup(cap.x, cap.y - 16, "SLOW-MO! +100", "#4ef2b8");
      api.spawnParticles(cap.x, cap.y, "#4ef2b8", 14);
    } else if (cap.type === "multi") {
      api.addPopup(cap.x, cap.y - 16, "MULTI-BALL! +100", "#ff66cc");
      api.spawnParticles(cap.x, cap.y, "#ff66cc", 16);
      const current = balls.slice();
      for (let i = 0; i < current.length && balls.length < 6; i++) {
        const src = current[i];
        const spd = Math.hypot(src.vx, src.vy) || baseBallSpeed(api.getWave());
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

    if (wideTimer > 0) {
      wideTimer -= dt;
      if (wideTimer <= 0) targetPaddleW = BASE_PADDLE_W;
    }
    if (slowTimer > 0) slowTimer -= dt;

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

    // Flash effects on bricks
    for (let i = 0; i < bricks.length; i++) {
      if (bricks[i].hitFlash > 0) bricks[i].hitFlash -= dt;
    }
    for (let i = flashBricks.length - 1; i >= 0; i--) {
      flashBricks[i].life -= dt;
      if (flashBricks[i].life <= 0) flashBricks.splice(i, 1);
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

            br.hp -= 1;
            br.hitFlash = 0.12;
            combo += 1;

            if (br.hp <= 0) {
              const comboBonus = Math.min(100, (combo - 1) * 10);
              const earned = br.pts + comboBonus;
              api.addScore(earned);
              api.sfx.hit();
              const cx = br.x + br.w / 2;
              const cy = br.y + br.h / 2;
              api.spawnParticles(cx, cy, br.c2, 11);
              flashBricks.push({ x: br.x, y: br.y, w: br.w, h: br.h, color: br.c1, life: 0.16 });
              if (br.kind === "staff") {
                api.addPopup(cx, cy - 6, `+${earned} STAFF PICK!`, "#ffd24c");
              } else if (combo >= 4) {
                api.addPopup(cx, cy - 6, `+${earned} x${combo}!`, "#18e0c8");
              }
              maybeSpawnCapsule(cx, cy, br.kind === "staff");
              bricks.splice(k, 1);
              bricksClearedThisWave += 1;
            } else {
              api.addScore(50);
              api.sfx.step();
              api.spawnParticles(br.x + br.w / 2, br.y + br.h / 2, "#fff2a6", 8);
              api.addPopup(br.x + br.w / 2, br.y - 4, "CRACKED! +50", "#ffd24c");
            }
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
      targetPaddleW = BASE_PADDLE_W;
      combo = 0;
      capsules = [];
      const dead = api.loseLife("TAPE UNSPOOLED!");
      if (!dead) {
        spawnDockedBall(api.getWave());
      }
      return;
    }

    // Check Wave Clear
    if (bricks.length === 0) {
      const nextWave = api.getWave() + 1;
      api.setWave(nextWave);
      api.addScore(300);
      api.sfx.wave();
      api.addPopup(api.W / 2, 185, `WAVE ${nextWave} - BE KIND REWIND! +300`, "#ffd24c");
      api.spawnParticles(api.W / 2, 200, "#ffd24c", 22);
      buildWave(nextWave);
      spawnDockedBall(nextWave);
    }
  }

  function drawBackdrop(ctx, api, t) {
    // 16-bit synthwave video store vault
    const bgGrad = ctx.createLinearGradient(0, 0, 0, api.H);
    bgGrad.addColorStop(0, "#0c1028");
    bgGrad.addColorStop(0.55, "#19153c");
    bgGrad.addColorStop(1, "#241238");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, api.W, api.H);

    // Subtle beveled 16-bit brick/tile mosaic inside playfield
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

    // Top 16-bit Marquee Header Bar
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
    ctx.fillText("REWIND BREAKER", 36, 26);

    ctx.textAlign = "center";
    ctx.fillStyle = "#18e0c8";
    ctx.font = "bold 12px Consolas, monospace";
    const statusParts = [];
    if (wideTimer > 0) statusParts.push(`WIDE ${Math.ceil(wideTimer)}s`);
    if (slowTimer > 0) statusParts.push(`SLOW ${Math.ceil(slowTimer)}s`);
    if (balls.length > 1) statusParts.push(`x${balls.length} BALLS`);
    const statusText = statusParts.length ? statusParts.join(" | ") : `BRICKS LEFT: ${bricks.length}`;
    ctx.fillText(statusText, api.W / 2, 26);

    ctx.textAlign = "right";
    ctx.fillStyle = combo >= 3 ? "#ff9f1c" : "#b9c8ef";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(combo >= 2 ? `COMBO x${combo}` : `WAVE ${api.getWave()}`, api.W - 36, 26);

    // Metallic 16-bit Side Walls with rivets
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
      ctx.fillStyle = (Math.floor(t * 4) % 2 === 0) ? "#18e0c8" : "#35f5de";
      ctx.fillRect(idx === 0 ? LEFT_WALL - 3 : RIGHT_WALL, TOP_WALL, 3, api.H - TOP_WALL);
    });
  }

  function drawBricks(ctx, t) {
    for (let i = 0; i < bricks.length; i++) {
      const br = bricks[i];
      // Drop shadow
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.fillRect(br.x + 3, br.y + 4, br.w, br.h);

      const isCracked = br.maxHp > 1 && br.hp === 1;
      const grad = ctx.createLinearGradient(br.x, br.y, br.x, br.y + br.h);
      if (br.hitFlash > 0) {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(1, "#ffe89e");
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

      // 16-bit specular top bevel
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(br.x + 2, br.y + 2, br.w - 4, 3);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(br.x + 2, br.y + br.h - 3, br.w - 4, 2);

      // Gold shimmer on pristine Staff Pick
      if (br.kind === "staff" && !isCracked) {
        const shimmerX = br.x + (((t * 70 + br.x) % (br.w + 20)) - 10);
        if (shimmerX > br.x && shimmerX < br.x + br.w - 8) {
          ctx.fillStyle = "rgba(255,255,255,0.48)";
          ctx.fillRect(shimmerX, br.y + 3, 6, br.h - 6);
        }
      }

      // Cracks on 1-HP Staff Pick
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

      ctx.strokeStyle = "#101324";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(br.x, br.y, br.w, br.h);

      ctx.fillStyle = isCracked ? "#fff2c2" : br.text;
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
      }

      ctx.save();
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

  function drawPaddle(ctx, api, t) {
    const x = paddleX - paddleW / 2;
    const y = PADDLE_Y - PADDLE_H / 2;

    // Thruster glow under paddle
    const glowGrad = ctx.createRadialGradient(paddleX, PADDLE_Y + 12, 6, paddleX, PADDLE_Y + 12, paddleW * 0.52);
    glowGrad.addColorStop(0, wideTimer > 0 ? "rgba(24,224,200,0.45)" : "rgba(255,210,76,0.32)");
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
      // Fallback tape reels
      ctx.fillStyle = "#e8ecf7";
      ctx.fillRect(paddleX - 24, y + 5, 48, 10);
      ctx.fillStyle = "#18e0c8";
      ctx.fillRect(paddleX - 18, y + 7, 36, 4);
    }

    // Gloss highlight across VHS top edge
    ctx.fillStyle = "rgba(255,255,255,0.36)";
    ctx.fillRect(x + 14, y + 2, paddleW - 28, 3);

    // Brass Bumpers (Left & Right)
    const bumperW = 14;
    [x, x + paddleW - bumperW].forEach((bx, side) => {
      const bg = ctx.createLinearGradient(bx, y, bx, y + PADDLE_H);
      bg.addColorStop(0, "#fff2b2");
      bg.addColorStop(0.4, "#e0a526");
      bg.addColorStop(1, "#7d5106");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(bx, y - 1, bumperW, PADDLE_H + 2, side === 0 ? [8, 2, 2, 8] : [2, 8, 8, 2]);
      ctx.fill();
      ctx.strokeStyle = "#2b1900";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Brass bolt highlight
      ctx.fillStyle = "#fff9d6";
      ctx.fillRect(bx + 4, y + 4, 4, 4);
    });

    // Subtle cassette label border
    ctx.strokeStyle = wideTimer > 0 ? "#18e0c8" : "#ffd24c";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 13, y + 1, paddleW - 26, PADDLE_H - 2);

    // Small Timber portrait badge on left wall cheering
    if (api.imgs.timber && api.imgs.timber.complete && api.imgs.timber.naturalWidth) {
      // Subtle mini animated neon tape indicator
      const blink = Math.floor(t * 6) % 2 === 0;
      ctx.fillStyle = blink ? "#ff4d6d" : "#7d1c2e";
      ctx.fillRect(paddleX - 3, y + PADDLE_H - 5, 6, 3);
    }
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

      // Spinning 16-bit VHS Tape Spool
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
      for (let t = 0; t < 3; t++) {
        const a = (t * Math.PI * 2) / 3;
        ctx.fillRect(Math.cos(a) * 3 - 1.2, Math.sin(a) * 3 - 1.2, 2.4, 2.4);
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-1.3, -1.3, 2.6, 2.6);
      ctx.restore();
    });
  }

  function draw(ctx, api, running) {
    const t = api.getTime();
    drawBackdrop(ctx, api, t);
    drawBricks(ctx, t);
    drawCapsules(ctx);
    drawPaddle(ctx, api, t);
    drawBalls(ctx);

    // Docked launch prompt
    if (running && balls.some((b) => b.stuck)) {
      const alpha = 0.65 + Math.sin(launchPulse) * 0.35;
      ctx.fillStyle = `rgba(255, 210, 76, ${alpha})`;
      ctx.font = "bold 14px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("PRESS ACTION / SPACE OR TAP TO LAUNCH SPOOL!", api.W / 2, PADDLE_Y - 38);
    }

    if (running && waveBannerTimer > 0) {
      ctx.fillStyle = "rgba(12, 16, 40, 0.72)";
      ctx.fillRect(api.W / 2 - 170, 240, 340, 38);
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 2;
      ctx.strokeRect(api.W / 2 - 170, 240, 340, 38);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${api.getWave()} - SMASH THE LATE FEES!`, api.W / 2, 265);
    }
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter") {
      launchStuckBalls(api);
    }
  }

  function onPointerDown(x, y, api) {
    pointerDragging = true;
    pointerTargetX = x;
    if (balls.some((b) => b.stuck)) {
      launchStuckBalls(api);
    }
  }

  return {
    hint: "Desktop: Left/Right + Space | Mobile/Tablet: Slide or tap canvas to move VHS paddle, Action launches ball!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
