// SUNRISE PLAZA 1994 ARCADE SHELL - Shared 12-Cabinet Engine
// Handles: 12-game cabinet selector, 3 Free Quarters + $1/$5/$20 Change Machine,
// 16-bit FM Synth SFX/Music + Custom Cart Audio Handoff, Three.js 3D Pinball Stage,
// Shared High Scores, Desktop Keyboard + Mobile/Tablet D-Pad & Touch.

window.LAZY_GAMES = window.LAZY_GAMES || {};
window.LAZY_POSTER_CHECKOUT_URL = "https://buy.stripe.com/bJe7sLfLd2W92iVa6l6g80M";

window.LAZY_ARCADE = (function () {
  const STRIPE_QUARTER_LINKS = {
    4: "https://buy.stripe.com/6oUdR96aDfIV8Hj6U96g80J",
    25: "https://buy.stripe.com/14AfZh0QjgMZ2iV4M16g80K",
    125: "https://buy.stripe.com/9B628r6aDdAN3mZcet6g80L",
  };
  const CABINET_LIST = [
    { id: "tapper", num: "01", name: "Timber's Video Tapper", spoof: "Tapper", tag: "Slide VHS, Catch Returns" },
    { id: "stockroom", num: "02", name: "Stockroom Shelf Climb", spoof: "Donkey Kong", tag: "Climb Ladders, Dodge Reels" },
    { id: "dialup", num: "03", name: "Dial-Up Invaders", spoof: "Space Invaders", tag: "Blast 1994 Trial CDs" },
    { id: "parking", num: "04", name: "Mall Parking Lot Dash", spoof: "Frogger", tag: "Beat the 9PM Gate" },
    { id: "breaker", num: "05", name: "Rewind Breaker", spoof: "Arkanoid", tag: "Smash Late-Fee Bricks" },
    { id: "latefee", num: "06", name: "Late Fee Collector", spoof: "Paperboy", tag: "Skateboard Overdue Toss" },
    { id: "rampage", num: "07", name: "Food Court Rampage", spoof: "Rampage", tag: "Giant Timber Mall Smash" },
    { id: "aislerunner", num: "08", name: "Aisle Runner 1994", spoof: "Pac-Man", tag: "Chomp Popcorn in Aisles" },
    { id: "lander", num: "09", name: "VCR Drop-Box Lander", spoof: "Lunar Lander", tag: "Soft-Land the Rented VCR" },
    { id: "y2k", num: "10", name: "Y2K Bug Defense", spoof: "Missile Command", tag: "Save the 6 Mall CRTs" },
    { id: "pinball", num: "11", name: "Sunrise Plaza Pinball '94", spoof: "3D Pinball", tag: "3D Ramps, Multiball & Kickback" },
    { id: "mallfighter", num: "12", name: "Mall Fighter II", spoof: "Street Fighter II", tag: "Flannel Whip & Boss Mall Security" },
  ];

  function isCustomAudioCart(id) {
    return id === "pinball" || id === "mallfighter";
  }

  // Shared 16-bit Sprites preloaded once for every cartridge
  const SHARED_IMG_SRC = {
    bg: "./assets/sprites/video_store_bg.jpg",
    timber: "./assets/sprites/timber.png",
    timberSkate: "./assets/sprites/timber_skate.png",
    timberRampage: "./assets/sprites/timber_rampage.png",
    crtPc: "./assets/sprites/crt_pc.png",
    foodcourtBg: "./assets/sprites/foodcourt_bg.jpg",
    y2kBg: "./assets/sprites/y2k_bg.jpg",
    teen: "./assets/sprites/cust_teen.png",
    dad: "./assets/sprites/cust_dad.png",
    grunge: "./assets/sprites/cust_grunge.png",
    vhsFresh: "./assets/sprites/vhs_fresh.png",
    vhsRewind: "./assets/sprites/vhs_rewind.png",
  };
  const imgs = {};
  let loadedCount = 0;
  const totalImgs = Object.keys(SHARED_IMG_SRC).length;
  Object.entries(SHARED_IMG_SRC).forEach(([k, src]) => {
    const im = new Image();
    im.onload = () => { loadedCount += 1; };
    im.onerror = () => { loadedCount += 1; };
    im.src = src;
    imgs[k] = im;
  });

  // 16-bit Web Audio FM Synth
  let audioCtx = null;
  let musicEnabled = true;
  let musicStep = 0;
  let musicAccum = 0;

  // 10 Distinct 16-Bit FM Synth Soundtracks (one unique loop per arcade cabinet)
  const GAME_TRACKS = {
    // 01: Funky upbeat 1994 video-store slap-bass groove (E Dorian)
    tapper: {
      stepDur: 0.165, minStep: 0.115,
      bassType: "sawtooth", bassDur: 0.10, bassVol: 0.024, bassDetune: 4,
      leadType: "square", leadDur: 0.09, leadVol: 0.013, leadDetune: 6,
      bass: [82.41, 0, 164.81, 98.0, 110.0, 0, 123.47, 146.83, 82.41, 0, 164.81, 146.83, 123.47, 110.0, 98.0, 82.41],
      lead: [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0, 329.63, 0, 293.66, 329.63, 392.0, 0, 493.88, 440.0],
    },
    // 02: Bouncy urgent Donkey-Kong-style warehouse rhythm (C blues bounce)
    stockroom: {
      stepDur: 0.175, minStep: 0.12,
      bassType: "triangle", bassDur: 0.12, bassVol: 0.028, bassDetune: 2,
      leadType: "square", leadDur: 0.09, leadVol: 0.013, leadDetune: 3,
      bass: [65.41, 98.0, 130.81, 98.0, 87.31, 130.81, 98.0, 146.83, 65.41, 98.0, 77.78, 116.54, 87.31, 98.0, 65.41, 98.0],
      lead: [261.63, 0, 311.13, 329.63, 392.0, 0, 329.63, 0, 349.23, 440.0, 392.0, 0, 293.66, 349.23, 329.63, 0],
    },
    // 03: Driving 1994 synthwave cyberspace arpeggio (A minor driving)
    dialup: {
      stepDur: 0.135, minStep: 0.095,
      bassType: "sawtooth", bassDur: 0.10, bassVol: 0.022, bassDetune: 8,
      leadType: "sawtooth", leadDur: 0.09, leadVol: 0.011, leadDetune: 12,
      bass: [110.0, 110.0, 220.0, 110.0, 87.31, 87.31, 174.61, 87.31, 98.0, 98.0, 196.0, 98.0, 82.41, 82.41, 164.81, 98.0],
      lead: [440.0, 523.25, 659.25, 880.0, 349.23, 440.0, 523.25, 698.46, 392.0, 493.88, 587.33, 783.99, 329.63, 415.3, 493.88, 659.25],
    },
    // 04: Cheerful bouncy mall-parking cruising melody (G major cruise)
    parking: {
      stepDur: 0.18, minStep: 0.125,
      bassType: "triangle", bassDur: 0.13, bassVol: 0.026, bassDetune: 3,
      leadType: "triangle", leadDur: 0.13, leadVol: 0.018, leadDetune: 7,
      bass: [98.0, 0, 146.83, 0, 82.41, 0, 123.47, 0, 65.41, 0, 98.0, 0, 73.42, 110.0, 146.83, 110.0],
      lead: [493.88, 587.33, 783.99, 0, 659.25, 587.33, 493.88, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 0, 493.88, 440.0],
    },
    // 05: Crisp energetic Arkanoid-style electronic pulse (D minor synth)
    breaker: {
      stepDur: 0.145, minStep: 0.10,
      bassType: "square", bassDur: 0.09, bassVol: 0.018, bassDetune: 4,
      leadType: "square", leadDur: 0.08, leadVol: 0.012, leadDetune: 9,
      bass: [73.42, 146.83, 73.42, 110.0, 116.54, 87.31, 116.54, 87.31, 65.41, 130.81, 65.41, 98.0, 110.0, 164.81, 110.0, 130.81],
      lead: [587.33, 0, 698.46, 880.0, 466.16, 587.33, 698.46, 0, 523.25, 0, 659.25, 783.99, 880.0, 783.99, 698.46, 659.25],
    },
    // 06: Fast upbeat 90s skate-punk rock riff (B minor / D major punk)
    latefee: {
      stepDur: 0.125, minStep: 0.09,
      bassType: "sawtooth", bassDur: 0.09, bassVol: 0.022, bassDetune: 11,
      leadType: "sawtooth", leadDur: 0.08, leadVol: 0.012, leadDetune: 14,
      bass: [123.47, 123.47, 123.47, 123.47, 98.0, 98.0, 98.0, 98.0, 73.42, 73.42, 73.42, 73.42, 110.0, 110.0, 110.0, 110.0],
      lead: [493.88, 0, 587.33, 493.88, 392.0, 0, 493.88, 392.0, 587.33, 739.99, 587.33, 493.88, 554.37, 659.25, 554.37, 440.0],
    },
    // 07: Heavy stomping monster-bass arcade riff (C Phrygian stomp)
    rampage: {
      stepDur: 0.21, minStep: 0.145,
      bassType: "sawtooth", bassDur: 0.17, bassVol: 0.028, bassDetune: 15,
      leadType: "square", leadDur: 0.14, leadVol: 0.013, leadDetune: 10,
      bass: [65.41, 0, 65.41, 77.78, 87.31, 0, 92.5, 87.31, 65.41, 0, 49.0, 58.27, 65.41, 0, 69.3, 49.0],
      lead: [261.63, 0, 0, 311.13, 349.23, 0, 369.99, 0, 261.63, 0, 196.0, 233.08, 261.63, 0, 0, 0],
    },
    // 08: Classic playful high-tempo maze chase tune (C major chase)
    aislerunner: {
      stepDur: 0.12, minStep: 0.088,
      bassType: "triangle", bassDur: 0.08, bassVol: 0.025, bassDetune: 2,
      leadType: "square", leadDur: 0.07, leadVol: 0.012, leadDetune: 4,
      bass: [130.81, 98.0, 130.81, 98.0, 146.83, 110.0, 146.83, 110.0, 98.0, 146.83, 98.0, 123.47, 130.81, 98.0, 82.41, 98.0],
      lead: [523.25, 783.99, 659.25, 523.25, 587.33, 880.0, 739.99, 587.33, 783.99, 698.46, 659.25, 587.33, 523.25, 659.25, 783.99, 0],
    },
    // 09: Atmospheric sci-fi starry ambient synth pulse (F Lydian space)
    lander: {
      stepDur: 0.27, minStep: 0.20,
      bassType: "sine", bassDur: 0.24, bassVol: 0.030, bassDetune: 6,
      leadType: "triangle", leadDur: 0.25, leadVol: 0.015, leadDetune: 16,
      bass: [87.31, 0, 130.81, 0, 98.0, 0, 146.83, 0, 110.0, 0, 164.81, 0, 65.41, 0, 98.0, 0],
      lead: [440.0, 0, 659.25, 0, 493.88, 0, 783.99, 0, 523.25, 0, 0, 659.25, 587.33, 0, 493.88, 0],
    },
    // 10: Tense dramatic Dec 31 1999 countdown synth bass + high radar pings
    y2k: {
      stepDur: 0.155, minStep: 0.105,
      bassType: "sawtooth", bassDur: 0.10, bassVol: 0.023, bassDetune: 9,
      leadType: "sine", leadDur: 0.13, leadVol: 0.015, leadDetune: 3,
      bass: [82.41, 82.41, 0, 82.41, 87.31, 82.41, 0, 82.41, 98.0, 98.0, 0, 92.5, 82.41, 73.42, 61.74, 82.41],
      lead: [1318.51, 0, 0, 0, 1567.98, 0, 0, 0, 1318.51, 0, 1174.66, 0, 1318.51, 0, 1975.53, 0],
    },
  };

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

  const sfx = {
    coin: () => { fmTone(987.77, 0.08, "square", 0.06); setTimeout(() => fmTone(1318.5, 0.22, "square", 0.07), 75); },
    shoot: () => fmTone(520, 0.08, "square", 0.06, 220),
    slide: () => fmTone(320, 0.09, "triangle", 0.07, 620),
    jump: () => fmTone(260, 0.14, "square", 0.06, 620),
    hit: () => fmTone(520, 0.07, "square", 0.06, 840),
    bonus: () => { fmTone(660, 0.07, "sawtooth", 0.06, 1320); setTimeout(() => fmTone(1046, 0.12, "triangle", 0.07, 1568), 65); },
    miss: () => fmTone(190, 0.3, "sawtooth", 0.09, 62, 18),
    wave: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => fmTone(f, 0.12, "square", 0.07), i * 80)),
    step: () => fmTone(280, 0.03, "square", 0.03),
    dial: () => fmTone(620, 0.045, "square", 0.05, 760, 4),
    slotLock: () => fmTone(880, 0.06, "square", 0.06, 1175, 4),
  };

  // Global Top-8 Firestore REST Config & State
  const FIRESTORE_PROJECT = "gcb-tally-ops";
  const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIRESTORE_PROJECT}/databases/(default)/documents/arcade_leaderboards`;
  const ARCADE_WHEEL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const RANK_LABELS = ["1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH"];

  const leaderboardCache = {};
  let lbRequestSeq = 0;
  let lastSubmittedHighlight = null;

  // Classic 1984 3-Character Up/Down Initials Modal State
  let initialsModalOpen = false;
  let initialsIndices = [0, 0, 0];
  let activeInitialSlot = 0;
  let pendingScoreEntry = null;
  let highScorePrompted = false;
  let submittingInitials = false;

  // State
  let canvas, ctx;
  let pinballStage = null;
  let pinballGlCanvas = null;
  let pinballHudCanvas = null;
  let pinballHudCtx = null;
  let pinballMounted = false;
  let pinballViewW = 760;
  let pinballViewH = 540;
  let pinballPopups = [];
  const W = 760, H = 460;
  let activeId = "tapper";
  let running = false;
  let score = 0;
  let lives = 3;
  let wave = 1;
  let quarters = Number(localStorage.getItem("lazy_arcade_quarters") ?? 3);
  if (Number.isNaN(quarters)) quarters = 3;
  let popups = [];
  let particles = [];
  let flashTimer = 0;
  let shakeTimer = 0;
  let lastTs = 0;
  let clockTime = 0;

  const input = { up: false, down: false, left: false, right: false, action: false };

  function clearInputs() {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.action = false;
  }

  function bestKey(id) { return `lazy_best_${id}`; }
  function getBest(id) { return Number(localStorage.getItem(bestKey(id)) || 0); }
  function saveBest(id, val) {
    if (val > getBest(id)) localStorage.setItem(bestKey(id), String(val));
  }

  function lbCacheKey(id) { return `lazy_lb_top8_${id}`; }

  function sanitizeInitials(raw) {
    const cleaned = String(raw || "AAA").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return cleaned.slice(0, 3).padEnd(3, "A");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPaddedScore(val) {
    const n = Math.max(0, Math.round(Number(val) || 0));
    return String(n).padStart(6, "0");
  }

  function normalizeEntry(raw) {
    return {
      initials: sanitizeInitials(raw && raw.initials),
      score: Math.max(0, Math.round(Number(raw && raw.score) || 0)),
      wave: Math.max(1, Math.round(Number(raw && raw.wave) || 1)),
      createdAt: String((raw && raw.createdAt) || ""),
      localOnly: Boolean(raw && raw.localOnly),
    };
  }

  function sortAndTrimTop8(entries) {
    const map = new Map();
    entries.forEach((item) => {
      const e = normalizeEntry(item);
      if (e.score <= 0) return;
      const key = `${e.initials}|${e.score}|${e.wave}|${e.createdAt}`;
      const existing = map.get(key);
      if (!existing || (existing.localOnly && !e.localOnly)) {
        map.set(key, e);
      }
    });
    return Array.from(map.values())
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.wave !== a.wave) return b.wave - a.wave;
        return a.createdAt.localeCompare(b.createdAt);
      })
      .slice(0, 8);
  }

  function loadLocalLeaderboard(gameId) {
    try {
      const raw = localStorage.getItem(lbCacheKey(gameId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return sortAndTrimTop8(parsed);
    } catch (_) {
      return [];
    }
  }

  function saveLocalLeaderboard(gameId, entries) {
    const top8 = sortAndTrimTop8(entries);
    leaderboardCache[gameId] = top8;
    try {
      localStorage.setItem(lbCacheKey(gameId), JSON.stringify(top8));
    } catch (_) {}
    return top8;
  }

  function setLeaderboardSyncState(text, mode) {
    const badge = document.getElementById("lb-sync-badge");
    const label = document.getElementById("lb-sync-text");
    if (label) label.textContent = text;
    if (badge) {
      badge.classList.remove("lb-sync-local", "lb-sync-loading");
      if (mode === "local") badge.classList.add("lb-sync-local");
      if (mode === "loading") badge.classList.add("lb-sync-loading");
    }
  }

  function renderLeaderboard(gameId, entries, syncText, syncMode) {
    if (gameId !== activeId) return;
    const grid = document.getElementById("lb-grid");
    const cabLabel = document.getElementById("lb-cab-name");
    const meta = CABINET_LIST.find((c) => c.id === gameId);
    if (cabLabel) {
      cabLabel.textContent = meta ? `#${meta.num} ${meta.name.toUpperCase()}` : gameId.toUpperCase();
    }
    if (syncText) setLeaderboardSyncState(syncText, syncMode);
    if (!grid) return;

    const top8 = sortAndTrimTop8(entries || []);
    let highlightedOnce = false;

    const buildRow = (idx) => {
      const rankLabel = RANK_LABELS[idx];
      const rankClass = idx === 0 ? "rank-1" : idx === 1 ? "rank-2" : idx === 2 ? "rank-3" : "rank-other";
      const entry = top8[idx];
      if (!entry) {
        return `
          <div class="lb-row ${rankClass} lb-empty" role="listitem">
            <span class="lb-rank">${rankLabel}</span>
            <span class="lb-initials">---</span>
            <span class="lb-wave">W--</span>
            <span class="lb-score">00000</span>
          </div>
        `;
      }
      let isHighlight = false;
      if (
        !highlightedOnce &&
        lastSubmittedHighlight &&
        lastSubmittedHighlight.gameId === gameId &&
        lastSubmittedHighlight.initials === entry.initials &&
        lastSubmittedHighlight.score === entry.score &&
        (!lastSubmittedHighlight.createdAt || !entry.createdAt || lastSubmittedHighlight.createdAt === entry.createdAt)
      ) {
        isHighlight = true;
        highlightedOnce = true;
      }
      return `
        <div class="lb-row ${rankClass}${isHighlight ? " lb-highlight" : ""}" role="listitem">
          <span class="lb-rank">${rankLabel}</span>
          <span class="lb-initials">${escapeHtml(entry.initials)}</span>
          <span class="lb-wave">WAVE ${entry.wave}</span>
          <span class="lb-score">${formatPaddedScore(entry.score)}</span>
        </div>
      `;
    };

    const leftCol = [0, 1, 2, 3].map(buildRow).join("");
    const rightCol = [4, 5, 6, 7].map(buildRow).join("");
    grid.innerHTML = `<div class="lb-col">${leftCol}</div><div class="lb-col">${rightCol}</div>`;
  }

  function parseFirestoreRunQuery(rows) {
    if (!Array.isArray(rows)) return [];
    const out = [];
    rows.forEach((row) => {
      const doc = row && row.document;
      const f = doc && doc.fields;
      if (!f) return;
      const initials = (f.initials && f.initials.stringValue) || "AAA";
      const rawScore = f.score && (f.score.integerValue ?? f.score.doubleValue ?? 0);
      const rawWave = f.wave && (f.wave.integerValue ?? f.wave.doubleValue ?? 1);
      const createdAt = (f.createdAt && f.createdAt.stringValue) || "";
      out.push(normalizeEntry({ initials, score: Number(rawScore), wave: Number(rawWave), createdAt, localOnly: false }));
    });
    return sortAndTrimTop8(out);
  }

  async function fetchLeaderboard(gameId) {
    const targetId = gameId || activeId;
    const reqId = ++lbRequestSeq;
    const localEntries = loadLocalLeaderboard(targetId);
    if (!leaderboardCache[targetId]) leaderboardCache[targetId] = localEntries;
    renderLeaderboard(targetId, leaderboardCache[targetId], "SYNCING...", "loading");

    const url = `${FIRESTORE_BASE}/${encodeURIComponent(targetId)}:runQuery`;
    const body = {
      structuredQuery: {
        from: [{ collectionId: "scores" }],
        orderBy: [{ field: { fieldPath: "score" }, direction: "DESCENDING" }],
        limit: 8,
      },
    };

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Firestore HTTP ${res.status}`);
      const json = await res.json();
      const remoteEntries = parseFirestoreRunQuery(json);
      const pendingLocal = localEntries.filter((e) => e.localOnly);
      const merged = saveLocalLeaderboard(targetId, remoteEntries.concat(pendingLocal));
      if (reqId === lbRequestSeq || targetId === activeId) {
        renderLeaderboard(targetId, merged, "LIVE GLOBAL", "live");
      }
      return merged;
    } catch (_) {
      const fallback = saveLocalLeaderboard(targetId, localEntries);
      if (reqId === lbRequestSeq || targetId === activeId) {
        renderLeaderboard(targetId, fallback, "LOCAL CACHE", "local");
      }
      return fallback;
    }
  }

  async function submitLeaderboardScore(gameId, initials, scoreVal, waveVal) {
    const targetId = gameId || activeId;
    const cleanInitials = sanitizeInitials(initials);
    const cleanScore = Math.max(0, Math.round(Number(scoreVal) || 0));
    const cleanWave = Math.max(1, Math.round(Number(waveVal) || 1));
    const createdAt = new Date().toISOString();

    lastSubmittedHighlight = {
      gameId: targetId,
      initials: cleanInitials,
      score: cleanScore,
      createdAt,
    };

    const localEntry = normalizeEntry({
      initials: cleanInitials,
      score: cleanScore,
      wave: cleanWave,
      createdAt,
      localOnly: true,
    });
    const optimistic = saveLocalLeaderboard(targetId, loadLocalLeaderboard(targetId).concat([localEntry]));
    renderLeaderboard(targetId, optimistic, "SYNCING...", "loading");

    const url = `${FIRESTORE_BASE}/${encodeURIComponent(targetId)}/scores`;
    const payload = {
      fields: {
        initials: { stringValue: cleanInitials },
        score: { integerValue: String(cleanScore) },
        wave: { integerValue: String(cleanWave) },
        createdAt: { stringValue: createdAt },
      },
    };

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Firestore POST HTTP ${res.status}`);
      // Clear localOnly flag once persisted to Firestore, then refresh live Top-8
      const updatedLocal = loadLocalLeaderboard(targetId).map((e) =>
        e.createdAt === createdAt && e.initials === cleanInitials && e.score === cleanScore
          ? Object.assign({}, e, { localOnly: false })
          : e
      );
      saveLocalLeaderboard(targetId, updatedLocal);
      const refreshed = await fetchLeaderboard(targetId);
      return { ok: true, entries: refreshed };
    } catch (_) {
      renderLeaderboard(targetId, optimistic, "LOCAL CACHE", "local");
      return { ok: false, entries: optimistic };
    }
  }

  function qualifiesForTop8(gameId, candidateScore) {
    const cleanScore = Math.round(Number(candidateScore) || 0);
    if (cleanScore <= 0) return false;
    const top8 = leaderboardCache[gameId] || loadLocalLeaderboard(gameId);
    return top8.length < 8 || cleanScore > top8[7].score;
  }

  function getProjectedRank(gameId, candidateScore) {
    const cleanScore = Math.round(Number(candidateScore) || 0);
    const top8 = leaderboardCache[gameId] || loadLocalLeaderboard(gameId);
    let rank = 1;
    for (let i = 0; i < top8.length; i++) {
      if (top8[i].score >= cleanScore) rank += 1;
    }
    return Math.min(8, rank);
  }

  function syncInitialsModalUI() {
    for (let i = 0; i < 3; i++) {
      const chEl = document.getElementById(`init-char-${i}`);
      if (chEl) chEl.textContent = ARCADE_WHEEL[initialsIndices[i]];
      const slotEl = document.querySelector(`.init-slot[data-slot="${i}"]`);
      if (slotEl) slotEl.classList.toggle("active", i === activeInitialSlot);
    }
  }

  function openInitialsModal(gameId, finalScore, finalWave) {
    const targetId = gameId || activeId;
    const cleanScore = Math.max(0, Math.round(Number(finalScore) || 0));
    const cleanWave = Math.max(1, Math.round(Number(finalWave) || 1));
    closeChangeMachine();
    clearInputs();
    initialsModalOpen = true;
    submittingInitials = false;
    initialsIndices = [0, 0, 0];
    activeInitialSlot = 0;
    pendingScoreEntry = { gameId: targetId, score: cleanScore, wave: cleanWave };

    const meta = CABINET_LIST.find((c) => c.id === targetId);
    const rankNum = getProjectedRank(targetId, cleanScore);
    const rankEl = document.getElementById("initials-rank-badge");
    const cabEl = document.getElementById("initials-cab-name");
    const scoreEl = document.getElementById("initials-score-display");
    const submitBtn = document.getElementById("btn-initials-submit");

    if (rankEl) rankEl.textContent = `QUALIFIES FOR #${rankNum} ON GLOBAL BOARD`;
    if (cabEl) cabEl.textContent = meta ? `#${meta.num} ${meta.name.toUpperCase()}` : targetId.toUpperCase();
    if (scoreEl) scoreEl.textContent = `${formatPaddedScore(cleanScore)} PTS`;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "LOCK IN SCORE";
    }

    syncInitialsModalUI();
    const modal = document.getElementById("initials-modal");
    if (modal) modal.classList.remove("hidden");
    sfx.bonus();
  }

  function closeInitialsModal() {
    initialsModalOpen = false;
    submittingInitials = false;
    pendingScoreEntry = null;
    const modal = document.getElementById("initials-modal");
    if (modal) modal.classList.add("hidden");
  }

  function cycleInitialSlot(slotIdx, delta) {
    if (!initialsModalOpen || submittingInitials) return;
    activeInitialSlot = Math.max(0, Math.min(2, slotIdx));
    const len = ARCADE_WHEEL.length;
    initialsIndices[activeInitialSlot] = (initialsIndices[activeInitialSlot] + delta + len) % len;
    syncInitialsModalUI();
    sfx.dial();
  }

  function selectInitialSlot(slotIdx) {
    if (!initialsModalOpen || submittingInitials) return;
    activeInitialSlot = Math.max(0, Math.min(2, slotIdx));
    syncInitialsModalUI();
    sfx.step();
  }

  function advanceOrSubmitInitialSlot() {
    if (!initialsModalOpen || submittingInitials) return;
    if (activeInitialSlot < 2) {
      activeInitialSlot += 1;
      syncInitialsModalUI();
      sfx.slotLock();
    } else {
      confirmInitialsSubmit();
    }
  }

  async function confirmInitialsSubmit() {
    if (!initialsModalOpen || submittingInitials || !pendingScoreEntry) return;
    submittingInitials = true;
    const submitBtn = document.getElementById("btn-initials-submit");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "LOCKING IN...";
    }
    const initials = initialsIndices.map((idx) => ARCADE_WHEEL[idx]).join("");
    const entry = pendingScoreEntry;
    sfx.wave();
    closeInitialsModal();
    addPopup(W / 2, 160, `HIGH SCORE LOCKED: ${initials}`, "#ffd24c");
    await submitLeaderboardScore(entry.gameId, initials, entry.score, entry.wave);
  }

  function handleRunEnded() {
    running = false;
    clearInputs();
    saveBest(activeId, score);
    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.textContent = quarters > 0 ? "Insert Quarter (Play Again)" : "Open Change Machine";
    syncHud();
    if (!highScorePrompted && qualifiesForTop8(activeId, score)) {
      highScorePrompted = true;
      openInitialsModal(activeId, score, wave);
    }
  }

  function syncHud() {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    set("tap-score", score);
    set("tap-wave", activeId === "pinball" ? `${wave}x` : wave);
    set("tap-lives", lives);
    set("tap-best", getBest(activeId));
    set("tap-quarters", quarters);
    set("hud-wave-lbl", activeId === "pinball" ? "MULT" : activeId === "mallfighter" ? "STAGE" : "WAVE");
    set("hud-lives-lbl", activeId === "pinball" ? "BALLS" : "LIVES");
    const meta = CABINET_LIST.find((c) => c.id === activeId);
    set("active-cab-title", meta ? `#${meta.num} ${meta.name}` : activeId);
    const g = window.LAZY_GAMES[activeId];
    set("tapper-hint-text", (g && g.hint) || "Desktop: Arrow Keys / WASD + Space | Mobile/Tablet: D-Pad + ACTION or Tap Screen");
  }

  function syncCartAudio(id) {
    const cart = window.LAZY_GAMES[id || activeId];
    if (!cart) return;
    if (typeof cart.setMuted === "function") cart.setMuted(!musicEnabled);
    if (typeof cart.setSoundEnabled === "function") cart.setSoundEnabled(musicEnabled);
    if (typeof cart.setMusicEnabled === "function") cart.setMusicEnabled(musicEnabled);
  }

  function cleanupActiveCart() {
    const prev = window.LAZY_GAMES[activeId];
    if (prev && typeof prev.cleanup === "function") {
      try { prev.cleanup(); } catch (_) {}
    }
    pinballPopups = [];
  }

  function syncPinballCameraUI(cam) {
    const g = window.LAZY_GAMES.pinball;
    const mode = cam || (g && g.getCameraMode ? g.getCameraMode() : { label: "CLASSIC 3D" });
    const label = (mode && mode.label) || "CLASSIC 3D";
    const topBtn = document.getElementById("btn-pinball-cam");
    if (topBtn) topBtn.textContent = `CAM VIEW: ${label}`;
    const deckBtn = document.getElementById("btn-pin-cam-deck");
    if (deckBtn) deckBtn.textContent = `CAM: ${label}`;
  }

  function syncCabinetControlsUI(id) {
    const isPinball = id === "pinball";
    const isFighter = id === "mallfighter";
    const dpad = document.getElementById("arcade-dpad-cluster");
    const slideBtn = document.getElementById("btn-tap-slide");
    const pinDeck = document.getElementById("pinball-deck");
    const fightDeck = document.getElementById("fighter-deck");
    const camBtn = document.getElementById("btn-pinball-cam");
    if (dpad) dpad.classList.toggle("hidden", isPinball);
    if (slideBtn) slideBtn.classList.toggle("hidden", isPinball || isFighter);
    if (pinDeck) pinDeck.classList.toggle("hidden", !isPinball);
    if (fightDeck) fightDeck.classList.toggle("hidden", !isFighter);
    if (camBtn) camBtn.classList.toggle("hidden", !isPinball);
    if (isPinball) syncPinballCameraUI();
  }

  function resizePinballStage() {
    if (!pinballStage || !pinballGlCanvas || !pinballHudCanvas || !arcadeModalOpen || activeId !== "pinball") return;
    const rect = pinballStage.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 760));
    const h = Math.max(260, Math.round(rect.height || 540));
    pinballViewW = w;
    pinballViewH = h;
    pinballGlCanvas.width = w;
    pinballGlCanvas.height = h;
    pinballHudCanvas.width = w;
    pinballHudCanvas.height = h;
    const g = window.LAZY_GAMES.pinball;
    if (pinballMounted && g && g.resize3D) g.resize3D(w, h);
  }

  function ensurePinballStage() {
    if (!pinballStage || !pinballGlCanvas || !pinballHudCanvas) return false;
    const g = window.LAZY_GAMES.pinball;
    if (typeof window.THREE === "undefined" || !g || !g.mount3D) {
      hidePinballStage();
      return false;
    }
    const shell = document.getElementById("arcade-modal-shell");
    if (shell) shell.classList.add("is-pinball-mode");
    if (canvas) canvas.classList.add("hidden");
    pinballStage.classList.remove("hidden");

    const rect = pinballStage.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 760));
    const h = Math.max(260, Math.round(rect.height || 540));
    pinballViewW = w;
    pinballViewH = h;
    pinballGlCanvas.width = w;
    pinballGlCanvas.height = h;
    pinballHudCanvas.width = w;
    pinballHudCanvas.height = h;

    if (!pinballMounted) {
      pinballMounted = Boolean(g.mount3D(pinballGlCanvas, { width: w, height: h }));
      if (!pinballMounted) {
        hidePinballStage();
        return false;
      }
    } else if (g.resize3D) {
      g.resize3D(w, h);
    }
    syncPinballCameraUI();
    return pinballMounted;
  }

  function hidePinballStage() {
    const shell = document.getElementById("arcade-modal-shell");
    if (shell) shell.classList.remove("is-pinball-mode");
    if (pinballStage) pinballStage.classList.add("hidden");
    if (canvas) canvas.classList.remove("hidden");
  }

  function addPopup(x, y, text, color = "#ffd24c", zElev = 0.8) {
    if (activeId === "pinball" && pinballMounted) {
      pinballPopups.push({
        px: x,
        py: y,
        zElev: zElev !== undefined ? zElev : 0.8,
        dy: 0,
        text: String(text || ""),
        color: color || "#ffd24c",
        life: 1.15,
        maxLife: 1.15,
      });
      return;
    }
    popups.push({ x, y, text, color, life: 0.95 });
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 125;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 25, color, size: 3 + Math.random() * 3, life: 0.35 + Math.random() * 0.25 });
    }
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

  function openChangeMachine() {
    const m = document.getElementById("change-machine-modal");
    if (m) m.classList.remove("hidden");
  }
  function closeChangeMachine() {
    const m = document.getElementById("change-machine-modal");
    if (m) m.classList.add("hidden");
  }

  let arcadeModalOpen = false;
  function openArcadeModal() {
    const m = document.getElementById("arcade-modal");
    if (m) {
      m.classList.remove("hidden");
      arcadeModalOpen = true;
      document.body.style.overflow = "hidden";
      syncCabinetControlsUI(activeId);
      if (activeId === "pinball") {
        ensurePinballStage();
      } else {
        hidePinballStage();
      }
      syncCartAudio(activeId);
    }
  }
  function closeArcadeModal() {
    running = false;
    cleanupActiveCart();
    hidePinballStage();
    closeInitialsModal();
    closeChangeMachine();
    const m = document.getElementById("arcade-modal");
    if (m) m.classList.add("hidden");
    arcadeModalOpen = false;
    document.body.style.overflow = "";
    clearInputs();
  }

  const api = {
    W, H, imgs, sfx, input,
    isSpritesReady: () => loadedCount >= totalImgs,
    isMuted: () => !musicEnabled,
    onCameraChange: (cam) => syncPinballCameraUI(cam),
    getScore: () => score,
    getWave: () => wave,
    getLives: () => lives,
    getTime: () => clockTime,
    addScore: (pts) => { score = Math.max(0, score + pts); saveBest(activeId, score); syncHud(); },
    setWave: (w) => { wave = w; syncHud(); },
    setLives: (lv) => { lives = lv; syncHud(); },
    triggerFlash: (shake = 0.28) => { flashTimer = 0.35; shakeTimer = shake; },
    addPopup,
    spawnParticles,
    drawSprite,
    loseLife: (reason) => {
      lives -= 1;
      flashTimer = 0.38;
      shakeTimer = 0.3;
      if (!isCustomAudioCart(activeId)) sfx.miss();
      addPopup(activeId === "pinball" ? 364 : W / 2, activeId === "pinball" ? 240 : 160, reason || "OUCH", "#ff4d6d", 1.8);
      if (lives <= 0) {
        lives = 0;
        handleRunEnded();
      } else {
        syncHud();
      }
      return lives <= 0;
    },
    gameOver: (msg) => {
      lives = 0;
      if (msg) addPopup(activeId === "pinball" ? 364 : W / 2, activeId === "pinball" ? 240 : 160, msg, "#ff4d6d", 1.8);
      handleRunEnded();
    },
  };

  function selectCabinet(id) {
    cleanupActiveCart();
    activeId = id;
    running = false;
    score = 0;
    lives = 3;
    wave = 1;
    musicStep = 0;
    musicAccum = 0;
    popups = [];
    pinballPopups = [];
    particles = [];
    highScorePrompted = false;
    clearInputs();
    closeInitialsModal();
    closeChangeMachine();
    document.querySelectorAll(".cab-pill").forEach((b) => {
      const isSelected = b.dataset.cab === id;
      b.classList.toggle("active", isSelected);
      b.setAttribute("aria-selected", isSelected ? "true" : "false");
      b.setAttribute("aria-pressed", isSelected ? "true" : "false");
    });
    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.textContent = quarters > 0 ? "Start Game (1 Quarter)" : "Open Change Machine";
    syncCabinetControlsUI(id);
    if (id !== "pinball") {
      hidePinballStage();
    } else if (arcadeModalOpen) {
      ensurePinballStage();
    }
    const g = window.LAZY_GAMES[activeId];
    if (g && g.init) g.init(api);
    syncCartAudio(id);
    syncHud();
    fetchLeaderboard(id);
  }

  function startGame() {
    const g = window.LAZY_GAMES[activeId];
    if (!g) return;
    if (initialsModalOpen) closeInitialsModal();
    if (quarters <= 0) {
      openChangeMachine();
      return;
    }
    closeChangeMachine();
    quarters -= 1;
    localStorage.setItem("lazy_arcade_quarters", String(quarters));
    if (typeof window.LAZY_TRACK_EVENT === "function") {
      window.LAZY_TRACK_EVENT("arcade_game_start", { cabinet: activeId });
    }
    running = true;
    score = 0;
    lives = 3;
    wave = 1;
    musicStep = 0;
    musicAccum = 0;
    popups = [];
    pinballPopups = [];
    particles = [];
    flashTimer = 0;
    shakeTimer = 0;
    highScorePrompted = false;
    clearInputs();
    sfx.coin();
    if (g.init) g.init(api);
    syncCartAudio(activeId);
    if (activeId === "pinball" && arcadeModalOpen) {
      ensurePinballStage();
    }
    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.textContent = "Restart (1 Quarter)";
    syncHud();
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    clockTime += dt;
    if (flashTimer > 0) flashTimer -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;

    particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt; });
    particles = particles.filter((p) => p.life > 0);
    popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    popups = popups.filter((p) => p.life > 0);
    pinballPopups.forEach((p) => { p.dy -= 44 * dt; p.life -= dt; });
    pinballPopups = pinballPopups.filter((p) => p.life > 0);

    const g = window.LAZY_GAMES[activeId];
    if (running && g) {
      if (musicEnabled && !isCustomAudioCart(activeId)) {
        const track = GAME_TRACKS[activeId] || GAME_TRACKS.tapper;
        musicAccum += dt;
        const stepDur = Math.max(track.minStep, track.stepDur - (wave - 1) * 0.005);
        if (musicAccum >= stepDur) {
          musicAccum -= stepDur;
          const b = track.bass[musicStep % track.bass.length];
          const l = track.lead[musicStep % track.lead.length];
          if (b > 0) fmTone(b, track.bassDur, track.bassType, track.bassVol, null, track.bassDetune);
          if (l > 0) fmTone(l, track.leadDur, track.leadType, track.leadVol, null, track.leadDetune);
          musicStep += 1;
        }
      }
      if (g.update) g.update(dt, api);
    }

    // Dedicated Three.js WebGL 3D + 2D HUD Overlay path for Cabinet #11 Pinball
    if (activeId === "pinball" && pinballMounted && arcadeModalOpen && pinballHudCtx && g && g.render3D) {
      g.render3D(running);

      const hCtx = pinballHudCtx;
      const vw = pinballViewW;
      const vh = pinballViewH;
      hCtx.clearRect(0, 0, vw, vh);

      const st = g.getState ? g.getState() : null;

      // Plunger Pull Gauge (bottom-right)
      if (st && st.plungerPull > 0.02) {
        const bw = 18;
        const bh = 112;
        const bx = vw - 34;
        const by = vh - 138;
        hCtx.fillStyle = "rgba(8, 10, 24, 0.82)";
        hCtx.fillRect(bx - 4, by - 22, bw + 8, bh + 30);
        hCtx.strokeStyle = "#18e0c8";
        hCtx.lineWidth = 1.5;
        hCtx.strokeRect(bx - 4, by - 22, bw + 8, bh + 30);

        const fillH = Math.round(bh * st.plungerPull);
        const grad = hCtx.createLinearGradient(bx, by + bh, bx, by);
        grad.addColorStop(0, "#18e0c8");
        grad.addColorStop(0.55, "#ffd24c");
        grad.addColorStop(1, "#ff3b9a");
        hCtx.fillStyle = grad;
        hCtx.fillRect(bx, by + bh - fillH, bw, fillH);

        hCtx.fillStyle = "#ffd24c";
        hCtx.font = "bold 10px Consolas, monospace";
        hCtx.textAlign = "center";
        hCtx.fillText(`${Math.round(st.plungerPull * 100)}%`, bx + bw / 2, by - 7);
      }

      // Ball Save & Left Outlane Kickback badges (bottom-left)
      let badgeBottomY = vh - 40;
      if (st && st.ballSaveTimer > 0 && !st.tilted) {
        const blink = st.ballSaveTimer > 2.5 || Math.sin(clockTime * 18) > 0;
        if (blink) {
          hCtx.fillStyle = "rgba(6, 22, 26, 0.78)";
          hCtx.fillRect(14, badgeBottomY, 162, 26);
          hCtx.strokeStyle = "#4ef2b8";
          hCtx.lineWidth = 1.5;
          hCtx.strokeRect(14, badgeBottomY, 162, 26);
          hCtx.fillStyle = "#4ef2b8";
          hCtx.font = "bold 11px Consolas, monospace";
          hCtx.textAlign = "left";
          hCtx.fillText(`BALL SAVE: ${st.ballSaveTimer.toFixed(1)}s`, 22, badgeBottomY + 17);
        }
        badgeBottomY -= 32;
      }
      if (st && st.kickbackLit && !st.tilted) {
        const kbAlt = Math.sin(clockTime * 6.5) > 0;
        hCtx.fillStyle = "rgba(12, 10, 28, 0.80)";
        hCtx.fillRect(14, badgeBottomY, 162, 26);
        hCtx.strokeStyle = kbAlt ? "#18e0c8" : "#ff3b9a";
        hCtx.lineWidth = 1.5;
        hCtx.strokeRect(14, badgeBottomY, 162, 26);
        hCtx.fillStyle = kbAlt ? "#18e0c8" : "#ff7ab8";
        hCtx.font = "bold 11px Consolas, monospace";
        hCtx.textAlign = "left";
        hCtx.fillText("L-KICKBACK: LIT", 22, badgeBottomY + 17);
      }

      // 3D-Projected Floating Score Popups
      pinballPopups.forEach((p) => {
        const proj = g.projectToScreen
          ? g.projectToScreen(p.px, p.py, p.zElev, vw, vh)
          : { x: vw / 2, y: vh / 2, visible: true };
        if (!proj.visible) return;
        const sx = proj.x;
        const sy = proj.y + p.dy;
        hCtx.save();
        hCtx.globalAlpha = Math.min(1, (p.life / p.maxLife) * 1.6);
        hCtx.font = "900 15px Consolas, monospace";
        hCtx.textAlign = "center";
        hCtx.fillStyle = "rgba(0, 0, 0, 0.85)";
        hCtx.fillText(p.text, sx + 2, sy + 2);
        hCtx.fillStyle = p.color;
        hCtx.fillText(p.text, sx, sy);
        hCtx.restore();
      });

      // TILT Overlay
      if (st && st.tilted) {
        hCtx.fillStyle = "rgba(255, 32, 72, 0.16)";
        hCtx.fillRect(0, 0, vw, vh);
        hCtx.textAlign = "center";
        hCtx.font = "900 48px Impact, Consolas, sans-serif";
        hCtx.fillStyle = "rgba(0,0,0,0.7)";
        hCtx.fillText("TILT", vw / 2 + 3, vh * 0.54 + 3);
        hCtx.fillStyle = "#ff4d6d";
        hCtx.fillText("TILT", vw / 2, vh * 0.54);
      }

      if (flashTimer > 0) {
        hCtx.fillStyle = "rgba(255, 59, 154, 0.20)";
        hCtx.fillRect(0, 0, vw, vh);
      }

      if (!running) {
        const meta = CABINET_LIST.find((c) => c.id === activeId);
        const mw = Math.min(540, vw - 32);
        const mh = 216;
        const mx = (vw - mw) / 2;
        const my = (vh - mh) / 2;
        hCtx.fillStyle = "rgba(8, 10, 22, 0.84)";
        hCtx.fillRect(mx, my, mw, mh);
        hCtx.strokeStyle = "#ffd24c";
        hCtx.lineWidth = 2.5;
        hCtx.strokeRect(mx, my, mw, mh);

        hCtx.textAlign = "center";
        hCtx.fillStyle = "#ffd24c";
        hCtx.font = "bold 24px Consolas, monospace";
        hCtx.fillText(lives <= 0 ? `GAME OVER - ${score} PTS` : (meta ? meta.name.toUpperCase() : "PINBALL"), vw / 2, my + 56);
        hCtx.fillStyle = "#f6f1e3";
        hCtx.font = "bold 13px Consolas, monospace";
        hCtx.fillText(meta ? `${meta.tag} (Williams / Bally 3D Tribute)` : "", vw / 2, my + 92);
        hCtx.fillStyle = "#18e0c8";
        hCtx.font = "12px Consolas, monospace";
        hCtx.fillText("Flippers: Z / Slash or Left / Right | Plunger: Space | Camera: C", vw / 2, my + 128);
        hCtx.fillStyle = "#ff9f1c";
        hCtx.font = "bold 15px Consolas, monospace";
        hCtx.fillText(
          quarters > 0 ? `TAP TABLE OR START GAME (1 QUARTER - ${quarters} LEFT)` : "OUT OF QUARTERS - OPEN CHANGE MACHINE",
          vw / 2,
          my + 174
        );
      }
      requestAnimationFrame(loop);
      return;
    }

    // Draw Frame (2D Canvas for #01-#10, #12, and fallback)
    ctx.save();
    if (shakeTimer > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    ctx.fillStyle = "#121524";
    ctx.fillRect(0, 0, W, H);

    if (g && g.draw) g.draw(ctx, api, running);

    particles.forEach((p) => { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); });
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

    if (!running) {
      const meta = CABINET_LIST.find((c) => c.id === activeId);
      ctx.fillStyle = "rgba(10, 12, 22, 0.76)";
      ctx.fillRect(0, 125, W, H - 125);
      ctx.fillStyle = "#ffd24c";
      ctx.font = "bold 28px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(lives <= 0 ? `GAME OVER - ${score} PTS` : (meta ? meta.name.toUpperCase() : "ARCADE"), W / 2, 230);
      ctx.fillStyle = "#f6f1e3";
      ctx.font = "bold 14px Consolas, monospace";
      ctx.fillText(meta ? `${meta.tag} (Classic ${meta.spoof} Tribute)` : "", W / 2, 268);
      ctx.fillStyle = "#18e0c8";
      ctx.font = "13px Consolas, monospace";
      ctx.fillText((g && g.hint) || "Desktop: Arrows + Space | Mobile/Tablet: D-Pad + ACTION", W / 2, 304);
      ctx.fillStyle = "#ff9f1c";
      ctx.font = "bold 16px Consolas, monospace";
      ctx.fillText(
        quarters > 0 ? `TAP SCREEN OR START GAME (1 QUARTER - ${quarters} LEFT)` : "OUT OF QUARTERS OPEN CHANGE MACHINE",
        W / 2,
        352
      );
    }
    ctx.restore();
    requestAnimationFrame(loop);
  }

  function boot() {
    canvas = document.getElementById("tapper-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");

    pinballStage = document.getElementById("pinball-3d-stage");
    pinballGlCanvas = document.getElementById("pinball-gl-canvas");
    pinballHudCanvas = document.getElementById("pinball-hud-canvas");
    if (pinballHudCanvas) pinballHudCtx = pinballHudCanvas.getContext("2d");
    window.addEventListener("resize", resizePinballStage);

    // Render 12-Cabinet Floor Selector
    const shelf = document.getElementById("cabinet-selector");
    if (shelf) {
      shelf.innerHTML = CABINET_LIST.map((c) => {
        const isActive = c.id === activeId;
        return `
          <button type="button" class="cab-pill arcade-cabinet ${isActive ? "active" : ""}" data-cab="${c.id}" role="tab" aria-selected="${isActive ? "true" : "false"}" aria-pressed="${isActive ? "true" : "false"}" aria-label="Play Cabinet #${c.num} ${c.name}: ${c.tag}">
            <span class="cab-now-playing" aria-hidden="true">NOW PLAYING</span>
            <span class="cab-marquee-art-box">
              <img class="cab-marquee-img" src="./assets/marquees/${c.id}.jpg" alt="${c.name}" loading="lazy" />
              <span class="cab-marquee-glass" aria-hidden="true"></span>
              <span class="cab-num-badge">#${c.num}</span>
            </span>
            <span class="cab-bezel">
              <span class="cab-speaker-grille" aria-hidden="true"></span>
              <span class="cab-crt-square">
                <span class="cab-crt-title">${c.name}</span>
                <span class="cab-spoof-badge">${c.spoof.toUpperCase()}</span>
                <small class="cab-crt-tag">${c.tag}</small>
                <span class="cab-crt-prompt">INSERT 25&cent; &bull; CLICK TO PLAY</span>
              </span>
            </span>
            <span class="cab-deck-3d" aria-hidden="true">
              <span class="cab-deck-top">
                <span class="cab-joy-3d">
                  <span class="cab-joy-washer"></span>
                  <span class="cab-joy-shaft"></span>
                  <span class="cab-joy-sphere"></span>
                </span>
                <span class="cab-p1-btn">1P</span>
                <span class="cab-btns-3d">
                  <span class="cab-btn-3d cab-btn-3d-1"><span class="cab-btn-cap"></span></span>
                  <span class="cab-btn-3d cab-btn-3d-2"><span class="cab-btn-cap"></span></span>
                </span>
              </span>
              <span class="cab-deck-lip"></span>
            </span>
            <span class="cab-base" aria-hidden="true">
              <span class="cab-side-stripe cab-side-left"></span>
              <span class="cab-coin-door-dual">
                <span class="cab-coin-slot">25&cent;</span>
                <span class="cab-coin-slot">25&cent;</span>
              </span>
              <span class="cab-side-stripe cab-side-right"></span>
            </span>
          </button>
        `;
      }).join("");
      shelf.querySelectorAll(".cab-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectCabinet(btn.dataset.cab);
          openArcadeModal();
        });
      });
    }

    const btnExitArcade = document.getElementById("btn-exit-arcade");
    if (btnExitArcade) btnExitArcade.addEventListener("click", closeArcadeModal);
    const arcadeBackdrop = document.getElementById("arcade-modal");
    if (arcadeBackdrop) {
      arcadeBackdrop.addEventListener("click", (e) => {
        if (e.target === arcadeBackdrop) closeArcadeModal();
      });
    }

    // Keyboard
    window.addEventListener("keydown", (e) => {
      if (!arcadeModalOpen) return;
      const panel = document.getElementById("panel-video");
      if (!panel || !panel.classList.contains("active")) return;

      const changeModal = document.getElementById("change-machine-modal");
      const changeModalOpen = changeModal && !changeModal.classList.contains("hidden");
      if (e.key === "Escape") {
        e.preventDefault();
        if (changeModalOpen) {
          closeChangeMachine();
        } else if (initialsModalOpen) {
          closeInitialsModal();
        } else {
          closeArcadeModal();
        }
        return;
      }

      // Classic 1984 Up/Down Initials Modal keyboard controls (no direct letter typing)
      if (initialsModalOpen) {
        if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
          e.preventDefault();
          cycleInitialSlot(activeInitialSlot, 1);
          return;
        }
        if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
          e.preventDefault();
          cycleInitialSlot(activeInitialSlot, -1);
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A" || e.key === "Backspace") {
          e.preventDefault();
          if (activeInitialSlot > 0) selectInitialSlot(activeInitialSlot - 1);
          return;
        }
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D" || e.key === " " || e.key === "Enter") {
          if (e.key === "Enter" && document.activeElement && document.activeElement.id === "btn-initials-skip") {
            e.preventDefault();
            closeInitialsModal();
            return;
          }
          if (e.key === "Enter" && document.activeElement && document.activeElement.id === "btn-initials-submit") {
            e.preventDefault();
            confirmInitialsSubmit();
            return;
          }
          e.preventDefault();
          advanceOrSubmitInitialSlot();
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          closeInitialsModal();
          return;
        }
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") input.up = true;
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") input.down = true;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") input.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") input.right = true;
      if (e.key === " " || e.key === "Enter") {
        input.action = true;
        if (!running) { startGame(); return; }
      }
      const g = window.LAZY_GAMES[activeId];
      if (!running && activeId === "pinball" && (e.key === "c" || e.key === "C") && g && g.cycleCamera) {
        const cam = g.cycleCamera();
        syncPinballCameraUI(cam);
        return;
      }
      if (running && g && g.onKeyDown) {
        if (activeId !== "mallfighter" || !e.repeat) {
          g.onKeyDown(e.key, api, e.code);
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") input.up = false;
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") input.down = false;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") input.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") input.right = false;
      if (e.key === " " || e.key === "Enter") input.action = false;
      const g = window.LAZY_GAMES[activeId];
      if (g && g.onKeyUp) g.onKeyUp(e.key, api, e.code);
    });
    window.addEventListener("blur", () => {
      clearInputs();
      const g = window.LAZY_GAMES[activeId];
      if (g && g.onKeyUp) {
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Shift", "z", "/"].forEach((k) => {
          g.onKeyUp(k, api);
        });
      }
    });

    // Direct 2D Canvas Touch / Click
    canvas.addEventListener("pointerdown", (e) => {
      if (initialsModalOpen) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      if (!running) { startGame(); return; }
      const g = window.LAZY_GAMES[activeId];
      if (g && g.onPointerDown) g.onPointerDown(x, y, api, e.pointerId);
    });
    function handle2DPointerUp(e) {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      const g = window.LAZY_GAMES[activeId];
      if (g && g.onPointerUp) g.onPointerUp(x, y, api, e.pointerId);
    }
    canvas.addEventListener("pointerup", handle2DPointerUp);
    canvas.addEventListener("pointercancel", handle2DPointerUp);

    // Direct 3D Pinball Stage Touch / Multi-Touch
    if (pinballGlCanvas) {
      const getPinCoords = (e) => {
        const rect = pinballGlCanvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
          y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H,
        };
      };
      pinballGlCanvas.addEventListener("pointerdown", (e) => {
        if (initialsModalOpen) return;
        e.preventDefault();
        if (pinballGlCanvas.setPointerCapture) {
          try { pinballGlCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
        if (!running) { startGame(); return; }
        const pt = getPinCoords(e);
        const g = window.LAZY_GAMES[activeId];
        if (g && g.onPointerDown) g.onPointerDown(pt.x, pt.y, api, e.pointerId);
      });
      const endPinPointer = (e) => {
        const pt = getPinCoords(e);
        const g = window.LAZY_GAMES[activeId];
        if (g && g.onPointerUp) g.onPointerUp(pt.x, pt.y, api, e.pointerId);
      };
      pinballGlCanvas.addEventListener("pointerup", endPinPointer);
      pinballGlCanvas.addEventListener("pointercancel", endPinPointer);
    }

    // Touch D-Pad + Action Buttons (hold-friendly for mobile/tablet + supports Initials Modal)
    function bindHold(id, key, synthKey) {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        if (initialsModalOpen) {
          if (key === "up") cycleInitialSlot(activeInitialSlot, 1);
          else if (key === "down") cycleInitialSlot(activeInitialSlot, -1);
          else if (key === "left" && activeInitialSlot > 0) selectInitialSlot(activeInitialSlot - 1);
          else if (key === "right" || key === "action") advanceOrSubmitInitialSlot();
          return;
        }
        input[key] = true;
        if (!running && key === "action") { startGame(); return; }
        const g = window.LAZY_GAMES[activeId];
        if (running && g && g.onKeyDown && synthKey) g.onKeyDown(synthKey, api);
      };
      const up = (e) => {
        e.preventDefault();
        input[key] = false;
        const g = window.LAZY_GAMES[activeId];
        if (g && g.onKeyUp && synthKey) g.onKeyUp(synthKey, api);
      };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      el.addEventListener("pointercancel", up);
    }
    bindHold("btn-dpad-up", "up", "ArrowUp");
    bindHold("btn-dpad-down", "down", "ArrowDown");
    bindHold("btn-dpad-left", "left", "ArrowLeft");
    bindHold("btn-dpad-right", "right", "ArrowRight");
    bindHold("btn-tap-slide", "action", " ");

    // Dedicated Pinball Tactile Deck Buttons (Multi-Touch Safe)
    function bindPinballButton(id, keyName, codeName) {
      const el = document.getElementById(id);
      if (!el) return;
      const activePtrs = new Set();
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (initialsModalOpen) return;
        if (el.setPointerCapture) {
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
        }
        if (!running) { startGame(); return; }
        activePtrs.add(e.pointerId);
        el.classList.add("pressed");
        const g = window.LAZY_GAMES[activeId];
        if (g && g.onKeyDown) g.onKeyDown(keyName, api, codeName);
      });
      const release = (e) => {
        if (!activePtrs.has(e.pointerId)) return;
        activePtrs.delete(e.pointerId);
        if (activePtrs.size === 0) {
          el.classList.remove("pressed");
          const g = window.LAZY_GAMES[activeId];
          if (g && g.onKeyUp) g.onKeyUp(keyName, api, codeName);
        }
      };
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
    }
    bindPinballButton("btn-pin-left", "z", "KeyZ");
    bindPinballButton("btn-pin-nudge", "ArrowUp", "ArrowUp");
    bindPinballButton("btn-pin-plunge", " ", "Space");
    bindPinballButton("btn-pin-right", "/", "Slash");

    const handleCamCycle = (e) => {
      const g = window.LAZY_GAMES.pinball;
      if (g && g.cycleCamera) {
        const cam = g.cycleCamera();
        syncPinballCameraUI(cam);
      }
      if (e && e.currentTarget && e.currentTarget.blur) e.currentTarget.blur();
    };
    const btnPinCamTop = document.getElementById("btn-pinball-cam");
    if (btnPinCamTop) btnPinCamTop.addEventListener("click", handleCamCycle);
    const btnPinCamDeck = document.getElementById("btn-pin-cam-deck");
    if (btnPinCamDeck) btnPinCamDeck.addEventListener("click", handleCamCycle);

    // Dedicated Mall Fighter Attack Buttons
    function bindFighterButton(id, keyName) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (initialsModalOpen) return;
        el.classList.add("pressed");
        if (!running) { startGame(); return; }
        const g = window.LAZY_GAMES[activeId];
        if (g && g.onKeyDown) g.onKeyDown(keyName, api);
      });
      const release = (e) => {
        e.preventDefault();
        el.classList.remove("pressed");
        const g = window.LAZY_GAMES[activeId];
        if (g && g.onKeyUp) g.onKeyUp(keyName, api);
      };
      el.addEventListener("pointerup", release);
      el.addEventListener("pointerleave", release);
      el.addEventListener("pointercancel", release);
    }
    bindFighterButton("btn-mf-punch", "j");
    bindFighterButton("btn-mf-kick", "k");
    bindFighterButton("btn-mf-whip", "f");
    bindFighterButton("btn-mf-special", " ");

    // Initials Modal Controls (Up/Down Arrows, Slot Tap, Lock In, Skip)
    document.querySelectorAll(".init-arrow").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotIdx = Number(btn.dataset.slot) || 0;
        const dir = Number(btn.dataset.dir) || 1;
        cycleInitialSlot(slotIdx, dir);
      });
    });
    document.querySelectorAll(".init-char-box").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotIdx = Number(btn.dataset.slot) || 0;
        selectInitialSlot(slotIdx);
      });
    });
    const btnInitialsSubmit = document.getElementById("btn-initials-submit");
    if (btnInitialsSubmit) btnInitialsSubmit.addEventListener("click", confirmInitialsSubmit);
    const btnInitialsSkip = document.getElementById("btn-initials-skip");
    if (btnInitialsSkip) btnInitialsSkip.addEventListener("click", closeInitialsModal);

    const btnStart = document.getElementById("btn-tap-start");
    if (btnStart) btnStart.addEventListener("click", () => { startGame(); btnStart.blur(); });
    const btnMute = document.getElementById("btn-tap-mute");
    if (btnMute) btnMute.addEventListener("click", () => {
      musicEnabled = !musicEnabled;
      btnMute.textContent = musicEnabled ? "Music: ON" : "Music: OFF";
      syncCartAudio(activeId);
      btnMute.blur();
    });
    const btnOpenChange = document.getElementById("btn-open-change");
    if (btnOpenChange) btnOpenChange.addEventListener("click", openChangeMachine);
    const btnCloseChange = document.getElementById("btn-close-change");
    if (btnCloseChange) btnCloseChange.addEventListener("click", closeChangeMachine);
    document.querySelectorAll("[data-add-quarters]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const add = Number(btn.dataset.addQuarters) || 4;
        if (typeof window.LAZY_TRACK_EVENT === "function") {
          window.LAZY_TRACK_EVENT("arcade_change_machine_click", { quarters: add });
        }
        const link = STRIPE_QUARTER_LINKS[add];
        if (link) {
          window.location.href = link;
        }
      });
    });

    // Live Stripe Checkout Return + Anti-Replay Credit Handler + Founder Pass (?pass=season2026)
    (function handleStripeReturn() {
      try {
        const params = new URLSearchParams(window.location.search);
        const pass = (params.get("pass") || "").trim().toLowerCase();
        if (pass === "season2026" || pass === "timber2026") {
          quarters = Math.max(quarters, 125);
          localStorage.setItem("lazy_arcade_quarters", String(quarters));
          localStorage.setItem("lazy_poster_unlocked", "1");
          window.history.replaceState({}, "", `${window.location.pathname}${window.location.hash || ""}`);
          syncHud();
          if (typeof window.LAZY_SHOW_STRIPE_BANNER === "function") {
            window.LAZY_SHOW_STRIPE_BANNER(
              "Founder Season Pass Active",
              "125 Arcade Quarters and 2700x3480 Time-Capsule Poster downloads are unlocked on this browser."
            );
          }
          if (typeof window.LAZY_KIOSK_REFRESH === "function") window.LAZY_KIOSK_REFRESH();
          return;
        }
        const paid = (params.get("paid") || "").trim().toLowerCase();
        const sid = (params.get("sid") || "").trim();
        if (!paid || !sid || sid === "{CHECKOUT_SESSION_ID}") return;
        const redeemed = JSON.parse(localStorage.getItem("lazy_redeemed_sids") || "[]");
        if (redeemed.includes(sid)) {
          window.history.replaceState({}, "", `${window.location.pathname}${window.location.hash || ""}`);
          return;
        }
        const qMap = { "4q": 4, "25q": 25, "125q": 125 };
        if (qMap[paid]) {
          quarters += qMap[paid];
          localStorage.setItem("lazy_arcade_quarters", String(quarters));
          redeemed.push(sid);
          localStorage.setItem("lazy_redeemed_sids", JSON.stringify(redeemed.slice(-50)));
          sfx.coin();
          syncHud();
          addPopup(W / 2, 160, `+${qMap[paid]} QUARTERS LOADED`, "#4ef2b8");
          if (typeof window.LAZY_SHOW_STRIPE_BANNER === "function") {
            window.LAZY_SHOW_STRIPE_BANNER(
              "Payment Confirmed: Arcade Quarters Credited",
              `Added ${qMap[paid]} quarters to your Arcade Wallet. Current balance: ${quarters} quarters.`
            );
          }
        } else if (paid === "poster") {
          localStorage.setItem("lazy_poster_unlocked", "1");
          redeemed.push(sid);
          localStorage.setItem("lazy_redeemed_sids", JSON.stringify(redeemed.slice(-50)));
          window.dispatchEvent(new CustomEvent("lazy:poster-unlocked"));
          if (typeof window.LAZY_SHOW_STRIPE_BANNER === "function") {
            window.LAZY_SHOW_STRIPE_BANNER(
              "Payment Confirmed: Time-Capsule Poster Unlocked",
              "Watermark removed. Download your 2700x3480 print-ready PNG below."
            );
          }
          if (typeof window.LAZY_KIOSK_REFRESH === "function") window.LAZY_KIOSK_REFRESH();
        }
        window.history.replaceState({}, "", `${window.location.pathname}${window.location.hash || ""}`);
      } catch (_) {}
    })();

    selectCabinet("tapper");
    requestAnimationFrame(loop);
  }

  window.addEventListener("DOMContentLoaded", boot);
  return {
    selectCabinet,
    CABINET_LIST,
    fetchLeaderboard,
    submitLeaderboardScore,
    getLeaderboard: (id) => (leaderboardCache[id || activeId] || []).slice(),
  };
})();
