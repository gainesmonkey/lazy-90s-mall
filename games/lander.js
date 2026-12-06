// CABINET #09: VCR DROP-BOX LANDER (16-Bit Lunar Lander Tribute)
// Starry 1994 parking lot night sky above the Video Palace brick facade.
// Gently thrust and steer a chunky 16-bit Rented VCR onto glowing 1x or 3x After-Hours Return Chute pads!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.lander = (function () {
  const SAFE_VY = 68;
  const SAFE_VX = 58;
  const SAFE_ANGLE = 0.25;
  const LANDER_HALF_W = 22;
  const LANDER_FOOT_Y = 20;

  let stars = [];
  let terrain = []; // Array of { x, y } vertices across 0..760
  let pads = []; // Two landing pads: wide 1x and narrow 3x
  let vcr = null;
  let bonusTape = null;
  let wind = 0;
  let state = "flying"; // "flying" | "landed" | "crashed"
  let stateTimer = 0;
  let landedPad = null;
  let thrustSoundTimer = 0;
  let tapPulseTimer = 0;
  let tapSteerDir = 0;
  let crashDebris = [];

  function buildStars() {
    stars = [];
    for (let i = 0; i < 68; i++) {
      stars.push({
        x: (i * 137.5) % 760,
        y: 66 + ((i * 89.3) % 240),
        size: i % 5 === 0 ? 3 : 2,
        phase: i * 0.7,
      });
    }
  }

  function buildLevel(wave) {
    // Vary pad positions slightly per wave so every drop feels fresh
    const flip = wave % 2 === 0;
    const shift = ((wave * 29) % 44) - 22;

    const pad1X = flip ? 495 + shift : 112 + shift;
    const pad1W = Math.max(96, 120 - (wave - 1) * 4);
    const pad1Y = 408;

    const pad3X = flip ? 115 + shift : 548 + shift;
    const pad3W = Math.max(54, 68 - (wave - 1) * 2);
    const pad3Y = 352 - ((wave * 13) % 24);

    pads = [
      { x: pad1X, w: pad1W, y: pad1Y, mult: 1, label: "1x DROP CHUTE", color: "#18e0c8" },
      { x: pad3X, w: pad3W, y: pad3Y, mult: 3, label: "3x EXPRESS", color: "#ffd24c" },
    ];
    pads.sort((a, b) => a.x - b.x);

    const pL = pads[0];
    const pR = pads[1];
    const midX = Math.floor((pL.x + pL.w + pR.x) / 2);
    const peakY = Math.max(276, 326 - (wave - 1) * 8);

    // Build crisp Video Palace brick facade + parapet roofline silhouette around the two flat pads
    terrain = [
      { x: 0, y: 376 },
      { x: Math.max(28, pL.x - 42), y: 368 },
      { x: Math.max(40, pL.x - 16), y: pL.y },
      { x: pL.x, y: pL.y },
      { x: pL.x + pL.w, y: pL.y },
      { x: pL.x + pL.w + 26, y: 354 },
      { x: midX - 40, y: peakY + 12 },
      { x: midX, y: peakY },
      { x: midX + 46, y: peakY + 16 },
      { x: Math.max(midX + 54, pR.x - 20), y: pR.y + 8 },
      { x: pR.x, y: pR.y },
      { x: pR.x + pR.w, y: pR.y },
      { x: Math.min(732, pR.x + pR.w + 28), y: 356 },
      { x: 760, y: 372 },
    ];

    // Gentle night wind on Wave 2+
    if (wave <= 1) {
      wind = 0;
    } else {
      const mag = Math.min(20, 6 + (wave - 2) * 3.5);
      wind = wave % 2 === 0 ? mag : -mag;
    }

    // Optional mid-air bonus tape for extra points + fuel refill
    bonusTape = {
      x: 240 + ((wave * 113) % 280),
      y: 190 + ((wave * 47) % 70),
      collected: false,
      phase: 0,
    };

    spawnVcr(wave);
  }

  function spawnVcr(wave) {
    vcr = {
      x: 190 + Math.random() * 380,
      y: 102,
      vx: (Math.random() - 0.5) * (24 + wave * 6),
      vy: 6,
      angle: 0,
      fuel: Math.max(65, 100 - (wave - 1) * 4),
      maxFuel: 100,
      thrusting: false,
      sideLeft: false,
      sideRight: false,
      chuteSlide: 0,
    };
    state = "flying";
    stateTimer = 0;
    landedPad = null;
    tapPulseTimer = 0;
    tapSteerDir = 0;
    crashDebris = [];
  }

  function init(api) {
    buildStars();
    buildLevel(api ? api.getWave() : 1);
  }

  function terrainHeightAt(x) {
    const cx = Math.max(0, Math.min(760, x));
    for (let i = 0; i < terrain.length - 1; i++) {
      const a = terrain[i];
      const b = terrain[i + 1];
      if (cx >= a.x && cx <= b.x) {
        const span = Math.max(0.001, b.x - a.x);
        const f = (cx - a.x) / span;
        return a.y + (b.y - a.y) * f;
      }
    }
    return 410;
  }

  function findPadUnder(leftFootX, rightFootX) {
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      // Generous 5px edge forgiveness so fair landings count
      if (leftFootX >= p.x - 5 && rightFootX <= p.x + p.w + 5) {
        return p;
      }
    }
    return null;
  }

  function triggerCrash(api, reason) {
    state = "crashed";
    stateTimer = 1.25;
    api.spawnParticles(vcr.x, vcr.y, "#ff4d6d", 24);
    api.spawnParticles(vcr.x, vcr.y, "#ffd24c", 18);
    crashDebris = [];
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const spd = 70 + Math.random() * 140;
      crashDebris.push({
        x: vcr.x,
        y: vcr.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 10,
        w: 6 + Math.random() * 8,
        h: 4 + Math.random() * 5,
        color: i % 3 === 0 ? "#4ef2b8" : i % 2 === 0 ? "#64748b" : "#1e293b",
      });
    }
    api.loseLife(reason);
  }

  function update(dt, api) {
    const wave = api.getWave();

    if (state === "landed") {
      stateTimer -= dt;
      vcr.chuteSlide = Math.min(1, vcr.chuteSlide + dt * 1.1);
      if (stateTimer <= 0) {
        const nextWave = wave + 1;
        api.setWave(nextWave);
        buildLevel(nextWave);
      }
      return;
    }

    if (state === "crashed") {
      stateTimer -= dt;
      crashDebris.forEach((d) => {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 240 * dt;
        d.rot += d.vrot * dt;
      });
      if (stateTimer <= 0 && api.getLives() > 0) {
        spawnVcr(wave);
      }
      return;
    }

    // Active flight controls (Keyboard + D-Pad + Tap Pulse)
    if (tapPulseTimer > 0) tapPulseTimer = Math.max(0, tapPulseTimer - dt);
    const leftHeld = api.input.left || (tapPulseTimer > 0 && tapSteerDir < 0);
    const rightHeld = api.input.right || (tapPulseTimer > 0 && tapSteerDir > 0);
    const thrustHeld = api.input.up || api.input.action || tapPulseTimer > 0;

    // Smooth tilt with gentle auto-leveling spring so steering feels crisp on desktop & mobile
    let targetAngle = 0;
    if (leftHeld && !rightHeld) targetAngle = -0.34;
    else if (rightHeld && !leftHeld) targetAngle = 0.34;
    vcr.angle += (targetAngle - vcr.angle) * Math.min(1, dt * 8.5);

    vcr.thrusting = false;
    vcr.sideLeft = false;
    vcr.sideRight = false;

    const gravity = 50 + Math.min(34, (wave - 1) * 5.5);
    vcr.vy += gravity * dt;
    vcr.vx += wind * 0.55 * dt;

    // Main vertical thruster
    if (thrustHeld && vcr.fuel > 0) {
      const thrustAcc = 138;
      vcr.vx += Math.sin(vcr.angle) * thrustAcc * dt;
      vcr.vy -= Math.cos(vcr.angle) * thrustAcc * dt;
      vcr.fuel = Math.max(0, vcr.fuel - 14.5 * dt);
      vcr.thrusting = true;

      // Thruster exhaust particles
      if (Math.random() < 0.7) {
        const nozX = vcr.x - Math.sin(vcr.angle) * 20;
        const nozY = vcr.y + Math.cos(vcr.angle) * 20;
        api.spawnParticles(nozX, nozY, Math.random() < 0.5 ? "#38bdf8" : "#ff9f1c", 1);
      }
      thrustSoundTimer -= dt;
      if (thrustSoundTimer <= 0) {
        api.sfx.step();
        thrustSoundTimer = 0.11;
      }
    }

    // Side RCS thrusters for crisp lateral alignment even while coasting
    if (leftHeld && !rightHeld && vcr.fuel > 0) {
      vcr.vx -= 64 * dt;
      vcr.fuel = Math.max(0, vcr.fuel - 4.0 * dt);
      vcr.sideRight = true;
    } else if (rightHeld && !leftHeld && vcr.fuel > 0) {
      vcr.vx += 64 * dt;
      vcr.fuel = Math.max(0, vcr.fuel - 4.0 * dt);
      vcr.sideLeft = true;
    }

    // Slight aerodynamic damping so controls never feel overly slippery
    vcr.vx *= Math.max(0, 1 - 0.12 * dt);

    // Clamp max velocities
    vcr.vx = Math.max(-210, Math.min(210, vcr.vx));
    vcr.vy = Math.max(-160, Math.min(240, vcr.vy));

    vcr.x += vcr.vx * dt;
    vcr.y += vcr.vy * dt;

    // Soft side walls & ceiling bounce
    if (vcr.x < 26) {
      vcr.x = 26;
      vcr.vx = Math.abs(vcr.vx) * 0.45;
    } else if (vcr.x > api.W - 26) {
      vcr.x = api.W - 26;
      vcr.vx = -Math.abs(vcr.vx) * 0.45;
    }
    if (vcr.y < 82) {
      vcr.y = 82;
      if (vcr.vy < 0) vcr.vy = 0;
    }

    // Bonus floating rewind tape pickup
    if (bonusTape && !bonusTape.collected) {
      bonusTape.phase += dt * 3;
      const by = bonusTape.y + Math.sin(bonusTape.phase) * 6;
      if (Math.hypot(vcr.x - bonusTape.x, vcr.y - by) < 30) {
        bonusTape.collected = true;
        vcr.fuel = Math.min(vcr.maxFuel, vcr.fuel + 15);
        api.addScore(150);
        api.sfx.bonus();
        api.addPopup(bonusTape.x, by - 16, "+150 +FUEL!", "#4ef2b8");
        api.spawnParticles(bonusTape.x, by, "#ffd24c", 14);
      }
    }

    // Check touchdown / terrain collision using left, center, and right contact points
    const leftX = vcr.x - LANDER_HALF_W + 4;
    const rightX = vcr.x + LANDER_HALF_W - 4;
    const footY = vcr.y + LANDER_FOOT_Y;

    const hLeft = terrainHeightAt(leftX);
    const hMid = terrainHeightAt(vcr.x);
    const hRight = terrainHeightAt(rightX);
    const minGroundY = Math.min(hLeft, hMid, hRight);

    if (footY >= minGroundY) {
      const pad = findPadUnder(leftX, rightX);
      if (pad && Math.abs(minGroundY - pad.y) <= 8) {
        const speedOk = vcr.vy <= SAFE_VY && Math.abs(vcr.vx) <= SAFE_VX;
        const angleOk = Math.abs(vcr.angle) <= SAFE_ANGLE;
        if (speedOk && angleOk) {
          // Soft Landing!
          vcr.y = pad.y - LANDER_FOOT_Y;
          vcr.vx = 0;
          vcr.vy = 0;
          vcr.angle = 0;
          vcr.thrusting = false;
          state = "landed";
          stateTimer = 1.65;
          landedPad = pad;
          const fuelBonus = Math.round(vcr.fuel * 3);
          const totalPts = (250 + fuelBonus) * pad.mult;
          api.addScore(totalPts);
          api.sfx.wave();
          api.addPopup(vcr.x, vcr.y - 36, `SOFT LANDING! +${totalPts} (${pad.mult}x)`, "#4ef2b8");
          api.spawnParticles(vcr.x, pad.y - 4, pad.color, 26);
          api.spawnParticles(vcr.x, pad.y - 10, "#ffd24c", 18);
        } else if (!speedOk) {
          triggerCrash(api, "TOO FAST! VCR SMASHED!");
        } else {
          triggerCrash(api, "TILTED LANDING! CRASH!");
        }
      } else {
        triggerCrash(api, "MISSED RETURN CHUTE!");
      }
    }
  }

  function drawSkyAndFacade(ctx, api, t) {
    // 1994 Parking Lot Starry Night Sky
    const sky = ctx.createLinearGradient(0, 62, 0, api.H);
    sky.addColorStop(0, "#090c1f");
    sky.addColorStop(0.55, "#151a3d");
    sky.addColorStop(1, "#2a1f47");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 62, api.W, api.H - 62);

    // Twinkling 16-bit stars
    stars.forEach((s) => {
      const alpha = 0.4 + Math.sin(t * 2.5 + s.phase) * 0.4;
      ctx.fillStyle = `rgba(255, 248, 220, ${alpha})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    });

    // Crescent Moon
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(678, 114, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10142e";
    ctx.beginPath();
    ctx.arc(686, 108, 17, 0, Math.PI * 2);
    ctx.fill();

    // Distant Sunrise Plaza Mall Rooftop Silhouette & Neon Sign
    ctx.fillStyle = "#13142a";
    ctx.fillRect(24, 290, 140, 120);
    ctx.fillRect(250, 264, 240, 140);
    ctx.fillRect(585, 278, 150, 130);

    // Distant glowing Video Palace rooftop billboard
    ctx.fillStyle = "#1f1538";
    ctx.fillRect(284, 232, 172, 34);
    ctx.strokeStyle = "#ff4da6";
    ctx.lineWidth = 2;
    ctx.strokeRect(284, 232, 172, 34);
    ctx.fillStyle = Math.sin(t * 6) > -0.7 ? "#18e0c8" : "#115e59";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("VIDEO PALACE 24HR", 370, 247);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.fillText("AFTER-HOURS VCR RETURN", 370, 260);

    // Brick Facade Polygon (clipped terrain)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, api.H);
    terrain.forEach((pt) => ctx.lineTo(pt.x, pt.y));
    ctx.lineTo(api.W, api.H);
    ctx.closePath();

    const brickGrad = ctx.createLinearGradient(0, 280, 0, api.H);
    brickGrad.addColorStop(0, "#7c2d2d");
    brickGrad.addColorStop(0.5, "#5c2024");
    brickGrad.addColorStop(1, "#331418");
    ctx.fillStyle = brickGrad;
    ctx.fill();

    // 16-bit Mortar & Brick pattern clipped inside facade
    ctx.clip();
    ctx.fillStyle = "rgba(255, 220, 190, 0.14)";
    for (let y = 276; y < api.H; y += 14) {
      ctx.fillRect(0, y, api.W, 1);
      const offset = (Math.floor(y / 14) % 2) * 14;
      for (let x = offset; x < api.W; x += 28) {
        ctx.fillRect(x, y, 1, 14);
      }
    }
    // Parking lot asphalt stripe along very bottom
    ctx.fillStyle = "#1e2433";
    ctx.fillRect(0, api.H - 22, api.W, 22);
    ctx.fillStyle = "#ffd24c";
    for (let x = 20; x < api.W; x += 64) {
      ctx.fillRect(x, api.H - 12, 30, 3);
    }
    ctx.restore();

    // Rooftop neon ledge outline
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    terrain.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Glowing After-Hours Return Chute Landing Pads
    pads.forEach((p) => {
      const blink = Math.floor(t * 5) % 2 === 0;
      const cx = p.x + p.w / 2;

      // Glowing vertical beacon beam
      const beam = ctx.createLinearGradient(0, p.y - 52, 0, p.y);
      beam.addColorStop(0, "rgba(0,0,0,0)");
      beam.addColorStop(1, p.mult === 3 ? "rgba(255, 210, 76, 0.25)" : "rgba(24, 224, 200, 0.22)");
      ctx.fillStyle = beam;
      ctx.fillRect(p.x + 4, p.y - 52, p.w - 8, 52);

      // Steel drop-box chute slot housing
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(p.x, p.y, p.w, 24);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(p.x + 8, p.y + 8, p.w - 16, 10);

      // Top illuminated landing bar
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 3, p.w + 4, 6);

      // Blinking runway corner lights
      ctx.fillStyle = blink ? "#ffffff" : p.color;
      ctx.fillRect(p.x - 3, p.y - 7, 5, 5);
      ctx.fillRect(p.x + p.w - 2, p.y - 7, 5, 5);

      // Label plate
      ctx.fillStyle = "#090c1f";
      ctx.fillRect(cx - 42, p.y + 25, 84, 15);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 42, p.y + 25, 84, 15);
      ctx.fillStyle = p.color;
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(p.label, cx, p.y + 36);
    });
  }

  function drawVcrLander(ctx, api, t) {
    if (!vcr || state === "crashed") return;

    ctx.save();
    ctx.translate(vcr.x, vcr.y + (state === "landed" ? vcr.chuteSlide * 4 : 0));
    ctx.rotate(vcr.angle);

    // Main Thruster Flame (blue inner core + amber outer cone)
    if (vcr.thrusting) {
      const fl = 18 + Math.sin(t * 55) * 7;
      ctx.fillStyle = "#ff7b00";
      ctx.beginPath();
      ctx.moveTo(-11, 12);
      ctx.lineTo(11, 12);
      ctx.lineTo(0, 14 + fl);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(6, 12);
      ctx.lineTo(0, 12 + fl * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-3, 12);
      ctx.lineTo(3, 12);
      ctx.lineTo(0, 12 + fl * 0.32);
      ctx.closePath();
      ctx.fill();
    }

    // Side RCS puff flames
    if (vcr.sideLeft) {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(-22, -2);
      ctx.lineTo(-34 - Math.random() * 6, 0);
      ctx.lineTo(-22, 4);
      ctx.closePath();
      ctx.fill();
    }
    if (vcr.sideRight) {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.lineTo(34 + Math.random() * 6, 0);
      ctx.lineTo(22, 4);
      ctx.closePath();
      ctx.fill();
    }

    // Landing struts / rubber VCR feet
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(-20, LANDER_FOOT_Y);
    ctx.moveTo(14, 10);
    ctx.lineTo(20, LANDER_FOOT_Y);
    ctx.stroke();
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(-24, LANDER_FOOT_Y - 3, 9, 4);
    ctx.fillRect(15, LANDER_FOOT_Y - 3, 9, 4);

    // Main Thruster Nozzle
    ctx.fillStyle = "#475569";
    ctx.fillRect(-8, 10, 16, 5);

    // Chunky 16-Bit 1994 VCR Deck Chassis
    ctx.fillStyle = "#1e2433";
    ctx.fillRect(-23, -12, 46, 23);
    // Metallic top bevel
    ctx.fillStyle = "#475569";
    ctx.fillRect(-22, -11, 44, 4);
    // Dark faceplate
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-20, -6, 40, 14);
    // Border outline
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-23, -12, 46, 23);

    // Tape loading slot (left side)
    ctx.fillStyle = "#334155";
    ctx.fillRect(-18, -4, 20, 6);
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(-16, -2, 16, 2);

    // Blinking "12:00" green VCR digital clock (right side)
    ctx.fillStyle = "#052e16";
    ctx.fillRect(5, -5, 14, 8);
    if (Math.floor(t * 2.5) % 2 === 0) {
      ctx.fillStyle = "#4ef2b8";
      ctx.font = "bold 7px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("12:00", 12, 1);
    }

    // Yellow "RENTAL" stripe + tiny red power LED
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(-18, 4, 20, 2);
    ctx.fillStyle = vcr.fuel < 20 && Math.floor(t * 10) % 2 === 0 ? "#ff4d6d" : "#22c55e";
    ctx.fillRect(15, 4, 3, 3);

    ctx.restore();
  }

  function drawHudBar(ctx, api, t) {
    // Top Telemetry Strip (0..62)
    const hudGrad = ctx.createLinearGradient(0, 0, 0, 62);
    hudGrad.addColorStop(0, "#191c33");
    hudGrad.addColorStop(1, "#0d1021");
    ctx.fillStyle = hudGrad;
    ctx.fillRect(0, 0, api.W, 62);
    ctx.fillStyle = "#18e0c8";
    ctx.fillRect(0, 60, api.W, 2);

    const vy = vcr ? Math.round(vcr.vy) : 0;
    const vx = vcr ? Math.round(Math.abs(vcr.vx)) : 0;
    const isSafe = vy <= SAFE_VY && vx <= SAFE_VX && (!vcr || Math.abs(vcr.angle) <= SAFE_ANGLE);
    const fuelPct = vcr ? vcr.fuel / vcr.maxFuel : 0;

    // 1. Velocity Gauge (Left)
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText("DESCENT VELOCITY", 16, 17);

    // Speed bar
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(16, 22, 150, 14);
    const vyRatio = Math.max(0, Math.min(1, Math.max(0, vy) / 120));
    ctx.fillStyle = isSafe ? "#4ef2b8" : "#ff4d6d";
    ctx.fillRect(18, 24, 146 * vyRatio, 10);
    // Safe threshold tick line
    const safeTickX = 18 + 146 * (SAFE_VY / 120);
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(safeTickX, 21, 2, 16);
    ctx.strokeStyle = "#475569";
    ctx.strokeRect(16, 22, 150, 14);

    const flashDanger = !isSafe && Math.floor(t * 10) % 2 === 0;
    ctx.fillStyle = isSafe ? "#4ef2b8" : (flashDanger ? "#ffffff" : "#ff4d6d");
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(isSafe ? `SAFE SPEED (${vy})` : `TOO FAST! (${vy})`, 16, 52);

    // 2. Fuel Meter (Center-Left)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText("THRUSTER FUEL", 210, 17);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(210, 22, 160, 14);
    const fuelColor = fuelPct > 0.45 ? "#4ef2b8" : fuelPct > 0.2 ? "#ffd24c" : "#ff4d6d";
    ctx.fillStyle = fuelColor;
    ctx.fillRect(212, 24, 156 * fuelPct, 10);
    ctx.strokeStyle = "#475569";
    ctx.strokeRect(210, 22, 160, 14);
    ctx.fillStyle = fuelColor;
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillText(`${Math.round(vcr ? vcr.fuel : 0)}% FUEL`, 210, 52);

    // 3. Wind & Drop Info (Center-Right)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText("PARKING LOT WIND", 412, 17);
    ctx.fillStyle = wind === 0 ? "#18e0c8" : "#ff9f1c";
    ctx.font = "bold 14px Consolas, monospace";
    const windStr = wind === 0 ? "CALM" : (wind > 0 ? `EAST >> ${Math.round(wind)}` : `<< WEST ${Math.round(Math.abs(wind))}`);
    ctx.fillText(windStr, 412, 36);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px Consolas, monospace";
    ctx.fillText(`H-SPD: ${vx}  WAVE ${api.getWave()}`, 412, 52);

    // 4. Mini Timber Drop-Box Spotter (Far Right)
    ctx.fillStyle = "#111827";
    ctx.fillRect(674, 6, 70, 48);
    ctx.strokeStyle = isSafe ? "#4ef2b8" : "#ff4d6d";
    ctx.strokeRect(674, 6, 70, 48);
    api.drawSprite(api.imgs.timber, 709, 52, 42, false, isSafe ? 0 : Math.sin(t * 20) * 0.08);
  }

  function draw(ctx, api) {
    const t = api.getTime();
    drawSkyAndFacade(ctx, api, t);

    // Floating Bonus Rewind Tape
    if (bonusTape && !bonusTape.collected) {
      const by = bonusTape.y + Math.sin(bonusTape.phase) * 6;
      ctx.fillStyle = "rgba(255, 210, 76, 0.22)";
      ctx.beginPath();
      ctx.arc(bonusTape.x, by, 18, 0, Math.PI * 2);
      ctx.fill();
      api.drawSprite(api.imgs.vhsRewind, bonusTape.x, by + 13, 28, false, Math.sin(t * 4) * 0.14);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("+FUEL", bonusTape.x, by - 16);
    }

    // Subtle vertical alignment guide line when VCR is close above a pad
    if (vcr && state === "flying") {
      const pad = findPadUnder(vcr.x - LANDER_HALF_W + 4, vcr.x + LANDER_HALF_W - 4);
      if (pad && vcr.y < pad.y - 25) {
        ctx.save();
        ctx.strokeStyle = pad.color;
        ctx.globalAlpha = 0.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(vcr.x, vcr.y + LANDER_FOOT_Y);
        ctx.lineTo(vcr.x, pad.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawVcrLander(ctx, api, t);

    // Crash Debris
    if (state === "crashed") {
      crashDebris.forEach((d) => {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.fillStyle = d.color;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.restore();
      });
    }

    // Soft Landing celebration glow
    if (state === "landed" && landedPad) {
      ctx.fillStyle = "rgba(78, 242, 184, 0.2)";
      ctx.fillRect(landedPad.x, landedPad.y - 60, landedPad.w, 60);
    }

    drawHudBar(ctx, api, t);
  }

  function onKeyDown() {
    // Continuous thrust/steer handled smoothly in update via api.input
  }

  function onPointerDown(x, y, api) {
    if (!vcr || state !== "flying") return;
    // Tap fires a crisp thrust pulse and steers toward tap X relative to the VCR
    tapPulseTimer = 0.28;
    const dx = x - vcr.x;
    if (Math.abs(dx) < 32) tapSteerDir = 0;
    else tapSteerDir = dx < 0 ? -1 : 1;
    api.sfx.step();
  }

  return {
    hint: "Desktop: Up/Space Thrust, Left/Right Steer | Mobile/Tablet: D-Pad + ACTION or Tap Sky to Pulse-Thrust!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
