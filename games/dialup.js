// CABINET #03: DIAL-UP INVADERS (16-Bit Space Invaders / Galaga Tribute)
// Pilot Timber's 56k Modem Ship across a 1994 CRT cyberspace grid to blast marching Free-Trial Internet CDs,
// red Busy Signal drones, and bonus 56k UFOs while defending 3 destructible Floppy-Disk shields!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.dialup = (function () {
  const SHIP_Y = 414;
  const SHIP_SPEED = 290;
  const SHIELD_Y = 348;
  const SHIELD_XS = [170, 380, 590];
  const CELL_W = 7;
  const CELL_H = 5;
  const SHIELD_COLS = 10;
  const SHIELD_ROWS = 6;

  // Classic 3.5" Floppy Disk pixel mask (1 = plastic, 2 = metal shutter, 3 = white label)
  const FLOPPY_MASK = [
    [1, 1, 2, 2, 2, 2, 2, 1, 1, 0],
    [1, 1, 2, 0, 2, 2, 2, 1, 1, 1],
    [1, 1, 2, 2, 2, 2, 2, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 3, 3, 3, 3, 3, 3, 3, 3, 1],
    [1, 3, 3, 3, 3, 3, 3, 3, 3, 1],
  ];

  // State
  let shipX = 380;
  let shipInvuln = 0;
  let fireCooldown = 0;
  let playerShots = [];
  let enemyShots = [];
  let enemies = [];
  let shields = [];
  let ufo = null;
  let ufoTimer = 14;
  let marchDir = 1;
  let marchStepTimer = 0;
  let enemyShootTimer = 1.1;
  let diveTimer = 6.5;
  let stars = [];
  let gridScroll = 0;

  // Pointer drag state for silky mobile/tablet auto-fire play
  let dragActive = false;
  let pointerTargetX = null;
  let pointerListenersBound = false;

  function bindCanvasDrag() {
    if (pointerListenersBound) return;
    const canvas = document.getElementById("tapper-canvas");
    if (!canvas) return;
    pointerListenersBound = true;
    canvas.addEventListener("pointermove", (e) => {
      if (!dragActive) return;
      const rect = canvas.getBoundingClientRect();
      pointerTargetX = ((e.clientX - rect.left) / rect.width) * 760;
    });
    const endDrag = () => {
      dragActive = false;
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  function buildStars() {
    stars = [];
    for (let i = 0; i < 65; i++) {
      stars.push({
        x: Math.random() * 760,
        y: Math.random() * 340,
        size: Math.random() < 0.25 ? 2 : 1,
        speed: 10 + Math.random() * 28,
        hue: Math.random() < 0.35 ? "#18e0c8" : Math.random() < 0.5 ? "#ffd24c" : "#a8c7ff",
      });
    }
  }

  function buildShields() {
    shields = SHIELD_XS.map((cx, idx) => {
      const cells = [];
      for (let r = 0; r < SHIELD_ROWS; r++) {
        const row = [];
        for (let c = 0; c < SHIELD_COLS; c++) {
          row.push(FLOPPY_MASK[r][c]);
        }
        cells.push(row);
      }
      return {
        cx,
        left: cx - (SHIELD_COLS * CELL_W) / 2,
        top: SHIELD_Y,
        tint: idx === 1 ? "#2b6cb0" : idx === 0 ? "#1f7a8c" : "#6b46c1",
        cells,
      };
    });
  }

  function spawnFormation(wave) {
    enemies = [];
    const cols = 9;
    const rows = 4;
    const startX = 112;
    const spacingX = 66;
    const startY = Math.min(118, 76 + (wave - 1) * 6);
    const spacingY = 44;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const type = r === 0 ? "busy" : r === 1 ? "cd_gold" : "cd_silver";
        const pts = r === 0 ? 40 : r === 1 ? 30 : 20;
        enemies.push({
          homeX: startX + c * spacingX,
          homeY: startY + r * spacingY,
          x: startX + c * spacingX,
          y: startY + r * spacingY,
          row: r,
          col: c,
          type,
          pts,
          alive: true,
          diving: false,
          diveT: 0,
          diveStartX: 0,
          diveStartY: 0,
          phase: (r * 0.6 + c * 0.35),
        });
      }
    }
    marchDir = 1;
    marchStepTimer = 0;
    diveTimer = Math.max(3.5, 7.5 - wave * 0.5);
  }

  function init(api) {
    bindCanvasDrag();
    if (stars.length === 0) buildStars();
    shipX = api.W / 2;
    shipInvuln = 0;
    fireCooldown = 0;
    playerShots = [];
    enemyShots = [];
    ufo = null;
    ufoTimer = 11 + Math.random() * 5;
    enemyShootTimer = 1.0;
    dragActive = false;
    pointerTargetX = null;
    buildShields();
    spawnFormation(api.getWave());
  }

  function fireShot(api) {
    if (fireCooldown > 0 || playerShots.length >= 3) return;
    fireCooldown = 0.17;
    playerShots.push({ x: shipX, y: SHIP_Y - 22, vy: -520 });
    api.sfx.shoot();
  }

  function damageShield(sh, hitX, hitY, radius) {
    let hitAny = false;
    for (let r = 0; r < SHIELD_ROWS; r++) {
      for (let c = 0; c < SHIELD_COLS; c++) {
        if (!sh.cells[r][c]) continue;
        const cx = sh.left + c * CELL_W + CELL_W / 2;
        const cy = sh.top + r * CELL_H + CELL_H / 2;
        const dx = cx - hitX;
        const dy = cy - hitY;
        if (dx * dx + dy * dy <= radius * radius) {
          sh.cells[r][c] = 0;
          hitAny = true;
        }
      }
    }
    return hitAny;
  }

  function hitShieldPoint(x, y, radius, api) {
    for (let i = 0; i < shields.length; i++) {
      const sh = shields[i];
      if (
        x >= sh.left - 4 &&
        x <= sh.left + SHIELD_COLS * CELL_W + 4 &&
        y >= sh.top - 4 &&
        y <= sh.top + SHIELD_ROWS * CELL_H + 4
      ) {
        // Check exact cell overlap first
        const c = Math.floor((x - sh.left) / CELL_W);
        const r = Math.floor((y - sh.top) / CELL_H);
        if (r >= 0 && r < SHIELD_ROWS && c >= 0 && c < SHIELD_COLS && sh.cells[r][c]) {
          damageShield(sh, x, y, radius);
          api.spawnParticles(x, y, "#4ef2b8", 5);
          return true;
        }
      }
    }
    return false;
  }

  function update(dt, api) {
    const wave = api.getWave();
    if (shipInvuln > 0) shipInvuln -= dt;
    if (fireCooldown > 0) fireCooldown -= dt;
    gridScroll = (gridScroll + dt * 42) % 32;

    // Starfield drift
    stars.forEach((s) => {
      s.y += s.speed * dt;
      if (s.y > 345) {
        s.y = 0;
        s.x = Math.random() * api.W;
      }
    });

    // Ship Movement (keyboard/D-pad OR smooth pointer/touch steering)
    const inp = api.input;
    if (inp.left || inp.right) {
      pointerTargetX = null;
      if (inp.left) shipX -= SHIP_SPEED * dt;
      if (inp.right) shipX += SHIP_SPEED * dt;
    } else if (pointerTargetX !== null) {
      const diff = pointerTargetX - shipX;
      if (Math.abs(diff) > 3) {
        shipX += Math.sign(diff) * Math.min(Math.abs(diff), SHIP_SPEED * 1.45 * dt);
      } else {
        shipX = pointerTargetX;
        if (!dragActive) pointerTargetX = null;
      }
    }
    shipX = Math.max(38, Math.min(api.W - 38, shipX));

    // Hold-to-fire on keyboard/action/up OR while dragging on mobile
    if (inp.action || inp.up || dragActive) {
      fireShot(api);
    }

    // Bonus 56k UFO
    if (!ufo) {
      ufoTimer -= dt;
      if (ufoTimer <= 0) {
        const fromLeft = Math.random() < 0.5;
        ufo = {
          x: fromLeft ? -40 : api.W + 40,
          y: 44,
          vx: (fromLeft ? 1 : -1) * (135 + wave * 12),
          pts: 250 + Math.floor(Math.random() * 3) * 100,
        };
        api.sfx.slide();
      }
    } else {
      ufo.x += ufo.vx * dt;
      if (ufo.x < -60 || ufo.x > api.W + 60) {
        ufo = null;
        ufoTimer = 14 + Math.random() * 7;
      }
    }

    // Living invaders & dynamic speed
    const aliveList = enemies.filter((e) => e.alive);
    if (aliveList.length === 0) {
      const nextW = wave + 1;
      api.addScore(300);
      api.setWave(nextW);
      api.sfx.wave();
      api.addPopup(api.W / 2, 180, `+300 WAVE ${nextW} - FASTER BAUD!`, "#ffd24c");
      api.spawnParticles(api.W / 2, 180, "#18e0c8", 24);
      playerShots = [];
      enemyShots = [];
      buildShields();
      spawnFormation(nextW);
      return;
    }

    const ratio = aliveList.length / 36;
    // Authentic Space Invaders acceleration curve: deliberate & readable when full, frantic on the last few invaders!
    const panicCurve = Math.pow(1 - ratio, 1.85);
    const marchSpeed = (18 + (wave - 1) * 6) + panicCurve * (135 + wave * 12);
    const formationShift = marchDir * marchSpeed * dt;

    let hitWall = false;
    let lowestY = 0;
    aliveList.forEach((e) => {
      e.homeX += formationShift;
      if (!e.diving) {
        e.x = e.homeX;
        e.y = e.homeY;
        if (e.x > api.W - 44 || e.x < 44) hitWall = true;
        if (e.y > lowestY) lowestY = e.y;
      }
    });

    if (hitWall) {
      marchDir *= -1;
      const dropY = 13;
      aliveList.forEach((e) => {
        e.homeY += dropY;
        e.homeX += marchDir * 6;
        if (!e.diving) {
          e.x = e.homeX;
          e.y = e.homeY;
        }
      });
      api.sfx.step();
    }

    // Galaga-style swoop diver on Wave 2+
    if (wave >= 2) {
      diveTimer -= dt;
      if (diveTimer <= 0) {
        const busyCandidates = aliveList.filter((e) => !e.diving && e.type === "busy");
        if (busyCandidates.length > 0) {
          const diver = busyCandidates[Math.floor(Math.random() * busyCandidates.length)];
          diver.diving = true;
          diver.diveT = 0;
          diver.diveStartX = diver.x;
          diver.diveStartY = diver.y;
          api.sfx.slide();
        }
        diveTimer = Math.max(3.0, 6.8 - wave * 0.45);
      }
    }

    // Update diving enemies
    aliveList.forEach((e) => {
      if (!e.diving) return;
      e.diveT += dt * 0.48;
      if (e.diveT >= 1) {
        e.diving = false;
        e.x = e.homeX;
        e.y = e.homeY;
      } else {
        const s = e.diveT;
        const swoopDepth = 330 - e.diveStartY;
        e.y = e.diveStartY + Math.sin(s * Math.PI) * swoopDepth;
        e.x = e.diveStartX + (shipX - e.diveStartX) * Math.sin(s * Math.PI) * 0.55 + Math.sin(s * Math.PI * 3) * 32;
        e.x = Math.max(28, Math.min(api.W - 28, e.x));
      }
    });

    // Enemy Static Bolt firing
    enemyShootTimer -= dt;
    if (enemyShootTimer <= 0) {
      // Pick bottom-most alive enemy in a random active column
      const byCol = new Map();
      aliveList.forEach((e) => {
        if (e.diving) return;
        const prev = byCol.get(e.col);
        if (!prev || e.row > prev.row) byCol.set(e.col, e);
      });
      const shooters = Array.from(byCol.values());
      if (shooters.length > 0) {
        const s = shooters[Math.floor(Math.random() * shooters.length)];
        enemyShots.push({
          x: s.x,
          y: s.y + 14,
          vy: 195 + wave * 18,
          wobble: Math.random() * Math.PI * 2,
        });
      }
      enemyShootTimer = Math.max(0.36, 1.12 - wave * 0.1) * (0.75 + Math.random() * 0.5);
    }

    // Update Player Laser Pulses
    for (let i = playerShots.length - 1; i >= 0; i--) {
      const b = playerShots[i];
      b.y += b.vy * dt;
      if (b.y < 14) {
        playerShots.splice(i, 1);
        continue;
      }

      // Check Shield hit
      if (hitShieldPoint(b.x, b.y, 8, api)) {
        playerShots.splice(i, 1);
        continue;
      }

      // Check UFO hit
      if (ufo && Math.abs(b.x - ufo.x) < 30 && Math.abs(b.y - ufo.y) < 16) {
        api.addScore(ufo.pts);
        api.sfx.bonus();
        api.addPopup(ufo.x, ufo.y + 8, `+${ufo.pts} 56K TURBO UFO!`, "#ffd24c");
        api.spawnParticles(ufo.x, ufo.y, "#ffd24c", 18);
        api.spawnParticles(ufo.x, ufo.y, "#ff4d6d", 10);
        ufo = null;
        ufoTimer = 15 + Math.random() * 6;
        playerShots.splice(i, 1);
        continue;
      }

      // Check Invader hit
      let hitEnemy = false;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (!e.alive) continue;
        if (Math.abs(b.x - e.x) < 20 && Math.abs(b.y - e.y) < 16) {
          e.alive = false;
          hitEnemy = true;
          const pts = e.diving ? e.pts * 2 : e.pts;
          api.addScore(pts);
          api.sfx.hit();
          const col = e.type === "busy" ? "#ff4d6d" : e.type === "cd_gold" ? "#ffd24c" : "#18e0c8";
          api.spawnParticles(e.x, e.y, col, 12);
          if (e.diving) api.addPopup(e.x, e.y - 10, `+${pts} SWOOP!`, "#ffd24c");
          break;
        }
      }
      if (hitEnemy) {
        playerShots.splice(i, 1);
      }
    }

    // Update Enemy Static Bolts
    for (let i = enemyShots.length - 1; i >= 0; i--) {
      const s = enemyShots[i];
      s.y += s.vy * dt;
      if (s.y > api.H - 12) {
        enemyShots.splice(i, 1);
        continue;
      }
      if (hitShieldPoint(s.x, s.y, 11, api)) {
        enemyShots.splice(i, 1);
        continue;
      }
      if (shipInvuln <= 0 && Math.abs(s.x - shipX) < 24 && Math.abs(s.y - SHIP_Y) < 18) {
        enemyShots.splice(i, 1);
        shipInvuln = 1.6;
        api.spawnParticles(shipX, SHIP_Y, "#ff4d6d", 18);
        api.loseLife("56K LINK DISCONNECTED!");
        return;
      }
    }

    // Invader body collision or breach of defense line
    for (let i = 0; i < aliveList.length; i++) {
      const e = aliveList[i];
      // Erodes shields if marching through them
      if (e.y > SHIELD_Y - 14 && e.y < SHIELD_Y + SHIELD_ROWS * CELL_H + 14) {
        shields.forEach((sh) => {
          if (Math.abs(e.x - sh.cx) < 42) damageShield(sh, e.x, e.y, 18);
        });
      }
      if (shipInvuln <= 0 && Math.abs(e.x - shipX) < 28 && Math.abs(e.y - SHIP_Y) < 22) {
        if (e.diving) e.alive = false;
        shipInvuln = 1.6;
        api.spawnParticles(shipX, SHIP_Y, "#ff4d6d", 20);
        api.loseLife("CRASHED INTO TRIAL CD!");
        return;
      }
    }

    if (lowestY >= SHIP_Y - 28) {
      // Push formation back up after losing a life so game stays playable
      enemyShots = [];
      aliveList.forEach((e) => {
        e.homeY -= 90;
        e.y = e.homeY;
        e.diving = false;
      });
      shipInvuln = 1.5;
      api.loseLife("FREE TRIAL CD OVERLOAD!");
    }
  }

  function drawCyberspaceBackdrop(ctx, api, t) {
    const bg = ctx.createLinearGradient(0, 0, 0, api.H);
    bg.addColorStop(0, "#050716");
    bg.addColorStop(0.65, "#0d1230");
    bg.addColorStop(1, "#1c0e38");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, api.W, api.H);

    // Stars
    stars.forEach((s) => {
      ctx.fillStyle = s.hue;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    });

    // Perspective 1994 CRT Synth Grid at bottom
    const horizonY = 334;
    ctx.strokeStyle = "rgba(24, 224, 200, 0.2)";
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(api.W / 2 + i * 28, horizonY);
      ctx.lineTo(api.W / 2 + i * 115, api.H);
      ctx.stroke();
    }
    for (let y = 0; y < 130; y += 22) {
      const py = horizonY + ((y + gridScroll) % 126);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(api.W, py);
      ctx.stroke();
    }

    // Horizon glow line
    ctx.strokeStyle = "rgba(255, 77, 109, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(api.W, horizonY);
    ctx.stroke();

    // Top CRT Modem Status Strip
    ctx.fillStyle = "rgba(8, 12, 28, 0.78)";
    ctx.fillRect(10, 8, api.W - 20, 22);
    ctx.strokeStyle = "#2b4278";
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 8, api.W - 20, 22);
    ctx.fillStyle = "#18e0c8";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("ATDT 555-1994  |  CONNECT 56000 V.90", 20, 22);
    ctx.textAlign = "right";
    ctx.fillStyle = Math.floor(t * 4) % 2 === 0 ? "#4ef2b8" : "#ffd24c";
    ctx.fillText(`CARRIER LOCK: WAVE ${api.getWave()}`, api.W - 20, 22);
  }

  function drawEnemy(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const wob = Math.sin(t * 6 + e.phase) * 2;

    if (e.type === "busy") {
      // Red Busy Signal Drone
      const pulse = 1 + Math.sin(t * 10 + e.phase) * 0.08;
      ctx.scale(pulse, pulse);
      // Outer signal waves
      ctx.strokeStyle = "rgba(255, 77, 109, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 17, Math.PI - 0.7, Math.PI + 0.7);
      ctx.stroke();
      // Main crimson handset/orb body
      ctx.fillStyle = "#d9264a";
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ff9eb2";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Angry pixel eyes
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(-6, -4, 4, 4);
      ctx.fillRect(2, -4, 4, 4);
      ctx.fillStyle = "#140812";
      ctx.fillRect(-5, 3, 10, 3);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 7px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("BUSY", 0, -15);
    } else {
      // Shimmering 1994 Free-Trial Internet CD
      const isGold = e.type === "cd_gold";
      const r = 14;
      const shimmerAngle = t * 3.5 + e.phase;
      ctx.translate(0, wob);

      // Metallic disc body
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      if (isGold) {
        grad.addColorStop(0, "#fff5b8");
        grad.addColorStop(0.35, "#ffd24c");
        grad.addColorStop(0.65, "#ff77c8");
        grad.addColorStop(1, "#4ef2b8");
      } else {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.35, "#9ec5ff");
        grad.addColorStop(0.65, "#18e0c8");
        grad.addColorStop(1, "#b488ff");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating holographic rainbow wedge
      ctx.save();
      ctx.rotate(shimmerAngle);
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r - 1, -0.35, 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Outer rim & inner spindle hole
      ctx.strokeStyle = isGold ? "#fff0a8" : "#dceaff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#0a0e24";
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8aa4d6";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFloppyShield(ctx, sh) {
    for (let r = 0; r < SHIELD_ROWS; r++) {
      for (let c = 0; c < SHIELD_COLS; c++) {
        const v = sh.cells[r][c];
        if (!v) continue;
        const x = sh.left + c * CELL_W;
        const y = sh.top + r * CELL_H;
        if (v === 1) ctx.fillStyle = sh.tint;
        else if (v === 2) ctx.fillStyle = "#cbd5e1";
        else ctx.fillStyle = "#f4efe6";
        ctx.fillRect(x, y, CELL_W - 0.5, CELL_H - 0.5);
        if (v === 3 && r === 4) {
          ctx.fillStyle = "#ff4d6d";
          ctx.fillRect(x, y, CELL_W - 0.5, 1.5);
        }
      }
    }
  }

  function drawModemShip(ctx, api, t) {
    if (shipInvuln > 0 && Math.floor(t * 18) % 2 === 0) return;
    ctx.save();
    ctx.translate(shipX, SHIP_Y);

    // Thruster exhaust flame
    const flameH = 9 + Math.sin(t * 36) * 4;
    ctx.fillStyle = "#18e0c8";
    ctx.beginPath();
    ctx.moveTo(-12, 16);
    ctx.lineTo(-6, 16 + flameH);
    ctx.lineTo(0, 16);
    ctx.lineTo(6, 16 + flameH);
    ctx.lineTo(12, 16);
    ctx.closePath();
    ctx.fill();

    // Wings & Beige/Silver 1994 Modem Chassis
    ctx.fillStyle = "#8a99b8";
    ctx.beginPath();
    ctx.moveTo(-28, 12);
    ctx.lineTo(-18, -4);
    ctx.lineTo(18, -4);
    ctx.lineTo(28, 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#d9d2c0";
    ctx.fillRect(-20, -4, 40, 18);
    ctx.strokeStyle = "#2b3654";
    ctx.lineWidth = 2;
    ctx.strokeRect(-20, -4, 40, 18);

    // Center Plasma Cannon Barrel
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(-3, -24, 6, 14);
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(-2, -26, 4, 4);

    // Glass Canopy with Timber Pilot Icon!
    ctx.fillStyle = "#102845";
    ctx.beginPath();
    ctx.arc(0, -4, 13, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#4ef2b8";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw clipped miniature Timber inside cockpit
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -3, 12, Math.PI, 0);
    ctx.clip();
    api.drawSprite(api.imgs.timber, 0, 8, 28);
    ctx.restore();

    // Blinking 56k Modem Status LEDs (TX / RX / CD / PWR)
    const ledColors = ["#4ef2b8", "#ffd24c", "#ff4d6d", "#18e0c8"];
    for (let i = 0; i < 4; i++) {
      const lit = Math.floor(t * 10 + i * 2) % 3 !== 0;
      ctx.fillStyle = lit ? ledColors[i] : "#2b3248";
      ctx.fillRect(-14 + i * 8, 6, 5, 4);
    }

    ctx.restore();
  }

  function drawUfo(ctx, t) {
    if (!ufo) return;
    ctx.save();
    ctx.translate(ufo.x, ufo.y);
    ctx.fillStyle = "#ff4d6d";
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd24c";
    ctx.beginPath();
    ctx.ellipse(0, -3, 14, 7, 0, Math.PI, 0);
    ctx.fill();
    // Blinking saucer lights
    for (let i = -16; i <= 16; i += 8) {
      ctx.fillStyle = Math.floor(t * 14 + i) % 2 === 0 ? "#18e0c8" : "#fff";
      ctx.fillRect(i - 2, 1, 4, 3);
    }
    ctx.fillStyle = "#fff";
    ctx.font = "bold 8px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("56K", 0, -12);
    ctx.restore();
  }

  function draw(ctx, api) {
    const t = api.getTime();
    drawCyberspaceBackdrop(ctx, api, t);

    // Floppy Disk Shields
    shields.forEach((sh) => drawFloppyShield(ctx, sh));

    // Bonus UFO
    drawUfo(ctx, t);

    // Invaders
    enemies.forEach((e) => {
      if (e.alive) drawEnemy(ctx, e, t);
    });

    // Player Laser Pulses
    playerShots.forEach((b) => {
      ctx.fillStyle = "rgba(24, 224, 200, 0.35)";
      ctx.fillRect(b.x - 4, b.y - 6, 8, 18);
      ctx.fillStyle = "#fff";
      ctx.fillRect(b.x - 1.5, b.y - 8, 3, 14);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(b.x - 2, b.y - 10, 4, 4);
    });

    // Enemy Static Bolts (crackling zigzag)
    enemyShots.forEach((s) => {
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const zig = Math.sin(t * 32 + s.wobble) > 0 ? 4 : -4;
      ctx.moveTo(s.x, s.y - 8);
      ctx.lineTo(s.x + zig, s.y - 2);
      ctx.lineTo(s.x - zig, s.y + 4);
      ctx.lineTo(s.x, s.y + 10);
      ctx.stroke();
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // 56k Modem Ship
    drawModemShip(ctx, api, t);
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter" || key === "ArrowUp" || key === "w" || key === "W") {
      fireShot(api);
    }
  }

  function onPointerDown(x, y, api) {
    dragActive = true;
    pointerTargetX = x;
    fireShot(api);
  }

  return {
    hint: "Desktop: Left/Right + Space Fire | Mobile/Tablet: Drag on Screen to Steer & Auto-Fire, or use D-Pad + ACTION!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
