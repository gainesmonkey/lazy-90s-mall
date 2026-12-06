// CABINET #10: Y2K BUG DEFENSE (32-Bit Neo Geo / Capcom Missile Command Tribute)
// Dec 31 1999 starry midnight skyline rooftop with 6 beige 1994 CRT desktops (crtPc)
// and Nintendo-style button-mashing Timber operating the central Patch Server Console & Turret!
// Desktop: Click sky or aim crosshair with Arrows/WASD + Space | Mobile/Tablet: Tap anywhere in the sky!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.y2k = (function () {
  const TURRET_X = 380;
  const TURRET_Y = 392;
  const DESK_Y = 416;
  const CRT_BOTTOM_Y = 438;
  const CRT_DRAW_H = 56;
  const CRT_XS = [68, 156, 244, 516, 604, 692];

  let crts = [];
  let bugs = [];
  let interceptors = [];
  let blasts = [];
  let embers = [];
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
  const MASH_DUR = 0.28;
  const CONSOLE_BUTTONS = [
    { x: 322, y: 413, base: "#ef4444", lit: "#ff5c77", glow: "rgba(255, 68, 92, 0.85)", flare: "#ff8fa3" },
    { x: 334, y: 413, base: "#22c55e", lit: "#4ef2b8", glow: "rgba(78, 242, 184, 0.85)", flare: "#a7f3d0" },
    { x: 346, y: 413, base: "#eab308", lit: "#ffe600", glow: "rgba(255, 230, 0, 0.85)", flare: "#fef08a" },
  ];

  let turretRecoil = 0;
  let muzzleFlash = 0;
  let mashTimer = 0;
  let mashButtonIdx = 0;
  let mashCount = 0;
  let lastTargetX = 380;
  let lastTargetY = 180;
  let skyWatchTimer = 0;

  function buildStars() {
    stars = [];
    for (let i = 0; i < 42; i++) {
      stars.push({
        x: (i * 151.7 + 23) % 760,
        y: 52 + ((i * 83.1) % 210),
        size: i % 5 === 0 ? 3 : 2,
        phase: i * 1.13,
      });
    }
  }

  function startWave(wave) {
    bugs = [];
    interceptors = [];
    blasts = [];
    embers = [];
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
      smokePhase: idx * 1.37,
    }));
    crosshair = { x: 380, y: 195 };
    turretAngle = -Math.PI / 2;
    fireCooldown = 0;
    turretRecoil = 0;
    muzzleFlash = 0;
    mashTimer = 0;
    mashButtonIdx = 0;
    mashCount = 0;
    lastTargetX = 380;
    lastTargetY = 180;
    skyWatchTimer = 0;
    startWave(api ? api.getWave() : 1);
  }

  function aliveCrtList() {
    return crts.filter((c) => c.alive);
  }

  function spawnPlasmaEmbers(x, y, count, palette) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 48 + Math.random() * 145;
      embers.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 2.5,
        color: palette[i % palette.length],
        life: 0.32 + Math.random() * 0.34,
        maxLife: 0.66,
      });
    }
    if (embers.length > 180) {
      embers.splice(0, embers.length - 180);
    }
  }

  function firePatch(tx, ty, api) {
    if (fireCooldown > 0 || waveClearTimer > 0) return;
    if (ammo <= 0) {
      api.sfx.step();
      api.addPopup(TURRET_X, TURRET_Y - 26, "RECHARGING PATCH...", "#ff9f1c");
      return;
    }

    const clampedX = Math.max(18, Math.min(api.W - 18, tx));
    const clampedY = Math.max(58, Math.min(368, ty));
    crosshair.x = clampedX;
    crosshair.y = clampedY;

    const dx = clampedX - TURRET_X;
    const dy = clampedY - (TURRET_Y - 6);
    const dist = Math.max(1, Math.hypot(dx, dy));
    turretAngle = Math.atan2(dy, dx);
    turretRecoil = 0.18;
    muzzleFlash = 0.11;
    fireCooldown = 0.12;
    ammo -= 1;

    // Trigger Nintendo-style button-mashing animation on the retro console!
    mashTimer = MASH_DUR;
    mashCount += 1;
    const sectorBtn = clampedX < 280 ? 0 : (clampedX <= 480 ? 1 : 2);
    mashButtonIdx = mashCount % 2 === 0 ? sectorBtn : (sectorBtn + 1) % 3;
    lastTargetX = clampedX;
    lastTargetY = clampedY;
    skyWatchTimer = 0.65;

    const barrelTipX = TURRET_X + Math.cos(turretAngle) * 28;
    const barrelTipY = TURRET_Y - 6 + Math.sin(turretAngle) * 28;

    const spd = 620;
    interceptors.push({
      sx: barrelTipX,
      sy: barrelTipY,
      x: barrelTipX,
      y: barrelTipY,
      tx: clampedX,
      ty: clampedY,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      distLeft: Math.max(1, dist - 28),
      age: 0,
    });

    api.sfx.shoot();
    api.spawnParticles(barrelTipX, barrelTipY, "#18e0c8", 6);
    spawnPlasmaEmbers(barrelTipX, barrelTipY, 5, ["#ffffff", "#18e0c8", "#4ef2b8"]);
  }

  function spawnBug(wave, fromParent) {
    const alive = aliveCrtList();
    if (alive.length === 0) return;

    const targetCrt = alive[Math.floor(Math.random() * alive.length)];
    const sx = fromParent ? fromParent.x : 28 + Math.random() * 704;
    const sy = fromParent ? fromParent.y : 52;
    const tx = targetCrt.x + (Math.random() - 0.5) * 18;
    const ty = targetCrt.y - 14;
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
      r: 7,
      maxR: maxR || 54,
      phase: "grow", // "grow" | "hold" | "shrink"
      holdTimer: isSecondary ? 0.14 : 0.24,
      kills: 0,
      isSecondary: !!isSecondary,
      age: 0,
    });
    spawnPlasmaEmbers(
      x,
      y,
      isSecondary ? 10 : 16,
      isSecondary
        ? ["#ffffff", "#ffd24c", "#ff4da6", "#ff7b00"]
        : ["#ffffff", "#18e0c8", "#ff4da6", "#ffd24c"]
    );
  }

  function handleCrtHit(crt, api) {
    if (!crt || !crt.alive) return;
    crt.alive = false;
    crt.hitFlash = 0.55;
    api.triggerFlash(0.28);
    api.spawnParticles(crt.x, crt.y - 16, "#ff4d6d", 24);
    api.spawnParticles(crt.x, crt.y - 20, "#ffd24c", 16);
    spawnBlast(crt.x, crt.y - 16, 38, true);

    const remaining = aliveCrtList().length;
    if (remaining === 4 || remaining === 2 || remaining === 0) {
      const msg = remaining === 0
        ? "ALL 6 CRTs HIT BY Y2K!"
        : `CRT #${crt.id} CRASHED! (${remaining} LEFT)`;
      api.loseLife(msg);
    } else {
      api.sfx.miss();
      api.addPopup(crt.x, crt.y - 46, `CRT #${crt.id} Y2K CRASH!`, "#ff4d6d");
    }
  }

  function update(dt, api) {
    const wave = api.getWave();

    if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
    if (turretRecoil > 0) turretRecoil = Math.max(0, turretRecoil - dt);
    if (muzzleFlash > 0) muzzleFlash = Math.max(0, muzzleFlash - dt);
    if (mashTimer > 0) mashTimer = Math.max(0, mashTimer - dt);
    if (skyWatchTimer > 0) skyWatchTimer = Math.max(0, skyWatchTimer - dt);
    if (waveBannerTimer > 0) waveBannerTimer = Math.max(0, waveBannerTimer - dt);

    // Update plasma embers
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.18, dt);
      e.vy = e.vy * Math.pow(0.22, dt) + 28 * dt;
      e.life -= dt;
      if (e.life <= 0) embers.splice(i, 1);
    }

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
    crosshair.y = Math.max(58, Math.min(368, crosshair.y));
    turretAngle = Math.atan2(crosshair.y - (TURRET_Y - 6), crosshair.x - TURRET_X);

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
            api.addPopup(deadCrt.x, deadCrt.y - 46, `CRT #${deadCrt.id} REBUILT!`, "#4ef2b8");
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
      m.age += dt;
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
      bl.age += dt;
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
        spawnPlasmaEmbers(bug.x, bug.y, 6, ["#ff4da6", "#ffffff", "#ffd24c"]);
      }

      // Reached CRT rooftop deck level
      if (bug.y >= DESK_Y - 14) {
        bugs.splice(i, 1);
        let hitCrt = null;
        let bestD = 38;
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
          // Missed CRTs, sparked harmlessly on metallic rooftop deck
          api.spawnParticles(bug.x, DESK_Y - 6, "#ff9f1c", 8);
          spawnPlasmaEmbers(bug.x, DESK_Y - 6, 6, ["#ffd24c", "#ff9f1c", "#ffffff"]);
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

  function drawSpriteScaled(ctx, img, cx, bottomY, drawH, flipX, scaleX, scaleY, tilt, alpha) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const scale = drawH / img.naturalHeight;
    const drawW = img.naturalWidth * scale;
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, bottomY);
    if (tilt) ctx.rotate(tilt);
    ctx.scale((flipX ? -1 : 1) * (scaleX || 1), scaleY || 1);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  function drawBackdrop(ctx, api, t) {
    const bg = api.imgs.y2kBg;
    if (bg && bg.complete && bg.naturalWidth) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bg, 0, 0, api.W, api.H);
      ctx.restore();
    } else {
      // Graceful fallback gradient while y2kBg finishes loading
      const sky = ctx.createLinearGradient(0, 0, 0, api.H);
      sky.addColorStop(0, "#05091a");
      sky.addColorStop(0.7, "#0f1738");
      sky.addColorStop(0.84, "#1e293b");
      sky.addColorStop(1, "#0f172a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, api.W, api.H);
    }

    // Gentle living shimmer over the midnight matrix aurora band
    const auroraPulse = 0.55 + Math.sin(t * 1.9) * 0.45;
    const auroraGrad = ctx.createRadialGradient(380, 290, 20, 380, 290, 290);
    auroraGrad.addColorStop(0, `rgba(78, 242, 184, ${0.1 * auroraPulse})`);
    auroraGrad.addColorStop(0.55, `rgba(24, 224, 200, ${0.05 * auroraPulse})`);
    auroraGrad.addColorStop(1, "rgba(24, 224, 200, 0)");
    ctx.fillStyle = auroraGrad;
    ctx.fillRect(60, 200, 640, 165);

    // Subtle twinkling starlight sparkle overlay in upper sky
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = Math.sin(t * 3.1 + s.phase);
      if (twinkle > 0.35) {
        const a = (twinkle - 0.35) * 0.9;
        ctx.fillStyle = `rgba(220, 245, 255, ${a})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
        if (s.size === 3 && twinkle > 0.78) {
          ctx.fillStyle = `rgba(180, 255, 240, ${a * 0.6})`;
          ctx.fillRect(s.x - 2, s.y + 1, 7, 1);
          ctx.fillRect(s.x + 1, s.y - 2, 1, 7);
        }
      }
    }
  }

  function drawSpotlightBeam(ctx, t) {
    // Swivel tactical searchlight projecting from Patch Server Turret toward crosshair
    const originX = TURRET_X;
    const originY = TURRET_Y - 8;
    const dist = Math.min(370, Math.max(90, Math.hypot(crosshair.x - originX, crosshair.y - originY) + 45));
    const spread = 0.145;
    const leftX = originX + Math.cos(turretAngle - spread) * dist;
    const leftY = originY + Math.sin(turretAngle - spread) * dist;
    const rightX = originX + Math.cos(turretAngle + spread) * dist;
    const rightY = originY + Math.sin(turretAngle + spread) * dist;
    const tipX = originX + Math.cos(turretAngle) * dist;
    const tipY = originY + Math.sin(turretAngle) * dist;

    ctx.save();
    const beamGrad = ctx.createLinearGradient(originX, originY, tipX, tipY);
    const boost = muzzleFlash > 0 ? 0.14 : 0;
    const shimmer = 0.08 + Math.sin(t * 6) * 0.015 + boost;
    beamGrad.addColorStop(0, `rgba(78, 242, 184, ${0.24 + boost})`);
    beamGrad.addColorStop(0.55, `rgba(24, 224, 200, ${shimmer})`);
    beamGrad.addColorStop(1, "rgba(24, 224, 200, 0)");

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fill();

    // Subtle thin laser targeting sightline along center of spotlight
    ctx.strokeStyle = `rgba(78, 242, 184, ${0.18 + boost})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(crosshair.x, crosshair.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawCrtComputer(ctx, api, crt, t) {
    const x = crt.x;
    const bottomY = CRT_BOTTOM_Y;
    const img = api.imgs.crtPc;
    const hasSprite = !!(img && img.complete && img.naturalWidth);

    // Grounded dark contact shadow on metallic rooftop deck
    ctx.fillStyle = "rgba(4, 7, 18, 0.62)";
    ctx.beginPath();
    ctx.ellipse(x + 1, bottomY - 2, 29, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Screen overlay geometry calibrated to crt_pc.png (128x122 scaled to 56px tall)
    const scrX = x - 8.5;
    const scrY = bottomY - 49;
    const scrW = 22.5;
    const scrH = 20.5;

    if (crt.alive) {
      // Soft green phosphor ambient light cast onto the metallic rooftop deck
      const glowPulse = 0.78 + Math.sin(t * 4.5 + crt.id * 1.4) * 0.22;
      const deckGlow = ctx.createRadialGradient(x + 2, bottomY - 12, 4, x + 2, bottomY - 12, 36);
      deckGlow.addColorStop(0, `rgba(78, 242, 184, ${0.26 * glowPulse})`);
      deckGlow.addColorStop(1, "rgba(78, 242, 184, 0)");
      ctx.fillStyle = deckGlow;
      ctx.beginPath();
      ctx.ellipse(x + 2, bottomY - 8, 36, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      if (hasSprite) {
        drawSpriteScaled(ctx, img, x, bottomY, CRT_DRAW_H, false, 1, 1, 0, 1);
      } else {
        // Fallback beige CRT silhouette
        ctx.fillStyle = "#c8bfa8";
        ctx.fillRect(x - 24, bottomY - 50, 48, 46);
        ctx.fillStyle = "#06291e";
        ctx.fillRect(scrX, scrY, scrW, scrH);
      }

      // Subtle animated green terminal scanline sweep & phosphor glow on screen
      ctx.save();
      ctx.fillStyle = `rgba(78, 242, 184, ${0.14 * glowPulse})`;
      ctx.fillRect(scrX, scrY, scrW, scrH);

      // Sweeping CRT scanline bar
      const scanOffset = ((t * 16 + crt.id * 5) % scrH);
      ctx.fillStyle = "rgba(180, 255, 225, 0.36)";
      ctx.fillRect(scrX, scrY + scanOffset, scrW, 2.2);

      // Blinking green terminal cursor
      if (Math.floor(t * 5 + crt.id) % 2 === 0) {
        ctx.fillStyle = "#a7f3d0";
        ctx.fillRect(scrX + 3, scrY + scrH - 5, 4, 2);
      }
      ctx.restore();

      // Rooftop deck stenciled unit ID badge
      ctx.fillStyle = "rgba(78, 242, 184, 0.78)";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`CRT-${crt.id}`, x, bottomY + 12);
    } else {
      // Destroyed / Y2K Fried CRT: darkened charred sprite + cracked dark screen + smoldering pixel fire/smoke
      if (hasSprite) {
        drawSpriteScaled(ctx, img, x, bottomY, CRT_DRAW_H, false, 1, 0.96, 0.04, 0.42);
      } else {
        ctx.fillStyle = "#3a3632";
        ctx.fillRect(x - 24, bottomY - 46, 48, 42);
      }

      // Dark scorch tint over broken housing
      ctx.fillStyle = "rgba(10, 10, 18, 0.56)";
      ctx.fillRect(x - 24, bottomY - 50, 48, 46);

      // Dark cracked CRT screen glass
      ctx.fillStyle = "#070b18";
      ctx.fillRect(scrX - 1, scrY - 1, scrW + 2, scrH + 2);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      ctx.strokeRect(scrX - 1, scrY - 1, scrW + 2, scrH + 2);

      // Jagged glass fracture cracks
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(scrX + 3, scrY + 2);
      ctx.lineTo(scrX + 12, scrY + 10);
      ctx.lineTo(scrX + 7, scrY + 18);
      ctx.moveTo(scrX + 12, scrY + 10);
      ctx.lineTo(scrX + 20, scrY + 7);
      ctx.moveTo(scrX + 12, scrY + 10);
      ctx.lineTo(scrX + 18, scrY + 17);
      ctx.stroke();

      // Flickering red "1900" Y2K crash error
      if (Math.floor(t * 7 + crt.id) % 3 !== 0) {
        ctx.fillStyle = "#ff4d6d";
        ctx.font = "bold 7px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("1900", scrX + scrW / 2, scrY + 13);
      }

      // Rising dark pixel smoke puffs
      for (let s = 0; s < 3; s++) {
        const prog = ((t * 0.72 + crt.smokePhase + s * 0.33) % 1);
        const sx = x + Math.sin(t * 3.8 + crt.id + s * 2) * (5 + prog * 7);
        const sy = bottomY - 42 - prog * 34;
        const sz = 5 + prog * 7;
        ctx.fillStyle = `rgba(100, 116, 139, ${(1 - prog) * 0.52})`;
        ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      }

      // Smoldering pixel fire tongues flickering out of the top/screen
      const flicker = Math.sin(t * 22 + crt.id * 3);
      const fireH = 10 + Math.abs(flicker) * 7;
      // Warm firelight glow
      const fireGlow = ctx.createRadialGradient(x + 2, bottomY - 44, 2, x + 2, bottomY - 44, 20);
      fireGlow.addColorStop(0, "rgba(255, 140, 30, 0.45)");
      fireGlow.addColorStop(1, "rgba(255, 77, 109, 0)");
      ctx.fillStyle = fireGlow;
      ctx.beginPath();
      ctx.arc(x + 2, bottomY - 44, 20, 0, Math.PI * 2);
      ctx.fill();

      // Layered pixel flame blocks (red -> orange -> bright yellow core)
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(x - 6, bottomY - 46 - fireH * 0.5, 5, fireH * 0.6);
      ctx.fillRect(x + 3, bottomY - 48 - fireH * 0.7, 6, fireH * 0.8);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(x - 4, bottomY - 44 - fireH * 0.4, 11, fireH * 0.55);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(x - 1, bottomY - 43 - fireH * 0.25, 5, fireH * 0.35);

      // Tiny spark popping up occasionally
      const sparkProg = ((t * 1.4 + crt.smokePhase) % 1);
      ctx.fillStyle = "#fff3a1";
      ctx.fillRect(x + Math.cos(t * 9 + crt.id) * 10, bottomY - 46 - sparkProg * 26, 2, 2);

      // Red crashed unit stencil
      ctx.fillStyle = "rgba(255, 77, 109, 0.75)";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`ERR-${crt.id}`, x, bottomY + 12);
    }
  }

  function drawConsolePlaidCuff(ctx, x, y, w, h) {
    // Mini crisp pixel red-and-navy plaid flannel cuff matching timber.png
    ctx.fillStyle = "#140a05";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = "#d91e2a";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#1a2b56";
    ctx.fillRect(x, y + 2, w, 2);
    ctx.fillRect(x + 2, y, 2, h);
    ctx.fillStyle = "#46689e";
    ctx.fillRect(x + 3, y, 1, h);
  }

  function drawTimberConsoleArm(ctx, shoulderX, shoulderY, pawX, pawY, isSlamming) {
    // Articulated 2-segment Nintendo arcade arm (shoulder -> bent elbow -> furry forearm -> mashing paw!)
    const elbowX = (shoulderX + pawX) * 0.5 + 1;
    const elbowY = Math.min(shoulderY, pawY) - (isSlamming ? 4.5 : 2.5);

    ctx.save();
    // Dark pixel outline pass for both arm segments
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#140a05";
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(pawX, pawY);
    ctx.stroke();

    // Brown furry chimpanzee forearm fill
    ctx.strokeStyle = "#763c14";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(pawX, pawY);
    ctx.stroke();

    // Warm fur top highlight along forearm
    ctx.strokeStyle = "#9e5822";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY - 1.2);
    ctx.lineTo(elbowX, elbowY - 1.2);
    ctx.lineTo(pawX, pawY - 1.2);
    ctx.stroke();

    // Red-and-navy plaid flannel rolled cuff at Timber's shoulder
    drawConsolePlaidCuff(ctx, shoulderX - 3, shoulderY - 4, 7, 7);

    // Animated chimpanzee paw mashing/pushing down onto the glowing console button!
    ctx.fillStyle = "#140a05";
    ctx.fillRect(pawX - 4, pawY - 4, 9, 8);
    ctx.fillStyle = "#df9766";
    ctx.fillRect(pawX - 3, pawY - 3, 7, 6);
    ctx.fillStyle = "#f6be8e";
    ctx.fillRect(pawX - 2, pawY - 3, 5, 2.5);
    // Crisp pressed-down fingertips
    ctx.fillStyle = "#140a05";
    ctx.fillRect(pawX, pawY + 1, 1.2, 3);
    ctx.fillRect(pawX + 2.2, pawY + 1, 1.2, 3);
    if (isSlamming) {
      // Snappy comic motion ticks above slapping paw
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pawX - 5, pawY - 8, 2, 3);
      ctx.fillRect(pawX + 4, pawY - 8, 2, 3);
    }
    ctx.restore();
  }

  function drawRetroControlConsole(ctx, t, activeBtnIdx, isPressing, mashStrength) {
    const cx = 313;
    const cy = 408;
    const cw = 43;
    const ch = 30;

    // Glowing braided cyan & gold conduit cables linking console cleanly into Patch Server Rack
    ctx.strokeStyle = "#0b1326";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + cw - 1, cy + 19);
    ctx.quadraticCurveTo(cx + cw + 4, cy + 24, 360, cy + 18);
    ctx.stroke();
    ctx.strokeStyle = isPressing ? "#ffe600" : "#18e0c8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + cw - 1, cy + 19);
    ctx.quadraticCurveTo(cx + cw + 4, cy + 24, 360, cy + 18);
    ctx.stroke();

    // Console Pedestal Shadow
    ctx.fillStyle = "rgba(4, 7, 18, 0.55)";
    ctx.fillRect(cx - 1, cy + ch - 2, cw + 4, 4);

    // Lower Brushed Steel Arcade/Server Cabinet Front
    const cabGrad = ctx.createLinearGradient(cx, cy + 12, cx, cy + ch);
    cabGrad.addColorStop(0, "#475569");
    cabGrad.addColorStop(0.25, "#1e293b");
    cabGrad.addColorStop(1, "#0b1224");
    ctx.fillStyle = cabGrad;
    ctx.fillRect(cx + 2, cy + 12, cw - 4, ch - 12);

    // Gleaming Slanted Control Deck (trapezoid angled toward Timber!)
    const deckGrad = ctx.createLinearGradient(cx, cy, cx, cy + 13);
    deckGrad.addColorStop(0, "#94a3b8");
    deckGrad.addColorStop(0.3, "#334155");
    deckGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy);
    ctx.lineTo(cx + cw - 1, cy);
    ctx.lineTo(cx + cw + 1, cy + 12);
    ctx.lineTo(cx - 2, cy + 12);
    ctx.closePath();
    ctx.fill();

    // Chrome specular glint bar sweeping across gleaming console rim
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(cx + 2, cy, cw - 3, 2);
    const gleamX = cx + 5 + ((t * 26) % (cw - 12));
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fillRect(gleamX, cy + 1, 6, 2);

    // Neon cyan tactical outline around control console
    ctx.strokeStyle = "#18e0c8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx + 2, cy + 12, cw - 4, ch - 12);
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy);
    ctx.lineTo(cx + cw - 1, cy);
    ctx.lineTo(cx + cw + 1, cy + 12);
    ctx.lineTo(cx - 2, cy + 12);
    ctx.closePath();
    ctx.stroke();

    // Mini glowing server status screen & cooling louvers on console front
    ctx.fillStyle = "#051923";
    ctx.fillRect(cx + 5, cy + 15, cw - 10, 7);
    const sweep = Math.floor((t * 14) % (cw - 14));
    ctx.fillStyle = isPressing ? "#ffe600" : "#4ef2b8";
    ctx.fillRect(cx + 7, cy + 17, Math.max(4, sweep), 3);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(cx + 6, cy + 25, cw - 12, 1.5);
    ctx.fillRect(cx + 6, cy + 28, cw - 12, 1.5);

    // 3 Chunky Blinking Retro Arcade Buttons: RED, GREEN, YELLOW!
    const blinkCycle = Math.floor(t * 6);
    for (let i = 0; i < CONSOLE_BUTTONS.length; i++) {
      const btn = CONSOLE_BUTTONS[i];
      const pressed = isPressing && i === activeBtnIdx;
      const idleLit = (blinkCycle + i) % 3 === 0 || (Math.floor(t * 11 + i) % 4 === 0);
      const isGlowing = pressed || idleLit;
      const pressDrop = pressed ? 2.5 : 0;

      // Ambient button glow cast onto console deck
      if (isGlowing) {
        const gR = pressed ? 14 : 8;
        const bg = ctx.createRadialGradient(btn.x, btn.y - 2 + pressDrop, 1, btn.x, btn.y - 2 + pressDrop, gR);
        bg.addColorStop(0, btn.glow);
        bg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y - 2 + pressDrop, gR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Recessed dark arcade button collar
      ctx.fillStyle = "#090d1a";
      ctx.beginPath();
      ctx.ellipse(btn.x, btn.y + 1, 5.6, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chunky arcade button barrel
      ctx.fillStyle = btn.base;
      ctx.fillRect(btn.x - 4, btn.y - 4 + pressDrop, 8, 5 - pressDrop * 0.6);

      // Glowing domed button cap
      ctx.fillStyle = pressed ? "#ffffff" : (idleLit ? btn.lit : btn.base);
      ctx.beginPath();
      ctx.ellipse(btn.x, btn.y - 4 + pressDrop, 4.3, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy pixel highlight glint on button cap
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(btn.x - 2, btn.y - 5.2 + pressDrop, 2.2, 1.4);
    }

    // Pressed button bright light flare + crisp pixel starburst!
    if (isPressing && mashStrength > 0.05) {
      const btn = CONSOLE_BUTTONS[activeBtnIdx];
      const fx = btn.x;
      const fy = btn.y - 2;
      const flareR = 16 + mashStrength * 12;

      ctx.save();
      ctx.globalAlpha = Math.min(1, mashStrength * 1.25);
      const flareGrad = ctx.createRadialGradient(fx, fy, 1, fx, fy, flareR);
      flareGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
      flareGrad.addColorStop(0.35, btn.glow);
      flareGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = flareGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, flareR, 0, Math.PI * 2);
      ctx.fill();

      // Crisp 4-point Nintendo arcade star glint
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fx - 1, fy - 9 * mashStrength, 2, 18 * mashStrength);
      ctx.fillRect(fx - 9 * mashStrength, fy - 1, 18 * mashStrength, 2);
      ctx.fillStyle = btn.flare;
      ctx.fillRect(fx - 4, fy - 4, 2, 2);
      ctx.fillRect(fx + 2, fy - 4, 2, 2);
      ctx.fillRect(fx - 4, fy + 2, 2, 2);
      ctx.fillRect(fx + 2, fy + 2, 2, 2);
      ctx.restore();
    }
  }

  function drawTurret(ctx, api, t) {
    const recoilNorm = turretRecoil / 0.18; // 1 -> 0
    const kickPx = recoilNorm * 7;

    // Grounded shadow under central Patch Server Turret + Retro Console + Timber
    ctx.fillStyle = "rgba(4, 7, 18, 0.68)";
    ctx.beginPath();
    ctx.ellipse(TURRET_X - 22, CRT_BOTTOM_Y - 1, 88, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cyan console underglow on metal rooftop deck
    const deckPulse = 0.7 + Math.sin(t * 5) * 0.2 + (muzzleFlash > 0 ? 0.3 : 0);
    const padGlow = ctx.createRadialGradient(TURRET_X - 10, CRT_BOTTOM_Y - 12, 6, TURRET_X - 10, CRT_BOTTOM_Y - 12, 68);
    padGlow.addColorStop(0, `rgba(24, 224, 200, ${0.28 * deckPulse})`);
    padGlow.addColorStop(1, "rgba(24, 224, 200, 0)");
    ctx.fillStyle = padGlow;
    ctx.beginPath();
    ctx.ellipse(TURRET_X - 10, CRT_BOTTOM_Y - 8, 68, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating Dual-Rail Patch Cannon Barrel (drawn behind dome cap)
    ctx.save();
    ctx.translate(TURRET_X, TURRET_Y - 8);
    ctx.rotate(turretAngle);

    // Barrel dark pixel outline & metallic beveled body
    ctx.fillStyle = "#090f1e";
    ctx.fillRect(-2 - kickPx, -7, 32, 14);
    const bGrad = ctx.createLinearGradient(0, -6, 0, 6);
    bGrad.addColorStop(0, "#cbd5e1");
    bGrad.addColorStop(0.4, "#64748b");
    bGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = bGrad;
    ctx.fillRect(-kickPx, -5.5, 28, 11);

    // Glowing plasma accelerator rails
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(8 - kickPx, -3.5, 18, 2);
    ctx.fillRect(8 - kickPx, 1.5, 18, 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(22 - kickPx, -2, 6, 4);

    // Muzzle flash star burst on firing!
    if (muzzleFlash > 0) {
      const fScale = muzzleFlash / 0.11;
      const mGrad = ctx.createRadialGradient(30, 0, 2, 30, 0, 20 * fScale);
      mGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
      mGrad.addColorStop(0.45, "rgba(78, 242, 184, 0.85)");
      mGrad.addColorStop(1, "rgba(24, 224, 200, 0)");
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(30, 0, 20 * fScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Gleaming Armored Turret Dome Cap
    const domeGrad = ctx.createRadialGradient(TURRET_X - 4, TURRET_Y - 14, 2, TURRET_X, TURRET_Y - 6, 17);
    domeGrad.addColorStop(0, "#e2e8f0");
    domeGrad.addColorStop(0.45, "#475569");
    domeGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y - 5, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#18e0c8";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Spotlight Emitter Lens on Dome
    const lensX = TURRET_X + Math.cos(turretAngle) * 7;
    const lensY = TURRET_Y - 9 + Math.sin(turretAngle) * 4;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(lensX, lensY, 3, 0, Math.PI * 2);
    ctx.fill();

    // Central Patch Server Armored Rack Pedestal (clean gap beside retro console!)
    const rackX = TURRET_X - 20;
    const rackY = TURRET_Y - 5;
    const rackW = 64;
    const rackH = 44;

    const rackGrad = ctx.createLinearGradient(rackX, rackY, rackX, rackY + rackH);
    rackGrad.addColorStop(0, "#334155");
    rackGrad.addColorStop(0.18, "#1e293b");
    rackGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = rackGrad;
    ctx.fillRect(rackX, rackY, rackW, rackH);

    // Top bevel highlight & dark armored border
    ctx.fillStyle = "#64748b";
    ctx.fillRect(rackX + 2, rackY + 1, rackW - 4, 3);
    ctx.strokeStyle = "#18e0c8";
    ctx.lineWidth = 2;
    ctx.strokeRect(rackX, rackY, rackW, rackH);

    // Corner rivets
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(rackX + 3, rackY + 4, 2, 2);
    ctx.fillRect(rackX + rackW - 5, rackY + 4, 2, 2);
    ctx.fillRect(rackX + 3, rackY + rackH - 5, 2, 2);
    ctx.fillRect(rackX + rackW - 5, rackY + rackH - 5, 2, 2);

    // Blinking Server Telemetry LEDs
    for (let i = 0; i < 5; i++) {
      const lit = Math.floor(t * 9 + i * 1.7) % 3 !== 0;
      const c = i % 3 === 0 ? "#4ef2b8" : (i % 3 === 1 ? "#ffd24c" : "#18e0c8");
      ctx.fillStyle = lit ? c : "#090f1d";
      ctx.fillRect(rackX + 8 + i * 10, rackY + 11, 6, 4);
      if (lit) {
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.fillRect(rackX + 8 + i * 10, rackY + 11, 2, 1.5);
      }
    }

    // Mini glowing server status waveform bar
    ctx.fillStyle = "#061923";
    ctx.fillRect(rackX + 7, rackY + 19, 50, 7);
    ctx.fillStyle = ammo <= 4 ? "#ff4d6d" : "#4ef2b8";
    const fillW = Math.round(46 * (ammo / Math.max(1, maxAmmo)));
    ctx.fillRect(rackX + 9, rackY + 21, fillW, 3);

    // Label Plate
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("PATCH SRV", rackX + rackW / 2, rackY + 38);

    // =========================================================================
    // NINTENDO-STYLE 2-FRAME BUTTON-MASHING TIMBER AT THE PATCH SERVER CONSOLE
    // =========================================================================
    const isMashing = mashTimer > 0;
    const mashProg = isMashing ? Math.max(0, Math.min(1, 1 - mashTimer / MASH_DUR)) : 0;
    const isPressPhase = isMashing && mashProg < 0.56;
    const mashStrength = isPressPhase ? Math.sin((mashProg / 0.56) * Math.PI) : 0;
    const lookUpPhase = isMashing && mashProg >= 0.45 ? Math.sin(((mashProg - 0.45) / 0.55) * Math.PI) : 0;

    // Lively 2-frame Nintendo idle toe-tap & sky-scanning rhythm between shots!
    const idleFrame = Math.floor(t * 4.8) % 2; // Crisp 2-frame toggle!
    const scanFrame = Math.floor(t * 2.1) % 2;

    // Track active explosion or last targeted sky coordinates for energetic upward head bob!
    let watchX = lastTargetX;
    let watchY = lastTargetY;
    if (blasts.length > 0) {
      const latestBlast = blasts[blasts.length - 1];
      watchX = latestBlast.x;
      watchY = latestBlast.y;
    }
    const skyElevFactor = Math.max(0, Math.min(1, (360 - watchY) / 280));
    const watchSide = watchX >= 315 ? 1 : -1;

    let timberX = 298;
    let timberBottomY = CRT_BOTTOM_Y + 3;
    let scaleX = 1;
    let scaleY = 1;
    let leanTilt = 0;

    if (isMashing) {
      if (isPressPhase) {
        // Frame A (Slam): Lean eagerly forward onto the glowing retro console buttons!
        timberX += 5.5 * mashStrength;
        timberBottomY += 2.2 * mashStrength;
        scaleX = 1 + 0.1 * mashStrength;
        scaleY = 1 - 0.085 * mashStrength;
        leanTilt = 0.15 * mashStrength;
      } else {
        // Frame B (Sky Look-Up): Energetic head bob popping up to watch the targeted sky explosion!
        timberX -= 2.0 * lookUpPhase;
        timberBottomY -= 5.2 * lookUpPhase;
        scaleX = 1 - 0.055 * lookUpPhase;
        scaleY = 1 + 0.08 * lookUpPhase;
        leanTilt = -(0.14 + 0.09 * skyElevFactor) * lookUpPhase;
      }
    } else if (skyWatchTimer > 0) {
      // Brief enthusiastic sky-watching bob right after mashing
      const watchBob = Math.sin(t * 16) * 1.8;
      timberBottomY -= 1.8 + Math.abs(watchBob);
      leanTilt = -0.1 * skyElevFactor + watchSide * 0.03;
      scaleX = 0.98;
      scaleY = 1.03;
    } else {
      // Crisp 2-frame Nintendo idle toe-tap & scanning head movement!
      timberBottomY += idleFrame === 1 ? -2.2 : 0.4;
      scaleX = idleFrame === 1 ? 0.97 : 1.03;
      scaleY = idleFrame === 1 ? 1.03 : 0.97;
      const aimScan = ((crosshair.x - 380) / 380) * 0.055;
      leanTilt = (scanFrame === 0 ? -0.055 : 0.045) + aimScan;
    }

    // Idle toe-tap kinetic tick right by Timber's tapping foot on rooftop deck!
    if (!isMashing && idleFrame === 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(78, 242, 184, 0.72)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(timberX + 11, CRT_BOTTOM_Y + 1, 5.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = "#ffe600";
      ctx.fillRect(timberX + 14, CRT_BOTTOM_Y - 5, 2, 2);
      ctx.fillRect(timberX + 17, CRT_BOTTOM_Y - 3, 2, 2);
      ctx.restore();
    }

    // Draw Timber facing right toward the retro arcade/server control console
    drawSpriteScaled(
      ctx,
      api.imgs.timber,
      timberX,
      timberBottomY,
      54,
      true,
      scaleX,
      scaleY,
      leanTilt,
      1
    );

    // Energetic sky-watch excitement glints by Timber's head as he bobs to watch the explosion!
    if (isMashing && lookUpPhase > 0.25) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, lookUpPhase * 1.3);
      const hx = timberX + 6;
      const hy = timberBottomY - 56;
      ctx.strokeStyle = "#ffe600";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - 4, hy);
      ctx.lineTo(hx - 8, hy - 7);
      ctx.moveTo(hx + 2, hy - 2);
      ctx.lineTo(hx + 3, hy - 10);
      ctx.moveTo(hx + 8, hy);
      ctx.lineTo(hx + 13, hy - 6);
      ctx.stroke();
      ctx.restore();
    }

    // Gleaming Retro Arcade / Server Control Console right in front of Timber!
    drawRetroControlConsole(ctx, t, mashButtonIdx, isPressPhase, mashStrength);

    // Animated Chimpanzee Paw reaching onto the flashing button (or hovering eagerly when idle!)
    const activeBtn = CONSOLE_BUTTONS[mashButtonIdx];
    const idleBtn = CONSOLE_BUTTONS[idleFrame % CONSOLE_BUTTONS.length];
    const shoulderX = timberX + 6;
    const shoulderY = timberBottomY - 31;

    let pawX;
    let pawY;
    if (isPressPhase) {
      // Slam directly onto the pressed glowing button!
      pawX = activeBtn.x;
      pawY = activeBtn.y - 4 + mashStrength * 3.5;
    } else if (isMashing) {
      // Energetic rebound lift right off the button
      pawX = activeBtn.x - 2;
      pawY = activeBtn.y - 10 - lookUpPhase * 3.5;
    } else {
      // 2-frame poised hover right above the blinking console buttons ready to mash!
      pawX = idleBtn.x - 1;
      pawY = idleBtn.y - (idleFrame === 1 ? 9 : 6.5);
    }

    drawTimberConsoleArm(ctx, shoulderX, shoulderY, pawX, pawY, isPressPhase && mashStrength > 0.35);
  }

  function drawTopHud(ctx, api, t) {
    // Sleek 32-bit glowing DEC 31 1999 + Ammo + CRT status HUD bar (0..48)
    const barGrad = ctx.createLinearGradient(0, 0, 0, 48);
    barGrad.addColorStop(0, "rgba(18, 13, 44, 0.94)");
    barGrad.addColorStop(1, "rgba(8, 10, 26, 0.88)");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, api.W, 48);

    // Top chrome hairline + glowing bottom red/cyan tactical strip
    ctx.fillStyle = "rgba(78, 242, 184, 0.35)";
    ctx.fillRect(0, 0, api.W, 1.5);
    ctx.fillStyle = "rgba(255, 77, 109, 0.28)";
    ctx.fillRect(0, 45, api.W, 4);
    ctx.fillStyle = "#ff4d6d";
    ctx.fillRect(0, 46.5, api.W, 1.5);

    // Left panel: Glowing DEC 31 1999 23:59:59 Countdown + 6 Mini CRT Status Pips
    ctx.fillStyle = "rgba(8, 12, 28, 0.82)";
    ctx.fillRect(10, 5, 246, 37);
    ctx.strokeStyle = "rgba(255, 77, 109, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 5, 246, 37);

    const clockBlink = Math.floor(t * 2) % 2 === 0 ? ":" : " ";
    ctx.textAlign = "left";
    ctx.font = "bold 14px Consolas, monospace";
    // Subtle neon glow pass for clock
    ctx.fillStyle = "rgba(255, 77, 109, 0.35)";
    ctx.fillText(`DEC 31 1999 23${clockBlink}59${clockBlink}59`, 19, 21);
    ctx.fillStyle = "#ff5c77";
    ctx.fillText(`DEC 31 1999 23${clockBlink}59${clockBlink}59`, 18, 20);

    // 6 Mini CRT Status Indicator Pips + count
    const onlineCount = aliveCrtList().length;
    ctx.fillStyle = onlineCount <= 2 ? "#ff4d6d" : "#4ef2b8";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText(`CRTs ${onlineCount}/6`, 18, 36);

    for (let i = 0; i < crts.length; i++) {
      const px = 88 + i * 24;
      const py = 27;
      const ok = crts[i].alive;
      ctx.fillStyle = ok ? "rgba(78, 242, 184, 0.22)" : "rgba(255, 77, 109, 0.16)";
      ctx.fillRect(px, py, 18, 11);
      ctx.strokeStyle = ok ? "#4ef2b8" : "#ff4d6d";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, 18, 11);
      if (ok) {
        ctx.fillStyle = "#4ef2b8";
        ctx.fillRect(px + 3, py + 3, 12, 5);
      } else {
        ctx.strokeStyle = "#ff4d6d";
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 3);
        ctx.lineTo(px + 14, py + 8);
        ctx.moveTo(px + 14, py + 3);
        ctx.lineTo(px + 4, py + 8);
        ctx.stroke();
      }
    }

    // Center panel: Y2K Defense Wave & Incoming Threats
    ctx.fillStyle = "rgba(8, 12, 28, 0.82)";
    ctx.fillRect(268, 5, 224, 37);
    ctx.strokeStyle = "rgba(255, 210, 76, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(268, 5, 224, 37);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 13px Consolas, monospace";
    ctx.fillText(`Y2K DEFENSE - WAVE ${api.getWave()}`, 380, 20);
    ctx.fillStyle = "#93c5fd";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText(`INCOMING BUGS: ${bugsRemainingToSpawn + bugs.length}`, 380, 36);

    // Right panel: Segmented Glowing Patch Ammo Meter
    ctx.fillStyle = "rgba(8, 12, 28, 0.82)";
    ctx.fillRect(504, 5, 246, 37);
    const lowAmmo = ammo <= 4;
    const lowBlink = lowAmmo && Math.floor(t * 8) % 2 === 0;
    ctx.strokeStyle = lowAmmo ? "#ff4d6d" : "rgba(24, 224, 200, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(504, 5, 246, 37);

    ctx.textAlign = "right";
    ctx.fillStyle = lowAmmo ? (lowBlink ? "#ffffff" : "#ff4d6d") : "#18e0c8";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(`PATCH AMMO: ${ammo}/${maxAmmo}`, api.W - 18, 19);

    const segCount = 14;
    const segAreaW = 224;
    const segStartX = api.W - 18 - segAreaW;
    const filledSegs = Math.round((ammo / Math.max(1, maxAmmo)) * segCount);
    const segW = Math.floor((segAreaW - (segCount - 1) * 3) / segCount);

    for (let s = 0; s < segCount; s++) {
      const sx = segStartX + s * (segW + 3);
      const lit = s < filledSegs;
      ctx.fillStyle = lit
        ? (lowAmmo ? "#ff4d6d" : (s >= segCount - 3 ? "#ffd24c" : "#18e0c8"))
        : "#0f172a";
      ctx.fillRect(sx, 25, segW, 11);
      if (lit) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.fillRect(sx + 1, 26, segW - 2, 2);
      }
      ctx.strokeStyle = lit ? "rgba(255,255,255,0.28)" : "#1e293b";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, 25, segW, 11);
    }
  }

  function drawEnemyBugs(ctx, t) {
    bugs.forEach((b) => {
      // Multi-pass bright neon glowing enemy missile trail
      const outerGrad = ctx.createLinearGradient(b.sx, b.sy, b.x, b.y);
      outerGrad.addColorStop(0, "rgba(255, 77, 109, 0)");
      outerGrad.addColorStop(0.55, b.splitter ? "rgba(255, 77, 166, 0.3)" : "rgba(255, 77, 109, 0.25)");
      outerGrad.addColorStop(1, b.color);

      // Pass 1: Wide soft neon glow trail
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.splitter ? 8 : 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Pass 2: Vivid mid-beam trail
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = outerGrad;
      ctx.lineWidth = b.splitter ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Pass 3: Hot white inner core near warhead
      const tailLen = 36;
      const d = Math.max(1, Math.hypot(b.x - b.sx, b.y - b.sy));
      const ratio = Math.min(1, tailLen / d);
      const hx = b.x - (b.x - b.sx) * ratio;
      const hy = b.y - (b.y - b.sy) * ratio;
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();

      // Pulsing glowing warhead tip halo
      const pulse = 1 + Math.sin(t * 16 + b.wobble) * 0.25;
      const haloR = (b.splitter ? 15 : 11) * pulse;
      const wHalo = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, haloR);
      wHalo.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      wHalo.addColorStop(0.42, b.color);
      wHalo.addColorStop(1, "rgba(255, 77, 109, 0)");
      ctx.fillStyle = wHalo;
      ctx.beginPath();
      ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Solid glowing warhead core
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.splitter ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Animated pixel bug legs + glowing digital glitch label
      const leg = Math.sin(b.wobble) * 3;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - 9, b.y - 2 + leg, 3.5, 2);
      ctx.fillRect(b.x + 5.5, b.y - 2 - leg, 3.5, 2);
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#080c1c";
      ctx.fillText(b.splitter ? "SPLIT" : b.code, b.x + 1, b.y - 10);
      ctx.fillStyle = b.splitter ? "#ff85c0" : "#ffffff";
      ctx.fillText(b.splitter ? "SPLIT" : b.code, b.x, b.y - 11);
    });
  }

  function drawInterceptors(ctx, t) {
    interceptors.forEach((m) => {
      // Glowing target lock-on X marker
      const pulse = 1 + Math.sin(t * 20) * 0.16;
      ctx.save();
      ctx.translate(m.tx, m.ty);
      ctx.strokeStyle = "rgba(78, 242, 184, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#ffd24c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(6, -6);
      ctx.lineTo(-6, 6);
      ctx.stroke();
      ctx.restore();

      // Layered neon cyan interceptor contrail
      ctx.save();
      ctx.strokeStyle = "rgba(24, 224, 200, 0.25)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(m.sx, m.sy);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();

      ctx.strokeStyle = "rgba(78, 242, 184, 0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.sx, m.sy);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.restore();

      // Bright star-flare patch warhead tip
      const flare = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, 11);
      flare.addColorStop(0, "rgba(255, 255, 255, 1)");
      flare.addColorStop(0.5, "rgba(24, 224, 200, 0.7)");
      flare.addColorStop(1, "rgba(24, 224, 200, 0)");
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPlasmaBlasts(ctx, t) {
    // Gorgeous multi-layered 32-bit expanding plasma blast spheres:
    // white-hot core -> cyan/magenta/gold shockwave ring -> glowing embers!
    blasts.forEach((bl) => {
      const r = Math.max(4, bl.r);
      const shrinkFade = bl.phase === "shrink" ? Math.max(0.15, bl.r / bl.maxR) : 1;
      const pulse = 0.94 + Math.sin(t * 28 + bl.age * 12) * 0.06;

      ctx.save();
      ctx.globalAlpha = shrinkFade;

      // Layer 1: Wide outer chromatic shockwave glow
      const outerHalo = ctx.createRadialGradient(bl.x, bl.y, r * 0.4, bl.x, bl.y, r * 1.32);
      outerHalo.addColorStop(0, bl.isSecondary ? "rgba(255, 77, 166, 0.35)" : "rgba(24, 224, 200, 0.35)");
      outerHalo.addColorStop(0.65, bl.isSecondary ? "rgba(255, 210, 76, 0.22)" : "rgba(255, 77, 166, 0.2)");
      outerHalo.addColorStop(1, "rgba(24, 224, 200, 0)");
      ctx.fillStyle = outerHalo;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, r * 1.32, 0, Math.PI * 2);
      ctx.fill();

      // Layer 2: Multi-stop plasma body sphere (white-hot -> gold/cyan -> magenta shock rim)
      const bodyGrad = ctx.createRadialGradient(bl.x, bl.y, 2, bl.x, bl.y, r);
      bodyGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
      bodyGrad.addColorStop(0.28, bl.isSecondary ? "rgba(255, 240, 150, 0.92)" : "rgba(180, 255, 245, 0.92)");
      bodyGrad.addColorStop(0.58, bl.isSecondary ? "rgba(255, 165, 38, 0.72)" : "rgba(24, 224, 200, 0.72)");
      bodyGrad.addColorStop(0.84, "rgba(255, 77, 166, 0.56)");
      bodyGrad.addColorStop(1, "rgba(255, 210, 76, 0.08)");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Layer 3: Crisp outer shockwave ring (cyan / magenta / gold shimmer)
      ctx.strokeStyle = bl.isSecondary ? "#ffd24c" : "#18e0c8";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Layer 4: Inner secondary harmonic magenta/gold shock ring
      if (r > 14) {
        ctx.strokeStyle = bl.isSecondary ? "#ff4da6" : "#ffd24c";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(bl.x, bl.y, r * 0.74 * pulse, bl.age * 4, bl.age * 4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Layer 5: White-hot blinding plasma core
      const coreR = Math.max(3, r * 0.34 * pulse);
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Layer 6: Orbiting plasma spark specks along blast rim
      for (let k = 0; k < 4; k++) {
        const ang = bl.age * 6.5 + k * (Math.PI / 2);
        const ex = bl.x + Math.cos(ang) * (r * 0.92);
        const ey = bl.y + Math.sin(ang) * (r * 0.92);
        ctx.fillStyle = k % 2 === 0 ? "#ffffff" : "#ffd24c";
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      }

      ctx.restore();
    });

    // Flying glowing plasma embers
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const a = Math.max(0, e.life / e.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - e.size / 2, e.y - e.size / 2, e.size, e.size);
      ctx.restore();
    }
  }

  function drawRadarCrosshair(ctx, t) {
    // Glowing green tactical radar crosshair
    ctx.save();
    ctx.translate(crosshair.x, crosshair.y);

    // Subtle radar glow halo
    const rGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    rGlow.addColorStop(0, "rgba(78, 242, 184, 0.26)");
    rGlow.addColorStop(1, "rgba(78, 242, 184, 0)");
    ctx.fillStyle = rGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // Rotating dashed outer radar rangefinder ring
    ctx.save();
    ctx.rotate(t * 1.4);
    ctx.strokeStyle = "rgba(78, 242, 184, 0.78)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Crisp inner tactical ring
    ctx.strokeStyle = "#4ef2b8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.stroke();

    // Tactical crosshair ticks & corner brackets
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-10, 0);
    ctx.moveTo(10, 0);
    ctx.lineTo(20, 0);
    ctx.moveTo(0, -20);
    ctx.lineTo(0, -10);
    ctx.moveTo(0, 10);
    ctx.lineTo(0, 20);
    ctx.stroke();

    // Pulsing hot green/white center lock pip
    const pipPulse = Math.floor(t * 10) % 2 === 0;
    ctx.fillStyle = pipPulse ? "#ffffff" : "#4ef2b8";
    ctx.fillRect(-1.5, -1.5, 3, 3);

    // Compact tactical grid coordinate tag
    ctx.fillStyle = "rgba(78, 242, 184, 0.72)";
    ctx.font = "bold 8px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${Math.round(crosshair.x)}:${Math.round(crosshair.y)}`, 14, -12);

    ctx.restore();
  }

  function draw(ctx, api) {
    const t = api.getTime();

    // 1. Full 760x460 Dec 31 1999 starry midnight skyline + matrix aurora + metallic rooftop deck
    drawBackdrop(ctx, api, t);

    // 2. Swivel tactical spotlight projecting from Patch Server Turret toward crosshair
    drawSpotlightBeam(ctx, t);

    // 3. Bonus Glitch Floppy UFO
    if (ufo) {
      const uy = ufo.y + Math.sin(ufo.phase) * 5;
      ctx.save();
      const uGlow = ctx.createRadialGradient(ufo.x, uy, 3, ufo.x, uy, 24);
      uGlow.addColorStop(0, "rgba(168, 85, 247, 0.65)");
      uGlow.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = uGlow;
      ctx.beginPath();
      ctx.arc(ufo.x, uy, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(ufo.x - 16, uy - 14, 32, 28);
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(ufo.x - 14, uy - 12, 28, 24);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(ufo.x - 8, uy - 12, 16, 9);
      ctx.fillStyle = "#475569";
      ctx.fillRect(ufo.x + 2, uy - 10, 4, 6);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(ufo.x - 10, uy + 1, 20, 9);
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("Y2K", ufo.x, uy + 8);
      ctx.restore();
    }

    // 4. Incoming Neon Y2K Missiles & Outgoing Patch Interceptors
    drawEnemyBugs(ctx, t);
    drawInterceptors(ctx, t);

    // 5. All 6 Beige 1994 CRT Desktops (crtPc) & Central Patch Server Turret + Animated Timber on Rooftop Deck
    crts.forEach((c) => drawCrtComputer(ctx, api, c, t));
    drawTurret(ctx, api, t);

    // 6. Multi-layered 32-bit Expanding Plasma Blast Spheres & Embers (above skyline/deck impacts)
    drawPlasmaBlasts(ctx, t);

    // 7. Glowing Green Tactical Radar Crosshair
    drawRadarCrosshair(ctx, t);

    // 8. Top Glowing Midnight Clock + CRT + Patch Ammo Telemetry HUD Bar
    drawTopHud(ctx, api, t);

    // 9. Brief Wave Start Banner
    if (waveBannerTimer > 0) {
      ctx.fillStyle = "rgba(8, 12, 28, 0.86)";
      ctx.fillRect(api.W / 2 - 150, 148, 300, 42);
      ctx.strokeStyle = "#4ef2b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(api.W / 2 - 150, 148, 300, 42);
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
