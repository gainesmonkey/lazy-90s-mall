// CABINET #10: Y2K BUG DEFENSE (16-Bit Missile Command Tribute)
// 1994 Mall Back Office skyline with 6 glowing beige CRT desktops and a central Patch Server Turret!
// Desktop: Click sky or aim crosshair with Arrows/WASD + Space | Mobile/Tablet: Tap anywhere in the sky!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.y2k = (function () {
  const TURRET_X = 380;
  const TURRET_Y = 388;
  const DESK_Y = 416;
  const CRT_XS = [72, 160, 248, 512, 600, 688];

  let crts = [];
  let bugs = [];
  let interceptors = [];
  let blasts = [];
  let ufo = null;
  let stars = [];
  let crosshair = { x: 380, y: 190 };
  let turretAngle = -Math.PI / 2;
  let ammo = 24;
  let maxAmmo = 24;
  let ammoRegenTimer = 0;
  let fireCooldown = 0;
  let bugsRemainingToSpawn = 0;
  let spawnTimer = 0.6;
  let waveBannerTimer = 0;
  let waveClearTimer = 0;
  let turretRecoil = 0;

  function buildStars() {
    stars = [];
    for (let i = 0; i < 64; i++) {
      stars.push({
        x: (i * 129.7) % 760,
        y: 54 + ((i * 77.3) % 270),
        size: i % 4 === 0 ? 3 : 2,
        phase: i * 0.9,
      });
    }
  }

  function startWave(wave) {
    bugs = [];
    interceptors = [];
    blasts = [];
    ufo = null;
    maxAmmo = 22 + Math.min(14, (wave - 1) * 3);
    ammo = maxAmmo;
    ammoRegenTimer = 0;
    bugsRemainingToSpawn = 10 + wave * 4;
    spawnTimer = 0.7;
    waveBannerTimer = 1.4;
    waveClearTimer = 0;
  }

  function init(api) {
    buildStars();
    crts = CRT_XS.map((x, idx) => ({
      id: idx + 1,
      x,
      y: DESK_Y,
      alive: true,
      hitFlash: 0,
      smokePhase: idx * 1.1,
    }));
    crosshair = { x: 380, y: 195 };
    turretAngle = -Math.PI / 2;
    fireCooldown = 0;
    turretRecoil = 0;
    startWave(api ? api.getWave() : 1);
  }

  function aliveCrtList() {
    return crts.filter((c) => c.alive);
  }

  function firePatch(tx, ty, api) {
    if (fireCooldown > 0 || waveClearTimer > 0) return;
    if (ammo <= 0) {
      api.sfx.step();
      api.addPopup(TURRET_X, TURRET_Y - 26, "RECHARGING PATCH...", "#ff9f1c");
      return;
    }

    const clampedX = Math.max(18, Math.min(api.W - 18, tx));
    const clampedY = Math.max(58, Math.min(372, ty));
    crosshair.x = clampedX;
    crosshair.y = clampedY;

    const dx = clampedX - TURRET_X;
    const dy = clampedY - TURRET_Y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    turretAngle = Math.atan2(dy, dx);
    turretRecoil = 0.14;
    fireCooldown = 0.12;
    ammo -= 1;

    const spd = 610;
    interceptors.push({
      sx: TURRET_X,
      sy: TURRET_Y - 8,
      x: TURRET_X,
      y: TURRET_Y - 8,
      tx: clampedX,
      ty: clampedY,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      distLeft: dist,
    });

    api.sfx.shoot();
    api.spawnParticles(TURRET_X, TURRET_Y - 12, "#18e0c8", 5);
  }

  function spawnBug(wave, fromParent) {
    const alive = aliveCrtList();
    if (alive.length === 0) return;

    const targetCrt = alive[Math.floor(Math.random() * alive.length)];
    const sx = fromParent ? fromParent.x : 28 + Math.random() * 704;
    const sy = fromParent ? fromParent.y : 52;
    const tx = targetCrt.x + (Math.random() - 0.5) * 16;
    const ty = targetCrt.y - 16;
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.max(1, Math.hypot(dx, dy));

    const isGlitch = !fromParent && wave >= 2 && Math.random() < Math.min(0.32, 0.12 + wave * 0.04);
    const baseSpd = 56 + wave * 9 + Math.random() * 24;
    const spd = fromParent ? baseSpd * 1.08 : (isGlitch ? baseSpd * 0.92 : baseSpd);

    bugs.push({
      sx,
      sy,
      x: sx,
      y: sy,
      tx,
      ty,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      splitter: isGlitch,
      splitY: 145 + Math.random() * 85,
      color: isGlitch ? "#ff4da6" : (Math.random() < 0.5 ? "#ff4d6d" : "#4ef2b8"),
      code: Math.random() < 0.5 ? "00" : "99",
      targetCrtId: targetCrt.id,
      wobble: Math.random() * Math.PI * 2,
    });
  }

  function spawnBlast(x, y, maxR, isSecondary) {
    blasts.push({
      x,
      y,
      r: 6,
      maxR: maxR || 54,
      phase: "grow", // "grow" | "hold" | "shrink"
      holdTimer: isSecondary ? 0.14 : 0.24,
      kills: 0,
      isSecondary: !!isSecondary,
    });
  }

  function handleCrtHit(crt, api) {
    if (!crt || !crt.alive) return;
    crt.alive = false;
    crt.hitFlash = 0.5;
    api.triggerFlash(0.28);
    api.spawnParticles(crt.x, crt.y - 18, "#ff4d6d", 24);
    api.spawnParticles(crt.x, crt.y - 22, "#ffd24c", 14);
    spawnBlast(crt.x, crt.y - 18, 36, true);

    const remaining = aliveCrtList().length;
    if (remaining === 4 || remaining === 2 || remaining === 0) {
      const msg = remaining === 0
        ? "ALL 6 CRTs HIT BY Y2K!"
        : `CRT #${crt.id} CRASHED! (${remaining} LEFT)`;
      api.loseLife(msg);
    } else {
      api.sfx.miss();
      api.addPopup(crt.x, crt.y - 44, `CRT #${crt.id} Y2K CRASH!`, "#ff4d6d");
    }
  }

  function update(dt, api) {
    const wave = api.getWave();

    if (fireCooldown > 0) fireCooldown -= dt;
    if (turretRecoil > 0) turretRecoil = Math.max(0, turretRecoil - dt);
    if (waveBannerTimer > 0) waveBannerTimer -= dt;

    // Slow backup patch recharge so players never get permanently soft-locked at 0 ammo
    if (ammo < maxAmmo) {
      ammoRegenTimer += dt;
      const regenRate = ammo === 0 ? 1.1 : 2.6;
      if (ammoRegenTimer >= regenRate) {
        ammoRegenTimer = 0;
        ammo = Math.min(maxAmmo, ammo + 1);
      }
    }

    // Keyboard / D-Pad Crosshair Movement
    const aimSpd = 380;
    if (api.input.left) crosshair.x -= aimSpd * dt;
    if (api.input.right) crosshair.x += aimSpd * dt;
    if (api.input.up) crosshair.y -= aimSpd * dt;
    if (api.input.down) crosshair.y += aimSpd * dt;
    crosshair.x = Math.max(18, Math.min(api.W - 18, crosshair.x));
    crosshair.y = Math.max(58, Math.min(372, crosshair.y));
    turretAngle = Math.atan2(crosshair.y - TURRET_Y, crosshair.x - TURRET_X);

    if (api.input.action && fireCooldown <= 0) {
      firePatch(crosshair.x, crosshair.y, api);
    }

    // Wave clear pause
    if (waveClearTimer > 0) {
      waveClearTimer -= dt;
      if (waveClearTimer <= 0) {
        const nextWave = wave + 1;
        api.setWave(nextWave);
        // Every 3 waves, repair 1 downed CRT if any are broken
        if (nextWave % 3 === 1) {
          const deadCrt = crts.find((c) => !c.alive);
          if (deadCrt) {
            deadCrt.alive = true;
            api.addPopup(deadCrt.x, deadCrt.y - 44, `CRT #${deadCrt.id} REBUILT!`, "#4ef2b8");
            api.setLives(Math.min(3, Math.ceil(aliveCrtList().length / 2)));
          }
        }
        startWave(nextWave);
      }
      return;
    }

    // Spawn incoming Y2K bugs
    if (bugsRemainingToSpawn > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const burst = wave >= 3 && bugsRemainingToSpawn >= 2 && Math.random() < 0.35 ? 2 : 1;
        for (let b = 0; b < burst; b++) {
          spawnBug(wave, null);
          bugsRemainingToSpawn -= 1;
        }
        spawnTimer = Math.max(0.45, 1.55 - wave * 0.12) * (0.75 + Math.random() * 0.5);
      }
    }

    // Occasional Bonus Glitch Floppy Satellite (Wave 2+)
    if (!ufo && wave >= 2 && bugsRemainingToSpawn > 2 && Math.random() < 0.08 * dt) {
      const fromLeft = Math.random() < 0.5;
      ufo = {
        x: fromLeft ? -26 : api.W + 26,
        y: 88 + Math.random() * 68,
        vx: (fromLeft ? 1 : -1) * (92 + wave * 8),
        phase: 0,
      };
    }
    if (ufo) {
      ufo.x += ufo.vx * dt;
      ufo.phase += dt * 7;
      if (ufo.x < -50 || ufo.x > api.W + 50) ufo = null;
    }

    // Update Interceptors
    for (let i = interceptors.length - 1; i >= 0; i--) {
      const m = interceptors[i];
      const step = Math.hypot(m.vx * dt, m.vy * dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.distLeft -= step;
      if (m.distLeft <= 0) {
        spawnBlast(m.tx, m.ty, 54, false);
        api.sfx.hit();
        api.spawnParticles(m.tx, m.ty, "#18e0c8", 10);
        interceptors.splice(i, 1);
      }
    }

    // Update Blasts & Intercept Bugs
    for (let i = blasts.length - 1; i >= 0; i--) {
      const bl = blasts[i];
      if (bl.phase === "grow") {
        bl.r += (bl.isSecondary ? 160 : 195) * dt;
        if (bl.r >= bl.maxR) {
          bl.r = bl.maxR;
          bl.phase = "hold";
        }
      } else if (bl.phase === "hold") {
        bl.holdTimer -= dt;
        if (bl.holdTimer <= 0) bl.phase = "shrink";
      } else {
        bl.r -= 130 * dt;
        if (bl.r <= 2) {
          blasts.splice(i, 1);
          continue;
        }
      }

      // Check collision against incoming bugs
      for (let j = bugs.length - 1; j >= 0; j--) {
        const bug = bugs[j];
        if (Math.hypot(bug.x - bl.x, bug.y - bl.y) <= bl.r + 7) {
          bugs.splice(j, 1);
          bl.kills += 1;
          const pts = bl.kills >= 3 ? 150 : bl.kills === 2 ? 100 : 50;
          api.addScore(pts);
          api.spawnParticles(bug.x, bug.y, "#4ef2b8", 10);
          spawnBlast(bug.x, bug.y, 34, true);

          if (bl.kills >= 3) {
            api.sfx.bonus();
            api.addPopup(bug.x, bug.y - 16, `MEGA PATCH! +${pts}`, "#ffd24c");
          } else if (bl.kills === 2) {
            api.sfx.bonus();
            api.addPopup(bug.x, bug.y - 16, `DOUBLE PATCH! +${pts}`, "#4ef2b8");
          } else {
            api.sfx.hit();
            api.addPopup(bug.x, bug.y - 14, `+${pts} PATCHED`, "#18e0c8");
          }
        }
      }

      // Check collision against Glitch Floppy UFO
      if (ufo && Math.hypot(ufo.x - bl.x, ufo.y - bl.y) <= bl.r + 16) {
        api.addScore(250);
        ammo = Math.min(maxAmmo, ammo + 4);
        api.sfx.bonus();
        api.addPopup(ufo.x, ufo.y - 18, "+250 +4 PATCHES!", "#ffd24c");
        api.spawnParticles(ufo.x, ufo.y, "#ffd24c", 18);
        spawnBlast(ufo.x, ufo.y, 44, true);
        ufo = null;
      }
    }

    // Update Incoming Y2K Bugs
    for (let i = bugs.length - 1; i >= 0; i--) {
      const bug = bugs[i];
      bug.x += bug.vx * dt;
      bug.y += bug.vy * dt;
      bug.wobble += dt * 14;

      // Splitter bug divides mid-sky
      if (bug.splitter && bug.y >= bug.splitY) {
        bug.splitter = false;
        spawnBug(wave, bug);
        api.spawnParticles(bug.x, bug.y, "#ff4da6", 8);
      }

      // Reached CRT desk level
      if (bug.y >= DESK_Y - 14) {
        bugs.splice(i, 1);
        // Find closest alive CRT within impact radius
        let hitCrt = null;
        let bestD = 36;
        crts.forEach((c) => {
          if (c.alive) {
            const d = Math.abs(c.x - bug.x);
            if (d < bestD) { bestD = d; hitCrt = c; }
          }
        });
        if (hitCrt) {
          handleCrtHit(hitCrt, api);
          if (aliveCrtList().length === 0) return;
        } else {
          // Missed CRTs, sparked harmlessly on desk
          api.spawnParticles(bug.x, DESK_Y - 10, "#ff9f1c", 8);
          api.sfx.step();
        }
      }
    }

    // CRT hit flash decay
    crts.forEach((c) => { if (c.hitFlash > 0) c.hitFlash -= dt; });

    // Wave complete check
    if (bugsRemainingToSpawn <= 0 && bugs.length === 0 && blasts.length === 0 && interceptors.length === 0) {
      const aliveCount = aliveCrtList().length;
      if (aliveCount > 0) {
        const crtBonus = aliveCount * 100;
        const ammoBonus = ammo * 10;
        const total = crtBonus + ammoBonus;
        api.addScore(total);
        api.sfx.wave();
        api.addPopup(api.W / 2, 195, `WAVE ${wave} DEFENDED! +${total}`, "#ffd24c");
        api.addPopup(api.W / 2, 224, `${aliveCount} CRTs SAVED (+${crtBonus}) | +${ammoBonus} AMMO`, "#4ef2b8");
        waveClearTimer = 1.9;
      }
    }
  }

  function drawCrtComputer(ctx, crt, t) {
    const x = crt.x;
    const y = crt.y;

    if (crt.alive) {
      // Beige 1994 CRT Desktop Housing
      ctx.fillStyle = "#c8bfa8";
      ctx.fillRect(x - 24, y - 34, 48, 32);
      // 16-bit top highlight & right shadow bevel
      ctx.fillStyle = "#e8e1ce";
      ctx.fillRect(x - 24, y - 34, 48, 4);
      ctx.fillStyle = "#918873";
      ctx.fillRect(x + 20, y - 34, 4, 32);
      ctx.strokeStyle = "#3a352c";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 24, y - 34, 48, 32);

      // Glowing Green/Cyan Phosphor CRT Screen
      ctx.fillStyle = "#06291e";
      ctx.fillRect(x - 19, y - 29, 36, 21);
      ctx.fillStyle = "rgba(78, 242, 184, 0.22)";
      ctx.fillRect(x - 18, y - 28, 34, 19);

      // Animated retro code bars on CRT screen
      const scroll = Math.floor(t * 6 + crt.id) % 3;
      ctx.fillStyle = "#4ef2b8";
      ctx.fillRect(x - 16, y - 25 + scroll * 2, 20, 2);
      ctx.fillStyle = "#18e0c8";
      ctx.fillRect(x - 16, y - 20, 26, 2);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(x - 16, y - 15, 14, 2);

      // Monitor stand & beige keyboard
      ctx.fillStyle = "#918873";
      ctx.fillRect(x - 10, y - 2, 20, 4);
      ctx.fillStyle = "#dcd4c0";
      ctx.fillRect(x - 22, y + 3, 44, 7);
      ctx.fillStyle = "#6b6456";
      ctx.fillRect(x - 19, y + 5, 38, 3);

      // Blinking green power LED
      ctx.fillStyle = Math.floor(t * 4 + crt.id) % 2 === 0 ? "#4ef2b8" : "#15803d";
      ctx.fillRect(x + 13, y - 6, 3, 3);
    } else {
      // Crashed / Y2K Fried CRT
      ctx.fillStyle = "#4b4740";
      ctx.fillRect(x - 24, y - 26, 48, 24);
      ctx.fillStyle = "#1e1b4b";
      ctx.fillRect(x - 19, y - 22, 36, 16);
      // Cracked glass lines & glitch blue screen
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 20);
      ctx.lineTo(x + 2, y - 12);
      ctx.lineTo(x - 4, y - 6);
      ctx.stroke();

      ctx.fillStyle = "#ff4d6d";
      ctx.font = "bold 8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("1900", x - 1, y - 11);

      // Rising pixel smoke puff
      const sy = ((t * 24 + crt.smokePhase * 15) % 24);
      ctx.fillStyle = `rgba(148, 163, 184, ${0.45 - sy / 60})`;
      ctx.fillRect(x - 4 + Math.sin(t * 4 + crt.id) * 4, y - 30 - sy, 6, 6);
    }
  }

  function drawTurret(ctx, api, t) {
    // Central Patch Server Rack Base
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(TURRET_X - 36, DESK_Y - 34, 72, 38);
    ctx.fillStyle = "#334155";
    ctx.fillRect(TURRET_X - 34, DESK_Y - 32, 68, 6);
    ctx.strokeStyle = "#18e0c8";
    ctx.lineWidth = 2;
    ctx.strokeRect(TURRET_X - 36, DESK_Y - 34, 72, 38);

    // Blinking Server Status LEDs
    for (let i = 0; i < 6; i++) {
      const lit = Math.floor(t * 8 + i) % 3 !== 0;
      ctx.fillStyle = lit ? (i % 2 === 0 ? "#4ef2b8" : "#ffd24c") : "#0f172a";
      ctx.fillRect(TURRET_X - 28 + i * 10, DESK_Y - 20, 6, 4);
    }

    // Label
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("PATCH SRV", TURRET_X, DESK_Y - 4);

    // Rotating Patch Cannon Barrel
    ctx.save();
    ctx.translate(TURRET_X, TURRET_Y - 6);
    ctx.rotate(turretAngle);
    const kick = turretRecoil > 0 ? -5 : 0;
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(kick, -5, 26, 10);
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(kick + 18, -3, 10, 6);
    ctx.restore();

    // Turret Dome Cap
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y - 6, 12, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#18e0c8";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Timber manning the Patch Server
    api.drawSprite(api.imgs.timber, TURRET_X - 46, DESK_Y + 6, 44, false, 0);
  }

  function draw(ctx, api) {
    const t = api.getTime();

    // 1994 Midnight Back-Office Cyber Sky
    const sky = ctx.createLinearGradient(0, 48, 0, DESK_Y);
    sky.addColorStop(0, "#080b1c");
    sky.addColorStop(0.65, "#151636");
    sky.addColorStop(1, "#2a1842");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 48, api.W, DESK_Y - 48);

    // Subtle 16-bit synthwave horizon grid
    ctx.strokeStyle = "rgba(24, 224, 200, 0.08)";
    ctx.lineWidth = 1;
    for (let y = 310; y < DESK_Y; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(api.W, y);
      ctx.stroke();
    }

    // Twinkling stars
    stars.forEach((s) => {
      const a = 0.35 + Math.sin(t * 2.8 + s.phase) * 0.35;
      ctx.fillStyle = `rgba(220, 240, 255, ${a})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    });

    // Distant 1994 Sunrise Plaza Mall Office Skyline
    ctx.fillStyle = "#11132b";
    const buildings = [
      [12, 315, 76], [96, 286, 62], [174, 322, 82], [272, 294, 70],
      [428, 298, 68], [510, 278, 76], [602, 314, 66], [678, 290, 74],
    ];
    buildings.forEach(([bx, by, bw]) => {
      ctx.fillRect(bx, by, bw, DESK_Y - by);
      // Warm lit office pixel windows
      ctx.fillStyle = "rgba(255, 210, 76, 0.25)";
      for (let wy = by + 10; wy < DESK_Y - 36; wy += 14) {
        for (let wx = bx + 8; wx < bx + bw - 10; wx += 14) {
          if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 6, 6);
        }
      }
      ctx.fillStyle = "#11132b";
    });

    // Top Y2K Countdown & Patch Telemetry Bar (0..50)
    const barGrad = ctx.createLinearGradient(0, 0, 0, 50);
    barGrad.addColorStop(0, "#1c1338");
    barGrad.addColorStop(1, "#0e0c21");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, api.W, 50);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 48, api.W, 2);

    ctx.textAlign = "left";
    ctx.fillStyle = "#ff4d6d";
    ctx.font = "bold 14px Consolas, monospace";
    const clockBlink = Math.floor(t * 2) % 2 === 0 ? ":" : " ";
    ctx.fillText(`DEC 31 1999  23${clockBlink}59${clockBlink}59`, 16, 22);
    ctx.fillStyle = "#4ef2b8";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(`MALL CRTs ONLINE: ${aliveCrtList().length} / 6`, 16, 39);

    // Center Wave Status
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 14px Consolas, monospace";
    ctx.fillText(`Y2K PATCH DEFENSE - WAVE ${api.getWave()}`, 380, 22);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Consolas, monospace";
    ctx.fillText(`INCOMING BUGS: ${bugsRemainingToSpawn + bugs.length}`, 380, 39);

    // Right Patch Ammo Meter
    ctx.textAlign = "right";
    ctx.fillStyle = ammo <= 4 ? "#ff4d6d" : "#18e0c8";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(`PATCH BURSTS: ${ammo}/${maxAmmo}`, api.W - 16, 21);
    const barW = 148;
    const bx = api.W - 16 - barW;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(bx, 28, barW, 12);
    ctx.fillStyle = ammo <= 4 ? "#ff4d6d" : "#18e0c8";
    ctx.fillRect(bx + 2, 30, (barW - 4) * (ammo / Math.max(1, maxAmmo)), 8);
    ctx.strokeStyle = "#475569";
    ctx.strokeRect(bx, 28, barW, 12);

    // Bonus Glitch Floppy UFO
    if (ufo) {
      const uy = ufo.y + Math.sin(ufo.phase) * 5;
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(ufo.x - 14, uy - 12, 28, 24);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(ufo.x - 8, uy - 12, 16, 9);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(ufo.x - 10, uy + 1, 20, 8);
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("Y2K", ufo.x, uy + 8);
    }

    // Incoming Y2K Bugs & Glitch Meteors
    bugs.forEach((b) => {
      // Glowing digital streak trail
      const trailGrad = ctx.createLinearGradient(b.sx, b.sy, b.x, b.y);
      trailGrad.addColorStop(0, "rgba(255, 77, 109, 0.05)");
      trailGrad.addColorStop(1, b.color);
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = b.splitter ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Pixel Y2K Bug Head
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.splitter ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tiny animated bug legs & "00"/"99" glitch tag
      const leg = Math.sin(b.wobble) * 3;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - 8, b.y - 2 + leg, 3, 2);
      ctx.fillRect(b.x + 5, b.y - 2 - leg, 3, 2);
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(b.splitter ? "SPLIT" : b.code, b.x, b.y - 9);
    });

    // Outgoing Patch Interceptors
    interceptors.forEach((m) => {
      // Target X marker
      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(m.tx - 6, m.ty - 6);
      ctx.lineTo(m.tx + 6, m.ty + 6);
      ctx.moveTo(m.tx + 6, m.ty - 6);
      ctx.lineTo(m.tx - 6, m.ty + 6);
      ctx.stroke();

      // Cyan laser trail
      ctx.strokeStyle = "rgba(24, 224, 200, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.sx, m.sy);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();

      // Bright glowing patch warhead
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(m.x, m.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Expanding Neon Patch Blast Spheres
    blasts.forEach((bl) => {
      const grad = ctx.createRadialGradient(bl.x, bl.y, 2, bl.x, bl.y, Math.max(4, bl.r));
      grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      grad.addColorStop(0.45, bl.isSecondary ? "rgba(255, 210, 76, 0.72)" : "rgba(24, 224, 200, 0.72)");
      grad.addColorStop(0.82, bl.isSecondary ? "rgba(255, 123, 0, 0.45)" : "rgba(78, 242, 184, 0.38)");
      grad.addColorStop(1, "rgba(24, 224, 200, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = bl.isSecondary ? "#ffd24c" : "#18e0c8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Office Server Desk Counter along Bottom (416..460)
    const deskGrad = ctx.createLinearGradient(0, DESK_Y, 0, api.H);
    deskGrad.addColorStop(0, "#645342");
    deskGrad.addColorStop(0.2, "#46392c");
    deskGrad.addColorStop(1, "#221c16");
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, DESK_Y, api.W, api.H - DESK_Y);
    ctx.fillStyle = "#9c8468";
    ctx.fillRect(0, DESK_Y, api.W, 4);

    // Draw 6 Beige CRT Desktop Computers + Central Patch Turret
    crts.forEach((c) => drawCrtComputer(ctx, c, t));
    drawTurret(ctx, api, t);

    // Glowing 16-bit Targeting Crosshair
    ctx.save();
    ctx.translate(crosshair.x, crosshair.y);
    ctx.strokeStyle = "#ffd24c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(16, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();

    // Brief Wave Start Banner
    if (waveBannerTimer > 0) {
      ctx.fillStyle = "rgba(10, 12, 24, 0.74)";
      ctx.fillRect(api.W / 2 - 140, 150, 280, 38);
      ctx.strokeStyle = "#18e0c8";
      ctx.strokeRect(api.W / 2 - 140, 150, 280, 38);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${api.getWave()} - STOP THE Y2K BUGS!`, api.W / 2, 174);
    }
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter") {
      firePatch(crosshair.x, crosshair.y, api);
    }
  }

  function onPointerDown(x, y, api) {
    firePatch(x, y, api);
  }

  return {
    hint: "Desktop: Click Sky or Aim with Arrows + Space | Mobile/Tablet: Tap Anywhere in the Sky to Launch Patch Bursts!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
