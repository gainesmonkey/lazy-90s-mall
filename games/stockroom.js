// CABINET #02: STOCKROOM SHELF CLIMB (16-Bit Donkey Kong Tribute)
// Climb multi-tier steel stockroom girders and yellow ladders to grab the glowing Golden VHS New Release
// while dodging rolling VHS reels tossed by the Angry Mall Manager!

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.stockroom = (function () {
  const GRAVITY = 1080;
  const MOVE_SPEED = 175;
  const CLIMB_SPEED = 135;
  const JUMP_VEL = -305;

  // 6 Platforms: 0 (Ground) -> 1 -> 2 -> 3 -> 4 (Manager) -> 5 (Goal Shelf)
  // Slopes match reel roll directions cleanly!
  const FLOORS = [
    { x1: 34, x2: 726, y1: 440, y2: 430, rollDir: -1 }, // 0: Ground (rolls left to Rewind Bin)
    { x1: 56, x2: 668, y1: 350, y2: 366, rollDir: 1 },  // 1: Rolls right
    { x1: 92, x2: 704, y1: 292, y2: 276, rollDir: -1 }, // 2: Rolls left
    { x1: 56, x2: 668, y1: 198, y2: 214, rollDir: 1 },  // 3: Rolls right
    { x1: 92, x2: 704, y1: 142, y2: 126, rollDir: -1 }, // 4: Manager platform (rolls left)
    { x1: 312, x2: 468, y1: 76, y2: 76, rollDir: 0 },   // 5: VIP Golden VHS Goal Shelf
  ];

  // Climbable yellow steel ladders connecting floor `from` to floor `to`
  const LADDERS = [
    { x: 604, from: 0, to: 1 },
    { x: 292, from: 0, to: 1 },
    { x: 146, from: 1, to: 2 },
    { x: 468, from: 1, to: 2 },
    { x: 604, from: 2, to: 3 },
    { x: 292, from: 2, to: 3 },
    { x: 146, from: 3, to: 4 },
    { x: 492, from: 3, to: 4 },
    { x: 390, from: 4, to: 5 }, // Goal ladder
  ];

  const MANAGER_X = 646;
  const GOAL_X = 390;
  const REWIND_BIN_X = 56;

  // State
  let player = null;
  let reels = [];
  let bonusItem = null;
  let managerTimer = 1.4;
  let managerThrowAnim = 0;
  let touchGoal = null;
  let touchTimer = 0;
  let dustTimer = 0;
  let waveBannerTimer = 0;

  function floorY(floorIdx, x) {
    const f = FLOORS[floorIdx];
    const t = Math.max(0, Math.min(1, (x - f.x1) / Math.max(1, f.x2 - f.x1)));
    return f.y1 + (f.y2 - f.y1) * t;
  }

  function resetPlayer() {
    player = {
      x: 130,
      y: floorY(0, 130),
      vx: 0,
      vy: 0,
      floor: 0,
      facing: 1,
      grounded: true,
      climbing: false,
      ladderIdx: -1,
      invuln: 1.1,
      walkPhase: 0,
    };
    touchGoal = null;
    touchTimer = 0;
  }

  function spawnBonus() {
    const fIdx = 1 + Math.floor(Math.random() * 3);
    const f = FLOORS[fIdx];
    const x = f.x1 + 90 + Math.random() * (f.x2 - f.x1 - 180);
    bonusItem = {
      x,
      floor: fIdx,
      y: floorY(fIdx, x) - 18,
      active: true,
    };
  }

  function init(api) {
    resetPlayer();
    reels = [];
    managerTimer = 0.9;
    managerThrowAnim = 0;
    waveBannerTimer = 0;
    spawnBonus();
  }

  function spawnReel(api) {
    const w = api.getWave();
    const turbo = w >= 2 && Math.random() < Math.min(0.45, 0.14 + w * 0.06);
    const baseSpeed = 128 + Math.min(95, (w - 1) * 16);
    reels.push({
      x: MANAGER_X - 30,
      y: floorY(4, MANAGER_X - 30) - 12,
      floor: 4,
      dir: -1,
      speed: turbo ? baseSpeed * 1.28 : baseSpeed,
      state: "roll", // "roll" | "fall" | "ladder"
      vy: 0,
      angle: 0,
      turbo,
      ladderCooldown: 0.4,
      jumpedOver: false,
    });
    managerThrowAnim = 0.32;
    api.sfx.slide();
    api.spawnParticles(MANAGER_X - 28, floorY(4, MANAGER_X - 28) - 24, turbo ? "#18e0c8" : "#ff9f1c", 6);
  }

  function findNearbyLadder(px, py, wantDir) {
    // wantDir: -1 for UP, +1 for DOWN
    for (let i = 0; i < LADDERS.length; i++) {
      const lad = LADDERS[i];
      if (Math.abs(px - lad.x) > 22) continue;
      const botY = floorY(lad.from, lad.x);
      const topY = floorY(lad.to, lad.x);
      if (wantDir < 0 && py <= botY + 10 && py > topY + 4) {
        return i;
      }
      if (wantDir > 0 && py >= topY - 10 && py < botY - 4) {
        return i;
      }
    }
    return -1;
  }

  let jumpBuffer = 0;

  function tryJump(api) {
    if (!player || player.climbing) return;
    if (!player.grounded) {
      jumpBuffer = 0.16;
      return;
    }
    player.grounded = false;
    player.vy = JUMP_VEL;
    jumpBuffer = 0;
    api.sfx.jump();
    api.spawnParticles(player.x, player.y, "#ffd24c", 7);
  }

  function update(dt, api) {
    if (!player) init(api);
    if (jumpBuffer > 0) {
      jumpBuffer -= dt;
      if (player.grounded && !player.climbing) tryJump(api);
    }
    if (api.input.action && player.grounded && !player.climbing) {
      tryJump(api);
    }
    if (player.invuln > 0) player.invuln -= dt;
    if (managerThrowAnim > 0) managerThrowAnim -= dt;
    if (waveBannerTimer > 0) waveBannerTimer -= dt;
    if (dustTimer > 0) dustTimer -= dt;

    // Input resolution (keyboard/D-pad takes priority over touch tap goal)
    let moveX = 0;
    let moveY = 0;
    const inp = api.input;
    const hasManual = inp.left || inp.right || inp.up || inp.down;
    if (hasManual) {
      touchGoal = null;
      if (inp.left) moveX -= 1;
      if (inp.right) moveX += 1;
      if (inp.up) moveY -= 1;
      if (inp.down) moveY += 1;
    } else if (touchGoal) {
      touchTimer -= dt;
      if (touchTimer <= 0) {
        touchGoal = null;
      } else {
        const dx = touchGoal.x - player.x;
        const dy = touchGoal.y - (player.y - 20);
        if (touchGoal.climb && Math.abs(dy) > 12) {
          if (Math.abs(dx) > 10 && !player.climbing) moveX = dx > 0 ? 1 : -1;
          else moveY = dy < 0 ? -1 : 1;
        } else if (Math.abs(dx) > 10) {
          moveX = dx > 0 ? 1 : -1;
        } else {
          touchGoal = null;
        }
      }
    }

    // Player movement & ladder climbing
    if (player.climbing) {
      const lad = LADDERS[player.ladderIdx];
      const botY = floorY(lad.from, lad.x);
      const topY = floorY(lad.to, lad.x);
      player.x += (lad.x - player.x) * Math.min(1, dt * 18);

      if (moveY !== 0) {
        player.y += moveY * CLIMB_SPEED * dt;
        player.walkPhase += dt * 14;
      }

      if (player.y <= topY) {
        player.y = topY;
        player.floor = lad.to;
        player.climbing = false;
        player.grounded = true;
        player.ladderIdx = -1;
        player.vy = 0;
      } else if (player.y >= botY) {
        player.y = botY;
        player.floor = lad.from;
        player.climbing = false;
        player.grounded = true;
        player.ladderIdx = -1;
        player.vy = 0;
      } else if (moveX !== 0 && (Math.abs(player.y - topY) < 12 || Math.abs(player.y - botY) < 12)) {
        // Allow stepping cleanly off near top or bottom of ladder
        const snapFloor = Math.abs(player.y - topY) < Math.abs(player.y - botY) ? lad.to : lad.from;
        player.floor = snapFloor;
        player.y = floorY(snapFloor, player.x);
        player.climbing = false;
        player.grounded = true;
        player.ladderIdx = -1;
      }
    } else {
      // Check ladder grab if grounded (or near floor)
      if (moveY !== 0 && player.grounded) {
        const ladIdx = findNearbyLadder(player.x, player.y, moveY);
        if (ladIdx !== -1) {
          player.climbing = true;
          player.ladderIdx = ladIdx;
          player.grounded = false;
          player.vx = 0;
          player.vy = 0;
          player.x = LADDERS[ladIdx].x;
        }
      }

      if (!player.climbing) {
        player.vx = moveX * MOVE_SPEED;
        if (moveX !== 0) {
          player.facing = moveX > 0 ? 1 : -1;
          player.walkPhase += dt * 13;
        }
        player.x += player.vx * dt;

        const curFloor = FLOORS[player.floor];
        // Clamp to playfield walls
        player.x = Math.max(42, Math.min(api.W - 42, player.x));

        if (player.grounded) {
          // Check if walked off girder edge
          if (player.x < curFloor.x1 - 8 || player.x > curFloor.x2 + 8) {
            player.grounded = false;
            player.vy = 0;
          } else {
            player.y = floorY(player.floor, player.x);
          }
        } else {
          const prevY = player.y;
          player.vy += GRAVITY * dt;
          player.y += player.vy * dt;

          // Land ONLY on current floor or lower girders (classic Donkey Kong: ladders are the only way UP!)
          if (player.vy >= 0) {
            for (let fi = player.floor; fi >= 0; fi--) {
              const f = FLOORS[fi];
              if (player.x >= f.x1 - 8 && player.x <= f.x2 + 8) {
                const gy = floorY(fi, player.x);
                if (prevY <= gy + 10 && player.y >= gy) {
                  player.y = gy;
                  player.vy = 0;
                  player.grounded = true;
                  player.floor = fi;
                  break;
                }
              }
            }
          }

          // Safety clamp to ground floor
          if (player.y > floorY(0, player.x)) {
            player.y = floorY(0, player.x);
            player.vy = 0;
            player.grounded = true;
            player.floor = 0;
          }
        }
      }
    }

    // Manager spawns rolling VHS reels
    managerTimer -= dt;
    if (managerTimer <= 0) {
      spawnReel(api);
      const w = api.getWave();
      const baseInterval = Math.max(1.15, 2.45 - (w - 1) * 0.22);
      managerTimer = baseInterval * (0.82 + Math.random() * 0.36);
    }

    // Update rolling reels
    for (let i = reels.length - 1; i >= 0; i--) {
      const r = reels[i];
      if (r.ladderCooldown > 0) r.ladderCooldown -= dt;

      if (r.state === "roll") {
        const f = FLOORS[r.floor];
        r.x += r.dir * r.speed * dt;
        r.angle += r.dir * (r.speed / 12) * dt;
        r.y = floorY(r.floor, r.x) - 12;

        // Chance to roll down a ladder (never on floor 0 or goal shelf)
        if (r.floor > 0 && r.ladderCooldown <= 0) {
          for (let li = 0; li < LADDERS.length; li++) {
            const lad = LADDERS[li];
            if (lad.to === r.floor && Math.abs(r.x - lad.x) < 6) {
              const dropChance = r.turbo ? 0.34 : 0.2;
              r.ladderCooldown = 0.65;
              if (Math.random() < dropChance) {
                r.state = "ladder";
                r.x = lad.x;
                r.targetFloor = lad.from;
                r.vy = 135 + api.getWave() * 10;
                break;
              }
            }
          }
        }

        // Check edge drop-off
        if (r.state === "roll") {
          if (r.floor === 0 && r.x <= REWIND_BIN_X + 6) {
            api.spawnParticles(REWIND_BIN_X + 8, floorY(0, REWIND_BIN_X) - 14, "#18e0c8", 8);
            reels.splice(i, 1);
            continue;
          }
          if ((r.dir < 0 && r.x < f.x1 - 6) || (r.dir > 0 && r.x > f.x2 + 6)) {
            if (r.floor > 0) {
              r.state = "fall";
              r.vy = 40;
            } else {
              reels.splice(i, 1);
              continue;
            }
          }
        }
      } else if (r.state === "ladder") {
        r.y += r.vy * dt;
        r.angle += 9 * dt;
        const destY = floorY(r.targetFloor, r.x) - 12;
        if (r.y >= destY) {
          r.y = destY;
          r.floor = r.targetFloor;
          r.dir = FLOORS[r.floor].rollDir;
          r.state = "roll";
          r.jumpedOver = false;
        }
      } else if (r.state === "fall") {
        r.vy += GRAVITY * 0.85 * dt;
        r.y += r.vy * dt;
        r.x += r.dir * 26 * dt;
        r.angle += r.dir * 10 * dt;
        const nextFloor = Math.max(0, r.floor - 1);
        const destY = floorY(nextFloor, r.x) - 12;
        if (r.y >= destY) {
          r.y = destY;
          r.floor = nextFloor;
          r.dir = FLOORS[r.floor].rollDir;
          r.state = "roll";
          r.vy = 0;
          r.jumpedOver = false;
          api.spawnParticles(r.x, r.y + 10, "#ffd24c", 4);
        }
      }

      // Jump-over bonus check!
      if (
        !r.jumpedOver &&
        !player.grounded &&
        !player.climbing &&
        player.floor === r.floor &&
        Math.abs(player.x - r.x) < 16 &&
        player.y < r.y - 6 &&
        player.y > r.y - 66
      ) {
        r.jumpedOver = true;
        api.addScore(100);
        api.sfx.bonus();
        api.addPopup(player.x, player.y - 44, "+100 JUMP OVER!", "#ffd24c");
        api.spawnParticles(player.x, player.y - 12, "#ffd24c", 10);
      }

      // Collision check with Timber
      if (player.invuln <= 0) {
        const px = player.x;
        const py = player.y - 18;
        const dx = px - r.x;
        const dy = py - r.y;
        if (dx * dx + dy * dy < 19 * 19) {
          reels = [];
          resetPlayer();
          managerTimer = 1.25;
          api.spawnParticles(px, py, "#ff4d6d", 16);
          api.loseLife("BONKED BY VHS REEL!");
          return;
        }
      }
    }

    // Bonus coupon pickup
    if (bonusItem && bonusItem.active) {
      const dx = player.x - bonusItem.x;
      const dy = (player.y - 20) - bonusItem.y;
      if (dx * dx + dy * dy < 26 * 26) {
        bonusItem.active = false;
        api.addScore(200);
        api.sfx.bonus();
        api.addPopup(bonusItem.x, bonusItem.y - 16, "+200 FREE RENTAL!", "#4ef2b8");
        api.spawnParticles(bonusItem.x, bonusItem.y, "#4ef2b8", 14);
      }
    }

    // Manager contact guard on Floor 4
    if (player.invuln <= 0 && player.floor === 4 && Math.abs(player.x - MANAGER_X) < 28 && Math.abs(player.y - floorY(4, MANAGER_X)) < 26) {
      reels = [];
      resetPlayer();
      managerTimer = 1.2;
      api.loseLife("CAUGHT BY THE MANAGER!");
      return;
    }

    // Victory: Reach Golden VHS on Top Shelf (Floor 5)
    if (player.floor === 5 && !player.climbing && Math.abs(player.x - GOAL_X) < 58) {
      const w = api.getWave();
      const pts = 500 + (w - 1) * 100;
      api.addScore(pts);
      api.setWave(w + 1);
      api.sfx.wave();
      api.addPopup(GOAL_X, 54, `+${pts} GOLDEN VHS! WAVE ${w + 1}`, "#ffd24c");
      api.spawnParticles(GOAL_X, 60, "#ffd24c", 26);
      api.spawnParticles(GOAL_X, 60, "#18e0c8", 16);
      reels = [];
      resetPlayer();
      spawnBonus();
      managerTimer = 1.1;
      waveBannerTimer = 1.6;
    }
  }

  function drawGirder(ctx, f) {
    const steps = Math.max(8, Math.floor((f.x2 - f.x1) / 22));
    const dx = (f.x2 - f.x1) / steps;

    // Shadow under girder
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(f.x1, f.y1 + 9);
    ctx.lineTo(f.x2, f.y2 + 9);
    ctx.stroke();

    // Top flange
    ctx.strokeStyle = "#d93b58";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x1, f.y1 + 2);
    ctx.lineTo(f.x2, f.y2 + 2);
    ctx.stroke();

    // Specular highlight
    ctx.strokeStyle = "#ff8fa3";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.x1 + 2, f.y1 + 0.5);
    ctx.lineTo(f.x2 - 2, f.y2 + 0.5);
    ctx.stroke();

    // Bottom flange
    ctx.strokeStyle = "#8a1c33";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x1, f.y1 + 12);
    ctx.lineTo(f.x2, f.y2 + 12);
    ctx.stroke();

    // Dark steel core
    ctx.strokeStyle = "#3a1020";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(f.x1, f.y1 + 7);
    ctx.lineTo(f.x2, f.y2 + 7);
    ctx.stroke();

    // Zigzag truss struts + rivets
    ctx.strokeStyle = "#e8546e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let s = 0; s < steps; s++) {
      const xa = f.x1 + s * dx;
      const xb = xa + dx;
      const ya = f.y1 + ((f.y2 - f.y1) * s) / steps;
      const yb = f.y1 + ((f.y2 - f.y1) * (s + 1)) / steps;
      if (s % 2 === 0) {
        ctx.moveTo(xa, ya + 3);
        ctx.lineTo(xb, yb + 11);
      } else {
        ctx.moveTo(xa, ya + 11);
        ctx.lineTo(xb, yb + 3);
      }
    }
    ctx.stroke();

    // Rivets
    ctx.fillStyle = "#ffd24c";
    for (let s = 0; s <= steps; s += 2) {
      const rx = f.x1 + s * dx;
      const ry = f.y1 + ((f.y2 - f.y1) * s) / steps;
      ctx.fillRect(rx - 1, ry + 1, 2, 2);
    }
  }

  function drawLadder(ctx, lad, isGoal) {
    const topY = floorY(lad.to, lad.x);
    const botY = floorY(lad.from, lad.x);
    const halfW = 10;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(lad.x - halfW + 2, topY, 3, botY - topY);
    ctx.fillRect(lad.x + halfW - 1, topY, 3, botY - topY);

    // Side rails
    ctx.fillStyle = isGoal ? "#ffe066" : "#f5b82e";
    ctx.fillRect(lad.x - halfW, topY, 3, botY - topY);
    ctx.fillRect(lad.x + halfW - 3, topY, 3, botY - topY);
    ctx.fillStyle = "#fff3b0";
    ctx.fillRect(lad.x - halfW, topY, 1, botY - topY);
    ctx.fillRect(lad.x + halfW - 3, topY, 1, botY - topY);

    // Rungs
    for (let ry = topY + 8; ry < botY - 4; ry += 11) {
      ctx.fillStyle = "#9c6615";
      ctx.fillRect(lad.x - halfW + 2, ry + 1, halfW * 2 - 4, 3);
      ctx.fillStyle = isGoal ? "#fff099" : "#ffd24c";
      ctx.fillRect(lad.x - halfW + 2, ry, halfW * 2 - 4, 2);
    }
  }

  function drawBackdrop(ctx, api, t) {
    // Deep warehouse gradient
    const bg = ctx.createLinearGradient(0, 0, 0, api.H);
    bg.addColorStop(0, "#10162c");
    bg.addColorStop(0.5, "#151d36");
    bg.addColorStop(1, "#0b0f1f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, api.W, api.H);

    // Subtle cinder-block warehouse wall pattern
    ctx.strokeStyle = "rgba(80, 105, 165, 0.12)";
    ctx.lineWidth = 1;
    for (let row = 0; row < 16; row++) {
      const y = row * 28;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(api.W, y);
      ctx.stroke();
      const offset = (row % 2) * 32;
      for (let x = offset; x < api.W; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 28);
        ctx.stroke();
      }
    }

    // Overhead fluorescent light fixtures with light cones
    [170, 380, 590].forEach((lx) => {
      const cone = ctx.createRadialGradient(lx, 18, 6, lx, 110, 160);
      cone.addColorStop(0, "rgba(180, 240, 255, 0.14)");
      cone.addColorStop(1, "rgba(180, 240, 255, 0)");
      ctx.fillStyle = cone;
      ctx.fillRect(lx - 150, 0, 300, 260);
      ctx.fillStyle = "#2b3759";
      ctx.fillRect(lx - 42, 4, 84, 8);
      ctx.fillStyle = "#c8f7ff";
      ctx.fillRect(lx - 36, 9, 72, 3);
    });

    // Background silhouette warehouse racking & VHS shipping cartons
    ctx.fillStyle = "rgba(8, 12, 26, 0.55)";
    for (let bx = 24; bx < api.W - 24; bx += 126) {
      ctx.fillRect(bx, 180, 82, 250);
      ctx.fillStyle = "rgba(42, 54, 88, 0.25)";
      ctx.fillRect(bx + 8, 224, 28, 22);
      ctx.fillRect(bx + 42, 220, 32, 26);
      ctx.fillRect(bx + 12, 308, 34, 24);
      ctx.fillStyle = "rgba(8, 12, 26, 0.55)";
    }

    // Retro Stockroom wall sign
    ctx.fillStyle = "#1d2642";
    ctx.fillRect(36, 28, 184, 34);
    ctx.strokeStyle = "#ffd24c";
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 28, 184, 34);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("STOCKROOM - EMPLOYEES ONLY", 128, 43);
    ctx.fillStyle = "#18e0c8";
    ctx.font = "10px Consolas, monospace";
    ctx.fillText("TUESDAY NEW RELEASES UP TOP", 128, 56);

    // Caution stripe floor apron
    for (let sx = 0; sx < api.W; sx += 24) {
      ctx.fillStyle = (sx / 24) % 2 === 0 ? "#2c2416" : "#151828";
      ctx.fillRect(sx, 446, 24, 14);
    }

    // Rewind Return Bin at bottom-left
    const binY = floorY(0, REWIND_BIN_X);
    ctx.fillStyle = "#16263d";
    ctx.fillRect(28, binY - 34, 52, 34);
    ctx.strokeStyle = "#18e0c8";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, binY - 34, 52, 34);
    ctx.fillStyle = Math.floor(t * 4) % 2 === 0 ? "#18e0c8" : "#4ef2b8";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("REWIND", 54, binY - 19);
    ctx.fillText("BIN", 54, binY - 8);
  }

  function draw(ctx, api) {
    const t = api.getTime();
    drawBackdrop(ctx, api, t);

    // Draw Ladders behind girders
    LADDERS.forEach((lad) => drawLadder(ctx, lad, lad.to === 5));

    // Draw Girders
    FLOORS.forEach((f) => drawGirder(ctx, f));

    // Draw Glowing Golden VHS New Release on Top Shelf (Floor 5)
    const goalY = floorY(5, GOAL_X);
    const pulse = 0.65 + 0.35 * Math.sin(t * 6);
    const aura = ctx.createRadialGradient(GOAL_X, goalY - 22, 4, GOAL_X, goalY - 22, 44);
    aura.addColorStop(0, `rgba(255, 218, 80, ${0.55 * pulse})`);
    aura.addColorStop(1, "rgba(255, 218, 80, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(GOAL_X, goalY - 22, 44, 0, Math.PI * 2);
    ctx.fill();

    // Pedestal + Golden VHS
    ctx.fillStyle = "#b88418";
    ctx.fillRect(GOAL_X - 24, goalY - 6, 48, 6);
    ctx.fillStyle = "#ffd24c";
    ctx.fillRect(GOAL_X - 22, goalY - 8, 44, 3);
    const bob = Math.sin(t * 5) * 3;
    ctx.save();
    ctx.fillStyle = "#ffd24c";
    ctx.strokeStyle = "#fff5b8";
    ctx.lineWidth = 2;
    ctx.fillRect(GOAL_X - 18, goalY - 32 + bob, 36, 20);
    ctx.strokeRect(GOAL_X - 18, goalY - 32 + bob, 36, 20);
    ctx.fillStyle = "#2b1c04";
    ctx.fillRect(GOAL_X - 13, goalY - 28 + bob, 9, 9);
    ctx.fillRect(GOAL_X + 4, goalY - 28 + bob, 9, 9);
    ctx.fillStyle = "#fff5b8";
    ctx.fillRect(GOAL_X - 10, goalY - 25 + bob, 3, 3);
    ctx.fillRect(GOAL_X + 7, goalY - 25 + bob, 3, 3);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("GOLDEN VHS", GOAL_X, goalY - 40 + bob);
    ctx.restore();

    // Bonus Free Rental Coupon
    if (bonusItem && bonusItem.active) {
      const by = bonusItem.y + Math.sin(t * 7) * 3;
      ctx.fillStyle = "#4ef2b8";
      ctx.fillRect(bonusItem.x - 13, by - 8, 26, 16);
      ctx.strokeStyle = "#0a1c1a";
      ctx.lineWidth = 2;
      ctx.strokeRect(bonusItem.x - 13, by - 8, 26, 16);
      ctx.fillStyle = "#0a1c1a";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("FREE", bonusItem.x, by + 3);
    }

    // Angry Mall Manager + Stacked Tape Pile on Floor 4 Right
    const manY = floorY(4, MANAGER_X);
    // Stack of tapes behind manager
    for (let s = 0; s < 3; s++) {
      api.drawSprite(api.imgs.vhsRewind, MANAGER_X + 34, manY - s * 10, 18);
    }
    const manTilt = managerThrowAnim > 0 ? -0.22 : Math.sin(t * 5) * 0.05;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(MANAGER_X, manY - 1, 18, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    api.drawSprite(api.imgs.dad, MANAGER_X, manY + 2, 54, true, manTilt);
    // Manager badge + angry brow cue
    ctx.fillStyle = "#ff4d6d";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(managerThrowAnim > 0 ? "HEY!!" : "MGR", MANAGER_X, manY - 56);

    // Rolling VHS Reels
    reels.forEach((r) => {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(r.x, r.y + 11, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (r.turbo) {
        ctx.strokeStyle = "#18e0c8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
      api.drawSprite(api.imgs.vhsRewind, r.x, r.y + 11, 22, false, r.angle);
    });

    // Timber (Player)
    if (player) {
      const blink = player.invuln > 0 && Math.floor(t * 18) % 2 === 0;
      if (!blink) {
        const stepBob = player.grounded && Math.abs(player.vx) > 5 ? Math.abs(Math.sin(player.walkPhase)) * -3 : 0;
        const climbWiggle = player.climbing ? Math.sin(player.walkPhase) * 0.12 : 0;
        const jumpTilt = !player.grounded && !player.climbing ? player.facing * 0.1 : 0;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(player.x, player.y, 16, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        api.drawSprite(
          api.imgs.timber,
          player.x,
          player.y + 2 + stepBob,
          48,
          player.facing < 0,
          climbWiggle + jumpTilt
        );
      }
    }

    // Mini top-right Wave Goal HUD
    ctx.fillStyle = "rgba(10, 14, 30, 0.72)";
    ctx.fillRect(api.W - 188, 12, 174, 24);
    ctx.strokeStyle = "#4b5d8f";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(api.W - 188, 12, 174, 24);
    ctx.fillStyle = "#ffd24c";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`WAVE ${api.getWave()} - GRAB TOP VHS!`, api.W - 101, 28);
  }

  function onKeyDown(key, api) {
    if (key === " " || key === "Enter") {
      tryJump(api);
    } else if ((key === "ArrowUp" || key === "w" || key === "W") && player && !player.climbing) {
      if (findNearbyLadder(player.x, player.y, -1) === -1) {
        tryJump(api);
      }
    }
  }

  function onPointerDown(x, y, api) {
    if (!player) return;
    const dx = x - player.x;
    const dy = y - (player.y - 22);
    // Tap clearly above Timber -> climb if near ladder, otherwise jump!
    if (dy < -42 && Math.abs(dx) < 95) {
      const ladIdx = findNearbyLadder(player.x, player.y, -1);
      if (ladIdx !== -1 || player.climbing) {
        touchGoal = { x: LADDERS[ladIdx !== -1 ? ladIdx : player.ladderIdx].x, y, climb: true };
        touchTimer = 1.1;
      } else {
        tryJump(api);
      }
      return;
    }
    // Tap below Timber near a downward ladder -> climb down
    if (dy > 42 && Math.abs(dx) < 85) {
      const ladIdx = findNearbyLadder(player.x, player.y, 1);
      if (ladIdx !== -1 || player.climbing) {
        touchGoal = { x: LADDERS[ladIdx !== -1 ? ladIdx : player.ladderIdx].x, y, climb: true };
        touchTimer = 1.1;
        return;
      }
    }
    // Otherwise walk toward tap point (and jump if tapping in upper zone on same side while a reel is close)
    touchGoal = { x, y, climb: Math.abs(dy) > 55 };
    touchTimer = 1.1;
  }

  return {
    hint: "Desktop: Arrows/WASD Climb & Walk + Space Jump | Mobile: D-Pad + ACTION or Tap Left/Right/Above Timber!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
