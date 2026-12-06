// CABINET #01: TIMBER'S VIDEO TAPPER (16-Bit Fixed Edition)
// Fixes applied:
// 1. Customers strictly enter from the LEFT doorway (x = 70) and never pop in mid-lane (waits for sprites to load).
// 2. Generous right-dock catch window & forgiving empty-lane tap (-25 pts instead of instant death) for crisp mobile + desktop play.

window.LAZY_GAMES = window.LAZY_GAMES || {};

window.LAZY_GAMES.tapper = (function () {
  const LANES = 4;
  const LANE_Y = [194, 266, 338, 410];
  const LANE_NAMES = ["ACTION", "COMEDY", "HORROR", "SCI-FI"];
  const DOOR_X = 68;
  const COUNTER_LEFT = 84;
  const COUNTER_RIGHT = 626;
  const TIMBER_X = 692;
  const CUST_KEYS = ["teen", "dad", "grunge"];

  let timberLane = 0;
  let timberThrowAnim = 0;
  let timberCatchAnim = 0;
  let customers = [];
  let outgoingTapes = [];
  let returnTapes = [];
  let spawnTimer = 0.6;
  let waveServed = 0;
  let slideCooldown = 0;

  function init() {
    timberLane = 0;
    timberThrowAnim = 0;
    timberCatchAnim = 0;
    customers = [];
    outgoingTapes = [];
    returnTapes = [];
    spawnTimer = 0.5;
    waveServed = 0;
    slideCooldown = 0;
  }

  function slideVhs(api) {
    if (slideCooldown > 0) return;
    slideCooldown = 0.16;
    timberThrowAnim = 0.18;
    outgoingTapes.push({ lane: timberLane, x: COUNTER_RIGHT - 18, speed: 460 });
    api.sfx.slide();
  }

  function spawnCustomer(api) {
    const lane = Math.floor(Math.random() * LANES);
    // Avoid overlapping a customer right in the doorway
    if (customers.some((c) => c.lane === lane && c.x < COUNTER_LEFT + 55)) return;
    const kind = CUST_KEYS[Math.floor(Math.random() * CUST_KEYS.length)];
    customers.push({
      lane,
      kind,
      x: DOOR_X, // ALWAYS starts strictly at the left doorway!
      speed: 40 + api.getWave() * 7 + Math.random() * 12,
      bobOffset: Math.random() * Math.PI * 2,
      served: false, // Once served by a VHS, smoothly slides ALL the way out the left door!
    });
  }

  function update(dt, api) {
    if (!api.isSpritesReady()) return; // Never spawn invisible mid-lane customers before sprites load
    if (timberThrowAnim > 0) timberThrowAnim -= dt;
    if (timberCatchAnim > 0) timberCatchAnim -= dt;
    if (slideCooldown > 0) slideCooldown -= dt;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCustomer(api);
      spawnTimer = Math.max(0.85, 2.2 - api.getWave() * 0.16);
    }

    // Outgoing VHS tapes (Right -> Left)
    for (let i = outgoingTapes.length - 1; i >= 0; i--) {
      const t = outgoingTapes[i];
      t.x -= t.speed * dt;

      let hitIdx = -1;
      let bestX = -1;
      for (let c = 0; c < customers.length; c++) {
        const cust = customers[c];
        if (!cust.served && cust.lane === t.lane && Math.abs(cust.x - t.x) < 30 && cust.x > bestX) {
          bestX = cust.x;
          hitIdx = c;
        }
      }

      if (hitIdx !== -1) {
        const cust = customers[hitIdx];
        outgoingTapes.splice(i, 1);
        cust.served = true; // Smoothly slides out the left door with their VHS - never teleports or regenerates mid-aisle!
        api.sfx.hit();
        api.spawnParticles(cust.x + 12, LANE_Y[cust.lane] - 10, "#18e0c8", 10);
        api.addPopup(cust.x, LANE_Y[cust.lane] - 32, "GOT IT!", "#4ef2b8");
        continue;
      }

      // Forgiving empty-lane miss: bounce off door & lose 25 pts (no cheap instant death!)
      if (t.x < COUNTER_LEFT - 4) {
        outgoingTapes.splice(i, 1);
        api.addScore(-25);
        api.sfx.step();
        api.addPopup(COUNTER_LEFT + 34, LANE_Y[t.lane] - 20, "-25 MISSED", "#ff9f1c");
      }
    }

    // Customers marching Left -> Right from doorway (or sliding smoothly out left door once served!)
    for (let i = customers.length - 1; i >= 0; i--) {
      const c = customers[i];
      if (c.served) {
        c.x -= 310 * dt;
        if (c.x <= DOOR_X) {
          customers.splice(i, 1);
          api.addScore(100);
          waveServed += 1;
          api.addPopup(COUNTER_LEFT + 54, LANE_Y[c.lane] - 28, "+100 RENTED!", "#4ef2b8");
          api.spawnParticles(COUNTER_LEFT + 22, LANE_Y[c.lane] - 12, "#ffd24c", 12);

          if (Math.random() < 0.72) {
            returnTapes.push({
              lane: c.lane,
              x: COUNTER_LEFT + 18,
              speed: 125 + api.getWave() * 14,
              unrewound: Math.random() < 0.5,
            });
          }

          if (waveServed >= 6 + api.getWave() * 2) {
            api.setWave(api.getWave() + 1);
            waveServed = 0;
            api.sfx.wave();
            api.addPopup(api.W / 2, 165, `WAVE ${api.getWave()} - FRIDAY RUSH!`, "#ffd24c");
          }
        }
        continue;
      }

      c.x += c.speed * dt;
      if (c.x >= COUNTER_RIGHT - 16) {
        customers = [];
        outgoingTapes = [];
        returnTapes = [];
        spawnTimer = 1.0;
        api.loseLife("CUSTOMER REACHED TIMBER!");
        return;
      }
    }

    // Returning VHS tapes (Left -> Right) with generous catch zone
    for (let i = returnTapes.length - 1; i >= 0; i--) {
      const r = returnTapes[i];
      r.x += r.speed * dt;
      if (r.x >= COUNTER_RIGHT - 42 && r.x <= COUNTER_RIGHT + 20 && timberLane === r.lane) {
        returnTapes.splice(i, 1);
        timberCatchAnim = 0.22;
        const pts = r.unrewound ? 150 : 50;
        api.addScore(pts);
        api.sfx.bonus();
        api.spawnParticles(COUNTER_RIGHT, LANE_Y[r.lane] - 8, r.unrewound ? "#ff9f1c" : "#ffd24c", r.unrewound ? 16 : 9);
        api.addPopup(COUNTER_RIGHT - 36, LANE_Y[r.lane] - 32, r.unrewound ? "+150 REWOUND!" : "+50 CAUGHT!", r.unrewound ? "#ff9f1c" : "#ffd24c");
      } else if (r.x > COUNTER_RIGHT + 20) {
        returnTapes.splice(i, 1);
        customers = [];
        outgoingTapes = [];
        returnTapes = [];
        spawnTimer = 1.0;
        api.loseLife("DROPPED RETURNED VHS!");
        return;
      }
    }
  }

  function draw(ctx, api) {
    const t = api.getTime();
    if (api.imgs.bg && api.imgs.bg.complete && api.imgs.bg.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(api.imgs.bg, 0, 0, api.W, api.H);
    }
    const shade = ctx.createLinearGradient(0, 145, 0, api.H);
    shade.addColorStop(0, "rgba(10,12,22,0.22)");
    shade.addColorStop(1, "rgba(10,12,22,0.52)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 145, api.W, api.H - 145);

    for (let l = 0; l < LANES; l++) {
      const y = LANE_Y[l];
      const active = l === timberLane;
      if (active) {
        ctx.fillStyle = "rgba(255,210,76,0.14)";
        ctx.fillRect(10, y - 34, api.W - 20, 62);
      }

      // Left Entry Door
      ctx.fillStyle = "#14182a";
      ctx.fillRect(12, y - 28, 66, 48);
      ctx.strokeStyle = active ? "#ffd24c" : "#4b5678";
      ctx.lineWidth = 2;
      ctx.strokeRect(12, y - 28, 66, 48);
      ctx.fillStyle = active ? "#ffd24c" : "#8fb3d9";
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(LANE_NAMES[l], 45, y - 8);
      ctx.fillStyle = "#5c6687";
      ctx.fillText(`DOOR ${l + 1}`, 45, y + 9);

      // Oak Counter
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(COUNTER_LEFT + 3, y + 18, COUNTER_RIGHT - COUNTER_LEFT, 8);
      const grad = ctx.createLinearGradient(0, y - 2, 0, y + 20);
      grad.addColorStop(0, "#d49553");
      grad.addColorStop(0.28, "#a6632d");
      grad.addColorStop(1, "#5c3314");
      ctx.fillStyle = grad;
      ctx.fillRect(COUNTER_LEFT, y - 2, COUNTER_RIGHT - COUNTER_LEFT, 22);
      ctx.fillStyle = "rgba(255,240,200,0.35)";
      ctx.fillRect(COUNTER_LEFT + 2, y, COUNTER_RIGHT - COUNTER_LEFT - 4, 3);
      ctx.fillStyle = "#d9a441";
      ctx.fillRect(COUNTER_RIGHT - 8, y - 3, 10, 24);
      ctx.strokeStyle = "#2b1608";
      ctx.lineWidth = 2;
      ctx.strokeRect(COUNTER_LEFT, y - 2, COUNTER_RIGHT - COUNTER_LEFT, 22);

      // Customers (clipped smoothly so they emerge right out of the doorway!)
      customers.filter((c) => c.lane === l).forEach((c) => {
        const bob = Math.sin(t * 11 + c.bobOffset) * 2.5;
        const tilt = c.served ? -0.22 : 0;
        ctx.save();
        ctx.beginPath();
        ctx.rect(COUNTER_LEFT - 14, y - 80, api.W, 120);
        ctx.clip();
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.beginPath();
        ctx.ellipse(c.x, y + 6, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        api.drawSprite(api.imgs[c.kind], c.x, y + 8 + bob, 66, false, tilt);
        ctx.restore();
      });

      // Outgoing VHS
      outgoingTapes.filter((v) => v.lane === l).forEach((v) => {
        ctx.fillStyle = "rgba(24,224,200,0.35)";
        ctx.fillRect(v.x + 12, y - 9, 24, 6);
        api.drawSprite(api.imgs.vhsFresh, v.x, y + 4, 28);
      });

      // Returning VHS
      returnTapes.filter((r) => r.lane === l).forEach((r) => {
        const wob = r.unrewound ? Math.sin(t * 22) * 0.12 : 0;
        api.drawSprite(r.unrewound ? api.imgs.vhsRewind : api.imgs.vhsFresh, r.x, y + 4, 30, false, wob);
        if (r.unrewound && Math.floor(t * 10) % 2 === 0) {
          ctx.fillStyle = "#ff4d6d";
          ctx.font = "bold 10px Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillText("REWIND!", r.x, y - 24);
        }
      });

      // Timber
      if (active) {
        const idle = Math.sin(t * 6) * 2;
        const lungeX = timberThrowAnim > 0 ? -12 : 0;
        const tilt = timberThrowAnim > 0 ? -0.1 : timberCatchAnim > 0 ? 0.08 : 0;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath();
        ctx.ellipse(TIMBER_X + lungeX, y + 18, 24, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        api.drawSprite(api.imgs.timber, TIMBER_X + lungeX, y + 20 + idle, 78, false, tilt);
      }
    }
  }

  function onKeyDown(key, api) {
    if (key === "ArrowUp" || key === "w" || key === "W") {
      timberLane = (timberLane + LANES - 1) % LANES;
      api.sfx.step();
    } else if (key === "ArrowDown" || key === "s" || key === "S") {
      timberLane = (timberLane + 1) % LANES;
      api.sfx.step();
    } else if (key === " " || key === "Enter") {
      slideVhs(api);
    }
  }

  function onPointerDown(x, y, api) {
    let closest = 0;
    let bestD = Infinity;
    for (let l = 0; l < LANES; l++) {
      const d = Math.abs(y - LANE_Y[l]);
      if (d < bestD) { bestD = d; closest = l; }
    }
    timberLane = closest;
    if (x < COUNTER_RIGHT - 40) slideVhs(api);
    else api.sfx.step();
  }

  return {
    hint: "Desktop: Up/Down + Space | Mobile/Tablet: Tap counter to slide VHS, or tap Timber's right dock to catch!",
    init,
    update,
    draw,
    onKeyDown,
    onPointerDown,
  };
})();
